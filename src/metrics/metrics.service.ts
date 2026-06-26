import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@prisma/client';
import { isSystemAdmin } from '../common/guards/roles.helper';
import {
  TransactionMetricsDto,
  OverviewMetricsDto,
  ProviderComparisonDto,
} from './dto/metrics-response.dto';
import { ProjectTransactionTimeSeriesDto } from './dto/transaction-timeseries.dto';

const STUCK_TRANSACTION_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

@Injectable()
export class MetricsService {
  constructor(private prisma: PrismaService) {}

  private stuckTransactionThresholdMs(): number {
    return STUCK_TRANSACTION_THRESHOLD_MS;
  }

  async getProjectMetrics(
    projectId: string,
    userRole: UserRole,
    userOrgId: string | null,
    startDate?: Date,
    endDate?: Date,
  ): Promise<TransactionMetricsDto[]> {
    await this.ensureProjectAccess(projectId, userRole, userOrgId);

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const periodStart = startDate || new Date(Date.now() - 24 * 60 * 60 * 1000); // Default: last 24h
    const periodEnd = endDate || new Date();

    const logs = await this.prisma.transactionLog.findMany({
      where: {
        projectId,
        createdAt: {
          gte: periodStart,
          lte: periodEnd,
        },
      },
    });

    return this.calculateMetricsByProvider(logs, {
      projectId: project.id,
      projectName: project.name,
      organizationId: project.organizationId,
      organizationName: project.organization.name,
      periodStart,
      periodEnd,
    });
  }

  /**
   * Bucketed counts + success rate for charts (hourly if window ≤48h, else daily).
   */
  async getProjectTransactionTimeSeries(
    projectId: string,
    userRole: UserRole,
    userOrgId: string | null,
    hours: number,
  ): Promise<ProjectTransactionTimeSeriesDto> {
    await this.ensureProjectAccess(projectId, userRole, userOrgId);

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true },
    });
    if (!project) throw new NotFoundException('Project not found');

    const safeHours = Math.min(Math.max(hours, 1), 24 * 90);
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - safeHours * 60 * 60 * 1000);

    const logs = await this.prisma.transactionLog.findMany({
      where: {
        projectId,
        createdAt: { gte: periodStart, lte: periodEnd },
      },
      select: {
        createdAt: true,
        httpStatus: true,
        providerStatus: true,
        requestSentAt: true,
        responseReceivedAt: true,
      },
    });

    const useHourly = safeHours <= 48;
    const bucketMs = useHourly ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const numBuckets = useHourly
      ? Math.min(Math.ceil(safeHours), 90 * 24)
      : Math.min(Math.ceil(safeHours / 24), 90);

    const isSuccess = (l: {
      httpStatus: number | null;
      providerStatus: string | null;
    }) => l.httpStatus === 200 && l.providerStatus === 'SUCCESS';

    const series: ProjectTransactionTimeSeriesDto['series'] = [];

    for (let i = 0; i < numBuckets; i++) {
      const bucketStart = new Date(periodStart.getTime() + i * bucketMs);
      const bucketEnd = new Date(Math.min(bucketStart.getTime() + bucketMs, periodEnd.getTime()));
      if (bucketStart >= periodEnd) break;

      const inBucket = logs.filter((l) => l.createdAt >= bucketStart && l.createdAt < bucketEnd);
      const total = inBucket.length;
      const success = inBucket.filter(isSuccess).length;
      const failed = total - success;
      const successRate = total > 0 ? Math.round((success / total) * 1000) / 10 : 0;

      const responseTimes = inBucket
        .filter((l) => l.requestSentAt && l.responseReceivedAt)
        .map((l) => l.responseReceivedAt!.getTime() - l.requestSentAt!.getTime());
      const avgResponseMs =
        responseTimes.length > 0
          ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
          : 0;

      series.push({
        t: bucketEnd.toISOString(),
        total,
        success,
        failed,
        successRate,
        avgResponseMs,
      });
    }

    return {
      projectId: project.id,
      projectName: project.name,
      hours: safeHours,
      bucket: useHourly ? 'hour' : 'day',
      series,
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
    };
  }

  async getOrganizationMetrics(
    organizationId: string,
    userRole: UserRole,
    userOrgId: string | null,
    startDate?: Date,
    endDate?: Date,
  ): Promise<TransactionMetricsDto[]> {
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

    const projects = await this.prisma.project.findMany({
      where: { organizationId },
      select: { id: true },
    });

    const projectIds = projects.map((p) => p.id);

    if (projectIds.length === 0) {
      return [];
    }

    const periodStart = startDate || new Date(Date.now() - 24 * 60 * 60 * 1000);
    const periodEnd = endDate || new Date();

    const logs = await this.prisma.transactionLog.findMany({
      where: {
        projectId: { in: projectIds },
        createdAt: {
          gte: periodStart,
          lte: periodEnd,
        },
      },
      include: {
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
    });

    return this.calculateMetricsByProvider(logs, {
      organizationId: org.id,
      organizationName: org.name,
      periodStart,
      periodEnd,
    });
  }

  async getSystemMetrics(
    userRole: UserRole,
    organizationId: string | null,
    projectId: string | null,
    startDate?: Date,
    endDate?: Date,
  ): Promise<TransactionMetricsDto[]> {
    if (!isSystemAdmin(userRole)) {
      throw new ForbiddenException('Only Super Admin can access system-wide metrics');
    }

    const periodStart = startDate || new Date(Date.now() - 24 * 60 * 60 * 1000);
    const periodEnd = endDate || new Date();

    const where: {
      projectId?: string | { in: string[] };
      createdAt?: { gte: Date; lte: Date };
    } = {
      createdAt: {
        gte: periodStart,
        lte: periodEnd,
      },
    };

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

    const logs = await this.prisma.transactionLog.findMany({
      where,
      include: {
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
    });

    return this.calculateMetricsByProvider(logs, {
      periodStart,
      periodEnd,
    });
  }

  async getOverviewMetrics(
    projectId: string | null,
    organizationId: string | null,
    userRole: UserRole,
    userOrgId: string | null,
  ): Promise<OverviewMetricsDto> {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();

    const where: {
      projectId?: string | { in: string[] };
      createdAt?: { gte: Date; lte: Date };
    } = {
      createdAt: {
        gte: todayStart,
        lte: todayEnd,
      },
    };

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
          return this.emptyOverviewMetrics();
        }
      } else if (projectId) {
        where.projectId = projectId;
      }
    } else {
      if (!projectId && !userOrgId) {
        throw new BadRequestException('Project ID or organization context required');
      }
      if (projectId) {
        await this.ensureProjectAccess(projectId, userRole, userOrgId);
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
          return this.emptyOverviewMetrics();
        }
      }
    }

    const logs = await this.prisma.transactionLog.findMany({
      where,
    });

    const total = logs.length;
    const successful = logs.filter((l) => l.httpStatus === 200 && l.providerStatus === 'SUCCESS').length;
    const failed = total - successful;

    const successRate = total > 0 ? (successful / total) * 100 : 0;
    const failureRate = total > 0 ? (failed / total) * 100 : 0;

    const responseTimes = logs
      .filter((l) => l.requestSentAt && l.responseReceivedAt)
      .map((l) => {
        const start = l.requestSentAt!.getTime();
        const end = l.responseReceivedAt!.getTime();
        return end - start;
      });

    const avgResponseTimeMs =
      responseTimes.length > 0 ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length) : 0;

    const callbackDelays = logs
      .filter((l) => l.requestSentAt && l.callbackReceivedAt)
      .map((l) => {
        const start = l.requestSentAt!.getTime();
        const end = l.callbackReceivedAt!.getTime();
        return end - start;
      });

    const avgCallbackDelayMs =
      callbackDelays.length > 0
        ? Math.round(callbackDelays.reduce((a, b) => a + b, 0) / callbackDelays.length)
        : 0;

    const now = Date.now();
    const stuckTransactions = logs.filter((l) => {
      if (!l.requestSentAt) return false;
      const elapsed = now - l.requestSentAt.getTime();
      return elapsed > this.stuckTransactionThresholdMs() && !l.callbackReceivedAt;
    }).length;

    return {
      totalTransactionsToday: total,
      successfulTransactionsToday: successful,
      failedTransactionsToday: failed,
      overallSuccessRate: Math.round(successRate * 10) / 10,
      overallFailureRate: Math.round(failureRate * 10) / 10,
      avgResponseTimeMs,
      avgCallbackDelayMs,
      totalStuckTransactions: stuckTransactions,
    };
  }

  async getProviderComparison(
    projectId: string | null,
    organizationId: string | null,
    userRole: UserRole,
    userOrgId: string | null,
    startDate?: Date,
    endDate?: Date,
  ): Promise<ProviderComparisonDto[]> {
    const periodStart = startDate || new Date(Date.now() - 24 * 60 * 60 * 1000);
    const periodEnd = endDate || new Date();

    const where: {
      projectId?: string | { in: string[] };
      createdAt?: { gte: Date; lte: Date };
    } = {
      createdAt: {
        gte: periodStart,
        lte: periodEnd,
      },
    };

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
    } else {
      if (!projectId && !userOrgId) {
        throw new BadRequestException('Project ID or organization context required');
      }
      if (projectId) {
        await this.ensureProjectAccess(projectId, userRole, userOrgId);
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

    const logs = await this.prisma.transactionLog.findMany({
      where,
      include: {
        project: {
          select: {
            id: true,
            organizationId: true,
          },
        },
      },
    });

    const providerMap = new Map<string, typeof logs>();
    for (const log of logs) {
      if (!providerMap.has(log.provider)) {
        providerMap.set(log.provider, []);
      }
      providerMap.get(log.provider)!.push(log);
    }

    const comparisons: ProviderComparisonDto[] = [];

    for (const [provider, providerLogs] of providerMap.entries()) {
      const total = providerLogs.length;
      const successful = providerLogs.filter((l) => l.httpStatus === 200 && l.providerStatus === 'SUCCESS').length;
      const failed = total - successful;
      const successRate = total > 0 ? (successful / total) * 100 : 0;
      const failureRate = total > 0 ? (failed / total) * 100 : 0;

      const responseTimes = providerLogs
        .filter((l) => l.requestSentAt && l.responseReceivedAt)
        .map((l) => {
          const start = l.requestSentAt!.getTime();
          const end = l.responseReceivedAt!.getTime();
          return end - start;
        });

      const avgResponseTimeMs =
        responseTimes.length > 0
          ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
          : 0;

      const callbackDelays = providerLogs
        .filter((l) => l.requestSentAt && l.callbackReceivedAt)
        .map((l) => {
          const start = l.requestSentAt!.getTime();
          const end = l.callbackReceivedAt!.getTime();
          return end - start;
        });

      const avgCallbackDelayMs =
        callbackDelays.length > 0
          ? Math.round(callbackDelays.reduce((a, b) => a + b, 0) / callbackDelays.length)
          : 0;

      const now = Date.now();
      const stuckTransactions = providerLogs.filter((l) => {
        if (!l.requestSentAt) return false;
        const elapsed = now - l.requestSentAt.getTime();
        return elapsed > this.stuckTransactionThresholdMs() && !l.callbackReceivedAt;
      }).length;

      const firstLog = providerLogs[0];
      comparisons.push({
        provider,
        successRate: Math.round(successRate * 10) / 10,
        failureRate: Math.round(failureRate * 10) / 10,
        avgResponseTimeMs,
        avgCallbackDelayMs,
        stuckTransactions,
        totalTransactions: total,
        ...(isSystemAdmin(userRole) && firstLog
          ? {
              projectId: firstLog.project.id,
              organizationId: firstLog.project.organizationId,
            }
          : {}),
      });
    }

    return comparisons.sort((a, b) => b.totalTransactions - a.totalTransactions);
  }

  private calculateMetricsByProvider(
    logs: any[],
    context: {
      projectId?: string;
      projectName?: string;
      organizationId?: string;
      organizationName?: string;
      periodStart: Date;
      periodEnd: Date;
    },
  ): TransactionMetricsDto[] {
    const providerMap = new Map<string, typeof logs>();
    for (const log of logs) {
      if (!providerMap.has(log.provider)) {
        providerMap.set(log.provider, []);
      }
      providerMap.get(log.provider)!.push(log);
    }

    const metrics: TransactionMetricsDto[] = [];

    for (const [provider, providerLogs] of providerMap.entries()) {
      const total = providerLogs.length;
      const successful = providerLogs.filter((l) => l.httpStatus === 200 && l.providerStatus === 'SUCCESS').length;
      const failed = total - successful;
      const successRate = total > 0 ? (successful / total) * 100 : 0;
      const failureRate = total > 0 ? (failed / total) * 100 : 0;

      const httpErrors = providerLogs.filter((l) => l.httpStatus && l.httpStatus >= 400 && l.httpStatus < 500).length;
      const serverErrors = providerLogs.filter((l) => l.httpStatus && l.httpStatus >= 500).length;
      const providerErrors = providerLogs.filter((l) => l.providerStatus === 'FAILED' && l.httpStatus === 200).length;
      const userErrors = httpErrors;

      const responseTimes = providerLogs
        .filter((l) => l.requestSentAt && l.responseReceivedAt)
        .map((l) => {
          const start = l.requestSentAt!.getTime();
          const end = l.responseReceivedAt!.getTime();
          return end - start;
        });

      const avgResponseTimeMs =
        responseTimes.length > 0
          ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
          : 0;

      const callbackDelays = providerLogs
        .filter((l) => l.requestSentAt && l.callbackReceivedAt)
        .map((l) => {
          const start = l.requestSentAt!.getTime();
          const end = l.callbackReceivedAt!.getTime();
          return end - start;
        });

      const avgCallbackDelayMs =
        callbackDelays.length > 0
          ? Math.round(callbackDelays.reduce((a, b) => a + b, 0) / callbackDelays.length)
          : 0;

      const now = Date.now();
      const stuckTransactions = providerLogs.filter((l) => {
        if (!l.requestSentAt) return false;
        const elapsed = now - l.requestSentAt.getTime();
        return elapsed > this.stuckTransactionThresholdMs() && !l.callbackReceivedAt;
      }).length;

      metrics.push({
        provider,
        ...(context.projectId && { projectId: context.projectId }),
        ...(context.projectName && { projectName: context.projectName }),
        ...(context.organizationId && { organizationId: context.organizationId }),
        ...(context.organizationName && { organizationName: context.organizationName }),
        totalTransactions: total,
        successfulTransactions: successful,
        failedTransactions: failed,
        successRate: Math.round(successRate * 10) / 10,
        failureRate: Math.round(failureRate * 10) / 10,
        httpErrorCount: httpErrors + serverErrors,
        providerErrorCount: providerErrors,
        userErrorCount: userErrors,
        avgResponseTimeMs,
        avgCallbackDelayMs,
        stuckTransactions,
        periodStart: context.periodStart,
        periodEnd: context.periodEnd,
      });
    }

    return metrics.sort((a, b) => b.totalTransactions - a.totalTransactions);
  }

  private emptyOverviewMetrics(): OverviewMetricsDto {
    return {
      totalTransactionsToday: 0,
      successfulTransactionsToday: 0,
      failedTransactionsToday: 0,
      overallSuccessRate: 0,
      overallFailureRate: 0,
      avgResponseTimeMs: 0,
      avgCallbackDelayMs: 0,
      totalStuckTransactions: 0,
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
