import { Download, Printer } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { MetricTiles } from '@/components/metric-tiles'
import { Notice } from '@/components/notice'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useCategories, useDepartments, useReport } from '@/hooks/queries'
import { downloadCsv } from '@/lib/csv'
import { formatDate, toISODate } from '@/lib/format'
import { PRIORITY_LABEL, STATUS_LABEL } from '@/lib/lifecycle'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'
import { GRIEVANCE_STATUSES, PRIORITIES, type BreakdownRow, type Report } from '@/types'
import { BarList, BreakdownPanel, ChartPanel, DataTable, ResolutionTimePanel, TrendPanel } from './charts'

const PRESETS = { '30': 'Last 30 days', '90': 'Last 90 days', '180': 'Last 6 months', custom: 'Custom dates' } as const
type Preset = keyof typeof PRESETS

function lastDays(n: number) {
  const now = new Date()
  return { from: toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n + 1)), to: toISODate(now) }
}

function exportCsv(r: Report) {
  const section = (title: string, rows: BreakdownRow[]) => [
    [],
    [title, 'Total', 'Open', 'Overdue', 'Resolved', 'Rejected'],
    ...rows.map((b) => [b.name, b.total, b.open, b.overdue, b.resolved, b.rejected]),
  ]
  downloadCsv(`grievance-report-${r.params.from}-to-${r.params.to}.csv`, [
    ['Aparna Grievance Management System: demonstration report, fictional data'],
    ['From', r.params.from, 'To', r.params.to],
    ['Submitted', r.totals.total],
    ['Open', r.totals.open],
    ['Overdue', r.totals.overdue],
    ['Resolved or closed', r.totals.resolved],
    ['Average days to resolve', r.avgResolutionDays],
    ['Resolved on time', r.onTimeRate === null ? null : `${Math.round(r.onTimeRate * 100)}%`],
    [],
    ['Status', 'Grievances'],
    ...GRIEVANCE_STATUSES.map((s) => [STATUS_LABEL[s], r.totals.byStatus[s]]),
    [],
    ['Priority', 'Grievances'],
    ...PRIORITIES.map((p) => [PRIORITY_LABEL[p], r.byPriority[p]]),
    ...section('Department', r.byDepartment),
    ...section('Category', r.byCategory),
    ...section('Location', r.byLocation),
    ...section('Handler', r.byHandler),
    [],
    ['Period starting', 'Submitted', 'Resolved', 'Average days'],
    ...r.trend.map((t) => [t.period, t.submitted, t.resolved, t.avgDays]),
  ])
}

export function AnalyticsPage() {
  const [preset, setPreset] = useState<Preset>('180')
  const [range, setRange] = useState(() => lastDays(180))
  const [departmentId, setDepartment] = useState('all')
  const [categoryId, setCategory] = useState('all')
  const departments = useDepartments()
  const categories = useCategories()
  const [today] = useState(() => toISODate(new Date()))

  const { data: r, error, isPlaceholderData } = useReport({ ...range, departmentId, categoryId })

  // A cleared or reversed date keeps the last valid report on screen.
  const setDate = (key: 'from' | 'to', value: string) => {
    if (!value || value > today) return
    setRange((prev) => {
      const next = { ...prev, [key]: value }
      return next.from > next.to ? { from: value, to: value } : next
    })
  }

  return (
    <>
      <PageHeader
        title="Analytics and reports"
        description="Calculated from the grievance records in this demo."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Analytics and reports' }]}
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer /> Print
            </Button>
            <Button disabled={!r} onClick={() => r && exportCsv(r)}>
              <Download /> Export CSV
            </Button>
          </>
        }
      />
      <Panel aria-label="Report filters" className="no-print mb-5 flex flex-wrap items-end gap-3 px-5 py-4">
        <Filter
          id="period"
          label="Period"
          value={preset}
          onChange={(v) => {
            setPreset(v as Preset)
            if (v !== 'custom') setRange(lastDays(Number(v)))
          }}
          options={Object.entries(PRESETS)}
        />
        {preset === 'custom' && (
          <>
            <Field id="from" label="From" className="w-full sm:w-40">
              <Input id="from" type="date" max={today} value={range.from} onChange={(e) => setDate('from', e.target.value)} />
            </Field>
            <Field id="to" label="To" className="w-full sm:w-40">
              <Input id="to" type="date" max={today} value={range.to} onChange={(e) => setDate('to', e.target.value)} />
            </Field>
          </>
        )}
        <Filter id="dep" label="Department" value={departmentId} onChange={setDepartment} options={[['all', 'All departments'], ...(departments.data?.map((d): [string, string] => [d.id, d.name]) ?? [])]} />
        <Filter id="cat" label="Category" value={categoryId} onChange={setCategory} options={[['all', 'All categories'], ...(categories.data?.map((c): [string, string] => [c.id, c.name]) ?? [])]} />
      </Panel>

      {error && (
        <Notice tone="danger" role="alert" className="mb-5">
          The report could not be loaded. {errorMessage(error)}
        </Notice>
      )}
      {!r ? (
        !error && <Skeleton className="h-96" />
      ) : (
        <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')} aria-busy={isPlaceholderData}>
          <p className="mb-2.5 text-[13px] text-ink-muted">
            Grievances submitted from {formatDate(`${r.params.from}T00:00:00`)} to {formatDate(`${r.params.to}T00:00:00`)}
          </p>
          <MetricTiles
            label="Report summary"
            items={[
              { label: 'Submitted', value: r.totals.total, note: 'In this period' },
              { label: 'Still open', value: r.totals.open, note: `${r.totals.overdue} past the target date` },
              { label: 'Average days to resolve', value: r.avgResolutionDays ?? 'None', note: `${r.totals.resolved} resolved or closed` },
              { label: 'Resolved on time', value: r.onTimeRate === null ? 'None' : `${Math.round(r.onTimeRate * 100)}%`, note: 'Within the target for the priority' },
            ]}
          />
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <TrendPanel data={r.trend} title="Submitted and resolved" description="Counted on the date each happened" />
            <ResolutionTimePanel data={r.trend} />
            <ChartPanel
              title="Status"
              chart={<BarList label="Grievances by status" rows={GRIEVANCE_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], value: r.totals.byStatus[s] }))} />}
              table={<DataTable caption="Grievances by status" head={['Status', 'Grievances']} rows={GRIEVANCE_STATUSES.map((s) => [STATUS_LABEL[s], r.totals.byStatus[s]])} />}
            />
            <ChartPanel
              title="Priority"
              chart={<BarList label="Grievances by priority" rows={[...PRIORITIES].reverse().map((p) => ({ key: p, label: PRIORITY_LABEL[p], value: r.byPriority[p] }))} />}
              table={<DataTable caption="Grievances by priority" head={['Priority', 'Grievances']} rows={[...PRIORITIES].reverse().map((p) => [PRIORITY_LABEL[p], r.byPriority[p]])} />}
            />
            <BreakdownPanel title="Departments" noun="Department" rows={r.byDepartment} />
            <BreakdownPanel title="Categories" noun="Category" rows={r.byCategory} />
            <BreakdownPanel title="Locations" noun="Location" rows={r.byLocation} />
            <BreakdownPanel title="Handlers" noun="Handler" rows={r.byHandler} />
          </div>
        </div>
      )}
    </>
  )
}

function Filter({ id, label, value, onChange, options }: { id: string; label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Field id={id} label={label} className="w-full sm:w-52">
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
