import { randomBytes } from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { loginSchema, signupSchema } from '~/lib/schemas'
import { burnPasswordCheck, createSession, currentUser, destroySession, hashPassword, needsRehash, verifyPassword } from './auth'
import { prisma } from './db'
import { githubEnabled } from './github'
import { limitSignIn, logSecurity } from './guard'

export const getSessionUser = createServerFn({ method: 'GET' }).handler(async () => currentUser())

/** SIGNUP: open (default) lets anyone sign up, first stops once an account exists, closed stops everyone. Unknown values close it. */
async function signupOpen() {
  const mode = process.env.SIGNUP || 'open'
  if (mode === 'open') return true
  if (mode !== 'first') return false
  return !(await prisma.user.findFirst({ select: { id: true } }))
}

export const getSignupOpen = createServerFn({ method: 'GET' }).handler(signupOpen)

export const getGithubEnabled = createServerFn({ method: 'GET' }).handler(async () => githubEnabled())

const isDuplicate = (err: unknown) => err instanceof Error && 'code' in err && err.code === 'P2002'

export const signup = createServerFn({ method: 'POST' })
  .validator(signupSchema)
  .handler(async ({ data }) => {
    await limitSignIn(data.email)
    if (!(await signupOpen())) throw new Error('Sign-up is closed.')
    const passwordHash = await hashPassword(data.password)
    const user = await prisma.user
      .create({ data: { email: data.email, name: data.name, passwordHash, calendarToken: randomBytes(18).toString('base64url') } })
      .catch((err: unknown) => {
        if (isDuplicate(err)) throw new Error('An account with that email already exists. Sign in instead.')
        throw err
      })
    await createSession(user.id)
    return { ok: true as const }
  })

export const login = createServerFn({ method: 'POST' })
  .validator(loginSchema)
  .handler(async ({ data }) => {
    await limitSignIn(data.email)
    const user = await prisma.user.findUnique({ where: { email: data.email } })
    if (!user) await burnPasswordCheck(data.password)
    // Same message and same work either way, so the form does not reveal which emails have accounts.
    if (!user || !(await verifyPassword(data.password, user.passwordHash))) {
      logSecurity('sign_in_failed', user ? { userId: user.id } : {})
      throw new Error('That email and password do not match.')
    }
    if (needsRehash(user.passwordHash)) await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(data.password) } })
    await createSession(user.id)
    return { ok: true as const }
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  await destroySession()
  return { ok: true as const }
})
