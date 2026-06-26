import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHealthEndpointDto } from './dto/create-health-endpoint.dto';
import { UpdateHealthEndpointDto } from './dto/update-health-endpoint.dto';
import { UserRole } from '@prisma/client';
import { isSystemAdmin } from '../common/guards/roles.helper';
import { MailService } from '../mail/mail.service';

const SLOW_RESPONSE_MS = 5000; // 5 seconds - configurable via env
const PERSISTENT_DOWNTIME_COUNT = 3; // consecutive failures before alert

/** Apdex target T (ms): satisfied if response <= T; tolerating if <= 4T */
const PERFORMANCE_APDEX_TARGET_MS = 300;
/** Horizontal guide on p95 chart (visual SLA line) */
const PERFORMANCE_P95_LINE_MS = 400;
/** Count as "slow" in endpoint table when slower than this (ms) */
const PERFORMANCE_SLOW_MS = 500;

/** Max characters stored per health-check response body (avoid huge payloads). */
const HEALTH_CHECK_RESPONSE_BODY_MAX_CHARS = 32_768;

/** Down-email escalation: second email after 1 min; third (all org) after 6 min total from incident start. */
const DOWN_EMAIL_STAGE2_MS = 60 * 1000;
const DOWN_EMAIL_STAGE3_MS = 6 * 60 * 1000;

function performancePathFromUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname && u.pathname !== '' ? u.pathname : '/';
  } catch {
    return url.length > 64 ? `${url.slice(0, 61)}…` : url;
  }
}

function performanceBucketCount(hours: number): number {
  if (hours <= 1) return 12;
  return Math.min(48, Math.max(12, 24 * Math.ceil(hours / 24)));
}

function perfPercentile(ms: number[], p: number): number | null {
  if (ms.length === 0) return null;
  const sorted = [...ms].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

function truncateHealthResponseBody(text: string): string {
  if (text.length <= HEALTH_CHECK_RESPONSE_BODY_MAX_CHARS) return text;
  return `${text.slice(0, HEALTH_CHECK_RESPONSE_BODY_MAX_CHARS)}\n… [truncated at ${HEALTH_CHECK_RESPONSE_BODY_MAX_CHARS} chars]`;
}

function perfApdex(
  logs: { responseTimeMs: number | null; success: boolean }[],
  T: number,
): number {
  if (logs.length === 0) return 1;
  let sat = 0;
  let tol = 0;
  let fr = 0;
  for (const l of logs) {
    if (!l.success || l.responseTimeMs == null) {
      fr++;
      continue;
    }
    const r = l.responseTimeMs;
    if (r <= T) sat++;
    else if (r <= 4 * T) tol++;
    else fr++;
  }
  const n = sat + tol + fr;
  if (n === 0) return 1;
  return (sat + tol / 2) / n;
}

@Injectable()
export class ApiHealthService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private mail: MailService,
  ) {}

  private slowThresholdMs(): number {
    return this.config.get<number>('API_HEALTH_SLOW_THRESHOLD_MS', SLOW_RESPONSE_MS);
  }

  private persistentDowntimeCount(): number {
    return this.config.get<number>('API_HEALTH_PERSISTENT_FAILURES', PERSISTENT_DOWNTIME_COUNT);
  }

  async createEndpoint(
    projectId: string,
    userRole: UserRole,
    userOrgId: string | null,
    dto: CreateHealthEndpointDto,
  ) {
    await this.ensureProjectAccess(projectId, userRole, userOrgId);
    const intervalSeconds = dto.intervalSeconds ?? 300;
    const created = await this.prisma.apiHealthEndpoint.create({
      data: {
        projectId,
        provider: dto.provider,
        endpointUrl: dto.endpointUrl,
        intervalSeconds,
      },
    });
    // First probe immediately so clients see logs/status without waiting for the cron (every 1 min).
    await this.runHealthCheck(created.id).catch((err: unknown) => {
      if (process.env.NODE_ENV !== 'production') {
        console.error('[api-health] initial runHealthCheck after create failed', created.id, err);
      }
    });
    return created;
  }

  async updateEndpoint(
    endpointId: string,
    userRole: UserRole,
    userOrgId: string | null,
    dto: UpdateHealthEndpointDto,
  ) {
    const endpoint = await this.getEndpointOrThrow(endpointId);
    await this.ensureProjectAccess(endpoint.projectId, userRole, userOrgId);
    return this.prisma.apiHealthEndpoint.update({
      where: { id: endpointId },
      data: {
        ...(dto.provider != null && { provider: dto.provider }),
        ...(dto.endpointUrl != null && { endpointUrl: dto.endpointUrl }),
        ...(dto.intervalSeconds != null && { intervalSeconds: dto.intervalSeconds }),
        ...(dto.isActive != null && { isActive: dto.isActive }),
      },
    });
  }

  async deleteEndpoint(
    endpointId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ) {
    const endpoint = await this.getEndpointOrThrow(endpointId);
    await this.ensureProjectAccess(endpoint.projectId, userRole, userOrgId);
    await this.prisma.apiHealthEndpoint.delete({ where: { id: endpointId } });
    return { message: 'Health endpoint deleted' };
  }

  async getEndpointsByProject(
    projectId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ) {
    await this.ensureProjectAccess(projectId, userRole, userOrgId);
    const endpoints = await this.prisma.apiHealthEndpoint.findMany({
      where: { projectId },
      include: {
        logs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        project: {
          select: {
            id: true,
            name: true,
            organizationId: true,
            organization: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return endpoints.map((e) => ({
      ...e,
      lastCheckedAt: e.logs[0]?.createdAt ?? null,
      lastStatus: e.logs[0]?.httpStatus ?? null,
      lastResponseTimeMs: e.logs[0]?.responseTimeMs ?? null,
      isUp: e.logs[0]?.success ?? null,
      logs: undefined,
    }));
  }

  async getAllEndpoints(
    organizationId: string | null,
    projectId: string | null,
    userRole: UserRole,
    userOrgId: string | null,
  ) {
    // Super Admin can view all endpoints; others need filters
    if (!isSystemAdmin(userRole)) {
      if (!projectId && !userOrgId) {
        throw new BadRequestException('Project ID or organization context required for non-admin users');
      }
      if (projectId) {
        await this.ensureProjectAccess(projectId, userRole, userOrgId);
      }
    }

    const where: { projectId?: string | { in: string[] }; project?: { organizationId?: string } } = {};

    if (isSystemAdmin(userRole)) {
      if (organizationId) {
        const projects = await this.prisma.project.findMany({
          where: { organizationId },
          select: { id: true },
        });
        const projectIds = projects.map((p) => p.id);
        if (projectIds.length > 0) {
          where.projectId = { in: projectIds };
        } else {
          return [];
        }
      } else if (projectId) {
        where.projectId = projectId;
      }
      // If neither provided, Super Admin sees all endpoints
    } else {
      if (projectId) {
        where.projectId = projectId;
      } else if (userOrgId) {
        const projects = await this.prisma.project.findMany({
          where: { organizationId: userOrgId },
          select: { id: true },
        });
        const projectIds = projects.map((p) => p.id);
        if (projectIds.length > 0) {
          where.projectId = { in: projectIds };
        } else {
          return [];
        }
      }
    }

    const endpoints = await this.prisma.apiHealthEndpoint.findMany({
      where,
      include: {
        logs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        project: {
          select: {
            id: true,
            name: true,
            organizationId: true,
            organization: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return endpoints.map((e) => ({
      ...e,
      lastCheckedAt: e.logs[0]?.createdAt ?? null,
      lastStatus: e.logs[0]?.httpStatus ?? null,
      lastResponseTimeMs: e.logs[0]?.responseTimeMs ?? null,
      isUp: e.logs[0]?.success ?? null,
      logs: undefined,
    }));
  }

  async getEndpointsByOrganization(
    organizationId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ) {
    // Super Admin can access any org; others only their own
    if (!isSystemAdmin(userRole)) {
      if (!userOrgId || organizationId !== userOrgId) {
        throw new ForbiddenException('Access denied to this organization');
      }
    }

    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    // Get all projects for this organization
    const projects = await this.prisma.project.findMany({
      where: { organizationId },
      select: { id: true },
    });

    const projectIds = projects.map((p) => p.id);

    if (projectIds.length === 0) {
      return [];
    }

    // Get all health endpoints for all projects in this organization
    const endpoints = await this.prisma.apiHealthEndpoint.findMany({
      where: { projectId: { in: projectIds } },
      include: {
        logs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        project: {
          select: {
            id: true,
            name: true,
            organizationId: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return endpoints.map((e) => ({
      ...e,
      lastCheckedAt: e.logs[0]?.createdAt ?? null,
      lastStatus: e.logs[0]?.httpStatus ?? null,
      lastResponseTimeMs: e.logs[0]?.responseTimeMs ?? null,
      isUp: e.logs[0]?.success ?? null,
      logs: undefined,
    }));
  }

  async getLogs(
    projectId: string | null,
    endpointId: string | null,
    organizationId: string | null,
    userRole: UserRole,
    userOrgId: string | null,
    limit = 100,
    offset = 0,
    includeTotal = false,
  ): Promise<any[] | { logs: any[]; total: number }> {
    const where: {
      endpointId?: string;
      endpoint?: { projectId?: string | { in: string[] }; project?: { organizationId?: string } };
    } = {};

    if (isSystemAdmin(userRole)) {
      if (organizationId) {
        const projects = await this.prisma.project.findMany({
          where: { organizationId },
          select: { id: true },
        });
        const projectIds = projects.map((p) => p.id);
        if (projectIds.length > 0) {
          where.endpoint = { projectId: { in: projectIds } };
        } else {
          return includeTotal ? { logs: [], total: 0 } : [];
        }
      } else if (projectId) {
        where.endpoint = { projectId };
      }
    } else {
      if (organizationId) {
        if (!userOrgId || organizationId !== userOrgId) {
          throw new ForbiddenException('Access denied to this organization');
        }
        const projects = await this.prisma.project.findMany({
          where: { organizationId },
          select: { id: true },
        });
        const projectIds = projects.map((p) => p.id);
        if (projectIds.length === 0) {
          return includeTotal ? { logs: [], total: 0 } : [];
        }
        where.endpoint = { projectId: { in: projectIds } };
      } else if (projectId) {
        await this.ensureProjectAccess(projectId, userRole, userOrgId);
        where.endpoint = { projectId };
      } else {
        throw new BadRequestException(
          'Project ID or organization ID is required for non-admin users',
        );
      }
    }

    if (endpointId) {
      const endpoint = await this.getEndpointOrThrow(endpointId);
      if (!isSystemAdmin(userRole)) {
        if (projectId && endpoint.projectId !== projectId) {
          throw new ForbiddenException('Endpoint not in project');
        }
        await this.ensureProjectAccess(endpoint.projectId, userRole, userOrgId);
      }
      where.endpointId = endpointId;
    }

    const total = includeTotal ? await this.prisma.apiHealthLog.count({ where }) : 0;

    const logs = await this.prisma.apiHealthLog.findMany({
      where,
      include: {
        endpoint: {
          select: {
            provider: true,
            endpointUrl: true,
            project: {
              select: {
                id: true,
                name: true,
                organization: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    if (includeTotal) {
      return { logs, total };
    }
    return logs;
  }

  async getDashboard(projectId: string, userRole: UserRole, userOrgId: string | null) {
    await this.ensureProjectAccess(projectId, userRole, userOrgId);
    const endpoints = await this.prisma.apiHealthEndpoint.findMany({
      where: { projectId, isActive: true },
      include: {
        logs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    const panels = await Promise.all(
      endpoints.map(async (e) => {
        const last = e.logs[0];
        const avgMs = last ? await this.getAvgResponseTime(e.id, 24) : null;
        return {
          provider: e.provider,
          endpointUrl: e.endpointUrl,
          status: last?.success ? ('Up' as const) : ('Down' as const),
          avgResponseMs: last?.success ? avgMs : null,
          lastCheckedAt: last?.createdAt ?? null,
        };
      }),
    );
    return panels;
  }

  async getOrganizationDashboard(
    organizationId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ) {
    // Super Admin can access any org; others only their own
    if (!isSystemAdmin(userRole)) {
      if (!userOrgId || organizationId !== userOrgId) {
        throw new ForbiddenException('Access denied to this organization');
      }
    }

    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    // Get all active endpoints across all projects in the organization
    const projects = await this.prisma.project.findMany({
      where: { organizationId },
      select: { id: true },
    });

    const projectIds = projects.map((p) => p.id);

    if (projectIds.length === 0) {
      return [];
    }

    const endpoints = await this.prisma.apiHealthEndpoint.findMany({
      where: { projectId: { in: projectIds }, isActive: true },
      include: {
        logs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        project: {
          select: {
            id: true,
            name: true,
            organization: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    const panels = await Promise.all(
      endpoints.map(async (e) => {
        const last = e.logs[0];
        const avgMs = last ? await this.getAvgResponseTime(e.id, 24) : null;
        return {
          provider: e.provider,
          endpointUrl: e.endpointUrl,
          projectName: e.project.name,
          organizationName: e.project.organization.name,
          status: last?.success ? ('Up' as const) : ('Down' as const),
          avgResponseMs: last?.success ? avgMs : null,
          lastCheckedAt: last?.createdAt ?? null,
        };
      }),
    );
    return panels;
  }

  async getSystemDashboard(userRole: UserRole): Promise<any[]> {
    if (!isSystemAdmin(userRole)) {
      throw new ForbiddenException('Only Super Admin can access system-wide dashboard');
    }

    // Get all active endpoints across all organizations and projects
    const endpoints = await this.prisma.apiHealthEndpoint.findMany({
      where: { isActive: true },
      include: {
        logs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        project: {
          select: {
            id: true,
            name: true,
            organization: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const panels = await Promise.all(
      endpoints.map(async (e) => {
        const last = e.logs[0];
        const avgMs = last ? await this.getAvgResponseTime(e.id, 24) : null;
        return {
          provider: e.provider,
          endpointUrl: e.endpointUrl,
          projectName: e.project.name,
          organizationName: e.project.organization.name,
          organizationId: e.project.organization.id,
          projectId: e.project.id,
          status: last?.success ? ('Up' as const) : ('Down' as const),
          avgResponseMs: last?.success ? avgMs : null,
          lastCheckedAt: last?.createdAt ?? null,
        };
      }),
    );
    return panels;
  }

  async getMetrics(
    projectId: string | null,
    endpointId: string | null,
    organizationId: string | null,
    userRole: UserRole,
    userOrgId: string | null,
    hours = 24,
  ) {
    let endpoints: Array<{ id: string; provider: string; endpointUrl: string; projectId: string }>;

    if (isSystemAdmin(userRole)) {
      // Super Admin can view metrics for any organization/project/endpoint
      if (endpointId) {
        endpoints = [await this.getEndpointOrThrow(endpointId)];
      } else if (organizationId) {
        const projects = await this.prisma.project.findMany({
          where: { organizationId },
          select: { id: true },
        });
        const projectIds = projects.map((p) => p.id);
        if (projectIds.length > 0) {
          endpoints = await this.prisma.apiHealthEndpoint.findMany({
            where: { projectId: { in: projectIds } },
            select: { id: true, provider: true, endpointUrl: true, projectId: true },
          });
        } else {
          endpoints = [];
        }
      } else if (projectId) {
        endpoints = await this.prisma.apiHealthEndpoint.findMany({
          where: { projectId },
          select: { id: true, provider: true, endpointUrl: true, projectId: true },
        });
      } else {
        // Super Admin viewing all - get all endpoints
        endpoints = await this.prisma.apiHealthEndpoint.findMany({
          select: { id: true, provider: true, endpointUrl: true, projectId: true },
        });
      }
    } else {
      if (organizationId) {
        if (!userOrgId || organizationId !== userOrgId) {
          throw new ForbiddenException('Access denied to this organization');
        }
        const projects = await this.prisma.project.findMany({
          where: { organizationId },
          select: { id: true },
        });
        const projectIds = projects.map((p) => p.id);
        if (projectIds.length === 0) {
          endpoints = [];
        } else if (endpointId) {
          const ep = await this.getEndpointOrThrow(endpointId);
          if (!projectIds.includes(ep.projectId)) {
            throw new ForbiddenException('Endpoint not in this organization');
          }
          endpoints = [ep];
        } else {
          endpoints = await this.prisma.apiHealthEndpoint.findMany({
            where: { projectId: { in: projectIds } },
            select: { id: true, provider: true, endpointUrl: true, projectId: true },
          });
        }
      } else if (projectId) {
        await this.ensureProjectAccess(projectId, userRole, userOrgId);
        endpoints = endpointId
          ? [await this.getEndpointOrThrow(endpointId)]
          : await this.prisma.apiHealthEndpoint.findMany({
              where: { projectId },
              select: { id: true, provider: true, endpointUrl: true, projectId: true },
            });
        if (endpointId && endpoints[0] && endpoints[0].projectId !== projectId) {
          throw new ForbiddenException('Endpoint not in project');
        }
      } else {
        throw new BadRequestException(
          'Provide projectId or organizationId for non-admin users',
        );
      }
    }
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    const result: Array<{
      provider: string;
      endpointUrl: string;
      projectId?: string;
      projectName?: string;
      organizationId?: string;
      organizationName?: string;
      uptimePercent: number;
      avgResponseTimeMs: number;
      lastStatus: number | null;
      lastResponseTimeMs: number | null;
      lastCheckedAt: Date | null;
      isUp: boolean;
      consecutiveFailures: number;
    }> = [];

    const projectMap = new Map<string, { name: string; organizationId: string; organizationName: string }>();

    if (endpoints.length > 0) {
      const projectIds = [...new Set(endpoints.map((e) => e.projectId))];
      const projects = await this.prisma.project.findMany({
        where: { id: { in: projectIds } },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
      for (const p of projects) {
        projectMap.set(p.id, {
          name: p.name,
          organizationId: p.organizationId,
          organizationName: p.organization.name,
        });
      }
    }

    for (const ep of endpoints) {
      const logs = await this.prisma.apiHealthLog.findMany({
        where: { endpointId: ep.id, createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
      });
      const total = logs.length;
      const success = logs.filter((l) => l.success).length;
      const uptimePercent = total > 0 ? (success / total) * 100 : 0;
      const successLogs = logs.filter((l) => l.responseTimeMs != null);
      const avgResponseTimeMs =
        successLogs.length > 0
          ? Math.round(
              successLogs.reduce((a, l) => a + (l.responseTimeMs ?? 0), 0) / successLogs.length,
            )
          : 0;
      const last = logs[0];
      let consecutiveFailures = 0;
      for (const l of logs) {
        if (!l.success) consecutiveFailures++;
        else break;
      }
      const projectInfo = projectMap.get(ep.projectId);
      result.push({
        provider: ep.provider,
        endpointUrl: ep.endpointUrl,
        ...(projectInfo
          ? {
              projectId: ep.projectId,
              projectName: projectInfo.name,
              organizationId: projectInfo.organizationId,
              organizationName: projectInfo.organizationName,
            }
          : {}),
        uptimePercent: Math.round(uptimePercent * 10) / 10,
        avgResponseTimeMs,
        lastStatus: last?.httpStatus ?? null,
        lastResponseTimeMs: last?.responseTimeMs ?? null,
        lastCheckedAt: last?.createdAt ?? null,
        isUp: last?.success ?? false,
        consecutiveFailures,
      });
    }
    return result;
  }

  private async getAvgResponseTime(endpointId: string, hours: number): Promise<number | null> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    const logs = await this.prisma.apiHealthLog.findMany({
      where: { endpointId, success: true, createdAt: { gte: since } },
      select: { responseTimeMs: true },
    });
    if (logs.length === 0) return null;
    const sum = logs.reduce((a, l) => a + (l.responseTimeMs ?? 0), 0);
    return Math.round(sum / logs.length);
  }

  async runHealthCheck(endpointId: string): Promise<void> {
    const endpoint = await this.prisma.apiHealthEndpoint.findUnique({
      where: { id: endpointId },
      include: {
        project: { select: { id: true, name: true, organizationId: true } },
      },
    });
    if (!endpoint || !endpoint.isActive) return;
    const start = Date.now();
    let httpStatus: number | null = null;
    let errorMessage: string | null = null;
    let responseBody: string | null = null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(endpoint.endpointUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: { 'User-Agent': 'FintechMonitoring-HealthCheck/1.0' },
      });
      clearTimeout(timeout);
      httpStatus = res.status;
      try {
        const raw = await res.text();
        responseBody = truncateHealthResponseBody(raw);
      } catch {
        responseBody = null;
      }
    } catch (err: any) {
      errorMessage = err?.message ?? 'Request failed';
    }
    const responseTimeMs = Math.round(Date.now() - start);
    const success =
      httpStatus !== null && httpStatus >= 200 && httpStatus < 300;
    const logRow = await this.prisma.apiHealthLog.create({
      data: {
        endpointId: endpoint.id,
        httpStatus,
        responseTimeMs,
        success,
        errorMessage,
        responseBody,
      },
    });

    if (success) {
      await this.prisma.apiHealthEndpoint.update({
        where: { id: endpoint.id },
        data: {
          downIncidentStartedAt: null,
          downEmailStage: 0,
          suppressDownEmails: false,
        },
      });
      await this.evaluateAlerts(endpoint, success, httpStatus, responseTimeMs);
      return;
    }

    const recentPair = await this.prisma.apiHealthLog.findMany({
      where: { endpointId: endpoint.id },
      orderBy: { createdAt: 'desc' },
      take: 2,
    });
    const prev = recentPair[1];
    const isNewIncident = !prev || prev.success;

    const orgId = endpoint.project.organizationId;
    const orgRow = await this.prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    });
    const organizationName = orgRow?.name ?? 'Organization';

    if (isNewIncident) {
      await this.prisma.apiHealthEndpoint.update({
        where: { id: endpoint.id },
        data: {
          downIncidentStartedAt: logRow.createdAt,
          downEmailStage: 1,
        },
      });
      if (!endpoint.suppressDownEmails) {
        await this.sendDownEscalationEmail({
          stage: 1,
          organizationId: orgId,
          organizationName,
          projectName: endpoint.project.name,
          provider: endpoint.provider,
          endpointUrl: endpoint.endpointUrl,
          httpStatus,
          errorMessage,
        });
      }
    } else {
      const epState = await this.prisma.apiHealthEndpoint.findUnique({
        where: { id: endpoint.id },
        select: { downIncidentStartedAt: true, downEmailStage: true },
      });
      if (epState && !epState.downIncidentStartedAt) {
        await this.prisma.apiHealthEndpoint.update({
          where: { id: endpoint.id },
          data: {
            downIncidentStartedAt: prev!.createdAt,
            downEmailStage: Math.max(epState.downEmailStage, 1),
          },
        });
      }
    }

    await this.evaluateAlerts(endpoint, success, httpStatus, responseTimeMs);
  }

  /**
   * Sends follow-up emails at +1 min and +6 min while still down (cron).
   */
  async processDownEmailEscalation(): Promise<void> {
    const candidates = await this.prisma.apiHealthEndpoint.findMany({
      where: {
        downIncidentStartedAt: { not: null },
        suppressDownEmails: false,
        downEmailStage: { in: [1, 2] },
      },
      include: {
        project: { select: { name: true, organizationId: true } },
      },
    });

    for (const ep of candidates) {
      const lastLog = await this.prisma.apiHealthLog.findFirst({
        where: { endpointId: ep.id },
        orderBy: { createdAt: 'desc' },
      });
      if (!lastLog || lastLog.success) {
        await this.prisma.apiHealthEndpoint.update({
          where: { id: ep.id },
          data: { downIncidentStartedAt: null, downEmailStage: 0 },
        });
        continue;
      }

      const orgId = ep.project.organizationId;
      const org = await this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { name: true },
      });
      const organizationName = org?.name ?? 'Organization';
      const started = ep.downIncidentStartedAt!.getTime();
      const elapsed = Date.now() - started;

      let stage = ep.downEmailStage;
      if (stage === 1 && elapsed >= DOWN_EMAIL_STAGE2_MS) {
        await this.sendDownEscalationEmail({
          stage: 2,
          organizationId: orgId,
          organizationName,
          projectName: ep.project.name,
          provider: ep.provider,
          endpointUrl: ep.endpointUrl,
          httpStatus: lastLog.httpStatus,
          errorMessage: lastLog.errorMessage,
        });
        await this.prisma.apiHealthEndpoint.update({
          where: { id: ep.id },
          data: { downEmailStage: 2 },
        });
        stage = 2;
      }
      if (stage === 2 && elapsed >= DOWN_EMAIL_STAGE3_MS) {
        await this.sendDownEscalationEmail({
          stage: 3,
          organizationId: orgId,
          organizationName,
          projectName: ep.project.name,
          provider: ep.provider,
          endpointUrl: ep.endpointUrl,
          httpStatus: lastLog.httpStatus,
          errorMessage: lastLog.errorMessage,
        });
        await this.prisma.apiHealthEndpoint.update({
          where: { id: ep.id },
          data: { downEmailStage: 3 },
        });
      }
    }
  }

  async setSuppressDownEmails(
    endpointId: string,
    userRole: UserRole,
    userOrgId: string | null,
    suppress: boolean,
  ) {
    const endpoint = await this.getEndpointOrThrow(endpointId);
    await this.ensureProjectAccess(endpoint.projectId, userRole, userOrgId);
    return this.prisma.apiHealthEndpoint.update({
      where: { id: endpointId },
      data: { suppressDownEmails: suppress },
    });
  }

  private async getDownNotifyRecipients(
    organizationId: string,
    stage: 1 | 2 | 3,
  ): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: { organizationId, isActive: true },
      select: { email: true, role: true },
    });
    if (users.length === 0) return [];
    if (stage === 3) {
      return [...new Set(users.map((u) => u.email))];
    }
    const priority = users.filter(
      (u) => u.role === UserRole.ORGANIZATION_OWNER || u.role === UserRole.MANAGER,
    );
    const pick = priority.length > 0 ? priority : users;
    return [...new Set(pick.map((u) => u.email))];
  }

  private async sendDownEscalationEmail(params: {
    stage: 1 | 2 | 3;
    organizationId: string;
    organizationName: string;
    projectName: string;
    provider: string;
    endpointUrl: string;
    httpStatus: number | null;
    errorMessage: string | null;
  }): Promise<void> {
    const recipients = await this.getDownNotifyRecipients(params.organizationId, params.stage);
    if (recipients.length === 0) return;

    const stepLabel =
      params.stage === 1
        ? 'Immediate alert'
        : params.stage === 2
          ? 'Still down (1 minute)'
          : 'Still down — all organization contacts (6 minutes)';

    const subject = `[Monitoring] ${params.provider} health DOWN — ${stepLabel}`;

    const text =
      `${stepLabel}\n\n` +
      `Organization: ${params.organizationName}\n` +
      `Project: ${params.projectName}\n` +
      `Provider label: ${params.provider}\n` +
      `URL: ${params.endpointUrl}\n` +
      `HTTP status: ${params.httpStatus ?? 'n/a'}\n` +
      `Error: ${params.errorMessage ?? 'n/a'}\n\n` +
      (params.stage === 3
        ? 'This escalation is emailed to every active user in the organization.\n\n'
        : '') +
      'If you are already handling this outage, use “Pause down emails” on the endpoint in the portal to stop further messages until the API is healthy again.';

    await this.mail.sendPlainText(recipients, subject, text);
  }

  private async evaluateAlerts(
    endpoint: { id: string; projectId: string; provider: string; endpointUrl: string },
    success: boolean,
    httpStatus: number | null,
    responseTimeMs: number,
  ): Promise<void> {
    const recentLogs = await this.prisma.apiHealthLog.findMany({
      where: { endpointId: endpoint.id },
      orderBy: { createdAt: 'desc' },
      take: this.persistentDowntimeCount(),
    });
    const consecutiveFailures = recentLogs.filter((l) => !l.success).length;
    const slowThreshold = this.slowThresholdMs();

    if (!success && httpStatus != null) {
      await this.createAlert(endpoint.projectId, 'api_down', `${endpoint.provider} API health check failed (HTTP ${httpStatus}): ${endpoint.endpointUrl}`);
    }
    if (success && responseTimeMs > slowThreshold) {
      await this.createAlert(endpoint.projectId, 'api_slow', `${endpoint.provider} API slow (${responseTimeMs}ms > ${slowThreshold}ms): ${endpoint.endpointUrl}`);
    }
    if (consecutiveFailures >= this.persistentDowntimeCount()) {
      await this.createAlert(endpoint.projectId, 'api_persistent_downtime', `${endpoint.provider} API persistent downtime (${consecutiveFailures} consecutive failures): ${endpoint.endpointUrl}`);
    }
  }

  private async createAlert(projectId: string, type: string, description: string): Promise<void> {
    const existing = await this.prisma.alert.findFirst({
      where: { projectId, type, status: 'triggered' },
      orderBy: { createdAt: 'desc' },
    });
    if (existing) {
      const age = Date.now() - existing.createdAt.getTime();
      if (age < 15 * 60 * 1000) return; // avoid duplicate within 15 min
    }
    await this.prisma.alert.create({
      data: { projectId, type, description, status: 'triggered' },
    });
  }

  async runAllDueHealthChecks(): Promise<void> {
    const now = new Date();
    const endpoints = await this.prisma.apiHealthEndpoint.findMany({
      where: { isActive: true },
      include: { logs: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    for (const ep of endpoints) {
      const last = ep.logs[0];
      const intervalMs = ep.intervalSeconds * 1000;
      const nextDue = last ? new Date(last.createdAt.getTime() + intervalMs) : now;
      if (nextDue <= now) {
        await this.runHealthCheck(ep.id).catch((err: unknown) => {
          if (process.env.NODE_ENV !== 'production') {
            console.error('[api-health] scheduled runHealthCheck failed', ep.id, ep.endpointUrl, err);
          }
        });
      }
    }
  }

  private async getEndpointOrThrow(endpointId: string) {
    const endpoint = await this.prisma.apiHealthEndpoint.findUnique({
      where: { id: endpointId },
    });
    if (!endpoint) throw new NotFoundException('Health endpoint not found');
    return endpoint;
  }

  async triggerCheck(
    endpointId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ): Promise<void> {
    const endpoint = await this.getEndpointOrThrow(endpointId);
    await this.ensureProjectAccess(endpoint.projectId, userRole, userOrgId);
    await this.runHealthCheck(endpointId);
  }

  /**
   * Performance dashboard: aggregates API health probe logs into Apdex-like scores,
   * percentiles, and time series. Health checks are GET requests to configured URLs.
   */
  async getProjectPerformance(
    projectId: string,
    userRole: UserRole,
    userOrgId: string | null,
    hours: number,
  ) {
    await this.ensureProjectAccess(projectId, userRole, userOrgId);
    const safeHours = Math.min(Math.max(hours, 1), 24 * 90);
    const since = new Date(Date.now() - safeHours * 60 * 60 * 1000);

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true },
    });
    if (!project) throw new NotFoundException('Project not found');

    const endpoints = await this.prisma.apiHealthEndpoint.findMany({
      where: { projectId },
      select: { id: true, provider: true, endpointUrl: true },
    });

    const T = PERFORMANCE_APDEX_TARGET_MS;

    if (endpoints.length === 0) {
      return {
        projectId: project.id,
        projectName: project.name,
        hours: safeHours,
        p95ThresholdMs: PERFORMANCE_P95_LINE_MS,
        apdexTargetMs: T,
        summaryApdex: 1,
        summaryP95Ms: 0,
        series: [] as Array<{ t: string; apdex: number; p95Ms: number }>,
        endpoints: [] as Array<{
          id: string;
          method: string;
          path: string;
          provider: string;
          apdex: number;
          slowCount: number;
          totalCount: number;
          p50: number | null;
          p75: number | null;
          p95: number | null;
        }>,
      };
    }

    const endpointIds = endpoints.map((e) => e.id);
    const logs = await this.prisma.apiHealthLog.findMany({
      where: {
        endpointId: { in: endpointIds },
        createdAt: { gte: since },
      },
      select: {
        endpointId: true,
        responseTimeMs: true,
        success: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const windowMs = safeHours * 60 * 60 * 1000;
    const bucketCount = performanceBucketCount(safeHours);
    const bucketMs = windowMs / bucketCount;
    const windowStart = since.getTime();

    const series: Array<{ t: string; apdex: number; p95Ms: number }> = [];
    for (let b = 0; b < bucketCount; b++) {
      const start = windowStart + b * bucketMs;
      const end = windowStart + (b + 1) * bucketMs;
      const bucketLogs = logs.filter((l) => {
        const t = l.createdAt.getTime();
        return t >= start && t < end;
      });
      const okMs = bucketLogs
        .filter((l) => l.success && l.responseTimeMs != null)
        .map((l) => l.responseTimeMs!);
      const p95 = perfPercentile(okMs, 95);
      series.push({
        t: new Date(end).toISOString(),
        apdex: perfApdex(bucketLogs, T),
        p95Ms: p95 ?? 0,
      });
    }

    const summaryApdex = perfApdex(logs, T);
    const allMs = logs.filter((l) => l.success && l.responseTimeMs != null).map((l) => l.responseTimeMs!);
    const summaryP95 = perfPercentile(allMs, 95) ?? 0;

    const endpointRows = endpoints.map((ep) => {
      const epLogs = logs.filter((l) => l.endpointId === ep.id);
      const ms = epLogs.filter((l) => l.success && l.responseTimeMs != null).map((l) => l.responseTimeMs!);
      const slow = epLogs.filter(
        (l) =>
          l.success &&
          l.responseTimeMs != null &&
          l.responseTimeMs > PERFORMANCE_SLOW_MS,
      ).length;
      const p50v = perfPercentile(ms, 50);
      const p75v = perfPercentile(ms, 75);
      const p95v = perfPercentile(ms, 95);
      return {
        id: ep.id,
        method: 'GET',
        path: performancePathFromUrl(ep.endpointUrl),
        provider: ep.provider,
        apdex: Math.round(perfApdex(epLogs, T) * 1000) / 1000,
        slowCount: slow,
        totalCount: epLogs.length,
        p50: p50v != null ? Math.round(p50v) : null,
        p75: p75v != null ? Math.round(p75v) : null,
        p95: p95v != null ? Math.round(p95v) : null,
      };
    });

    return {
      projectId: project.id,
      projectName: project.name,
      hours: safeHours,
      p95ThresholdMs: PERFORMANCE_P95_LINE_MS,
      apdexTargetMs: T,
      summaryApdex: Math.round(summaryApdex * 1000) / 1000,
      summaryP95Ms: Math.round(summaryP95),
      series: series.map((s) => ({
        ...s,
        apdex: Math.round(s.apdex * 1000) / 1000,
      })),
      endpoints: endpointRows,
    };
  }

  /**
   * Uptime / downtime timeline from probe logs: state between checks is the outcome of the previous probe.
   */
  async getEndpointUptimeTimeline(
    endpointId: string,
    userRole: UserRole,
    userOrgId: string | null,
    hours: number,
  ) {
    const endpoint = await this.getEndpointOrThrow(endpointId);
    await this.ensureProjectAccess(endpoint.projectId, userRole, userOrgId);

    const UPTIME_H_MIN = 5 / 60;
    const UPTIME_H_MAX = 24 * 90;
    const safeHours = Math.min(Math.max(hours, UPTIME_H_MIN), UPTIME_H_MAX);
    const rangeEnd = new Date();
    const rangeStart = new Date(rangeEnd.getTime() - safeHours * 60 * 60 * 1000);
    const rs = rangeStart.getTime();

    const prior = await this.prisma.apiHealthLog.findFirst({
      where: { endpointId, createdAt: { lt: rangeStart } },
      orderBy: { createdAt: 'desc' },
      select: { success: true, createdAt: true },
    });

    const inWindow = await this.prisma.apiHealthLog.findMany({
      where: {
        endpointId,
        createdAt: { gte: rangeStart, lte: rangeEnd },
      },
      orderBy: { createdAt: 'asc' },
      select: { success: true, createdAt: true },
    });

    type SegState = 'up' | 'down' | 'unknown';
    const segments: { start: Date; end: Date; state: SegState }[] = [];

    if (inWindow.length === 0) {
      if (prior) {
        segments.push({
          start: rangeStart,
          end: rangeEnd,
          state: prior.success ? 'up' : 'down',
        });
      } else {
        segments.push({ start: rangeStart, end: rangeEnd, state: 'unknown' });
      }
    } else {
      const firstT = inWindow[0]!.createdAt.getTime();
      if (rs < firstT) {
        const state: SegState = prior ? (prior.success ? 'up' : 'down') : 'unknown';
        segments.push({
          start: rangeStart,
          end: inWindow[0]!.createdAt,
          state,
        });
      }
      for (let i = 0; i < inWindow.length - 1; i++) {
        const cur = inWindow[i]!;
        const next = inWindow[i + 1]!;
        segments.push({
          start: cur.createdAt,
          end: next.createdAt,
          state: cur.success ? 'up' : 'down',
        });
      }
      const last = inWindow[inWindow.length - 1]!;
      segments.push({
        start: last.createdAt,
        end: rangeEnd,
        state: last.success ? 'up' : 'down',
      });
    }

    let upMs = 0;
    let downMs = 0;
    let unknownMs = 0;
    for (const s of segments) {
      const ms = Math.max(0, s.end.getTime() - s.start.getTime());
      if (s.state === 'up') upMs += ms;
      else if (s.state === 'down') downMs += ms;
      else unknownMs += ms;
    }

    const known = upMs + downMs;
    const upPercentOfKnown =
      known > 0 ? Math.round((upMs / known) * 1000) / 10 : null;

    return {
      endpointId,
      rangeStart: rangeStart.toISOString(),
      rangeEnd: rangeEnd.toISOString(),
      hours: safeHours,
      upMs,
      downMs,
      unknownMs,
      upPercentOfKnown,
      segments: segments.map((s) => ({
        start: s.start.toISOString(),
        end: s.end.toISOString(),
        state: s.state,
      })),
    };
  }

  private async ensureProjectAccess(
    projectId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ): Promise<void> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) throw new NotFoundException('Project not found');
    if (isSystemAdmin(userRole)) return;
    if (!userOrgId || project.organizationId !== userOrgId) {
      throw new ForbiddenException('Access denied to this project');
    }
  }
}
