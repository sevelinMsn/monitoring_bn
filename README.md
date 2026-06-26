# Fintech Monitoring & Failure Detection App

A NestJS-based monitoring system for fintech companies to track transaction performance, detect failures, and monitor response times.

## Features

- 🔐 JWT Authentication with role-based access control
- 👥 User Roles: Admin, Manager, Organization Owner, Developer
- 🏢 Multi-organization support
- 📊 Transaction logging and metrics
- 🚨 Alert system for failures and delays
- 📈 Dashboard for analytics

## Tech Stack

- **Backend**: NestJS
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Authentication**: JWT (Passport)
- **Validation**: class-validator, class-transformer

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
# or
yarn install
```

### 2. Database Setup

1. Create a PostgreSQL database:

```sql
CREATE DATABASE monitoring_db;
```

2. Create a `.env` file in the root directory:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/monitoring_db?schema=public"
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
JWT_EXPIRES_IN="7d"
PORT=3000
NODE_ENV=development
```

3. Generate Prisma Client:

```bash
npm run prisma:generate
```

4. Run migrations:

```bash
npm run prisma:migrate
```

5. Seed the database (creates admin user):

```bash
npm run prisma:seed
```

### 3. Default Users Created by Seed

After running the seed script, you'll have:

- **Admin User**:
  - Email: `admin@monitoring.com`
  - Password: `Admin@123`
  - Role: `ADMIN`

- **Organization Owner**:
  - Email: `owner@demo.com`
  - Password: `Owner@123`
  - Role: `ORGANIZATION_OWNER`

### 4. Start the Application

```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod
```

The server will start on `http://localhost:3000`

## API Endpoints

### Authentication

#### Register
```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "role": "DEVELOPER",
  "organizationId": "optional-org-id"
}
```

#### Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "admin@monitoring.com",
  "password": "Admin@123"
}
```

Response:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid",
    "email": "admin@monitoring.com",
    "firstName": "Admin",
    "lastName": "User",
    "role": "ADMIN",
    "organizationId": null
  }
}
```

#### Get Profile (Protected)
```http
GET /auth/profile
Authorization: Bearer <access_token>
```

## User Roles

- **ADMIN**: Full system access, can manage all organizations
- **MANAGER**: Can manage projects and view metrics across organizations
- **ORGANIZATION_OWNER**: Can manage their organization's projects and users
- **DEVELOPER**: Can send transaction logs and view project-specific data

## Using Role Guards

Protect routes with role-based access:

```typescript
import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.MANAGER)
export class AdminController {
  @Get('dashboard')
  getDashboard() {
    return { message: 'Admin dashboard' };
  }
}
```

## Project Structure

```
src/
├── auth/
│   ├── controllers/
│   │   └── auth.controller.ts
│   ├── services/
│   │   └── auth.service.ts
│   ├── dto/
│   │   ├── login.dto.ts
│   │   ├── register.dto.ts
│   │   └── auth-response.dto.ts
│   ├── guards/
│   │   ├── jwt-auth.guard.ts
│   │   ├── local-auth.guard.ts
│   │   └── roles.guard.ts
│   ├── strategies/
│   │   ├── jwt.strategy.ts
│   │   └── local.strategy.ts
│   ├── decorators/
│   │   ├── roles.decorator.ts
│   │   └── current-user.decorator.ts
│   └── auth.module.ts
├── prisma/
│   ├── prisma.service.ts
│   └── prisma.module.ts
├── app.module.ts
└── main.ts
```

## Database Schema

The Prisma schema includes:

- **User**: Authentication and user management
- **Organization**: Multi-tenant support
- **Project**: Projects with API keys
- **TransactionLog**: Transaction monitoring data
- **Alert**: System alerts and notifications

## Next Steps

- [ ] Implement Project Management Module
- [ ] Create Transaction Logging API
- [ ] Build Metrics Engine
- [ ] Set up Alert Engine
- [ ] Create Dashboard API endpoints
- [ ] Build Frontend Dashboard

## License

UNLICENSED
