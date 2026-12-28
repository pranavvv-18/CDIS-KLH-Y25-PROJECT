import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCategories, useDepartments, useLocations, useWorkload } from '@/hooks/queries'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { PRIORITY_LABEL, STATUS_GROUPS, STATUS_LABEL } from '@/lib/lifecycle'
import { GRIEVANCE_STATUSES, PRIORITIES, type StatusGroup } from '@/types'
import type { ListState } from './use-list-state'

export type FilterKey = 'status' | 'category' | 'department' | 'location' | 'priority' | 'handler' | 'overdue'

const GROUPS = Object.keys(STATUS_GROUPS) as StatusGroup[]

export function GrievanceFilters({
  state,
  update,
  clear,
  filtersActive,
  show,
  searchPlaceholder,
}: {
  state: ListState
  update: (patch: Partial<ListState>) => void
  clear: () => void
  filtersActive: boolean
  show: FilterKey[]
  searchPlaceholder: string
}) {
  const categories = useCategories()
  const departments = useDepartments()
  const locations = useLocations()
  const workload = useWorkload(show.includes('handler'))
  const byName = (list?: { id: string; name: string }[]) => list?.map((x) => ({ value: x.id, label: x.name })) ?? []

  const selects: { key: Exclude<FilterKey, 'overdue'>; label: string; all: string; options: { value: string; label: string }[] }[] = [
    {
      key: 'status',
      label: 'status',
      all: 'Any status',
      options: [...GROUPS.map((g) => ({ value: g, label: STATUS_GROUPS[g].label })), ...GRIEVANCE_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))],
    },
    { key: 'priority', label: 'priority', all: 'Any priority', options: PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] })) },
    { key: 'category', label: 'category', all: 'Any category', options: byName(categories.data) },
    { key: 'department', label: 'department', all: 'Any department', options: byName(departments.data) },
    { key: 'location', label: 'location', all: 'Any location', options: byName(locations.data) },
    {
      key: 'handler',
      label: 'handler',
      all: 'Any handler',
      options: [{ value: 'unassigned', label: 'No handler yet' }, ...(workload.data?.map((w) => ({ value: w.handler.id, label: w.handler.fullName })) ?? [])],
    },
  ]

  return (
    <div className="flex flex-col gap-2.5 border-b border-line px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <SearchBox value={state.q} onChange={(q) => update({ q })} placeholder={searchPlaceholder} />
        {show.includes('overdue') && (
          <label className="flex h-9 cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-muted">
            <Checkbox checked={state.overdue} onCheckedChange={(v) => update({ overdue: v === true })} /> Overdue only
          </label>
        )}
        {filtersActive && (
          <Button variant="ghost" size="sm" onClick={clear}>
            <X /> Clear filters
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:flex">
        {selects
          .filter((s) => show.includes(s.key))
          .map((s) => (
            <Select key={s.key} value={state[s.key]} onValueChange={(v) => update({ [s.key]: v })}>
              <SelectTrigger className="xl:w-auto xl:min-w-36 xl:flex-1" aria-label={`Filter by ${s.label}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{s.all}</SelectItem>
                {s.options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
      </div>
    </div>
  )
}

/** Search field that waits for a pause in typing before it reports a change. */
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [text, setText] = useState(value)
  const debounced = useDebouncedValue(text, 250)
  const sent = useRef(value)

  // Follow outside changes: the top search box, "Clear filters", back and forward.
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value
      setText(value)
    }
  }, [value])
  useEffect(() => {
    if (debounced === text && debounced !== sent.current) {
      sent.current = debounced
      onChange(debounced)
    }
  }, [debounced, text, onChange])

  return (
    <div className="relative w-full sm:w-80">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
      <Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="pl-9" />
    </div>
  )
}
