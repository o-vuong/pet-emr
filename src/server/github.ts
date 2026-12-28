import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import { cookieSecure } from './auth'

const COOKIE = 'pet_emr_github'
const MINUTES = 10

// The two addresses change only for GitHub Enterprise and tests.
const site = () => process.env.GITHUB_URL || 'https://github.com'
const api = () => process.env.GITHUB_API_URL || 'https://api.github.com'

function keys() {
  const id = process.env.GITHUB_CLIENT_ID
  const secret = process.env.GITHUB_CLIENT_SECRET
  return id && secret ? { id, secret } : null
}
export const githubEnabled = () => keys() !== null

/** What the round trip to GitHub is for. A link names the account that already proved its password. */
type Intent = { linkUserId: string | null }
type Trip = Intent & { state: string; verifier: string; expires: number }

const sign = (body: string, secret: string) => createHmac('sha256', secret).update(`github-trip:${body}`).digest('base64url')
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const callbackUrl = (origin: string) => `${origin}/api/auth/github/callback`

/** Remembers the trip in a signed, short-lived cookie and returns the GitHub address to send the browser to. */
export function startGithub(origin: string, intent: Intent): string {
  const k = keys()
  if (!k) throw new Error('GitHub sign-in is not set up.')
  const trip: Trip = { ...intent, state: randomBytes(24).toString('base64url'), verifier: randomBytes(32).toString('base64url'), expires: Date.now() + MINUTES * 60_000 }
  const body = Buffer.from(JSON.stringify(trip)).toString('base64url')
  setCookie(COOKIE, `${body}.${sign(body, k.secret)}`, { httpOnly: true, sameSite: 'lax', secure: cookieSecure(), path: '/api/auth', maxAge: MINUTES * 60 })
  const url = new URL('/login/oauth/authorize', site())
  // No scope: the app only needs to know which GitHub account this is.
  url.search = new URLSearchParams({
    client_id: k.id, redirect_uri: callbackUrl(origin), state: trip.state, allow_signup: 'false',
    code_challenge: createHash('sha256').update(trip.verifier).digest('base64url'), code_challenge_method: 'S256',
  }).toString()
  return url.toString()
}

/** Checks the return trip and asks GitHub who this is. Null for anything that does not add up. */
export async function finishGithub(request: Request): Promise<(Intent & { githubId: string; login: string }) | null> {
  const k = keys()
  const cookie = getCookie(COOKIE)
  deleteCookie(COOKIE, { path: '/api/auth' })
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const [body, mac] = cookie?.split('.') ?? []
  if (!k || !code || !body || !mac || !same(mac, sign(body, k.secret))) return null
  const trip = JSON.parse(Buffer.from(body, 'base64url').toString()) as Trip
  if (trip.expires < Date.now() || !same(url.searchParams.get('state') ?? '', trip.state)) return null

  const timeout = () => AbortSignal.timeout(10_000)
  const tokenRes = await fetch(new URL('/login/oauth/access_token', site()), {
    method: 'POST', signal: timeout(), headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: k.id, client_secret: k.secret, code, redirect_uri: callbackUrl(url.origin), code_verifier: trip.verifier }),
  })
  const token: unknown = tokenRes.ok ? ((await tokenRes.json()) as { access_token?: unknown }).access_token : null
  if (typeof token !== 'string' || !token) return null
  const userRes = await fetch(new URL('/user', api()), {
    signal: timeout(), headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'user-agent': 'pet-emr' },
  })
  if (!userRes.ok) return null
  const who = (await userRes.json()) as { id?: unknown; login?: unknown }
  // The number never changes. Usernames can be given up and taken by someone else, so never match on login.
  if (typeof who.id !== 'number' || !Number.isSafeInteger(who.id) || typeof who.login !== 'string') return null
  return { linkUserId: trip.linkUserId, githubId: String(who.id), login: who.login }
}
