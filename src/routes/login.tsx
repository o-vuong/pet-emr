import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { AuthShell, useSubmit } from '~/components/auth-form'
import { Field, Input } from '~/components/ui/form'
import { getSessionUser, getSignupOpen, login } from '~/server/auth.functions'

export const Route = createFileRoute('/login')({
  beforeLoad: async () => {
    if (await getSessionUser()) throw redirect({ to: '/dashboard' })
  },
  loader: async () => ({ canSignUp: await getSignupOpen() }),
  head: () => ({ meta: [{ title: 'Sign in | Pet Health Record' }] }),
  component: LoginPage,
})

function LoginPage() {
  const { canSignUp } = Route.useLoaderData()
  const { onSubmit, Submit } = useSubmit((f) => login({ data: { email: String(f.get('email')), password: String(f.get('password')) } }))
  return (
    <AuthShell title="Sign in" footer={canSignUp ? <>No account yet? <Link to="/signup" className="text-primary underline">Create one</Link></> : null}>
      <form onSubmit={onSubmit} className="grid gap-4">
        <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Password" htmlFor="password"><Input id="password" name="password" type="password" autoComplete="current-password" required /></Field>
        <Submit>Sign in</Submit>
      </form>
    </AuthShell>
  )
}
