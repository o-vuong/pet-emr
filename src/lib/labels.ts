export const SPECIES = ['Dog', 'Cat', 'Rabbit', 'Bird', 'Guinea pig', 'Ferret', 'Reptile', 'Fish', 'Horse', 'Other'] as const

export const SEX_LABEL = { MALE: 'Male', FEMALE: 'Female', UNKNOWN: 'Unknown' } as const

export const CONTACT_ROLE_LABEL = {
  PRIMARY_VET: 'Primary vet',
  SPECIALIST: 'Specialist',
  EMERGENCY: 'Emergency clinic',
  GROOMER: 'Groomer',
  SITTER: 'Sitter or walker',
  BOARDING: 'Boarding',
  INSURANCE: 'Insurance',
  PHARMACY: 'Pharmacy',
  OTHER: 'Other',
} as const

export const FREQUENCY_LABEL = {
  ONCE: 'One time',
  DAILY: 'Once daily',
  TWICE_DAILY: 'Twice daily',
  THREE_TIMES_DAILY: 'Three times daily',
  WEEKLY: 'Weekly',
  EVERY_2_WEEKS: 'Every 2 weeks',
  MONTHLY: 'Monthly',
  EVERY_3_MONTHS: 'Every 3 months',
  AS_NEEDED: 'As needed',
} as const

export const VISIT_TYPE_LABEL = {
  WELLNESS: 'Wellness exam',
  SICK: 'Sick visit',
  EMERGENCY: 'Emergency',
  DENTAL: 'Dental',
  SURGERY: 'Surgery',
  FOLLOW_UP: 'Follow-up',
  VACCINATION: 'Vaccination',
  GROOMING: 'Grooming',
  OTHER: 'Other',
} as const

export const CONDITION_KIND_LABEL = { ALLERGY: 'Allergy', CHRONIC: 'Chronic', ACUTE: 'Acute', INJURY: 'Injury', OTHER: 'Other' } as const
export const CONDITION_STATUS_LABEL = { ACTIVE: 'Active', MANAGED: 'Managed', RESOLVED: 'Resolved' } as const
export const SEVERITY_LABEL = { MILD: 'Mild', MODERATE: 'Moderate', SEVERE: 'Severe' } as const

export const DOCUMENT_CATEGORY_LABEL = {
  LAB_REPORT: 'Lab report',
  INVOICE: 'Invoice or receipt',
  VACCINE_CERTIFICATE: 'Vaccine certificate',
  IMAGING: 'X-ray or imaging',
  PRESCRIPTION: 'Prescription',
  INSURANCE: 'Insurance',
  PHOTO: 'Photo',
  OTHER: 'Other',
} as const

export const REPEAT_LABEL = { NONE: 'Does not repeat', WEEKLY: 'Weekly', MONTHLY: 'Monthly', QUARTERLY: 'Every 3 months', YEARLY: 'Yearly' } as const

export type Option = { value: string; label: string }
export function options(map: Record<string, string>): Option[] {
  return Object.entries(map).map(([value, label]) => ({ value, label }))
}
