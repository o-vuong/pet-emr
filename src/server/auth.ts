import { createHash, randomBytes } from 'node:crypto'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import { readAppearance } from '~/lib/appearance'
import { appTimeZone } from '~/lib/dates'
import { prisma } from './db'
export { burnPasswordCheck, hashPassword, needsRehash, verifyPassword } from './password'
import type { SessionUser } from '~/lib/types'

const COOKIE = 'pet_emr_session'
const SESSION_DAYS = 30

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

export function cookieSecure() {
  const v = process.env.COOKIE_SECURE
  return v === 'true' || v === '1'
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000)
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } })
  await prisma.session.create({ data: { id: sha256(token), userId, expiresAt } })
  setCookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: cookieSecure(), path: '/', expires: expiresAt })
}

export async function destroySession() {
  const token = getCookie(COOKIE)
  if (token) await prisma.session.deleteMany({ where: { id: sha256(token) } })
  deleteCookie(COOKIE, { path: '/' })
}

/** Ends every session, then gives this browser a new one. A stolen cookie is a copy of this one, so keeping the current session would keep the thief in. */
export async function replaceAllSessions(userId: string) {
  await prisma.session.deleteMany({ where: { userId } })
  await createSession(userId)
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = getCookie(COOKIE)
  if (!token) return null
  const session = await prisma.session.findUnique({ where: { id: sha256(token) }, include: { user: true } })
  if (!session) return null
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {})
    return null
  }
  const u = session.user
  return { id: u.id, name: u.name, email: u.email, weightUnit: u.weightUnit, dueSoonDays: u.dueSoonDays, timeZone: appTimeZone(), appearance: readAppearance(u) }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await currentUser()
  if (!u) throw new HttpError(401, 'Please sign in again.')
  return u
}

/** Throws unless the pet belongs to the user. */
export async function assertPetOwner(petId: string, userId: string) {
  const pet = await prisma.pet.findFirst({ where: { id: petId, ownerId: userId }, select: { id: true } })
  if (!pet) throw new HttpError(404, 'Pet not found.')
}

/** Cookie-authenticated user for raw server routes. Reads the cookie from the Request directly. */
export async function userFromRequest(request: Request) {
  const raw = request.headers.get('cookie') ?? ''
  const match = raw.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))
  if (!match) return null
  const token = decodeURIComponent(match.slice(COOKIE.length + 1))
  const session = await prisma.session.findUnique({ where: { id: sha256(token) }, include: { user: true } })
  if (!session || session.expiresAt < new Date()) return null
  return session.user
}
