import { EyeOff } from 'lucide-react'
import { ROLE_LABEL } from '@/config/roles'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TimelineEvent } from '@/types'
import { EVENT_META } from './event-meta'

/** Everything that happened, newest first. Internal text is marked as internal. */
export function Timeline({ events }: { events: TimelineEvent[] }) {
  return (
    <ol>
      {events.toReversed().map((e, i, all) => {
        const { title, icon: Icon, tone } = EVENT_META[e.type]
        const internal = e.visibility === 'INTERNAL'
        return (
          <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < all.length - 1 && <span aria-hidden className="absolute top-7 bottom-0 left-[13px] w-px bg-line" />}
            <span aria-hidden className={cn('relative flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-muted', tone)}>
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="font-semibold text-steel-900">{title}</p>
                <time dateTime={e.at} className="text-xs text-ink-subtle tabular">
                  {formatDateTime(e.at)}
                </time>
              </div>
              <p className="text-[13px] text-ink-subtle">
                {e.actor.fullName}, {ROLE_LABEL[e.actor.role].toLowerCase()}
              </p>
              {e.body && !internal && <p className="mt-1.5 max-w-[72ch] leading-relaxed whitespace-pre-line text-ink">{e.body}</p>}
              {(internal ? e.body : e.internalNote) && (
                <div className="mt-2 max-w-[72ch] rounded-md border border-dashed border-line-strong bg-surface-sunken px-3 py-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-subtle">
                    <EyeOff className="size-3" aria-hidden /> Internal, not visible to the employee
                  </p>
                  <p className="mt-1 leading-relaxed whitespace-pre-line text-ink">{internal ? e.body : e.internalNote}</p>
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
