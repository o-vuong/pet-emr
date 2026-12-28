import { createFileRoute } from '@tanstack/react-router'
import { clientAddress, withinLimit } from '#platform'
import { githubEnabled, startGithub } from '~/server/github'

export const Route = createFileRoute('/api/auth/github/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!githubEnabled()) return new Response('Not found', { status: 404 })
        if (!(await withinLimit('auth', clientAddress(request)))) return new Response(null, { status: 302, headers: { location: '/login?github=busy' } })
        return new Response(null, { status: 302, headers: { location: startGithub(new URL(request.url).origin, { linkUserId: null }) } })
      },
    },
  },
})
