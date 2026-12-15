import { createMiddleware } from '@tanstack/react-start'
import { requireUser } from './auth'

export const authMiddleware = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const user = await requireUser()
  return next({ context: { user } })
})
