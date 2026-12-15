import { Badge } from '~/components/ui/badge'
import { Card, CardHeader, Empty } from '~/components/ui/card'
import { Table, Td, Th } from '~/components/ui/table'
import { formatDate } from '~/lib/dates'
import { labFlag } from '~/lib/health'
import type { LabDto } from '~/lib/types'
import { AddRecord, RowActions, type SectionProps } from './common'

function range(l: LabDto) {
  if (l.refLow != null && l.refHigh != null) return `${l.refLow} to ${l.refHigh}`
  if (l.refLow != null) return `at least ${l.refLow}`
  if (l.refHigh != null) return `up to ${l.refHigh}`
  return ''
}

export function LabsSection({ pet, user, today }: SectionProps) {
  const groups = new Map<string, LabDto[]>()
  for (const l of pet.labs) {
    const k = `${l.date}|${l.panel ?? ''}`
    groups.set(k, [...(groups.get(k) ?? []), l])
  }
  const prevOf = (l: LabDto) => pet.labs.find((o) => o.test.toLowerCase() === l.test.toLowerCase() && o.date < l.date)
  return (
    <Card>
      <CardHeader
        title="Lab results"
        description="Values outside the reference range are flagged. Ask your vet what a flag means for your pet."
        action={<AddRecord kind="lab" pet={pet} user={user} initial={{ date: today }} label="Add result" />}
      />
      {groups.size ? (
        <div className="grid gap-5">
          {[...groups.entries()].map(([k, rows]) => (
            <section key={k}>
              <h3 className="mb-1 text-sm font-semibold">{formatDate(rows[0]!.date)}{rows[0]!.panel ? `, ${rows[0]!.panel}` : ''}</h3>
              <Table>
                <thead><tr><Th>Test</Th><Th>Result</Th><Th>Reference range</Th><Th>Previous</Th><Th className="no-print" /></tr></thead>
                <tbody>
                  {rows.map((l) => {
                    const f = labFlag(l.value, l.refLow, l.refHigh)
                    const prev = prevOf(l)
                    return (
                      <tr key={l.id}>
                        <Td className="font-medium">{l.test}{l.notes ? <div className="text-xs font-normal text-muted-foreground">{l.notes}</div> : null}</Td>
                        <Td>
                          {l.value} {l.unit}{' '}
                          {f === 'high' ? <Badge tone="bad">High</Badge> : f === 'low' ? <Badge tone="warn">Low</Badge> : f === 'normal' ? <Badge tone="ok">Normal</Badge> : null}
                        </Td>
                        <Td className="text-muted-foreground">{range(l)} {range(l) ? l.unit : ''}</Td>
                        <Td className="text-muted-foreground">{prev ? `${prev.value} on ${formatDate(prev.date)}` : ''}</Td>
                        <Td><RowActions kind="lab" pet={pet} user={user} id={l.id} initial={l} /></Td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </section>
          ))}
        </div>
      ) : (
        <Empty>No lab results recorded. You can also upload the lab report PDF under Documents.</Empty>
      )}
    </Card>
  )
}
