import {
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AddMemberDto } from '../dto/add-member.dto';
import { UpdateMemberRoleDto } from '../dto/update-member-role.dto';
import * as bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { canAddTeamMembers, isAllowedOrgMemberRole } from '../../common/guards/roles.helper';

@Injectable()
export class TeamService {
  constructor(private prisma: PrismaService) {}

  async addMember(
    userId: string,
    userRole: UserRole,
    userOrgId: string | null,
    organizationId: string | null,
    addMemberDto: AddMemberDto,
  ) {
    // Super Admin can add to any org (must pass organizationId); Org Owner only to their org
    const targetOrgId = canAddTeamMembers(userRole as UserRole, userOrgId)
      ? (organizationId || userOrgId)
      : null;

    if (!targetOrgId) {
      throw new ForbiddenException(
        'You must be an organization owner or super admin to add members',
      );
    }

    // If not super admin, cannot add to a different org
    if (userOrgId && organizationId && organizationId !== userOrgId) {
      throw new ForbiddenException('You can only add members to your own organization');
    }

    // Check if user already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: addMemberDto.email },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(addMemberDto.password, 10);

    // Only organization-level roles: MANAGER, DEVELOPER, VIEWER
    const memberRole = addMemberDto.role || UserRole.DEVELOPER;
    if (!isAllowedOrgMemberRole(memberRole)) {
      throw new BadRequestException(
        'Invalid role. Allowed organization roles: MANAGER, DEVELOPER, VIEWER',
      );
    }

    const member = await this.prisma.user.create({
      data: {
        email: addMemberDto.email,
        password: hashedPassword,
        firstName: addMemberDto.firstName,
        lastName: addMemberDto.lastName,
        role: memberRole,
        organizationId: targetOrgId,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        organizationId: true,
        isActive: true,
        createdAt: true,
      },
    });

    return member;
  }

  async getTeamMembers(
    userId: string,
    userRole: UserRole,
    userOrgId: string | null,
    organizationId?: string | null,
  ) {
    // Super Admin can pass organizationId to view any org's team; others only their org
    const targetOrgId = organizationId || userOrgId;
    if (!targetOrgId) {
      throw new ForbiddenException('Organization context is required to view team members');
    }
    if (userOrgId && organizationId && organizationId !== userOrgId) {
      throw new ForbiddenException('You can only view your own organization members');
    }

    const members = await this.prisma.user.findMany({
      where: {
        organizationId: targetOrgId,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return members;
  }

  async updateMemberRole(
    memberId: string,
    userId: string,
    userRole: UserRole,
    userOrgId: string | null,
    updateRoleDto: UpdateMemberRoleDto,
  ) {
    const member = await this.prisma.user.findUnique({
      where: { id: memberId },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const canChange =
      (userOrgId && member.organizationId === userOrgId && (userRole === UserRole.ORGANIZATION_OWNER)) ||
      (userRole === UserRole.SUPER_ADMIN || userRole === UserRole.ADMIN);

    if (!canChange) {
      throw new ForbiddenException('You cannot update this member\'s role');
    }

    if (!isAllowedOrgMemberRole(updateRoleDto.role)) {
      throw new BadRequestException(
        'Invalid role. Allowed: MANAGER, DEVELOPER, VIEWER',
      );
    }

    if (memberId === userId) {
      throw new BadRequestException('Cannot change your own role');
    }

    // Update role
    const updatedMember = await this.prisma.user.update({
      where: { id: memberId },
      data: {
        role: updateRoleDto.role,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        organizationId: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return updatedMember;
  }

  async removeMember(
    memberId: string,
    userId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ) {
    const member = await this.prisma.user.findUnique({
      where: { id: memberId },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const canRemove =
      (userOrgId && member.organizationId === userOrgId && (userRole === UserRole.ORGANIZATION_OWNER)) ||
      (userRole === UserRole.SUPER_ADMIN || userRole === UserRole.ADMIN);

    if (!canRemove) {
      throw new ForbiddenException('You cannot remove this member');
    }

    if (memberId === userId) {
      throw new BadRequestException('Cannot remove yourself');
    }

    // Deactivate member instead of deleting (soft delete)
    await this.prisma.user.update({
      where: { id: memberId },
      data: {
        isActive: false,
      },
    });

    return { message: 'Member removed successfully' };
  }

  async activateMember(
    memberId: string,
    userRole: UserRole,
    userOrgId: string | null,
  ) {
    const member = await this.prisma.user.findUnique({
      where: { id: memberId },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const canActivate =
      (userOrgId && member.organizationId === userOrgId && (userRole === UserRole.ORGANIZATION_OWNER)) ||
      (userRole === UserRole.SUPER_ADMIN || userRole === UserRole.ADMIN);

    if (!canActivate) {
      throw new ForbiddenException('You cannot activate this member');
    }

    const updatedMember = await this.prisma.user.update({
      where: { id: memberId },
      data: {
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return updatedMember;
  }
}
