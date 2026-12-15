import { createFileRoute } from '@tanstack/react-router'
import { AlertTriangle, PawPrint, Phone } from 'lucide-react'
import { ageLabel, formatDate } from '~/lib/dates'
import { CONTACT_ROLE_LABEL, FREQUENCY_LABEL, SEX_LABEL } from '~/lib/labels'
import { formatWeight } from '~/lib/units'
import { getEmergencyCard } from '~/server/pets.functions'

export const Route = createFileRoute('/card/$token')({
  loader: ({ params }) => getEmergencyCard({ data: { token: params.token } }),
  head: ({ loaderData }) => ({ meta: [{ title: loaderData ? `${loaderData.pet.name}: emergency card` : 'Card not found' }, { name: 'robots', content: 'noindex' }] }),
  component: CardPage,
})

function CardPage() {
  const card = Route.useLoaderData()
  if (!card) {
    return <div className="mx-auto max-w-md p-8 text-center"><h1 className="text-xl font-semibold">This card link is not active</h1><p className="mt-2 text-muted-foreground">The owner may have turned it off or made a new link.</p></div>
  }
  const { pet } = card
  return (
    <div className="mx-auto max-w-xl p-4 sm:p-8">
      <div className="print-card overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex items-center gap-4 bg-primary p-5 text-primary-foreground">
          {pet.photoToken ? (
            <img src={`/api/card/${pet.photoToken}/photo`} alt={pet.name} className="size-20 rounded-full object-cover ring-2 ring-white/60" />
          ) : (
            <span className="grid size-20 place-items-center rounded-full bg-white/20"><PawPrint className="size-9" /></span>
          )}
          <div>
            <p className="text-xs uppercase tracking-wide opacity-80">Emergency card</p>
            <h1 className="text-2xl font-bold">{pet.name}</h1>
            <p className="text-sm opacity-90">{[pet.species, pet.breed, pet.dateOfBirth ? ageLabel(pet.dateOfBirth, card.today) : null].filter(Boolean).join(', ')}</p>
          </div>
        </div>
        <div className="grid gap-5 p-5">
          <div className={card.allergies.length ? 'rounded-md bg-bad-bg p-3 text-bad' : 'rounded-md bg-muted p-3'}>
            <h2 className="flex items-center gap-1.5 font-semibold">{card.allergies.length ? <AlertTriangle className="size-4" /> : null} Allergies</h2>
            {card.allergies.length ? <ul className="mt-1 text-sm">{card.allergies.map((a) => <li key={a.id}><b>{a.name}</b>{a.reaction ? `: ${a.reaction}` : ''}</li>)}</ul> : <p className="text-sm text-muted-foreground">None known.</p>}
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Sex</dt><dd>{SEX_LABEL[pet.sex]}{pet.neutered ? ', spayed or neutered' : ''}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Weight</dt><dd>{card.weightKg != null ? `${formatWeight(card.weightKg, 'LB')} (${formatWeight(card.weightKg, 'KG')})` : 'Not recorded'}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Color</dt><dd>{pet.color ?? 'Not recorded'}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Microchip</dt><dd>{pet.microchip ?? 'Not recorded'}</dd></div>
            {pet.dateOfBirth ? <div><dt className="text-xs text-muted-foreground">Born</dt><dd>{formatDate(pet.dateOfBirth)}</dd></div> : null}
            {pet.insuranceProvider ? <div><dt className="text-xs text-muted-foreground">Insurance</dt><dd>{[pet.insuranceProvider, pet.insurancePolicy].filter(Boolean).join(', ')}</dd></div> : null}
          </dl>
          <section>
            <h2 className="font-semibold">Current medications</h2>
            {card.medications.length ? <ul className="mt-1 text-sm">{card.medications.map((m) => <li key={m.id}><b>{m.name}</b>{m.dose ? `, ${m.dose}` : ''}, {FREQUENCY_LABEL[m.frequency as keyof typeof FREQUENCY_LABEL].toLowerCase()}{m.purpose ? ` (${m.purpose})` : ''}</li>)}</ul> : <p className="text-sm text-muted-foreground">None.</p>}
          </section>
          {card.conditions.length ? (
            <section>
              <h2 className="font-semibold">Conditions</h2>
              <ul className="mt-1 text-sm">{card.conditions.map((c) => <li key={c.id}><b>{c.name}</b>{c.notes ? `: ${c.notes}` : ''}</li>)}</ul>
            </section>
          ) : null}
          {pet.feeding ? <section><h2 className="font-semibold">Feeding</h2><p className="text-sm">{pet.feeding}</p></section> : null}
          <section>
            <h2 className="font-semibold">Contacts</h2>
            <ul className="mt-1 grid gap-2 text-sm">
              {[...(card.primaryVet ? [card.primaryVet] : []), ...card.contacts.filter((c) => c.id !== card.primaryVet?.id)].map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-2">
                  <span><b>{c.name}</b> <span className="text-muted-foreground">{CONTACT_ROLE_LABEL[c.role as keyof typeof CONTACT_ROLE_LABEL]}{c.clinic ? `, ${c.clinic}` : ''}</span>{c.address ? <span className="block text-xs text-muted-foreground">{c.address}</span> : null}</span>
                  {c.phone ? <a href={`tel:${c.phone}`} className="inline-flex shrink-0 items-center gap-1 font-medium text-primary"><Phone className="size-4" /> {c.phone}</a> : null}
                </li>
              ))}
              {!card.primaryVet && !card.contacts.length ? <li className="text-muted-foreground">No contacts listed.</li> : null}
            </ul>
          </section>
          <p className="text-xs text-muted-foreground">Owner: {card.ownerName}. Shown {formatDate(card.today)}. Kept by the owner, not an official veterinary record.</p>
        </div>
      </div>
    </div>
  )
}
