import { createFileRoute, redirect } from '@tanstack/react-router'
import { getSessionUser } from '~/server/auth.functions'

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const user = await getSessionUser()
    throw redirect({ to: user ? '/dashboard' : '/login' })
  },
})
