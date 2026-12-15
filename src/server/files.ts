import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { INLINE_TYPES, filePath } from './storage'

export async function streamDocument(doc: { storageKey: string; mimeType: string; fileName: string }, download: boolean) {
  const p = filePath(doc.storageKey)
  const info = await stat(p).catch(() => null)
  if (!info) return new Response('File missing from storage', { status: 410 })
  const inline = !download && INLINE_TYPES.has(doc.mimeType)
  const body = Readable.toWeb(createReadStream(p)) as ReadableStream
  return new Response(body, {
    headers: {
      'content-type': doc.mimeType,
      'content-length': String(info.size),
      'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      'cache-control': 'private, max-age=300',
    },
  })
}

