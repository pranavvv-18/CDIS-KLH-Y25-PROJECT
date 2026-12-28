import { ArrowDown, ArrowUp, ArrowUpDown, EyeOff, Paperclip } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { grievancePath } from '@/config/roles'
import { useCurrentUser } from '@/features/auth/auth-context'
import { formatDate, formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { GrievanceSummary, SortDirection, SortField } from '@/types'
import { StageMeter } from './stage-course'
import { DueLabel, PriorityBadge, Reference, StatusBadge } from './status-badge'

export type ColumnKey = 'reference' | 'title' | 'employee' | 'department' | 'priority' | 'handler' | 'status' | 'due' | 'createdAt' | 'updatedAt'

const COLUMNS: Record<ColumnKey, { label: string; sort?: SortField; className?: string }> = {
  reference: { label: 'Grievance ID', sort: 'reference' },
  title: { label: 'Title', sort: 'title', className: 'min-w-40' },
  employee: { label: 'Employee' },
  department: { label: 'Department' },
  priority: { label: 'Priority', sort: 'priority' },
  handler: { label: 'Handler' },
  status: { label: 'Status', sort: 'status' },
  due: { label: 'Target', sort: 'dueAt' },
  createdAt: { label: 'Submitted', sort: 'createdAt' },
  updatedAt: { label: 'Last updated', sort: 'updatedAt' },
}

interface Props {
  rows: GrievanceSummary[] | undefined
  columns: ColumnKey[]
  caption: string
  empty: React.ReactNode
  fetching?: boolean
  sort?: { field: SortField; dir: SortDirection; onToggle: (f: SortField) => void }
  rowActions?: (row: GrievanceSummary) => React.ReactNode
  /** What to show in the handler column when there is no handler, such as an assign button. */
  unassigned?: (row: GrievanceSummary) => React.ReactNode
  /** Columns shown only on very wide screens, so the table does not scroll on a laptop. */
  wideOnly?: ColumnKey[]
}

export function GrievanceTable({ rows, columns, caption, empty, fetching, sort, rowActions, unassigned, wideOnly = [] }: Props) {
  const { role } = useCurrentUser()
  const navigate = useNavigate()
  const wide = (c: ColumnKey) => wideOnly.includes(c) && 'hidden min-[1500px]:table-cell'

  if (!rows) return <TableSkeleton />
  if (!rows.length) return empty

  return (
    <div className={cn('transition-opacity duration-150', fetching && 'opacity-60')} aria-busy={fetching || undefined}>
      <div className="hidden xl:block">
        <Table>
          <caption className="sr-only">{caption}</caption>
          <TableHeader>
            <TableRow>
              {columns.map((c) => {
                const { label, sort: field, className } = COLUMNS[c]
                const active = sort && field === sort.field
                const Arrow = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
                return (
                  <TableHead key={c} className={cn(className, wide(c))} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {sort && field ? (
                      <button type="button" onClick={() => sort.onToggle(field)} className="-mx-1.5 inline-flex items-center gap-1 rounded-sm px-1.5 py-1 hover:bg-steel-100 hover:text-ink">
                        {label}
                        <Arrow className={cn('size-3.5', active ? 'text-primary' : 'opacity-40')} aria-hidden />
                      </button>
                    ) : (
                      label
                    )}
                  </TableHead>
                )
              })}
              {rowActions && (
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                className="group cursor-pointer hover:bg-primary-soft/40"
                onClick={(e) => {
                  // Portalled dialogs bubble React events up to the row; only react to clicks inside it.
                  if (!e.currentTarget.contains(e.target as Node) || (e.target as HTMLElement).closest('a,button')) return
                  void navigate(grievancePath(role, row.id))
                }}
              >
                {columns.map((c) => (
                  <TableCell key={c} className={cn(wide(c), c === 'title' ? 'w-full max-w-0' : 'whitespace-nowrap')}>
                    <Cell column={c} row={row} href={grievancePath(role, row.id)} unassigned={unassigned} />
                  </TableCell>
                ))}
                {rowActions && <TableCell className="text-right whitespace-nowrap">{rowActions(row)}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Phones and tablets: one stacked entry per grievance. */}
      <ul className="divide-y divide-line xl:hidden">
        {rows.map((row) => (
          <li key={row.id} className="px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <Reference value={row.reference} />
              <StatusBadge status={row.status} />
            </div>
            <Link to={grievancePath(role, row.id)} className="mt-1 block text-[15px] font-semibold text-ink hover:text-primary">
              {row.title}
            </Link>
            <p className="mt-0.5 text-[13px] text-ink-subtle">
              {[row.category.name, columns.includes('employee') ? row.employee.fullName : null, columns.includes('handler') ? (row.handler?.fullName ?? 'No handler yet') : null]
                .filter(Boolean)
                .join(', ')}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <PriorityBadge priority={row.priority} />
              <DueLabel row={row} />
              {rowActions && <span className="ml-auto">{rowActions(row)}</span>}
              {unassigned && !row.handler && row.status !== 'REJECTED' && <span className="ml-auto">{unassigned(row)}</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Two({ top, bottom }: { top: React.ReactNode; bottom: React.ReactNode }) {
  return (
    <div className="leading-snug">
      <p className="max-w-40 truncate text-[13px] text-ink">{top}</p>
      <p className="max-w-40 truncate text-xs text-ink-subtle">{bottom}</p>
    </div>
  )
}

function Cell({ column, row, href, unassigned }: { column: ColumnKey; row: GrievanceSummary; href: string; unassigned?: Props['unassigned'] }) {
  switch (column) {
    case 'reference':
      return <Reference value={row.reference} />
    case 'title':
      return (
        <>
          <Link to={href} title={row.title} className="block truncate font-semibold text-ink group-hover:text-primary">
            {row.title}
          </Link>
          <p className="flex items-center gap-2 text-xs text-ink-subtle">
            <span className="truncate">{row.category.name}</span>
            {row.attachmentCount > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <Paperclip className="size-3" aria-hidden />
                {row.attachmentCount}
                <span className="sr-only"> attachments</span>
              </span>
            )}
            {row.isConfidential && (
              <span className="inline-flex items-center gap-1 font-semibold text-st-escalated">
                <EyeOff className="size-3" aria-hidden /> Confidential
              </span>
            )}
          </p>
        </>
      )
    case 'employee':
      return <Two top={row.employee.fullName} bottom={row.employee.employeeCode ?? 'Confidential'} />
    case 'department':
      return <Two top={row.department.name} bottom={row.location.name} />
    case 'priority':
      return <PriorityBadge priority={row.priority} />
    case 'handler':
      return row.handler ? <Two top={row.handler.fullName} bottom={row.handler.department.name} /> : row.status !== 'REJECTED' && unassigned ? unassigned(row) : <span className="text-[13px] text-ink-subtle">No handler yet</span>
    case 'status':
      return (
        <div className="flex flex-col items-start gap-1.5">
          <StatusBadge status={row.status} />
          <StageMeter status={row.status} />
        </div>
      )
    case 'due':
      return <DueLabel row={row} />
    case 'createdAt':
      return <time className="text-[13px] text-ink-muted">{formatDate(row.createdAt)}</time>
    case 'updatedAt':
      return (
        <time title={formatDate(row.updatedAt)} className="text-[13px] text-ink-muted">
          {formatRelative(row.updatedAt)}
        </time>
      )
  }
}

function TableSkeleton() {
  return (
    <div className="px-5 py-2" role="status" aria-label="Loading grievances">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-6 border-b border-line py-3.5 last:border-0">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="hidden h-4 w-24 md:block" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  )
}
