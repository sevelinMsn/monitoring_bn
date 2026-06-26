import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { TeamService } from '../services/team.service';
import { AddMemberDto } from '../dto/add-member.dto';
import { UpdateMemberRoleDto } from '../dto/update-member-role.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('team')
@Controller('team')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.ORGANIZATION_OWNER)
@ApiBearerAuth('JWT-auth')
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Post('members')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Add a new team member',
    description:
      'Adds a new member to the organization. Super Admin must provide organizationId. Organization Owner adds to their own organization.',
  })
  @ApiResponse({ status: 201, description: 'Member added successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient permissions' })
  @ApiResponse({ status: 409, description: 'User already exists' })
  async addMember(@Body() addMemberDto: AddMemberDto, @CurrentUser() user: any) {
    return this.teamService.addMember(
      user.id,
      user.role,
      user.organizationId,
      addMemberDto.organizationId ?? null,
      addMemberDto,
    );
  }

  @Get('members')
  @ApiOperation({
    summary: 'Get all team members',
    description:
      'Retrieves all members of the organization. Super Admin can pass organizationId to view any organization members.',
  })
  @ApiQuery({
    name: 'organizationId',
    required: false,
    description: 'Organization ID (Super Admin only)',
  })
  @ApiResponse({ status: 200, description: 'List of team members' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getTeamMembers(
    @CurrentUser() user: any,
    @Query('organizationId') organizationId?: string,
  ) {
    return this.teamService.getTeamMembers(
      user.id,
      user.role,
      user.organizationId,
      organizationId || undefined,
    );
  }

  @Patch('members/:id/role')
  @ApiOperation({ summary: 'Update member role' })
  @ApiParam({ name: 'id', description: 'Member ID' })
  @ApiResponse({ status: 200, description: 'Member role updated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async updateMemberRole(
    @Param('id') memberId: string,
    @Body() updateRoleDto: UpdateMemberRoleDto,
    @CurrentUser() user: any,
  ) {
    return this.teamService.updateMemberRole(
      memberId,
      user.id,
      user.role,
      user.organizationId,
      updateRoleDto,
    );
  }

  @Delete('members/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remove a team member',
    description: 'Deactivates a team member (soft delete)',
  })
  @ApiParam({ name: 'id', description: 'Member ID' })
  @ApiResponse({ status: 200, description: 'Member removed successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async removeMember(@Param('id') memberId: string, @CurrentUser() user: any) {
    return this.teamService.removeMember(
      memberId,
      user.id,
      user.role,
      user.organizationId,
    );
  }

  @Patch('members/:id/activate')
  @ApiOperation({ summary: 'Activate a team member' })
  @ApiParam({ name: 'id', description: 'Member ID' })
  @ApiResponse({ status: 200, description: 'Member activated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async activateMember(@Param('id') memberId: string, @CurrentUser() user: any) {
    return this.teamService.activateMember(memberId, user.role, user.organizationId);
  }
}
