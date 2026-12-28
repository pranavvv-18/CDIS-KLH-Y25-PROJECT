/**
 * Session state for the UI. Role-based routing here is PRESENTATION logic: it
 * decides which screens to show. It is not security. The FastAPI backend
 * authenticates every request and enforces every permission itself.
 */
import { useQueryClient } from '@tanstack/react-query'
import * as React from 'react'
import { toast } from 'sonner'
import { api, errorMessage, onSessionEnded } from '@/services'
import type { LoginRequest, RegisterEmployeeRequest, Role, Session, User } from '@/types'

interface AuthContextValue {
  user: User | null
  ready: boolean
  login(req: LoginRequest): Promise<Session>
  register(req: RegisterEmployeeRequest): Promise<Session>
  logout(): Promise<void>
  switchDemoRole(role: Role): Promise<Session>
  /** Re-read the session, e.g. after the demo data was reset. */
  refresh(): Promise<Session | null>
  setUser(user: User): void
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient()
  const [user, setUser] = React.useState<User | null>(null)
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    api.auth
      .restoreSession()
      .then((s) => !cancelled && setUser(s?.user ?? null))
      .catch((err: unknown) => !cancelled && toast.error('Your session could not be checked', { description: errorMessage(err) }))
      .finally(() => !cancelled && setReady(true))
    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(
    () =>
      onSessionEnded(() => {
        setUser(null)
        qc.clear()
        toast.info('Your session has ended', { description: 'Sign in again to continue.' })
      }),
    [qc],
  )

  const value = React.useMemo<AuthContextValue>(() => {
    // Never carry one account's cached data into another account's session.
    async function start(request: Promise<Session>) {
      const s = await request
      qc.clear()
      setUser(s.user)
      return s
    }
    return {
      user,
      ready,
      login: (req) => start(api.auth.login(req)),
      register: (req) => start(api.auth.register(req)),
      switchDemoRole: (role) => start(api.auth.signInAsDemoRole(role)),
      async logout() {
        await api.auth.logout()
        setUser(null)
        qc.clear()
      },
      async refresh() {
        const s = await api.auth.restoreSession()
        setUser(s?.user ?? null)
        await qc.invalidateQueries()
        return s
      },
      setUser,
    }
  }, [user, ready, qc])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

/** For screens that are only rendered inside a role guard. */
export function useCurrentUser(): User {
  const { user } = useAuth()
  if (!user) throw new Error('useCurrentUser called outside an authenticated route')
  return user
}
