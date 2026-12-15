import { createFileRoute, redirect } from '@tanstack/react-router'
import { Printer } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { ageLabel, formatDate } from '~/lib/dates'
import { dueState, isMedActive, labFlag, latestVaccines } from '~/lib/health'
import { CONDITION_STATUS_LABEL, FREQUENCY_LABEL, SEX_LABEL, VISIT_TYPE_LABEL } from '~/lib/labels'
import { formatMoney, formatWeight } from '~/lib/units'
import { getSessionUser } from '~/server/auth.functions'
import { getPet } from '~/server/pets.functions'

export const Route = createFileRoute('/print/$petId')({
  beforeLoad: async () => {
    if (!(await getSessionUser())) throw redirect({ to: '/login' })
  },
  loader: ({ params }) => getPet({ data: { id: params.petId } }),
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.pet.name ?? 'Pet'} health summary` }] }),
  component: PrintPage,
})

const th = 'border-b border-border py-1 pr-3 text-left text-xs font-semibold text-muted-foreground'
const td = 'border-b border-border py-1 pr-3 align-top'

function PrintPage() {
  const { pet, today, user } = Route.useLoaderData()
  const vaccines = latestVaccines(pet.vaccinations)
  const meds = pet.medications.filter((m) => isMedActive(m, today) || m.frequency === 'AS_NEEDED')
  const lastWeight = pet.weights.at(-1)
  const status = { overdue: 'Overdue', soon: 'Due soon', current: 'Current', none: '' } as const
  return (
    <div className="mx-auto max-w-3xl bg-white p-8 text-sm text-black print:p-0">
      <div className="no-print mb-6 flex justify-end"><Button onClick={() => window.print()}><Printer /> Print or save as PDF</Button></div>
      <h1 className="text-2xl font-bold">{pet.name}: health summary</h1>
      <p className="mb-4 text-muted-foreground">Prepared {formatDate(today)} by {user.name}</p>
      <section className="mb-5 grid grid-cols-2 gap-x-6 gap-y-1">
        <p><b>Species:</b> {[pet.species, pet.breed].filter(Boolean).join(', ')}</p>
        <p><b>Sex:</b> {SEX_LABEL[pet.sex]}{pet.neutered ? ', spayed or neutered' : ''}</p>
        <p><b>Born:</b> {pet.dateOfBirth ? `${formatDate(pet.dateOfBirth)} (${ageLabel(pet.dateOfBirth, today)})` : 'Unknown'}</p>
        <p><b>Weight:</b> {lastWeight ? `${formatWeight(lastWeight.weightKg, user.weightUnit)} on ${formatDate(lastWeight.date)}` : 'Not recorded'}</p>
        <p><b>Microchip:</b> {pet.microchip ?? 'Not recorded'}</p>
        <p><b>Insurance:</b> {[pet.insuranceProvider, pet.insurancePolicy].filter(Boolean).join(', ') || 'None recorded'}</p>
        <p className="col-span-2"><b>Primary vet:</b> {pet.primaryVet ? [pet.primaryVet.name, pet.primaryVet.clinic, pet.primaryVet.phone].filter(Boolean).join(', ') : 'Not set'}</p>
      </section>
      <Section title="Allergies and conditions">
        {pet.conditions.length ? (
          <table className="w-full"><thead><tr><th className={th}>Name</th><th className={th}>Type</th><th className={th}>Status</th><th className={th}>Details</th></tr></thead>
            <tbody>{pet.conditions.map((c) => <tr key={c.id}><td className={td}>{c.name}</td><td className={td}>{c.kind === 'ALLERGY' ? 'Allergy' : 'Condition'}</td><td className={td}>{CONDITION_STATUS_LABEL[c.status as keyof typeof CONDITION_STATUS_LABEL]}</td><td className={td}>{[c.reaction, c.notes].filter(Boolean).join('. ')}</td></tr>)}</tbody></table>
        ) : <p>None recorded.</p>}
      </Section>
      <Section title="Current medications">
        {meds.length ? (
          <table className="w-full"><thead><tr><th className={th}>Medication</th><th className={th}>Dose</th><th className={th}>How often</th><th className={th}>Since</th></tr></thead>
            <tbody>{meds.map((m) => <tr key={m.id}><td className={td}>{m.name}{m.purpose ? ` (${m.purpose})` : ''}</td><td className={td}>{m.dose}</td><td className={td}>{FREQUENCY_LABEL[m.frequency as keyof typeof FREQUENCY_LABEL]}</td><td className={td}>{formatDate(m.startDate)}</td></tr>)}</tbody></table>
        ) : <p>None.</p>}
      </Section>
      <Section title="Vaccinations">
        {vaccines.length ? (
          <table className="w-full"><thead><tr><th className={th}>Vaccine</th><th className={th}>Last given</th><th className={th}>Next due</th><th className={th}>Status</th></tr></thead>
            <tbody>{vaccines.map((v) => <tr key={v.id}><td className={td}>{v.name}</td><td className={td}>{formatDate(v.dateGiven)}</td><td className={td}>{v.nextDue ? formatDate(v.nextDue) : ''}</td><td className={td}>{status[dueState(v.nextDue, today, user.dueSoonDays)]}</td></tr>)}</tbody></table>
        ) : <p>None recorded.</p>}
      </Section>
      <Section title="Recent visits">
        {pet.visits.length ? (
          <table className="w-full"><thead><tr><th className={th}>Date</th><th className={th}>Type</th><th className={th}>Reason and outcome</th><th className={th}>Cost</th></tr></thead>
            <tbody>{pet.visits.slice(0, 8).map((v) => <tr key={v.id}><td className={td}>{formatDate(v.date)}</td><td className={td}>{VISIT_TYPE_LABEL[v.type as keyof typeof VISIT_TYPE_LABEL]}</td><td className={td}>{[v.reason, v.diagnosis, v.treatment].filter(Boolean).join('. ')}</td><td className={td}>{v.costCents != null ? formatMoney(v.costCents) : ''}</td></tr>)}</tbody></table>
        ) : <p>None recorded.</p>}
      </Section>
      {pet.labs.length ? (
        <Section title="Latest lab results">
          <table className="w-full"><thead><tr><th className={th}>Date</th><th className={th}>Test</th><th className={th}>Result</th><th className={th}>Range</th></tr></thead>
            <tbody>{pet.labs.slice(0, 15).map((l) => { const f = labFlag(l.value, l.refLow, l.refHigh); return <tr key={l.id}><td className={td}>{formatDate(l.date)}</td><td className={td}>{l.test}</td><td className={td}>{l.value} {l.unit}{f === 'high' ? ' (high)' : f === 'low' ? ' (low)' : ''}</td><td className={td}>{l.refLow ?? ''}{l.refLow != null || l.refHigh != null ? ' to ' : ''}{l.refHigh ?? ''}</td></tr> })}</tbody></table>
        </Section>
      ) : null}
      {pet.feeding || pet.notes ? <Section title="Notes">{pet.feeding ? <p><b>Feeding:</b> {pet.feeding}</p> : null}{pet.notes ? <p>{pet.notes}</p> : null}</Section> : null}
      <p className="mt-6 text-xs text-muted-foreground">Kept by the owner in Pet Health Record. This is the owner's own record, not an official veterinary record.</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mb-5 break-inside-avoid"><h2 className="mb-1 border-b-2 border-black pb-0.5 text-base font-bold">{title}</h2>{children}</section>
}
