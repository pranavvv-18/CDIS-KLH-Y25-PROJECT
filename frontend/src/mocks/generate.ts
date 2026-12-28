/**
 * Builds the demonstration database.
 *
 * The dataset is deterministic (seeded PRNG), but dates are placed relative to
 * the moment it is generated so dashboards always have recent activity. Each
 * grievance is replayed through the same workflow engine that serves live
 * requests, so its status, handler and timeline always agree.
 */
import { ORGANISATION } from '@/config/organisation'
import type { GrievanceStatus, Priority } from '@/types'
import type { DemoDatabase, GrievanceRecord, UserRecord } from './records'
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  SCENARIOS,
  SEED_ADMINS,
  SEED_CATEGORIES,
  SEED_DEPARTMENTS,
  SEED_EMPLOYEES,
  SEED_HANDLERS,
  SEED_LOCATIONS,
  type Scenario,
} from './seed-data'
import { applyWorkflow, recordSubmission, type WorkflowInput } from './workflow'

/** Increase whenever the stored shape or the seed content changes. */
export const DB_VERSION = 2

const HOUR = 3_600_000
const DAY = 24 * HOUR

type Rng = () => number

function mulberry32(seed: number): Rng {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min)

function pick<T>(rng: Rng, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)]
  if (item === undefined) throw new Error('pick() from empty list')
  return item
}

interface Spec {
  key: string
  employeeId: string
  ageDays: number
  target: GrievanceStatus
  handlerId?: string
  priority?: Priority
  variant?: number
  /** Detours taken before the target status. */
  asked?: boolean
  escalated?: boolean
  reopened?: boolean
  /** The handler took much longer than usual, so the target date was probably missed. */
  slow?: boolean
}

/** Hand-placed grievances that make each demo account's screens meaningful. */
function featuredSpecs(): Spec[] {
  const me = DEMO_ACCOUNTS.employee
  const vivek = DEMO_ACCOUNTS.handler
  return [
    // Demo employee: one grievance in every interesting state.
    { key: 'water', variant: 0, employeeId: me, ageDays: 0.3, target: 'SUBMITTED' },
    { key: 'shuttle', variant: 0, employeeId: me, ageDays: 1.8, target: 'UNDER_REVIEW' },
    { key: 'conveyor', variant: 0, employeeId: me, ageDays: 3.4, target: 'PENDING_EMPLOYEE', handlerId: vivek },
    { key: 'biometric', variant: 0, employeeId: me, ageDays: 4.6, target: 'IN_PROGRESS', handlerId: 'u-hdl-6' },
    { key: 'double-shift', variant: 0, employeeId: me, ageDays: 6.5, target: 'ESCALATED', handlerId: 'u-hdl-5' },
    { key: 'overtime', variant: 0, employeeId: me, ageDays: 11, target: 'RESOLVED', handlerId: 'u-hdl-7', asked: true },
    { key: 'press-leak', variant: 0, employeeId: me, ageDays: 38, target: 'CLOSED', handlerId: vivek, asked: true },
    { key: 'shift-change', variant: 1, employeeId: me, ageDays: 61, target: 'REJECTED' },
    { key: 'canteen', variant: 0, employeeId: me, ageDays: 84, target: 'CLOSED', reopened: true },
    // Demo handler: new, active, waiting, escalated, overdue and finished work.
    { key: 'extruder-heat', variant: 0, employeeId: 'u-emp-2', ageDays: 1.4, target: 'ASSIGNED', handlerId: vivek },
    { key: 'press-leak', variant: 1, employeeId: 'u-emp-4', ageDays: 2.1, target: 'ASSIGNED', handlerId: vivek },
    { key: 'conveyor', variant: 1, employeeId: 'u-emp-4', ageDays: 7.6, target: 'IN_PROGRESS', handlerId: vivek },
    { key: 'extruder-heat', variant: 2, employeeId: 'u-emp-3', ageDays: 5.2, target: 'IN_PROGRESS', handlerId: vivek, asked: true },
    { key: 'press-leak', variant: 2, employeeId: 'u-emp-2', ageDays: 5.8, target: 'ESCALATED', handlerId: vivek },
    { key: 'conveyor', variant: 2, employeeId: 'u-emp-3', ageDays: 6.1, target: 'RESOLVED', handlerId: vivek },
    // Administrator: queues that need a decision.
    { key: 'racks', variant: 0, employeeId: 'u-emp-7', ageDays: 2.9, target: 'ESCALATED', handlerId: 'u-hdl-4' },
    { key: 'guard', variant: 0, employeeId: 'u-emp-18', ageDays: 0.2, target: 'SUBMITTED' },
    { key: 'compression-tester', variant: 0, employeeId: 'u-emp-5', ageDays: 3.1, target: 'IN_PROGRESS', handlerId: 'u-hdl-11' },
    { key: 'deduction', variant: 0, employeeId: 'u-emp-14', ageDays: 0.8, target: 'SUBMITTED' },
    { key: 'supervisor', variant: 0, employeeId: 'u-emp-8', ageDays: 6.8, target: 'IN_PROGRESS', handlerId: 'u-hdl-5' },
    { key: 'vpn', variant: 0, employeeId: 'u-emp-13', ageDays: 2.4, target: 'IN_PROGRESS', handlerId: 'u-hdl-10' },
    { key: 'lighting', variant: 0, employeeId: 'u-emp-10', ageDays: 5.9, target: 'UNDER_REVIEW' },
    { key: 'letter', variant: 0, employeeId: 'u-emp-12', ageDays: 17.5, target: 'ASSIGNED', handlerId: 'u-hdl-6' },
    { key: 'shuttle-safety', variant: 0, employeeId: 'u-emp-6', ageDays: 4.1, target: 'PENDING_EMPLOYEE', handlerId: 'u-hdl-9' },
    { key: 'ppe', variant: 0, employeeId: 'u-emp-18', ageDays: 1.2, target: 'ASSIGNED', handlerId: 'u-hdl-3' },
    { key: 'reimbursement', variant: 0, employeeId: 'u-emp-13', ageDays: 9.3, target: 'PENDING_EMPLOYEE', handlerId: 'u-hdl-7' },
    { key: 'washroom', variant: 0, employeeId: 'u-emp-9', ageDays: 3.7, target: 'IN_PROGRESS', handlerId: 'u-hdl-8' },
    { key: 'parking', variant: 1, employeeId: 'u-emp-15', ageDays: 2.6, target: 'UNDER_REVIEW' },
  ]
}

/** Completed history over the past six months, for lists and trends. */
function historySpecs(rng: Rng, count: number): Spec[] {
  const employees = SEED_EMPLOYEES.filter((e) => e.id !== DEMO_ACCOUNTS.employee)
  const specs: Spec[] = []
  for (let i = 0; i < count; i++) {
    const employee = pick(rng, employees)
    const s = pick(rng, SCENARIOS.filter((x) => x.departments.includes(employee.departmentId)))
    const ageDays = 12 + Math.pow(rng(), 1.05) * 164
    const rejected = !!s.rejection && rng() < 0.4
    const detour = rng()
    specs.push({
      key: s.key,
      employeeId: employee.id,
      ageDays,
      target: rejected ? 'REJECTED' : ageDays < 20 ? 'RESOLVED' : 'CLOSED',
      asked: detour < 0.3,
      escalated: !!s.escalation && detour > 0.72,
      reopened: detour > 0.45 && detour < 0.51,
      slow: ageDays > 25 && rng() < 0.3,
    })
  }
  return specs
}

/** Typical hours each step takes, before the priority factor. */
const PACE: Record<Priority, number> = { CRITICAL: 0.22, HIGH: 0.5, MEDIUM: 1, LOW: 1.45 }

interface Step {
  by: 'admin' | 'handler' | 'employee'
  hours: [number, number]
  input: WorkflowInput
}

function buildSteps(rng: Rng, spec: Spec, s: Scenario, handlerId: string): Step[] {
  const steps: Step[] = []
  const add = (by: Step['by'], hours: [number, number], input: WorkflowInput) => steps.push({ by, hours, input })
  const { target } = spec

  if (target === 'SUBMITTED') return steps
  add('admin', [2, 20], { type: 'START_REVIEW' })
  if (target === 'UNDER_REVIEW') return steps
  if (target === 'REJECTED') {
    add('admin', [6, 48], { type: 'REJECT', reason: s.rejection ?? 'This is already being handled under an earlier grievance, so this entry has been ended.' })
    return steps
  }
  add('admin', [2, 16], { type: 'ASSIGN', handlerId, note: rng() < 0.35 ? 'Please contact the employee before starting.' : null })
  if (target === 'ASSIGNED') return steps
  add('handler', [3, 22], { type: 'START_WORK' })

  if (spec.asked || target === 'PENDING_EMPLOYEE') {
    add('handler', [2, 12], { type: 'REQUEST_INFO', question: s.question })
    if (target === 'PENDING_EMPLOYEE') return steps
    add('employee', [3, 26], { type: 'PROVIDE_INFO', message: s.answer, attachments: [] })
  }
  s.progress.forEach((body) => add('handler', [6, 34], { type: 'REMARK', body, visibility: 'PUBLIC' }))
  if (rng() < 0.6) add('handler', [0.3, 5], { type: 'REMARK', body: s.internal, visibility: 'INTERNAL' })
  if (target === 'IN_PROGRESS') return steps

  if (s.escalation && (spec.escalated || target === 'ESCALATED')) {
    add('handler', [3, 20], { type: 'ESCALATE', authority: s.escalation.authority, reason: s.escalation.reason })
    if (target === 'ESCALATED') return steps
    add('admin', [6, 36], { type: 'RETURN_ESCALATION', direction: s.escalation.direction })
  }

  const resolve: WorkflowInput = { type: 'RESOLVE', ...s.resolution }
  add('handler', [12, 80], resolve)
  if (spec.reopened) {
    add('employee', [20, 90], { type: 'REOPEN', reason: 'The same problem came back after two days, so it is not fully fixed.' })
    add('handler', [3, 20], { type: 'START_WORK' })
    add('handler', [10, 30], { type: 'REMARK', body: 'Checked again on site. The first fix did not hold, so a permanent repair is under way.', visibility: 'PUBLIC' })
    add('handler', [12, 60], resolve)
  }
  if (target === 'CLOSED') {
    if (rng() < 0.7) add('employee', [8, 90], { type: 'CLOSE', comment: rng() < 0.5 ? 'Confirmed. Thank you.' : null })
    else add('admin', [150, 330], { type: 'CLOSE', comment: 'Closed after no further response from the employee.' })
  }
  return steps
}

export function generateDatabase(now = Date.now()): DemoDatabase {
  const rng = mulberry32(20261228)
  let counter = 0
  const newId = (p: string) => `${p}-${(++counter).toString(36)}`
  const iso = (t: number) => new Date(Math.round(t)).toISOString()
  const started = iso(now - 540 * DAY)

  const person = (p: (typeof SEED_EMPLOYEES)[number], role: UserRecord['role'], i: number): UserRecord => ({
    id: p.id,
    role,
    fullName: p.fullName,
    email: `${p.fullName.toLowerCase().replace(/[^a-z]+/g, '.')}@${ORGANISATION.emailDomain}`,
    password: DEMO_PASSWORD,
    phone: null,
    employeeCode: p.code,
    designation: p.designation,
    departmentId: p.departmentId,
    locationId: p.locationId,
    isActive: p.isActive ?? true,
    createdAt: iso(now - (500 - i * 13) * DAY),
  })

  const db: DemoDatabase = {
    version: DB_VERSION,
    generatedAt: iso(now),
    nextSequence: 1,
    users: [
      ...SEED_ADMINS.map((p, i) => person(p, 'admin', i)),
      ...SEED_HANDLERS.map((p, i) => person(p, 'handler', i)),
      ...SEED_EMPLOYEES.map((p, i) => person(p, 'employee', i)),
    ],
    departments: SEED_DEPARTMENTS.map((d) => ({ ...d, isActive: true, createdAt: started })),
    locations: SEED_LOCATIONS.map((l) => ({ ...l, isActive: true, createdAt: started })),
    categories: SEED_CATEGORIES.map((c) => ({ ...c, isActive: true, createdAt: started })),
    grievances: [],
    notifications: [],
  }
  const userById = (id: string) => {
    const u = db.users.find((x) => x.id === id)
    if (!u) throw new Error(`Seed refers to unknown user ${id}`)
    return u
  }

  const specs = [...featuredSpecs(), ...historySpecs(rng, 62)].sort((a, b) => b.ageDays - a.ageDays)

  for (const spec of specs) {
    const s = SCENARIOS.find((x) => x.key === spec.key)
    if (!s) throw new Error(`Unknown scenario ${spec.key}`)
    const employee = userById(spec.employeeId)
    const createdAt = now - spec.ageDays * DAY
    const variant = spec.variant !== undefined ? (s.variants[spec.variant] ?? '') : pick(rng, s.variants)
    const fill = (t: string) => {
      const out = t.replaceAll('{x}', variant)
      return out.charAt(0).toUpperCase() + out.slice(1)
    }

    const responsible = s.handledBy ?? SEED_CATEGORIES.find((c) => c.id === s.categoryId)?.responsibleDepartmentId
    const handlers = SEED_HANDLERS.filter((h) => h.departmentId === responsible)
    const handlerId = spec.handlerId ?? pick(rng, handlers).id
    const priority = spec.priority ?? s.priority
    const seq = db.nextSequence++

    const g: GrievanceRecord = {
      id: `grv-${seq}`,
      reference: `AGR-${new Date(createdAt).getFullYear()}-${String(seq).padStart(4, '0')}`,
      title: fill(s.title),
      description: fill(s.description),
      categoryId: s.categoryId,
      departmentId: employee.departmentId,
      locationId: employee.locationId,
      employeeId: employee.id,
      priority,
      isConfidential: !!s.confidential,
      status: 'SUBMITTED',
      handlerId: null,
      createdAt: iso(createdAt),
      updatedAt: iso(createdAt),
      targetFrom: iso(createdAt),
      resolvedAt: null,
      reopenCount: 0,
      attachments: (s.attachments ?? []).map((a) => ({
        id: newId('att'),
        fileName: a.name,
        mimeType: a.mime,
        sizeBytes: Math.round(a.kb * 1024 * between(rng, 0.85, 1.15)),
        uploadedAt: iso(createdAt),
        uploadedById: employee.id,
      })),
      timeline: [],
      infoRequest: null,
      escalation: null,
      resolution: null,
      rejectionReason: null,
    }
    recordSubmission(g, { db, actor: employee, at: g.createdAt, newId })

    const steps = buildSteps(rng, spec, s, handlerId)
    const admin = userById(rng() < 0.7 ? 'u-adm-1' : 'u-adm-2')
    const hours = steps.map((st) => between(rng, ...st.hours) * PACE[priority] * (spec.slow && st.by === 'handler' ? 3 : 1))
    // Compress the steps when needed, so nothing happens in the future.
    const available = (spec.ageDays * 24) * 0.9
    const scale = Math.min(1, available / Math.max(1, hours.reduce((a, b) => a + b, 0)))
    let t = createdAt
    steps.forEach((st, i) => {
      t += (hours[i] ?? 0) * scale * HOUR
      const actor = st.by === 'admin' ? admin : st.by === 'handler' ? userById(handlerId) : employee
      applyWorkflow(g, st.input, { db, actor, at: iso(t), newId })
    })
    db.grievances.push(g)
  }

  // Older notifications have been read, and very old ones are dropped.
  const readBefore = iso(now - 2.5 * DAY)
  const dropBefore = iso(now - 45 * DAY)
  db.notifications = db.notifications.filter((n) => n.at >= dropBefore).map((n) => ({ ...n, isRead: n.at < readBefore }))
  return db
}
