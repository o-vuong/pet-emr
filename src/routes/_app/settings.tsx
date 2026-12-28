import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { CalendarPlus, Copy, Download, RefreshCw, Upload } from 'lucide-react'
import { AppearanceCard } from '~/components/appearance-card'
import { GithubCard } from '~/components/github-card'
import { errorMessage } from '~/components/auth-form'
import { Button } from '~/components/ui/button'
import { Card, CardHeader } from '~/components/ui/card'
import { Field, FormError, Input, NativeSelect } from '~/components/ui/form'
import { z } from 'zod'
import { passwordSchema, settingsSchema } from '~/lib/schemas'
import { changePassword, getSettings, importBackup, rotateCalendarToken, updateSettings } from '~/server/settings.functions'

export const Route = createFileRoute('/_app/settings')({
  validateSearch: z.object({ github: z.enum(['connected', 'failed', 'taken']).optional().catch(undefined) }),
  loader: () => getSettings(),
  head: () => ({ meta: [{ title: 'Settings | Pet Health Record' }] }),
  component: SettingsPage,
})

function useAction() {
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  async function run(fn: () => Promise<string | void>) {
    setPending(true); setError(null); setNote(null)
    try { const msg = await fn(); if (msg) setNote(msg) } catch (err) { setError(errorMessage(err)) } finally { setPending(false) }
  }
  return { error, note, pending, run }
}

function SettingsPage() {
  const s = Route.useLoaderData()
  const { user } = Route.useRouteContext()
  const { github } = Route.useSearch()
  const router = useRouter()
  const profile = useAction()
  const pw = useAction()
  const imp = useAction()
  const cal = useAction()
  const [copied, setCopied] = useState(false)
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])
  const feedUrl = `${origin}/api/calendar/${s.calendarToken}.ics`

  function onProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = Object.fromEntries(new FormData(e.currentTarget))
    void profile.run(async () => {
      const parsed = settingsSchema.safeParse(fd)
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Check the form.')
      await updateSettings({ data: parsed.data })
      await router.invalidate()
      return 'Saved.'
    })
  }

  function onPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = Object.fromEntries(new FormData(form))
    void pw.run(async () => {
      if (fd.next !== fd.confirm) throw new Error('The new passwords do not match.')
      const parsed = passwordSchema.safeParse(fd)
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Check the form.')
      await changePassword({ data: parsed.data })
      form.reset()
      return 'Password changed. Other devices are signed out.'
    })
  }

  function onImport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const file = (form.elements.namedItem('backup') as HTMLInputElement).files?.[0]
    void imp.run(async () => {
      if (!file) throw new Error('Choose a backup file first.')
      const res = await importBackup({ data: { json: await file.text() } })
      form.reset()
      await router.invalidate()
      const skipped = res.skippedSamples ? ` Skipped ${res.skippedSamples} sample pet${res.skippedSamples === 1 ? '' : 's'}.` : ''
      return `Imported ${res.pets} pet${res.pets === 1 ? '' : 's'} and ${res.contacts} contact${res.contacts === 1 ? '' : 's'}.${skipped}`
    })
  }

  return (
    <div className="grid max-w-3xl gap-5">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Card>
        <CardHeader title="Profile and preferences" />
        <form onSubmit={onProfile} className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name" htmlFor="s-name"><Input id="s-name" name="name" defaultValue={s.name} required /></Field>
          <Field label="Email" htmlFor="s-email" hint="Used to sign in."><Input id="s-email" value={s.email} readOnly disabled /></Field>
          <Field label="Weight unit" htmlFor="s-unit">
            <NativeSelect id="s-unit" name="weightUnit" defaultValue={s.weightUnit}><option value="LB">Pounds (lb)</option><option value="KG">Kilograms (kg)</option></NativeSelect>
          </Field>
          <Field label="Warn me this many days ahead" htmlFor="s-soon" hint="For vaccines and reminders. Monthly preventives warn up to 7 days ahead."><Input id="s-soon" name="dueSoonDays" type="number" min={1} max={180} defaultValue={s.dueSoonDays} /></Field>
          <div className="flex items-center justify-end gap-3 sm:col-span-2">
            {profile.note ? <span className="text-sm text-ok">{profile.note}</span> : null}
            <FormError message={profile.error} />
            <Button type="submit" disabled={profile.pending}>Save</Button>
          </div>
        </form>
      </Card>

      <AppearanceCard initial={user.appearance} />

      <Card>
        <CardHeader title="Calendar feed" description="Subscribe in Apple Calendar, Google Calendar or Outlook to see vaccine due dates, follow-ups, preventive doses and reminders. Anyone with the link can read these dates, so keep it private." />
        <div className="grid gap-3">
          <div className="flex gap-2">
            <Input readOnly value={feedUrl} aria-label="Calendar feed address" onFocus={(e) => e.currentTarget.select()} />
            <Button variant="outline" onClick={async () => { await navigator.clipboard.writeText(feedUrl); setCopied(true) }}><Copy /> {copied ? 'Copied' : 'Copy'}</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm"><a href={feedUrl.replace(/^https?:/, 'webcal:')}><CalendarPlus /> Subscribe</a></Button>
            <Button variant="outline" size="sm" disabled={cal.pending} onClick={() => cal.run(async () => { await rotateCalendarToken(); await router.invalidate(); return 'New link made. Calendars using the old link will stop updating.' })}><RefreshCw /> Make a new link</Button>
          </div>
          {cal.note ? <p className="text-sm text-muted-foreground">{cal.note}</p> : null}
          <FormError message={cal.error} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Backup and import" description={`Download everything for your ${s.petCount} pet${s.petCount === 1 ? '' : 's'} as one JSON file. Import adds pets from a backup of this app or from the earlier single-page Pet Health Record export. It never overwrites existing pets. Document files are not included in the JSON.`} />
        <div className="grid gap-4">
          <div><Button asChild variant="outline"><a href="/api/export"><Download /> Download backup</a></Button></div>
          <form onSubmit={onImport} className="flex flex-wrap items-end gap-2">
            <Field label="Backup file" htmlFor="s-backup" className="min-w-60 flex-1"><Input id="s-backup" name="backup" type="file" accept="application/json,.json" /></Field>
            <Button type="submit" disabled={imp.pending}><Upload /> {imp.pending ? 'Importing...' : 'Import'}</Button>
          </form>
          {imp.note ? <p className="text-sm text-ok">{imp.note}</p> : null}
          <FormError message={imp.error} />
        </div>
      </Card>

      {s.github.enabled ? <GithubCard login={s.github.login} result={github} /> : null}

      <Card>
        <CardHeader title="Change password" />
        <form onSubmit={onPassword} className="grid gap-4 sm:grid-cols-3">
          <Field label="Current password" htmlFor="p-cur"><Input id="p-cur" name="current" type="password" autoComplete="current-password" required /></Field>
          <Field label="New password" htmlFor="p-new" hint="At least 8 characters."><Input id="p-new" name="next" type="password" autoComplete="new-password" required minLength={8} /></Field>
          <Field label="Confirm new password" htmlFor="p-conf"><Input id="p-conf" name="confirm" type="password" autoComplete="new-password" required /></Field>
          <div className="flex items-center justify-end gap-3 sm:col-span-3">
            {pw.note ? <span className="text-sm text-ok">{pw.note}</span> : null}
            <FormError message={pw.error} />
            <Button type="submit" disabled={pw.pending}>Change password</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
