import type { ReactNode } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { AlertTriangle, PawPrint, Printer } from 'lucide-react'
import { z } from 'zod'
import { Button } from '~/components/ui/button'
import { addDays, ageLabel, formatDate } from '~/lib/dates'
import { dueState, isMedActive, labFlag, latestVaccines, upcomingEvents } from '~/lib/health'
import { CONDITION_STATUS_LABEL, CONTACT_ROLE_LABEL, FREQUENCY_LABEL, SEX_LABEL, VISIT_TYPE_LABEL } from '~/lib/labels'
import type { ContactDto, PetDetail, SessionUser } from '~/lib/types'
import { formatWeight } from '~/lib/units'
import { cn } from '~/lib/utils'
import { getSessionUser } from '~/server/auth.functions'
import { getPet } from '~/server/pets.functions'

const VERSIONS = [['vet', 'For a vet'], ['sitter', 'For a sitter']] as const

export const Route = createFileRoute('/print/$petId')({
  validateSearch: z.object({ for: z.enum(['vet', 'sitter']).optional().catch(undefined) }),
  beforeLoad: async () => {
    if (!(await getSessionUser())) throw redirect({ to: '/login' })
  },
  loader: ({ params }) => getPet({ data: { id: params.petId } }),
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.pet.name ?? 'Pet'} handoff sheet` }] }),
  component: PrintPage,
})

type SheetProps = { pet: PetDetail; contacts: ContactDto[]; today: string; user: SessionUser }

function PrintPage() {
  const data = Route.useLoaderData()
  const version = Route.useSearch().for ?? 'vet'
  return (
    <div data-theme="forest" className="paper min-h-screen bg-muted p-4 text-foreground print:min-h-0 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex max-w-[8.5in] flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-1 rounded-md border border-border bg-card p-1" aria-label="Who is this for?">
          {VERSIONS.map(([id, label]) => (
            <Link key={id} to="/print/$petId" params={{ petId: data.pet.id }} search={{ for: id }} replace className={cn('rounded px-3 py-1.5 text-sm', version === id ? 'bg-primary font-semibold text-primary-foreground' : 'hover:bg-muted')} aria-current={version === id ? 'page' : undefined}>{label}</Link>
          ))}
        </nav>
        <Button onClick={() => window.print()}><Printer /> Print or save as PDF</Button>
      </div>
      <main className="mx-auto max-w-[8.5in] bg-white p-[0.5in] text-[13px] leading-snug shadow-sm print:max-w-none print:p-0 print:shadow-none">
        {version === 'vet' ? <VetSheet {...data} /> : <SitterSheet {...data} />}
      </main>
    </div>
  )
}

const activeMeds = (pet: PetDetail, today: string) => pet.medications.filter((m) => isMedActive(m, today) || m.frequency === 'AS_NEEDED')
const often = (f: string) => FREQUENCY_LABEL[f as keyof typeof FREQUENCY_LABEL]
const sex = (pet: PetDetail) => `${SEX_LABEL[pet.sex]}${pet.neutered ? ', spayed or neutered' : ''}`

function VetSheet({ pet, today, user }: SheetProps) {
  const meds = activeMeds(pet, today)
  const vaccines = latestVaccines(pet.vaccinations)
  const conditions = pet.conditions.filter((c) => c.kind !== 'ALLERGY')
  const weights = pet.weights.slice(-5).reverse()
  const status = { overdue: 'Overdue', soon: 'Due soon', current: 'Current', none: '' } as const
  return (
    <>
      <Header pet={pet} today={today} user={user} label="Health summary for the vet" />
      <Allergies pet={pet} />
      <div className="mb-4 grid grid-cols-3 gap-x-6 gap-y-2">
        <Fact label="Born">{pet.dateOfBirth ? `${formatDate(pet.dateOfBirth)} (${ageLabel(pet.dateOfBirth, today)})` : null}</Fact>
        <Fact label="Sex">{sex(pet)}</Fact>
        <Fact label="Color">{pet.color}</Fact>
        <Fact label="Microchip">{pet.microchip}</Fact>
        <Fact label="Insurance">{[pet.insuranceProvider, pet.insurancePolicy].filter(Boolean).join(', ')}</Fact>
        <Fact label="Food">{pet.feeding}</Fact>
        <Fact label="Primary vet" wide>{pet.primaryVet ? [pet.primaryVet.name, pet.primaryVet.clinic, pet.primaryVet.phone].filter(Boolean).join(', ') : null}</Fact>
        {pet.notes ? <Fact label="Notes" wide>{pet.notes}</Fact> : null}
      </div>
      <div className={!meds.length && !conditions.length ? 'grid grid-cols-2 gap-x-8' : undefined}>
      <Section title="Current medications">
        {meds.length ? <Table head={['Medication', 'Dose', 'How often', 'Since']} rows={meds.map((m) => [<b key="n">{m.name}</b>, [m.dose, m.route].filter(Boolean).join(', '), often(m.frequency), formatDate(m.startDate)])} /> : <None>None recorded.</None>}
      </Section>
      <Section title="Conditions">
        {conditions.length ? <Table head={['Condition', 'Status', 'Since', 'Details']} rows={conditions.map((c) => [<b key="n">{c.name}</b>, CONDITION_STATUS_LABEL[c.status as keyof typeof CONDITION_STATUS_LABEL], formatDate(c.onsetDate), [c.reaction, c.notes].filter(Boolean).join('. ')])} /> : <None>None recorded.</None>}
      </Section>
      </div>
      <Section title="Vaccines">
        {vaccines.length ? <Table head={['Vaccine', 'Given', 'Next due', 'Status', 'Lot and maker']} rows={vaccines.map((v) => { const s = dueState(v.nextDue, today, user.dueSoonDays); return [<b key="n">{v.name}</b>, formatDate(v.dateGiven), formatDate(v.nextDue), s === 'overdue' ? <b key="s">{status[s]}</b> : status[s], [v.lotNumber, v.manufacturer].filter(Boolean).join(', ')] })} /> : <None>None recorded.</None>}
      </Section>
      <Section title="Recent visits">
        {pet.visits.length ? <Table head={['Date', 'Type', 'Reason', 'Findings', 'Where']} rows={pet.visits.slice(0, 5).map((v) => [formatDate(v.date), VISIT_TYPE_LABEL[v.type as keyof typeof VISIT_TYPE_LABEL], v.reason, v.diagnosis, [v.veterinarian, v.clinic === pet.primaryVet?.clinic ? null : v.clinic].filter(Boolean).join(', ')])} /> : <None>None recorded.</None>}
        {pet.visits[0]?.treatment ? <p className="mt-1 whitespace-pre-line"><b>Done on {formatDate(pet.visits[0].date)}:</b> {pet.visits[0].treatment.replace(/\n\s*\n/g, '\n')}</p> : null}
      </Section>
      {pet.labs.length ? (
        <Section title="Latest lab results">
          <Table head={['Date', 'Test', 'Result', 'Normal range']} rows={pet.labs.slice(0, 12).map((l) => { const f = labFlag(l.value, l.refLow, l.refHigh); const r = `${l.value} ${l.unit ?? ''}`.trim(); return [formatDate(l.date), l.test, f === 'high' || f === 'low' ? <b key="r">{r} ({f})</b> : r, l.refLow != null && l.refHigh != null ? `${l.refLow} to ${l.refHigh}` : l.refLow != null ? `${l.refLow} or more` : l.refHigh != null ? `${l.refHigh} or less` : ''] })} />
        </Section>
      ) : null}
      {weights.length > 1 ? <Section title="Weight"><p>{weights.map((w) => `${formatWeight(w.weightKg, user.weightUnit)} (${formatDate(w.date)})`).join('  |  ')}</p></Section> : null}
      <Section title="Questions for this visit"><Lines count={2} /></Section>
      <Footer />
    </>
  )
}

function SitterSheet({ pet, contacts, today, user }: SheetProps) {
  const meds = activeMeds(pet, today)
  const conditions = pet.conditions.filter((c) => c.kind !== 'ALLERGY' && c.status !== 'RESOLVED')
  const call = contacts.filter((c) => c.id !== pet.primaryVet?.id && ['PRIMARY_VET', 'SPECIALIST', 'EMERGENCY', 'SITTER', 'BOARDING'].includes(c.role))
  const people = [...(pet.primaryVet ? [pet.primaryVet] : []), ...call].sort((a, b) => Number(b.role === 'EMERGENCY') - Number(a.role === 'EMERGENCY'))
  const soon = upcomingEvents(pet).filter((e) => e.date >= today && e.date <= addDays(today, 30)).sort((a, b) => a.date.localeCompare(b.date))
  return (
    <div className="text-[14px]">
      <Header pet={pet} today={today} user={user} label="Care sheet for the sitter" />
      <Allergies pet={pet} />
      <div className="grid grid-cols-2 gap-x-8">
        <Section title="Reach me">
          <p className="font-semibold">{user.name}</p>
          <Blank label="Phone" /><Blank label="Backup person and phone" /><Blank label="Away from / back on" />
        </Section>
        <Section title="Vet and emergency">
          {people.length ? people.map((c) => (
            <div key={c.id} className="mb-2">
              <p><b>{c.name}</b> <span className="text-muted-foreground">({CONTACT_ROLE_LABEL[c.role as keyof typeof CONTACT_ROLE_LABEL]})</span></p>
              {c.phone ? <p className="text-lg font-bold leading-tight">{c.phone}</p> : null}
              <p className="text-muted-foreground">{[c.clinic, c.address].filter(Boolean).join(', ')}</p>
            </div>
          )) : <Blank label="Vet name and phone" />}
          {people.some((c) => c.role === 'EMERGENCY') ? null : <Blank label="24-hour emergency vet and phone" />}
        </Section>
      </div>
      <Section title="Food">
        {pet.feeding ? <p>{pet.feeding}</p> : null}
        <div className="grid grid-cols-3 gap-x-6"><Blank label="How much" /><Blank label="What times" /><Blank label="Treats and what to avoid" /></div>
      </Section>
      <Section title="Medications">
        {meds.length ? <Table head={['Medication', 'Give', 'How often', 'Notes', 'Done']} rows={meds.map((m) => [<b key="n">{m.name}</b>, [m.dose, m.route].filter(Boolean).join(', '), often(m.frequency), m.notes, <span key="d" className="inline-block size-4 border border-black" />])} /> : <><None>None recorded.</None><Blank label="Anything to give, how much and when" /></>}
      </Section>
      {conditions.length ? <Section title="Health to know about"><ul>{conditions.map((c) => <li key={c.id}><b>{c.name}</b>{c.notes ? `: ${c.notes}` : ''}</li>)}</ul></Section> : null}
      {soon.length ? <Section title="Coming up in the next 30 days"><ul>{soon.map((e) => <li key={e.uid}><b>{formatDate(e.date)}:</b> {e.title.replace(`${pet.name}: `, '')}</li>)}</ul></Section> : null}
      <Section title="Routine and house notes">
        <div className="grid grid-cols-2 gap-x-8"><Blank label="Walks and potty" /><Blank label="Sleep and crate" /><Blank label="Keys, gate and alarm" /><Blank label="Leash and supplies" /></div>
      </Section>
      <Section title={`If ${pet.name} gets out`}>
        <p>{[pet.color, pet.breed ?? pet.species, sex(pet)].filter(Boolean).join(', ')}. {pet.microchip ? <>Microchip <b>{pet.microchip}</b>.</> : null}</p>
      </Section>
      {pet.notes ? <Section title="Other notes"><p>{pet.notes}</p></Section> : null}
      <Footer />
    </div>
  )
}

function Header({ pet, today, user, label }: { pet: PetDetail; today: string; user: SessionUser; label: string }) {
  const w = pet.weights.at(-1)
  return (
    <header className="mb-4 flex items-center gap-4 border-b-4 border-primary pb-3">
      {pet.photoDocumentId ? <img src={`/api/documents/${pet.photoDocumentId}`} alt={pet.name} className="size-20 rounded-lg object-cover" /> : <span className="grid size-20 shrink-0 place-items-center rounded-lg bg-muted text-primary"><PawPrint className="size-10" /></span>}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{label}</p>
        <h1 className="text-3xl font-bold leading-tight">{pet.name}</h1>
        <p>{[pet.breed ?? pet.species, pet.dateOfBirth ? ageLabel(pet.dateOfBirth, today) : null, w ? `${formatWeight(w.weightKg, user.weightUnit)} on ${formatDate(w.date)}` : null].filter(Boolean).join(', ')}</p>
      </div>
      <div className="shrink-0 text-right text-xs"><p className="font-semibold">Owner: {user.name}</p><p>{user.email}</p><p className="text-muted-foreground">Printed {formatDate(today)}</p></div>
    </header>
  )
}

function Allergies({ pet }: { pet: PetDetail }) {
  const list = pet.conditions.filter((c) => c.kind === 'ALLERGY' && c.status !== 'RESOLVED')
  if (!list.length) return <p className="mb-4 rounded-md border border-border px-3 py-2"><b>Allergies:</b> none recorded.</p>
  return <div className="mb-4 rounded-md border-2 border-bad bg-bad-bg px-3 py-2 text-bad"><p className="flex items-center gap-1.5 font-bold"><AlertTriangle className="size-4" /> ALLERGIES</p>{list.map((a) => <p key={a.id}><b>{a.name}</b>{a.reaction ? `: ${a.reaction}` : ''}</p>)}</div>
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mb-4 break-inside-avoid"><h2 className="mb-1.5 border-b border-primary pb-0.5 font-bold text-primary">{title}</h2>{children}</section>
}
function Fact({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <div className={wide ? 'col-span-3' : undefined}><p className="text-[11px] text-muted-foreground">{label}</p><p className="font-medium">{children || 'Not recorded'}</p></div>
}
function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full">
      <thead><tr>{head.map((h) => <th key={h} className="pb-1 pr-3 text-left text-[11px] font-normal text-muted-foreground">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="break-inside-avoid border-t border-border">{r.map((c, j) => <td key={j} className="py-1 pr-3 align-top">{c}</td>)}</tr>)}</tbody>
    </table>
  )
}
const None = ({ children }: { children: ReactNode }) => <p className="text-muted-foreground">{children}</p>
/** Something the app does not store, to fill in by hand. */
const Blank = ({ label }: { label: string }) => <div className="mt-1 pt-5"><p className="border-t border-black/50 pt-0.5 text-[11px] text-muted-foreground">{label}</p></div>
const Lines = ({ count }: { count: number }) => <>{Array.from({ length: count }, (_, i) => <div key={i} className="h-7 border-b border-black/40" />)}</>
const Footer = () => <p className="mt-4 text-[11px] text-muted-foreground">Kept by the owner in Pet Health Record. Not an official veterinary record.</p>
