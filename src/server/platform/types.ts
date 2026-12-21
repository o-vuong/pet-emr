import type { PrismaClient } from '~/generated/prisma/client'

/** What each host (Node in Docker, Cloudflare Workers) supplies. Vite picks one through the #platform alias. */
export interface FileStore {
  put(key: string, file: File): Promise<void>
  get(key: string): Promise<{ body: ReadableStream; size: number } | null>
  remove(key: string): Promise<void>
}

/** auth: sign-in and sign-up per address. account: password tries per account. web: all requests per address. */
export type LimitName = 'auth' | 'account' | 'web'

export type { PrismaClient }
