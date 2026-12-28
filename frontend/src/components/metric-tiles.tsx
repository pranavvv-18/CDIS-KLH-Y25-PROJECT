import { Link } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export interface Metric {
  label: string
  value: number | string | undefined
  /** What the number means, or what to do about it. */
  note: string
  /** The list this number counts. */
  to?: string
  tone?: 'danger' | 'amber'
}

/** Figures laid edge to edge with 1px joints. Each links to the exact list it counts. */
export function MetricTiles({ items, label }: { items: Metric[]; label: string }) {
  return (
    <ul
      aria-label={label}
      className={cn(
        'mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line',
        items.length === 5 ? 'max-lg:[&>li:last-child]:col-span-2 lg:grid-cols-5' : items.length === 6 ? 'sm:grid-cols-3 xl:grid-cols-6' : 'lg:grid-cols-4',
      )}
    >
      {items.map((m) => {
        // Colour appears only when there is something to act on.
        const alert = m.tone && Number(m.value) > 0
        const body = (
          <>
            <span className="text-[13px] font-semibold text-ink-muted">{m.label}</span>
            {m.value === undefined ? (
              <Skeleton className="my-1 h-7 w-12" />
            ) : (
              <span className={cn('wide my-0.5 text-[28px] leading-none font-bold tracking-[-0.02em] tabular', alert ? (m.tone === 'danger' ? 'text-danger' : 'text-st-pending') : 'text-steel-900')}>
                {m.value}
              </span>
            )}
            <span className="text-xs leading-snug text-ink-subtle">{m.note}</span>
          </>
        )
        const shell = cn('flex h-full flex-col gap-1 border-t-2 bg-surface px-4 py-3.5', alert ? (m.tone === 'danger' ? 'border-t-danger' : 'border-t-amber') : 'border-t-transparent')
        return (
          <li key={m.label}>
            {m.to ? (
              <Link to={m.to} className={cn(shell, 'transition-colors hover:bg-primary-soft/50 focus-visible:-outline-offset-2')}>
                {body}
              </Link>
            ) : (
              <div className={shell}>{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
