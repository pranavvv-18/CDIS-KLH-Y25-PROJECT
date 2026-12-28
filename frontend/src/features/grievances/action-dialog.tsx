/** One dialog for every lifecycle step that needs a written explanation. */
import { useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Notice } from '@/components/notice'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, describedBy } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ESCALATION_AUTHORITIES } from '@/config/organisation'
import { useGrievanceAction } from '@/hooks/queries'
import { EXPLANATION_MIN_LENGTH } from '@/lib/lifecycle'
import { ApiError, errorMessage } from '@/services'
import type { GrievanceAction, GrievanceDetail } from '@/types'

type Values = Record<string, string>

interface FormField {
  name: string
  label: string
  hint: string
  min?: number
  options?: readonly string[]
}

interface FormSpec {
  title: string
  description: string
  submit: string
  done: string
  destructive?: boolean
  fields: FormField[]
  build: (v: Values) => GrievanceAction
}

const EMPLOYEE_SEES = 'The employee can read this.'
const INTERNAL = 'Internal. The employee does not see it.'

const FORMS = {
  REJECT: {
    title: 'Reject this grievance',
    description: 'Rejecting ends the grievance for good. The employee is told why.',
    submit: 'Reject grievance',
    done: 'Grievance rejected',
    destructive: true,
    fields: [{ name: 'reason', label: 'Explanation', hint: EMPLOYEE_SEES, min: EXPLANATION_MIN_LENGTH }],
    build: (v) => ({ type: 'REJECT', reason: v.reason ?? '' }),
  },
  REQUEST_INFO: {
    title: 'Request information',
    description: 'The grievance waits until the employee responds.',
    submit: 'Send request',
    done: 'Request sent to the employee',
    fields: [{ name: 'question', label: 'What do you need to know?', hint: EMPLOYEE_SEES, min: 10 }],
    build: (v) => ({ type: 'REQUEST_INFO', question: v.question ?? '' }),
  },
  RESUME_WORK: {
    title: 'Resume without a response',
    description: 'Use this when the question was answered another way, or is no longer needed.',
    submit: 'Resume work',
    done: 'Work resumed',
    fields: [{ name: 'note', label: 'Why can work continue?', hint: INTERNAL, min: EXPLANATION_MIN_LENGTH }],
    build: (v) => ({ type: 'RESUME_WORK', note: v.note ?? '' }),
  },
  ESCALATE: {
    title: 'Escalate this grievance',
    description: 'You cannot change it while the authority decides. Administrators are notified.',
    submit: 'Escalate',
    done: 'Grievance escalated',
    fields: [
      { name: 'authority', label: 'Who should decide?', hint: 'The employee sees who it was referred to.', options: ESCALATION_AUTHORITIES },
      { name: 'reason', label: 'Reason for escalating', hint: INTERNAL, min: EXPLANATION_MIN_LENGTH },
    ],
    build: (v) => ({ type: 'ESCALATE', authority: v.authority ?? '', reason: v.reason ?? '' }),
  },
  RETURN_ESCALATION: {
    title: 'Return to the handler',
    description: 'The handler continues the work with your direction.',
    submit: 'Return with direction',
    done: 'Returned to the handler',
    fields: [{ name: 'direction', label: 'Direction for the handler', hint: INTERNAL, min: EXPLANATION_MIN_LENGTH }],
    build: (v) => ({ type: 'RETURN_ESCALATION', direction: v.direction ?? '' }),
  },
  RESOLVE: {
    title: 'Record the resolution',
    description: 'The employee is asked to confirm it, and can reopen the grievance within 14 days.',
    submit: 'Record resolution',
    done: 'Resolution recorded',
    fields: [
      { name: 'summary', label: 'Outcome', hint: `One sentence. ${EMPLOYEE_SEES}`, min: 10 },
      { name: 'actionTaken', label: 'Action taken', hint: `What was done, by whom and when. ${EMPLOYEE_SEES}`, min: 10 },
    ],
    build: (v) => ({ type: 'RESOLVE', summary: v.summary ?? '', actionTaken: v.actionTaken ?? '' }),
  },
  REOPEN: {
    title: 'Reopen this grievance',
    description: 'It goes back to the handler and gets a new target date.',
    submit: 'Reopen grievance',
    done: 'Grievance reopened',
    fields: [{ name: 'reason', label: 'What is still wrong?', hint: 'Your handler reads this.', min: EXPLANATION_MIN_LENGTH }],
    build: (v) => ({ type: 'REOPEN', reason: v.reason ?? '' }),
  },
  CLOSE: {
    title: 'Close this grievance',
    description: 'A closed grievance cannot be reopened. A new one can be submitted if the problem returns.',
    submit: 'Close grievance',
    done: 'Grievance closed',
    fields: [{ name: 'comment', label: 'Comment', hint: 'Visible to everyone on this grievance.' }],
    build: (v) => ({ type: 'CLOSE', comment: v.comment || null }),
  },
} as const satisfies Record<string, FormSpec>

export type DialogAction = keyof typeof FORMS

export function isDialogAction(kind: string): kind is DialogAction {
  return kind in FORMS
}

export function ActionDialog({ grievance, action, onClose }: { grievance: GrievanceDetail; action: DialogAction | null; onClose: () => void }) {
  // Keep the last form on screen while the dialog closes.
  const [shown, setShown] = useState(action)
  if (action && action !== shown) setShown(action)
  return (
    <Dialog open={!!action} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>{shown && <ActionForm key={shown} grievance={grievance} spec={FORMS[shown]} close={onClose} />}</DialogContent>
    </Dialog>
  )
}

function ActionForm({ grievance, spec, close }: { grievance: GrievanceDetail; spec: FormSpec; close: () => void }) {
  const id = useId()
  const act = useGrievanceAction(grievance.id)
  const [values, setValues] = useState<Values>({})
  const [errors, setErrors] = useState<Values>({})

  const set = (name: string, value: string) => {
    setValues((v) => ({ ...v, [name]: value }))
    setErrors(({ [name]: _cleared, ...rest }) => rest)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const trimmed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]))
    const problems: Values = {}
    for (const f of spec.fields) {
      const v = trimmed[f.name] ?? ''
      if (f.options && !v) problems[f.name] = 'Choose one.'
      else if (f.min && v.length < f.min) problems[f.name] = `Write at least ${f.min} characters.`
    }
    setErrors(problems)
    const first = spec.fields.find((f) => problems[f.name])
    if (first) return document.getElementById(`${id}-${first.name}`)?.focus()
    try {
      await act.mutateAsync(spec.build(trimmed))
      toast.success(spec.done, { description: grievance.reference })
      close()
    } catch (err) {
      setErrors({ [err instanceof ApiError && err.field ? err.field : 'form']: errorMessage(err) })
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>{spec.title}</DialogTitle>
        <DialogDescription>{spec.description}</DialogDescription>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        {errors.form && (
          <Notice tone="danger" role="alert">
            {errors.form}
          </Notice>
        )}
        {spec.fields.map((f) => {
          const fid = `${id}-${f.name}`
          const error = errors[f.name]
          const aria = { id: fid, 'aria-invalid': !!error, 'aria-describedby': describedBy(fid, { error, hint: f.hint }) }
          return (
            <Field key={f.name} id={fid} label={f.label} hint={f.hint} error={error} optional={!f.min && !f.options}>
              {f.options ? (
                <Select value={values[f.name] ?? ''} onValueChange={(v) => set(f.name, v)}>
                  <SelectTrigger {...aria}>
                    <SelectValue placeholder="Choose an authority" />
                  </SelectTrigger>
                  <SelectContent>
                    {f.options.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Textarea {...aria} rows={3} maxLength={1000} className="min-h-20" value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
              )}
            </Field>
          )
        })}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" variant={spec.destructive ? 'danger' : 'primary'} loading={act.isPending}>
          {spec.submit}
        </Button>
      </DialogFooter>
    </form>
  )
}
