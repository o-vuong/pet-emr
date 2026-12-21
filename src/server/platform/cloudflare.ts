import { AsyncLocalStorage } from 'node:async_hooks'
import { env } from 'cloudflare:workers'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient as WorkerdPrismaClient } from '~/generated/prisma-workerd/client'
import type { FileStore, LimitName, PrismaClient } from './types'

// Workers cannot reuse a socket opened by another request, so each request gets its own client.
// Hyperdrive keeps the real connections to Neon warm, which makes this cheap.
const requestClient = new AsyncLocalStorage<{ client?: PrismaClient }>()

/** Runs one request with its own client and closes it once the response is ready. Loaders finish before then: no route defers data. */
export function withRequestClient(ctx: { waitUntil(p: Promise<unknown>): void }, fn: () => Response | Promise<Response>): Promise<Response> {
  const slot: { client?: PrismaClient } = {}
  return requestClient.run(slot, async () => {
    try {
      return await fn()
    } finally {
      if (slot.client) ctx.waitUntil(slot.client.$disconnect())
    }
  })
}

function current(): PrismaClient {
  const slot = requestClient.getStore()
  if (!slot) throw new Error('Database used outside a request')
  slot.client ??= new WorkerdPrismaClient({
    adapter: new PrismaPg({ connectionString: env.HYPERDRIVE.connectionString, max: 3 }),
  }) as unknown as PrismaClient
  return slot.client
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_, prop) {
    const client = current()
    const value = Reflect.get(client, prop, client)
    return typeof value === 'function' ? value.bind(client) : value
  },
})

export const files: FileStore = {
  async put(key, file) {
    await env.UPLOADS.put(key, file, { httpMetadata: { contentType: file.type } })
  },
  async get(key) {
    const object = await env.UPLOADS.get(key)
    return object ? { body: object.body as unknown as ReadableStream, size: object.size } : null
  },
  async remove(key) {
    await env.UPLOADS.delete(key)
  },
}

const limiters = { auth: env.LIMIT_AUTH, account: env.LIMIT_ACCOUNT, web: env.LIMIT_WEB }

/** Counted per Cloudflare location and approximate, so a widely spread attack gets more tries than the number says. */
export async function withinLimit(name: LimitName, key: string): Promise<boolean> {
  return (await limiters[name].limit({ key })).success
}

export function clientAddress(request: Request): string {
  return request.headers.get('cf-connecting-ip') ?? 'unknown'
}
