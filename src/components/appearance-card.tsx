import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { errorMessage } from '~/components/auth-form'
import { Card, CardHeader } from '~/components/ui/card'
import { FormError } from '~/components/ui/form'
import { COLOR_MODES, DASHBOARD_SECTIONS, PET_SECTIONS, THEMES, type Appearance, type SectionId } from '~/lib/appearance'
import { cn } from '~/lib/utils'
import { updateAppearance } from '~/server/settings.functions'

const choice = 'flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:outline-2 has-focus-visible:outline-ring'

/** Every change saves at once, so the page itself is the preview. */
export function AppearanceCard({ initial }: { initial: Appearance }) {
  const router = useRouter()
  const [value, setValue] = useState(initial)
  const [pending, setPending] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function save(patch: Partial<Appearance>) {
    const before = value
    const next = { ...value, ...patch }
    setValue(next); setPending(true); setNote(null); setError(null)
    try {
      await updateAppearance({ data: next })
      await router.invalidate()
      setNote('Saved.')
    } catch (err) {
      setValue(before)
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  const sections = (title: string, list: readonly (readonly [string, string])[]) => (
    <fieldset disabled={pending}>
      <legend className="mb-2 text-sm font-medium">{title}</legend>
      <div className="grid gap-2">
        {list.map(([id, label]) => (
          <label key={id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={!value.hiddenSections.includes(id as SectionId)}
              onChange={(e) => save({ hiddenSections: e.target.checked ? value.hiddenSections.filter((s) => s !== id) : [...value.hiddenSections, id as SectionId] })}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )

  return (
    <Card>
      <CardHeader title="Appearance" description="Changes save right away and follow your account to every device." />
      <div className="grid gap-5">
        <fieldset disabled={pending}>
          <legend className="mb-2 text-sm font-medium">Color theme</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {THEMES.map(([id, label]) => (
              <label key={id} className={choice}>
                <input type="radio" name="theme" value={id} className="sr-only" checked={value.theme === id} onChange={() => save({ theme: id })} />
                <span data-theme={id} aria-hidden className="flex shrink-0 overflow-hidden rounded-full border border-border">
                  <span className="h-5 w-3 bg-primary" /><span className="h-5 w-3 bg-background" />
                </span>
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset disabled={pending}>
          <legend className="mb-2 text-sm font-medium">Light or dark</legend>
          <div className="flex flex-wrap gap-2">
            {COLOR_MODES.map(([id, label]) => (
              <label key={id} className={choice}>
                <input type="radio" name="colorMode" value={id} className="sr-only" checked={value.colorMode === id} onChange={() => save({ colorMode: id })} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          {sections('Show on the dashboard', DASHBOARD_SECTIONS)}
          {sections('Show on pet pages', PET_SECTIONS)}
        </div>
        <p className="text-xs text-muted-foreground">Hiding a section never deletes its records. Overdue counts, reminders and the calendar feed keep working.</p>
        <p role="status" className={cn('text-sm text-ok', !note && 'sr-only')}>{note}</p>
        <FormError message={error} />
      </div>
    </Card>
  )
}
