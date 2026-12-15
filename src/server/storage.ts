import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? './data/uploads')
export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB ?? 15) * 1024 * 1024
export const ALLOWED_TYPES = new Set([
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'text/plain', 'text/csv',
])
export const INLINE_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'])

export async function ensureUploadDir() {
  await mkdir(UPLOAD_DIR, { recursive: true })
}

/** Storage keys are server-generated hex names, never user input. */
export function filePath(storageKey: string) {
  if (!/^[a-f0-9]{32}$/.test(storageKey)) throw new Error('Bad storage key')
  return path.join(UPLOAD_DIR, storageKey)
}

export async function removeStoredFiles(keys: string[]) {
  await Promise.all(keys.map((k) => rm(filePath(k), { force: true }).catch(() => {})))
}
