// Date-only values travel as 'YYYY-MM-DD' strings. Postgres DATE columns map to UTC midnight Dates.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function isIsoDate(s: unknown): s is string {
  if (typeof s !== 'string' || !ISO_DATE.test(s)) return false
  const t = Date.parse(`${s}T00:00:00.000Z`)
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s // rejects 2026-02-31
}

/** The app's time zone: the TZ variable on the server, the browser's zone in the client. Workers always run in UTC, so TZ is read explicitly. */
export function appTimeZone(): string {
  const tz = typeof window === 'undefined' ? process.env.TZ : undefined
  return tz || Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** Calendar date of an instant (default now) in the app's time zone. */
export function todayIso(now: Date = new Date()): string {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: appTimeZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = (type: string) => p.find((x) => x.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function toDbDate(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`)
}

export function fromDbDate(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null
}

function parts(s: string): [number, number, number] {
  const [y, m, d] = s.split('-').map(Number)
  return [y ?? 1970, m ?? 1, d ?? 1]
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = parts(a)
  const [by, bm, bd] = parts(b)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000)
}

export function addDays(s: string, n: number): string {
  const [y, m, d] = parts(s)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Adds calendar months, clamping to the last day of the target month. */
export function addMonths(s: string, n: number): string {
  const [y, m, d] = parts(s)
  const target = new Date(Date.UTC(y, m - 1 + n, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target.toISOString().slice(0, 10)
}

export function ageLabel(dob: string | null, today = todayIso()): string {
  if (!dob) return ''
  const [by, bm, bd] = parts(dob)
  const [ty, tm, td] = parts(today)
  let months = (ty - by) * 12 + (tm - bm)
  if (td < bd) months -= 1
  if (months < 0) return ''
  if (months < 12) return `${months} mo`
  const years = Math.floor(months / 12)
  const rem = months % 12
  return rem ? `${years} yr ${rem} mo` : `${years} yr`
}

const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

export function formatDate(s: string | null | undefined): string {
  if (!s) return ''
  return fmt.format(toDbDate(s))
}

export function relativeDays(n: number): string {
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}

/** Date and time of a timestamp in a fixed time zone, identical on server and browser. */
export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(iso))
}
