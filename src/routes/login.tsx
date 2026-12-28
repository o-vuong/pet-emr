import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { AuthShell, useSubmit } from '~/components/auth-form'
import { Button } from '~/components/ui/button'
import { Field, FormError, Input } from '~/components/ui/form'
import { getGithubEnabled, getSessionUser, getSignupOpen, login } from '~/server/auth.functions'

const GITHUB_PROBLEM = {
  unknown: 'That GitHub account is not connected here. Sign in with your password, then connect it in Settings.',
  failed: 'GitHub did not confirm the sign-in. Try again.',
  busy: 'Too many attempts. Wait a minute and try again.',
}

export const Route = createFileRoute('/login')({
  validateSearch: z.object({ github: z.enum(['unknown', 'failed', 'busy']).optional().catch(undefined) }),
  beforeLoad: async () => {
    if (await getSessionUser()) throw redirect({ to: '/dashboard' })
  },
  loader: async () => {
    const [canSignUp, github] = await Promise.all([getSignupOpen(), getGithubEnabled()])
    return { canSignUp, github }
  },
  head: () => ({ meta: [{ title: 'Sign in | Pet Health Record' }] }),
  component: LoginPage,
})

function LoginPage() {
  const { canSignUp, github } = Route.useLoaderData()
  const problem = Route.useSearch().github
  const { onSubmit, Submit } = useSubmit((f) => login({ data: { email: String(f.get('email')), password: String(f.get('password')) } }))
  return (
    <AuthShell title="Sign in" footer={canSignUp ? <>No account yet? <Link to="/signup" className="text-primary underline">Create one</Link></> : null}>
      <form onSubmit={onSubmit} className="grid gap-4">
        <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Password" htmlFor="password"><Input id="password" name="password" type="password" autoComplete="current-password" required /></Field>
        <Submit>Sign in</Submit>
      </form>
      {github ? <Button asChild variant="outline" className="mt-3 w-full"><a href="/api/auth/github">Sign in with GitHub</a></Button> : null}
      {problem ? <div className="mt-3"><FormError message={GITHUB_PROBLEM[problem]} /></div> : null}
    </AuthShell>
  )
}
