import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { useAddRemark } from '@/hooks/queries'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'

const KINDS = {
  PUBLIC: { label: 'Progress update', field: 'Update for the employee', hint: 'The employee is notified and can read this.', submit: 'Post update', done: 'Progress update posted' },
  INTERNAL: { label: 'Internal remark', field: 'Internal remark', hint: 'Only handlers and administrators can read this.', submit: 'Add internal remark', done: 'Internal remark added' },
} as const

export function RemarkForm({ grievanceId }: { grievanceId: string }) {
  const add = useAddRemark(grievanceId)
  const [visibility, setVisibility] = useState<keyof typeof KINDS>('PUBLIC')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | undefined>()
  const kind = KINDS[visibility]

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (body.trim().length < 5) return setError('Write at least 5 characters.')
    try {
      await add.mutateAsync({ body: body.trim(), visibility })
      toast.success(kind.done)
      setBody('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className={cn('flex flex-col gap-3 px-5 py-4', visibility === 'INTERNAL' && 'bg-surface-sunken')}>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-1">
        <legend className="sr-only">Who can read it</legend>
        {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => (
          <label key={k} className="flex cursor-pointer items-center gap-2 font-semibold">
            <input type="radio" name="visibility" checked={visibility === k} onChange={() => setVisibility(k)} className="size-4 accent-primary" />
            {KINDS[k].label}
          </label>
        ))}
      </fieldset>
      <Field id="remark" label={kind.field} hint={kind.hint} error={error}>
        <Textarea
          id="remark"
          rows={2}
          maxLength={1000}
          className="min-h-18"
          value={body}
          aria-invalid={!!error}
          aria-describedby={error ? 'remark-error' : 'remark-hint'}
          onChange={(e) => {
            setBody(e.target.value)
            setError(undefined)
          }}
        />
      </Field>
      <Button type="submit" variant="secondary" loading={add.isPending} className="self-start">
        {kind.submit}
      </Button>
    </form>
  )
}
