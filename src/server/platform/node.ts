import { createReadStream } from 'node:fs'
import { mkdir, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '~/generated/prisma/client'
import type { FileStore } from './types'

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
