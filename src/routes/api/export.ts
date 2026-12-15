import { createFileRoute } from '@tanstack/react-router'
import { userFromRequest } from '~/server/auth'
import { buildExport } from '~/server/portability'

export const Route = createFileRoute('/api/export')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const user = await userFromRequest(request)
        if (!user) return new Response('Sign in required', { status: 401 })
        const data = await buildExport(user.id)
        const name = `pet-health-record-${new Date().toISOString().slice(0, 10)}.json`
        return new Response(JSON.stringify(data, null, 2), {
          headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' },
        })
      },
    },
  },
})
