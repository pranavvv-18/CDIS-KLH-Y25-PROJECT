/** The shared list for departments, locations and categories: search, filter, edit, activate and deactivate. */
import { MoreHorizontal, Pencil, Power, SearchX } from 'lucide-react'
import * as React from 'react'
import { toast } from 'sonner'
import { ActiveBadge } from '@/components/active-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ListToolbar, countByActive, filterByActive, type ActiveFilter } from '@/components/list-toolbar'
import { Notice } from '@/components/notice'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'

interface Item {
  id: string
  name: string
  description: string
  isActive: boolean
}

export interface SetupColumn<T> {
  label: string
  numeric?: boolean
  render: (item: T) => React.ReactNode
}

export function SetupList<T extends Item>({
  items,
  noun,
  columns,
  onEdit,
  onSetActive,
  deactivateNote,
}: {
  items: T[] | undefined
  noun: string
  columns: SetupColumn<T>[]
  onEdit: (item: T) => void
  onSetActive: (item: T, isActive: boolean) => Promise<unknown>
  deactivateNote: string
}) {
  const [search, setSearch] = React.useState('')
  const [filter, setFilter] = React.useState<ActiveFilter>('all')
  const [target, setTarget] = React.useState<T | null>(null)
  if (!items) return <Skeleton className="m-5 h-72" />

  const term = search.trim().toLowerCase()
  const found = items.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(term))
  const rows = filterByActive(found, filter)

  async function setActive(item: T, isActive: boolean) {
    try {
      await onSetActive(item, isActive)
      toast.success(`${item.name} ${isActive ? 'activated' : 'deactivated'}`)
    } catch (err) {
      toast.error('Nothing was changed', { description: errorMessage(err) })
      throw err
    }
  }

  return (
    <>
      <ListToolbar search={search} onSearch={setSearch} placeholder={`Search ${noun === 'category' ? 'categories' : `${noun}s`}`} filter={filter} onFilter={setFilter} counts={countByActive(found)} />
      {rows.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="capitalize">{noun}</TableHead>
              {columns.map((c) => (
                <TableHead key={c.label} className={c.numeric ? 'text-right' : ''}>
                  {c.label}
                </TableHead>
              ))}
              <TableHead>Status</TableHead>
              <TableHead className="max-lg:sticky max-lg:right-0 max-lg:bg-surface-sunken">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((i) => (
              <TableRow key={i.id}>
                <TableCell className="min-w-64">
                  <span className="block font-semibold">{i.name}</span>
                  <span className="block max-w-[56ch] text-[13px] text-ink-subtle">{i.description}</span>
                </TableCell>
                {columns.map((c) => (
                  <TableCell key={c.label} className={cn('whitespace-nowrap', c.numeric && 'text-right')}>
                    {c.render(i)}
                  </TableCell>
                ))}
                <TableCell>
                  <ActiveBadge active={i.isActive} />
                </TableCell>
                <TableCell className="text-right max-lg:sticky max-lg:right-0 max-lg:bg-surface max-lg:shadow-[inset_0_-1px_0_var(--color-line)]">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" aria-label={`Actions for ${i.name}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => onEdit(i)}>
                        <Pencil /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => (i.isActive ? setTarget(i) : void setActive(i, true).catch(() => undefined))}>
                        <Power /> {i.isActive ? 'Deactivate' : 'Activate'}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <EmptyState
          icon={SearchX}
          title="Nothing matches"
          description="Try another search word, or show all."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('')
                setFilter('all')
              }}
            >
              Show all
            </Button>
          }
        />
      )}
      <ConfirmDialog
        open={!!target}
        onOpenChange={(o) => !o && setTarget(null)}
        title={`Deactivate ${target?.name ?? ''}?`}
        description={deactivateNote}
        confirmLabel="Deactivate"
        destructive
        onConfirm={() => (target ? setActive(target, false).then(() => undefined) : undefined)}
      />
    </>
  )
}

/** Dialog frame shared by the add and edit forms. */
export function FormDialog({
  title,
  description,
  error,
  busy,
  submitLabel,
  onSubmit,
  onClose,
  children,
}: {
  title: string
  description?: string
  error: string | null
  busy: boolean
  submitLabel: string
  onSubmit: (e: React.FormEvent) => void
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent {...(description ? {} : { 'aria-describedby': undefined })}>
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            {error && (
              <Notice tone="danger" role="alert">
                {error}
              </Notice>
            )}
            {children}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
