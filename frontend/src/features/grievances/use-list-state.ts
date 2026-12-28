/** List filters, sort and page kept in the URL, so they survive navigation and dashboards can link to them. */
import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { isStatusGroup } from '@/lib/lifecycle'
import { GRIEVANCE_STATUSES, PRIORITIES, type GrievanceListParams, type Priority, type SortDirection, type SortField, type StatusFilter } from '@/types'

const SORTS: readonly SortField[] = ['createdAt', 'updatedAt', 'dueAt', 'priority', 'status', 'reference', 'title']
const includes = <T extends string>(list: readonly T[], v: string | null): v is T => (list as readonly (string | null)[]).includes(v)

export interface ListState {
  q: string
  status: StatusFilter
  category: string
  department: string
  location: string
  priority: Priority | 'all'
  handler: string
  overdue: boolean
  sort: SortField
  dir: SortDirection
  page: number
}

export function useListState(defaultSort: SortField = 'createdAt', defaultDir: SortDirection = 'desc') {
  const [params, setParams] = useSearchParams()

  const state = useMemo<ListState>(() => {
    const status = params.get('status')
    const priority = params.get('priority')
    const sort = params.get('sort')
    const dir = params.get('dir')
    return {
      q: params.get('q') ?? '',
      status: status && (includes(GRIEVANCE_STATUSES, status) || isStatusGroup(status)) ? status : 'all',
      category: params.get('category') ?? 'all',
      department: params.get('department') ?? 'all',
      location: params.get('location') ?? 'all',
      priority: includes(PRIORITIES, priority) ? priority : 'all',
      handler: params.get('handler') ?? 'all',
      overdue: params.get('overdue') === 'true',
      sort: includes(SORTS, sort) ? sort : defaultSort,
      dir: dir === 'asc' || dir === 'desc' ? dir : defaultDir,
      page: Math.max(1, Math.floor(Number(params.get('page'))) || 1),
    }
  }, [params, defaultSort, defaultDir])

  const update = useCallback(
    (patch: Partial<ListState>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('page') // any other change starts from the first page
          for (const [k, v] of Object.entries(patch)) {
            if (v === '' || v === 'all' || v === false || (k === 'page' && v === 1)) next.delete(k)
            else next.set(k, String(v))
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const toggleSort = useCallback(
    (field: SortField) => update({ sort: field, dir: state.sort === field && state.dir === 'desc' ? 'asc' : 'desc' }),
    [state.sort, state.dir, update],
  )

  const filtersActive =
    state.q !== '' || state.overdue || [state.status, state.category, state.department, state.location, state.priority, state.handler].some((v) => v !== 'all')

  const clear = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams])

  return { state, update, toggleSort, filtersActive, clear }
}

export function toListParams(s: ListState, pageSize = 10): GrievanceListParams {
  return {
    search: s.q || undefined,
    status: s.status,
    categoryId: s.category,
    departmentId: s.department,
    locationId: s.location,
    priority: s.priority,
    handlerId: s.handler,
    overdue: s.overdue || undefined,
    sort: s.sort,
    direction: s.dir,
    page: s.page,
    pageSize,
  }
}
