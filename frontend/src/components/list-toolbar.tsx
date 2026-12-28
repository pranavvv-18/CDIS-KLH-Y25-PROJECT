import { Search } from 'lucide-react'
import { Input } from './ui/input'
import { Tabs, TabsList, TabsTrigger } from './ui/tabs'

export type ActiveFilter = 'all' | 'active' | 'inactive'

/** Search box + active/inactive tabs for setup lists. */
export function ListToolbar({
  search,
  onSearch,
  placeholder,
  filter,
  onFilter,
  counts,
}: {
  search: string
  onSearch: (v: string) => void
  placeholder: string
  filter: ActiveFilter
  onFilter: (v: ActiveFilter) => void
  counts: Record<ActiveFilter, number>
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-line px-5 pt-3 sm:flex-row sm:items-end sm:justify-between">
      <Tabs value={filter} onValueChange={(v) => onFilter(v as ActiveFilter)}>
        <TabsList className="border-0">
          {(['all', 'active', 'inactive'] as const).map((k) => (
            <TabsTrigger key={k} value={k}>
              {k === 'all' ? 'All' : k === 'active' ? 'Active' : 'Inactive'}
              <span className="rounded-sm bg-steel-100 px-1.5 text-[11px] text-ink-muted tabular">{counts[k]}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="relative pb-3 sm:w-72">
        <Search className="pointer-events-none absolute top-[18px] left-3 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
        <Input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="pl-9" />
      </div>
    </div>
  )
}

export function filterByActive<T extends { isActive: boolean }>(items: T[], filter: ActiveFilter) {
  return items.filter((i) => filter === 'all' || (filter === 'active' ? i.isActive : !i.isActive))
}

export function countByActive<T extends { isActive: boolean }>(items: T[]): Record<ActiveFilter, number> {
  const active = items.filter((i) => i.isActive).length
  return { all: items.length, active, inactive: items.length - active }
}
