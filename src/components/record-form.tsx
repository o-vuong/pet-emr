import { useState, type FormEvent, type ReactNode } from 'react'
import { useRouter } from '@tanstack/react-router'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogTrigger } from './ui/dialog'
import { Field, FormError, Input, NativeSelect, Textarea } from './ui/form'
import { errorMessage } from './auth-form'
import type { Option } from '~/lib/labels'
import { cn } from '~/lib/utils'

export type FieldDef = {
  name: string
  label: string
  type?: 'text' | 'date' | 'number' | 'select' | 'textarea' | 'checkbox'
  options?: Option[]
  required?: boolean
  placeholder?: string
  hint?: string
  step?: string
  full?: boolean
  list?: string[]
}

export type Values = Record<string, string | number | boolean | null | undefined>

/** Turns a form into a plain object. Unchecked checkboxes become 'false'. */
export function formValues(form: HTMLFormElement, fields: FieldDef[]): Record<string, string> {
  const fd = new FormData(form)
  const out: Record<string, string> = {}
  for (const f of fields) out[f.name] = f.type === 'checkbox' ? String(fd.get(f.name) === 'on') : String(fd.get(f.name) ?? '')
  return out
}

export function Fields({ fields, initial, idPrefix }: { fields: FieldDef[]; initial?: Values; idPrefix: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const id = `${idPrefix}-${f.name}`
        const v = initial?.[f.name]
        const def = v == null ? '' : String(v)
        if (f.type === 'checkbox') {
          return (
            <label key={f.name} htmlFor={id} className={cn('flex items-center gap-2 text-sm', f.full && 'sm:col-span-2')}>
              <input id={id} name={f.name} type="checkbox" defaultChecked={v === true} className="size-4 accent-[var(--primary)]" />
              {f.label}
            </label>
          )
        }
        return (
          <Field key={f.name} label={f.required ? f.label : `${f.label} (optional)`} hint={f.hint} htmlFor={id} className={cn((f.full || f.type === 'textarea') && 'sm:col-span-2')}>
            {f.type === 'select' ? (
              <NativeSelect id={id} name={f.name} defaultValue={def} required={f.required}>
                {!f.required ? <option value="">Not set</option> : null}
                {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </NativeSelect>
            ) : f.type === 'textarea' ? (
              <Textarea id={id} name={f.name} defaultValue={def} placeholder={f.placeholder} required={f.required} />
            ) : (
              <>
                <Input
                  id={id}
                  name={f.name}
                  type={f.type ?? 'text'}
                  step={f.step}
                  defaultValue={def}
                  placeholder={f.placeholder}
                  required={f.required}
                  list={f.list ? `${id}-list` : undefined}
                />
                {f.list ? <datalist id={`${id}-list`}>{f.list.map((x) => <option key={x} value={x} />)}</datalist> : null}
              </>
            )}
          </Field>
        )
      })}
    </div>
  )
}

/** Dialog with a config-driven form. `onSubmit` gets the raw values; errors show inline. */
export function RecordDialog({
  title, description, fields, initial, trigger, onSubmit, submitLabel = 'Save',
}: {
  title: string
  description?: string
  fields: FieldDef[]
  initial?: Values
  trigger: ReactNode
  onSubmit: (values: Record<string, string>) => Promise<unknown>
  submitLabel?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    setError(null)
    try {
      await onSubmit(formValues(e.currentTarget, fields))
      await router.invalidate()
      setOpen(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setError(null) }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description}>
        <form onSubmit={handle} className="grid gap-4">
          <Fields fields={fields} initial={initial} idPrefix={title.replace(/\W+/g, '-').toLowerCase()} />
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? 'Saving...' : submitLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
