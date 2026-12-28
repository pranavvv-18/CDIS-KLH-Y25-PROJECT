/**
 * Grievance lifecycle: the single source of truth for which status changes
 * exist, who may make them, and how target dates work. The UI uses it to
 * decide which actions to offer; the mock workflow uses it to validate
 * requests. The FastAPI backend enforces the same rules itself.
 *
 *   SUBMITTED → UNDER_REVIEW → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED
 *                                          ↕        ↕
 *                             PENDING_EMPLOYEE   ESCALATED
 *   REJECTED ends any open grievance and always needs an explanation.
 *   RESOLVED can be reopened by the employee within REOPEN_WINDOW_DAYS.
 */
import type { GrievanceActionType, GrievanceStatus, Priority, Role, StatusFilter, StatusGroup } from '@/types'

export const STATUS_LABEL: Record<GrievanceStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  PENDING_EMPLOYEE: 'Pending Employee Response',
  ESCALATED: 'Escalated',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  REJECTED: 'Rejected',
}

/** Plain-language explanation shown to employees and in tooltips. */
export const STATUS_DESCRIPTION: Record<GrievanceStatus, string> = {
  SUBMITTED: 'Received. An administrator has not opened it yet.',
  UNDER_REVIEW: 'An administrator is checking the details before choosing a handler.',
  ASSIGNED: 'A handler has been named and has not started work yet.',
  IN_PROGRESS: 'The assigned handler is working on it.',
  PENDING_EMPLOYEE: 'The handler needs an answer from the employee to continue.',
  ESCALATED: 'Referred to a higher authority for a decision.',
  RESOLVED: 'Action has been taken. The employee can confirm or reopen it.',
  CLOSED: 'Confirmed and complete. No further changes are possible.',
  REJECTED: 'Ended without action. The explanation is recorded.',
}

export const PRIORITY_LABEL: Record<Priority, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', CRITICAL: 'Critical' }
export const PRIORITY_RANK: Record<Priority, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 }

/** Demonstration targets, in days from submission (or from reopening). Not AEL policy. */
export const TARGET_DAYS: Record<Priority, number> = { CRITICAL: 2, HIGH: 5, MEDIUM: 10, LOW: 15 }

export const STATUS_RANK: Record<GrievanceStatus, number> = {
  SUBMITTED: 0, UNDER_REVIEW: 1, ASSIGNED: 2, IN_PROGRESS: 3, PENDING_EMPLOYEE: 4, ESCALATED: 5, RESOLVED: 6, CLOSED: 7, REJECTED: 8,
}

/** The main course a grievance follows. Pending and Escalated are detours from In Progress. */
export const MAIN_STAGES = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const satisfies readonly GrievanceStatus[]

export const OPEN_STATUSES: GrievanceStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'ESCALATED']

export function isOpen(s: GrievanceStatus) {
  return OPEN_STATUSES.includes(s)
}

/** Index in MAIN_STAGES that a status sits at. REJECTED has none. */
export function stageIndex(s: GrievanceStatus) {
  if (s === 'PENDING_EMPLOYEE' || s === 'ESCALATED') return 3
  return (MAIN_STAGES as readonly GrievanceStatus[]).indexOf(s)
}

export const TRANSITIONS: Record<GrievanceStatus, readonly GrievanceStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['ASSIGNED', 'REJECTED'],
  ASSIGNED: ['IN_PROGRESS', 'ESCALATED', 'REJECTED'],
  IN_PROGRESS: ['ASSIGNED', 'PENDING_EMPLOYEE', 'ESCALATED', 'RESOLVED', 'REJECTED'],
  PENDING_EMPLOYEE: ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED', 'REJECTED'],
  ESCALATED: ['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
  RESOLVED: ['CLOSED', 'ASSIGNED', 'UNDER_REVIEW'],
  CLOSED: [],
  REJECTED: [],
}

export function canTransition(from: GrievanceStatus, to: GrievanceStatus) {
  return TRANSITIONS[from].includes(to)
}

export type ActionKind = GrievanceActionType | 'ASSIGN' | 'REASSIGN'

interface ActionRule {
  label: string
  from: GrievanceStatus[]
  to: GrievanceStatus
  roles: Role[]
  destructive?: boolean
}

/** `handler` always means the assigned handler; `employee` always means the person who raised it. */
export const ACTIONS: Record<ActionKind, ActionRule> = {
  START_REVIEW: { label: 'Start review', from: ['SUBMITTED'], to: 'UNDER_REVIEW', roles: ['admin'] },
  ASSIGN: { label: 'Assign handler', from: ['SUBMITTED', 'UNDER_REVIEW'], to: 'ASSIGNED', roles: ['admin'] },
  START_WORK: { label: 'Start work', from: ['ASSIGNED'], to: 'IN_PROGRESS', roles: ['handler'] },
  RESOLVE: { label: 'Record resolution', from: ['IN_PROGRESS', 'ESCALATED'], to: 'RESOLVED', roles: ['handler', 'admin'] },
  PROVIDE_INFO: { label: 'Send response', from: ['PENDING_EMPLOYEE'], to: 'IN_PROGRESS', roles: ['employee'] },
  RESUME_WORK: { label: 'Resume without response', from: ['PENDING_EMPLOYEE'], to: 'IN_PROGRESS', roles: ['handler'] },
  REQUEST_INFO: { label: 'Request information', from: ['IN_PROGRESS'], to: 'PENDING_EMPLOYEE', roles: ['handler'] },
  RETURN_ESCALATION: { label: 'Return with direction', from: ['ESCALATED'], to: 'IN_PROGRESS', roles: ['admin'] },
  ESCALATE: { label: 'Escalate', from: ['ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE'], to: 'ESCALATED', roles: ['handler'] },
  REASSIGN: { label: 'Reassign', from: ['ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'ESCALATED'], to: 'ASSIGNED', roles: ['admin'] },
  CLOSE: { label: 'Close grievance', from: ['RESOLVED'], to: 'CLOSED', roles: ['employee', 'admin'] },
  REOPEN: { label: 'Reopen', from: ['RESOLVED'], to: 'ASSIGNED', roles: ['employee'] },
  REJECT: {
    label: 'Reject',
    from: ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'ESCALATED'],
    to: 'REJECTED',
    roles: ['admin'],
    destructive: true,
  },
}

export interface ActionContext {
  status: GrievanceStatus
  isAssignee?: boolean
  isOwner?: boolean
  reopenUntil?: string | null
}

export function mayPerform(role: Role, kind: ActionKind, ctx: ActionContext, now = Date.now()) {
  const rule = ACTIONS[kind]
  if (!rule.roles.includes(role) || !rule.from.includes(ctx.status)) return false
  if (role === 'handler') {
    // Once escalated, the decision belongs to the authority, not the handler.
    if (!ctx.isAssignee || ctx.status === 'ESCALATED') return false
  }
  // Administrators resolve only what was escalated to them; otherwise the handler records it.
  if (role === 'admin' && kind === 'RESOLVE' && ctx.status !== 'ESCALATED') return false
  if (role === 'employee' && !ctx.isOwner) return false
  if (kind === 'REOPEN') return !!ctx.reopenUntil && now <= new Date(ctx.reopenUntil).getTime()
  return true
}

/** Actions to offer, in display order: first is the primary next step. */
export function availableActions(role: Role, ctx: ActionContext): ActionKind[] {
  return (Object.keys(ACTIONS) as ActionKind[]).filter((k) => mayPerform(role, k, ctx))
}

/** Remarks and progress updates: administrators on any open case, handlers on their own. */
export function canRemark(role: Role, ctx: ActionContext) {
  if (!isOpen(ctx.status)) return false
  return role === 'admin' || (role === 'handler' && !!ctx.isAssignee)
}

export const EXPLANATION_MIN_LENGTH = 15
export const REOPEN_WINDOW_DAYS = 14

export const STATUS_GROUPS: Record<StatusGroup, { label: string; statuses: GrievanceStatus[] }> = {
  open: { label: 'All open', statuses: OPEN_STATUSES },
  awaiting_assignment: { label: 'Awaiting assignment', statuses: ['SUBMITTED', 'UNDER_REVIEW'] },
  completed: { label: 'Resolved or closed', statuses: ['RESOLVED', 'CLOSED'] },
}

export function isStatusGroup(v: string): v is StatusGroup {
  return v in STATUS_GROUPS
}

export function statusMatches(filter: StatusFilter | undefined, s: GrievanceStatus) {
  if (!filter || filter === 'all') return true
  if (isStatusGroup(filter)) return STATUS_GROUPS[filter].statuses.includes(s)
  return filter === s
}

const DAY_MS = 86_400_000

export function dueDate(targetFrom: string, priority: Priority) {
  return new Date(new Date(targetFrom).getTime() + TARGET_DAYS[priority] * DAY_MS).toISOString()
}

export function isOverdue(status: GrievanceStatus, dueAt: string, now = Date.now()) {
  return isOpen(status) && new Date(dueAt).getTime() < now
}
