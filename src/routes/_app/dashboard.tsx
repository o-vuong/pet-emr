import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { Check, PawPrint, Plus, Undo2 } from 'lucide-react'
import { AlertList } from '~/components/alerts'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardHeader, Empty } from '~/components/ui/card'
import { DASHBOARD_SECTIONS } from '~/lib/appearance'
import { ageLabel, formatDate } from '~/lib/dates'
import { formatWeight } from '~/lib/units'
import { getDashboard } from '~/server/pets.functions'
import { logDose, undoLastDose } from '~/server/records.functions'

export const Route = createFileRoute('/_app/dashboard')({
  loader: () => getDashboard(),
  head: () => ({ meta: [{ title: 'Dashboard | Pet Health Record' }] }),
  component: Dashboard,
})

function Dashboard() {
  const { user, today, pets, alerts, dailyMeds, upcoming } = Route.useLoaderData()
  const router = useRouter()
  const hidden = user.appearance.hiddenSections
  const overdue = alerts.filter((a) => a.level === 'overdue').length

  async function dose(id: string, undo = false) {
    if (undo) await undoLastDose({ data: { medicationId: id } })
    else await logDose({ data: { medicationId: id } })
    await router.invalidate()
  }

  if (!pets.length) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <PawPrint className="mx-auto size-10 text-primary" />
        <h1 className="mt-4 text-2xl font-semibold">Welcome, {user.name}</h1>
        <p className="mt-2 text-muted-foreground">Add your first pet to start their health record, or import a backup from the Settings page.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button asChild><Link to="/pets/new"><Plus /> Add a pet</Link></Button>
          <Button asChild variant="outline"><Link to="/settings">Import a backup</Link></Button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-5">
      <div>
        <p className="text-sm text-muted-foreground">{formatDate(today)}</p>
        <h1 className="text-2xl font-semibold">
          {overdue ? `${overdue} item${overdue === 1 ? '' : 's'} overdue` : 'All caught up'}
        </h1>
      </div>

      {hidden.includes('dash.pets') ? null : (<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {pets.map((p) => (
          <Link key={p.id} to="/pets/$petId" params={{ petId: p.id }} className="rounded-lg border border-border bg-card p-4 hover:border-primary">
            <div className="flex items-center gap-3">
              {p.photoDocumentId ? (
                <img src={`/api/documents/${p.photoDocumentId}`} alt="" className="size-12 rounded-full object-cover" />
              ) : (
                <div className="grid size-12 place-items-center rounded-full bg-muted"><PawPrint className="size-5 text-muted-foreground" /></div>
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="truncate text-sm text-muted-foreground">{[p.species, p.breed, ageLabel(p.dateOfBirth, today)].filter(Boolean).join(', ')}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.overdue ? <Badge tone="bad">{p.overdue} overdue</Badge> : null}
              {p.soon ? <Badge tone="warn">{p.soon} due soon</Badge> : null}
              {!p.overdue && !p.soon ? <Badge tone="ok">Up to date</Badge> : null}
              {p.allergies.map((a) => <Badge key={a} tone="bad">Allergy: {a}</Badge>)}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-xs text-muted-foreground">Weight</dt><dd>{p.latestWeightKg != null ? formatWeight(p.latestWeightKg, user.weightUnit) : 'Not recorded'}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Last visit</dt><dd>{p.lastVisit ? formatDate(p.lastVisit) : 'None yet'}</dd></div>
            </dl>
          </Link>
        ))}
      </div>)}

      <div className="grid gap-5 empty:hidden lg:grid-cols-2">
        {hidden.includes('dash.attention') ? null : (<Card>
          <CardHeader title="Needs attention" description={`Overdue, or due in the next ${user.dueSoonDays} days`} />
          <AlertList alerts={alerts} today={today} showPet />
        </Card>)}

        {hidden.includes('dash.meds') ? null : (<Card>
          <CardHeader title="Today's medications" description="Daily doses. Tap to log a dose." />
          {dailyMeds.length ? (
            <ul className="grid gap-2">
              {dailyMeds.map((m) => {
                const done = m.given >= m.perDay
                return (
                  <li key={m.id} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
                    <div className="min-w-0 text-sm">
                      <p className="truncate font-medium">{m.petName}: {m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.dose ? `${m.dose}, ` : ''}{m.given} of {m.perDay} given today</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {m.given > 0 ? <Button size="icon" variant="ghost" aria-label={`Undo last ${m.name} dose`} title="Undo last dose" onClick={() => dose(m.id, true)}><Undo2 /></Button> : null}
                      <Button size="sm" variant={done ? 'outline' : 'default'} onClick={() => dose(m.id)}><Check /> {done ? 'Extra dose' : 'Log dose'}</Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <Empty>No daily medications right now.</Empty>
          )}
        </Card>)}
      </div>

      {hidden.includes('dash.upcoming') ? null : (<Card>
        <CardHeader title="Coming up" description="The next 60 days" />
        {upcoming.length ? (
          <ul className="divide-y divide-border">
            {upcoming.map((e) => (
              <li key={e.uid} className="flex justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">{e.title}</span>
                <span className="shrink-0 text-muted-foreground">{formatDate(e.date)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nothing scheduled.</Empty>
        )}
      </Card>)}

      {DASHBOARD_SECTIONS.every(([id]) => hidden.includes(id)) ? (
        <Empty>Every dashboard section is hidden. <Link to="/settings" className="text-primary underline">Choose what to show</Link></Empty>
      ) : null}
    </div>
  )
}
