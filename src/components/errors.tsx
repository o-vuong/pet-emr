import { Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { Button } from './ui/button'

export function DefaultError({ error }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <div className="mx-auto max-w-lg p-8 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : 'Unknown error'}</p>
      <div className="mt-4 flex justify-center gap-2">
        <Button variant="outline" onClick={() => router.invalidate()}>Try again</Button>
        <Button asChild><Link to="/">Go home</Link></Button>
      </div>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="mx-auto max-w-lg p-8 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">That page does not exist or you do not have access to it.</p>
      <Button asChild className="mt-4"><Link to="/">Go home</Link></Button>
    </div>
  )
}
