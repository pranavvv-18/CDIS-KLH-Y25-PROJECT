/**
 * The signature element: a grievance's stages as a course of tiles. Laid tiles
 * are passed stages, the coloured tile is where it stands, and outlined tiles
 * are still to come. Pending and Escalated are detours from In Progress, so
 * they recolour and rename that tile instead of adding a new one.
 */
import { Check, X } from 'lucide-react'
import { MAIN_STAGES, STATUS_DESCRIPTION, STATUS_LABEL, isOpen, stageIndex } from '@/lib/lifecycle'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { GrievanceDetail, GrievanceStatus } from '@/types'

const CURRENT: Partial<Record<GrievanceStatus, string>> = {
  PENDING_EMPLOYEE: 'bg-amber',
  ESCALATED: 'bg-st-escalated',
  RESOLVED: 'bg-st-resolved',
  CLOSED: 'bg-st-resolved',
}

/** Six small tiles for tables and lists. The status badge beside it carries the words. */
export function StageMeter({ status, className }: { status: GrievanceStatus; className?: string }) {
  const at = stageIndex(status)
  return (
    <span aria-hidden className={cn('flex gap-[2px]', className)}>
      {MAIN_STAGES.map((s, i) => (
        <span
          key={s}
          className={cn(
            'h-1.5 w-3.5',
            status === 'REJECTED' ? 'bg-danger/60' : i < at ? 'bg-steel-600' : i === at ? (CURRENT[status] ?? 'bg-primary') : 'bg-line',
          )}
        />
      ))}
    </span>
  )
}

/** The full course on the detail page. */
export function StageCourse({ grievance: g }: { grievance: GrievanceDetail }) {
  const rejected = g.timeline.find((e) => e.toStatus === 'REJECTED')
  const at = rejected ? stageIndex(rejected.fromStatus ?? 'SUBMITTED') : stageIndex(g.status)
  /** Latest time each stage was reached. Reopening clears the stages after it. */
  const reached = (s: GrievanceStatus) => g.timeline.findLast((e) => e.toStatus === s)?.at

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-line">
      <ol aria-label="Stages" className="grid gap-px max-md:grid-cols-1 md:grid-cols-6">
        {MAIN_STAGES.map((s, i) => {
          const isCurrent = i === at
          const isLaid = i < at
          const label = isCurrent ? STATUS_LABEL[g.status] : STATUS_LABEL[s]
          const date = isCurrent && rejected ? rejected.at : isCurrent ? reached(g.status) : isLaid ? reached(s) : undefined
          return (
            <li
              key={s}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'flex items-center gap-3 px-3.5 py-2 md:min-h-[68px] md:flex-col md:items-start md:justify-between md:gap-1 md:py-2.5',
                isLaid && 'bg-steel-700 text-white',
                isCurrent && 'text-white',
                isCurrent && (rejected ? 'bg-danger' : g.status === 'PENDING_EMPLOYEE' ? 'bg-st-pending' : (CURRENT[g.status] ?? 'bg-primary')),
                !isLaid && !isCurrent && 'bg-surface text-ink-subtle',
              )}
            >
              <span className="flex w-full items-center justify-between gap-2 text-[13px] leading-tight font-semibold max-md:flex-1 max-md:justify-start">
                {label}
                {isLaid && <Check className="size-3.5 shrink-0" aria-label="done" />}
                {isCurrent && rejected && <X className="size-3.5 shrink-0" aria-hidden />}
              </span>
              <span className={cn('text-xs tabular', isLaid || isCurrent ? 'text-white/80' : 'text-ink-subtle')}>
                {date ? formatDate(date) : rejected ? 'Not reached' : 'To come'}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="bg-surface px-3.5 py-2.5 text-[13px] text-ink-muted">
        {STATUS_DESCRIPTION[g.status]}
        {isOpen(g.status) && ` Target date ${formatDate(g.dueAt)}.`}
        {g.reopenCount > 0 && ` Reopened ${g.reopenCount === 1 ? 'once' : `${g.reopenCount} times`}.`}
      </p>
    </div>
  )
}
