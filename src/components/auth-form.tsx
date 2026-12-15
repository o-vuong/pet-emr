import { useState, type FormEvent, type ReactNode } from 'react'
import { useRouter } from '@tanstack/react-router'
import { PawPrint } from 'lucide-react'
import { Button } from './ui/button'
import { Card } from './ui/card'
import { FormError } from './ui/form'

export function AuthShell({ title, children, footer }: { title: string; children: ReactNode; footer: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-2 text-primary">
        <PawPrint className="size-6" />
        <span className="text-lg font-semibold text-foreground">Pet Health Record</span>
      </div>
      <Card>
        <h1 className="mb-4 text-xl font-semibold">{title}</h1>
        {children}
      </Card>
      <div className="mt-4 text-center text-sm text-muted-foreground">{footer}</div>
    </main>
  )
}

export function useSubmit(action: (form: FormData) => Promise<unknown>, to = '/dashboard') {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      await action(new FormData(e.currentTarget))
      await router.invalidate()
      await router.navigate({ to })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }
  return { error, pending, onSubmit, Submit: ({ children }: { children: ReactNode }) => (
    <>
      <FormError message={error} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? 'Working...' : children}</Button>
    </>
  ) }
}

/** Server functions surface Zod failures as JSON text; show the first message only. */
export function errorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  try {
    const parsed = JSON.parse(msg)
    if (Array.isArray(parsed) && parsed[0]?.message) {
      const p = parsed[0]
      return p.path?.length ? `${p.path.join('.')}: ${p.message}` : p.message
    }
  } catch {
    /* plain message */
  }
  return msg || 'Something went wrong.'
}
