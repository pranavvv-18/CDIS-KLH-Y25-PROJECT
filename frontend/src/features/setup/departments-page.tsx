import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDepartments, useLocations, useSaveDepartment, useSaveLocation } from '@/hooks/queries'
import { applyApiError, bind } from '@/lib/forms'
import { departmentSchema, locationSchema, type DepartmentValues, type LocationValues } from '@/lib/validation'
import type { Department, Location } from '@/types'
import { FormDialog, SetupList } from './setup-list'

const openLink = (param: string, id: string, n: number) =>
  n ? (
    <Link to={`/admin/grievances?status=open&${param}=${id}`} className="font-semibold text-primary hover:underline">
      {n}
    </Link>
  ) : (
    0
  )

export function DepartmentsPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'locations' ? 'locations' : 'departments'
  const departments = useDepartments()
  const locations = useLocations()
  const saveDepartment = useSaveDepartment()
  const saveLocation = useSaveLocation()
  const [department, setDepartment] = useState<Department | 'new' | null>(null)
  const [location, setLocation] = useState<Location | 'new' | null>(null)

  return (
    <>
      <PageHeader
        title="Departments and locations"
        description="Used when employees register and submit grievances."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Departments and locations' }]}
        actions={
          <Button onClick={() => (tab === 'departments' ? setDepartment('new') : setLocation('new'))}>
            <Plus /> {tab === 'departments' ? 'Add department' : 'Add location'}
          </Button>
        }
      />
      <Panel>
        <Tabs value={tab} onValueChange={(v) => setParams(v === 'locations' ? { tab: v } : {}, { replace: true })}>
          <TabsList className="px-4 pt-1">
            <TabsTrigger value="departments">Departments</TabsTrigger>
            <TabsTrigger value="locations">Locations</TabsTrigger>
          </TabsList>
          <TabsContent value="departments">
            <SetupList
              items={departments.data}
              noun="department"
              deactivateNote="It can no longer be chosen for new grievances or accounts. Existing grievances keep it."
              columns={[
                { label: 'Code', render: (d) => d.code },
                { label: 'Employees', numeric: true, render: (d) => d.employeeCount },
                { label: 'Handlers', numeric: true, render: (d) => d.handlerCount },
                { label: 'Open grievances', numeric: true, render: (d) => openLink('department', d.id, d.openGrievances) },
              ]}
              onEdit={setDepartment}
              onSetActive={(d, isActive) => saveDepartment.mutateAsync({ id: d.id, input: { code: d.code, name: d.name, description: d.description, isActive } })}
            />
          </TabsContent>
          <TabsContent value="locations">
            <SetupList
              items={locations.data}
              noun="location"
              deactivateNote="It can no longer be chosen for new grievances or accounts. Existing grievances keep it."
              columns={[
                { label: 'People', numeric: true, render: (l) => l.employeeCount },
                { label: 'Open grievances', numeric: true, render: (l) => openLink('location', l.id, l.openGrievances) },
              ]}
              onEdit={setLocation}
              onSetActive={(l, isActive) => saveLocation.mutateAsync({ id: l.id, input: { name: l.name, description: l.description, isActive } })}
            />
          </TabsContent>
        </Tabs>
      </Panel>
      {department && <DepartmentDialog item={department === 'new' ? null : department} onClose={() => setDepartment(null)} />}
      {location && <LocationDialog item={location === 'new' ? null : location} onClose={() => setLocation(null)} />}
    </>
  )
}

function DepartmentDialog({ item, onClose }: { item: Department | null; onClose: () => void }) {
  const save = useSaveDepartment()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<DepartmentValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: { code: item?.code ?? '', name: item?.name ?? '', description: item?.description ?? '', isActive: item?.isActive ?? true },
  })
  const { errors } = form.formState
  return (
    <FormDialog
      title={item ? 'Edit department' : 'Add department'}
      error={error}
      busy={save.isPending}
      submitLabel={item ? 'Save changes' : 'Add department'}
      onClose={onClose}
      onSubmit={form.handleSubmit(async (v) => {
        setError(null)
        try {
          await save.mutateAsync({ id: item?.id, input: { ...v, code: v.code.toUpperCase() } })
          toast.success(item ? 'Department saved' : 'Department added', { description: v.name })
          onClose()
        } catch (err) {
          setError(applyApiError(form, err))
        }
      })}
    >
      <Field id="name" label="Name" error={errors.name?.message}>
        <Input {...bind(form, 'name')} />
      </Field>
      <Field id="code" label="Code" error={errors.code?.message} hint="2 to 6 letters">
        <Input className="w-32 uppercase" maxLength={6} {...bind(form, 'code', { hint: true })} />
      </Field>
      <Field id="description" label="Description" optional error={errors.description?.message}>
        <Textarea rows={2} className="min-h-16" {...bind(form, 'description')} />
      </Field>
    </FormDialog>
  )
}

function LocationDialog({ item, onClose }: { item: Location | null; onClose: () => void }) {
  const save = useSaveLocation()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<LocationValues>({ resolver: zodResolver(locationSchema), defaultValues: { name: item?.name ?? '', description: item?.description ?? '', isActive: item?.isActive ?? true } })
  const { errors } = form.formState
  return (
    <FormDialog
      title={item ? 'Edit location' : 'Add location'}
      error={error}
      busy={save.isPending}
      submitLabel={item ? 'Save changes' : 'Add location'}
      onClose={onClose}
      onSubmit={form.handleSubmit(async (v) => {
        setError(null)
        try {
          await save.mutateAsync({ id: item?.id, input: v })
          toast.success(item ? 'Location saved' : 'Location added', { description: v.name })
          onClose()
        } catch (err) {
          setError(applyApiError(form, err))
        }
      })}
    >
      <Field id="name" label="Name" error={errors.name?.message}>
        <Input {...bind(form, 'name')} />
      </Field>
      <Field id="description" label="Description" optional error={errors.description?.message}>
        <Textarea rows={2} className="min-h-16" {...bind(form, 'description')} />
      </Field>
    </FormDialog>
  )
}
