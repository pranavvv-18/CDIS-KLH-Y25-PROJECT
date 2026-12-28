import { Navigate, Outlet, useLocation } from 'react-router'
import type { Role } from '@/types'
import { ROLE_HOME } from '@/config/roles'
import { useAuth } from './auth-context'
import { FullPageLoader } from '@/components/full-page-loader'

/** Shows a role's screens only to that role (presentation only; see auth-context). */
export function RequireRole({ role }: { role: Role }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <FullPageLoader />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (user.role !== role) return <Navigate to={ROLE_HOME[user.role]} replace />
  return <Outlet />
}

/** Login and registration are for signed-out visitors. */
export function RedirectIfSignedIn() {
  const { user, ready } = useAuth()
  if (!ready) return <FullPageLoader />
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />
  return <Outlet />
}

export function RootRedirect() {
  const { user, ready } = useAuth()
  if (!ready) return <FullPageLoader />
  return <Navigate to={user ? ROLE_HOME[user.role] : '/login'} replace />
}
