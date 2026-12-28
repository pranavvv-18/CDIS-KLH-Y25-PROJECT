/**
 * Service interfaces: the boundary between the UI and the data source.
 *
 * Today they are implemented by `./mock/*` (in-browser demo data). When the
 * FastAPI backend exists, an HTTP implementation of these interfaces is added
 * and selected in `./index.ts`. Pages, hooks and components do not change.
 * Endpoint details are in docs/API_CONTRACT.md.
 */
import type {
  ActivityItem,
  AddRemarkRequest,
  AdminDashboard,
  AssignRequest,
  Category,
  CategoryInput,
  CreateGrievanceRequest,
  Department,
  DepartmentInput,
  GrievanceAction,
  GrievanceDetail,
  GrievanceListParams,
  GrievanceSummary,
  HandlerWorkload,
  Location,
  LocationInput,
  LoginRequest,
  Notification,
  Paginated,
  Priority,
  ProgressCallback,
  RegisterEmployeeRequest,
  Report,
  ReportParams,
  Role,
  Session,
  Totals,
  UpdateProfileRequest,
  User,
  UserInput,
  UserListParams,
} from '@/types'

export interface AuthService {
  /** POST /auth/login */
  login(req: LoginRequest): Promise<Session>
  /** POST /auth/register (creates employee accounts only) */
  register(req: RegisterEmployeeRequest): Promise<Session>
  /** GET /auth/registration-options: active departments and locations, before sign-in. */
  registrationOptions(): Promise<{ departments: { id: string; name: string }[]; locations: { id: string; name: string }[] }>
  /** POST /auth/logout */
  logout(): Promise<void>
  /** GET /auth/me: restores the current session, or null. */
  restoreSession(): Promise<Session | null>
  /** POST /auth/password-reset: always succeeds, so it never reveals which accounts exist. */
  requestPasswordReset(email: string): Promise<void>
  /** POST /auth/password-reset/confirm. The real API needs an emailed token; the demo uses the email itself. */
  confirmPasswordReset(token: string, newPassword: string): Promise<void>
  /** Demonstration only: sign in as the demo account for a role. No real equivalent. */
  signInAsDemoRole(role: Role): Promise<Session>
  /** PATCH /users/me */
  updateProfile(req: UpdateProfileRequest): Promise<User>
  /** POST /auth/change-password */
  changePassword(currentPassword: string, newPassword: string): Promise<void>
}

export interface GrievanceService {
  /** GET /grievances: the server limits results to what the caller may see. */
  list(params: GrievanceListParams): Promise<Paginated<GrievanceSummary>>
  /** GET /grievances/{id} */
  get(id: string): Promise<GrievanceDetail>
  /** POST /grievances (multipart: fields + files) */
  create(req: CreateGrievanceRequest, onProgress?: ProgressCallback): Promise<GrievanceDetail>
  /** POST /grievances/{id}/actions: every lifecycle step except assignment. */
  act(id: string, action: GrievanceAction): Promise<GrievanceDetail>
  /** POST /grievances/{id}/remarks */
  addRemark(id: string, req: AddRemarkRequest): Promise<GrievanceDetail>
  /** PATCH /grievances/{id} */
  setPriority(id: string, priority: Priority): Promise<GrievanceDetail>
  /** GET /attachments/{id}/url: short-lived download URL (S3 presigned later). */
  getAttachmentUrl(attachmentId: string): Promise<string | null>
}

export interface AssignmentService {
  /** PUT /grievances/{id}/assignment: assigns, or reassigns when a handler is set. */
  assign(grievanceId: string, req: AssignRequest): Promise<GrievanceDetail>
  /** GET /assignments/workload */
  workload(): Promise<HandlerWorkload[]>
}

export interface UserService {
  /** GET /users */
  list(params: UserListParams): Promise<User[]>
  /** POST /users */
  create(input: UserInput): Promise<User>
  /** PUT /users/{id} */
  update(id: string, input: UserInput): Promise<User>
  /** PATCH /users/{id} */
  setActive(id: string, isActive: boolean): Promise<User>
}

/** GET, POST and PUT on a setup resource. */
export interface SetupService<T, Input> {
  list(): Promise<T[]>
  create(input: Input): Promise<T>
  update(id: string, input: Input): Promise<T>
}

export interface NotificationService {
  /** GET /notifications: newest first, for the signed-in user. */
  list(): Promise<Notification[]>
  /** POST /notifications/{id}/read */
  markRead(id: string): Promise<void>
  /** POST /notifications/read-all */
  markAllRead(): Promise<void>
}

export interface AnalyticsService {
  /** GET /analytics/me: totals over the grievances the caller can see. */
  myTotals(): Promise<Totals>
  /** GET /analytics/dashboard (administrators) */
  dashboard(): Promise<AdminDashboard>
  /** GET /analytics/report (administrators) */
  report(params: ReportParams): Promise<Report>
  /** GET /activity?limit: events on grievances the caller can see. */
  activity(limit: number): Promise<ActivityItem[]>
}

/** Demonstration only. Removed with the mock layer. */
export interface DemoService {
  reset(): Promise<void>
}

export interface Services {
  auth: AuthService
  grievances: GrievanceService
  assignments: AssignmentService
  users: UserService
  departments: SetupService<Department, DepartmentInput>
  locations: SetupService<Location, LocationInput>
  categories: SetupService<Category, CategoryInput>
  notifications: NotificationService
  analytics: AnalyticsService
  demo: DemoService
}
