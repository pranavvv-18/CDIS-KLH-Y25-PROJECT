import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { ROLE_HOME } from '@/config/roles'
import { useAuth } from '@/features/auth/auth-context'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function NotFoundPage() {
  useDocumentTitle('Page not found')
  const { user } = useAuth()
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ground px-6">
      <div className="max-w-md">
        <h1 className="wide text-2xl font-bold text-steel-900">Page not found</h1>
        <p className="mt-2 text-ink-muted">The address may be mistyped, or the page may have moved.</p>
        <Button asChild className="mt-5">
          <Link to={user ? ROLE_HOME[user.role] : '/login'}>{user ? 'Go to my dashboard' : 'Go to sign in'}</Link>
        </Button>
      </div>
    </div>
  )
}
