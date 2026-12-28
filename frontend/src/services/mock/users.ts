import { isOpen } from '@/lib/lifecycle'
import { commit, getDb, latency, newId } from '@/mocks/db'
import { DEMO_PASSWORD } from '@/mocks/seed-data'
import type { UserInput } from '@/types'
import type { UserService } from '../contracts'
import { ApiError } from '../errors'
import { requireActor } from './actor'
import { toUser } from './mappers'

export function assertUnique(email: string, employeeCode: string, exceptId?: string) {
  const others = getDb().users.filter((u) => u.id !== exceptId)
  if (others.some((u) => u.email === email.trim().toLowerCase())) throw new ApiError(409, 'An account with this email already exists.', 'email')
  if (others.some((u) => u.employeeCode === employeeCode.trim().toUpperCase())) throw new ApiError(409, 'This employee ID is already registered.', 'employeeCode')
}

function clean(input: UserInput, exceptId?: string) {
  const db = getDb()
  assertUnique(input.email, input.employeeCode, exceptId)
  if (!db.departments.some((d) => d.id === input.departmentId)) throw new ApiError(422, 'Choose a department.', 'departmentId')
  if (!db.locations.some((l) => l.id === input.locationId)) throw new ApiError(422, 'Choose a location.', 'locationId')
  return {
    role: input.role,
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone?.trim() || null,
    employeeCode: input.employeeCode.trim().toUpperCase(),
    designation: input.designation.trim(),
    departmentId: input.departmentId,
    locationId: input.locationId,
  }
}

/** A handler with open work cannot be removed from the role until it is reassigned. */
function assertNoOpenWork(id: string) {
  const open = getDb().grievances.filter((g) => g.handlerId === id && isOpen(g.status)).length
  if (open) throw new ApiError(409, `This handler has ${open} open grievance${open === 1 ? '' : 's'}. Reassign the open work first.`)
}

export const mockUserService: UserService = {
  async list(params) {
    await latency()
    requireActor('admin')
    const q = params.search?.trim().toLowerCase()
    return getDb()
      .users.filter((u) => !params.role || params.role === 'all' || u.role === params.role)
      .filter((u) => !params.departmentId || params.departmentId === 'all' || u.departmentId === params.departmentId)
      .filter((u) => !q || [u.fullName, u.email, u.employeeCode, u.designation].join(' ').toLowerCase().includes(q))
      .map(toUser)
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  },

  async create(input) {
    await latency(300, 500)
    requireActor('admin')
    // Demo: new accounts get the shared demo password. A real backend would send an invitation.
    const user = { id: newId('u'), ...clean(input), password: DEMO_PASSWORD, isActive: true, createdAt: new Date().toISOString() }
    getDb().users.push(user)
    commit()
    return toUser(user)
  },

  async update(id, input) {
    await latency(300, 500)
    const admin = requireActor('admin')
    const user = getDb().users.find((u) => u.id === id)
    if (!user) throw new ApiError(404, 'User not found.')
    if (user.role !== input.role) {
      if (admin.id === id) throw new ApiError(409, 'You cannot change your own role.', 'role')
      if (user.role === 'handler') assertNoOpenWork(id)
    }
    Object.assign(user, clean(input, id))
    commit()
    return toUser(user)
  },

  async setActive(id, isActive) {
    await latency(200, 350)
    const admin = requireActor('admin')
    if (admin.id === id) throw new ApiError(409, 'You cannot deactivate your own account.')
    const user = getDb().users.find((u) => u.id === id)
    if (!user) throw new ApiError(404, 'User not found.')
    if (!isActive && user.role === 'handler') assertNoOpenWork(id)
    user.isActive = isActive
    commit()
    return toUser(user)
  },
}
