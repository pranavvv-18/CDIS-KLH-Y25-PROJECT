import { CircleCheck, X } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { GrievanceTable } from '@/components/grievances/grievance-table'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Pagination } from '@/components/ui/pagination'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AssignButton } from '@/features/grievances/assign-dialog'
import { useGrievances, useMyTotals, useWorkload } from '@/hooks/queries'
import { cn, pluralize } from '@/lib/utils'
import type { HandlerWorkload } from '@/types'

export function AssignmentsPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'workload' ? 'workload' : 'waiting'
  const totals = useMyTotals()
  return (
    <>
      <PageHeader title="Assignments" description="Give each grievance a handler, and keep the work evenly shared." breadcrumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Assignments' }]} />
      <Panel>
        <Tabs value={tab} onValueChange={(v) => setParams(v === 'workload' ? { tab: v } : {}, { replace: true })}>
          <TabsList className="px-4 pt-1">
            <TabsTrigger value="waiting">
              Awaiting assignment <span className="font-normal tabular">{totals.data?.unassigned}</span>
            </TabsTrigger>
            <TabsTrigger value="workload">Handler workload</TabsTrigger>
          </TabsList>
          <TabsContent value="waiting">
            <Waiting />
          </TabsContent>
          <TabsContent value="workload">
            <Workload selected={params.get('handler')} onSelect={(id) => setParams(id ? { tab: 'workload', handler: id } : { tab: 'workload' }, { replace: true })} />
          </TabsContent>
        </Tabs>
      </Panel>
    </>
  )
}

function Waiting() {
  const [page, setPage] = useState(1)
  const q = useGrievances({ status: 'awaiting_assignment', sort: 'dueAt', direction: 'asc', page, pageSize: 10 })
  return (
    <>
      <GrievanceTable
        rows={q.data?.items}
        fetching={q.isPlaceholderData}
        caption="Grievances awaiting assignment"
        columns={['reference', 'title', 'employee', 'department', 'priority', 'status', 'due']}
        wideOnly={['department']}
        rowActions={(row) => <AssignButton grievance={row} />}
        empty={<EmptyState icon={CircleCheck} title="Every grievance has a handler" description="New submissions appear here until they are assigned." />}
      />
      {!!q.data?.total && <Pagination {...q.data} onPageChange={setPage} />}
    </>
  )
}

const FIGURES: { key: keyof Pick<HandlerWorkload, 'open' | 'newlyAssigned' | 'inProgress' | 'pendingEmployee' | 'escalated' | 'overdue' | 'completed'>; label: string }[] = [
  { key: 'open', label: 'Open' },
  { key: 'newlyAssigned', label: 'New' },
  { key: 'inProgress', label: 'In progress' },
  { key: 'pendingEmployee', label: 'Awaiting employee' },
  { key: 'escalated', label: 'Escalated' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
]

function Workload({ selected, onSelect }: { selected: string | null; onSelect: (id: string | null) => void }) {
  const { data } = useWorkload()
  if (!data) return <Skeleton className="m-5 h-72" />
  const current = data.find((w) => w.handler.id === selected)
  const max = Math.max(1, ...data.map((w) => w.open))
  return (
    <>
      <Table>
        <caption className="sr-only">Workload per handler</caption>
        <TableHeader>
          <TableRow>
            <TableHead>Handler</TableHead>
            {FIGURES.map((f) => (
              <TableHead key={f.key} className={f.key === 'open' ? 'min-w-40' : 'text-right'}>
                {f.label}
              </TableHead>
            ))}
            <TableHead className="max-lg:sticky max-lg:right-0 max-lg:bg-surface-sunken">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((w) => (
            <TableRow key={w.handler.id} className={cn(selected === w.handler.id && 'bg-primary-soft/60')}>
              <TableCell className="whitespace-nowrap">
                <span className="block font-semibold">
                  {w.handler.fullName}
                  {!w.isActive && <span className="ml-2 text-xs font-normal text-ink-subtle">Inactive</span>}
                </span>
                <span className="block text-[13px] text-ink-subtle">{w.handler.department.name}</span>
              </TableCell>
              {FIGURES.map((f) =>
                f.key === 'open' ? (
                  <TableCell key={f.key}>
                    <span className="flex items-center gap-2.5">
                      <span className="w-5 text-right font-semibold">{w.open}</span>
                      <span aria-hidden className="h-2.5 flex-1">
                        {w.open > 0 && <span className="block h-full rounded-r-[4px] bg-primary" style={{ width: `${(w.open / max) * 100}%` }} />}
                      </span>
                    </span>
                  </TableCell>
                ) : (
                  <TableCell key={f.key} className={cn('text-right', w[f.key] === 0 ? 'text-ink-subtle' : f.key === 'overdue' && 'font-semibold text-danger')}>
                    {w[f.key]}
                  </TableCell>
                ),
              )}
              <TableCell className="text-right max-lg:sticky max-lg:right-0 max-lg:bg-surface max-lg:shadow-[inset_0_-1px_0_var(--color-line)]">
                <Button size="sm" variant="secondary" disabled={!w.open} aria-label={`Show open grievances for ${w.handler.fullName}`} onClick={() => onSelect(w.handler.id)}>
                  Show
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {current && <HandlerQueue key={current.handler.id} w={current} onClose={() => onSelect(null)} />}
    </>
  )
}

/** One handler's open grievances, for moving work to someone else. */
function HandlerQueue({ w, onClose }: { w: HandlerWorkload; onClose: () => void }) {
  const [page, setPage] = useState(1)
  // The list opens below a long table, so bring it into view.
  const reveal = useCallback((el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' }), [])
  const q = useGrievances({ status: 'open', handlerId: w.handler.id, sort: 'dueAt', direction: 'asc', page, pageSize: 10 })
  return (
    <section ref={reveal} aria-labelledby="queue-h" className="border-t-2 border-t-primary">
      <PanelHeader
        id="queue-h"
        title={`${w.handler.fullName}: ${pluralize(w.open, 'open grievance')}`}
        actions={
          <>
            <Button asChild size="sm" variant="ghost">
              <Link to={`/admin/grievances?handler=${w.handler.id}`}>View all</Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose}>
              <X /> Close
            </Button>
          </>
        }
      />
      <GrievanceTable
        rows={q.data?.items}
        fetching={q.isPlaceholderData}
        caption={`Open grievances with ${w.handler.fullName}`}
        columns={['reference', 'title', 'priority', 'status', 'due']}
        rowActions={(row) => <AssignButton grievance={row} />}
        empty={<EmptyState icon={CircleCheck} title="No open grievances" />}
      />
      {!!q.data?.total && <Pagination {...q.data} onPageChange={setPage} />}
    </section>
  )
}
