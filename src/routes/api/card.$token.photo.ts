import { createFileRoute } from '@tanstack/react-router'
import { prisma } from '~/server/db'
import { streamDocument } from '~/server/files'

// Photo for the public emergency card. Serves only the pet's chosen profile photo.
export const Route = createFileRoute('/api/card/$token/photo')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const pet = await prisma.pet.findUnique({ where: { shareToken: params.token }, include: { photo: true } })
        if (!pet?.photo || !pet.photo.mimeType.startsWith('image/')) return new Response('Not found', { status: 404 })
        return streamDocument(pet.photo, false)
      },
    },
  },
})
