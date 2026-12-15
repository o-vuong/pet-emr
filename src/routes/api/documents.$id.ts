import { createFileRoute } from '@tanstack/react-router'
import { userFromRequest } from '~/server/auth'
import { prisma } from '~/server/db'
import { streamDocument } from '~/server/files'

export const Route = createFileRoute('/api/documents/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const user = await userFromRequest(request)
        if (!user) return new Response('Sign in required', { status: 401 })
        const doc = await prisma.document.findFirst({ where: { id: params.id, ownerId: user.id } })
        if (!doc) return new Response('Not found', { status: 404 })
        return streamDocument(doc, new URL(request.url).searchParams.has('download'))
      },
    },
  },
})
