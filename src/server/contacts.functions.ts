import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { contactSchema, id } from '~/lib/schemas'
import { HttpError } from './auth'
import { prisma } from './db'
import { contactDto } from './mappers'
import { authMiddleware } from './middleware'

export const listContacts = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const rows = await prisma.contact.findMany({
      where: { ownerId: context.user.id },
      include: { primaryVetOf: { select: { id: true, name: true } } },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    })
    return rows.map((c) => ({ ...contactDto(c), primaryVetOf: c.primaryVetOf }))
  })

export const saveContact = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ id: id.optional(), data: contactSchema }))
  .handler(async ({ data, context }) => {
    if (data.id) {
      const res = await prisma.contact.updateMany({ where: { id: data.id, ownerId: context.user.id }, data: data.data })
      if (!res.count) throw new HttpError(404, 'Contact not found.')
      return { id: data.id }
    }
    const c = await prisma.contact.create({ data: { ...data.data, ownerId: context.user.id } })
    return { id: c.id }
  })

export const deleteContact = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ id }))
  .handler(async ({ data, context }) => {
    const res = await prisma.contact.deleteMany({ where: { id: data.id, ownerId: context.user.id } })
    if (!res.count) throw new HttpError(404, 'Contact not found.')
    return { ok: true as const }
  })
