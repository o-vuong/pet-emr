import { randomBytes } from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { DAILY_DOSES, buildAlerts, isMedActive, upcomingEvents } from '~/lib/health'
import { id, petSchema } from '~/lib/schemas'
import { addDays, toDbDate, todayIso } from '~/lib/dates'
import type { ContactDto } from '~/lib/types'
import { HttpError } from './auth'
import { prisma } from './db'
import { contactDto, petDetail, petInclude } from './mappers'
import { authMiddleware } from './middleware'
import { removeStoredFiles } from './storage'

async function loadPets(userId: string, includeArchived: boolean) {
  const rows = await prisma.pet.findMany({
    where: { ownerId: userId, ...(includeArchived ? {} : { archivedAt: null }) },
    include: petInclude,
    orderBy: [{ archivedAt: 'asc' }, { name: 'asc' }],
  })
  return rows.map(petDetail)
}

export const getDashboard = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { user } = context
    const pets = await loadPets(user.id, false)
    const today = todayIso()
    const alerts = pets.flatMap((p) => buildAlerts(p, today, user.dueSoonDays))
    const dailyMeds = pets.flatMap((p) =>
      p.medications
        .filter((m) => isMedActive(m, today) && DAILY_DOSES[m.frequency])
        .map((m) => ({ petId: p.id, petName: p.name, id: m.id, name: m.name, dose: m.dose, perDay: DAILY_DOSES[m.frequency] ?? 1, given: m.dosesToday })),
    )
    const horizon = addDays(today, 60)
    const upcoming = pets
      .flatMap((p) => upcomingEvents(p).map((e) => ({ ...e, petId: p.id })))
      .filter((e) => e.date >= today && e.date <= horizon)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 12)
    const summaries = pets.map((p) => ({
      id: p.id,
      name: p.name,
      species: p.species,
      breed: p.breed,
      dateOfBirth: p.dateOfBirth,
      photoDocumentId: p.photoDocumentId,
      latestWeightKg: p.weights.at(-1)?.weightKg ?? null,
      lastVisit: p.visits[0]?.date ?? null,
      allergies: p.conditions.filter((c) => c.kind === 'ALLERGY' && c.status !== 'RESOLVED').map((c) => c.name),
      overdue: alerts.filter((a) => a.petId === p.id && a.level === 'overdue').length,
      soon: alerts.filter((a) => a.petId === p.id && a.level === 'soon').length,
    }))
    return { user, today, pets: summaries, alerts, dailyMeds, upcoming }
  })

export const listPets = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const rows = await prisma.pet.findMany({
      where: { ownerId: context.user.id },
      select: { id: true, name: true, species: true, archivedAt: true, photoDocumentId: true },
      orderBy: [{ archivedAt: 'asc' }, { name: 'asc' }],
    })
    return rows.map((r) => ({ id: r.id, name: r.name, species: r.species, archived: r.archivedAt != null, photoDocumentId: r.photoDocumentId }))
  })

export const getPet = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ id }))
  .handler(async ({ data, context }) => {
    const row = await prisma.pet.findFirst({ where: { id: data.id, ownerId: context.user.id }, include: petInclude })
    if (!row) throw new HttpError(404, 'Pet not found.')
    const contacts = await prisma.contact.findMany({ where: { ownerId: context.user.id }, orderBy: { name: 'asc' } })
    const pet = petDetail(row)
    const today = todayIso()
    return { pet, contacts: contacts.map(contactDto), alerts: buildAlerts(pet, today, context.user.dueSoonDays), today, user: context.user }
  })

export const savePet = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ id: id.optional(), data: petSchema }))
  .handler(async ({ data, context }) => {
    const { dateOfBirth, primaryVetId, ...rest } = data.data
    if (primaryVetId) {
      const ok = await prisma.contact.findFirst({ where: { id: primaryVetId, ownerId: context.user.id }, select: { id: true } })
      if (!ok) throw new Error('That vet is not in your contacts.')
    }
    const values = { ...rest, primaryVetId, dateOfBirth: dateOfBirth ? toDbDate(dateOfBirth) : null }
    if (data.id) {
      const res = await prisma.pet.updateMany({ where: { id: data.id, ownerId: context.user.id }, data: values })
      if (!res.count) throw new HttpError(404, 'Pet not found.')
      return { id: data.id }
    }
    const pet = await prisma.pet.create({ data: { ...values, ownerId: context.user.id } })
    return { id: pet.id }
  })

export const archivePet = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ id, archived: z.boolean() }))
  .handler(async ({ data, context }) => {
    await prisma.pet.updateMany({ where: { id: data.id, ownerId: context.user.id }, data: { archivedAt: data.archived ? new Date() : null } })
    return { ok: true as const }
  })

export const deletePet = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ id, confirmName: z.string() }))
  .handler(async ({ data, context }) => {
    const pet = await prisma.pet.findFirst({ where: { id: data.id, ownerId: context.user.id }, include: { documents: true } })
    if (!pet) throw new HttpError(404, 'Pet not found.')
    if (data.confirmName.trim() !== pet.name) throw new Error(`Type ${pet.name} to confirm.`)
    await prisma.pet.delete({ where: { id: pet.id } })
    await removeStoredFiles(pet.documents.map((d) => d.storageKey))
    return { ok: true as const }
  })

export const setSharing = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ id, enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    const shareToken = data.enabled ? randomBytes(18).toString('base64url') : null
    const res = await prisma.pet.updateMany({ where: { id: data.id, ownerId: context.user.id }, data: { shareToken } })
    if (!res.count) throw new HttpError(404, 'Pet not found.')
    return { shareToken }
  })

const cardContact = (c: Pick<ContactDto, 'id' | 'role' | 'name' | 'clinic' | 'phone' | 'address'>) => ({ id: c.id, role: c.role, name: c.name, clinic: c.clinic, phone: c.phone, address: c.address })

/** Public, read-only emergency card. Only what a sitter or ER needs. */
export const getEmergencyCard = createServerFn({ method: 'GET' })
  .validator(z.object({ token: z.string().min(10).max(64) }))
  .handler(async ({ data }) => {
    const row = await prisma.pet.findUnique({ where: { shareToken: data.token }, include: { ...petInclude, owner: { select: { name: true } } } })
    if (!row) return null
    const p = petDetail(row)
    const today = todayIso()
    const emergencyContacts = await prisma.contact.findMany({ where: { ownerId: row.ownerId, role: { in: ['EMERGENCY', 'PRIMARY_VET'] } } })
    return {
      today,
      ownerName: row.owner.name,
      pet: {
        name: p.name, species: p.species, breed: p.breed, sex: p.sex, neutered: p.neutered, dateOfBirth: p.dateOfBirth, color: p.color,
        microchip: p.microchip, feeding: p.feeding, insuranceProvider: p.insuranceProvider, insurancePolicy: p.insurancePolicy,
        photoToken: p.photoDocumentId ? data.token : null,
      },
      weightKg: p.weights.at(-1)?.weightKg ?? null,
      // Only the fields the card shows. Anyone with the link can read the raw response, not just the page.
      allergies: p.conditions.filter((c) => c.kind === 'ALLERGY' && c.status !== 'RESOLVED').map((c) => ({ id: c.id, name: c.name, reaction: c.reaction })),
      conditions: p.conditions.filter((c) => c.kind !== 'ALLERGY' && c.status !== 'RESOLVED').map((c) => ({ id: c.id, name: c.name, notes: c.notes })),
      medications: p.medications
        .filter((m) => isMedActive(m, today) || m.frequency === 'AS_NEEDED')
        .map((m) => ({ id: m.id, name: m.name, dose: m.dose, frequency: m.frequency, purpose: m.purpose })),
      primaryVet: p.primaryVet ? cardContact(p.primaryVet) : null,
      contacts: emergencyContacts.map(cardContact),
    }
  })
