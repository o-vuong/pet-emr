import { randomBytes } from 'node:crypto'
import { createFileRoute } from '@tanstack/react-router'
import { documentCategoryEnum, optDate } from '~/lib/schemas'
import { toDbDate } from '~/lib/dates'
import { userFromRequest } from '~/server/auth'
import { prisma } from '~/server/db'
import { ALLOWED_TYPES, MAX_STORAGE_BYTES, MAX_UPLOAD_BYTES, putFile, removeStoredFiles } from '~/server/storage'

const fail = (status: number, error: string) => Response.json({ error }, { status })

export const Route = createFileRoute('/api/pets/$petId/documents')({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const user = await userFromRequest(request)
        if (!user) return fail(401, 'Please sign in again.')
        // Same-origin check: browsers send Origin on cross-site form posts.
        const origin = request.headers.get('origin')
        if (origin && new URL(origin).host !== new URL(request.url).host) return fail(403, 'Cross-site upload refused.')
        const pet = await prisma.pet.findFirst({ where: { id: params.petId, ownerId: user.id }, select: { id: true } })
        if (!pet) return fail(404, 'Pet not found.')
        const len = Number(request.headers.get('content-length') ?? 0)
        if (len > MAX_UPLOAD_BYTES + 64_000) return fail(413, `Files can be up to ${Math.round(MAX_UPLOAD_BYTES / 1048576)} MB.`)

        const form = await request.formData()
        const file = form.get('file')
        if (!(file instanceof File) || file.size === 0) return fail(400, 'Choose a file to upload.')
        if (file.size > MAX_UPLOAD_BYTES) return fail(413, `Files can be up to ${Math.round(MAX_UPLOAD_BYTES / 1048576)} MB.`)
        if (!ALLOWED_TYPES.has(file.type)) return fail(415, 'Upload a PDF, image, or text file.')
        const category = documentCategoryEnum.safeParse(form.get('category') ?? 'OTHER')
        const date = optDate.safeParse(form.get('date'))
        const title = String(form.get('title') ?? '').trim().slice(0, 120) || file.name.slice(0, 120)
        if (!category.success || !date.success) return fail(400, 'Check the category and date.')

        const used = await prisma.document.aggregate({ where: { ownerId: user.id }, _sum: { sizeBytes: true } })
        if ((used._sum.sizeBytes ?? 0) + file.size > MAX_STORAGE_BYTES) return fail(413, 'Your document storage is full. Delete some files first.')
        const storageKey = randomBytes(16).toString('hex')
        await putFile(storageKey, file)
        const doc = await prisma.document.create({
          data: {
            ownerId: user.id, petId: pet.id, title, category: category.data, date: date.data ? toDbDate(date.data) : null,
            fileName: file.name.replace(/[^\w.\- ()]+/g, '_').slice(0, 160) || 'file', mimeType: file.type, sizeBytes: file.size, storageKey,
          },
        }).catch(async (err: unknown) => {
          await removeStoredFiles([storageKey])
          throw err
        })
        if (form.get('setAsPhoto') === 'true' && file.type.startsWith('image/')) {
          await prisma.pet.update({ where: { id: pet.id }, data: { photoDocumentId: doc.id } })
        }
        return Response.json({ id: doc.id }, { status: 201 })
      },
    },
  },
})
