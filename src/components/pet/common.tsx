import { useRouter } from '@tanstack/react-router'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '~/components/ui/button'
import { Badge } from '~/components/ui/badge'
import { RecordDialog, type Values } from '~/components/record-form'
import { recordFields } from '~/components/record-fields'
import { errorMessage } from '~/components/auth-form'
import type { DueState } from '~/lib/health'
import type { RecordKind } from '~/lib/schemas'
import type { PetDetail, SessionUser } from '~/lib/types'
import { deleteRecord, saveRecord } from '~/server/records.functions'

export type SectionProps = { pet: PetDetail; user: SessionUser; today: string }

const NOUN: Record<RecordKind, string> = {
  vaccination: 'vaccination', medication: 'medication', visit: 'visit', weight: 'weight', condition: 'condition or allergy', lab: 'lab result', reminder: 'reminder',
}

export function AddRecord({ kind, pet, user, initial, label }: { kind: RecordKind; pet: PetDetail; user: SessionUser; initial?: Values; label?: string }) {
  return (
    <RecordDialog
      title={`Add ${NOUN[kind]}`}
      description={`For ${pet.name}`}
      fields={recordFields(kind, { unit: user.weightUnit, species: pet.species })}
      initial={initial}
      trigger={<Button size="sm"><Plus /> {label ?? 'Add'}</Button>}
      onSubmit={(values) => saveRecord({ data: { kind, petId: pet.id, data: values } })}
    />
  )
}

export function RowActions({ kind, pet, user, id, initial, extra }: { kind: RecordKind; pet: PetDetail; user: SessionUser; id: string; initial: Values; extra?: ReactNode }) {
  return (
    <div className="no-print inline-flex items-center gap-0.5">
      {extra}
      <RecordDialog
        title={`Edit ${NOUN[kind]}`}
        description={`For ${pet.name}`}
        fields={recordFields(kind, { unit: user.weightUnit, species: pet.species })}
        initial={initial}
        trigger={<Button size="icon" variant="ghost" aria-label={`Edit ${NOUN[kind]}`} title="Edit"><Pencil /></Button>}
        onSubmit={(values) => saveRecord({ data: { kind, petId: pet.id, id, data: values } })}
      />
      <DeleteButton kind={kind} id={id} noun={NOUN[kind]} />
    </div>
  )
}

export function DeleteButton({ kind, id, noun }: { kind: RecordKind | 'document'; id: string; noun: string }) {
  const router = useRouter()
  return (
    <Button
      size="icon"
      variant="ghost"
      aria-label={`Delete ${noun}`}
      title="Delete"
      className="text-muted-foreground hover:text-bad"
      onClick={async () => {
        if (!window.confirm(`Delete this ${noun}? This cannot be undone.`)) return
        try {
          await deleteRecord({ data: { kind, id } })
          await router.invalidate()
        } catch (err) {
          window.alert(errorMessage(err))
        }
      }}
    >
      <Trash2 />
    </Button>
  )
}

export function DueBadge({ state }: { state: DueState }) {
  switch (state) {
    case 'overdue': return <Badge tone="bad">Overdue</Badge>
    case 'soon': return <Badge tone="warn">Due soon</Badge>
    case 'current': return <Badge tone="ok">Current</Badge>
    default: return <Badge>No due date</Badge>
  }
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children || <span className="text-muted-foreground">Not recorded</span>}</dd>
    </div>
  )
}

export function DeleteButtonPlain({ noun, onDelete }: { noun: string; onDelete: () => Promise<unknown> }) {
  const router = useRouter()
  return (
    <Button
      size="icon" variant="ghost" aria-label={`Delete ${noun}`} title="Delete" className="text-muted-foreground hover:text-bad"
      onClick={async () => {
        if (!window.confirm(`Delete ${noun}? This cannot be undone.`)) return
        try { await onDelete(); await router.invalidate() } catch (err) { window.alert(errorMessage(err)) }
      }}
    >
      <Trash2 />
    </Button>
  )
}
