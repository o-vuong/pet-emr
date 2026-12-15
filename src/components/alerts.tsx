import { Link } from '@tanstack/react-router'
import { AlertTriangle, CalendarClock, Info } from 'lucide-react'
import { daysBetween, formatDate, relativeDays } from '~/lib/dates'
import type { Alert } from '~/lib/types'
import { cn } from '~/lib/utils'

const tabFor: Record<Alert['kind'], string> = {
  vaccination: 'vaccines', medication: 'medications', refill: 'medications', 'follow-up': 'visits', reminder: 'reminders',
}

export function AlertList({ alerts, today, showPet }: { alerts: Alert[]; today: string; showPet?: boolean }) {
  if (!alerts.length) {
    return <p className="rounded-md bg-ok-bg px-3 py-2 text-sm text-ok">Nothing is overdue or due soon.</p>
  }
  return (
    <ul className="grid gap-2">
      {alerts.map((a) => {
        const Icon = a.level === 'overdue' ? AlertTriangle : a.level === 'soon' ? CalendarClock : Info
        return (
          <li key={a.key}>
            <Link
              to="/pets/$petId"
              params={{ petId: a.petId }}
              search={{ tab: tabFor[a.kind] as never }}
              className={cn(
                'flex flex-col gap-0.5 rounded-md px-3 py-2 text-sm hover:opacity-90 sm:flex-row sm:items-center sm:justify-between sm:gap-3',
                a.level === 'overdue' ? 'bg-bad-bg text-bad' : a.level === 'soon' ? 'bg-warn-bg text-warn' : 'bg-muted text-muted-foreground',
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon className="size-4 shrink-0" />
                <span className="truncate">
                  {showPet ? <strong>{a.petName}: </strong> : null}
                  {a.title}
                </span>
              </span>
              {a.due ? (
                <span className="pl-6 text-xs sm:shrink-0 sm:pl-0">
                  {a.level === 'overdue' ? 'was due ' : 'due '}
                  {formatDate(a.due)} ({relativeDays(daysBetween(today, a.due))})
                </span>
              ) : null}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
