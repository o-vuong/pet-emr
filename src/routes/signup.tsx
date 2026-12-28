import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { AuthShell, useSubmit } from '~/components/auth-form'
import { Field, Input } from '~/components/ui/form'
import { getSessionUser, getSignupOpen, signup } from '~/server/auth.functions'

export const Route = createFileRoute('/signup')({
  beforeLoad: async () => {
    if (await getSessionUser()) throw redirect({ to: '/dashboard' })
    if (!(await getSignupOpen())) throw redirect({ to: '/login' })
  },
  head: () => ({ meta: [{ title: 'Create account | Pet Health Record' }] }),
  component: SignupPage,
})

function SignupPage() {
  const { onSubmit, Submit } = useSubmit(async (f) => {
    if (f.get('password') !== f.get('confirm')) throw new Error('The passwords do not match.')
    return signup({ data: { name: String(f.get('name')), email: String(f.get('email')), password: String(f.get('password')) } })
  })
  return (
    <AuthShell title="Create your account" footer={<>Already have one? <Link to="/login" className="text-primary underline">Sign in</Link></>}>
      <form onSubmit={onSubmit} className="grid gap-4">
        <Field label="Your name" htmlFor="name"><Input id="name" name="name" autoComplete="name" required /></Field>
        <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters."><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <Field label="Confirm password" htmlFor="confirm"><Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <Submit>Create account</Submit>
      </form>
    </AuthShell>
  )
}
