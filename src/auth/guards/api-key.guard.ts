import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    
    // Extract API key from header (x-api-key or Authorization header)
    const apiKey =
      request.headers['x-api-key'] ||
      request.headers['x-apikey'] ||
      (request.headers['authorization']?.startsWith('Bearer ')
        ? request.headers['authorization'].substring(7)
        : null);

    if (!apiKey) {
      throw new UnauthorizedException('API key is required');
    }

    // Validate API key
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

    if (!project) {
      throw new UnauthorizedException('Invalid API key');
    }

    // Attach project info to request
    request.project = {
      id: project.id,
      name: project.name,
      apiKey: project.apiKey,
      organizationId: project.organizationId,
      organization: project.organization,
    };

    return true;
  }
}
