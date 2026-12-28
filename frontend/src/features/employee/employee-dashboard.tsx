import { FilePlus2, Inbox } from 'lucide-react'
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

export function EmployeeDashboard() {
  const user = useCurrentUser()
  const { data: t } = useMyTotals()
  const recent = useGrievances({ status: 'all', sort: 'updatedAt', direction: 'desc', page: 1, pageSize: 5 })
  const waiting = useGrievances({ status: 'PENDING_EMPLOYEE', sort: 'updatedAt', direction: 'asc', page: 1, pageSize: 5 })
  const submit = (
    <Button asChild>
      <Link to="/employee/grievances/new">
        <FilePlus2 /> Submit a grievance
      </Link>
    </Button>
  )
  return (
    <>
      <PageHeader title={`${greeting()}, ${user.fullName.split(' ')[0]}`} description="Where your grievances stand today." actions={submit} />

      {!!waiting.data?.items.length && (
        <section aria-labelledby="wait-h" className="mb-5 rounded-lg border border-l-3 border-line border-l-amber bg-surface">
          <h2 id="wait-h" className="px-5 pt-3.5 text-[15px] font-semibold text-steel-900">
            Your handler is waiting for a response
          </h2>
          <ul className="divide-y divide-line">
            {waiting.data.items.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{g.title}</p>
                  <p className="text-[13px] text-ink-subtle">
                    {g.reference}, asked by {g.handler?.fullName}
                  </p>
                </div>
                <Button asChild size="sm">
                  <Link to={`/employee/grievances/${g.id}`} aria-label={`Respond to ${g.reference}`}>
                    Respond
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MetricTiles
        label="Your grievances"
        items={[
          { label: 'Total', value: t?.total, note: 'All you have submitted', to: '/employee/grievances' },
          { label: 'Open', value: t?.open, note: 'Being dealt with', to: '/employee/grievances?status=open' },
          { label: 'Needs your response', value: t?.pendingEmployee, note: 'Waiting for you', to: '/employee/grievances?status=PENDING_EMPLOYEE', tone: 'amber' },
          { label: 'Resolved', value: t?.resolved, note: 'Resolved or closed', to: '/employee/grievances?status=completed' },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-5 min-[1400px]:grid-cols-[minmax(0,1fr)_320px]">
        <Panel aria-labelledby="rec-h">
          <PanelHeader
            id="rec-h"
            title="Latest grievances"
            actions={
              <Button asChild size="sm" variant="ghost">
                <Link to="/employee/grievances">View all</Link>
              </Button>
            }
          />
          <GrievanceTable
            rows={recent.data?.items}
            caption="Your latest grievances"
            columns={['reference', 'title', 'handler', 'status', 'updatedAt']}
            empty={<EmptyState icon={Inbox} title="You have not submitted a grievance" description="When you do, you can follow every step of it here." action={submit} />}
          />
        </Panel>
        <Panel aria-labelledby="ac-h">
          <PanelHeader id="ac-h" title="Recent activity" />
          <ActivityFeed limit={6} />
        </Panel>
      </div>
    </>
  )
}
