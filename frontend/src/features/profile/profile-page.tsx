import { zodResolver } from '@hookform/resolvers/zod'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { FormSelect } from '@/components/form-select'
import { Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { PasswordInput } from '@/components/password-input'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel'
import { Switch } from '@/components/ui/switch'
import { ROLE_HOME, ROLE_LABEL } from '@/config/roles'
import { useAuth, useCurrentUser } from '@/features/auth/auth-context'
import { useChangePassword, useDepartments, useLocations, useUpdateProfile } from '@/hooks/queries'
import { MOCK_MODE } from '@/config/data-source'
import { applyApiError, bind } from '@/lib/forms'
import { formatDate } from '@/lib/format'
import { EXPLANATION_MIN_LENGTH, PRIORITY_LABEL, REOPEN_WINDOW_DAYS, TARGET_DAYS } from '@/lib/lifecycle'
import { setPreference, usePreferences } from '@/lib/preferences'
import { passwordChangeSchema, profileSchema, type PasswordChangeValues, type ProfileValues } from '@/lib/validation'
import { PRIORITIES } from '@/types'

export function ProfilePage() {
  const user = useCurrentUser()
  return (
    <>
      <PageHeader title="Profile and settings" breadcrumbs={[{ label: 'Dashboard', to: ROLE_HOME[user.role] }, { label: 'Profile and settings' }]} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <PersonalDetails key={user.id} />
          <ChangePassword />
        </div>
        <div className="flex flex-col gap-5">
          <WorkDetails />
          <DisplaySettings />
          {user.role === 'admin' && <WorkingRules />}
        </div>
      </div>
    </>
  )
}

function PersonalDetails() {
  const user = useCurrentUser()
  const { setUser } = useAuth()
  const locations = useLocations()
  const save = useUpdateProfile()
  const [error, setError] = React.useState<string | null>(null)
  const form = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: { fullName: user.fullName, phone: user.phone ?? '', locationId: user.locationId } })
  const { errors, isDirty } = form.formState

  async function submit(v: ProfileValues) {
    setError(null)
    try {
      setUser(await save.mutateAsync({ ...v, phone: v.phone || null }))
      form.reset(v)
      toast.success('Profile saved')
    } catch (err) {
      setError(applyApiError(form, err))
    }
  }

  return (
    <Panel aria-labelledby="pd-h">
      <PanelHeader id="pd-h" title="Personal details" />
      <form onSubmit={form.handleSubmit(submit)} noValidate>
        <PanelBody className="grid gap-4 sm:grid-cols-2">
          {error && (
            <Notice tone="danger" role="alert" className="sm:col-span-2">
              {error}
            </Notice>
          )}
          <Field id="fullName" label="Full name" error={errors.fullName?.message}>
            <Input autoComplete="name" {...bind(form, 'fullName')} />
          </Field>
          <Field id="phone" label="Phone" optional error={errors.phone?.message}>
            <Input type="tel" autoComplete="tel" {...bind(form, 'phone')} />
          </Field>
          <FormSelect
            control={form.control}
            name="locationId"
            label="Work location"
            options={locations.data?.filter((l) => l.isActive || l.id === user.locationId).map((l) => ({ value: l.id, label: l.name })) ?? []}
          />
          <div className="sm:col-span-2">
            <Button type="submit" disabled={!isDirty} loading={save.isPending}>
              Save changes
            </Button>
          </div>
        </PanelBody>
      </form>
    </Panel>
  )
}

function ChangePassword() {
  const change = useChangePassword()
  const [error, setError] = React.useState<string | null>(null)
  const form = useForm<PasswordChangeValues>({ resolver: zodResolver(passwordChangeSchema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } })
  const { errors } = form.formState

  async function submit(v: PasswordChangeValues) {
    setError(null)
    try {
      await change.mutateAsync({ currentPassword: v.currentPassword, newPassword: v.newPassword })
      form.reset()
      toast.success('Password changed')
    } catch (err) {
      setError(applyApiError(form, err))
    }
  }

  return (
    <Panel aria-labelledby="pw-h">
      <PanelHeader id="pw-h" title="Change password" description={MOCK_MODE ? 'Simulated in this browser. Do not use a real password.' : 'This also signs you out on every other device.'} />
      <form onSubmit={form.handleSubmit(submit)} noValidate>
        <PanelBody className="grid gap-4 sm:grid-cols-2">
          {error && (
            <Notice tone="danger" role="alert" className="sm:col-span-2">
              {error}
            </Notice>
          )}
          <Field id="currentPassword" label="Current password" error={errors.currentPassword?.message} className="sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]">
            <PasswordInput autoComplete="current-password" {...bind(form, 'currentPassword')} />
          </Field>
          <Field id="newPassword" label="New password" error={errors.newPassword?.message} hint="8 or more characters, with a letter and a number">
            <PasswordInput autoComplete="new-password" {...bind(form, 'newPassword', { hint: true })} />
          </Field>
          <Field id="confirmPassword" label="Confirm new password" error={errors.confirmPassword?.message}>
            <PasswordInput autoComplete="new-password" {...bind(form, 'confirmPassword')} />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" variant="secondary" loading={change.isPending}>
              Change password
            </Button>
          </div>
        </PanelBody>
      </form>
    </Panel>
  )
}

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 px-5 py-2.5">
          <dt className="shrink-0 text-[13px] text-ink-subtle">{k}</dt>
          <dd className="min-w-0 text-right break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function WorkDetails() {
  const user = useCurrentUser()
  const departments = useDepartments()
  return (
    <Panel aria-labelledby="wd-h">
      <PanelHeader id="wd-h" title="Work details" description={user.role === 'admin' ? 'Edit these under Users and roles' : 'An administrator can change these'} />
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <Avatar name={user.fullName} className="size-10" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{user.fullName}</p>
          <p className="truncate text-[13px] text-ink-subtle">{user.email}</p>
        </div>
      </div>
      <Rows
        rows={[
          ['Role', ROLE_LABEL[user.role]],
          ['Employee ID', user.employeeCode],
          ['Job title', user.designation],
          ['Department', departments.data?.find((d) => d.id === user.departmentId)?.name ?? ''],
          ['Account created', formatDate(user.createdAt)],
        ]}
      />
    </Panel>
  )
}

function DisplaySettings() {
  const prefs = usePreferences()
  return (
    <Panel aria-labelledby="ds-h">
      <PanelHeader id="ds-h" title="Display" description="Saved on this device" />
      <div className="divide-y divide-line">
        <Setting id="compact" label="Compact tables" hint="Show more rows on screen" checked={prefs.compactTables} onChange={(v) => setPreference('compactTables', v)} />
        <Setting id="motion" label="Reduce motion" hint="Turn off transitions" checked={prefs.reduceMotion} onChange={(v) => setPreference('reduceMotion', v)} />
      </div>
    </Panel>
  )
}

function Setting({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3">
      <label htmlFor={id} className="cursor-pointer">
        <span className="block font-semibold">{label}</span>
        <span className="block text-[13px] text-ink-subtle">{hint}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

/** The fixed rules this prototype applies, so an administrator can see why a date or a button is what it is. */
function WorkingRules() {
  return (
    <Panel aria-labelledby="wr-h">
      <PanelHeader id="wr-h" title="Working rules" description="Fixed in this prototype. Demonstration values, not company policy." />
      <Rows
        rows={[
          ...[...PRIORITIES].reverse().map((p): [string, string] => [`${PRIORITY_LABEL[p]} priority target`, `${TARGET_DAYS[p]} days`]),
          ['Employee can reopen for', `${REOPEN_WINDOW_DAYS} days`],
          ['Shortest explanation', `${EXPLANATION_MIN_LENGTH} characters`],
        ]}
      />
    </Panel>
  )
}
