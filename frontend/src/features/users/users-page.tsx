import { zodResolver } from '@hookform/resolvers/zod'
import { MoreHorizontal, Pencil, Power, SearchX, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ActiveBadge } from '@/components/active-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { FormSelect } from '@/components/form-select'
import { PageHeader } from '@/components/page-header'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Panel } from '@/components/ui/panel'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ORGANISATION } from '@/config/organisation'
import { ROLE_LABEL } from '@/config/roles'
import { useCurrentUser } from '@/features/auth/auth-context'
import { SearchBox } from '@/features/grievances/grievance-filters'
import { FormDialog } from '@/features/setup/setup-list'
import { useDepartments, useLocations, useSaveUser, useSetUserActive, useUsers } from '@/hooks/queries'
import { MOCK_MODE } from '@/config/data-source'
import { applyApiError, bind } from '@/lib/forms'
import { userSchema, type UserValues } from '@/lib/validation'
import { errorMessage } from '@/services'
import { ROLES, type Role, type User } from '@/types'

const PAGE_SIZE = 12

export function UsersPage() {
  const me = useCurrentUser()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<Role | 'all'>('all')
  const [departmentId, setDepartment] = useState('all')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const [target, setTarget] = useState<User | null>(null)
  const departments = useDepartments()
  const locations = useLocations()
  const users = useUsers({ search, role, departmentId })
  const setActive = useSetUserActive()

  const all = users.data ?? []
  const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const rows = all.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const nameOf = (list: { id: string; name: string }[] | undefined, id: string) => list?.find((x) => x.id === id)?.name ?? ''

  async function toggle(u: User, isActive: boolean) {
    try {
      await setActive.mutateAsync({ id: u.id, isActive })
      toast.success(`${u.fullName} ${isActive ? 'activated' : 'deactivated'}`)
    } catch (err) {
      toast.error('Nothing was changed', { description: errorMessage(err) })
      throw err
    }
  }
  const reset = () => {
    setSearch('')
    setRole('all')
    setDepartment('all')
  }

  return (
    <>
      <PageHeader
        title="Users and roles"
        description="Fictional accounts. A user has exactly one role."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin' }, { label: 'Users and roles' }]}
        actions={
          <Button onClick={() => setEditing('new')}>
            <UserPlus /> Add user
          </Button>
        }
      />
      <Panel>
        <div className="flex flex-wrap gap-2.5 border-b border-line px-4 py-3 sm:px-5">
          <SearchBox
            value={search}
            onChange={(v) => {
              setSearch(v)
              setPage(1)
            }}
            placeholder="Search by name, email or employee ID"
          />
          <Select
            value={role}
            onValueChange={(v) => {
              setRole(v as Role | 'all')
              setPage(1)
            }}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label="Filter by role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any role</SelectItem>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABEL[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={departmentId}
            onValueChange={(v) => {
              setDepartment(v)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-full sm:w-56" aria-label="Filter by department">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any department</SelectItem>
              {departments.data?.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!users.data ? (
          <Skeleton className="m-5 h-72" />
        ) : !rows.length ? (
          <EmptyState
            icon={SearchX}
            title="No users match"
            description="Try another name, role or department."
            action={
              <Button variant="secondary" onClick={reset}>
                Show all users
              </Button>
            }
          />
        ) : (
          <>
            <Table>
              <caption className="sr-only">Users</caption>
              <TableHeader>
                <TableRow>
                  {['Name', 'Role', 'Department', 'Location', 'Status'].map((h) => (
                    <TableHead key={h}>{h}</TableHead>
                  ))}
                  <TableHead className="max-lg:sticky max-lg:right-0 max-lg:bg-surface-sunken">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="whitespace-nowrap">
                      <span className="flex items-center gap-3">
                        <Avatar name={u.fullName} className="size-8" />
                        <span>
                          <span className="block font-semibold">
                            {u.fullName}
                            {u.id === me.id && <span className="font-normal text-ink-subtle"> (you)</span>}
                          </span>
                          <span className="block text-[13px] text-ink-subtle">{u.email}</span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{ROLE_LABEL[u.role]}</TableCell>
                    <TableCell className="min-w-48">
                      {nameOf(departments.data, u.departmentId)}
                      <span className="block text-[13px] text-ink-subtle">
                        {u.designation}, {u.employeeCode}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{nameOf(locations.data, u.locationId)}</TableCell>
                    <TableCell>
                      <ActiveBadge active={u.isActive} />
                    </TableCell>
                    <TableCell className="text-right max-lg:sticky max-lg:right-0 max-lg:bg-surface max-lg:shadow-[inset_0_-1px_0_var(--color-line)]">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="icon" variant="ghost" aria-label={`Actions for ${u.fullName}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setEditing(u)}>
                            <Pencil /> Edit details and role
                          </DropdownMenuItem>
                          {u.id !== me.id && (
                            <DropdownMenuItem onSelect={() => (u.isActive ? setTarget(u) : void toggle(u, true).catch(() => undefined))}>
                              <Power /> {u.isActive ? 'Deactivate' : 'Activate'}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={current} pageSize={PAGE_SIZE} total={all.length} totalPages={totalPages} onPageChange={setPage} noun="users" />
          </>
        )}
      </Panel>
      <ConfirmDialog
        open={!!target}
        onOpenChange={(o) => !o && setTarget(null)}
        title={`Deactivate ${target?.fullName ?? ''}?`}
        description="They can no longer sign in. Their grievances and history are kept."
        confirmLabel="Deactivate"
        destructive
        onConfirm={() => (target ? toggle(target, false) : undefined)}
      />
      {editing && <UserDialog item={editing === 'new' ? null : editing} isMe={editing !== 'new' && editing.id === me.id} onClose={() => setEditing(null)} />}
    </>
  )
}

function UserDialog({ item, isMe, onClose }: { item: User | null; isMe: boolean; onClose: () => void }) {
  const save = useSaveUser()
  const departments = useDepartments()
  const locations = useLocations()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<UserValues>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      role: item?.role ?? 'employee',
      fullName: item?.fullName ?? '',
      email: item?.email ?? '',
      phone: item?.phone ?? '',
      employeeCode: item?.employeeCode ?? '',
      designation: item?.designation ?? '',
      departmentId: item?.departmentId ?? '',
      locationId: item?.locationId ?? '',
    },
  })
  const { errors } = form.formState
  const usable = (list: { id: string; name: string; isActive: boolean }[] | undefined, keep?: string) => list?.filter((x) => x.isActive || x.id === keep).map((x) => ({ value: x.id, label: x.name })) ?? []
  return (
    <FormDialog
      title={item ? 'Edit user' : 'Add user'}
      description={item ? undefined : MOCK_MODE ? 'No invitation is sent. The account is saved in this browser with the shared demo password.' : 'The user chooses a password from a one-time link. Email is not set up yet, so in development the link is written to the server log.'}
      error={error}
      busy={save.isPending}
      submitLabel={item ? 'Save changes' : 'Add user'}
      onClose={onClose}
      onSubmit={form.handleSubmit(async (v) => {
        setError(null)
        try {
          await save.mutateAsync({ id: item?.id, input: { ...v, phone: v.phone || null } })
          toast.success(item ? 'User saved' : 'User added', { description: v.fullName })
          onClose()
        } catch (err) {
          setError(applyApiError(form, err))
        }
      })}
    >
      <FormSelect control={form.control} name="role" label="Role" disabled={isMe} hint={isMe ? 'You cannot change your own role' : undefined} options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="fullName" label="Full name" error={errors.fullName?.message}>
          <Input {...bind(form, 'fullName')} />
        </Field>
        <Field id="employeeCode" label="Employee ID" error={errors.employeeCode?.message} hint="For example DEMO-2045">
          <Input {...bind(form, 'employeeCode', { hint: true })} />
        </Field>
        <Field id="email" label="Work email" error={errors.email?.message} hint={`Ends in @${ORGANISATION.emailDomain}`}>
          <Input type="email" {...bind(form, 'email', { hint: true })} />
        </Field>
        <Field id="phone" label="Phone" optional error={errors.phone?.message}>
          <Input type="tel" {...bind(form, 'phone')} />
        </Field>
        <Field id="designation" label="Job title" error={errors.designation?.message}>
          <Input {...bind(form, 'designation')} />
        </Field>
        <FormSelect control={form.control} name="departmentId" label="Department" placeholder="Choose a department" options={usable(departments.data, item?.departmentId)} />
        <FormSelect control={form.control} name="locationId" label="Work location" placeholder="Choose a location" options={usable(locations.data, item?.locationId)} />
      </div>
    </FormDialog>
  )
}
