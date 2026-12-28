import type { Session, User } from '@/types'
import type { AuthService } from '../contracts'
import { ApiError } from '../errors'
import { http, renewSession, setSession } from './client'

export const httpAuthService: AuthService = {
  async login(req) {
    const session = await http.open<Session>('/auth/login', req)
    setSession(session)
    return session
  },
  async register(req) {
    const session = await http.open<Session>('/auth/register', req)
    setSession(session)
    return session
  },
  registrationOptions: () => http.get('/auth/registration-options'),
  async logout() {
    // The cookie can only be cleared by the server, so a failure is reported and the user stays signed in.
    await http.open('/auth/logout', undefined)
    setSession(null)
  },
  restoreSession: renewSession,
  requestPasswordReset: (email) => http.open('/auth/password-reset', { email }),
  confirmPasswordReset: (token, newPassword) => http.open('/auth/password-reset/confirm', { token, newPassword }),
  signInAsDemoRole: () => Promise.reject(new ApiError(404, 'Demo accounts without a password exist only in mock mode.')),
  updateProfile: (req) => http.patch<User>('/users/me', req),
  changePassword: (currentPassword, newPassword) => http.post('/auth/change-password', { currentPassword, newPassword }),
}
