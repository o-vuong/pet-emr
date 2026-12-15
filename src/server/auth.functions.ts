import { createServerFn } from '@tanstack/react-start'
import { loginSchema, signupSchema } from '~/lib/schemas'
import { createSession, currentUser, destroySession, hashPassword, verifyPassword } from './auth'
import { prisma } from './db'

export const getSessionUser = createServerFn({ method: 'GET' }).handler(async () => currentUser())

export const signup = createServerFn({ method: 'POST' })
  .validator(signupSchema)
  .handler(async ({ data }) => {
    const exists = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } })
    if (exists) throw new Error('An account with that email already exists. Sign in instead.')
    const user = await prisma.user.create({
      data: { email: data.email, name: data.name, passwordHash: await hashPassword(data.password) },
    })
    await createSession(user.id)
    return { ok: true as const }
  })

export const login = createServerFn({ method: 'POST' })
  .validator(loginSchema)
  .handler(async ({ data }) => {
    const user = await prisma.user.findUnique({ where: { email: data.email } })
    // Same message either way so the form does not reveal which emails have accounts.
    if (!user || !(await verifyPassword(data.password, user.passwordHash))) throw new Error('That email and password do not match.')
    await createSession(user.id)
    return { ok: true as const }
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  await destroySession()
  return { ok: true as const }
})
