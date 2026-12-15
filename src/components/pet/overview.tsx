import { Link } from '@tanstack/react-router'
import { AlertList } from '~/components/alerts'
import { Badge } from '~/components/ui/badge'
import { Card, CardHeader, Empty } from '~/components/ui/card'
import { ageLabel, formatDate } from '~/lib/dates'
import { isMedActive } from '~/lib/health'
import { CONTACT_ROLE_LABEL, SEX_LABEL, VISIT_TYPE_LABEL } from '~/lib/labels'
import { formatWeight } from '~/lib/units'
import type { Alert } from '~/lib/types'
import { Detail, type SectionProps } from './common'
import { WeightChart } from './weight'

export function OverviewSection({ pet, user, today, alerts }: SectionProps & { alerts: Alert[] }) {
  const allergies = pet.conditions.filter((c) => c.kind === 'ALLERGY' && c.status !== 'RESOLVED')
  const conditions = pet.conditions.filter((c) => c.kind !== 'ALLERGY' && c.status !== 'RESOLVED')
  const meds = pet.medications.filter((m) => isMedActive(m, today))
  const lastVisit = pet.visits[0]
  const lastWeight = pet.weights.at(-1)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <CardHeader title="Needs attention" />
        <AlertList alerts={alerts} today={today} />
      </Card>
      <Card>
        <CardHeader title="Profile" />
        <dl className="grid grid-cols-2 gap-3">
          <Detail label="Species">{pet.species}</Detail>
          <Detail label="Breed">{pet.breed}</Detail>
          <Detail label="Age">{pet.dateOfBirth ? `${ageLabel(pet.dateOfBirth, today)} (born ${formatDate(pet.dateOfBirth)})` : null}</Detail>
          <Detail label="Sex">{`${SEX_LABEL[pet.sex]}${pet.neutered ? ', spayed or neutered' : ''}`}</Detail>
          <Detail label="Color">{pet.color}</Detail>
          <Detail label="Microchip">{pet.microchip}</Detail>
          <Detail label="Weight">{lastWeight ? `${formatWeight(lastWeight.weightKg, user.weightUnit)} on ${formatDate(lastWeight.date)}` : null}</Detail>
          <Detail label="Insurance">{[pet.insuranceProvider, pet.insurancePolicy].filter(Boolean).join(', ')}</Detail>
        </dl>
        {pet.feeding ? <div className="mt-3"><Detail label="Food and feeding">{pet.feeding}</Detail></div> : null}
        {pet.notes ? <div className="mt-3"><Detail label="Notes">{pet.notes}</Detail></div> : null}
      </Card>
      <Card>
        <CardHeader title="Allergies and conditions" />
        {allergies.length || conditions.length ? (
          <ul className="grid gap-1.5 text-sm">
            {allergies.map((c) => <li key={c.id}><Badge tone="bad">Allergy</Badge> <span className="font-medium">{c.name}</span>{c.reaction ? `: ${c.reaction}` : ''}</li>)}
            {conditions.map((c) => <li key={c.id}><Badge tone="warn">Condition</Badge> <span className="font-medium">{c.name}</span>{c.notes ? `: ${c.notes}` : ''}</li>)}
          </ul>
        ) : <Empty>None recorded.</Empty>}
        <h3 className="mb-1 mt-4 text-sm font-semibold">Current medications</h3>
        {meds.length ? (
          <ul className="grid gap-1 text-sm">{meds.map((m) => <li key={m.id}><span className="font-medium">{m.name}</span>{m.dose ? `, ${m.dose}` : ''}</li>)}</ul>
        ) : <p className="text-sm text-muted-foreground">None.</p>}
      </Card>
      <Card>
        <CardHeader title="Care team" action={<Link to="/contacts" className="text-sm text-primary underline-offset-4 hover:underline">Manage</Link>} />
        {pet.primaryVet ? (
          <div className="text-sm">
            <p className="font-medium">{pet.primaryVet.name} <Badge>{CONTACT_ROLE_LABEL[pet.primaryVet.role as keyof typeof CONTACT_ROLE_LABEL]}</Badge></p>
            {pet.primaryVet.clinic ? <p>{pet.primaryVet.clinic}</p> : null}
            {pet.primaryVet.phone ? <p><a className="text-primary" href={`tel:${pet.primaryVet.phone}`}>{pet.primaryVet.phone}</a></p> : null}
            {pet.primaryVet.address ? <p className="text-muted-foreground">{pet.primaryVet.address}</p> : null}
          </div>
        ) : <Empty>No primary vet set. Edit the profile to choose one.</Empty>}
        {lastVisit ? (
          <p className="mt-3 text-sm text-muted-foreground">Last visit {formatDate(lastVisit.date)}: {VISIT_TYPE_LABEL[lastVisit.type as keyof typeof VISIT_TYPE_LABEL]}, {lastVisit.reason}</p>
        ) : null}
      </Card>
      <Card>
        <CardHeader title="Weight trend" />
        <WeightChart weights={pet.weights} unit={user.weightUnit} />
      </Card>
    </div>
  )
}
