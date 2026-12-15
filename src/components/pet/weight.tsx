import { Card, CardHeader, Empty } from '~/components/ui/card'
import { Table, Td, Th } from '~/components/ui/table'
import { formatDate, toDbDate } from '~/lib/dates'
import { formatWeight, fromKg } from '~/lib/units'
import type { WeightDto, WeightUnit } from '~/lib/types'
import { AddRecord, RowActions, type SectionProps } from './common'

export function WeightChart({ weights, unit }: { weights: WeightDto[]; unit: WeightUnit }) {
  if (weights.length < 2) return <Empty>Add two or more weights to see the trend.</Empty>
  const W = 560, H = 220, L = 48, R = 14, T = 14, B = 30
  const vals = weights.map((w) => fromKg(w.weightKg, unit))
  let mn = Math.min(...vals), mx = Math.max(...vals)
  if (mx - mn < 1) { mn -= 0.5; mx += 0.5 }
  const pad = (mx - mn) * 0.1
  mn -= pad; mx += pad
  const t0 = toDbDate(weights[0]!.date).getTime()
  const t1 = toDbDate(weights.at(-1)!.date).getTime()
  const span = t1 - t0 || 1
  const x = (d: string) => L + ((toDbDate(d).getTime() - t0) / span) * (W - L - R)
  const y = (v: number) => T + (1 - (v - mn) / (mx - mn)) * (H - T - B)
  const pts = weights.map((w, i) => ({ cx: x(w.date), cy: y(vals[i]!), w, v: vals[i]! }))
  const ticks = [mx, (mx + mn) / 2, mn]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Weight over time">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--border)" />
          <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="13" fill="var(--muted-foreground)">{t.toFixed(1)}</text>
        </g>
      ))}
      <text x={L} y={H - 8} fontSize="13" fill="var(--muted-foreground)">{formatDate(weights[0]!.date)}</text>
      <text x={W - R} y={H - 8} fontSize="13" textAnchor="end" fill="var(--muted-foreground)">{formatDate(weights.at(-1)!.date)}</text>
      <polyline fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" points={pts.map((p) => `${p.cx},${p.cy}`).join(' ')} />
      {pts.map((p) => (
        <circle key={p.w.id} cx={p.cx} cy={p.cy} r="4" fill="var(--primary)">
          <title>{`${formatDate(p.w.date)}: ${p.v.toFixed(1)} ${unit === 'KG' ? 'kg' : 'lb'}`}</title>
        </circle>
      ))}
    </svg>
  )
}

export function WeightSection({ pet, user, today }: SectionProps) {
  const ws = pet.weights
  const first = ws[0], last = ws.at(-1)
  const change = first && last && ws.length > 1 ? fromKg(last.weightKg - first.weightKg, user.weightUnit) : null
  return (
    <Card>
      <CardHeader
        title="Weight"
        description={last ? `Latest ${formatWeight(last.weightKg, user.weightUnit)} on ${formatDate(last.date)}${change != null ? `, ${change >= 0 ? 'up' : 'down'} ${Math.abs(change).toFixed(1)} ${user.weightUnit === 'KG' ? 'kg' : 'lb'} since ${formatDate(first!.date)}` : ''}` : undefined}
        action={<AddRecord kind="weight" pet={pet} user={user} initial={{ date: today }} />}
      />
      <WeightChart weights={ws} unit={user.weightUnit} />
      {ws.length ? (
        <div className="mt-4">
          <Table>
            <thead><tr><Th>Date</Th><Th>Weight</Th><Th>Note</Th><Th className="no-print" /></tr></thead>
            <tbody>
              {[...ws].reverse().map((w) => (
                <tr key={w.id}>
                  <Td>{formatDate(w.date)}</Td>
                  <Td>{formatWeight(w.weightKg, user.weightUnit)}</Td>
                  <Td className="text-muted-foreground">{w.notes}</Td>
                  <Td><RowActions kind="weight" pet={pet} user={user} id={w.id} initial={{ date: w.date, value: fromKg(w.weightKg, user.weightUnit).toFixed(1), notes: w.notes }} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : (
        <Empty>No weights recorded yet.</Empty>
      )}
    </Card>
  )
}
