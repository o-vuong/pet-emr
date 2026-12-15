import { fromDbDate, todayIso } from '~/lib/dates'
import type {
  ConditionDto, ContactDto, DocumentDto, LabDto, MedicationDto, PetCore, ReminderDto, VaccinationDto, VisitDto, WeightDto,
} from '~/lib/types'
import type * as P from '~/generated/prisma/client'

const d = (x: Date) => fromDbDate(x) as string

export const contactDto = (c: P.Contact): ContactDto => ({
  id: c.id, role: c.role, name: c.name, clinic: c.clinic, phone: c.phone, email: c.email, address: c.address, website: c.website, notes: c.notes,
})

export const petCore = (p: P.Pet): PetCore => ({
  id: p.id, name: p.name, species: p.species, breed: p.breed, sex: p.sex, neutered: p.neutered, dateOfBirth: fromDbDate(p.dateOfBirth),
  color: p.color, microchip: p.microchip, insuranceProvider: p.insuranceProvider, insurancePolicy: p.insurancePolicy, feeding: p.feeding,
  notes: p.notes, primaryVetId: p.primaryVetId, photoDocumentId: p.photoDocumentId, shareToken: p.shareToken, archived: p.archivedAt != null,
})

export const vaccinationDto = (v: P.Vaccination): VaccinationDto => ({
  id: v.id, name: v.name, dateGiven: d(v.dateGiven), nextDue: fromDbDate(v.nextDue), lotNumber: v.lotNumber, manufacturer: v.manufacturer,
  clinic: v.clinic, veterinarian: v.veterinarian, notes: v.notes,
})

export const medicationDto = (m: P.Medication & { doses: P.MedicationDose[] }): MedicationDto => {
  const sorted = [...m.doses].sort((a, b) => b.givenAt.getTime() - a.givenAt.getTime())
  const last = sorted[0]
  const today = todayIso()
  return {
    id: m.id, name: m.name, purpose: m.purpose, dose: m.dose, route: m.route, frequency: m.frequency, startDate: d(m.startDate),
    endDate: fromDbDate(m.endDate), prescribedBy: m.prescribedBy, pharmacy: m.pharmacy, refillsRemaining: m.refillsRemaining,
    preventive: m.preventive, notes: m.notes,
    lastDoseAt: last ? last.givenAt.toISOString() : null,
    lastDoseDate: last ? todayIso(last.givenAt) : null,
    dosesToday: sorted.filter((x) => todayIso(x.givenAt) === today).length,
  }
}

export const visitDto = (v: P.Visit): VisitDto => ({
  id: v.id, date: d(v.date), type: v.type, reason: v.reason, clinic: v.clinic, veterinarian: v.veterinarian, diagnosis: v.diagnosis,
  treatment: v.treatment, notes: v.notes, costCents: v.costCents, followUpDate: fromDbDate(v.followUpDate),
})

export const weightDto = (w: P.WeightEntry): WeightDto => ({ id: w.id, date: d(w.date), weightKg: w.weightKg, notes: w.notes })

export const conditionDto = (c: P.Condition): ConditionDto => ({
  id: c.id, name: c.name, kind: c.kind, status: c.status, severity: c.severity, onsetDate: fromDbDate(c.onsetDate),
  resolvedDate: fromDbDate(c.resolvedDate), reaction: c.reaction, notes: c.notes,
})

export const labDto = (l: P.LabResult): LabDto => ({
  id: l.id, date: d(l.date), panel: l.panel, test: l.test, value: l.value, unit: l.unit, refLow: l.refLow, refHigh: l.refHigh, notes: l.notes,
})

export const documentDto = (x: P.Document): DocumentDto => ({
  id: x.id, title: x.title, category: x.category, date: fromDbDate(x.date), fileName: x.fileName, mimeType: x.mimeType, sizeBytes: x.sizeBytes,
  createdAt: x.createdAt.toISOString(),
})

export const reminderDto = (r: P.Reminder): ReminderDto => ({
  id: r.id, title: r.title, dueDate: d(r.dueDate), repeat: r.repeat, notes: r.notes, doneAt: r.doneAt ? r.doneAt.toISOString() : null,
})

export const petInclude = {
  primaryVet: true,
  vaccinations: { orderBy: { dateGiven: 'desc' } },
  medications: { include: { doses: { orderBy: { givenAt: 'desc' }, take: 50 } }, orderBy: { startDate: 'desc' } },
  visits: { orderBy: { date: 'desc' } },
  weights: { orderBy: { date: 'asc' } },
  conditions: { orderBy: { createdAt: 'desc' } },
  labResults: { orderBy: [{ date: 'desc' }, { test: 'asc' }] },
  documents: { orderBy: { createdAt: 'desc' } },
  reminders: { orderBy: { dueDate: 'asc' } },
} as const satisfies P.Prisma.PetInclude

type PetFull = P.Prisma.PetGetPayload<{ include: typeof petInclude }>

export const petDetail = (p: PetFull) => ({
  ...petCore(p),
  primaryVet: p.primaryVet ? contactDto(p.primaryVet) : null,
  vaccinations: p.vaccinations.map(vaccinationDto),
  medications: p.medications.map(medicationDto),
  visits: p.visits.map(visitDto),
  weights: p.weights.map(weightDto),
  conditions: p.conditions.map(conditionDto),
  labs: p.labResults.map(labDto),
  documents: p.documents.map(documentDto),
  reminders: p.reminders.map(reminderDto),
})
