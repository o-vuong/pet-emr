import {
  CONDITION_KIND_LABEL, CONDITION_STATUS_LABEL, FREQUENCY_LABEL, REPEAT_LABEL, SEVERITY_LABEL, VISIT_TYPE_LABEL, options,
} from '~/lib/labels'
import type { RecordKind } from '~/lib/schemas'
import type { FieldDef } from './record-form'

const COMMON_VACCINES = {
  Dog: ['Rabies (1-year)', 'Rabies (3-year)', 'DHPP', 'DAPP', 'Bordetella', 'Leptospirosis', 'Canine influenza (H3N2/H3N8)', 'Lyme'],
  Cat: ['Rabies (1-year)', 'Rabies (3-year)', 'FVRCP', 'FeLV'],
} as Record<string, string[]>

export function vaccineSuggestions(species: string) {
  return COMMON_VACCINES[species] ?? [...new Set(Object.values(COMMON_VACCINES).flat())]
}

export function recordFields(kind: RecordKind, opts: { unit: 'LB' | 'KG'; species: string }): FieldDef[] {
  switch (kind) {
    case 'vaccination':
      return [
        { name: 'name', label: 'Vaccine', required: true, list: vaccineSuggestions(opts.species), placeholder: 'e.g. Rabies (3-year)' },
        { name: 'dateGiven', label: 'Date given', type: 'date', required: true },
        { name: 'nextDue', label: 'Next due', type: 'date', hint: 'From the certificate or your vet.' },
        { name: 'clinic', label: 'Clinic' },
        { name: 'veterinarian', label: 'Veterinarian' },
        { name: 'lotNumber', label: 'Lot number' },
        { name: 'manufacturer', label: 'Manufacturer' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]
    case 'medication':
      return [
        { name: 'name', label: 'Medication', required: true, placeholder: 'e.g. Heartgard Plus' },
        { name: 'purpose', label: 'What it is for', placeholder: 'e.g. Heartworm prevention' },
        { name: 'dose', label: 'Dose', placeholder: 'e.g. 1 chew, 25 mg' },
        { name: 'route', label: 'How it is given', placeholder: 'e.g. By mouth, ear drops' },
        { name: 'frequency', label: 'How often', type: 'select', required: true, options: options(FREQUENCY_LABEL) },
        { name: 'startDate', label: 'Start date', type: 'date', required: true },
        { name: 'endDate', label: 'End date', type: 'date', hint: 'Leave blank if ongoing.' },
        { name: 'refillsRemaining', label: 'Refills remaining', type: 'number', step: '1' },
        { name: 'prescribedBy', label: 'Prescribed by' },
        { name: 'pharmacy', label: 'Pharmacy' },
        { name: 'preventive', label: 'This is a preventive (flea, tick, heartworm)', type: 'checkbox', full: true },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]
    case 'visit':
      return [
        { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'type', label: 'Type', type: 'select', required: true, options: options(VISIT_TYPE_LABEL) },
        { name: 'reason', label: 'Reason for visit', required: true, full: true },
        { name: 'clinic', label: 'Clinic' },
        { name: 'veterinarian', label: 'Veterinarian' },
        { name: 'diagnosis', label: 'Diagnosis', type: 'textarea' },
        { name: 'treatment', label: 'Treatment and instructions', type: 'textarea' },
        { name: 'cost', label: 'Cost (USD)', type: 'number', step: '0.01' },
        { name: 'followUpDate', label: 'Follow-up by', type: 'date' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]
    case 'weight':
      return [
        { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'value', label: `Weight (${opts.unit === 'KG' ? 'kg' : 'lb'})`, type: 'number', step: '0.1', required: true },
        { name: 'notes', label: 'Note', full: true },
      ]
    case 'condition':
      return [
        { name: 'name', label: 'Condition or allergen', required: true },
        { name: 'kind', label: 'Kind', type: 'select', required: true, options: options(CONDITION_KIND_LABEL) },
        { name: 'status', label: 'Status', type: 'select', required: true, options: options(CONDITION_STATUS_LABEL) },
        { name: 'severity', label: 'Severity', type: 'select', options: options(SEVERITY_LABEL) },
        { name: 'onsetDate', label: 'Started or diagnosed', type: 'date' },
        { name: 'resolvedDate', label: 'Resolved', type: 'date' },
        { name: 'reaction', label: 'Reaction or symptoms', full: true },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]
    case 'lab':
      return [
        { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'panel', label: 'Panel', placeholder: 'e.g. CBC, Chemistry, Urinalysis', list: ['CBC', 'Chemistry', 'Urinalysis', 'Thyroid (T4)', 'Heartworm test', 'Fecal'] },
        { name: 'test', label: 'Test', required: true, placeholder: 'e.g. ALT, BUN, Creatinine' },
        { name: 'value', label: 'Result', type: 'number', step: 'any', required: true },
        { name: 'unit', label: 'Unit', placeholder: 'e.g. U/L, mg/dL' },
        { name: 'refLow', label: 'Reference low', type: 'number', step: 'any' },
        { name: 'refHigh', label: 'Reference high', type: 'number', step: 'any' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]
    case 'reminder':
      return [
        { name: 'title', label: 'Reminder', required: true, placeholder: 'e.g. Nail trim, Grooming, Dental chew restock', full: true },
        { name: 'dueDate', label: 'Due', type: 'date', required: true },
        { name: 'repeat', label: 'Repeats', type: 'select', required: true, options: options(REPEAT_LABEL) },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]
  }
}
