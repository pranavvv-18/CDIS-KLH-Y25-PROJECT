import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { FormSelect } from '@/components/form-select'
import { Notice } from '@/components/notice'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ORGANISATION } from '@/config/organisation'
import { useRegistrationOptions } from '@/hooks/queries'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { MOCK_MODE } from '@/config/data-source'
import { applyApiError, bind } from '@/lib/forms'
import { registerSchema, type RegisterValues } from '@/lib/validation'
import { useAuth } from './auth-context'

export function RegisterPage() {
  useDocumentTitle('Register')
  const { register } = useAuth()
  const navigate = useNavigate()
  const options = useRegistrationOptions()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', employeeCode: '', designation: '', departmentId: '', locationId: '', newPassword: '', confirmPassword: '' },
  })
  const { errors, isSubmitting } = form.formState
  const toOptions = (list?: { id: string; name: string }[]) => list?.map((x) => ({ value: x.id, label: x.name })) ?? []

  async function submit({ newPassword, confirmPassword: _confirm, ...v }: RegisterValues) {
    setError(null)
    try {
      await register({ ...v, password: newPassword })
      toast.success('Account created', { description: 'You can submit a grievance now.' })
      await navigate('/employee', { replace: true })
    } catch (err) {
      setError(applyApiError(form, err))
    }
  }

  return (
    <>
      <h1 className="wide text-[26px] font-bold tracking-[-0.01em] text-steel-900">Register an employee account</h1>
      <p className="mt-1 text-[15px] text-ink-muted">Handler and administrator accounts are created by an administrator.</p>

      <form onSubmit={form.handleSubmit(submit)} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
        {error && (
          <Notice tone="danger" role="alert" className="sm:col-span-2">
            {error}
          </Notice>
        )}
        <Field id="fullName" label="Full name" error={errors.fullName?.message} className="sm:col-span-2">
          <Input autoComplete="name" {...bind(form, 'fullName')} />
        </Field>
        <Field id="email" label="Work email" error={errors.email?.message} hint={`Must end in @${ORGANISATION.emailDomain}`} className="sm:col-span-2">
          <Input type="email" autoComplete="email" {...bind(form, 'email', { hint: true })} />
        </Field>
        <Field id="employeeCode" label="Employee ID" error={errors.employeeCode?.message} hint="For example DEMO-2045">
          <Input {...bind(form, 'employeeCode', { hint: true })} />
        </Field>
        <Field id="designation" label="Job title" error={errors.designation?.message}>
          <Input autoComplete="organization-title" {...bind(form, 'designation')} />
        </Field>
        <FormSelect control={form.control} name="departmentId" label="Department" placeholder="Choose a department" options={toOptions(options.data?.departments)} />
        <FormSelect control={form.control} name="locationId" label="Work location" placeholder="Choose a location" options={toOptions(options.data?.locations)} />
        <Field id="newPassword" label="Password" error={errors.newPassword?.message} hint="8 or more characters, with a letter and a number">
          <PasswordInput autoComplete="new-password" {...bind(form, 'newPassword', { hint: true })} />
        </Field>
        <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword?.message}>
          <PasswordInput autoComplete="new-password" {...bind(form, 'confirmPassword')} />
        </Field>
        <p className="text-[13px] text-ink-subtle sm:col-span-2">{MOCK_MODE ? 'This demonstration saves the account in this browser only.' : 'This is an academic prototype.'} Do not use a password you use elsewhere.</p>
        <Button type="submit" size="lg" loading={isSubmitting} className="sm:col-span-2">
          Create account
        </Button>
      </form>
      <p className="mt-4 text-ink-muted">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
