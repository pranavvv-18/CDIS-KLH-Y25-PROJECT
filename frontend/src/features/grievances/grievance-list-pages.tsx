import { FilePlus2, Inbox, SearchX } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'
import { GrievanceTable, type ColumnKey } from '@/components/grievances/grievance-table'
import { Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Pagination } from '@/components/ui/pagination'
import { Panel } from '@/components/ui/panel'
import { useGrievances, useMyTotals } from '@/hooks/queries'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'
import type { SortDirection, SortField, StatusFilter } from '@/types'
import { AssignButton } from './assign-dialog'
import { GrievanceFilters, type FilterKey } from './grievance-filters'
import { toListParams, useListState, type ListState } from './use-list-state'

type Tab = { label: string; count?: number; status: StatusFilter; overdue?: boolean }

function GrievanceList({
  columns,
  wideOnly,
  filters,
  searchPlaceholder,
  caption,
  tabs,
  empty,
  defaultSort,
  assignable,
}: {
  columns: ColumnKey[]
  wideOnly?: ColumnKey[]
  filters: FilterKey[]
  searchPlaceholder: string
  caption: string
  tabs?: Tab[]
  empty: React.ReactNode
  defaultSort?: [SortField, SortDirection]
  assignable?: boolean
}) {
  const { state, update, toggleSort, filtersActive, clear } = useListState(...(defaultSort ?? ['createdAt', 'desc']))
  const query = useGrievances(toListParams(state))

  return (
    <Panel>
      {tabs && <QuickTabs tabs={tabs} state={state} update={update} />}
      <GrievanceFilters state={state} update={update} clear={clear} filtersActive={filtersActive} show={filters} searchPlaceholder={searchPlaceholder} />
      {query.error ? (
        <Notice tone="danger" role="alert" className="m-5">
          The list could not be loaded. {errorMessage(query.error)}
        </Notice>
      ) : (
        <GrievanceTable
          rows={query.data?.items}
          columns={columns}
          wideOnly={wideOnly}
          caption={caption}
          fetching={query.isPlaceholderData}
          sort={{ field: state.sort, dir: state.dir, onToggle: toggleSort }}
          unassigned={assignable ? (row) => <AssignButton grievance={row} /> : undefined}
          empty={
            filtersActive ? (
              <EmptyState
                icon={SearchX}
                title="No grievances match these filters"
                description="Try fewer filters or a different search word."
                action={
                  <Button variant="secondary" onClick={clear}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              empty
            )
          }
        />
      )}
      {!!query.data?.total && <Pagination {...query.data} onPageChange={(page) => update({ page })} />}
    </Panel>
  )
}

/** One-click views over the same list. They set the status filter below, nothing more. */
function QuickTabs({ tabs, state, update }: { tabs: Tab[]; state: ListState; update: (p: Partial<ListState>) => void }) {
  return (
    <div role="group" aria-label="Quick views" className="flex gap-1 overflow-x-auto border-b border-line px-4">
      {tabs.map((t) => {
        const active = state.status === t.status && state.overdue === !!t.overdue
        return (
          <button
            key={t.label}
            type="button"
            aria-pressed={active}
            onClick={() => update({ status: t.status, overdue: !!t.overdue })}
            className={cn(
              'h-11 shrink-0 border-b-2 px-2.5 font-semibold whitespace-nowrap transition-colors focus-visible:-outline-offset-2',
              active ? 'border-primary text-primary' : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {t.label} {t.count !== undefined && <span className="ml-0.5 font-normal tabular">{t.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

const newGrievance = (
  <Button asChild>
    <Link to="/employee/grievances/new">
      <FilePlus2 /> Submit a grievance
    </Link>
  </Button>
)

export function MyGrievancesPage() {
  const { data: t } = useMyTotals()
  return (
    <>
      <PageHeader title="My grievances" description="Only you, your handler and administrators can see these." breadcrumbs={[{ label: 'Dashboard', to: '/employee' }, { label: 'My grievances' }]} actions={newGrievance} />
      <GrievanceList
        caption="Grievances you submitted"
        columns={['reference', 'title', 'priority', 'handler', 'status', 'createdAt', 'updatedAt']}
        filters={['status', 'priority', 'category']}
        searchPlaceholder="Search by ID, title or category"
        tabs={[
          { label: 'All', status: 'all', count: t?.total },
          { label: 'Open', status: 'open', count: t?.open },
          { label: 'Needs your response', status: 'PENDING_EMPLOYEE', count: t?.pendingEmployee },
          { label: 'Resolved or closed', status: 'completed', count: t?.resolved },
          { label: 'Rejected', status: 'REJECTED', count: t?.rejected },
        ]}
        empty={<EmptyState icon={Inbox} title="You have not submitted a grievance" description="When you do, you can follow every step of it here." action={newGrievance} />}
      />
    </>
  )
}

export function HandlerGrievancesPage() {
  const { data: t } = useMyTotals()
  return (
    <>
      <PageHeader title="Assigned grievances" description="Grievances an administrator has assigned to you." breadcrumbs={[{ label: 'Dashboard', to: '/handler' }, { label: 'Assigned grievances' }]} />
      <GrievanceList
        caption="Grievances assigned to you"
        columns={['reference', 'title', 'employee', 'priority', 'status', 'due', 'updatedAt']}
        filters={['status', 'priority', 'category', 'department', 'overdue']}
        searchPlaceholder="Search by ID, title or employee"
        tabs={[
          { label: 'All', status: 'all', count: t?.total },
          { label: 'Open', status: 'open', count: t?.open },
          { label: 'New', status: 'ASSIGNED', count: t?.byStatus.ASSIGNED },
          { label: 'In progress', status: 'IN_PROGRESS', count: t?.byStatus.IN_PROGRESS },
          { label: 'Awaiting employee', status: 'PENDING_EMPLOYEE', count: t?.pendingEmployee },
          { label: 'Escalated', status: 'ESCALATED', count: t?.escalated },
          { label: 'Overdue', status: 'open', overdue: true, count: t?.overdue },
          { label: 'Completed', status: 'completed', count: t?.resolved },
        ]}
        empty={<EmptyState icon={Inbox} title="Nothing is assigned to you" description="New assignments appear here and in your notifications." />}
      />
    </>
  )
}

export function AdminGrievancesPage() {
  const { data: t } = useMyTotals()
  return (
    <>
      <PageHeader title="All grievances" description="Every grievance submitted across the organisation." breadcrumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'All grievances' }]} />
      <GrievanceList
        caption="All grievances"
        columns={['reference', 'title', 'employee', 'department', 'priority', 'handler', 'status', 'due', 'createdAt']}
        wideOnly={['department', 'createdAt']}
        filters={['status', 'priority', 'category', 'department', 'location', 'handler', 'overdue']}
        searchPlaceholder="Search by ID, title, employee or handler"
        assignable
        tabs={[
          { label: 'All', status: 'all', count: t?.total },
          { label: 'Open', status: 'open', count: t?.open },
          { label: 'Awaiting assignment', status: 'awaiting_assignment', count: t?.unassigned },
          { label: 'Escalated', status: 'ESCALATED', count: t?.escalated },
          { label: 'Overdue', status: 'open', overdue: true, count: t?.overdue },
          { label: 'Resolved or closed', status: 'completed', count: t?.resolved },
          { label: 'Rejected', status: 'REJECTED', count: t?.rejected },
        ]}
        empty={<EmptyState icon={Inbox} title="No grievances yet" description="Submitted grievances appear here." />}
      />
    </>
  )
}
