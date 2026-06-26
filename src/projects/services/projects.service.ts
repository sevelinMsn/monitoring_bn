import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProjectDto } from '../dto/create-project.dto';
import { ProjectResponseDto } from '../dto/project-response.dto';
import { randomBytes } from 'crypto';
import { canCreateProjects, isSystemAdmin } from '../../common/guards/roles.helper';
import { UserRole } from '@prisma/client';

@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}

  private generateApiKey(): string {
    return `sk_${randomBytes(32).toString('hex')}`;
  }

  async createProject(
    userId: string,
    userRole: UserRole,
    userOrgId: string | null,
    createProjectDto: CreateProjectDto,
  ): Promise<ProjectResponseDto> {
    // Super Admin can create for any org (organizationId in body); Org Owner for their org only
    if (!canCreateProjects(userRole, userOrgId)) {
      throw new ForbiddenException(
        'Only system admins, organization owners, or managers (with an organization) can create projects',
      );
    }

    let organizationId: string;
    if (userRole === UserRole.SUPER_ADMIN || userRole === UserRole.ADMIN) {
      if (!createProjectDto.organizationId) {
        throw new BadRequestException(
          'Super Admin must provide organizationId when creating a project',
        );
      }
      organizationId = createProjectDto.organizationId;
    } else {
      if (!userOrgId) {
        throw new ForbiddenException('Organization context required');
      }
      organizationId = userOrgId;
    }

    // Verify organization exists
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    // Generate unique API key
    let apiKey: string;
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 10;

    while (!isUnique && attempts < maxAttempts) {
      apiKey = this.generateApiKey();
      const existing = await this.prisma.project.findUnique({
        where: { apiKey },
      });
      if (!existing) {
        isUnique = true;
      }
      attempts++;
    }

    if (!isUnique) {
      throw new BadRequestException('Failed to generate unique API key. Please try again.');
    }

    // Create project
    const project = await this.prisma.project.create({
      data: {
        name: createProjectDto.name,
        apiKey: apiKey!,
        organizationId,
      },
    });

    return project;
  }

  async getProjects(
    userId: string,
    userRole: UserRole,
    userOrgId: string | null,
    organizationIdFilter?: string | null,
  ): Promise<ProjectResponseDto[]> {
    // Super Admin can see all projects or filter by organizationId
    if (isSystemAdmin(userRole)) {
      const where = organizationIdFilter ? { organizationId: organizationIdFilter } : {};
      const projects = await this.prisma.project.findMany({
        where,
        include: {
          organization: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      return projects.map((p) => ({
        id: p.id,
        name: p.name,
        apiKey: p.apiKey,
        organizationId: p.organizationId,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
    }

    if (!userOrgId) {
      return [];
    }

    const projects = await this.prisma.project.findMany({
      where: {
        organizationId: userOrgId,
      },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return projects.map((p) => ({
      id: p.id,
      name: p.name,
      apiKey: p.apiKey,
      organizationId: p.organizationId,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  }

  async getProjectById(
    projectId: string,
    userId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ): Promise<ProjectResponseDto> {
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

    if (isSystemAdmin(userRole)) {
      return {
        id: project.id,
        name: project.name,
        apiKey: project.apiKey,
        organizationId: project.organizationId,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      };
    }

    if (!userOrgId || project.organizationId !== userOrgId) {
      throw new ForbiddenException('Access denied to this project');
    }

    return {
      id: project.id,
      name: project.name,
      apiKey: project.apiKey,
      organizationId: project.organizationId,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };
  }

  async getProjectByApiKey(apiKey: string) {
    const project = await this.prisma.project.findUnique({
      where: { apiKey },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return project;
  }
}
