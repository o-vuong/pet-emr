import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: ScryptOptions) => Promise<Buffer>

// OWASP's low-memory scrypt setting (N=2^14, r=8, p=5). Its larger-N settings do not fit a Worker's 128 MB.
const N = 16384
const R = 8
const P = 5
const LEGACY_P = 1

const derive = (password: string, salt: Buffer, len: number, p: number) => scrypt(password, salt, len, { N, r: R, p, maxmem: 64 * 1024 * 1024 })

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt, 64, P)
  return `scrypt-p${P}$${salt.toString('base64')}$${key.toString('base64')}`
}

/** True when a stored hash uses the older, cheaper setting and should be replaced at the next sign-in. */
export const needsRehash = (stored: string) => !stored.startsWith(`scrypt-p${P}$`)

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltB64, keyB64] = stored.split('$')
  const p = algo === `scrypt-p${P}` ? P : algo === 'scrypt' ? LEGACY_P : null
  if (p === null || !saltB64 || !keyB64) return false
  const expected = Buffer.from(keyB64, 'base64')
  const key = await derive(password, Buffer.from(saltB64, 'base64'), expected.length, p)
  return timingSafeEqual(key, expected)
}

/** Does the same work as a real check, so an unknown email takes as long as a wrong password. */
export async function burnPasswordCheck(password: string): Promise<void> {
  await derive(password, Buffer.alloc(16), 64, P)
}
