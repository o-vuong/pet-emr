import { SEX_LABEL, SPECIES, options } from '~/lib/labels'
import type { ContactDto } from '~/lib/types'
import type { FieldDef } from './record-form'

export function petFields(contacts: ContactDto[]): FieldDef[] {
  const vets = contacts.filter((c) => ['PRIMARY_VET', 'SPECIALIST', 'EMERGENCY'].includes(c.role))
  return [
    { name: 'name', label: 'Name', required: true },
    { name: 'species', label: 'Species', required: true, list: [...SPECIES], placeholder: 'e.g. Dog' },
    { name: 'breed', label: 'Breed' },
    { name: 'dateOfBirth', label: 'Date of birth', type: 'date', hint: 'An estimate is fine.' },
    { name: 'sex', label: 'Sex', type: 'select', required: true, options: options(SEX_LABEL) },
    { name: 'color', label: 'Color and markings' },
    { name: 'neutered', label: 'Spayed or neutered', type: 'checkbox', full: true },
    { name: 'microchip', label: 'Microchip number' },
    {
      name: 'primaryVetId', label: 'Primary vet', type: 'select',
      options: vets.map((c) => ({ value: c.id, label: c.clinic ? `${c.name} (${c.clinic})` : c.name })),
      hint: vets.length ? undefined : 'Add your vet under Care team to pick them here.',
    },
    { name: 'insuranceProvider', label: 'Insurance provider' },
    { name: 'insurancePolicy', label: 'Policy number' },
    { name: 'feeding', label: 'Food and feeding', type: 'textarea', placeholder: 'Brand, amount, times per day' },
    { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Temperament, handling tips, anything a sitter should know' },
  ]
}
