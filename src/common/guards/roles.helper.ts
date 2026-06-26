import { UserRole } from '@prisma/client';

/** System-level roles: can access all organizations */
export const SYSTEM_ROLES: UserRole[] = [UserRole.SUPER_ADMIN, UserRole.ADMIN];

/** Organization admin: full control within one organization */
export const ORG_ADMIN_ROLE = UserRole.ORGANIZATION_OWNER;

/** Roles that can be assigned to members within an organization (by org owner) */
export const ORG_MEMBER_ROLES: UserRole[] = [
  UserRole.MANAGER,
  UserRole.DEVELOPER,
  UserRole.VIEWER,
];

export function isSystemAdmin(role: UserRole): boolean {
  return SYSTEM_ROLES.includes(role);
}

export function isOrgAdmin(role: UserRole): boolean {
  return role === ORG_ADMIN_ROLE;
}

export function canManageOrganization(role: UserRole): boolean {
  return isSystemAdmin(role) || isOrgAdmin(role);
}

/** Org Owner and Manager may create projects within their organization (when `organizationId` is set). */
export function canCreateProjects(role: UserRole, organizationId: string | null): boolean {
  if (isSystemAdmin(role)) return true;
  if (
    (role === ORG_ADMIN_ROLE || role === UserRole.MANAGER) &&
    organizationId
  ) {
    return true;
  }
  return false;
}

export function canAddTeamMembers(role: UserRole, organizationId: string | null): boolean {
  if (isSystemAdmin(role)) return true;
  if (role === ORG_ADMIN_ROLE && organizationId) return true;
  return false;
}

export function canUseApiKeys(role: UserRole): boolean {
  const allowed: UserRole[] = [UserRole.DEVELOPER, UserRole.MANAGER, UserRole.VIEWER, ORG_ADMIN_ROLE];
  return allowed.includes(role) || isSystemAdmin(role);
}

export function isAllowedOrgMemberRole(role: UserRole): boolean {
  return ORG_MEMBER_ROLES.includes(role);
}
