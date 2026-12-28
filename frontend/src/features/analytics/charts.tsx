import * as React from 'react'
import { Link } from 'react-router'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CHART, SERIES } from '@/lib/chart-theme'
import { cn } from '@/lib/utils'
import type { BreakdownRow, TrendBucket } from '@/types'

/** A chart that can always be read as a table instead. */
export function ChartPanel({ title, description, chart, table, className }: { title: string; description?: string; chart: React.ReactNode; table: React.ReactNode; className?: string }) {
  const id = React.useId()
  const [view, setView] = React.useState<'chart' | 'table'>('chart')
  return (
    <Panel aria-labelledby={id} className={cn('min-w-0', className)}>
      <PanelHeader
        id={id}
        title={title}
        description={description}
        actions={
          <div role="group" aria-label={`View ${title.toLowerCase()} as`} className="no-print flex overflow-hidden rounded-md border border-line-strong">
            {(['chart', 'table'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cn('h-7 px-2.5 text-xs font-semibold focus-visible:-outline-offset-2', view === v ? 'bg-steel-800 text-white' : 'bg-surface text-ink-muted hover:bg-surface-sunken')}
              >
                {v === 'chart' ? 'Chart' : 'Table'}
              </button>
            ))}
          </div>
        }
      />
      {view === 'chart' ? <PanelBody>{chart}</PanelBody> : table}
    </Panel>
  )
}

export function DataTable({ head, rows, caption }: { head: string[]; rows: (string | number)[][]; caption: string }) {
  return (
    <Table>
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow>
          {head.map((h, i) => (
            <TableHead key={h} className={i ? 'text-right' : ''}>
              {h}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r[0]}>
            {r.map((c, i) => (
              <TableCell key={i} className={cn('py-2', i ? 'text-right' : 'font-medium')}>
                {c}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  )
}

interface TipProps {
  active?: boolean
  label?: React.ReactNode
  payload?: readonly { name?: unknown; value?: unknown; color?: string }[]
}

function ChartTooltip({ active, label, payload, unit = '' }: TipProps & { unit?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-line-strong bg-surface px-3 py-2 text-[13px] shadow-float">
      <p className="mb-1 font-semibold">{label}</p>
      {payload.map((p) => (
        <p key={String(p.name)} className="flex items-center gap-2 tabular">
          <span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: p.color }} />
          <span className="text-ink-muted">{String(p.name)}</span>
          <span className="ml-auto pl-3 font-semibold">
            {String(p.value)}
            {unit}
          </span>
        </p>
      ))}
    </div>
  )
}

const axis = { tick: { fill: CHART.tick, fontSize: 12, fontFamily: CHART.font }, tickLine: false } as const

export function TrendPanel({ data, title, description, className }: { data: TrendBucket[]; title: string; description?: string; className?: string }) {
  return (
    <ChartPanel
      title={title}
      description={description}
      className={className}
      chart={
        <>
          <Legend
            items={[
              { label: 'Submitted', color: SERIES[1] },
              { label: 'Resolved', color: SERIES[2] },
            ]}
          />
          <div className="h-60" role="img" aria-label={`${title}. ${data.map((d) => `${d.label}: ${d.submitted} submitted, ${d.resolved} resolved`).join('; ')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barGap={2} margin={{ top: 4, right: 0, bottom: 0, left: -26 }} accessibilityLayer={false}>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="label" {...axis} axisLine={{ stroke: CHART.axis }} minTickGap={16} />
                <YAxis allowDecimals={false} {...axis} axisLine={false} />
                <Tooltip cursor={{ fill: CHART.cursor }} content={(p) => <ChartTooltip {...(p as unknown as TipProps)} />} />
                <Bar dataKey="submitted" name="Submitted" fill={SERIES[1]} maxBarSize={22} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="resolved" name="Resolved" fill={SERIES[2]} maxBarSize={22} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      }
      table={<DataTable caption={title} head={['Period', 'Submitted', 'Resolved']} rows={data.map((d) => [d.label, d.submitted, d.resolved])} />}
    />
  )
}

export function ResolutionTimePanel({ data, className }: { data: TrendBucket[]; className?: string }) {
  const title = 'Average days to resolve'
  return (
    <ChartPanel
      title={title}
      description="For grievances resolved in each period"
      className={className}
      chart={
        data.some((d) => d.avgDays !== null) ? (
          <div className="h-60" role="img" aria-label={`${title}. ${data.map((d) => `${d.label}: ${d.avgDays ?? 'none resolved'}`).join('; ')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: -26 }} accessibilityLayer={false}>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="label" {...axis} axisLine={{ stroke: CHART.axis }} minTickGap={16} />
                <YAxis {...axis} axisLine={false} domain={[0, 'auto']} />
                <Tooltip cursor={{ stroke: CHART.axis }} content={(p) => <ChartTooltip {...(p as unknown as TipProps)} unit=" days" />} />
                <Line dataKey="avgDays" name="Average" stroke={SERIES[1]} strokeWidth={2} dot={{ r: 4, fill: SERIES[1], strokeWidth: 0 }} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-10 text-center text-ink-subtle">Nothing was resolved in this period.</p>
        )
      }
      table={<DataTable caption={title} head={['Period', 'Average days', 'Resolved']} rows={data.map((d) => [d.label, d.avgDays ?? 'None', d.resolved])} />}
    />
  )
}

export interface BarRow {
  label: React.ReactNode
  key: string
  value: number
  to?: string
}

/** Horizontal bars with the value at the end. One measure, one colour. */
export function BarList({ rows, label }: { rows: BarRow[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul aria-label={label} className="grid grid-cols-[fit-content(60%)_1fr_auto] gap-x-3 gap-y-0.5">
      {rows.map((r) => {
        const body = (
          <>
            <span className="truncate text-[13px]">{r.label}</span>
            <span aria-hidden className="h-2.5">
              {r.value > 0 && <span className="block h-full rounded-r-[4px] bg-primary" style={{ width: `${(r.value / max) * 100}%` }} />}
            </span>
            <span className="text-right text-[13px] font-semibold tabular">{r.value}</span>
          </>
        )
        const cls = 'col-span-3 grid grid-cols-subgrid items-center rounded-sm px-1.5 py-1.5'
        return <li key={r.key} className="contents">{r.to ? <Link to={r.to} className={cn(cls, 'hover:bg-primary-soft/60')}>{body}</Link> : <div className={cls}>{body}</div>}</li>
      })}
    </ul>
  )
}

const FINISHED = '#a8b0be'

/** Total per group, with the open part picked out. */
export function BreakdownPanel({ title, description, rows, noun, linkFor, className }: { title: string; description?: string; rows: BreakdownRow[]; noun: string; linkFor?: (r: BreakdownRow) => string | undefined; className?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.total))
  return (
    <ChartPanel
      title={title}
      description={description}
      className={className}
      chart={
        rows.length ? (
          <>
            <Legend
              items={[
                { label: 'Open', color: SERIES[1] },
                { label: 'Finished', color: FINISHED },
              ]}
            />
            <ul className="grid grid-cols-[fit-content(45%)_1fr_auto] gap-x-3 gap-y-0.5">
              {rows.map((r) => {
                const to = linkFor?.(r)
                const done = r.total - r.open
                const body = (
                  <>
                    <span className="truncate text-[13px]" title={r.name}>
                      {r.name}
                    </span>
                    <span aria-hidden className="flex h-2.5 gap-0.5">
                      {r.open > 0 && <span className={done ? '' : 'rounded-r-[4px]'} style={{ width: `${(r.open / max) * 100}%`, background: SERIES[1] }} />}
                      {done > 0 && <span className="rounded-r-[4px]" style={{ width: `${(done / max) * 100}%`, background: FINISHED }} />}
                    </span>
                    <span className="text-right text-[13px] whitespace-nowrap tabular">
                      <span className="font-semibold">{r.total}</span>
                      <span className="text-ink-subtle">, {r.open} open</span>
                    </span>
                  </>
                )
                const cls = 'col-span-3 grid grid-cols-subgrid items-center rounded-sm px-1.5 py-1.5'
                return <li key={r.id} className="contents">{to ? <Link to={to} className={cn(cls, 'hover:bg-primary-soft/60')}>{body}</Link> : <div className={cls}>{body}</div>}</li>
              })}
            </ul>
          </>
        ) : (
          <p className="py-10 text-center text-ink-subtle">No grievances in this period.</p>
        )
      }
      table={
        <DataTable
          caption={title}
          head={[noun, 'Total', 'Open', 'Overdue', 'Resolved', 'Rejected']}
          rows={rows.map((r) => [r.name, r.total, r.open, r.overdue, r.resolved, r.rejected])}
        />
      }
    />
  )
}
