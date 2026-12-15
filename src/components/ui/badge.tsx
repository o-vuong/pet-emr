import * as React from 'react'
import { cn } from '~/lib/utils'

const tones = {
  ok: 'bg-ok-bg text-ok',
  warn: 'bg-warn-bg text-warn',
  bad: 'bg-bad-bg text-bad',
  muted: 'bg-muted text-muted-foreground',
} as const

export type Tone = keyof typeof tones

export function Badge({ tone = 'muted', className, ...props }: React.ComponentProps<'span'> & { tone?: Tone }) {
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', tones[tone], className)} {...props} />
}
