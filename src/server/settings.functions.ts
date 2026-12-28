import { randomBytes } from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { appearanceSchema } from '~/lib/appearance'
import { passwordSchema, settingsSchema } from '~/lib/schemas'
import { replaceAllSessions, hashPassword, verifyPassword } from './auth'
import { prisma } from './db'
import { githubEnabled, startGithub } from './github'
import { limitPasswordCheck, logSecurity } from './guard'
import { authMiddleware } from './middleware'
import { importData } from './portability'

export const getSettings = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const u = await prisma.user.findUniqueOrThrow({ where: { id: context.user.id } })
    const counts = await prisma.pet.count({ where: { ownerId: u.id } })
    return { name: u.name, email: u.email, weightUnit: u.weightUnit, dueSoonDays: u.dueSoonDays, calendarToken: u.calendarToken, petCount: counts, github: { enabled: githubEnabled(), login: u.githubLogin } }
  })

export const updateSettings = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(settingsSchema)
  .handler(async ({ data, context }) => {
    await prisma.user.update({ where: { id: context.user.id }, data })
    return { ok: true as const }
  })

export const updateAppearance = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(appearanceSchema)
  .handler(async ({ data, context }) => {
    await prisma.user.update({ where: { id: context.user.id }, data })
    return { ok: true as const }
  })

export const changePassword = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(passwordSchema)
  .handler(async ({ data, context }) => {
    await limitPasswordCheck(context.user.id)
    const u = await prisma.user.findUniqueOrThrow({ where: { id: context.user.id } })
    if (!(await verifyPassword(data.current, u.passwordHash))) throw new Error('Your current password is not right.')
    await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(data.next) } })
    await replaceAllSessions(u.id)
    logSecurity('password_changed', { userId: u.id })
    return { ok: true as const }
  })

/** Connecting adds a new way in, so it asks for the password again. */
export const connectGithub = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ password: z.string().min(1, 'Required').max(200) }))
  .handler(async ({ data, context }) => {
    await limitPasswordCheck(context.user.id)
    const u = await prisma.user.findUniqueOrThrow({ where: { id: context.user.id } })
    if (!(await verifyPassword(data.password, u.passwordHash))) throw new Error('Your current password is not right.')
    return { url: startGithub(new URL(getRequest().url).origin, { linkUserId: u.id }) }
  })

export const disconnectGithub = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    await prisma.user.update({ where: { id: context.user.id }, data: { githubId: null, githubLogin: null } })
    logSecurity('github_disconnected', { userId: context.user.id })
    return { ok: true as const }
  })

export const rotateCalendarToken = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const calendarToken = randomBytes(18).toString('base64url')
    await prisma.user.update({ where: { id: context.user.id }, data: { calendarToken } })
    return { calendarToken }
  })

export const importBackup = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ json: z.string().max(10_000_000) }))
  .handler(async ({ data, context }) => {
    let raw: unknown
    try {
      raw = JSON.parse(data.json)
    } catch {
      throw new Error('That file is not valid JSON.')
    }
    return importData(context.user.id, raw)
  })
