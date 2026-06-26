import path from 'node:path';
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

/** Prisma CLI + Migrate: datasource URL is defined here (not in schema.prisma). */
export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  migrations: {
    path: path.join('prisma', 'migrations'),
    seed: 'ts-node prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
