import { EyeOff, FileQuestion } from 'lucide-react'
import * as React from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { AttachmentList } from '@/components/grievances/attachment-list'
import { StageCourse } from '@/components/grievances/stage-course'
import { DueLabel, PriorityBadge, StatusBadge } from '@/components/grievances/status-badge'
import { Timeline } from '@/components/grievances/timeline'
import { Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ROLE_HOME } from '@/config/roles'
import { useCurrentUser } from '@/features/auth/auth-context'
import { useGrievance, useSetPriority } from '@/hooks/queries'
import { formatDateTime } from '@/lib/format'
import { PRIORITY_LABEL, TARGET_DAYS, canRemark, isOpen } from '@/lib/lifecycle'
import { pluralize } from '@/lib/utils'
import { ApiError, errorMessage } from '@/services'
import { PRIORITIES, type GrievanceDetail, type Priority } from '@/types'
import { ActionPanel, actionContext } from './action-panel'
import { RemarkForm } from './remark-form'

const LIST_NAME = { employee: 'My grievances', handler: 'Assigned grievances', admin: 'All grievances' } as const

/** One detail page for all three roles. What is shown depends on what the service returns for the viewer. */
export function GrievanceDetailPage() {
  const { id = '' } = useParams()
  const user = useCurrentUser()
  const { data: g, error, isLoading } = useGrievance(id)
  const list = `${ROLE_HOME[user.role]}/grievances`

  if (isLoading) {
    return (
      <div role="status" aria-label="Loading grievance" className="space-y-5">
        <Skeleton className="h-8 w-96 max-w-full" />
        <Skeleton className="h-24" />
        <Skeleton className="h-80" />
      </div>
    )
  }
  if (!g) {
    const missing = error instanceof ApiError && error.status === 404
    return (
      <Panel>
        <EmptyState
          icon={FileQuestion}
          title={missing ? 'This grievance is not available' : 'The grievance could not be loaded'}
          description={missing ? 'It may have been reassigned or removed, or you may not have access to it.' : errorMessage(error)}
          action={
            <Button asChild variant="secondary">
              <Link to={list}>Go to {LIST_NAME[user.role].toLowerCase()}</Link>
            </Button>
          }
        />
      </Panel>
    )
  }

  return (
    <>
      <PageHeader
        title={g.title}
        breadcrumbs={[{ label: 'Dashboard', to: ROLE_HOME[user.role] }, { label: LIST_NAME[user.role], to: list }, { label: g.reference }]}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="font-semibold text-steel-700 tabular">{g.reference}</span>
            <StatusBadge status={g.status} />
            <PriorityBadge priority={g.priority} />
            {g.isConfidential && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-st-escalated">
                <EyeOff className="size-3.5" aria-hidden /> Confidential
              </span>
            )}
          </span>
        }
      />
      <div className="flex flex-col gap-5">
        <StageCourse grievance={g} />
        <ActionPanel grievance={g} />

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-5">
            {g.rejectionReason && (
              <Panel aria-labelledby="rej-h" className="border-t-2 border-t-danger">
                <PanelHeader id="rej-h" title="Why it was rejected" />
                <PanelBody className="max-w-[72ch] leading-relaxed">{g.rejectionReason}</PanelBody>
              </Panel>
            )}
            {g.resolution && (
              <Panel aria-labelledby="res-h" className="border-t-2 border-t-st-resolved">
                <PanelHeader id="res-h" title="Resolution" description={`Recorded by ${g.resolution.resolvedBy.fullName} on ${formatDateTime(g.resolution.resolvedAt)}`} />
                <PanelBody className="max-w-[76ch] space-y-3 leading-relaxed">
                  <p className="font-semibold">{g.resolution.summary}</p>
                  <p>{g.resolution.actionTaken}</p>
                </PanelBody>
              </Panel>
            )}

            <Panel aria-labelledby="desc-h">
              <PanelHeader id="desc-h" title="Description" />
              <PanelBody>
                <p className="max-w-[76ch] text-[15px] leading-relaxed whitespace-pre-line">{g.description}</p>
                <h3 className="mt-5 mb-2 text-[13px] font-semibold text-ink-muted">Attachments</h3>
                <AttachmentList attachments={g.attachments} />
              </PanelBody>
            </Panel>

            {canRemark(user.role, actionContext(g, user.id)) && (
              <Panel aria-labelledby="rem-h">
                <PanelHeader id="rem-h" title="Add to the record" />
                <RemarkForm grievanceId={g.id} />
              </Panel>
            )}

            <Panel aria-labelledby="time-h">
              <PanelHeader id="time-h" title="Timeline" description={`${pluralize(g.timeline.length, 'entry', 'entries')}, newest first`} />
              <PanelBody>
                <Timeline events={g.timeline} />
              </PanelBody>
            </Panel>
          </div>

          <DetailsPanel grievance={g} />
        </div>
      </div>
    </>
  )
}

function DetailsPanel({ grievance: g }: { grievance: GrievanceDetail }) {
  const { role } = useCurrentUser()
  return (
    <Panel aria-labelledby="det-h">
      <PanelHeader id="det-h" title="Details" />
      <dl className="divide-y divide-line">
        {role !== 'employee' && (
          <Row label="Employee">
            {g.employee.fullName}
            {g.employee.employeeCode && <span className="block text-[13px] text-ink-subtle">{g.employee.employeeCode}</span>}
          </Row>
        )}
        <Row label="Handler">
          {g.handler ? (
            <>
              {g.handler.fullName}
              <span className="block text-[13px] text-ink-subtle">
                {g.handler.designation}, {g.handler.department.name}
              </span>
            </>
          ) : (
            <span className="text-ink-subtle">No handler yet</span>
          )}
        </Row>
        <Row label="Category">{g.category.name}</Row>
        <Row label="Department">{g.department.name}</Row>
        <Row label="Location">{g.location.name}</Row>
        <Row label="Priority">{role === 'admin' && isOpen(g.status) ? <PriorityControl grievance={g} /> : <PriorityBadge priority={g.priority} />}</Row>
        {isOpen(g.status) && (
          <Row label="Target">
            <DueLabel row={g} />
            <span className="block text-xs text-ink-subtle">
              {TARGET_DAYS[g.priority]} days for {PRIORITY_LABEL[g.priority].toLowerCase()} priority
            </span>
          </Row>
        )}
        <Row label="Submitted">{formatDateTime(g.createdAt)}</Row>
        <Row label="Last updated">{formatDateTime(g.updatedAt)}</Row>
      </dl>
      {role === 'handler' && g.employee.withheld && (
        <Notice className="m-4 mt-1">The employee asked for confidentiality. Their name is known only to administrators. Ask questions with “Request information”.</Notice>
      )}
      {role === 'employee' && g.isConfidential && <Notice className="m-4 mt-1">Your name is hidden from the handler. Administrators can see it.</Notice>}
    </Panel>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 px-5 py-2.5">
      <dt className="text-[13px] text-ink-subtle">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function PriorityControl({ grievance: g }: { grievance: GrievanceDetail }) {
  const save = useSetPriority(g.id)
  async function change(value: string) {
    const priority = value as Priority
    try {
      await save.mutateAsync(priority)
      toast.success(`Priority set to ${PRIORITY_LABEL[priority].toLowerCase()}`, { description: 'The target date has been recalculated.' })
    } catch (err) {
      toast.error('Priority was not changed', { description: errorMessage(err) })
    }
  }
  return (
    <Select value={g.priority} onValueChange={(v) => void change(v)} disabled={save.isPending}>
      <SelectTrigger className="h-8" aria-label="Priority">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PRIORITIES.map((p) => (
          <SelectItem key={p} value={p}>
            {PRIORITY_LABEL[p]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
