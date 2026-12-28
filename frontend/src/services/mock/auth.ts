import { ORGANISATION } from '@/config/organisation'
import { commit, getDb, latency, newId } from '@/mocks/db'
import type { UserRecord } from '@/mocks/records'
import { DEMO_ACCOUNTS } from '@/mocks/seed-data'
import type { Session } from '@/types'
import type { AuthService } from '../contracts'
import { ApiError } from '../errors'
import { sessionStore } from '../session-store'
import { currentActor, demoToken, requireActor } from './actor'
import { toUser } from './mappers'
import { assertUnique } from './users'

const SESSION_HOURS = 12

function issueSession(user: UserRecord, remember: boolean): Session {
  const session = {
    user: toUser(user),
    accessToken: demoToken(user.id),
    expiresAt: new Date(Date.now() + SESSION_HOURS * 3_600_000).toISOString(),
  }
  sessionStore.set(session, remember)
  return session
}

const findByEmail = (email: string) => getDb().users.find((u) => u.email === email.trim().toLowerCase())

export const mockAuthService: AuthService = {
  async login({ email, password, rememberMe }) {
    await latency(300, 550)
    const user = findByEmail(email)
    if (!user || user.password !== password) throw new ApiError(401, 'The email or password is incorrect.')
    if (!user.isActive) throw new ApiError(403, 'This account is deactivated. Contact an administrator.')
    return issueSession(user, rememberMe)
  },

  async register(req) {
    await latency(400, 700)
    const db = getDb()
    const email = req.email.trim().toLowerCase()
    if (!email.endsWith(`@${ORGANISATION.emailDomain}`)) throw new ApiError(422, `Use an email ending in @${ORGANISATION.emailDomain}.`, 'email')
    assertUnique(email, req.employeeCode)
    if (!db.departments.some((d) => d.id === req.departmentId && d.isActive)) throw new ApiError(422, 'Choose a department.', 'departmentId')
    if (!db.locations.some((l) => l.id === req.locationId && l.isActive)) throw new ApiError(422, 'Choose a location.', 'locationId')
    const user: UserRecord = {
      id: newId('u-emp'),
      role: 'employee', // Self-registration can only ever create employee accounts.
      fullName: req.fullName.trim(),
      email,
      password: req.password,
      phone: null,
      employeeCode: req.employeeCode.trim().toUpperCase(),
      designation: req.designation.trim(),
      departmentId: req.departmentId,
      locationId: req.locationId,
      isActive: true,
      createdAt: new Date().toISOString(),
    }
    db.users.push(user)
    commit()
    return issueSession(user, false)
  },

  async registrationOptions() {
    await latency()
    const db = getDb()
    const active = (list: { id: string; name: string; isActive: boolean }[]) => list.filter((x) => x.isActive).map(({ id, name }) => ({ id, name }))
    return { departments: active(db.departments), locations: active(db.locations) }
  },

  async logout() {
    await latency(60, 120)
    sessionStore.clear()
  },

  async restoreSession() {
    const stored = sessionStore.get()
    const user = currentActor()
    if (!stored || !user || new Date(stored.expiresAt).getTime() < Date.now()) {
      sessionStore.clear()
      return null
    }
    const session = { ...stored, user: toUser(user) }
    sessionStore.update(session)
    return session
  },

  async requestPasswordReset() {
    await latency(400, 700)
  },

  async confirmPasswordReset(token, newPassword) {
    await latency(400, 700)
    const user = findByEmail(token)
    if (!user) throw new ApiError(422, 'This reset request is not valid. Start again with your work email.')
    user.password = newPassword
    commit()
  },

  async signInAsDemoRole(role) {
    await latency(150, 300)
    const user = getDb().users.find((u) => u.id === DEMO_ACCOUNTS[role])
    if (!user || !user.isActive || user.role !== role) {
      throw new ApiError(409, 'The demo account for this role was changed. Reset the demo data and try again.')
    }
    return issueSession(user, true)
  },

  async updateProfile(req) {
    await latency()
    const user = requireActor()
    user.fullName = req.fullName.trim()
    user.phone = req.phone?.trim() || null
    user.locationId = req.locationId
    commit()
    const stored = sessionStore.get()
    if (stored) sessionStore.update({ ...stored, user: toUser(user) })
    return toUser(user)
  },

  async changePassword(currentPassword, newPassword) {
    await latency()
    const user = requireActor()
    if (user.password !== currentPassword) throw new ApiError(422, 'Current password is incorrect.', 'currentPassword')
    user.password = newPassword
    commit()
  },
}
