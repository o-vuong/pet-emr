import { createFileRoute } from '@tanstack/react-router'
import { prisma } from '~/server/db'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        try {
          await prisma.$queryRaw`SELECT 1`
          return Response.json({ status: 'ok', db: 'ok', time: new Date().toISOString() })
        } catch {
          return Response.json({ status: 'degraded', db: 'unreachable' }, { status: 503 })
        }
      },
    },
  },
})
