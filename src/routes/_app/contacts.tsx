import { Link, createFileRoute } from '@tanstack/react-router'
import { Globe, Mail, MapPin, Pencil, Phone, Plus } from 'lucide-react'
import { RecordDialog, type FieldDef } from '~/components/record-form'
import { DeleteButtonPlain } from '~/components/pet/common'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, Empty } from '~/components/ui/card'
import { CONTACT_ROLE_LABEL, options } from '~/lib/labels'
import { contactSchema } from '~/lib/schemas'
import { deleteContact, listContacts, saveContact } from '~/server/contacts.functions'

export const Route = createFileRoute('/_app/contacts')({
  loader: () => listContacts(),
  head: () => ({ meta: [{ title: 'Care team | Pet Health Record' }] }),
  component: ContactsPage,
})

const fields: FieldDef[] = [
  { name: 'role', label: 'Role', type: 'select', required: true, options: options(CONTACT_ROLE_LABEL) },
  { name: 'name', label: 'Name', required: true, placeholder: 'Dr. Rivera, or the business name' },
  { name: 'clinic', label: 'Clinic or business' },
  { name: 'phone', label: 'Phone', type: 'text' },
  { name: 'email', label: 'Email' },
  { name: 'website', label: 'Website' },
  { name: 'address', label: 'Address', full: true },
  { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Hours, after-hours number, account number' },
]

async function submit(values: Record<string, string>, id?: string) {
  const parsed = contactSchema.safeParse(values)
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Check the form.')
  return saveContact({ data: { id, data: parsed.data } })
}

function ContactsPage() {
  const contacts = Route.useLoaderData()
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Care team</h1>
          <p className="text-sm text-muted-foreground">Vets, the emergency hospital, groomers, sitters, boarding and insurance. Vet and emergency contacts appear on emergency cards.</p>
        </div>
        <RecordDialog title="Add contact" fields={fields} initial={{ role: 'PRIMARY_VET' }} trigger={<Button><Plus /> Add contact</Button>} onSubmit={(v) => submit(v)} />
      </div>
      {contacts.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {contacts.map((c) => (
            <Card key={c.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-muted-foreground">{c.clinic}</p>
                  <Badge className="mt-1">{CONTACT_ROLE_LABEL[c.role as keyof typeof CONTACT_ROLE_LABEL]}</Badge>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <RecordDialog title="Edit contact" fields={fields} initial={{ ...c, primaryVetOf: undefined }} trigger={<Button size="icon" variant="ghost" aria-label={`Edit ${c.name}`}><Pencil /></Button>} onSubmit={(v) => submit(v, c.id)} />
                  <DeleteButtonPlain noun={c.name} onDelete={() => deleteContact({ data: { id: c.id } })} />
                </div>
              </div>
              <ul className="mt-3 grid gap-1 text-sm">
                {c.phone ? <li className="flex items-center gap-2"><Phone className="size-4 text-muted-foreground" /><a className="text-primary" href={`tel:${c.phone}`}>{c.phone}</a></li> : null}
                {c.email ? <li className="flex items-center gap-2"><Mail className="size-4 text-muted-foreground" /><a className="text-primary" href={`mailto:${c.email}`}>{c.email}</a></li> : null}
                {c.website ? <li className="flex items-center gap-2"><Globe className="size-4 text-muted-foreground" /><a className="truncate text-primary" href={/^https?:\/\//.test(c.website) ? c.website : `https://${c.website}`} target="_blank" rel="noreferrer">{c.website}</a></li> : null}
                {c.address ? <li className="flex items-center gap-2"><MapPin className="size-4 text-muted-foreground" />{c.address}</li> : null}
              </ul>
              {c.notes ? <p className="mt-2 text-sm text-muted-foreground">{c.notes}</p> : null}
              {c.primaryVetOf.length ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Primary vet for {c.primaryVetOf.map((p, i) => <span key={p.id}>{i ? ', ' : ''}<Link className="text-primary" to="/pets/$petId" params={{ petId: p.id }}>{p.name}</Link></span>)}
                </p>
              ) : null}
            </Card>
          ))}
        </div>
      ) : (
        <Card><Empty>No contacts yet. Start with your vet and the nearest 24 hour emergency hospital.</Empty></Card>
      )}
    </div>
  )
}
