import { zodResolver } from '@hookform/resolvers/zod'
import { CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { FileDropzone } from '@/components/file-dropzone'
import { FormSelect } from '@/components/form-select'
import { StageCourse } from '@/components/grievances/stage-course'
import { Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel'
import { Progress } from '@/components/ui/progress'
import { useCurrentUser } from '@/features/auth/auth-context'
import { useCategories, useCreateGrievance, useDepartments, useLocations } from '@/hooks/queries'
import { applyApiError, bind } from '@/lib/forms'
import { formatDate } from '@/lib/format'
import { PRIORITY_LABEL, TARGET_DAYS } from '@/lib/lifecycle'
import { grievanceSchema, type GrievanceValues } from '@/lib/validation'
import { PRIORITIES, type GrievanceDetail } from '@/types'

const PRIORITY_HELP = {
  LOW: 'Inconvenient, but work continues normally',
  MEDIUM: 'Affects your work or pay',
  HIGH: 'Stops work, or is likely to get worse soon',
  CRITICAL: 'Immediate danger to someone',
} as const

const active = (list?: { id: string; name: string; isActive: boolean }[]) => list?.filter((x) => x.isActive).map((x) => ({ value: x.id, label: x.name })) ?? []

export function SubmitGrievancePage() {
  const user = useCurrentUser()
  const categories = useCategories()
  const departments = useDepartments()
  const locations = useLocations()
  const create = useCreateGrievance()
  const [files, setFiles] = useState<File[]>([])
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<GrievanceDetail | null>(null)

  const defaults: GrievanceValues = { title: '', categoryId: '', departmentId: user.departmentId, locationId: user.locationId, description: '', priority: 'MEDIUM', isConfidential: false }
  const form = useForm<GrievanceValues>({ resolver: zodResolver(grievanceSchema), defaultValues: defaults })
  const { errors } = form.formState
  const category = categories.data?.find((c) => c.id === form.watch('categoryId'))
  const length = form.watch('description').length

  if (created) {
    return (
      <Submitted
        grievance={created}
        onAnother={() => {
          form.reset(defaults)
          setFiles([])
          setProgress(0)
          setCreated(null)
        }}
      />
    )
  }

  async function submit(v: GrievanceValues) {
    setError(null)
    try {
      setCreated(await create.mutateAsync({ req: { ...v, attachments: files }, onProgress: setProgress }))
      window.scrollTo({ top: 0 })
    } catch (err) {
      setError(applyApiError(form, err))
    }
  }

  return (
    <>
      <PageHeader title="Submit a grievance" description="Give enough detail for someone who was not there to understand it." breadcrumbs={[{ label: 'Dashboard', to: '/employee' }, { label: 'Submit a grievance' }]} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form onSubmit={form.handleSubmit(submit)} noValidate>
          <Panel>
            <PanelHeader title="What happened" />
            <PanelBody className="flex flex-col gap-4">
              <Field id="title" label="Title" error={errors.title?.message} hint="A short summary, such as “Exhaust fan not working on the glazing line”">
                <Input maxLength={100} {...bind(form, 'title', { hint: true })} />
              </Field>
              <FormSelect control={form.control} name="categoryId" label="Category" placeholder="Choose a category" options={active(categories.data)} hint={category?.description} />
              <Field
                id="description"
                label="Description"
                error={errors.description?.message}
                hint="What happened, when, where, and what would put it right"
                aside={<span className="text-xs text-ink-subtle tabular">{length} of 2,000</span>}
              >
                <Textarea rows={7} maxLength={2000} {...bind(form, 'description', { hint: true })} />
              </Field>
              <div>
                <h3 className="mb-1.5 text-[13px] font-semibold">
                  Attachments <span className="font-normal text-ink-subtle">(optional)</span>
                </h3>
                <FileDropzone files={files} onChange={setFiles} disabled={create.isPending} />
              </div>
            </PanelBody>

            <PanelHeader title="Where it happened" className="border-t" />
            <PanelBody className="grid gap-4 sm:grid-cols-2">
              <FormSelect control={form.control} name="departmentId" label="Department" placeholder="Choose a department" options={active(departments.data)} />
              <FormSelect control={form.control} name="locationId" label="Location" placeholder="Choose a location" options={active(locations.data)} />
            </PanelBody>

            <PanelHeader title="Priority and confidentiality" className="border-t" />
            <PanelBody className="flex flex-col gap-4">
              <fieldset>
                <legend className="mb-1.5 text-[13px] font-semibold">How urgent is it?</legend>
                <div className="grid gap-px overflow-hidden rounded-md border border-line-strong bg-line sm:grid-cols-2">
                  {PRIORITIES.map((p) => (
                    <label key={p} className="flex cursor-pointer items-start gap-2.5 bg-surface px-3.5 py-3 hover:bg-surface-sunken has-[:checked]:bg-primary-soft">
                      <input type="radio" value={p} className="mt-0.5 size-4 accent-primary" {...form.register('priority')} />
                      <span>
                        <span className="block font-semibold">{PRIORITY_LABEL[p]}</span>
                        <span className="block text-[13px] text-ink-muted">{PRIORITY_HELP[p]}</span>
                      </span>
                    </label>
                  ))}
                </div>
                <p className="mt-1.5 text-[13px] text-ink-subtle">An administrator confirms the priority during review.</p>
              </fieldset>
              <label className="flex cursor-pointer items-start gap-2.5">
                <Checkbox className="mt-0.5" checked={form.watch('isConfidential')} onCheckedChange={(v) => form.setValue('isConfidential', v === true)} aria-describedby="conf-hint" />
                <span>
                  <span className="block font-semibold">Keep my name from the handler</span>
                  <span id="conf-hint" className="block text-[13px] text-ink-muted">
                    Administrators can still see who you are. Avoid naming yourself in the description or files.
                  </span>
                </span>
              </label>
            </PanelBody>

            <div className="flex flex-col gap-3 border-t border-line px-5 py-4">
              {error && (
                <Notice tone="danger" role="alert">
                  {error}
                </Notice>
              )}
              {create.isPending && files.length > 0 && <Progress value={progress} label="Saving attachments" />}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="lg" loading={create.isPending}>
                  Submit grievance
                </Button>
                <Button asChild size="lg" variant="ghost">
                  <Link to="/employee">Cancel</Link>
                </Button>
              </div>
            </div>
          </Panel>
        </form>

        <Panel aria-labelledby="next-h" className="lg:sticky lg:top-20">
          <PanelHeader id="next-h" title="What happens next" />
          <PanelBody className="space-y-3 text-ink-muted">
            <p>An administrator reviews the grievance and assigns a handler. You are notified in the portal at each step.</p>
            <p>The target time depends on the priority:</p>
            <dl className="divide-y divide-line border-y border-line">
              {[...PRIORITIES].reverse().map((p) => (
                <div key={p} className="flex justify-between py-1.5">
                  <dt>{PRIORITY_LABEL[p]}</dt>
                  <dd className="font-semibold text-ink tabular">{TARGET_DAYS[p]} days</dd>
                </div>
              ))}
            </dl>
            <p className="text-ink">If anyone is in danger right now, tell your supervisor or security first.</p>
          </PanelBody>
        </Panel>
      </div>
    </>
  )
}

function Submitted({ grievance: g, onAnother }: { grievance: GrievanceDetail; onAnother: () => void }) {
  return (
    <>
      <PageHeader title="Grievance submitted" breadcrumbs={[{ label: 'Dashboard', to: '/employee' }, { label: 'Submit a grievance' }]} />
      <div className="flex max-w-4xl flex-col gap-5" role="status">
        <Panel>
          <PanelBody className="flex items-start gap-3.5 py-5">
            <CircleCheck className="mt-0.5 size-6 shrink-0 text-success" aria-hidden />
            <div>
              <p className="wide text-xl font-bold text-steel-900 tabular">{g.reference}</p>
              <p className="mt-1 max-w-[62ch] text-ink-muted">
                “{g.title}” is waiting for review. The target date is {formatDate(g.dueAt)}. Use the grievance ID above if you need to refer to it.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild>
                  <Link to={`/employee/grievances/${g.id}`}>Track this grievance</Link>
                </Button>
                <Button variant="secondary" onClick={onAnother}>
                  Submit another
                </Button>
              </div>
            </div>
          </PanelBody>
        </Panel>
        <StageCourse grievance={g} />
      </div>
    </>
  )
}
