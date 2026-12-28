import { createFileRoute } from '@tanstack/react-router'
import { clientAddress, withinLimit } from '#platform'
import { createSession, currentUser } from '~/server/auth'
import { prisma } from '~/server/db'
import { finishGithub, githubEnabled } from '~/server/github'
import { logSecurity } from '~/server/guard'

const go = (location: string) => new Response(null, { status: 302, headers: { location } })

export const Route = createFileRoute('/api/auth/github/callback')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!githubEnabled()) return new Response('Not found', { status: 404 })
        if (!(await withinLimit('auth', clientAddress(request)))) return go('/login?github=busy')
        const who = await finishGithub(request).catch((err: unknown) => {
          console.error('GitHub sign-in failed', err)
          return null
        })
        const signedIn = await currentUser()
        if (!who) return go(signedIn ? '/settings?github=failed' : '/login?github=failed')

        const owner = await prisma.user.findUnique({ where: { githubId: who.githubId }, select: { id: true } })
        if (who.linkUserId) {
          // Only the person who proved the password, still signed in, may connect GitHub.
          if (signedIn?.id !== who.linkUserId) return go('/login?github=failed')
          if (owner && owner.id !== signedIn.id) return go('/settings?github=taken')
          await prisma.user.update({ where: { id: signedIn.id }, data: { githubId: who.githubId, githubLogin: who.login } })
          logSecurity('github_connected', { userId: signedIn.id })
          return go('/settings?github=connected')
        }
        // Never creates an account.
        if (!owner) {
          logSecurity('github_sign_in_refused')
          return go('/login?github=unknown')
        }
        await createSession(owner.id)
        return go('/dashboard')
      },
    },
  },
})
