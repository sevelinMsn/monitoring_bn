# Seed Data Documentation

## Overview

The seed script (`prisma/seed.ts`) populates all database tables with comprehensive test data, including proper relationships between entities.

## What Gets Seeded

### 1. Organizations (5 total)
- **MTN Mobile Money**
- **Airtel Payments**
- **Bank of Africa**
- **Ecobank Digital**
- **Demo Organization**

### 2. Users (18 total)

#### Admins (2 users - No organization)
- `admin@monitoring.com` / `Admin@123` - System Administrator
- `superadmin@monitoring.com` / `Password123!` - Super Admin

#### Managers (2 users - No organization)
- `manager@monitoring.com` / `Password123!` - John Manager
- `sarah.manager@monitoring.com` / `Password123!` - Sarah Johnson

#### Organization Owners (5 users - One per organization)
- `owner@mtn.com` / `Password123!` - Michael Owusu (MTN)
- `owner@airtel.com` / `Password123!` - Amina Diallo (Airtel)
- `owner@boa.com` / `Password123!` - David Koffi (Bank of Africa)
- `owner@ecobank.com` / `Password123!` - Grace Mensah (Ecobank)
- `owner@demo.com` / `Password123!` - Demo Owner (Demo Organization)

#### Developers (9 users - Multiple per organization)
- **MTN**: `dev1@mtn.com`, `dev2@mtn.com`
- **Airtel**: `dev1@airtel.com`, `dev2@airtel.com`
- **Bank of Africa**: `dev1@boa.com`
- **Ecobank**: `dev1@ecobank.com`
- **Demo Organization**: `dev1@demo.com`, `dev2@demo.com`

All developers use password: `Password123!`

### 3. Projects (9 total)

Each organization has 1-2 projects:

- **MTN Mobile Money**:
  - MTN Mobile Money - Production
  - MTN Mobile Money - Staging

- **Airtel Payments**:
  - Airtel Payments - Production
  - Airtel Payments - Test

- **Bank of Africa**:
  - BOA API Gateway - Production

- **Ecobank Digital**:
  - Ecobank Digital - Production
  - Ecobank Digital - Development

- **Demo Organization**:
  - Demo Project - Main
  - Demo Project - Testing

Each project has a unique API key generated automatically.

### 4. Transaction Logs (~200-270 total)

Each project gets **20-30 transaction logs** with:
- Random providers (MTN, Airtel, Bank API, Ecobank, Vodafone)
- Random amounts (1,000 - 100,000)
- Realistic timestamps (last 7 days)
- **85% success rate** (HTTP 200)
- **15% failure rate** (HTTP 400, 500, 503)
- **90% have callbacks** (1-60 seconds delay)
- **10% missing callbacks** (stuck transactions)
- Random error messages for failures

### 5. Alerts (~20-25 total)

Each project gets **2-3 alerts**:
- **Failure Rate Alert**: High failure rate detected
- **Performance Alert**: Response time exceeded threshold
- **Callback Delay Alert**: Callback delay detected (50% chance)

Plus **2 system-wide alerts** (no project association):
- Database connection pool exhausted (resolved)
- High memory usage detected (triggered)

## Relationships

### User ↔ Organization
- **Admins & Managers**: No organization (can access all)
- **Organization Owners**: One per organization
- **Developers**: Assigned to specific organizations

### Project ↔ Organization
- Each project belongs to exactly one organization
- Organizations can have multiple projects

### TransactionLog ↔ Project
- Each transaction log belongs to one project
- Projects have multiple transaction logs

### Alert ↔ Project
- Most alerts belong to a project
- Some alerts are system-wide (projectId = null)

## Running the Seed

```bash
# Option 1: Using npm script
npm run prisma:seed

# Option 2: Using Prisma CLI
npx prisma db seed

# Option 3: Direct execution
ts-node prisma/seed.ts
```

## Important Notes

⚠️ **The seed script clears all existing data** before seeding. This ensures clean, consistent test data.

To preserve existing data, comment out the cleanup section:
```typescript
// await prisma.alert.deleteMany();
// await prisma.transactionLog.deleteMany();
// ...
```

## Default Credentials Summary

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@monitoring.com` | `Admin@123` |
| Admin | `superadmin@monitoring.com` | `Password123!` |
| Manager | `manager@monitoring.com` | `Password123!` |
| Org Owner | `owner@mtn.com` | `Password123!` |
| Developer | `dev1@mtn.com` | `Password123!` |

*All other users use: `Password123!`*

## Data Statistics

After seeding, you'll have:
- ✅ **5** Organizations
- ✅ **18** Users (2 Admins, 2 Managers, 5 Owners, 9 Developers)
- ✅ **9** Projects (with unique API keys)
- ✅ **~200-270** Transaction Logs
- ✅ **~20-25** Alerts

All relationships are properly established, making this perfect for testing the monitoring dashboard and analytics features.
