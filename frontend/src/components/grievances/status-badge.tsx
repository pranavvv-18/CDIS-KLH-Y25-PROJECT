import { TriangleAlert } from 'lucide-react'
import { formatDate, formatDue } from '@/lib/format'
import { PRIORITY_LABEL, PRIORITY_RANK, STATUS_DESCRIPTION, STATUS_LABEL, isOpen } from '@/lib/lifecycle'
import { cn } from '@/lib/utils'
import type { GrievanceStatus, GrievanceSummary, Priority } from '@/types'
import { STATUS_TONE } from './status-meta'

export function StatusBadge({ status, className }: { status: GrievanceStatus; className?: string }) {
  const { badge, icon: Icon } = STATUS_TONE[status]
  return (
    <span
      title={STATUS_DESCRIPTION[status]}
      className={cn('inline-flex h-6 items-center gap-1.5 rounded-sm px-2 text-xs font-semibold whitespace-nowrap', badge, className)}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {/* The full label is long for a table cell; the title and detail page spell it out. */}
      {status === 'PENDING_EMPLOYEE' ? (
        <>
          <span aria-hidden>Pending Employee</span>
          <span className="sr-only">{STATUS_LABEL[status]}</span>
        </>
      ) : (
        STATUS_LABEL[status]
      )}
    </span>
  )
}

/** Four stacked courses plus the word, so colour is never the only signal. */
export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  const level = PRIORITY_RANK[priority] + 1
  const hot = level >= 3
  return (
    <span className={cn('inline-flex items-center align-middle gap-1.5 text-[13px] font-semibold whitespace-nowrap', hot ? 'text-danger' : 'text-ink-muted', className)}>
      <span className="flex flex-col-reverse gap-px" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn('h-[3px] w-3', i <= level ? (hot ? 'bg-danger' : 'bg-steel-600') : 'bg-line')} />
        ))}
      </span>
      {PRIORITY_LABEL[priority]}
    </span>
  )
}

export function Reference({ value, className }: { value: string; className?: string }) {
  return <span className={cn('text-[13px] font-semibold whitespace-nowrap text-steel-700 tabular', className)}>{value}</span>
}

/** Target date while open; blank once the work is finished. */
export function DueLabel({ row, className }: { row: Pick<GrievanceSummary, 'status' | 'dueAt' | 'isOverdue'>; className?: string }) {
  if (!isOpen(row.status)) return <span className={cn('text-[13px] text-ink-subtle', className)}>Finished</span>
  return (
    <time
      dateTime={row.dueAt}
      title={`Target date ${formatDate(row.dueAt)}`}
      className={cn('inline-flex items-center align-middle gap-1 text-[13px] whitespace-nowrap', row.isOverdue ? 'font-semibold text-danger' : 'text-ink-muted', className)}
    >
      {row.isOverdue && <TriangleAlert className="size-3.5" aria-hidden />}
      {formatDue(row.dueAt)}
    </time>
  )
}
