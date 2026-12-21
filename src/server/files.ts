import { INLINE_TYPES, getFile } from './storage'

export async function streamDocument(doc: { storageKey: string; mimeType: string; fileName: string }, download: boolean) {
  const stored = await getFile(doc.storageKey)
  if (!stored) return new Response('File missing from storage', { status: 410 })
  const inline = !download && INLINE_TYPES.has(doc.mimeType)
  return new Response(stored.body, {
    headers: {
      'content-type': doc.mimeType,
      'content-length': String(stored.size),
      'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      'cache-control': 'private, max-age=300',
    },
  })
}
