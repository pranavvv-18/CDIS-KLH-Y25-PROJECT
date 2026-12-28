import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { FormSelect } from '@/components/form-select'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { useCategories, useDepartments, useSaveCategory } from '@/hooks/queries'
import { applyApiError, bind } from '@/lib/forms'
import { categorySchema, type CategoryValues } from '@/lib/validation'
import type { Category } from '@/types'
import { FormDialog, SetupList } from './setup-list'

const NONE = 'none'

export function CategoriesPage() {
  const categories = useCategories()
  const departments = useDepartments()
  const save = useSaveCategory()
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  return (
    <>
      <PageHeader
        title="Grievance categories"
        description="Employees choose one when they submit. The responsible department's handlers are suggested first."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Grievance categories' }]}
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus /> Add category
          </Button>
        }
      />
      <Panel>
        <SetupList
          items={categories.data}
          noun="category"
          deactivateNote="Employees can no longer choose it. Existing grievances keep it."
          columns={[
            { label: 'Responsible department', render: (c) => departments.data?.find((d) => d.id === c.responsibleDepartmentId)?.name ?? <span className="text-ink-subtle">Not set</span> },
            { label: 'All grievances', numeric: true, render: (c) => c.grievanceCount },
            {
              label: 'Open',
              numeric: true,
              render: (c) =>
                c.openGrievances ? (
                  <Link to={`/admin/grievances?status=open&category=${c.id}`} className="font-semibold text-primary hover:underline">
                    {c.openGrievances}
                  </Link>
                ) : (
                  0
                ),
            },
          ]}
          onEdit={setEditing}
          onSetActive={(c, isActive) => save.mutateAsync({ id: c.id, input: { name: c.name, description: c.description, responsibleDepartmentId: c.responsibleDepartmentId, isActive } })}
        />
      </Panel>
      {editing && <CategoryDialog item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function CategoryDialog({ item, onClose }: { item: Category | null; onClose: () => void }) {
  const save = useSaveCategory()
  const departments = useDepartments()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: item?.name ?? '', description: item?.description ?? '', responsibleDepartmentId: item?.responsibleDepartmentId ?? NONE, isActive: item?.isActive ?? true },
  })
  const { errors } = form.formState
  return (
    <FormDialog
      title={item ? 'Edit category' : 'Add category'}
      error={error}
      busy={save.isPending}
      submitLabel={item ? 'Save changes' : 'Add category'}
      onClose={onClose}
      onSubmit={form.handleSubmit(async (v) => {
        setError(null)
        try {
          await save.mutateAsync({ id: item?.id, input: { ...v, responsibleDepartmentId: v.responsibleDepartmentId === NONE ? null : v.responsibleDepartmentId } })
          toast.success(item ? 'Category saved' : 'Category added', { description: v.name })
          onClose()
        } catch (err) {
          setError(applyApiError(form, err))
        }
      })}
    >
      <Field id="name" label="Name" error={errors.name?.message}>
        <Input {...bind(form, 'name')} />
      </Field>
      <Field id="description" label="Description" optional error={errors.description?.message} hint="Employees see this when they choose the category">
        <Textarea rows={2} className="min-h-16" {...bind(form, 'description', { hint: true })} />
      </Field>
      <FormSelect
        control={form.control}
        name="responsibleDepartmentId"
        label="Responsible department"
        hint="Its handlers are suggested first when assigning"
        options={[{ value: NONE, label: 'Not set' }, ...(departments.data?.filter((d) => d.isActive || d.id === item?.responsibleDepartmentId).map((d) => ({ value: d.id, label: d.name })) ?? [])]}
      />
    </FormDialog>
  )
}
