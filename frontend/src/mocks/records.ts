/**
 * Internal record shapes of the in-browser demo database. Private to the mock
 * layer: services map them to the API types in `@/types` before anything
 * reaches a component. They mirror the planned PostgreSQL tables.
 */
import type { GrievanceStatus, Priority, Role, TimelineEventType } from '@/types'

export interface UserRecord {
  id: string
  role: Role
  fullName: string
  email: string
  /** Demo only. A real backend stores a salted hash and never returns it. */
  password: string
  phone: string | null
  employeeCode: string
  designation: string
  departmentId: string
  locationId: string
  isActive: boolean
  createdAt: string
}

export interface DepartmentRecord {
  id: string
  code: string
  name: string
  description: string
  isActive: boolean
  createdAt: string
}

export interface LocationRecord {
  id: string
  name: string
  description: string
  isActive: boolean
  createdAt: string
}

export interface CategoryRecord {
  id: string
  name: string
  description: string
  responsibleDepartmentId: string | null
  isActive: boolean
  createdAt: string
}

export interface AttachmentRecord {
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number
  uploadedAt: string
  uploadedById: string
}

export interface EventRecord {
  id: string
  type: TimelineEventType
  fromStatus: GrievanceStatus | null
  toStatus: GrievanceStatus | null
  body: string | null
  internalNote: string | null
  visibility: 'PUBLIC' | 'INTERNAL'
  actorId: string
  at: string
}

export interface GrievanceRecord {
  id: string
  reference: string
  title: string
  description: string
  categoryId: string
  departmentId: string
  locationId: string
  employeeId: string
  priority: Priority
  isConfidential: boolean
  status: GrievanceStatus
  handlerId: string | null
  createdAt: string
  updatedAt: string
  /** The target date counts from here: submission, or the latest reopening. */
  targetFrom: string
  resolvedAt: string | null
  reopenCount: number
  attachments: AttachmentRecord[]
  timeline: EventRecord[]
  infoRequest: { question: string; requestedById: string; requestedAt: string } | null
  escalation: { authority: string; reason: string; raisedById: string; raisedAt: string } | null
  resolution: { summary: string; actionTaken: string; resolvedById: string; resolvedAt: string } | null
  rejectionReason: string | null
}

export interface NotificationRecord {
  id: string
  userId: string
  grievanceId: string
  type: TimelineEventType
  title: string
  body: string
  at: string
  isRead: boolean
}

export interface DemoDatabase {
  version: number
  generatedAt: string
  nextSequence: number
  users: UserRecord[]
  departments: DepartmentRecord[]
  locations: LocationRecord[]
  categories: CategoryRecord[]
  grievances: GrievanceRecord[]
  notifications: NotificationRecord[]
}
