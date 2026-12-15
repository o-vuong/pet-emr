import { useRouter } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardHeader, Empty } from '~/components/ui/card'
import { Table, Td, Th } from '~/components/ui/table'
import { formatDate, formatDateTime } from '~/lib/dates'
import { DAILY_DOSES, dueState, isMedActive, medNextDue } from '~/lib/health'
import { FREQUENCY_LABEL } from '~/lib/labels'
import type { MedicationDto } from '~/lib/types'
import { logDose } from '~/server/records.functions'
import { AddRecord, DueBadge, RowActions, type SectionProps } from './common'

function NextDose({ m, today }: { m: MedicationDto; today: string }) {
  const perDay = DAILY_DOSES[m.frequency]
  if (perDay) return <span>{m.dosesToday} of {perDay} today</span>
  const next = medNextDue(m)
  if (!next) return <span className="text-muted-foreground">{m.frequency === 'AS_NEEDED' ? 'As needed' : 'Not scheduled'}</span>
  return (
    <span className="grid gap-1">
      <span>{formatDate(next)}</span>
      <DueBadge state={dueState(next, today, 7)} />
    </span>
  )
}

export function MedicationsSection({ pet, user, today }: SectionProps) {
  const router = useRouter()
  const active = pet.medications.filter((m) => isMedActive(m, today) || (m.frequency === 'AS_NEEDED' && (!m.endDate || m.endDate >= today)))
  const past = pet.medications.filter((m) => !active.includes(m))

  const row = (m: MedicationDto, isActive: boolean) => (
    <tr key={m.id} className={isActive ? undefined : 'text-muted-foreground'}>
      <Td>
        <span className="font-medium">{m.name}</span> {m.preventive ? <Badge tone="ok">Preventive</Badge> : null}
        {m.purpose ? <div className="text-xs text-muted-foreground">{m.purpose}</div> : null}
        {m.refillsRemaining != null ? <div className="text-xs text-muted-foreground">{m.refillsRemaining} refill{m.refillsRemaining === 1 ? '' : 's'} left{m.pharmacy ? `, ${m.pharmacy}` : ''}</div> : null}
      </Td>
      <Td>{[m.dose, m.route].filter(Boolean).join(', ')}<div className="text-xs text-muted-foreground">{FREQUENCY_LABEL[m.frequency as keyof typeof FREQUENCY_LABEL]}</div></Td>
      <Td>{formatDate(m.startDate)}{m.endDate ? <div className="text-xs text-muted-foreground">to {formatDate(m.endDate)}</div> : null}</Td>
      <Td>{isActive ? <NextDose m={m} today={today} /> : <Badge>Ended</Badge>}{m.lastDoseAt ? <div className="text-xs text-muted-foreground">Last: {formatDateTime(m.lastDoseAt, user.timeZone)}</div> : null}</Td>
      <Td>
        <RowActions
          kind="medication" pet={pet} user={user} id={m.id} initial={m}
          extra={isActive ? (
            <Button size="sm" variant="outline" title="Log a dose given now" onClick={async () => { await logDose({ data: { medicationId: m.id } }); await router.invalidate() }}>
              <Check /> Dose given
            </Button>
          ) : null}
        />
      </Td>
    </tr>
  )

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader title="Current medications and preventives" description="Log each dose to keep the next due date right." action={<AddRecord kind="medication" pet={pet} user={user} initial={{ startDate: today, frequency: 'DAILY' }} />} />
        {active.length ? (
          <Table>
            <thead><tr><Th>Medication</Th><Th>Dose and schedule</Th><Th>Dates</Th><Th>Next dose</Th><Th className="no-print" /></tr></thead>
            <tbody>{active.map((m) => row(m, true))}</tbody>
          </Table>
        ) : (
          <Empty>No current medications.</Empty>
        )}
      </Card>
      {past.length ? (
        <Card>
          <CardHeader title="Past medications" />
          <Table>
            <thead><tr><Th>Medication</Th><Th>Dose and schedule</Th><Th>Dates</Th><Th>Status</Th><Th className="no-print" /></tr></thead>
            <tbody>{past.map((m) => row(m, false))}</tbody>
          </Table>
        </Card>
      ) : null}
    </div>
  )
}
