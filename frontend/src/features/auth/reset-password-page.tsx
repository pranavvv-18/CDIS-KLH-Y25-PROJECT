import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Notice } from '@/components/notice'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { bind } from '@/lib/forms'
import { resetSchema, type ResetValues } from '@/lib/validation'
import { api, errorMessage } from '@/services'

export function ResetPasswordPage() {
  useDocumentTitle('Choose a new password')
  const navigate = useNavigate()
  const token = (useLocation().state as { token?: string } | null)?.token
  const form = useForm<ResetValues>({ resolver: zodResolver(resetSchema), defaultValues: { newPassword: '', confirmPassword: '' } })
  const reset = useMutation({
    mutationFn: (v: ResetValues) => api.auth.confirmPasswordReset(token ?? '', v.newPassword),
    onSuccess: async () => {
      toast.success('Password changed', { description: 'Sign in with the new password.' })
      await navigate('/login', { replace: true })
    },
  })
  // The page only makes sense after a reset request.
  if (!token) return <Navigate to="/forgot-password" replace />
  const { errors } = form.formState

  return (
    <>
      <h1 className="wide text-[26px] font-bold tracking-[-0.01em] text-steel-900">Choose a new password</h1>
      <p className="mt-1 text-[15px] text-ink-muted">For {token}</p>
      <form onSubmit={form.handleSubmit((v) => reset.mutate(v))} noValidate className="mt-6 flex flex-col gap-4">
        {reset.error && (
          <Notice tone="danger" role="alert">
            {errorMessage(reset.error)}
          </Notice>
        )}
        <Field id="newPassword" label="New password" error={errors.newPassword?.message} hint="8 or more characters, with a letter and a number">
          <PasswordInput autoComplete="new-password" {...bind(form, 'newPassword', { hint: true })} />
        </Field>
        <Field id="confirmPassword" label="Confirm new password" error={errors.confirmPassword?.message}>
          <PasswordInput autoComplete="new-password" {...bind(form, 'confirmPassword')} />
        </Field>
        <Button type="submit" size="lg" loading={reset.isPending}>
          Change password
        </Button>
      </form>
    </>
  )
}
