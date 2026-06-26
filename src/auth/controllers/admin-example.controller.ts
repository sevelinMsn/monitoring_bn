import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

/**
 * Example controller demonstrating role-based access control
 * This shows how to protect routes with specific roles
 */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminExampleController {
  /**
   * Only ADMIN and MANAGER can access this endpoint
   */
  @Get('dashboard')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  getDashboard(@CurrentUser() user: any) {
    return {
      message: 'Admin dashboard',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    };
  }

  /**
   * Only ADMIN can access this endpoint
   */
  @Get('users')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  getAllUsers(@CurrentUser() user: any) {
    return {
      message: 'List all users (Admin only)',
      currentUser: user.email,
    };
  }

  /**
   * ADMIN, MANAGER, and ORGANIZATION_OWNER can access
   */
  @Get('organizations')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER, UserRole.ORGANIZATION_OWNER)
  getOrganizations(@CurrentUser() user: any) {
    return {
      message: 'List organizations',
      userRole: user.role,
      organizationId: user.organizationId,
    };
  }
}
