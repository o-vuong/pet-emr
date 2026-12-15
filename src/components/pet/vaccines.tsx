import { Card, CardHeader, Empty } from '~/components/ui/card'
import { Table, Td, Th } from '~/components/ui/table'
import { formatDate } from '~/lib/dates'
import { dueState, latestVaccines } from '~/lib/health'
import { AddRecord, DueBadge, RowActions, type SectionProps } from './common'

export function VaccinesSection({ pet, user, today }: SectionProps) {
  const latest = latestVaccines(pet.vaccinations)
  const latestIds = new Set(latest.map((v) => v.id))
  const history = pet.vaccinations.filter((v) => !latestIds.has(v.id))
  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader title="Vaccinations" description="Status uses the most recent dose of each vaccine." action={<AddRecord kind="vaccination" pet={pet} user={user} initial={{ dateGiven: today }} />} />
        {latest.length ? (
          <Table>
            <thead><tr><Th>Vaccine</Th><Th>Last given</Th><Th>Next due</Th><Th>Status</Th><Th className="no-print" /></tr></thead>
            <tbody>
              {latest.map((v) => (
                <tr key={v.id}>
                  <Td>
                    <span className="font-medium">{v.name}</span>
                    <div className="text-xs text-muted-foreground">{[v.clinic, v.veterinarian, v.lotNumber && `Lot ${v.lotNumber}`, v.manufacturer].filter(Boolean).join(', ')}</div>
                    {v.notes ? <div className="text-xs text-muted-foreground">{v.notes}</div> : null}
                  </Td>
                  <Td>{formatDate(v.dateGiven)}</Td>
                  <Td>{v.nextDue ? formatDate(v.nextDue) : ''}</Td>
                  <Td><DueBadge state={dueState(v.nextDue, today, user.dueSoonDays)} /></Td>
                  <Td><RowActions kind="vaccination" pet={pet} user={user} id={v.id} initial={v} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>No vaccinations recorded yet. Add them from your vet's vaccine certificate.</Empty>
        )}
      </Card>
      {history.length ? (
        <Card>
          <CardHeader title="Earlier doses" description="Replaced by a newer dose of the same vaccine." />
          <Table>
            <thead><tr><Th>Vaccine</Th><Th>Given</Th><Th>Was due</Th><Th className="no-print" /></tr></thead>
            <tbody>
              {history.map((v) => (
                <tr key={v.id} className="text-muted-foreground">
                  <Td>{v.name}</Td><Td>{formatDate(v.dateGiven)}</Td><Td>{v.nextDue ? formatDate(v.nextDue) : ''}</Td>
                  <Td><RowActions kind="vaccination" pet={pet} user={user} id={v.id} initial={v} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : null}
    </div>
  )
}
