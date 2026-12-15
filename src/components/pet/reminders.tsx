import { useRouter } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardHeader, Empty } from '~/components/ui/card'
import { formatDate } from '~/lib/dates'
import { dueState } from '~/lib/health'
import { REPEAT_LABEL } from '~/lib/labels'
import { completeReminder } from '~/server/records.functions'
import { AddRecord, DueBadge, RowActions, type SectionProps } from './common'

export function RemindersSection({ pet, user, today }: SectionProps) {
  const router = useRouter()
  const open = pet.reminders.filter((r) => !r.doneAt)
  const done = pet.reminders.filter((r) => r.doneAt).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '')).slice(0, 10)
  return (
    <Card>
      <CardHeader title="Reminders" description="Grooming, nail trims, food restocks, anything on a schedule. Repeating reminders roll forward when you mark them done." action={<AddRecord kind="reminder" pet={pet} user={user} initial={{ dueDate: today, repeat: 'NONE' }} />} />
      {open.length ? (
        <ul className="divide-y divide-border">
          {open.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="font-medium">{r.title} <DueBadge state={dueState(r.dueDate, today, user.dueSoonDays)} /></p>
                <p className="text-sm text-muted-foreground">Due {formatDate(r.dueDate)}{r.repeat !== 'NONE' ? `, ${REPEAT_LABEL[r.repeat as keyof typeof REPEAT_LABEL].toLowerCase()}` : ''}{r.notes ? `. ${r.notes}` : ''}</p>
              </div>
              <RowActions
                kind="reminder" pet={pet} user={user} id={r.id} initial={r}
                extra={<Button size="sm" variant="outline" onClick={async () => { await completeReminder({ data: { id: r.id } }); await router.invalidate() }}><Check /> Done</Button>}
              />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No open reminders.</Empty>
      )}
      {done.length ? (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-muted-foreground">Recently completed</summary>
          <ul className="mt-2 grid gap-1">
            {done.map((r) => <li key={r.id} className="text-muted-foreground">{r.title}, due {formatDate(r.dueDate)} <Badge>Done</Badge></li>)}
          </ul>
        </details>
      ) : null}
    </Card>
  )
}
