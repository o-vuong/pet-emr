export type WeightUnit = 'LB' | 'KG'
const KG_PER_LB = 0.45359237

export function toKg(value: number, unit: WeightUnit): number {
  return unit === 'KG' ? value : value * KG_PER_LB
}

export function fromKg(kg: number, unit: WeightUnit): number {
  return unit === 'KG' ? kg : kg / KG_PER_LB
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${fromKg(kg, unit).toFixed(1)} ${unit === 'KG' ? 'kg' : 'lb'}`
}

export function formatMoney(cents: number | null | undefined): string {
  if (cents == null) return ''
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
}
