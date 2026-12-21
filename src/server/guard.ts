import { clientAddress, withinLimit } from '#platform'
import { getRequest } from '@tanstack/react-start/server'
import { MAX_UPLOAD_BYTES } from './storage'

/** One JSON line per security event, for the container or Workers log. Never include passwords, tokens or emails. */
export function logSecurity(event: string, detail: Record<string, string | number> = {}) {
  console.warn(JSON.stringify({ security: event, address: clientAddress(getRequest()), ...detail }))
}

const TOO_MANY = 'Too many attempts. Wait a minute and try again.'

export async function limitSignIn(email: string) {
  const ok = (await withinLimit('auth', clientAddress(getRequest()))) && (await withinLimit('account', email))
  if (!ok) {
    logSecurity('sign_in_throttled')
    throw new Error(TOO_MANY)
  }
}

export async function limitPasswordCheck(userId: string) {
  if (!(await withinLimit('account', userId))) {
    logSecurity('password_check_throttled', { userId })
    throw new Error(TOO_MANY)
  }
}

const IMPORT_BYTES = 11_000_000

/** Refuses floods and oversized bodies before any parsing or database work. */
export async function refuseEarly(request: Request): Promise<Response | null> {
  if (!(await withinLimit('web', clientAddress(request)))) {
    return new Response('Too many requests', { status: 429, headers: { 'retry-after': '60' } })
  }
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > Math.max(IMPORT_BYTES, MAX_UPLOAD_BYTES + 64_000)) return Response.json({ error: 'That is too large to send.' }, { status: 413 })
  return null
}

const HEADERS: Record<string, string> = {
  'content-security-policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  // Emergency card and calendar links carry their secret in the address, so never pass it to other sites.
  'referrer-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'cache-control': 'private, no-store',
}

/** Adds security headers, leaving any a route already set. */
export function secureHeaders(headers: Headers) {
  for (const [k, v] of Object.entries(HEADERS)) if (!headers.has(k)) headers.set(k, v)
  if (process.env.COOKIE_SECURE === 'true') headers.set('strict-transport-security', 'max-age=31536000')
}

/** Database errors describe the query and schema. Log them here and show the visitor a plain message. */
export function publicError(err: unknown): unknown {
  if (err instanceof Error && err.name.startsWith('PrismaClient')) {
    console.error('Database error', err)
    return new Error('Something went wrong on our side. Try again.')
  }
  return err
}
