/**
 * The mock workflow engine. Every change to a grievance goes through
 * `applyWorkflow`, both for live requests and when the seed data is built, so
 * a record's status, timeline, assignment and notifications can never disagree.
 *
 * It validates against lib/lifecycle and writes the timeline event and the
 * notifications for each step. Mock mode only: the FastAPI backend has its own engine.
 */
import {
  ACTIONS,
  EXPLANATION_MIN_LENGTH,
  PRIORITY_LABEL,
  REOPEN_WINDOW_DAYS,
  STATUS_LABEL,
  canRemark,
  canTransition,
  mayPerform,
  type ActionKind,
} from '@/lib/lifecycle'
import { ApiError } from '@/services/errors'
import type { GrievanceStatus, Priority, TimelineEventType } from '@/types'
import type { AttachmentRecord, DemoDatabase, EventRecord, GrievanceRecord, UserRecord } from './records'

export type WorkflowInput =
  | { type: 'START_REVIEW' }
  | { type: 'ASSIGN'; handlerId: string; note: string | null }
  | { type: 'REJECT'; reason: string }
  | { type: 'START_WORK' }
  | { type: 'REQUEST_INFO'; question: string }
  | { type: 'PROVIDE_INFO'; message: string; attachments: AttachmentRecord[] }
  | { type: 'RESUME_WORK'; note: string }
  | { type: 'ESCALATE'; authority: string; reason: string }
  | { type: 'RETURN_ESCALATION'; direction: string }
  | { type: 'RESOLVE'; summary: string; actionTaken: string }
  | { type: 'REOPEN'; reason: string }
  | { type: 'CLOSE'; comment: string | null }
  | { type: 'REMARK'; body: string; visibility: 'PUBLIC' | 'INTERNAL' }
  | { type: 'SET_PRIORITY'; priority: Priority }

export interface WorkflowContext {
  db: DemoDatabase
  actor: UserRecord
  at: string
  newId: (prefix: string) => string
}

export function reopenUntil(g: GrievanceRecord) {
  if (g.status !== 'RESOLVED' || !g.resolvedAt) return null
  return new Date(new Date(g.resolvedAt).getTime() + REOPEN_WINDOW_DAYS * 86_400_000).toISOString()
}

function text(value: string, min: number, message: string, field: string) {
  const v = value.trim()
  if (v.length < min) throw new ApiError(422, message, field)
  return v
}

const explain = (value: string, what: string, field: string) =>
  text(value, EXPLANATION_MIN_LENGTH, `${what} in at least ${EXPLANATION_MIN_LENGTH} characters.`, field)

/** The first event of every grievance. */
export function recordSubmission(g: GrievanceRecord, ctx: WorkflowContext) {
  push(g, ctx, { type: 'SUBMITTED', from: null, to: 'SUBMITTED', body: null })
}

export function applyWorkflow(g: GrievanceRecord, input: WorkflowInput, ctx: WorkflowContext) {
  const { db, actor, at } = ctx
  const context = {
    status: g.status,
    isAssignee: g.handlerId === actor.id,
    isOwner: g.employeeId === actor.id,
    reopenUntil: reopenUntil(g),
  }

  if (input.type === 'REMARK') {
    if (!canRemark(actor.role, context)) throw new ApiError(409, 'Remarks can only be added to open grievances you are working on.')
    const body = text(input.body, 5, 'Write at least 5 characters.', 'body')
    push(g, ctx, { type: input.visibility === 'INTERNAL' ? 'INTERNAL_REMARK' : 'PROGRESS_UPDATE', body, visibility: input.visibility })
    return
  }
  if (input.type === 'SET_PRIORITY') {
    if (actor.role !== 'admin') throw new ApiError(403, 'Only an administrator can change the priority.')
    if (!canRemark('admin', context)) throw new ApiError(409, 'The priority of a finished grievance cannot be changed.')
    if (g.priority === input.priority) return
    const body = `Priority changed from ${PRIORITY_LABEL[g.priority]} to ${PRIORITY_LABEL[input.priority]}.`
    g.priority = input.priority
    push(g, ctx, { type: 'PRIORITY_CHANGED', body })
    return
  }

  const kind: ActionKind = input.type === 'ASSIGN' && g.handlerId && g.status !== 'UNDER_REVIEW' ? 'REASSIGN' : input.type
  const rule = ACTIONS[kind]
  if (!rule.from.includes(g.status)) {
    throw new ApiError(409, `A grievance that is ${STATUS_LABEL[g.status]} cannot be changed this way (${rule.label.toLowerCase()}).`)
  }
  if (!mayPerform(actor.role, kind, context, new Date(at).getTime())) {
    throw kind === 'REOPEN' && context.isOwner
      ? new ApiError(409, `A grievance can be reopened within ${REOPEN_WINDOW_DAYS} days of its resolution.`)
      : new ApiError(403, 'You do not have permission to make this change.')
  }

  switch (input.type) {
    case 'START_REVIEW':
      return move(g, ctx, 'UNDER_REVIEW', { type: 'REVIEW_STARTED', body: null })

    case 'ASSIGN': {
      const handler = db.users.find((u) => u.id === input.handlerId && u.role === 'handler' && u.isActive)
      if (!handler) throw new ApiError(422, 'Choose an active handler.', 'handlerId')
      const previous = db.users.find((u) => u.id === g.handlerId)
      if (kind === 'REASSIGN' && previous?.id === handler.id) {
        throw new ApiError(409, `${handler.fullName} is already handling this grievance.`, 'handlerId')
      }
      const dept = db.departments.find((d) => d.id === handler.departmentId)?.name ?? ''
      // Assigning straight from Submitted still records the review step.
      if (g.status === 'SUBMITTED') move(g, ctx, 'UNDER_REVIEW', { type: 'REVIEW_STARTED', body: null })
      g.handlerId = handler.id
      g.infoRequest = null
      g.escalation = null
      const event = {
        type: kind === 'REASSIGN' ? ('REASSIGNED' as const) : ('ASSIGNED' as const),
        body: kind === 'REASSIGN' ? `Moved from ${previous?.fullName ?? 'the previous handler'} to ${handler.fullName}, ${dept}.` : `Assigned to ${handler.fullName}, ${dept}.`,
        internalNote: input.note?.trim() || null,
        alsoNotify: previous && previous.id !== handler.id ? [previous.id] : [],
      }
      return g.status === 'ASSIGNED' ? push(g, ctx, event) : move(g, ctx, 'ASSIGNED', event)
    }

    case 'START_WORK':
      return move(g, ctx, 'IN_PROGRESS', { type: 'WORK_STARTED', body: null })

    case 'REQUEST_INFO': {
      const question = text(input.question, 10, 'Ask the question in at least 10 characters.', 'question')
      g.infoRequest = { question, requestedById: actor.id, requestedAt: at }
      return move(g, ctx, 'PENDING_EMPLOYEE', { type: 'INFO_REQUESTED', body: question })
    }

    case 'PROVIDE_INFO': {
      const message = text(input.message, 5, 'Write a response of at least 5 characters.', 'message')
      g.infoRequest = null
      g.attachments.push(...input.attachments)
      return move(g, ctx, 'IN_PROGRESS', { type: 'INFO_PROVIDED', body: message })
    }

    case 'RESUME_WORK': {
      const note = explain(input.note, 'Say why work can continue without a response', 'note')
      g.infoRequest = null
      return move(g, ctx, 'IN_PROGRESS', { type: 'WORK_RESUMED', body: 'Work resumed without a response.', internalNote: note })
    }

    case 'ESCALATE': {
      const reason = explain(input.reason, 'Explain why this needs escalation', 'reason')
      if (!input.authority) throw new ApiError(422, 'Choose who should decide.', 'authority')
      g.infoRequest = null
      g.escalation = { authority: input.authority, reason, raisedById: actor.id, raisedAt: at }
      return move(g, ctx, 'ESCALATED', { type: 'ESCALATED', body: `Referred for a decision. Authority: ${input.authority}.`, internalNote: reason })
    }

    case 'RETURN_ESCALATION': {
      const direction = explain(input.direction, 'Give the handler a direction', 'direction')
      g.escalation = null
      return move(g, ctx, 'IN_PROGRESS', { type: 'ESCALATION_RETURNED', body: 'A decision was made and the handler is continuing the work.', internalNote: direction })
    }

    case 'RESOLVE': {
      const summary = text(input.summary, 10, 'Summarise the outcome in at least 10 characters.', 'summary')
      const actionTaken = text(input.actionTaken, 10, 'Describe the action taken in at least 10 characters.', 'actionTaken')
      g.escalation = null
      g.resolution = { summary, actionTaken, resolvedById: actor.id, resolvedAt: at }
      g.resolvedAt = at
      return move(g, ctx, 'RESOLVED', { type: 'RESOLVED', body: summary })
    }

    case 'REOPEN': {
      const reason = explain(input.reason, 'Say what is still wrong', 'reason')
      const handler = db.users.find((u) => u.id === g.handlerId)
      const handlerAvailable = handler?.isActive && handler.role === 'handler'
      g.resolution = null
      g.resolvedAt = null
      g.targetFrom = at
      g.reopenCount++
      if (!handlerAvailable) g.handlerId = null
      return move(g, ctx, handlerAvailable ? 'ASSIGNED' : 'UNDER_REVIEW', { type: 'REOPENED', body: reason })
    }

    case 'CLOSE':
      return move(g, ctx, 'CLOSED', { type: 'CLOSED', body: input.comment?.trim() || null })

    case 'REJECT': {
      const reason = explain(input.reason, 'Explain the decision to the employee', 'reason')
      g.rejectionReason = reason
      g.infoRequest = null
      g.escalation = null
      return move(g, ctx, 'REJECTED', { type: 'REJECTED', body: reason })
    }
  }
}

interface NewEvent {
  type: TimelineEventType
  body: string | null
  internalNote?: string | null
  visibility?: EventRecord['visibility']
  from?: GrievanceStatus | null
  to?: GrievanceStatus | null
  alsoNotify?: string[]
}

function move(g: GrievanceRecord, ctx: WorkflowContext, to: GrievanceStatus, e: NewEvent) {
  if (!canTransition(g.status, to)) throw new ApiError(409, `${STATUS_LABEL[g.status]} cannot change to ${STATUS_LABEL[to]}.`)
  const from = g.status
  g.status = to
  push(g, ctx, { ...e, from, to })
}

function push(g: GrievanceRecord, ctx: WorkflowContext, e: NewEvent) {
  g.timeline.push({
    id: ctx.newId('evt'),
    type: e.type,
    fromStatus: e.from ?? null,
    toStatus: e.to ?? null,
    body: e.body,
    internalNote: e.internalNote ?? null,
    visibility: e.visibility ?? 'PUBLIC',
    actorId: ctx.actor.id,
    at: ctx.at,
  })
  g.updatedAt = ctx.at
  notify(g, ctx, e)
}

type Audience = 'employee' | 'handler' | 'admins'

/** Who hears about each kind of event. The person who acted is never notified. */
const NOTICES: Record<TimelineEventType, { to: Audience[]; title: string }> = {
  SUBMITTED: { to: ['admins'], title: 'New grievance submitted' },
  REVIEW_STARTED: { to: ['employee'], title: 'Review started' },
  ASSIGNED: { to: ['employee', 'handler'], title: 'Handler assigned' },
  REASSIGNED: { to: ['employee', 'handler'], title: 'Handler changed' },
  WORK_STARTED: { to: ['employee'], title: 'Work started' },
  PROGRESS_UPDATE: { to: ['employee', 'handler'], title: 'Progress update' },
  INTERNAL_REMARK: { to: ['handler'], title: 'Internal remark added' },
  PRIORITY_CHANGED: { to: ['handler'], title: 'Priority changed' },
  INFO_REQUESTED: { to: ['employee'], title: 'Your response is needed' },
  INFO_PROVIDED: { to: ['handler'], title: 'Employee responded' },
  WORK_RESUMED: { to: ['employee'], title: 'Work resumed' },
  ESCALATED: { to: ['admins', 'employee'], title: 'Grievance escalated' },
  ESCALATION_RETURNED: { to: ['handler', 'employee'], title: 'Escalation decided' },
  RESOLVED: { to: ['employee', 'handler'], title: 'Grievance resolved' },
  REOPENED: { to: ['handler', 'admins'], title: 'Grievance reopened' },
  CLOSED: { to: ['employee', 'handler'], title: 'Grievance closed' },
  REJECTED: { to: ['employee', 'handler'], title: 'Grievance rejected' },
}

function notify(g: GrievanceRecord, ctx: WorkflowContext, e: NewEvent) {
  const { to, title } = NOTICES[e.type]
  const ids = new Set(e.alsoNotify)
  if (to.includes('employee')) ids.add(g.employeeId)
  if (to.includes('handler') && g.handlerId) ids.add(g.handlerId)
  if (to.includes('admins')) ctx.db.users.filter((u) => u.role === 'admin' && u.isActive).forEach((u) => ids.add(u.id))
  ids.delete(ctx.actor.id)
  for (const userId of ids) {
    ctx.db.notifications.push({ id: ctx.newId('ntf'), userId, grievanceId: g.id, type: e.type, title, body: g.title, at: ctx.at, isRead: false })
  }
}
