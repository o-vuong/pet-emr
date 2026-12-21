import { z } from 'zod'
import { isIsoDate } from './dates'

const blankToNull = (v: unknown) => (v == null || (typeof v === 'string' && v.trim() === '') ? null : v)

export const reqStr = (max = 200) => z.string().trim().min(1, 'Required').max(max)
export const optStr = (max = 500) => z.preprocess(blankToNull, z.string().trim().max(max).nullable()).optional().transform((v) => v ?? null)
export const isoDate = z.string().refine(isIsoDate, 'Use a valid date')
export const optDate = z.preprocess(blankToNull, isoDate.nullable()).optional().transform((v) => v ?? null)
export const optNum = z.preprocess((v) => { const b = blankToNull(v); return b == null ? null : Number(b) }, z.number().finite().nullable()).optional().transform((v) => v ?? null)
export const optInt = z.preprocess((v) => { const b = blankToNull(v); return b == null ? null : Number(b) }, z.number().int().min(0).max(999).nullable()).optional().transform((v) => v ?? null)
export const bool = z.preprocess((v) => v === true || v === 'true' || v === 'on', z.boolean())
export const id = z.string().min(1).max(64)

export const sexEnum = z.enum(['MALE', 'FEMALE', 'UNKNOWN'])
export const contactRoleEnum = z.enum(['PRIMARY_VET', 'SPECIALIST', 'EMERGENCY', 'GROOMER', 'SITTER', 'BOARDING', 'INSURANCE', 'PHARMACY', 'OTHER'])
export const frequencyEnum = z.enum(['ONCE', 'DAILY', 'TWICE_DAILY', 'THREE_TIMES_DAILY', 'WEEKLY', 'EVERY_2_WEEKS', 'MONTHLY', 'EVERY_3_MONTHS', 'AS_NEEDED'])
export const visitTypeEnum = z.enum(['WELLNESS', 'SICK', 'EMERGENCY', 'DENTAL', 'SURGERY', 'FOLLOW_UP', 'VACCINATION', 'GROOMING', 'OTHER'])
export const conditionKindEnum = z.enum(['ALLERGY', 'CHRONIC', 'ACUTE', 'INJURY', 'OTHER'])
export const conditionStatusEnum = z.enum(['ACTIVE', 'MANAGED', 'RESOLVED'])
export const severityEnum = z.enum(['MILD', 'MODERATE', 'SEVERE'])
export const documentCategoryEnum = z.enum(['LAB_REPORT', 'INVOICE', 'VACCINE_CERTIFICATE', 'IMAGING', 'PRESCRIPTION', 'INSURANCE', 'PHOTO', 'OTHER'])
export const repeatEnum = z.enum(['NONE', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'])
export const weightUnitEnum = z.enum(['LB', 'KG'])

export const signupSchema = z.object({
  name: reqStr(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(200),
  password: z.string().min(8, 'Use at least 8 characters').max(200),
})
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Required').max(200),
})

export const petSchema = z.object({
  name: reqStr(60),
  species: reqStr(40),
  breed: optStr(80),
  sex: sexEnum.default('UNKNOWN'),
  neutered: bool.default(false),
  dateOfBirth: optDate,
  color: optStr(80),
  microchip: optStr(40),
  insuranceProvider: optStr(120),
  insurancePolicy: optStr(80),
  feeding: optStr(500),
  notes: optStr(2000),
  primaryVetId: z.preprocess(blankToNull, id.nullable()).optional().transform((v) => v ?? null),
})

export const contactSchema = z.object({
  role: contactRoleEnum,
  name: reqStr(120),
  clinic: optStr(120),
  phone: optStr(40),
  email: z.preprocess(blankToNull, z.string().trim().email('Enter a valid email').max(200).nullable()).optional().transform((v) => v ?? null),
  address: optStr(300),
  website: optStr(300),
  notes: optStr(1000),
})

export const vaccinationSchema = z.object({
  name: reqStr(120),
  dateGiven: isoDate,
  nextDue: optDate,
  lotNumber: optStr(60),
  manufacturer: optStr(80),
  clinic: optStr(120),
  veterinarian: optStr(120),
  notes: optStr(1000),
})

export const medicationSchema = z.object({
  name: reqStr(120),
  purpose: optStr(200),
  dose: optStr(120),
  route: optStr(60),
  frequency: frequencyEnum,
  startDate: isoDate,
  endDate: optDate,
  prescribedBy: optStr(120),
  pharmacy: optStr(120),
  refillsRemaining: optInt,
  preventive: bool.default(false),
  notes: optStr(1000),
})

export const visitSchema = z.object({
  date: isoDate,
  type: visitTypeEnum,
  reason: reqStr(200),
  clinic: optStr(120),
  veterinarian: optStr(120),
  diagnosis: optStr(1000),
  treatment: optStr(2000),
  notes: optStr(2000),
  cost: optNum.refine((v) => v == null || (v >= 0 && v < 1_000_000), 'Enter a valid amount'),
  followUpDate: optDate,
})

export const weightSchema = z.object({
  date: isoDate,
  value: z.preprocess((v) => Number(v), z.number().positive('Enter a weight above 0').max(3000)),
  notes: optStr(300),
})

export const conditionSchema = z.object({
  name: reqStr(120),
  kind: conditionKindEnum,
  status: conditionStatusEnum.default('ACTIVE'),
  severity: z.preprocess(blankToNull, severityEnum.nullable()).optional().transform((v) => v ?? null),
  onsetDate: optDate,
  resolvedDate: optDate,
  reaction: optStr(300),
  notes: optStr(1000),
})

export const labSchema = z.object({
  date: isoDate,
  panel: optStr(80),
  test: reqStr(80),
  value: z.preprocess((v) => Number(v), z.number().finite('Enter a number')),
  unit: optStr(30),
  refLow: optNum,
  refHigh: optNum,
  notes: optStr(500),
})

export const reminderSchema = z.object({
  title: reqStr(120),
  dueDate: isoDate,
  repeat: repeatEnum.default('NONE'),
  notes: optStr(500),
})

export const recordSchemas = {
  vaccination: vaccinationSchema,
  medication: medicationSchema,
  visit: visitSchema,
  weight: weightSchema,
  condition: conditionSchema,
  lab: labSchema,
  reminder: reminderSchema,
} as const

export type RecordKind = keyof typeof recordSchemas

export const settingsSchema = z.object({
  name: reqStr(80),
  weightUnit: weightUnitEnum,
  dueSoonDays: z.preprocess((v) => Number(v), z.number().int().min(1).max(180)),
})

export const passwordSchema = z.object({
  current: z.string().min(1, 'Required').max(200),
  next: z.string().min(8, 'Use at least 8 characters').max(200),
})
