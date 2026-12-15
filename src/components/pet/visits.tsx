import { Badge } from '~/components/ui/badge'
import { Card, CardHeader, Empty } from '~/components/ui/card'
import { formatDate } from '~/lib/dates'
import { VISIT_TYPE_LABEL } from '~/lib/labels'
import { formatMoney } from '~/lib/units'
import { AddRecord, RowActions, type SectionProps } from './common'

export function VisitsSection({ pet, user, today }: SectionProps) {
  const year = today.slice(0, 4)
  const spentThisYear = pet.visits.filter((v) => v.date.startsWith(year)).reduce((s, v) => s + (v.costCents ?? 0), 0)
  return (
    <Card>
      <CardHeader
        title="Visit history"
        description={spentThisYear ? `${formatMoney(spentThisYear)} in recorded vet costs in ${year}` : undefined}
        action={<AddRecord kind="visit" pet={pet} user={user} initial={{ date: today, type: 'WELLNESS' }} />}
      />
      {pet.visits.length ? (
        <ol className="grid gap-0">
          {pet.visits.map((v) => (
            <li key={v.id} className="relative ml-2 border-l-2 border-border pb-5 pl-5 last:pb-0">
              <span className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-primary" />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{v.reason} <Badge className="ml-1">{VISIT_TYPE_LABEL[v.type as keyof typeof VISIT_TYPE_LABEL]}</Badge></p>
                  <p className="text-sm text-muted-foreground">{formatDate(v.date)}{v.clinic ? `, ${v.clinic}` : ''}{v.veterinarian ? `, ${v.veterinarian}` : ''}</p>
                </div>
                <RowActions kind="visit" pet={pet} user={user} id={v.id} initial={{ ...v, cost: v.costCents != null ? (v.costCents / 100).toFixed(2) : '' }} />
              </div>
              <dl className="mt-2 grid gap-1 text-sm">
                {v.diagnosis ? <div><dt className="inline font-medium">Diagnosis: </dt><dd className="inline">{v.diagnosis}</dd></div> : null}
                {v.treatment ? <div><dt className="inline font-medium">Treatment: </dt><dd className="inline whitespace-pre-line">{v.treatment}</dd></div> : null}
                {v.notes ? <div className="whitespace-pre-line text-muted-foreground">{v.notes}</div> : null}
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {v.costCents != null ? <span>Cost {formatMoney(v.costCents)}</span> : null}
                  {v.followUpDate ? <span>Follow-up by {formatDate(v.followUpDate)}</span> : null}
                </div>
              </dl>
            </li>
          ))}
        </ol>
      ) : (
        <Empty>No visits recorded yet.</Empty>
      )}
    </Card>
  )
}
