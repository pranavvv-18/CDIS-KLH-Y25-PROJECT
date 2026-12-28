/**
 * Every figure on a dashboard or report is computed here from the grievance
 * records, so it always agrees with the lists it links to.
 */
import { toISODate } from '@/lib/format'
import { isOpen } from '@/lib/lifecycle'
import { getDb, latency } from '@/mocks/db'
import type { GrievanceRecord } from '@/mocks/records'
import { GRIEVANCE_STATUSES, PRIORITIES, type ActivityItem, type BreakdownRow, type PriorityCounts, type StatusCounts, type Totals, type TrendBucket } from '@/types'
import type { AnalyticsService } from '../contracts'
import { requireActor, visibleTo } from './actor'
import { dueAt, overdue, visibleTimeline } from './mappers'

const DAY = 86_400_000

const isResolved = (g: GrievanceRecord) => g.status === 'RESOLVED' || g.status === 'CLOSED'
const daysToResolve = (g: GrievanceRecord) => (new Date(g.resolvedAt ?? g.createdAt).getTime() - new Date(g.createdAt).getTime()) / DAY
const mean = (n: number[]) => (n.length ? Math.round((n.reduce((a, b) => a + b, 0) / n.length) * 10) / 10 : null)

function totalsOf(rows: GrievanceRecord[]): Totals {
  const byStatus = Object.fromEntries(GRIEVANCE_STATUSES.map((s) => [s, 0])) as StatusCounts
  for (const g of rows) byStatus[g.status]++
  return {
    total: rows.length,
    open: rows.filter((g) => isOpen(g.status)).length,
    overdue: rows.filter(overdue).length,
    resolved: byStatus.RESOLVED + byStatus.CLOSED,
    rejected: byStatus.REJECTED,
    unassigned: byStatus.SUBMITTED + byStatus.UNDER_REVIEW,
    pendingEmployee: byStatus.PENDING_EMPLOYEE,
    escalated: byStatus.ESCALATED,
    byStatus,
  }
}

function priorityCounts(rows: GrievanceRecord[]): PriorityCounts {
  const counts = Object.fromEntries(PRIORITIES.map((p) => [p, 0])) as PriorityCounts
  for (const g of rows) counts[g.priority]++
  return counts
}

function breakdown(rows: GrievanceRecord[], key: (g: GrievanceRecord) => string | null, names: { id: string; name: string }[], none = 'Not yet assigned'): BreakdownRow[] {
  const map = new Map<string, BreakdownRow>()
  for (const g of rows) {
    const id = key(g) ?? 'none'
    const row = map.get(id) ?? { id, name: id === 'none' ? none : (names.find((n) => n.id === id)?.name ?? 'Removed'), total: 0, open: 0, overdue: 0, resolved: 0, rejected: 0 }
    row.total++
    if (isOpen(g.status)) row.open++
    if (overdue(g)) row.overdue++
    if (isResolved(g)) row.resolved++
    if (g.status === 'REJECTED') row.rejected++
    map.set(id, row)
  }
  return [...map.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
}

type Grain = 'day' | 'week' | 'month'

function bucketStart(d: Date, g: Grain) {
  if (g === 'month') return new Date(d.getFullYear(), d.getMonth(), 1)
  const offset = g === 'week' ? (d.getDay() + 6) % 7 : 0 // weeks start on Monday
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset)
}

function nextBucket(d: Date, g: Grain) {
  return g === 'month' ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() + (g === 'week' ? 7 : 1))
}

/** Submissions and resolutions per bucket. A grievance can count in two different buckets. */
function trendOf(rows: GrievanceRecord[], from: Date, toExclusive: Date, grain: Grain): TrendBucket[] {
  const buckets = new Map<string, { label: string; submitted: number; days: number[] }>()
  for (let b = bucketStart(from, grain); b < toExclusive; b = nextBucket(b, grain)) {
    const label = b.toLocaleDateString('en-IN', grain === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' })
    buckets.set(toISODate(b), { label, submitted: 0, days: [] })
  }
  const bucketFor = (iso: string) => {
    const d = new Date(iso)
    return d >= from && d < toExclusive ? buckets.get(toISODate(bucketStart(d, grain))) : undefined
  }
  for (const g of rows) {
    const submitted = bucketFor(g.createdAt)
    if (submitted) submitted.submitted++
    if (g.resolvedAt) bucketFor(g.resolvedAt)?.days.push(daysToResolve(g))
  }
  return [...buckets].map(([period, b]) => ({ period, label: b.label, submitted: b.submitted, resolved: b.days.length, avgDays: mean(b.days) }))
}

function parseDate(iso: string) {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const mockAnalyticsService: AnalyticsService = {
  async myTotals() {
    await latency()
    const user = requireActor()
    return totalsOf(getDb().grievances.filter((g) => visibleTo(user, g)))
  },

  async dashboard() {
    await latency()
    requireActor('admin')
    const db = getDb()
    const rows = db.grievances
    const now = new Date()
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    return {
      totals: totalsOf(rows),
      newThisWeek: rows.filter((g) => new Date(g.createdAt).getTime() >= now.getTime() - 7 * DAY).length,
      openByPriority: priorityCounts(rows.filter((g) => isOpen(g.status))),
      byDepartment: breakdown(rows, (g) => g.departmentId, db.departments),
      byCategory: breakdown(rows, (g) => g.categoryId, db.categories),
      trend: trendOf(rows, new Date(now.getFullYear(), now.getMonth() - 5, 1), tomorrow, 'month'),
    }
  },

  async report(params) {
    await latency(200, 400)
    requireActor('admin')
    const db = getDb()
    const from = parseDate(params.from)
    const end = parseDate(params.to)
    const toExclusive = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1)
    const scoped = db.grievances.filter(
      (g) =>
        (!params.departmentId || params.departmentId === 'all' || g.departmentId === params.departmentId) &&
        (!params.categoryId || params.categoryId === 'all' || g.categoryId === params.categoryId),
    )
    const rows = scoped.filter((g) => new Date(g.createdAt) >= from && new Date(g.createdAt) < toExclusive)
    const finished = rows.filter((g) => isResolved(g))
    const spanDays = (toExclusive.getTime() - from.getTime()) / DAY
    return {
      params,
      totals: totalsOf(rows),
      byPriority: priorityCounts(rows),
      byDepartment: breakdown(rows, (g) => g.departmentId, db.departments),
      byCategory: breakdown(rows, (g) => g.categoryId, db.categories),
      byLocation: breakdown(rows, (g) => g.locationId, db.locations),
      byHandler: breakdown(rows, (g) => g.handlerId, db.users.map((u) => ({ id: u.id, name: u.fullName }))),
      trend: trendOf(scoped, from, toExclusive, spanDays <= 31 ? 'day' : spanDays <= 120 ? 'week' : 'month'),
      avgResolutionDays: mean(finished.map(daysToResolve)),
      onTimeRate: finished.length ? finished.filter((g) => (g.resolvedAt ?? '') <= dueAt(g)).length / finished.length : null,
    }
  },

  async activity(limit) {
    await latency()
    const viewer = requireActor()
    const db = getDb()
    const items: ActivityItem[] = db.grievances
      .filter((g) => visibleTo(viewer, g))
      .flatMap((g) =>
        visibleTimeline(db, g, viewer).map((e) => ({
          id: e.id, grievanceId: g.id, reference: g.reference, title: g.title, type: e.type, toStatus: e.toStatus, body: e.body, actor: e.actor, at: e.at,
        })),
      )
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit)
  },
}
