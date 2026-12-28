import { CircleCheck } from 'lucide-react'
import { Link } from 'react-router'
import { ActivityFeed } from '@/components/grievances/activity-feed'
import { GrievanceTable } from '@/components/grievances/grievance-table'
import { MetricTiles } from '@/components/metric-tiles'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { useCurrentUser } from '@/features/auth/auth-context'
import { useGrievances, useMyTotals } from '@/hooks/queries'
import { greeting } from '@/lib/format'

const list = (q: string) => `/handler/grievances?${q}`

export function HandlerDashboard() {
  const user = useCurrentUser()
  const { data: t } = useMyTotals()
  const queue = useGrievances({ status: 'open', sort: 'dueAt', direction: 'asc', page: 1, pageSize: 6 })
  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.fullName.split(' ')[0]}`}
        description="Your open grievances, nearest target date first."
        actions={
          <Button asChild>
            <Link to={list('status=ASSIGNED')}>Review new assignments</Link>
          </Button>
        }
      />
      <MetricTiles
        label="Your workload"
        items={[
          { label: 'Open', value: t?.open, note: 'Assigned to you', to: list('status=open') },
          { label: 'New', value: t?.byStatus.ASSIGNED, note: 'Work not started', to: list('status=ASSIGNED'), tone: 'amber' },
          { label: 'In progress', value: t?.byStatus.IN_PROGRESS, note: 'You are working on', to: list('status=IN_PROGRESS') },
          { label: 'Awaiting employee', value: t?.pendingEmployee, note: 'You asked a question', to: list('status=PENDING_EMPLOYEE') },
          { label: 'Overdue', value: t?.overdue, note: 'Past the target date', to: list('status=open&overdue=true'), tone: 'danger' },
          { label: 'Completed', value: t?.resolved, note: 'Resolved or closed', to: list('status=completed') },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-5 min-[1400px]:grid-cols-[minmax(0,1fr)_320px]">
        <Panel aria-labelledby="queue-h">
          <PanelHeader
            id="queue-h"
            title="Work queue"
            actions={
              <Button asChild size="sm" variant="ghost">
                <Link to={list('status=open')}>View all open</Link>
              </Button>
            }
          />
          <GrievanceTable
            rows={queue.data?.items}
            caption="Your open grievances, nearest target date first"
            columns={['reference', 'title', 'priority', 'status', 'due']}
            empty={<EmptyState icon={CircleCheck} title="Your queue is clear" description="New assignments appear here and in your notifications." />}
          />
        </Panel>
        <Panel aria-labelledby="ac-h">
          <PanelHeader id="ac-h" title="Recent activity" />
          <ActivityFeed limit={7} />
        </Panel>
      </div>
    </>
  )
}
