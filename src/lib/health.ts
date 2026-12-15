import { addDays, addMonths, daysBetween } from './dates'
import type { Alert, MedicationDto, PetDetail, VaccinationDto } from './types'

export type DueState = 'overdue' | 'soon' | 'current' | 'none'

export function dueState(due: string | null, today: string, soonDays: number): DueState {
  if (!due) return 'none'
  const n = daysBetween(today, due)
  if (n < 0) return 'overdue'
  if (n <= soonDays) return 'soon'
  return 'current'
}

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** The most recent record for each vaccine name. Older doses of the same vaccine no longer drive due dates. */
export function latestVaccines(list: VaccinationDto[]): VaccinationDto[] {
  const byName = new Map<string, VaccinationDto>()
  for (const v of list) {
    const k = normalize(v.name)
    const cur = byName.get(k)
    if (!cur || v.dateGiven > cur.dateGiven) byName.set(k, v)
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function isSuperseded(v: VaccinationDto, list: VaccinationDto[]): boolean {
  return latestVaccines(list).every((l) => l.id !== v.id)
}

export const DAILY_DOSES: Record<string, number> = { DAILY: 1, TWICE_DAILY: 2, THREE_TIMES_DAILY: 3 }

export function isMedActive(m: Pick<MedicationDto, 'startDate' | 'endDate' | 'frequency'>, today: string): boolean {
  if (m.startDate > today) return false
  if (m.endDate && m.endDate < today) return false
  return m.frequency !== 'ONCE'
}

/** Next due date for interval medications (weekly or longer). Daily schedules are tracked per day instead. */
export function medNextDue(m: Pick<MedicationDto, 'frequency' | 'startDate' | 'lastDoseDate'>): string | null {
  const base = m.lastDoseDate
  switch (m.frequency) {
    case 'WEEKLY':
      return base ? addDays(base, 7) : m.startDate
    case 'EVERY_2_WEEKS':
      return base ? addDays(base, 14) : m.startDate
    case 'MONTHLY':
      return base ? addMonths(base, 1) : m.startDate
    case 'EVERY_3_MONTHS':
      return base ? addMonths(base, 3) : m.startDate
    default:
      return null
  }
}

export function nextRepeat(due: string, repeat: string): string | null {
  switch (repeat) {
    case 'WEEKLY':
      return addDays(due, 7)
    case 'MONTHLY':
      return addMonths(due, 1)
    case 'QUARTERLY':
      return addMonths(due, 3)
    case 'YEARLY':
      return addMonths(due, 12)
    default:
      return null
  }
}

export function labFlag(value: number, low: number | null, high: number | null): 'low' | 'high' | 'normal' | null {
  if (low == null && high == null) return null
  if (low != null && value < low) return 'low'
  if (high != null && value > high) return 'high'
  return 'normal'
}

type AlertInput = Pick<PetDetail, 'id' | 'name' | 'vaccinations' | 'medications' | 'visits' | 'reminders'>

export function buildAlerts(pet: AlertInput, today: string, soonDays: number): Alert[] {
  const out: Alert[] = []
  const push = (a: Omit<Alert, 'petId' | 'petName' | 'key'>) =>
    out.push({ ...a, petId: pet.id, petName: pet.name, key: `${a.kind}:${a.recordId}` })

  for (const v of latestVaccines(pet.vaccinations)) {
    const s = dueState(v.nextDue, today, soonDays)
    if (s === 'overdue' || s === 'soon') push({ kind: 'vaccination', title: `${v.name} vaccine`, due: v.nextDue, level: s, recordId: v.id })
  }

  for (const m of pet.medications) {
    if (!isMedActive(m, today)) continue
    const next = medNextDue(m)
    if (next) {
      const s = dueState(next, today, Math.min(soonDays, 7))
      if (s === 'overdue' || s === 'soon') push({ kind: 'medication', title: `${m.name} dose`, due: next, level: s, recordId: m.id })
    }
    if (m.refillsRemaining === 0) push({ kind: 'refill', title: `${m.name} has no refills left`, due: null, level: 'info', recordId: m.id })
  }

  for (const v of pet.visits) {
    if (!v.followUpDate) continue
    const seen = pet.visits.some((o) => o.id !== v.id && o.date > v.date)
    if (seen) continue
    const s = dueState(v.followUpDate, today, soonDays)
    if (s === 'overdue' || s === 'soon') push({ kind: 'follow-up', title: `Follow-up for ${v.reason}`, due: v.followUpDate, level: s, recordId: v.id })
  }

  for (const r of pet.reminders) {
    if (r.doneAt) continue
    const s = dueState(r.dueDate, today, soonDays)
    if (s === 'overdue' || s === 'soon') push({ kind: 'reminder', title: r.title, due: r.dueDate, level: s, recordId: r.id })
  }

  const rank = { overdue: 0, soon: 1, info: 2 } as const
  return out.sort((a, b) => rank[a.level] - rank[b.level] || (a.due ?? '9999').localeCompare(b.due ?? '9999'))
}

/** Upcoming dated items for the calendar feed. */
export function upcomingEvents(pet: AlertInput): { uid: string; date: string; title: string }[] {
  const ev: { uid: string; date: string; title: string }[] = []
  for (const v of latestVaccines(pet.vaccinations)) if (v.nextDue) ev.push({ uid: `vac-${v.id}`, date: v.nextDue, title: `${pet.name}: ${v.name} vaccine due` })
  for (const m of pet.medications) {
    const next = medNextDue(m)
    if (next && (!m.endDate || next <= m.endDate) && m.frequency !== 'ONCE') ev.push({ uid: `med-${m.id}-${next}`, date: next, title: `${pet.name}: ${m.name} dose` })
  }
  for (const v of pet.visits) if (v.followUpDate) ev.push({ uid: `fu-${v.id}`, date: v.followUpDate, title: `${pet.name}: follow-up (${v.reason})` })
  for (const r of pet.reminders) if (!r.doneAt) ev.push({ uid: `rem-${r.id}`, date: r.dueDate, title: `${pet.name}: ${r.title}` })
  return ev
}
