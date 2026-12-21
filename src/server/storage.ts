import { files } from '#platform'

export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB ?? 15) * 1024 * 1024
/** Total per account, so one account cannot run up the storage bill. */
export const MAX_STORAGE_BYTES = Number(process.env.MAX_STORAGE_MB ?? 1024) * 1024 * 1024
export const ALLOWED_TYPES = new Set([
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'text/plain', 'text/csv',
])
export const INLINE_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'])

/** Storage keys are server-generated hex names, never user input. */
function checked(storageKey: string) {
  if (!/^[a-f0-9]{32}$/.test(storageKey)) throw new Error('Bad storage key')
  return storageKey
}

export async function putFile(storageKey: string, file: File) {
  await files.put(checked(storageKey), file)
}

export async function getFile(storageKey: string) {
  return files.get(checked(storageKey))
}

export async function removeStoredFiles(keys: string[]) {
  await Promise.all(keys.map(async (k) => files.remove(checked(k)).catch(() => {})))
}
