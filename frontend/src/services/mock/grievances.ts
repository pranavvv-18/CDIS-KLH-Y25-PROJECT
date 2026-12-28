import { UPLOAD_RULES } from '@/config/organisation'
import { PRIORITY_RANK, STATUS_RANK, statusMatches } from '@/lib/lifecycle'
import { commit, getDb, latency, newId, rememberFile, sessionFileUrl } from '@/mocks/db'
import type { AttachmentRecord, GrievanceRecord, UserRecord } from '@/mocks/records'
import { applyWorkflow, recordSubmission, type WorkflowInput } from '@/mocks/workflow'
import type { GrievanceDetail, GrievanceListParams } from '@/types'
import type { GrievanceService } from '../contracts'
import { ApiError } from '../errors'
import { findGrievance, requireActor, visibleTo } from './actor'
import { dueAt, identityWithheld, overdue, toDetail, toSummary } from './mappers'

/** Run one workflow step as the signed-in user, now, and save. */
export function transact(id: string, build: (actor: UserRecord, at: string) => WorkflowInput): GrievanceDetail {
  const actor = requireActor()
  const db = getDb()
  const stored = findGrievance(actor, id)
  const at = new Date().toISOString()
  // Work on a copy, so a rejected request leaves nothing half-changed.
  const draft = structuredClone(stored)
  applyWorkflow(draft, build(actor, at), { db, actor, at, newId })
  Object.assign(stored, draft)
  commit()
  return toDetail(db, stored, actor)
}

function assertFiles(files: File[], existing = 0) {
  if (existing + files.length > UPLOAD_RULES.maxFiles) throw new ApiError(422, `A grievance can have at most ${UPLOAD_RULES.maxFiles} files.`)
  for (const f of files) {
    if (!(UPLOAD_RULES.accept as readonly string[]).includes(f.type)) throw new ApiError(422, `${f.name}: only ${UPLOAD_RULES.acceptLabel} files are accepted.`)
    if (f.size > UPLOAD_RULES.maxFileBytes) throw new ApiError(422, `${f.name} is larger than 5 MB.`)
  }
}

/** Keep file details only. The demo has no server to store contents on. */
function storeFiles(files: File[], actor: UserRecord, at: string): AttachmentRecord[] {
  return files.map((f) => {
    const id = newId('att')
    rememberFile(id, f)
    return { id, fileName: f.name, mimeType: f.type, sizeBytes: f.size, uploadedAt: at, uploadedById: actor.id }
  })
}

function matches(g: GrievanceRecord, viewer: UserRecord, p: GrievanceListParams) {
  const is = (filter: string | undefined, value: string | null) => !filter || filter === 'all' || filter === value
  if (!statusMatches(p.status, g.status)) return false
  if (!is(p.categoryId, g.categoryId) || !is(p.departmentId, g.departmentId) || !is(p.locationId, g.locationId) || !is(p.priority, g.priority)) return false
  if (p.handlerId === 'unassigned' ? g.handlerId !== null : !is(p.handlerId, g.handlerId)) return false
  if (p.overdue && !overdue(g)) return false
  const q = p.search?.trim().toLowerCase()
  if (!q) return true
  const db = getDb()
  const employee = identityWithheld(g, viewer) ? undefined : db.users.find((u) => u.id === g.employeeId)
  const handler = db.users.find((u) => u.id === g.handlerId)
  const category = db.categories.find((c) => c.id === g.categoryId)
  const haystack = [g.reference, g.title, g.description, category?.name, employee?.fullName, employee?.employeeCode, handler?.fullName].join(' ').toLowerCase()
  return q.split(/\s+/).every((word) => haystack.includes(word))
}

export const mockGrievanceService: GrievanceService = {
  async list(params) {
    await latency()
    const viewer = requireActor()
    const db = getDb()
    const sort = params.sort ?? 'createdAt'
    const dir = params.direction === 'asc' ? 1 : -1
    const compare = (a: GrievanceRecord, b: GrievanceRecord) => {
      switch (sort) {
        case 'priority':
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
        case 'status':
          return STATUS_RANK[a.status] - STATUS_RANK[b.status]
        case 'dueAt':
          return dueAt(a).localeCompare(dueAt(b))
        default:
          return a[sort].localeCompare(b[sort])
      }
    }
    const rows = db.grievances
      .filter((g) => visibleTo(viewer, g) && matches(g, viewer, params))
      .sort((a, b) => compare(a, b) * dir || b.createdAt.localeCompare(a.createdAt))
    const pageSize = Math.max(1, params.pageSize ?? 10)
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
    const page = Math.min(Math.max(1, params.page ?? 1), totalPages)
    return {
      items: rows.slice((page - 1) * pageSize, page * pageSize).map((g) => toSummary(db, g, viewer)),
      total: rows.length,
      page,
      pageSize,
      totalPages,
    }
  },

  async get(id) {
    await latency(100, 240)
    const viewer = requireActor()
    return toDetail(getDb(), findGrievance(viewer, id), viewer)
  },

  async create(req, onProgress) {
    const actor = requireActor('employee')
    const db = getDb()
    if (!db.categories.some((c) => c.id === req.categoryId && c.isActive)) throw new ApiError(422, 'Choose a category from the list.', 'categoryId')
    if (!db.departments.some((d) => d.id === req.departmentId && d.isActive)) throw new ApiError(422, 'Choose a department from the list.', 'departmentId')
    if (!db.locations.some((l) => l.id === req.locationId && l.isActive)) throw new ApiError(422, 'Choose a location from the list.', 'locationId')
    assertFiles(req.attachments)

    // Simulated upload progress. Nothing leaves the browser.
    for (let i = 1; i <= 8; i++) {
      await new Promise((r) => setTimeout(r, req.attachments.length ? 110 : 45))
      onProgress?.(Math.round((i / 8) * 100))
    }

    const at = new Date().toISOString()
    const g: GrievanceRecord = {
      id: newId('grv'),
      reference: `AGR-${new Date().getFullYear()}-${String(db.nextSequence++).padStart(4, '0')}`,
      title: req.title.trim(),
      description: req.description.trim(),
      categoryId: req.categoryId,
      departmentId: req.departmentId,
      locationId: req.locationId,
      employeeId: actor.id,
      priority: req.priority,
      isConfidential: req.isConfidential,
      status: 'SUBMITTED',
      handlerId: null,
      createdAt: at,
      updatedAt: at,
      targetFrom: at,
      resolvedAt: null,
      reopenCount: 0,
      attachments: storeFiles(req.attachments, actor, at),
      timeline: [],
      infoRequest: null,
      escalation: null,
      resolution: null,
      rejectionReason: null,
    }
    recordSubmission(g, { db, actor, at, newId })
    db.grievances.push(g)
    commit()
    return toDetail(db, g, actor)
  },

  async act(id, action) {
    await latency(220, 420)
    return transact(id, (actor, at) => {
      if (action.type !== 'PROVIDE_INFO') return action
      assertFiles(action.attachments, findGrievance(actor, id).attachments.length)
      return { ...action, attachments: storeFiles(action.attachments, actor, at) }
    })
  },

  async addRemark(id, req) {
    await latency(200, 380)
    return transact(id, () => ({ type: 'REMARK', ...req }))
  },

  async setPriority(id, priority) {
    await latency(160, 300)
    return transact(id, () => ({ type: 'SET_PRIORITY', priority }))
  },

  async getAttachmentUrl(attachmentId) {
    await latency(80, 160)
    const viewer = requireActor()
    if (!getDb().grievances.some((g) => visibleTo(viewer, g) && g.attachments.some((a) => a.id === attachmentId))) {
      throw new ApiError(404, 'Attachment not found.')
    }
    return sessionFileUrl(attachmentId)
  },
}
