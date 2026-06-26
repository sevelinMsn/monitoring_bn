# Authentication Module Setup Guide

## ✅ What's Been Implemented

### 1. Database Schema (Prisma)
- ✅ User model with roles (ADMIN, MANAGER, ORGANIZATION_OWNER, DEVELOPER)
- ✅ Organization model for multi-tenant support
- ✅ Project model (ready for API key management)
- ✅ TransactionLog and Alert models (ready for future features)

### 2. Authentication Features
- ✅ User registration with role assignment
- ✅ JWT-based login
- ✅ Password hashing with bcrypt
- ✅ User profile endpoint
- ✅ Role-based access control (RBAC)

### 3. Guards & Decorators
- ✅ `JwtAuthGuard` - Protects routes requiring authentication
- ✅ `RolesGuard` - Enforces role-based permissions
- ✅ `@Roles()` decorator - Specify allowed roles
- ✅ `@CurrentUser()` decorator - Access current user in controllers

### 4. DTOs & Validation
- ✅ `RegisterDto` - User registration with validation
- ✅ `LoginDto` - Login credentials validation
- ✅ `AuthResponseDto` - Standardized auth response

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup Database
```bash
# Create .env file with DATABASE_URL
cp .env.example .env

# Generate Prisma Client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed database (creates admin user)
npm run prisma:seed
```

### 3. Start Server
```bash
npm run start:dev
```

## 📝 API Usage Examples

### Register a New User
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "developer@example.com",
    "password": "SecurePass123",
    "firstName": "John",
    "lastName": "Doe",
    "role": "DEVELOPER"
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@monitoring.com",
    "password": "Admin@123"
  }'
```

### Get Profile (Protected Route)
```bash
curl -X GET http://localhost:3000/auth/profile \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## 🔒 Using Role Guards

### Example: Admin-Only Route
```typescript
import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('protected')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProtectedController {
  @Get('admin-only')
  @Roles(UserRole.ADMIN)
  adminOnly(@CurrentUser() user: any) {
    return { message: 'Admin access granted', user };
  }

  @Get('manager-or-admin')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  managerOrAdmin(@CurrentUser() user: any) {
    return { message: 'Manager/Admin access', user };
  }
}
```

## 👥 User Roles

| Role | Description | Use Case |
|------|-------------|----------|
| **ADMIN** | Full system access | System administrators |
| **MANAGER** | Cross-organization management | Team leads, managers |
| **ORGANIZATION_OWNER** | Organization-level access | Client organization owners |
| **DEVELOPER** | Project-level access | Developers sending logs |

## 🔑 Default Users (from seed)

1. **Admin**
   - Email: `admin@monitoring.com`
   - Password: `Admin@123`
   - Role: `ADMIN`

2. **Organization Owner**
   - Email: `owner@demo.com`
   - Password: `Owner@123`
   - Role: `ORGANIZATION_OWNER`
   - Organization: `Demo Organization`

## 📁 File Structure

```
src/
├── auth/
│   ├── controllers/
│   │   ├── auth.controller.ts          # Main auth endpoints
│   │   └── admin-example.controller.ts  # Example RBAC usage
│   ├── services/
│   │   └── auth.service.ts              # Auth business logic
│   ├── dto/
│   │   ├── login.dto.ts
│   │   ├── register.dto.ts
│   │   └── auth-response.dto.ts
│   ├── guards/
│   │   ├── jwt-auth.guard.ts            # JWT authentication guard
│   │   ├── local-auth.guard.ts          # Local strategy guard
│   │   └── roles.guard.ts                # Role-based authorization
│   ├── strategies/
│   │   ├── jwt.strategy.ts              # JWT passport strategy
│   │   └── local.strategy.ts            # Local passport strategy
│   ├── decorators/
│   │   ├── roles.decorator.ts           # @Roles() decorator
│   │   └── current-user.decorator.ts    # @CurrentUser() decorator
│   └── auth.module.ts
├── prisma/
│   ├── prisma.service.ts                # Prisma client service
│   └── prisma.module.ts                 # Global Prisma module
└── main.ts                               # App bootstrap
```

## 🔐 Security Features

- ✅ Password hashing with bcrypt (10 rounds)
- ✅ JWT token expiration (configurable via JWT_EXPIRES_IN)
- ✅ Input validation with class-validator
- ✅ Role-based access control
- ✅ User activation status check
- ✅ Secure password requirements (min 6 chars)

## 🎯 Next Steps

1. **Project Module**: Create project management with API key generation
2. **Logs Module**: Implement transaction logging API
3. **Metrics Module**: Calculate success rates, response times, etc.
4. **Alerts Module**: Set up alert engine for failures
5. **Dashboard Module**: Create API endpoints for frontend

## 🐛 Troubleshooting

### Database Connection Issues
- Verify `DATABASE_URL` in `.env` is correct
- Ensure PostgreSQL is running
- Check database exists: `CREATE DATABASE monitoring_db;`

### JWT Token Issues
- Verify `JWT_SECRET` is set in `.env`
- Check token expiration time
- Ensure token is sent in `Authorization: Bearer <token>` header

### Role Access Denied
- Verify user role matches required roles
- Check `RolesGuard` is applied after `JwtAuthGuard`
- Ensure user is active (`isActive: true`)
