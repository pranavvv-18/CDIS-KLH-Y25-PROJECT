import { useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Notice } from '@/components/notice'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAssign, useCategories, useWorkload } from '@/hooks/queries'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'
import type { GrievanceSummary } from '@/types'

export function AssignButton({ grievance }: { grievance: GrievanceSummary }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} aria-label={`${grievance.handler ? 'Reassign' : 'Assign'} ${grievance.reference}`}>
        {grievance.handler ? 'Reassign' : 'Assign'}
      </Button>
      <AssignDialog grievance={grievance} open={open} onOpenChange={setOpen} />
    </>
  )
}

export function AssignDialog({ grievance, open, onOpenChange }: { grievance: GrievanceSummary; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        {/* Mounted only while open, so each opening starts clean. */}
        <AssignForm grievance={grievance} close={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function AssignForm({ grievance: g, close }: { grievance: GrievanceSummary; close: () => void }) {
  const id = useId()
  const assign = useAssign(g.id)
  const workload = useWorkload()
  const categories = useCategories()
  const [handlerId, setHandlerId] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const responsible = categories.data?.find((c) => c.id === g.category.id)?.responsibleDepartmentId
  const handlers = (workload.data ?? [])
    .filter((w) => w.isActive && w.handler.id !== g.handler?.id)
    .map((w) => ({ ...w, suggested: w.handler.department.id === responsible }))
    // Suggested department first, then the lightest workload.
    .sort((a, b) => Number(b.suggested) - Number(a.suggested) || a.open - b.open || a.handler.fullName.localeCompare(b.handler.fullName))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!handlerId) return setError('Choose a handler.')
    try {
      const d = await assign.mutateAsync({ handlerId, note: note.trim() || null })
      toast.success(g.handler ? 'Handler changed' : 'Handler assigned', { description: `${d.reference} is now with ${d.handler?.fullName}.` })
      close()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>{g.handler ? 'Reassign grievance' : 'Assign a handler'}</DialogTitle>
        <DialogDescription>
          {g.reference}: {g.title}
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        {g.handler && (
          <Notice>
            {g.handler.fullName} is the current handler.
            {g.status === 'PENDING_EMPLOYEE' && ' The unanswered question to the employee is withdrawn.'}
            {g.status === 'ESCALATED' && ' Reassigning also settles the escalation.'}
          </Notice>
        )}
        <fieldset>
          <legend className="text-[13px] font-semibold">Handler</legend>
          <p className="mb-2 text-[13px] text-ink-subtle">Handlers from the department responsible for {g.category.name} are listed first.</p>
          <div className="max-h-72 divide-y divide-line overflow-y-auto rounded-md border border-line-strong">
            {workload.isLoading && <Skeleton className="m-3 h-32" />}
            {handlers.map(({ handler, open, overdue, suggested }) => (
              <label
                key={handler.id}
                className={cn(
                  'flex cursor-pointer items-center gap-3 px-3 py-2.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-primary',
                  handlerId === handler.id ? 'bg-primary-soft' : 'hover:bg-surface-sunken',
                )}
              >
                <input
                  type="radio"
                  name={`${id}-handler`}
                  value={handler.id}
                  checked={handlerId === handler.id}
                  onChange={() => {
                    setHandlerId(handler.id)
                    setError(null)
                  }}
                  className="size-4 accent-primary"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {handler.fullName}
                    {suggested && <span className="ml-2 text-xs font-semibold text-st-resolved">Suggested</span>}
                  </span>
                  <span className="block truncate text-[13px] text-ink-subtle">
                    {handler.designation}, {handler.department.name}
                  </span>
                </span>
                <span className="shrink-0 text-right text-[13px] text-ink-muted tabular">
                  {open} open
                  {overdue > 0 && <span className="block text-xs text-danger">{overdue} overdue</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field id={`${id}-note`} label="Note to the handler" optional hint="Internal. The employee does not see it.">
          <Textarea id={`${id}-note`} rows={2} maxLength={300} className="min-h-16" value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={`${id}-note-hint`} />
        </Field>
        {error && (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" loading={assign.isPending}>
          {g.handler ? 'Reassign' : 'Assign handler'}
        </Button>
      </DialogFooter>
    </form>
  )
}
