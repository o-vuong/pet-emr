import { createReadStream } from 'node:fs'
import { mkdir, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { PrismaPg } from '@prisma/adapter-pg'
import { getRequestIP } from '@tanstack/react-start/server'
import { PrismaClient } from '~/generated/prisma/client'
import type { FileStore, LimitName } from './types'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

function create() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
}

export const prisma: PrismaClient = globalForPrisma.prisma ?? create()
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? './data/uploads')
const at = (key: string) => path.join(UPLOAD_DIR, key)

export const files: FileStore = {
  async put(key, file) {
    await mkdir(UPLOAD_DIR, { recursive: true })
    await writeFile(at(key), Buffer.from(await file.arrayBuffer()))
  },
  async get(key) {
    const info = await stat(at(key)).catch(() => null)
    if (!info) return null
    return { body: Readable.toWeb(createReadStream(at(key))) as ReadableStream, size: info.size }
  },
  async remove(key) {
    await rm(at(key), { force: true })
  },
}

// One process, so an in-memory count per minute is enough. Keep the numbers in step with cloudflare.config.ts.
const LIMITS: Record<LimitName, number> = { auth: 10, account: 20, web: 600 }
let minute = 0
let counts = new Map<string, number>()

export async function withinLimit(name: LimitName, key: string): Promise<boolean> {
  const now = Math.floor(Date.now() / 60_000)
  if (now !== minute) {
    minute = now
    counts = new Map()
  }
  const k = `${name}:${key}`
  const n = (counts.get(k) ?? 0) + 1
  counts.set(k, n)
  return n <= LIMITS[name]
}

/** The connecting address. Behind a reverse proxy that is the proxy, so its clients share one allowance. */
export function clientAddress(_request: Request): string {
  return getRequestIP() ?? 'unknown'
}
