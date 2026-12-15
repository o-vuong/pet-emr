import { Badge, type Tone } from '~/components/ui/badge'
import { Card, CardHeader, Empty } from '~/components/ui/card'
import { formatDate } from '~/lib/dates'
import { CONDITION_KIND_LABEL, CONDITION_STATUS_LABEL, SEVERITY_LABEL } from '~/lib/labels'
import { AddRecord, RowActions, type SectionProps } from './common'

const statusTone: Record<string, Tone> = { ACTIVE: 'warn', MANAGED: 'ok', RESOLVED: 'muted' }

export function ConditionsSection({ pet, user }: SectionProps) {
  const sorted = [...pet.conditions].sort((a, b) => (a.status === 'RESOLVED' ? 1 : 0) - (b.status === 'RESOLVED' ? 1 : 0) || (a.kind === 'ALLERGY' ? -1 : 0) - (b.kind === 'ALLERGY' ? -1 : 0))
  return (
    <Card>
      <CardHeader title="Conditions and allergies" action={<AddRecord kind="condition" pet={pet} user={user} initial={{ kind: 'ALLERGY', status: 'ACTIVE' }} />} />
      {sorted.length ? (
        <ul className="divide-y divide-border">
          {sorted.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 font-medium">
                  {c.name}
                  <Badge tone={c.kind === 'ALLERGY' ? 'bad' : 'muted'}>{CONDITION_KIND_LABEL[c.kind as keyof typeof CONDITION_KIND_LABEL]}</Badge>
                  <Badge tone={statusTone[c.status]}>{CONDITION_STATUS_LABEL[c.status as keyof typeof CONDITION_STATUS_LABEL]}</Badge>
                  {c.severity ? <Badge>{SEVERITY_LABEL[c.severity as keyof typeof SEVERITY_LABEL]}</Badge> : null}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[c.reaction, c.onsetDate && `Since ${formatDate(c.onsetDate)}`, c.resolvedDate && `Resolved ${formatDate(c.resolvedDate)}`].filter(Boolean).join('. ')}
                </p>
                {c.notes ? <p className="text-sm">{c.notes}</p> : null}
              </div>
              <RowActions kind="condition" pet={pet} user={user} id={c.id} initial={c} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No conditions or allergies recorded.</Empty>
      )}
    </Card>
  )
}
