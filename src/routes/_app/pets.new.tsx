import { useState, type FormEvent } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { errorMessage } from '~/components/auth-form'
import { petFields } from '~/components/pet-fields'
import { Fields, formValues } from '~/components/record-form'
import { Button } from '~/components/ui/button'
import { Card } from '~/components/ui/card'
import { FormError } from '~/components/ui/form'
import { petSchema } from '~/lib/schemas'
import { listContacts } from '~/server/contacts.functions'
import { savePet } from '~/server/pets.functions'

export const Route = createFileRoute('/_app/pets/new')({
  loader: () => listContacts(),
  head: () => ({ meta: [{ title: 'Add a pet | Pet Health Record' }] }),
  component: NewPet,
})

function NewPet() {
  const contacts = Route.useLoaderData()
  const router = useRouter()
  const fields = petFields(contacts)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    setError(null)
    try {
      const parsed = petSchema.safeParse(formValues(e.currentTarget, fields))
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Check the form.')
      const { id } = await savePet({ data: { data: parsed.data } })
      await router.invalidate()
      await router.navigate({ to: '/pets/$petId', params: { petId: id } })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-semibold">Add a pet</h1>
      <Card>
        <form onSubmit={onSubmit} className="grid gap-4">
          <Fields fields={fields} initial={{ sex: 'UNKNOWN' }} idPrefix="new-pet" />
          <FormError message={error} />
          <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? 'Saving...' : 'Save pet'}</Button></div>
        </form>
      </Card>
    </div>
  )
}
