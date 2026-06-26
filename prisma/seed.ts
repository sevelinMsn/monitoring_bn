import 'dotenv/config';
import { PrismaClient, UserRole } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required for prisma seed');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

// Helper function to generate API key
function generateApiKey(): string {
  return `sk_${randomBytes(32).toString('hex')}`;
}

async function main() {
  console.log('🌱 Starting comprehensive seed...');

  // Clear existing data (optional - comment out if you want to keep existing data)
  console.log('🧹 Cleaning existing data...');
  await prisma.alert.deleteMany();
  await prisma.sdkTelemetryLog.deleteMany();
  await prisma.apiHealthLog.deleteMany();
  await prisma.apiHealthEndpoint.deleteMany();
  await prisma.transactionLog.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  // ============================================
  // 1. CREATE ORGANIZATIONS
  // ============================================
  console.log('\n📦 Creating organizations...');

  const organizations = await Promise.all([
    prisma.organization.create({
      data: { name: 'MTN Mobile Money' },
    }),
    prisma.organization.create({
      data: { name: 'Airtel Payments' },
    }),
    prisma.organization.create({
      data: { name: 'Bank of Africa' },
    }),
    prisma.organization.create({
      data: { name: 'Ecobank Digital' },
    }),
    prisma.organization.create({
      data: { name: 'Demo Organization' },
    }),
  ]);

  console.log(`✅ Created ${organizations.length} organizations`);

  // ============================================
  // 2. CREATE USERS WITH ORGANIZATIONS
  // ============================================
  console.log('\n👥 Creating users...');

  const hashedPassword = await bcrypt.hash('Password123!', 10);

  // Super Admin (system-wide, no organization)
  const superAdmin = await prisma.user.create({
    data: {
      email: 'superadmin@monitoring.com',
      password: await bcrypt.hash('SuperAdmin@123', 10),
      firstName: 'Super',
      lastName: 'Admin',
      role: UserRole.SUPER_ADMIN,
      isActive: true,
    },
  });

  // Legacy Admin (system-wide, backward compat)
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@monitoring.com',
      password: await bcrypt.hash('Admin@123', 10),
      firstName: 'System',
      lastName: 'Administrator',
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  // Manager users (org-level: assign to first organization for demo)
  const managerUsers = await Promise.all([
    prisma.user.create({
      data: {
        email: 'manager@mtn.com',
        password: hashedPassword,
        firstName: 'John',
        lastName: 'Manager',
        role: UserRole.MANAGER,
        organizationId: organizations[0].id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'sarah.manager@airtel.com',
        password: hashedPassword,
        firstName: 'Sarah',
        lastName: 'Johnson',
        role: UserRole.MANAGER,
        organizationId: organizations[1].id,
        isActive: true,
      },
    }),
  ]);

  // Organization Owners (one per organization)
  const orgOwners = await Promise.all([
    prisma.user.create({
      data: {
        email: 'owner@mtn.com',
        password: hashedPassword,
        firstName: 'Michael',
        lastName: 'Owusu',
        role: UserRole.ORGANIZATION_OWNER,
        organizationId: organizations[0].id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'owner@airtel.com',
        password: hashedPassword,
        firstName: 'Amina',
        lastName: 'Diallo',
        role: UserRole.ORGANIZATION_OWNER,
        organizationId: organizations[1].id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'owner@boa.com',
        password: hashedPassword,
        firstName: 'David',
        lastName: 'Koffi',
        role: UserRole.ORGANIZATION_OWNER,
        organizationId: organizations[2].id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'owner@ecobank.com',
        password: hashedPassword,
        firstName: 'Grace',
        lastName: 'Mensah',
        role: UserRole.ORGANIZATION_OWNER,
        organizationId: organizations[3].id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'owner@demo.com',
        password: hashedPassword,
        firstName: 'Demo',
        lastName: 'Owner',
        role: UserRole.ORGANIZATION_OWNER,
        organizationId: organizations[4].id,
        isActive: true,
      },
    }),
  ]);

  // Developers (multiple per organization)
  const developers = await Promise.all([
    // MTN Developers
    prisma.user.create({
      data: {
        email: 'dev1@mtn.com',
        password: hashedPassword,
        firstName: 'Kwame',
        lastName: 'Asante',
        role: UserRole.DEVELOPER,
        organizationId: organizations[0].id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'dev2@mtn.com',
        password: hashedPassword,
        firstName: 'Akosua',
        lastName: 'Boateng',
        role: UserRole.DEVELOPER,
        organizationId: organizations[0].id,
        isActive: true,
      },
    }),
    // Airtel Developers
    prisma.user.create({
      data: {
        email: 'dev1@airtel.com',
        password: hashedPassword,
        firstName: 'Ibrahim',
        lastName: 'Traore',
        role: UserRole.DEVELOPER,
        organizationId: organizations[1].id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'dev2@airtel.com',
        password: hashedPassword,
        firstName: 'Fatou',
        lastName: 'Sow',
        role: UserRole.DEVELOPER,
        organizationId: organizations[1].id,
        isActive: true,
      },
    }),
    // Bank of Africa Developers
    prisma.user.create({
      data: {
        email: 'dev1@boa.com',
        password: hashedPassword,
        firstName: 'Koffi',
        lastName: 'Yao',
        role: UserRole.DEVELOPER,
        organizationId: organizations[2].id,
        isActive: true,
      },
    }),
    // Ecobank Developers
    prisma.user.create({
      data: {
        email: 'dev1@ecobank.com',
        password: hashedPassword,
        firstName: 'Yaw',
        lastName: 'Adjei',
        role: UserRole.DEVELOPER,
        organizationId: organizations[3].id,
        isActive: true,
      },
    }),
    // Demo Organization Developers
    prisma.user.create({
      data: {
        email: 'dev1@demo.com',
        password: hashedPassword,
        firstName: 'Test',
        lastName: 'Developer',
        role: UserRole.DEVELOPER,
        organizationId: organizations[4].id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        email: 'dev2@demo.com',
        password: hashedPassword,
        firstName: 'Sample',
        lastName: 'Engineer',
        role: UserRole.DEVELOPER,
        organizationId: organizations[4].id,
        isActive: true,
      },
    }),
  ]);

  const totalUsers =
    2 + managerUsers.length + orgOwners.length + developers.length; // 2 = super admin + admin
  console.log(`✅ Created ${totalUsers} users:`);
  console.log(`   - 1 Super Admin, 1 Admin (system)`);
  console.log(`   - ${managerUsers.length} Managers (org-level)`);
  console.log(`   - ${orgOwners.length} Organization Owners`);
  console.log(`   - ${developers.length} Developers`);

  // ============================================
  // 3. CREATE PROJECTS FOR EACH ORGANIZATION
  // ============================================
  console.log('\n📁 Creating projects...');

  const projects = await Promise.all([
    // MTN Projects
    prisma.project.create({
      data: {
        name: 'MTN Mobile Money - Production',
        apiKey: generateApiKey(),
        organizationId: organizations[0].id,
      },
    }),
    prisma.project.create({
      data: {
        name: 'MTN Mobile Money - Staging',
        apiKey: generateApiKey(),
        organizationId: organizations[0].id,
      },
    }),
    // Airtel Projects
    prisma.project.create({
      data: {
        name: 'Airtel Payments - Production',
        apiKey: generateApiKey(),
        organizationId: organizations[1].id,
      },
    }),
    prisma.project.create({
      data: {
        name: 'Airtel Payments - Test',
        apiKey: generateApiKey(),
        organizationId: organizations[1].id,
      },
    }),
    // Bank of Africa Projects
    prisma.project.create({
      data: {
        name: 'BOA API Gateway - Production',
        apiKey: generateApiKey(),
        organizationId: organizations[2].id,
      },
    }),
    // Ecobank Projects
    prisma.project.create({
      data: {
        name: 'Ecobank Digital - Production',
        apiKey: generateApiKey(),
        organizationId: organizations[3].id,
      },
    }),
    prisma.project.create({
      data: {
        name: 'Ecobank Digital - Development',
        apiKey: generateApiKey(),
        organizationId: organizations[3].id,
      },
    }),
    // Demo Projects
    prisma.project.create({
      data: {
        name: 'Demo Project - Main',
        apiKey: generateApiKey(),
        organizationId: organizations[4].id,
      },
    }),
    prisma.project.create({
      data: {
        name: 'Demo Project - Testing',
        apiKey: generateApiKey(),
        organizationId: organizations[4].id,
      },
    }),
  ]);

  console.log(`✅ Created ${projects.length} projects`);

  // ============================================
  // 4. CREATE TRANSACTION LOGS
  // ============================================
  console.log('\n📊 Creating transaction logs...');

  const now = new Date();
  const transactionLogs: Array<{
    projectId: string;
    provider: string;
    amount: number;
    httpStatus: number;
    providerStatus: string;
    requestSentAt: Date;
    responseReceivedAt: Date;
    callbackReceivedAt: Date | null;
    errorMessage: string | null;
    createdAt: Date;
  }> = [];

  // Helper to create transaction logs with various scenarios
  for (let i = 0; i < projects.length; i++) {
    const project = projects[i];
    const providers = ['MTN', 'Airtel', 'Bank API', 'Ecobank', 'Vodafone'];

    // Create 20-30 transaction logs per project
    const logCount = 20 + Math.floor(Math.random() * 11);

    for (let j = 0; j < logCount; j++) {
      const provider = providers[Math.floor(Math.random() * providers.length)];
      const requestTime = new Date(now.getTime() - Math.random() * 7 * 24 * 60 * 60 * 1000); // Last 7 days
      const responseTime = new Date(
        requestTime.getTime() + (500 + Math.random() * 3000),
      ); // 0.5-3.5 seconds response

      const httpStatus = Math.random() > 0.15 ? 200 : [400, 500, 503][Math.floor(Math.random() * 3)]; // 85% success
      const providerStatus = httpStatus === 200 ? 'SUCCESS' : 'FAILED';
      const hasCallback = Math.random() > 0.1; // 90% have callbacks
      const callbackTime = hasCallback
        ? new Date(responseTime.getTime() + (1000 + Math.random() * 60000))
        : null; // 1-60 seconds callback delay

      const amount = Math.floor(1000 + Math.random() * 99000); // 1000-100000

      transactionLogs.push({
        projectId: project.id,
        provider,
        amount,
        httpStatus,
        providerStatus,
        requestSentAt: requestTime,
        responseReceivedAt: responseTime,
        callbackReceivedAt: callbackTime,
        errorMessage:
          httpStatus !== 200
            ? ['Gateway timeout', 'Invalid credentials', 'Network error', 'Provider unavailable'][
                Math.floor(Math.random() * 4)
              ]
            : null,
        createdAt: requestTime,
      });
    }
  }

  // Insert in batches
  const batchSize = 100;
  for (let i = 0; i < transactionLogs.length; i += batchSize) {
    const batch = transactionLogs.slice(i, i + batchSize);
    await prisma.transactionLog.createMany({
      data: batch,
    });
  }

  console.log(`✅ Created ${transactionLogs.length} transaction logs`);

  // ============================================
  // 5. CREATE ALERTS
  // ============================================
  console.log('\n🚨 Creating alerts...');

  const alerts: Array<{
    projectId: string | null;
    type: string;
    description: string;
    status: string;
    createdAt: Date;
  }> = [];

  // Create alerts for various scenarios
  for (const project of projects) {
    // Failure rate alert
    alerts.push({
      projectId: project.id,
      type: 'failure_rate',
      description: `High failure rate detected for ${project.name}. Current rate: ${(Math.random() * 20 + 5).toFixed(1)}%`,
      status: Math.random() > 0.3 ? 'triggered' : 'resolved',
      createdAt: new Date(now.getTime() - Math.random() * 2 * 24 * 60 * 60 * 1000),
    });

    // Performance alert
    alerts.push({
      projectId: project.id,
      type: 'performance',
      description: `Average response time exceeded threshold for ${project.name}. Current: ${(Math.random() * 3 + 2).toFixed(1)}s`,
      status: Math.random() > 0.4 ? 'triggered' : 'resolved',
      createdAt: new Date(now.getTime() - Math.random() * 3 * 24 * 60 * 60 * 1000),
    });

    // Callback delay alert
    if (Math.random() > 0.5) {
      alerts.push({
        projectId: project.id,
        type: 'callback_delay',
        description: `Callback delay detected for ${project.name}. Average delay: ${(Math.random() * 5 + 1).toFixed(1)} minutes`,
        status: Math.random() > 0.5 ? 'triggered' : 'resolved',
        createdAt: new Date(now.getTime() - Math.random() * 24 * 60 * 60 * 1000),
      });
    }
  }

  // System-wide alerts (no project)
  alerts.push(
    {
      projectId: null,
      type: 'system',
      description: 'Database connection pool exhausted',
      status: 'resolved',
      createdAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
    },
    {
      projectId: null,
      type: 'system',
      description: 'High memory usage detected',
      status: 'triggered',
      createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
    },
  );

  await prisma.alert.createMany({
    data: alerts,
  });

  console.log(`✅ Created ${alerts.length} alerts`);

  // ============================================
  // SUMMARY
  // ============================================
  console.log('\n✨ Seed completed successfully!');
  console.log('\n📋 Summary:');
  console.log(`   Organizations: ${organizations.length}`);
  console.log(`   Users: ${totalUsers}`);
  console.log(`   Projects: ${projects.length}`);
  console.log(`   Transaction Logs: ${transactionLogs.length}`);
  console.log(`   Alerts: ${alerts.length}`);

  console.log('\n🔑 Default Login Credentials:');
  console.log('   Super Admin: superadmin@monitoring.com / SuperAdmin@123');
  console.log('   Admin: admin@monitoring.com / Admin@123');
  console.log('   MTN Owner: owner@mtn.com / Password123!');
  console.log('   MTN Manager: manager@mtn.com / Password123!');
  console.log('   MTN Developer: dev1@mtn.com / Password123!');
  console.log('   (All other users use: Password123!)');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
