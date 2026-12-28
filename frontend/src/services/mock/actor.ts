/**
 * Resolves the "current user" for mock requests from the stored session,
 * standing in for the backend's token check. It provides NO security: anything
 * in the browser can be changed by the user. Real authorisation belongs to the
 * FastAPI backend.
 */
import { getDb } from '@/mocks/db'
import type { GrievanceRecord, UserRecord } from '@/mocks/records'
import type { Role } from '@/types'
import { ApiError } from '../errors'
import { sessionStore } from '../session-store'

export function demoToken(userId: string) {
  return `demo.${userId}`
}

export function currentActor(): UserRecord | null {
  const userId = sessionStore.get()?.accessToken.split('.')[1]
  const user = getDb().users.find((u) => u.id === userId)
  return user?.isActive ? user : null
}

export function requireActor(...roles: Role[]): UserRecord {
  const user = currentActor()
  if (!user) throw new ApiError(401, 'Your session has ended. Sign in again.')
  if (roles.length && !roles.includes(user.role)) throw new ApiError(403, 'You do not have permission to do that.')
  return user
}

/** Employees see their own grievances, handlers their assignments, administrators everything. */
export function visibleTo(user: UserRecord, g: GrievanceRecord) {
  if (user.role === 'admin') return true
  return user.role === 'employee' ? g.employeeId === user.id : g.handlerId === user.id
}

export function findGrievance(user: UserRecord, id: string) {
  const g = getDb().grievances.find((x) => x.id === id)
  // Same answer for "missing" and "not yours", so nothing is revealed.
  if (!g || !visibleTo(user, g)) throw new ApiError(404, 'Grievance not found.')
  return g
}
