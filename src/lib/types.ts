import type { Appearance } from './appearance'
// Serialized shapes shared by server functions and UI. Date-only fields are 'YYYY-MM-DD'.
export type WeightUnit = 'LB' | 'KG'

export type SessionUser = {
  id: string
  name: string
  email: string
  weightUnit: WeightUnit
  dueSoonDays: number
  /** The server's time zone (TZ). "Today" and dose times follow it so server and browser agree. */
  timeZone: string
  appearance: Appearance
}

export type ContactDto = {
  id: string
  role: string
  name: string
  clinic: string | null
  phone: string | null
  email: string | null
  address: string | null
  website: string | null
  notes: string | null
}

export type VaccinationDto = {
  id: string
  name: string
  dateGiven: string
  nextDue: string | null
  lotNumber: string | null
  manufacturer: string | null
  clinic: string | null
  veterinarian: string | null
  notes: string | null
}

export type MedicationDto = {
  id: string
  name: string
  purpose: string | null
  dose: string | null
  route: string | null
  frequency: string
  startDate: string
  endDate: string | null
  prescribedBy: string | null
  pharmacy: string | null
  refillsRemaining: number | null
  preventive: boolean
  notes: string | null
  lastDoseAt: string | null // ISO timestamp
  lastDoseDate: string | null // local date of the last dose
  dosesToday: number
}

export type VisitDto = {
  id: string
  date: string
  type: string
  reason: string
  clinic: string | null
  veterinarian: string | null
  diagnosis: string | null
  treatment: string | null
  notes: string | null
  costCents: number | null
  followUpDate: string | null
}

export type WeightDto = { id: string; date: string; weightKg: number; notes: string | null }

export type ConditionDto = {
  id: string
  name: string
  kind: string
  status: string
  severity: string | null
  onsetDate: string | null
  resolvedDate: string | null
  reaction: string | null
  notes: string | null
}

export type LabDto = {
  id: string
  date: string
  panel: string | null
  test: string
  value: number
  unit: string | null
  refLow: number | null
  refHigh: number | null
  notes: string | null
}

export type DocumentDto = {
  id: string
  title: string
  category: string
  date: string | null
  fileName: string
  mimeType: string
  sizeBytes: number
  createdAt: string
}

export type ReminderDto = {
  id: string
  title: string
  dueDate: string
  repeat: string
  notes: string | null
  doneAt: string | null
}

export type PetCore = {
  id: string
  name: string
  species: string
  breed: string | null
  sex: 'MALE' | 'FEMALE' | 'UNKNOWN'
  neutered: boolean
  dateOfBirth: string | null
  color: string | null
  microchip: string | null
  insuranceProvider: string | null
  insurancePolicy: string | null
  feeding: string | null
  notes: string | null
  primaryVetId: string | null
  photoDocumentId: string | null
  shareToken: string | null
  archived: boolean
}

export type PetRecords = {
  vaccinations: VaccinationDto[]
  medications: MedicationDto[]
  visits: VisitDto[]
  weights: WeightDto[]
  conditions: ConditionDto[]
  labs: LabDto[]
  documents: DocumentDto[]
  reminders: ReminderDto[]
}

export type PetDetail = PetCore & PetRecords & { primaryVet: ContactDto | null }

export type AlertLevel = 'overdue' | 'soon' | 'info'

export type Alert = {
  key: string
  petId: string
  petName: string
  kind: 'vaccination' | 'medication' | 'refill' | 'follow-up' | 'reminder'
  title: string
  due: string | null
  level: AlertLevel
  recordId: string
}
