import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

// Prisma 7 does not read .env on its own. Load it for local work; containers pass real env vars.
if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env')

const url = process.env.DATABASE_URL

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  // `prisma generate` runs at image build time without a database, so the URL is optional here.
  ...(url ? { datasource: { url } } : {}),
})
