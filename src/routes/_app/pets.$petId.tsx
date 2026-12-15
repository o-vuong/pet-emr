import { useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { Archive, ArchiveRestore, Copy, IdCard, PawPrint, Pencil, Printer, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { errorMessage } from '~/components/auth-form'
import { petFields } from '~/components/pet-fields'
import { RecordDialog } from '~/components/record-form'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '~/components/ui/dialog'
import { Field, FormError, Input } from '~/components/ui/form'
import { ageLabel } from '~/lib/dates'
import { petSchema } from '~/lib/schemas'
import { cn } from '~/lib/utils'
import { archivePet, deletePet, getPet, savePet, setSharing } from '~/server/pets.functions'
import { ConditionsSection } from '~/components/pet/conditions'
import { DocumentsSection } from '~/components/pet/documents'
import { LabsSection } from '~/components/pet/labs'
import { MedicationsSection } from '~/components/pet/medications'
import { OverviewSection } from '~/components/pet/overview'
import { RemindersSection } from '~/components/pet/reminders'
import { VaccinesSection } from '~/components/pet/vaccines'
import { VisitsSection } from '~/components/pet/visits'
import { WeightSection } from '~/components/pet/weight'
import type { PetDetail } from '~/lib/types'

const TABS = [
  ['overview', 'Overview'], ['vaccines', 'Vaccines'], ['medications', 'Medications'], ['visits', 'Visits'], ['weight', 'Weight'],
  ['labs', 'Labs'], ['conditions', 'Conditions'], ['documents', 'Documents'], ['reminders', 'Reminders'],
] as const
type Tab = (typeof TABS)[number][0]
const tabIds = TABS.map((t) => t[0]) as [Tab, ...Tab[]]

export const Route = createFileRoute('/_app/pets/$petId')({
  validateSearch: z.object({ tab: z.enum(tabIds).optional().catch(undefined) }),
  loader: ({ params }) => getPet({ data: { id: params.petId } }),
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.pet.name ?? 'Pet'} | Pet Health Record` }] }),
  component: PetPage,
})

function PetPage() {
  const { pet, contacts, alerts, today, user } = Route.useLoaderData()
  const { tab = 'overview' } = Route.useSearch()
  const router = useRouter()
  const props = { pet, user, today }
  const overdue = alerts.filter((a) => a.level === 'overdue').length

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {pet.photoDocumentId ? (
            <img src={`/api/documents/${pet.photoDocumentId}`} alt={pet.name} className="size-16 rounded-full object-cover ring-2 ring-border" />
          ) : (
            <span className="grid size-16 place-items-center rounded-full bg-muted text-muted-foreground"><PawPrint className="size-7" /></span>
          )}
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold">
              {pet.name} {pet.archived ? <Badge>Archived</Badge> : null} {overdue ? <Badge tone="bad">{overdue} overdue</Badge> : null}
            </h1>
            <p className="text-sm text-muted-foreground">{[pet.species, pet.breed, pet.dateOfBirth ? ageLabel(pet.dateOfBirth, today) : null].filter(Boolean).join(', ')}</p>
          </div>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <RecordDialog
            title={`Edit ${pet.name}`}
            fields={petFields(contacts)}
            initial={{ name: pet.name, species: pet.species, breed: pet.breed, dateOfBirth: pet.dateOfBirth, sex: pet.sex, color: pet.color, neutered: pet.neutered, microchip: pet.microchip, primaryVetId: pet.primaryVetId, insuranceProvider: pet.insuranceProvider, insurancePolicy: pet.insurancePolicy, feeding: pet.feeding, notes: pet.notes }}
            trigger={<Button variant="outline" size="sm"><Pencil /> Edit profile</Button>}
            onSubmit={async (values) => {
              const parsed = petSchema.safeParse(values)
              if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Check the form.')
              return savePet({ data: { id: pet.id, data: parsed.data } })
            }}
          />
          <EmergencyCardDialog pet={pet} />
          <Button asChild variant="outline" size="sm"><Link to="/print/$petId" params={{ petId: pet.id }} target="_blank"><Printer /> Print summary</Link></Button>
          <Button
            variant="outline" size="sm"
            onClick={async () => { await archivePet({ data: { id: pet.id, archived: !pet.archived } }); await router.invalidate() }}
          >
            {pet.archived ? <><ArchiveRestore /> Restore</> : <><Archive /> Archive</>}
          </Button>
          <DeletePetDialog pet={pet} />
        </div>
      </header>

      <nav className="no-print -mx-1 flex gap-1 overflow-x-auto border-b border-border" aria-label="Record sections">
        {TABS.map(([id, label]) => (
          <Link
            key={id}
            to="/pets/$petId"
            params={{ petId: pet.id }}
            search={{ tab: id === 'overview' ? undefined : id }}
            replace
            className={cn('whitespace-nowrap border-b-2 px-3 py-2 text-sm', tab === id ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === 'overview' && <OverviewSection {...props} alerts={alerts} />}
      {tab === 'vaccines' && <VaccinesSection {...props} />}
      {tab === 'medications' && <MedicationsSection {...props} />}
      {tab === 'visits' && <VisitsSection {...props} />}
      {tab === 'weight' && <WeightSection {...props} />}
      {tab === 'labs' && <LabsSection {...props} />}
      {tab === 'conditions' && <ConditionsSection {...props} />}
      {tab === 'documents' && <DocumentsSection {...props} />}
      {tab === 'reminders' && <RemindersSection {...props} />}
    </div>
  )
}

function EmergencyCardDialog({ pet }: { pet: PetDetail }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const url = pet.shareToken && typeof window !== 'undefined' ? `${window.location.origin}/card/${pet.shareToken}` : null
  async function toggle(enabled: boolean) {
    setError(null)
    try { await setSharing({ data: { id: pet.id, enabled } }); await router.invalidate() } catch (err) { setError(errorMessage(err)) }
  }
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline" size="sm"><IdCard /> Emergency card</Button></DialogTrigger>
      <DialogContent title="Emergency card" description={`A read-only page for a sitter, boarding desk or emergency vet: allergies, conditions, current medications, vet and emergency contacts. No visit history, costs or documents.`}>
        {url ? (
          <div className="grid gap-3">
            <Field label="Anyone with this link can view the card" htmlFor="card-url"><Input id="card-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} /></Field>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true) }}><Copy /> {copied ? 'Copied' : 'Copy link'}</Button>
              <Button asChild size="sm" variant="outline"><a href={url} target="_blank" rel="noreferrer">Open card</a></Button>
              <Button size="sm" variant="outline" onClick={() => toggle(true)}>Make a new link</Button>
              <Button size="sm" variant="destructive" onClick={() => toggle(false)}>Turn off link</Button>
            </div>
            <p className="text-xs text-muted-foreground">Making a new link stops the old one working.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            <p className="text-sm">The link is off. Turn it on to get a page you can text to a sitter or print and keep with the carrier.</p>
            <div><Button size="sm" onClick={() => toggle(true)}>Turn on link</Button></div>
          </div>
        )}
        <FormError message={error} />
      </DialogContent>
    </Dialog>
  )
}

function DeletePetDialog({ pet }: { pet: PetDetail }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline" size="sm" className="text-bad"><Trash2 /> Delete</Button></DialogTrigger>
      <DialogContent title={`Delete ${pet.name}?`} description="This removes the pet and every record and document for them. Export a backup from Settings first if you might want it later. Archiving keeps the history instead.">
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            try {
              await deletePet({ data: { id: pet.id, confirmName: name } })
              await router.invalidate()
              await router.navigate({ to: '/dashboard' })
            } catch (err) { setError(errorMessage(err)) }
          }}
        >
          <Field label={`Type ${pet.name} to confirm`} htmlFor="confirm-name"><Input id="confirm-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
          <FormError message={error} />
          <div className="flex justify-end"><Button type="submit" variant="destructive" disabled={name.trim() !== pet.name}>Delete permanently</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
