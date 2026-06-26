# Roles & Permissions

## Role Types

### System role (no organization)

- **SUPER_ADMIN** – Full control over the entire system. Can manage all organizations, create projects for any org, add members to any org, view all data.
- **ADMIN** – Same as SUPER_ADMIN (backward compatibility). Cannot be assigned via public registration.

### Organization roles

- **ORGANIZATION_OWNER** – Admin for one organization. Can do everything inside that org: create projects, add/remove members, assign roles (MANAGER, DEVELOPER, VIEWER), generate API keys.
- **MANAGER** – Org-level. Can manage projects and view metrics within the organization.
- **DEVELOPER** – Org-level. Can use API keys to send transaction logs and view project data.
- **VIEWER** – Org-level. View-only access (dashboard, logs).

## Who can do what

| Action | SUPER_ADMIN | ADMIN | ORGANIZATION_OWNER | MANAGER | DEVELOPER | VIEWER |
|--------|-------------|-------|---------------------|---------|-----------|--------|
| Control entire system | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Create projects | ✅ (any org) | ✅ (any org) | ✅ (own org) | ❌ | ❌ | ❌ |
| Add/remove team members | ✅ (any org) | ✅ (any org) | ✅ (own org) | ❌ | ❌ | ❌ |
| Assign org roles | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| View all organizations | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| View own org projects | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Use API keys (send logs) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ (view only) |
| Register as this role | ❌ | ❌ | ✅ (with org name) | ❌ | ❌ | ❌ |

## Registration rules

- **SUPER_ADMIN / ADMIN** – Cannot register via `/auth/register`. Created via seed or by another Super Admin.
- **ORGANIZATION_OWNER** – Can self-register. Must send `organizationName`; an organization is created and assigned to them.
- **MANAGER, DEVELOPER, VIEWER** – Cannot self-register for a new org. They are added by an Organization Owner (or Super Admin) to an existing organization.

## Organization member roles

When an **Organization Owner** (or Super Admin) adds a member, they can only assign:

- **MANAGER**
- **DEVELOPER**
- **VIEWER**

They cannot assign ORGANIZATION_OWNER, SUPER_ADMIN, or ADMIN via “add member”.

## API summary

- **Super Admin** – Login with seed user `superadmin@monitoring.com` / `SuperAdmin@123`. Use `organizationId` in body/query when creating projects or managing team for a specific org.
- **Organization Owner** – Register with `role: "ORGANIZATION_OWNER"` and `organizationName`. Then create projects, add members, assign roles.
- **Developers** – Use project API keys (from owner) to `POST /api/logs`; no JWT needed for logging.
