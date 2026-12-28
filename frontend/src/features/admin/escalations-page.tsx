import { CircleCheck } from 'lucide-react'
import { Link } from 'react-router'
import { DueLabel, PriorityBadge, Reference } from '@/components/grievances/status-badge'
import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { ActionPanel } from '@/features/grievances/action-panel'
import { useGrievance, useGrievances } from '@/hooks/queries'
import { formatDateTime } from '@/lib/format'
import type { GrievanceSummary } from '@/types'

export function EscalationsPage() {
  const { data } = useGrievances({ status: 'ESCALATED', sort: 'dueAt', direction: 'asc', page: 1, pageSize: 100 })
  return (
    <>
      <PageHeader
        title="Escalations"
        description="Handlers raised these because they need a decision above their level. Return each one with a direction, or reassign it."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Escalations' }]}
      />
      {!data ? (
        <Skeleton className="h-64" />
      ) : data.items.length ? (
        <ul className="flex flex-col gap-5">
          {data.items.map((g) => (
            <EscalationItem key={g.id} row={g} />
          ))}
        </ul>
      ) : (
        <Panel>
          <EmptyState icon={CircleCheck} title="No escalations are waiting" description="When a handler escalates a grievance, it appears here for a decision." />
        </Panel>
      )}
    </>
  )
}

function EscalationItem({ row }: { row: GrievanceSummary }) {
  const { data: g } = useGrievance(row.id)
  return (
    <li>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-1 pb-2">
        <div className="min-w-0">
          <Link to={`/admin/grievances/${row.id}`} className="text-[15px] font-semibold hover:text-primary hover:underline">
            {row.title}
          </Link>
          <p className="text-[13px] text-ink-muted">
            <Reference value={row.reference} /> in {row.department.name}
            {g?.escalation && `. Raised by ${g.escalation.raisedBy.fullName}, ${formatDateTime(g.escalation.raisedAt)}`}
          </p>
        </div>
        <span className="flex items-center gap-4">
          <PriorityBadge priority={row.priority} />
          <DueLabel row={row} />
        </span>
      </div>
      {g ? <ActionPanel grievance={g} /> : <Skeleton className="h-24" />}
    </li>
  )
}
