import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { nextRepeat } from '~/lib/health'
import { id, recordSchemas, type RecordKind } from '~/lib/schemas'
import { toDbDate } from '~/lib/dates'
import { toKg } from '~/lib/units'
import { HttpError, assertPetOwner } from './auth'
import { prisma } from './db'
import { authMiddleware } from './middleware'
import { removeStoredFiles } from './storage'

const kindEnum = z.enum(['vaccination', 'medication', 'visit', 'weight', 'condition', 'lab', 'reminder', 'document'])
const dbDate = (s: string | null) => (s ? toDbDate(s) : null)

function parseRecord<K extends RecordKind>(kind: K, raw: unknown): z.output<(typeof recordSchemas)[K]> {
  const res = recordSchemas[kind].safeParse(raw)
  if (!res.success) {
    const issue = res.error.issues[0]
    const field = issue?.path.join('.')
    throw new Error(field ? `${field}: ${issue?.message}` : (issue?.message ?? 'Invalid input'))
  }
  return res.data as z.output<(typeof recordSchemas)[K]>
}

/** Finds the pet that owns a record and checks that it belongs to the user. */
async function ownedPetIdFor(kind: z.infer<typeof kindEnum>, recordId: string, userId: string): Promise<string> {
  const where = { id: recordId, pet: { ownerId: userId } }
  const sel = { petId: true } as const
  const row = await (() => {
    switch (kind) {
      case 'vaccination': return prisma.vaccination.findFirst({ where, select: sel })
      case 'medication': return prisma.medication.findFirst({ where, select: sel })
      case 'visit': return prisma.visit.findFirst({ where, select: sel })
      case 'weight': return prisma.weightEntry.findFirst({ where, select: sel })
      case 'condition': return prisma.condition.findFirst({ where, select: sel })
      case 'lab': return prisma.labResult.findFirst({ where, select: sel })
      case 'reminder': return prisma.reminder.findFirst({ where, select: sel })
      case 'document': return prisma.document.findFirst({ where, select: sel })
    }
  })()
  if (!row) throw new HttpError(404, 'Record not found.')
  return row.petId
}

export const saveRecord = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    z.object({
      kind: z.enum(['vaccination', 'medication', 'visit', 'weight', 'condition', 'lab', 'reminder']),
      petId: id,
      id: id.optional(),
      data: z.record(z.string(), z.unknown()),
    }),
  )
  .handler(async ({ data: input, context }) => {
    const { user } = context
    await assertPetOwner(input.petId, user.id)
    if (input.id) {
      const owner = await ownedPetIdFor(input.kind, input.id, user.id)
      if (owner !== input.petId) throw new HttpError(404, 'Record not found.')
    }
    const petId = input.petId
    const recId = input.id

    switch (input.kind) {
      case 'vaccination': {
        const d = parseRecord('vaccination', input.data)
        if (d.nextDue && d.nextDue < d.dateGiven) throw new Error('nextDue: The next due date is before the date given.')
        const values = { ...d, dateGiven: toDbDate(d.dateGiven), nextDue: dbDate(d.nextDue) }
        const r = recId ? await prisma.vaccination.update({ where: { id: recId }, data: values }) : await prisma.vaccination.create({ data: { ...values, petId } })
        return { id: r.id }
      }
      case 'medication': {
        const d = parseRecord('medication', input.data)
        if (d.endDate && d.endDate < d.startDate) throw new Error('endDate: The end date is before the start date.')
        const values = { ...d, startDate: toDbDate(d.startDate), endDate: dbDate(d.endDate) }
        const r = recId ? await prisma.medication.update({ where: { id: recId }, data: values }) : await prisma.medication.create({ data: { ...values, petId } })
        return { id: r.id }
      }
      case 'visit': {
        const d = parseRecord('visit', input.data)
        const { cost, ...rest } = d
        const values = { ...rest, date: toDbDate(d.date), followUpDate: dbDate(d.followUpDate), costCents: cost == null ? null : Math.round(cost * 100) }
        const r = recId ? await prisma.visit.update({ where: { id: recId }, data: values }) : await prisma.visit.create({ data: { ...values, petId } })
        return { id: r.id }
      }
      case 'weight': {
        const d = parseRecord('weight', input.data)
        const values = { date: toDbDate(d.date), weightKg: toKg(d.value, user.weightUnit), notes: d.notes }
        const r = recId ? await prisma.weightEntry.update({ where: { id: recId }, data: values }) : await prisma.weightEntry.create({ data: { ...values, petId } })
        return { id: r.id }
      }
      case 'condition': {
        const d = parseRecord('condition', input.data)
        const values = { ...d, onsetDate: dbDate(d.onsetDate), resolvedDate: dbDate(d.resolvedDate) }
        const r = recId ? await prisma.condition.update({ where: { id: recId }, data: values }) : await prisma.condition.create({ data: { ...values, petId } })
        return { id: r.id }
      }
      case 'lab': {
        const d = parseRecord('lab', input.data)
        if (d.refLow != null && d.refHigh != null && d.refLow > d.refHigh) throw new Error('refLow: The low end of the range is above the high end.')
        const values = { ...d, date: toDbDate(d.date) }
        const r = recId ? await prisma.labResult.update({ where: { id: recId }, data: values }) : await prisma.labResult.create({ data: { ...values, petId } })
        return { id: r.id }
      }
      case 'reminder': {
        const d = parseRecord('reminder', input.data)
        const values = { ...d, dueDate: toDbDate(d.dueDate) }
        const r = recId ? await prisma.reminder.update({ where: { id: recId }, data: values }) : await prisma.reminder.create({ data: { ...values, petId } })
        return { id: r.id }
      }
    }
  })

export const deleteRecord = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ kind: kindEnum, id }))
  .handler(async ({ data, context }) => {
    await ownedPetIdFor(data.kind, data.id, context.user.id)
    const where = { id: data.id }
    switch (data.kind) {
      case 'vaccination': await prisma.vaccination.delete({ where }); break
      case 'medication': await prisma.medication.delete({ where }); break
      case 'visit': await prisma.visit.delete({ where }); break
      case 'weight': await prisma.weightEntry.delete({ where }); break
      case 'condition': await prisma.condition.delete({ where }); break
      case 'lab': await prisma.labResult.delete({ where }); break
      case 'reminder': await prisma.reminder.delete({ where }); break
      case 'document': {
        const doc = await prisma.document.delete({ where })
        await removeStoredFiles([doc.storageKey])
        break
      }
    }
    return { ok: true as const }
  })

export const logDose = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ medicationId: id, givenAt: z.string().datetime({ offset: true }).optional(), notes: z.string().max(300).optional() }))
  .handler(async ({ data, context }) => {
    await ownedPetIdFor('medication', data.medicationId, context.user.id)
    const givenAt = data.givenAt ? new Date(data.givenAt) : new Date()
    if (givenAt.getTime() > Date.now() + 5 * 60_000) throw new Error('A dose cannot be logged in the future.')
    const dose = await prisma.medicationDose.create({ data: { medicationId: data.medicationId, givenAt, notes: data.notes || null } })
    return { id: dose.id }
  })

export const undoLastDose = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ medicationId: id }))
  .handler(async ({ data, context }) => {
    await ownedPetIdFor('medication', data.medicationId, context.user.id)
    const last = await prisma.medicationDose.findFirst({ where: { medicationId: data.medicationId }, orderBy: { givenAt: 'desc' } })
    if (last) await prisma.medicationDose.delete({ where: { id: last.id } })
    return { ok: true as const }
  })

export const completeReminder = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ id }))
  .handler(async ({ data, context }) => {
    await ownedPetIdFor('reminder', data.id, context.user.id)
    return prisma.$transaction(async (tx) => {
      // Only the request that flips it to done makes the follow-up, so a double tap cannot make two.
      const flipped = await tx.reminder.updateMany({ where: { id: data.id, doneAt: null }, data: { doneAt: new Date() } })
      if (!flipped.count) return { next: null }
      const r = await tx.reminder.findUniqueOrThrow({ where: { id: data.id } })
      const next = nextRepeat(r.dueDate.toISOString().slice(0, 10), r.repeat)
      if (next) await tx.reminder.create({ data: { petId: r.petId, title: r.title, dueDate: toDbDate(next), repeat: r.repeat, notes: r.notes } })
      return { next }
    })
  })

export const updateDocument = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ id, setAsPhoto: z.boolean() }))
  .handler(async ({ data, context }) => {
    const petId = await ownedPetIdFor('document', data.id, context.user.id)
    const doc = await prisma.document.findUniqueOrThrow({ where: { id: data.id } })
    if (data.setAsPhoto && !doc.mimeType.startsWith('image/')) throw new Error('Only an image can be the profile photo.')
    await prisma.pet.update({ where: { id: petId }, data: { photoDocumentId: data.setAsPhoto ? doc.id : null } })
    return { ok: true as const }
  })
