import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import { Download, Eye, FileText, ImageIcon, Star, Upload } from 'lucide-react'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardHeader, Empty } from '~/components/ui/card'
import { Field, FormError, Input, NativeSelect } from '~/components/ui/form'
import { errorMessage } from '~/components/auth-form'
import { formatDate } from '~/lib/dates'
import { DOCUMENT_CATEGORY_LABEL, options } from '~/lib/labels'
import { updateDocument } from '~/server/records.functions'
import { DeleteButton, type SectionProps } from './common'

function size(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function DocumentsSection({ pet, today }: SectionProps) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [filter, setFilter] = useState('')

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    setError(null)
    try {
      const res = await fetch(`/api/pets/${pet.id}/documents`, { method: 'POST', body: new FormData(e.currentTarget) })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        throw new Error(body?.error ?? `Upload failed (${res.status}).`)
      }
      formRef.current?.reset()
      await router.invalidate()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  const docs = filter ? pet.documents.filter((d) => d.category === filter) : pet.documents
  return (
    <div className="grid gap-5">
      <Card className="no-print">
        <CardHeader title="Upload a document" description="Vaccine certificates, invoices, lab reports, X-rays, insurance claims, photos. PDF, images (JPEG, PNG, WebP, GIF, HEIC) or text files, up to 15 MB." />
        <form ref={formRef} onSubmit={upload} className="grid gap-4 sm:grid-cols-2">
          <Field label="File" htmlFor="doc-file" className="sm:col-span-2"><Input id="doc-file" name="file" type="file" required /></Field>
          <Field label="Title (optional)" htmlFor="doc-title" hint="Defaults to the file name."><Input id="doc-title" name="title" /></Field>
          <Field label="Category" htmlFor="doc-cat">
            <NativeSelect id="doc-cat" name="category" defaultValue="OTHER">
              {options(DOCUMENT_CATEGORY_LABEL).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Document date (optional)" htmlFor="doc-date"><Input id="doc-date" name="date" type="date" defaultValue={today} /></Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" name="setAsPhoto" value="true" className="size-4 accent-[var(--primary)]" /> Use as {pet.name}'s profile photo (images only)
          </label>
          <FormError message={error} />
          <div className="flex justify-end sm:col-span-2"><Button type="submit" disabled={pending}><Upload /> {pending ? 'Uploading...' : 'Upload'}</Button></div>
        </form>
      </Card>
      <Card>
        <CardHeader
          title="Documents"
          action={
            <NativeSelect aria-label="Filter by category" value={filter} onChange={(e) => setFilter(e.target.value)} className="w-44">
              <option value="">All categories</option>
              {options(DOCUMENT_CATEGORY_LABEL).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </NativeSelect>
          }
        />
        {docs.length ? (
          <ul className="divide-y divide-border">
            {docs.map((d) => {
              const isImage = d.mimeType.startsWith('image/')
              return (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    {isImage ? (
                      <img src={`/api/documents/${d.id}`} alt="" className="size-10 shrink-0 rounded object-cover" />
                    ) : (
                      <span className="grid size-10 shrink-0 place-items-center rounded bg-muted text-muted-foreground"><FileText className="size-5" /></span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {d.title} {pet.photoDocumentId === d.id ? <Badge tone="ok">Profile photo</Badge> : null}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {DOCUMENT_CATEGORY_LABEL[d.category as keyof typeof DOCUMENT_CATEGORY_LABEL]}{d.date ? `, ${formatDate(d.date)}` : ''}, {d.fileName}, {size(d.sizeBytes)}
                      </p>
                    </div>
                  </div>
                  <div className="no-print flex shrink-0 items-center gap-0.5">
                    <Button asChild size="icon" variant="ghost" title="Open"><a href={`/api/documents/${d.id}`} target="_blank" rel="noreferrer" aria-label={`Open ${d.title}`}><Eye /></a></Button>
                    <Button asChild size="icon" variant="ghost" title="Download"><a href={`/api/documents/${d.id}?download=1`} aria-label={`Download ${d.title}`}><Download /></a></Button>
                    {isImage && pet.photoDocumentId !== d.id ? (
                      <Button size="icon" variant="ghost" title="Use as profile photo" aria-label="Use as profile photo" onClick={async () => { await updateDocument({ data: { id: d.id, setAsPhoto: true } }); await router.invalidate() }}><Star /></Button>
                    ) : null}
                    <DeleteButton kind="document" id={d.id} noun="document" />
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty>{filter ? 'No documents in this category.' : 'No documents yet.'}</Empty>
        )}
      </Card>
      {!pet.photoDocumentId && !pet.documents.some((d) => d.mimeType.startsWith('image/')) ? (
        <p className="no-print flex items-center gap-2 text-sm text-muted-foreground"><ImageIcon className="size-4" /> Upload a photo to show {pet.name} on the dashboard and the emergency card.</p>
      ) : null}
    </div>
  )
}
