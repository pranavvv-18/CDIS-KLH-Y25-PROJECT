import { Bell, CheckCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { EVENT_META } from '@/components/grievances/event-meta'
import { Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ROLE_HOME, grievancePath } from '@/config/roles'
import { useCurrentUser } from '@/features/auth/auth-context'
import { useMarkNotifications, useNotifications } from '@/hooks/queries'
import { formatDateTime, formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'

const STEP = 20

export function NotificationsPage() {
  const { role } = useCurrentUser()
  const { data, error } = useNotifications()
  const mark = useMarkNotifications()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [limit, setLimit] = useState(STEP)
  const unread = data?.filter((n) => !n.isRead).length ?? 0
  const items = data?.filter((n) => filter === 'all' || !n.isRead) ?? []

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Shown in this portal only. No email or text message is sent."
        breadcrumbs={[{ label: 'Dashboard', to: ROLE_HOME[role] }, { label: 'Notifications' }]}
        actions={
          <Button variant="secondary" disabled={!unread} loading={mark.isPending && mark.variables === 'all'} onClick={() => mark.mutate('all')}>
            <CheckCheck /> Mark all as read
          </Button>
        }
      />
      <Panel className="max-w-4xl">
        <Tabs
          value={filter}
          onValueChange={(v) => {
            setFilter(v as 'all' | 'unread')
            setLimit(STEP)
          }}
        >
          <TabsList className="px-4 pt-1">
            <TabsTrigger value="all">
              All <span className="font-normal tabular">{data?.length}</span>
            </TabsTrigger>
            <TabsTrigger value="unread">
              Unread <span className="font-normal tabular">{data && unread}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {error ? (
          <Notice tone="danger" role="alert" className="m-5">
            Notifications could not be loaded. {errorMessage(error)}
          </Notice>
        ) : !data ? (
          <Skeleton className="m-5 h-72" />
        ) : !items.length ? (
          <EmptyState icon={Bell} title={filter === 'unread' ? 'You are up to date' : 'No notifications yet'} description="You are notified here when a grievance changes." />
        ) : (
          <ul className="divide-y divide-line">
            {items.slice(0, limit).map((n) => {
              const { icon: Icon } = EVENT_META[n.type]
              return (
                <li key={n.id} className={cn('flex items-start gap-1 pr-3', !n.isRead && 'bg-primary-soft/50')}>
                  <Link
                    to={grievancePath(role, n.grievanceId)}
                    onClick={() => !n.isRead && mark.mutate(n.id)}
                    className="flex min-w-0 flex-1 gap-3 px-5 py-3 hover:bg-primary-soft/60 focus-visible:-outline-offset-2"
                  >
                    <Icon className={cn('mt-0.5 size-4 shrink-0', n.isRead ? 'text-ink-subtle' : 'text-primary')} aria-hidden />
                    <span className="min-w-0">
                      <span className={cn('block', !n.isRead && 'font-semibold')}>
                        {n.title}
                        {!n.isRead && <span className="sr-only"> (unread)</span>}
                      </span>
                      <span className="block text-[13px] text-ink-muted">{n.body}</span>
                      <span className="mt-0.5 block text-xs text-ink-subtle tabular">
                        {n.reference}, <time title={formatDateTime(n.at)}>{formatRelative(n.at)}</time>
                      </span>
                    </span>
                  </Link>
                  {!n.isRead && (
                    <Button size="sm" variant="ghost" className="mt-2.5" onClick={() => mark.mutate(n.id)} aria-label={`Mark as read: ${n.title}, ${n.reference}`}>
                      Mark as read
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {items.length > limit && (
          <div className="border-t border-line p-3 text-center">
            <Button variant="ghost" onClick={() => setLimit((l) => l + STEP)}>
              Show older notifications
            </Button>
          </div>
        )}
      </Panel>
    </>
  )
}
