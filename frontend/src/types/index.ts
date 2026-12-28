/**
 * Domain and API types.
 *
 * These mirror the request/response schemas planned for the FastAPI backend
 * (see docs/API_CONTRACT.md). Field names are camelCase on the client; the
 * HTTP implementation will map snake_case payloads to these. Pages depend
 * only on these types, never on mock internals.
 */

export const ROLES = ['employee', 'handler', 'admin'] as const
export type Role = (typeof ROLES)[number]

export const GRIEVANCE_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'PENDING_EMPLOYEE',
  'ESCALATED',
  'RESOLVED',
  'CLOSED',
  'REJECTED',
] as const
export type GrievanceStatus = (typeof GRIEVANCE_STATUSES)[number]

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
export type Priority = (typeof PRIORITIES)[number]

/** ISO-8601 timestamp string, as returned by the API. */
export type ISODateString = string

export interface NamedRef {
  id: string
  name: string
}

// ---- Users -----------------------------------------------------------------

export interface User {
  id: string
  role: Role
  fullName: string
  email: string
  phone: string | null
  employeeCode: string
  designation: string
  departmentId: string
  locationId: string
  isActive: boolean
  createdAt: ISODateString
}

/** Compact user reference embedded in other resources. No contact details. */
export interface UserRef {
  id: string
  fullName: string
  role: Role
}

/** The person who raised a grievance, as the current viewer may see them. */
export interface EmployeeRef extends UserRef {
  employeeCode: string | null
  /** True when the employee asked for confidentiality and the viewer is a handler. */
  withheld: boolean
}

export interface HandlerRef extends UserRef {
  designation: string
  department: NamedRef
}

export interface Session {
  user: User
  /** Opaque bearer token. In the demo this is a non-secret placeholder. */
  accessToken: string
  expiresAt: ISODateString
}

export interface LoginRequest {
  email: string
  password: string
  rememberMe: boolean
}

export interface RegisterEmployeeRequest {
  fullName: string
  email: string
  employeeCode: string
  designation: string
  departmentId: string
  locationId: string
  password: string
}

export interface UpdateProfileRequest {
  fullName: string
  phone: string | null
  locationId: string
}

export interface UserInput {
  role: Role
  fullName: string
  email: string
  phone: string | null
  employeeCode: string
  designation: string
  departmentId: string
  locationId: string
}

export interface UserListParams {
  role?: Role | 'all'
  departmentId?: string | 'all'
  search?: string
}

// ---- Reference data ----------------------------------------------------------

export interface Department {
  id: string
  code: string
  name: string
  description: string
  isActive: boolean
  createdAt: ISODateString
  /** Derived by the API. */
  employeeCount: number
  handlerCount: number
  /** Open grievances raised in the department. */
  openGrievances: number
}
export type DepartmentInput = Pick<Department, 'code' | 'name' | 'description' | 'isActive'>

export interface Location {
  id: string
  name: string
  description: string
  isActive: boolean
  createdAt: ISODateString
  employeeCount: number
  openGrievances: number
}
export type LocationInput = Pick<Location, 'name' | 'description' | 'isActive'>

export interface Category {
  id: string
  name: string
  description: string
  /** Department whose handlers are suggested when assigning. */
  responsibleDepartmentId: string | null
  isActive: boolean
  createdAt: ISODateString
  grievanceCount: number
  openGrievances: number
}
export type CategoryInput = Pick<Category, 'name' | 'description' | 'responsibleDepartmentId' | 'isActive'>

// ---- Grievances ----------------------------------------------------------------

export interface Attachment {
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number
  uploadedAt: ISODateString
  uploadedBy: UserRef
}

export type TimelineEventType =
  | 'SUBMITTED'
  | 'REVIEW_STARTED'
  | 'ASSIGNED'
  | 'REASSIGNED'
  | 'WORK_STARTED'
  | 'PROGRESS_UPDATE'
  | 'INTERNAL_REMARK'
  | 'PRIORITY_CHANGED'
  | 'INFO_REQUESTED'
  | 'INFO_PROVIDED'
  | 'WORK_RESUMED'
  | 'ESCALATED'
  | 'ESCALATION_RETURNED'
  | 'RESOLVED'
  | 'REOPENED'
  | 'CLOSED'
  | 'REJECTED'

export interface TimelineEvent {
  id: string
  type: TimelineEventType
  /** Set when the event changed the status. */
  fromStatus: GrievanceStatus | null
  toStatus: GrievanceStatus | null
  /** Text everyone with access to the grievance can read. */
  body: string | null
  /** Text only handlers and administrators receive. The API strips it for employees. */
  internalNote: string | null
  /** INTERNAL events are never sent to the employee. */
  visibility: 'PUBLIC' | 'INTERNAL'
  actor: UserRef
  at: ISODateString
}

export interface InfoRequest {
  question: string
  requestedBy: UserRef
  requestedAt: ISODateString
}

export interface Escalation {
  authority: string
  /** Null for employees: the reason is internal. */
  reason: string | null
  raisedBy: UserRef
  raisedAt: ISODateString
}

export interface Resolution {
  summary: string
  actionTaken: string
  resolvedBy: UserRef
  resolvedAt: ISODateString
}

/** Row shape returned by list endpoints. */
export interface GrievanceSummary {
  id: string
  reference: string
  title: string
  status: GrievanceStatus
  priority: Priority
  category: NamedRef
  /** Department the grievance was raised in. */
  department: NamedRef
  location: NamedRef
  employee: EmployeeRef
  handler: HandlerRef | null
  isConfidential: boolean
  attachmentCount: number
  createdAt: ISODateString
  updatedAt: ISODateString
  /** Target date derived from priority. */
  dueAt: ISODateString
  isOverdue: boolean
  resolvedAt: ISODateString | null
}

/** Full resource returned by GET /grievances/{id}. */
export interface GrievanceDetail extends GrievanceSummary {
  description: string
  attachments: Attachment[]
  timeline: TimelineEvent[]
  /** The unanswered question while status is PENDING_EMPLOYEE. */
  infoRequest: InfoRequest | null
  /** The undecided escalation while status is ESCALATED. */
  escalation: Escalation | null
  resolution: Resolution | null
  rejectionReason: string | null
  reopenCount: number
  /** Last moment the employee may reopen, while RESOLVED. */
  reopenUntil: ISODateString | null
}

export type SortField = 'createdAt' | 'updatedAt' | 'dueAt' | 'priority' | 'status' | 'reference' | 'title'
export type SortDirection = 'asc' | 'desc'

/** Named groups of statuses used by dashboards and filters. */
export type StatusGroup = 'open' | 'awaiting_assignment' | 'completed'
export type StatusFilter = GrievanceStatus | StatusGroup | 'all'

export interface GrievanceListParams {
  search?: string
  status?: StatusFilter
  categoryId?: string | 'all'
  departmentId?: string | 'all'
  locationId?: string | 'all'
  priority?: Priority | 'all'
  /** A handler's id, or 'unassigned'. */
  handlerId?: string | 'all' | 'unassigned'
  overdue?: boolean
  sort?: SortField
  direction?: SortDirection
  page?: number
  pageSize?: number
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface CreateGrievanceRequest {
  title: string
  categoryId: string
  departmentId: string
  locationId: string
  description: string
  priority: Priority
  isConfidential: boolean
  attachments: File[]
}

/**
 * Everything that moves a grievance through its lifecycle, as one tagged
 * union. The API exposes it as POST /grievances/{id}/actions.
 */
export type GrievanceAction =
  | { type: 'START_REVIEW' }
  | { type: 'REJECT'; reason: string }
  | { type: 'START_WORK' }
  | { type: 'REQUEST_INFO'; question: string }
  | { type: 'PROVIDE_INFO'; message: string; attachments: File[] }
  | { type: 'RESUME_WORK'; note: string }
  | { type: 'ESCALATE'; authority: string; reason: string }
  | { type: 'RETURN_ESCALATION'; direction: string }
  | { type: 'RESOLVE'; summary: string; actionTaken: string }
  | { type: 'REOPEN'; reason: string }
  | { type: 'CLOSE'; comment: string | null }
export type GrievanceActionType = GrievanceAction['type']

export interface AssignRequest {
  handlerId: string
  /** Internal note for the handler. */
  note: string | null
}

export interface AddRemarkRequest {
  body: string
  /** INTERNAL remarks are visible to handlers and administrators only. */
  visibility: 'PUBLIC' | 'INTERNAL'
}

/** Upload progress callback, 0–100. */
export type ProgressCallback = (percent: number) => void

export interface HandlerWorkload {
  handler: HandlerRef
  isActive: boolean
  open: number
  newlyAssigned: number
  inProgress: number
  pendingEmployee: number
  escalated: number
  overdue: number
  completed: number
}

// ---- Notifications ----------------------------------------------------------------

export interface Notification {
  id: string
  grievanceId: string
  reference: string
  type: TimelineEventType
  title: string
  body: string
  at: ISODateString
  isRead: boolean
}

// ---- Analytics --------------------------------------------------------------------

export type StatusCounts = Record<GrievanceStatus, number>
export type PriorityCounts = Record<Priority, number>

export interface Totals {
  total: number
  open: number
  overdue: number
  /** RESOLVED + CLOSED. */
  resolved: number
  rejected: number
  unassigned: number
  pendingEmployee: number
  escalated: number
  byStatus: StatusCounts
}

export interface BreakdownRow {
  id: string
  name: string
  total: number
  open: number
  overdue: number
  resolved: number
  rejected: number
}

export interface TrendBucket {
  /** Bucket start date (yyyy-mm-dd). */
  period: string
  label: string
  submitted: number
  resolved: number
  /** Mean days from submission to resolution, for those resolved in the bucket. */
  avgDays: number | null
}

export interface AdminDashboard {
  totals: Totals
  newThisWeek: number
  /** Open grievances by priority. */
  openByPriority: PriorityCounts
  byDepartment: BreakdownRow[]
  byCategory: BreakdownRow[]
  trend: TrendBucket[]
}

export interface ReportParams {
  /** Inclusive ISO dates (yyyy-mm-dd). */
  from: string
  to: string
  departmentId?: string | 'all'
  categoryId?: string | 'all'
}

export interface Report {
  params: ReportParams
  totals: Totals
  byPriority: PriorityCounts
  byDepartment: BreakdownRow[]
  byCategory: BreakdownRow[]
  byLocation: BreakdownRow[]
  byHandler: BreakdownRow[]
  trend: TrendBucket[]
  avgResolutionDays: number | null
  /** Share of resolved grievances that met their target date (0–1). */
  onTimeRate: number | null
}

export interface ActivityItem {
  id: string
  grievanceId: string
  reference: string
  title: string
  type: TimelineEventType
  toStatus: GrievanceStatus | null
  body: string | null
  actor: UserRef
  at: ISODateString
}
