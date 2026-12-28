import { useState, type FormEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import { errorMessage } from '~/components/auth-form'
import { Button } from '~/components/ui/button'
import { Card, CardHeader } from '~/components/ui/card'
import { Field, FormError, Input } from '~/components/ui/form'
import { connectGithub, disconnectGithub } from '~/server/settings.functions'

export type GithubResult = 'connected' | 'failed' | 'taken'
const PROBLEM: Partial<Record<GithubResult, string>> = {
  failed: 'GitHub did not confirm the sign-in. Try again.',
  taken: 'That GitHub account is already connected to another account here.',
}

export function GithubCard({ login, result }: { login: string | null; result?: GithubResult }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  async function run(fn: () => Promise<void>) {
    setPending(true); setError(null)
    try { await fn() } catch (err) { setError(errorMessage(err)); setPending(false) }
  }
  function connect(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password'))
    void run(async () => { window.location.assign((await connectGithub({ data: { password } })).url) })
  }
  return (
    <Card>
      <CardHeader title="Sign in with GitHub" description={login ? `Connected to ${login}. Only that GitHub account can sign in here.` : 'Connect your GitHub account to sign in with one tap. Your password keeps working.'} />
      <div className="grid gap-3">
        {result === 'connected' && login ? <p role="status" className="text-sm text-ok">GitHub connected.</p> : null}
        {login ? (
          <div><Button variant="outline" disabled={pending} onClick={() => run(async () => { await disconnectGithub(); await router.navigate({ to: '/settings', search: {} }); await router.invalidate(); setPending(false) })}>Disconnect GitHub</Button></div>
        ) : (
          <form onSubmit={connect} className="flex flex-wrap items-end gap-2">
            <Field label="Current password" htmlFor="g-pass" className="min-w-60 flex-1"><Input id="g-pass" name="password" type="password" autoComplete="current-password" required /></Field>
            <Button type="submit" disabled={pending}>{pending ? 'Opening GitHub...' : 'Connect GitHub'}</Button>
          </form>
        )}
        <FormError message={error ?? (result ? PROBLEM[result] : null)} />
      </div>
    </Card>
  )
}
