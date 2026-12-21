import { z } from 'zod'
import { addMonths, isIsoDate, toDbDate } from '~/lib/dates'
import { prisma } from './db'
import { contactDto, petDetail, petInclude } from './mappers'
import type { Prisma } from '~/generated/prisma/client'

export const EXPORT_FORMAT = 'pet-emr'
export const EXPORT_VERSION = 1

export async function buildExport(userId: string) {
  const [user, contacts, pets] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true, weightUnit: true, dueSoonDays: true } }),
    prisma.contact.findMany({ where: { ownerId: userId } }),
    prisma.pet.findMany({ where: { ownerId: userId }, include: { ...petInclude, medications: { include: { doses: true } } } }),
  ])
  const doses = new Map(pets.flatMap((p) => p.medications.map((m) => [m.id, m.doses.map((d) => ({ givenAt: d.givenAt.toISOString(), notes: d.notes }))] as const)))
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    account: user,
    contacts: contacts.map(contactDto),
    pets: pets.map((p) => {
      const d = petDetail(p)
      const { photoDocumentId: _p, shareToken: _s, ...rest } = d
      return { ...rest, medications: d.medications.map((m) => ({ ...m, doses: doses.get(m.id) ?? [] })), documents: d.documents.map(({ id: _id, ...doc }) => doc) }
    }),
  }
}

// ---------- import ----------

// Generous for a real backup, small enough that a crafted file cannot fill the database.
const MAX_ROWS = 5000
const name = z.string().min(1).max(300)
const s = z.string().max(5000).nullish().transform((v) => (v && v.trim() ? v.trim() : null))
const date = z.string().nullish().transform((v) => (v && isIsoDate(v) ? v : null))
const num = z.number().finite().nullish().transform((v) => v ?? null)
const arr = <T extends z.ZodTypeAny>(t: T) => z.array(t).max(MAX_ROWS).nullish().transform((v) => v ?? [])
const pick = <T extends string>(vals: readonly T[], fallback: T) => z.string().nullish().transform((v) => (vals.includes(v as T) ? (v as T) : fallback))

const appPet = z.object({
  name,
  species: s,
  breed: s, sex: pick(['MALE', 'FEMALE', 'UNKNOWN'] as const, 'UNKNOWN'), neutered: z.boolean().nullish(), dateOfBirth: date,
  color: s, microchip: s, insuranceProvider: s, insurancePolicy: s, feeding: s, notes: s, archived: z.boolean().nullish(),
  vaccinations: arr(z.object({ name, dateGiven: date, nextDue: date, lotNumber: s, manufacturer: s, clinic: s, veterinarian: s, notes: s })),
  medications: arr(z.object({
    name, purpose: s, dose: s, route: s,
    frequency: pick(['ONCE', 'DAILY', 'TWICE_DAILY', 'THREE_TIMES_DAILY', 'WEEKLY', 'EVERY_2_WEEKS', 'MONTHLY', 'EVERY_3_MONTHS', 'AS_NEEDED'] as const, 'AS_NEEDED'),
    startDate: date, endDate: date, prescribedBy: s, pharmacy: s, refillsRemaining: num, preventive: z.boolean().nullish(), notes: s,
    doses: arr(z.object({ givenAt: z.string(), notes: s })),
  })),
  visits: arr(z.object({
    date: date, type: pick(['WELLNESS', 'SICK', 'EMERGENCY', 'DENTAL', 'SURGERY', 'FOLLOW_UP', 'VACCINATION', 'GROOMING', 'OTHER'] as const, 'OTHER'),
    reason: name, clinic: s, veterinarian: s, diagnosis: s, treatment: s, notes: s, costCents: num, followUpDate: date,
  })),
  weights: arr(z.object({ date: date, weightKg: z.number().positive(), notes: s })),
  conditions: arr(z.object({
    name, kind: pick(['ALLERGY', 'CHRONIC', 'ACUTE', 'INJURY', 'OTHER'] as const, 'OTHER'),
    status: pick(['ACTIVE', 'MANAGED', 'RESOLVED'] as const, 'ACTIVE'), severity: z.enum(['MILD', 'MODERATE', 'SEVERE']).nullish(),
    onsetDate: date, resolvedDate: date, reaction: s, notes: s,
  })),
  labs: arr(z.object({ date: date, panel: s, test: name, value: z.number().finite(), unit: s, refLow: num, refHigh: num, notes: s })),
  reminders: arr(z.object({ title: name, dueDate: date, repeat: pick(['NONE', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'] as const, 'NONE'), notes: s, doneAt: s })),
})

const appExport = z.object({
  format: z.literal(EXPORT_FORMAT),
  contacts: arr(z.object({
    role: pick(['PRIMARY_VET', 'SPECIALIST', 'EMERGENCY', 'GROOMER', 'SITTER', 'BOARDING', 'INSURANCE', 'PHARMACY', 'OTHER'] as const, 'OTHER'),
    name, clinic: s, phone: s, email: s, address: s, website: s, notes: s,
  })),
  pets: z.array(appPet).min(1).max(100),
})

// Backup format of the earlier single-page Pet Health Record (localStorage key pet-ehr-v1).
const legacyItem = z.object({ name: z.string().nullish(), date: z.string().nullish(), due: z.string().nullish(), ended: z.string().nullish(), notes: z.string().nullish(), kind: z.string().nullish(), value: z.number().nullish() })
const legacyExport = z.object({
  pets: z.array(z.object({
    name: z.string().min(1), sample: z.boolean().nullish(), species: z.string().nullish(), breed: z.string().nullish(), sex: z.string().nullish(),
    dob: z.string().nullish(), chip: z.string().nullish(), vet: z.string().nullish(), er: z.string().nullish(), ins: z.string().nullish(),
    vaccines: arr(legacyItem), meds: arr(legacyItem), visits: arr(legacyItem), weights: arr(legacyItem), conditions: arr(legacyItem),
  })).min(1).max(100),
})

type AppPet = z.output<typeof appPet>

function fromLegacy(data: z.output<typeof legacyExport>): { pets: AppPet[]; contacts: z.output<typeof appExport>['contacts']; skipped: number } {
  const pets: AppPet[] = []
  const contacts: z.output<typeof appExport>['contacts'] = []
  let skipped = 0
  const placeholder = (v?: string | null) => !v || /\[[A-Z0-9 #-]+\]/.test(v)
  for (const p of data.pets) {
    if (p.sample) { skipped++; continue }
    const sexRaw = (p.sex ?? '').toLowerCase()
    const sex = /\bfemale\b/.test(sexRaw) ? 'FEMALE' : /\bmale\b/.test(sexRaw) ? 'MALE' : 'UNKNOWN'
    const neutered = /neuter|spay|fixed/.test(sexRaw)
    if (!placeholder(p.vet)) contacts.push({ role: 'PRIMARY_VET', name: p.vet!, clinic: null, phone: null, email: null, address: null, website: null, notes: `Imported for ${p.name}` })
    if (!placeholder(p.er)) contacts.push({ role: 'EMERGENCY', name: p.er!, clinic: null, phone: null, email: null, address: null, website: null, notes: `Imported for ${p.name}` })
    const ins = placeholder(p.ins) ? null : p.ins!
    pets.push(appPet.parse({
      name: p.name, species: p.species || 'Other', breed: p.breed, sex, neutered, dateOfBirth: p.dob, microchip: placeholder(p.chip) ? null : p.chip,
      insuranceProvider: ins,
      vaccinations: p.vaccines.filter((v) => v.name && v.date).map((v) => ({ name: v.name, dateGiven: v.date, nextDue: v.due, notes: v.notes })),
      medications: p.meds.filter((m) => m.name && m.date).map((m) => {
        // The old page stored only a "next dose" date. Treat dated meds as monthly preventives and log a dose one month before it.
        const due = m.due && isIsoDate(m.due) ? m.due : null
        return {
          name: m.name, notes: m.notes, startDate: m.date, endDate: m.ended, frequency: due ? 'MONTHLY' : 'AS_NEEDED', preventive: Boolean(due),
          doses: due && !m.ended ? [{ givenAt: `${addMonths(due, -1)}T12:00:00.000Z` }] : [],
        }
      }),
      visits: p.visits.filter((v) => v.name && v.date).map((v) => ({ date: v.date, reason: v.name, type: 'OTHER', notes: v.notes })),
      weights: p.weights.filter((w) => w.date && w.value && w.value > 0).map((w) => ({ date: w.date, weightKg: (w.value as number) * 0.45359237, notes: w.notes })),
      conditions: p.conditions.filter((c) => c.name).map((c) => {
        const k = (c.kind ?? '').toLowerCase()
        return { name: c.name, kind: k === 'allergy' ? 'ALLERGY' : k === 'chronic' ? 'CHRONIC' : 'OTHER', status: k === 'resolved' ? 'RESOLVED' : 'ACTIVE', onsetDate: c.date, notes: c.notes }
      }),
    }))
  }
  return { pets, contacts, skipped }
}

export async function importData(userId: string, raw: unknown) {
  let parsed: { pets: AppPet[]; contacts: z.output<typeof appExport>['contacts']; skipped: number }
  const app = appExport.safeParse(raw)
  if (app.success) parsed = { pets: app.data.pets, contacts: app.data.contacts, skipped: 0 }
  else {
    const legacy = legacyExport.safeParse(raw)
    if (!legacy.success) throw new Error('That file is not a Pet Health Record backup.')
    parsed = fromLegacy(legacy.data)
  }
  const D = (v: string | null) => (v ? toDbDate(v) : null)

  const created = await prisma.$transaction(async (tx) => {
    if (parsed.contacts.length) await tx.contact.createMany({ data: parsed.contacts.map((c) => ({ ...c, ownerId: userId })) })
    let count = 0
    for (const p of parsed.pets) {
      const data: Prisma.PetCreateInput = {
        owner: { connect: { id: userId } },
        name: p.name, species: p.species ?? 'Other', breed: p.breed, sex: p.sex, neutered: p.neutered ?? false, dateOfBirth: D(p.dateOfBirth),
        color: p.color, microchip: p.microchip, insuranceProvider: p.insuranceProvider, insurancePolicy: p.insurancePolicy, feeding: p.feeding,
        notes: p.notes, archivedAt: p.archived ? new Date() : null,
        vaccinations: { create: p.vaccinations.filter((v) => v.dateGiven).map((v) => ({ ...v, dateGiven: toDbDate(v.dateGiven!), nextDue: D(v.nextDue) })) },
        medications: {
          create: p.medications.filter((m) => m.startDate).map(({ doses, ...m }) => ({
            ...m, refillsRemaining: m.refillsRemaining == null ? null : Math.max(0, Math.round(m.refillsRemaining)), preventive: m.preventive ?? false,
            startDate: toDbDate(m.startDate!), endDate: D(m.endDate),
            doses: { create: doses.filter((x) => !Number.isNaN(Date.parse(x.givenAt))).map((x) => ({ givenAt: new Date(x.givenAt), notes: x.notes })) },
          })),
        },
        visits: { create: p.visits.filter((v) => v.date).map((v) => ({ ...v, date: toDbDate(v.date!), followUpDate: D(v.followUpDate), costCents: v.costCents == null ? null : Math.round(v.costCents) })) },
        weights: { create: p.weights.filter((w) => w.date).map((w) => ({ ...w, date: toDbDate(w.date!) })) },
        conditions: { create: p.conditions.map((c) => ({ ...c, severity: c.severity ?? null, onsetDate: D(c.onsetDate), resolvedDate: D(c.resolvedDate) })) },
        labResults: { create: p.labs.filter((l) => l.date).map((l) => ({ ...l, date: toDbDate(l.date!) })) },
        reminders: { create: p.reminders.filter((r) => r.dueDate).map((r) => ({ ...r, dueDate: toDbDate(r.dueDate!), doneAt: r.doneAt && !Number.isNaN(Date.parse(r.doneAt)) ? new Date(r.doneAt) : null })) },
      }
      await tx.pet.create({ data })
      count++
    }
    return count
  })
  return { pets: created, contacts: parsed.contacts.length, skippedSamples: parsed.skipped }
}
