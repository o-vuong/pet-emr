import * as React from 'react'
import { cn } from '~/lib/utils'

export function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className={cn('w-full min-w-[520px] border-collapse text-sm', className)} {...props} />
    </div>
  )
}
export function Th({ className, ...props }: React.ComponentProps<'th'>) {
  return <th className={cn('border-b border-border px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground', className)} {...props} />
}
export function Td({ className, ...props }: React.ComponentProps<'td'>) {
  return <td className={cn('border-b border-border px-2 py-2 align-top last:text-right', className)} {...props} />
}
