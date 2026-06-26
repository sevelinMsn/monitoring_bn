# System Workflow Documentation

## Overview

This system is designed for **Project Owners** (Organization Owners) who register themselves and manage their teams. API keys are generated for developers to log transactions.

## User Flow

### 1. Project Owner Registration

Project owners register themselves and automatically get an organization created.

```http
POST /auth/register
Content-Type: application/json

{
  "email": "owner@company.com",
  "password": "SecurePass123",
  "firstName": "John",
  "lastName": "Doe",
  "role": "ORGANIZATION_OWNER",
  "organizationName": "My Company"
}
```

**Important:** 
- `organizationName` is **required** when `role` is `ORGANIZATION_OWNER`
- An organization is automatically created and assigned to the owner
- The owner receives a JWT token upon successful registration

Response:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid",
    "email": "owner@company.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "ORGANIZATION_OWNER",
    "organizationId": "org-uuid"
  }
}
```

### 2. Add Team Members

After registration, the project owner can add team members to their organization.

```http
POST /team/members
Authorization: Bearer <owner_jwt_token>
Content-Type: application/json

{
  "email": "developer@company.com",
  "password": "DevPass123",
  "firstName": "Jane",
  "lastName": "Developer",
  "role": "DEVELOPER"
}
```

**Available roles for team members:**
- `DEVELOPER` (default) - Can use API keys to log transactions
- `MANAGER` - Can view projects and metrics

**Note:** Cannot add another `ORGANIZATION_OWNER` as a team member.

### 3. Create Projects & Generate API Keys

Only organization owners can create projects. Each project gets a unique API key.

```http
POST /projects
Authorization: Bearer <owner_jwt_token>
Content-Type: application/json

{
  "name": "Production API"
}
```

Response:
```json
{
  "id": "project-uuid",
  "name": "Production API",
  "apiKey": "sk_a1b2c3d4e5f6...",
  "organizationId": "org-uuid",
  "createdAt": "2026-02-19T10:00:00.000Z",
  "updatedAt": "2026-02-19T10:00:00.000Z"
}
```

**Important:** 
- Only organization owners can create projects
- API keys are unique and cannot be regenerated
- Store API keys securely - they're used for transaction logging

### 4. Developers Use API Keys to Log Transactions

Developers (or any team member) use the API key to post transaction logs. **No JWT token needed** - only the API key.

```http
POST /api/logs
x-api-key: sk_a1b2c3d4e5f6...
Content-Type: application/json

{
  "provider": "MTN",
  "amount": 50000,
  "request_sent_at": "2026-02-19T10:00:00Z",
  "response_received_at": "2026-02-19T10:00:04Z",
  "http_status": 200,
  "provider_status": "SUCCESS",
  "callback_received_at": "2026-02-19T10:00:05Z"
}
```

## Complete Workflow Example

### Step 1: Owner Registers
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@mtn.com",
    "password": "OwnerPass123",
    "firstName": "Michael",
    "lastName": "Owusu",
    "role": "ORGANIZATION_OWNER",
    "organizationName": "MTN Mobile Money"
  }'
```

### Step 2: Owner Adds Developer
```bash
curl -X POST http://localhost:3000/team/members \
  -H "Authorization: Bearer <owner_jwt_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "dev@mtn.com",
    "password": "DevPass123",
    "firstName": "Kwame",
    "lastName": "Asante",
    "role": "DEVELOPER"
  }'
```

### Step 3: Owner Creates Project
```bash
curl -X POST http://localhost:3000/projects \
  -H "Authorization: Bearer <owner_jwt_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "MTN Production API"
  }'
```

### Step 4: Developer Uses API Key to Log Transactions
```bash
curl -X POST http://localhost:3000/api/logs \
  -H "x-api-key: sk_<api_key_from_step_3>" \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "MTN",
    "amount": 50000,
    "http_status": 200,
    "provider_status": "SUCCESS"
  }'
```

## Team Management Endpoints

### Get All Team Members
```http
GET /team/members
Authorization: Bearer <owner_jwt_token>
```

### Update Member Role
```http
PATCH /team/members/:id/role
Authorization: Bearer <owner_jwt_token>
Content-Type: application/json

{
  "role": "MANAGER"
}
```

### Remove Member (Deactivate)
```http
DELETE /team/members/:id
Authorization: Bearer <owner_jwt_token>
```

### Activate Member
```http
PATCH /team/members/:id/activate
Authorization: Bearer <owner_jwt_token>
```

## Permissions Summary

| Role | Can Register | Can Create Projects | Can Add Members | Can Use API Keys |
|------|-------------|---------------------|-----------------|------------------|
| **SUPER_ADMIN** | ❌ (seed only) | ✅ (any org) | ✅ (any org) | ✅ |
| **ADMIN** | ❌ | ✅ (any org) | ✅ (any org) | ✅ |
| **ORGANIZATION_OWNER** | ✅ (with org name) | ✅ (own org) | ✅ (own org) | ✅ |
| **MANAGER** | ❌ (added by owner) | ❌ | ❌ | ✅ |
| **DEVELOPER** | ❌ (added by owner) | ❌ | ❌ | ✅ |
| **VIEWER** | ❌ (added by owner) | ❌ | ❌ | View only |

## Key Points

1. **No Admin Involvement**: Project owners register themselves - no admin needed
2. **Auto Organization Creation**: When an owner registers, their organization is created automatically
3. **Team Management**: Owners can add, remove, and manage team members
4. **API Keys for Developers**: API keys are generated when projects are created, used by developers for logging
5. **Role-Based Access**: Different roles have different permissions
6. **Soft Delete**: Members are deactivated (not deleted) when removed

## Security Notes

- API keys are unique and tied to specific projects
- API keys never expire but can be revoked by deleting the project
- Use HTTPS in production to protect API keys
- Store API keys securely - they provide full access to log transactions for that project
- Only organization owners can create projects and manage teams
