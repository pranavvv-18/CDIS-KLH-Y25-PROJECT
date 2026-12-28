/**
 * Convert private demo records into API types for a particular viewer. This is
 * where confidentiality is applied: employees never receive internal remarks,
 * and handlers never receive the name behind a confidential grievance.
 */
import { dueDate, isOpen, isOverdue } from '@/lib/lifecycle'
import type { CategoryRecord, DemoDatabase, DepartmentRecord, GrievanceRecord, LocationRecord, UserRecord } from '@/mocks/records'
import { reopenUntil } from '@/mocks/workflow'
import type { Category, Department, EmployeeRef, GrievanceDetail, GrievanceSummary, HandlerRef, Location, NamedRef, TimelineEvent, User, UserRef } from '@/types'

export function toUser({ password: _password, ...user }: UserRecord): User {
  return user
}

function named(list: { id: string; name: string }[], id: string): NamedRef {
  return { id, name: list.find((x) => x.id === id)?.name ?? 'Removed' }
}

export function identityWithheld(g: GrievanceRecord, viewer: UserRecord) {
  return g.isConfidential && viewer.role === 'handler'
}

export function userRef(db: DemoDatabase, id: string, g?: GrievanceRecord, viewer?: UserRecord): UserRef {
  const u = db.users.find((x) => x.id === id)
  if (g && viewer && id === g.employeeId && identityWithheld(g, viewer)) return { id: 'withheld', fullName: 'Name withheld', role: 'employee' }
  return u ? { id: u.id, fullName: u.fullName, role: u.role } : { id, fullName: 'Former user', role: 'employee' }
}

function employeeRef(db: DemoDatabase, g: GrievanceRecord, viewer: UserRecord): EmployeeRef {
  const withheld = identityWithheld(g, viewer)
  const u = db.users.find((x) => x.id === g.employeeId)
  return { ...userRef(db, g.employeeId, g, viewer), employeeCode: withheld ? null : (u?.employeeCode ?? null), withheld }
}

export function handlerRef(db: DemoDatabase, u: UserRecord): HandlerRef {
  return { id: u.id, fullName: u.fullName, role: u.role, designation: u.designation, department: named(db.departments, u.departmentId) }
}

export function dueAt(g: GrievanceRecord) {
  return dueDate(g.targetFrom, g.priority)
}

export function overdue(g: GrievanceRecord) {
  return isOverdue(g.status, dueAt(g))
}

export function toSummary(db: DemoDatabase, g: GrievanceRecord, viewer: UserRecord): GrievanceSummary {
  const handler = db.users.find((u) => u.id === g.handlerId)
  return {
    id: g.id,
    reference: g.reference,
    title: g.title,
    status: g.status,
    priority: g.priority,
    category: named(db.categories, g.categoryId),
    department: named(db.departments, g.departmentId),
    location: named(db.locations, g.locationId),
    employee: employeeRef(db, g, viewer),
    handler: handler ? handlerRef(db, handler) : null,
    isConfidential: g.isConfidential,
    attachmentCount: g.attachments.length,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
    dueAt: dueAt(g),
    isOverdue: overdue(g),
    resolvedAt: g.resolvedAt,
  }
}

/** The events a viewer may read, with internal text removed for employees. */
export function visibleTimeline(db: DemoDatabase, g: GrievanceRecord, viewer: UserRecord): TimelineEvent[] {
  const isEmployee = viewer.role === 'employee'
  return g.timeline
    .filter((e) => !isEmployee || e.visibility === 'PUBLIC')
    .map(({ actorId, ...e }) => ({ ...e, internalNote: isEmployee ? null : e.internalNote, actor: userRef(db, actorId, g, viewer) }))
}

export function toDetail(db: DemoDatabase, g: GrievanceRecord, viewer: UserRecord): GrievanceDetail {
  const ref = (id: string) => userRef(db, id, g, viewer)
  return {
    ...toSummary(db, g, viewer),
    description: g.description,
    attachments: g.attachments.map(({ uploadedById, ...a }) => ({ ...a, uploadedBy: ref(uploadedById) })),
    timeline: visibleTimeline(db, g, viewer),
    infoRequest: g.infoRequest && { question: g.infoRequest.question, requestedAt: g.infoRequest.requestedAt, requestedBy: ref(g.infoRequest.requestedById) },
    escalation: g.escalation && {
      authority: g.escalation.authority,
      reason: viewer.role === 'employee' ? null : g.escalation.reason,
      raisedAt: g.escalation.raisedAt,
      raisedBy: ref(g.escalation.raisedById),
    },
    resolution: g.resolution && {
      summary: g.resolution.summary,
      actionTaken: g.resolution.actionTaken,
      resolvedAt: g.resolution.resolvedAt,
      resolvedBy: ref(g.resolution.resolvedById),
    },
    rejectionReason: g.rejectionReason,
    reopenCount: g.reopenCount,
    reopenUntil: reopenUntil(g),
  }
}

const openIn = (db: DemoDatabase, match: (g: GrievanceRecord) => boolean) => db.grievances.filter((g) => match(g) && isOpen(g.status)).length

export function toDepartment(db: DemoDatabase, d: DepartmentRecord): Department {
  const people = db.users.filter((u) => u.departmentId === d.id && u.isActive)
  return {
    ...d,
    employeeCount: people.length,
    handlerCount: people.filter((u) => u.role === 'handler').length,
    openGrievances: openIn(db, (g) => g.departmentId === d.id),
  }
}

export function toLocation(db: DemoDatabase, l: LocationRecord): Location {
  return {
    ...l,
    employeeCount: db.users.filter((u) => u.locationId === l.id && u.isActive).length,
    openGrievances: openIn(db, (g) => g.locationId === l.id),
  }
}

export function toCategory(db: DemoDatabase, c: CategoryRecord): Category {
  return {
    ...c,
    grievanceCount: db.grievances.filter((g) => g.categoryId === c.id).length,
    openGrievances: openIn(db, (g) => g.categoryId === c.id),
  }
}
