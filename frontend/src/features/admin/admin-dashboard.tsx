import { Link } from 'react-router'
import { ActivityFeed } from '@/components/grievances/activity-feed'
import { MetricTiles } from '@/components/metric-tiles'
import { Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { BarList, BreakdownPanel, TrendPanel } from '@/features/analytics/charts'
import { useAdminDashboard } from '@/hooks/queries'
import { PRIORITY_LABEL, STATUS_LABEL } from '@/lib/lifecycle'
import { errorMessage } from '@/services'
import { GRIEVANCE_STATUSES, PRIORITIES } from '@/types'

const list = (q: string) => `/admin/grievances?${q}`

export function AdminDashboard() {
  const { data, error } = useAdminDashboard()
  const t = data?.totals
  return (
    <>
      <PageHeader
        title="Grievance overview"
        description="All departments and locations."
        actions={
          <Button asChild>
            <Link to="/admin/assignments">Assign grievances</Link>
          </Button>
        }
      />
      {error && (
        <Notice tone="danger" role="alert" className="mb-5">
          The dashboard could not be loaded. {errorMessage(error)}
        </Notice>
      )}
      <MetricTiles
        label="Grievance totals"
        items={[
          { label: 'Total', value: t?.total, note: `${data?.newThisWeek ?? 0} in the last 7 days`, to: '/admin/grievances' },
          { label: 'Open', value: t?.open, note: 'Not yet resolved', to: list('status=open') },
          { label: 'Overdue', value: t?.overdue, note: 'Past the target date', to: list('status=open&overdue=true'), tone: 'danger' },
          { label: 'Awaiting assignment', value: t?.unassigned, note: 'No handler yet', to: '/admin/assignments', tone: 'amber' },
          { label: 'Escalated', value: t?.escalated, note: 'Needs a decision', to: '/admin/escalations', tone: 'amber' },
          { label: 'Resolved', value: t?.resolved, note: 'Resolved or closed', to: list('status=completed') },
        ]}
      />
      {!data ? (
        !error && <Skeleton className="h-96" />
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <TrendPanel data={data.trend} title="Submitted and resolved" description="By month, last six months" />
            <BreakdownPanel title="Department workload" description="Where grievances were raised" noun="Department" rows={data.byDepartment} linkFor={(r) => list(`department=${r.id}`)} />
            <BreakdownPanel title="Categories" noun="Category" rows={data.byCategory} linkFor={(r) => list(`category=${r.id}`)} />
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            <Panel aria-labelledby="st-h">
              <PanelHeader id="st-h" title="Status" description="All grievances" />
              <PanelBody>
                <BarList label="Grievances by status" rows={GRIEVANCE_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], value: data.totals.byStatus[s], to: list(`status=${s}`) }))} />
              </PanelBody>
            </Panel>
            <Panel aria-labelledby="pr-h">
              <PanelHeader id="pr-h" title="Priority" description="Open grievances" />
              <PanelBody>
                <BarList
                  label="Open grievances by priority"
                  rows={[...PRIORITIES].reverse().map((p) => ({ key: p, label: PRIORITY_LABEL[p], value: data.openByPriority[p], to: list(`status=open&priority=${p}`) }))}
                />
              </PanelBody>
            </Panel>
            <Panel aria-labelledby="ac-h">
              <PanelHeader id="ac-h" title="Recent activity" />
              <ActivityFeed limit={8} />
            </Panel>
          </div>
        </div>
      )}
    </>
  )
}
