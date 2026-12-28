/** What the signed-in person can do next with this grievance. Shows nothing when there is nothing to do. */
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { FileDropzone } from '@/components/file-dropzone'
import { Notice } from '@/components/notice'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { useCurrentUser } from '@/features/auth/auth-context'
import { useGrievanceAction } from '@/hooks/queries'
import { formatDate, formatDateTime } from '@/lib/format'
import { ACTIONS, availableActions, type ActionKind } from '@/lib/lifecycle'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'
import type { GrievanceDetail, Role } from '@/types'
import { ActionDialog, isDialogAction, type DialogAction } from './action-dialog'
import { AssignDialog } from './assign-dialog'

export function actionContext(g: GrievanceDetail, userId: string) {
  return { status: g.status, isAssignee: g.handler?.id === userId, isOwner: g.employee.id === userId, reopenUntil: g.reopenUntil }
}

function heading(g: GrievanceDetail, role: Role): { title: string; text: string } | null {
  switch (g.status) {
    case 'SUBMITTED':
      return { title: 'New grievance', text: 'Start the review, or assign a handler straight away.' }
    case 'UNDER_REVIEW':
      return { title: 'Ready to assign', text: 'Check the details and priority, then choose who will handle it.' }
    case 'ASSIGNED':
      return role === 'handler'
        ? { title: g.reopenCount ? 'Reopened and back with you' : 'New assignment', text: 'Start work to let the employee know you have picked it up.' }
        : { title: 'Waiting for the handler to start', text: `${g.handler?.fullName ?? 'The handler'} has not started work yet.` }
    case 'IN_PROGRESS':
      return role === 'handler'
        ? { title: 'You are working on this', text: 'Record the resolution when the issue is fixed.' }
        : { title: 'With the handler', text: `${g.handler?.fullName ?? 'The handler'} is working on it.` }
    case 'PENDING_EMPLOYEE':
      return { title: 'Waiting for the employee', text: g.infoRequest ? `Asked on ${formatDateTime(g.infoRequest.requestedAt)}: “${g.infoRequest.question}”` : '' }
    case 'ESCALATED':
      return { title: `Escalated to: ${g.escalation?.authority ?? ''}`, text: g.escalation?.reason ?? '' }
    case 'RESOLVED':
      return role === 'employee'
        ? { title: 'Has this been fixed?', text: g.reopenUntil ? `Close it to confirm, or reopen it by ${formatDate(g.reopenUntil)} if the problem remains.` : '' }
        : { title: 'Waiting for the employee to confirm', text: 'Close it on their behalf if they have confirmed another way.' }
    default:
      return null
  }
}

export function ActionPanel({ grievance: g }: { grievance: GrievanceDetail }) {
  const user = useCurrentUser()
  const act = useGrievanceAction(g.id)
  const [dialog, setDialog] = useState<DialogAction | null>(null)
  const [assigning, setAssigning] = useState(false)

  const actions = availableActions(user.role, actionContext(g, user.id))
  if (actions.includes('PROVIDE_INFO')) return <ResponseForm grievance={g} />

  const info = heading(g, user.role)
  const waiting = user.role === 'handler' && g.status === 'ESCALATED'
  if (!info || (!actions.length && !waiting)) return null

  async function run(kind: ActionKind) {
    if (kind === 'ASSIGN' || kind === 'REASSIGN') return setAssigning(true)
    if (isDialogAction(kind)) return setDialog(kind)
    if (kind !== 'START_REVIEW' && kind !== 'START_WORK') return
    try {
      await act.mutateAsync({ type: kind })
      toast.success(kind === 'START_REVIEW' ? 'Review started' : 'Work started', { description: `${g.reference}. The employee has been notified in the portal.` })
    } catch (err) {
      toast.error('Nothing was changed', { description: errorMessage(err) })
    }
  }

  // The first action moves the grievance forward; reassigning is never the main step.
  const primary = actions.find((a) => a !== 'REASSIGN' && !ACTIONS[a].destructive)

  return (
    <section
      aria-label="Next step"
      className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border border-l-3 border-line bg-surface px-5 py-4', g.status === 'ESCALATED' ? 'border-l-st-escalated' : 'border-l-primary')}
    >
      <div className="min-w-0 max-w-[68ch]">
        <h2 className="text-[15px] font-semibold text-steel-900">{info.title}</h2>
        {info.text && <p className="mt-0.5 text-ink-muted">{info.text}</p>}
        {waiting && <p className="mt-1 text-[13px] text-ink-subtle">You can continue when the escalation is decided.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button key={a} variant={a === primary ? 'primary' : ACTIONS[a].destructive ? 'danger-outline' : 'secondary'} loading={act.isPending && a === primary} onClick={() => void run(a)}>
            {ACTIONS[a].label}
          </Button>
        ))}
      </div>
      <ActionDialog grievance={g} action={dialog} onClose={() => setDialog(null)} />
      <AssignDialog grievance={g} open={assigning} onOpenChange={setAssigning} />
    </section>
  )
}

/** The employee's answer to a handler's question, on the page itself so it cannot be missed. */
function ResponseForm({ grievance: g }: { grievance: GrievanceDetail }) {
  const act = useGrievanceAction(g.id)
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState<string | undefined>()

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (message.trim().length < 5) return setError('Write a response of at least 5 characters.')
    try {
      await act.mutateAsync({ type: 'PROVIDE_INFO', message: message.trim(), attachments: files })
      toast.success('Response sent', { description: `${g.reference} is back in progress.` })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <section aria-labelledby="respond-h" className="rounded-lg border border-l-3 border-line border-l-amber bg-surface px-5 py-4">
      <h2 id="respond-h" className="text-[15px] font-semibold text-steel-900">
        Your response is needed
      </h2>
      {g.infoRequest && (
        <Notice tone="amber" className="mt-2.5">
          <p className="text-sm font-semibold">{g.infoRequest.question}</p>
          <p className="text-ink-muted">
            {g.infoRequest.requestedBy.fullName}, {formatDateTime(g.infoRequest.requestedAt)}
          </p>
        </Notice>
      )}
      <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
        <Field id="response" label="Your response" error={error}>
          <Textarea
            id="response"
            rows={3}
            maxLength={1000}
            className="min-h-20"
            value={message}
            aria-invalid={!!error}
            aria-describedby={error ? 'response-error' : undefined}
            onChange={(e) => {
              setMessage(e.target.value)
              setError(undefined)
            }}
          />
        </Field>
        <details>
          <summary className="cursor-pointer font-semibold text-primary">Attach files{files.length > 0 && ` (${files.length})`}</summary>
          <div className="mt-3">
            <FileDropzone files={files} onChange={setFiles} disabled={act.isPending} />
          </div>
        </details>
        <Button type="submit" loading={act.isPending} className="self-start">
          Send response
        </Button>
      </form>
    </section>
  )
}
