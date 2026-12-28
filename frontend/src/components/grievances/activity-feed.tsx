import { History } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { grievancePath } from '@/config/roles'
import { useCurrentUser } from '@/features/auth/auth-context'
import { useActivity } from '@/hooks/queries'
import { formatRelative } from '@/lib/format'
import { EVENT_META } from './event-meta'

export function ActivityFeed({ limit = 8 }: { limit?: number }) {
  const { role } = useCurrentUser()
  const { data, isLoading } = useActivity(limit)
  if (isLoading) {
    return (
      <div className="space-y-3 p-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-10" />
        ))}
      </div>
    )
  }
  if (!data?.length) return <EmptyState icon={History} title="No activity yet" description="Updates on grievances appear here as they happen." />
  return (
    <ul className="divide-y divide-line">
      {data.map((a) => {
        const { title, icon: Icon } = EVENT_META[a.type]
        return (
          <li key={a.id}>
            <Link to={grievancePath(role, a.grievanceId)} className="flex gap-3 px-5 py-2.5 transition-colors hover:bg-primary-soft/50 focus-visible:-outline-offset-2">
              <Icon className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-ink">{title}</span>
                  <time dateTime={a.at} className="shrink-0 text-xs text-ink-subtle">
                    {formatRelative(a.at)}
                  </time>
                </span>
                <span className="block truncate text-[13px] text-ink-muted">{a.title}</span>
                <span className="block text-xs text-ink-subtle tabular">
                  {a.reference}, by {a.actor.fullName}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
