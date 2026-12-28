import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { Notice } from '@/components/notice'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { MOCK_MODE } from '@/config/data-source'
import { ORGANISATION } from '@/config/organisation'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { bind } from '@/lib/forms'
import { forgotSchema, type ForgotValues } from '@/lib/validation'
import { api, errorMessage } from '@/services'

export function ForgotPasswordPage() {
  useDocumentTitle('Reset your password')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const request = useMutation({ mutationFn: (email: string) => api.auth.requestPasswordReset(email), onSuccess: (_, email) => setSentTo(email) })
  const form = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } })

  return (
    <>
      <h1 className="wide text-[26px] font-bold tracking-[-0.01em] text-steel-900">Reset your password</h1>
      {sentTo ? (
        <div className="mt-3 flex flex-col gap-4" role="status">
          <p className="text-[15px] text-ink-muted">
            If an account exists for <span className="font-semibold text-ink">{sentTo}</span>, {MOCK_MODE ? 'a reset link would be emailed to it.' : 'a reset link was created. It works once.'}
          </p>
          {MOCK_MODE ? (
            <>
              <Notice tone="amber">
                <span className="font-semibold">Demonstration only.</span> This build sends no email. Open the page the link would lead to and choose a new password there.
              </Notice>
              <Button asChild size="lg">
                <Link to="/reset-password" state={{ token: sentTo }}>
                  Open the reset page
                </Link>
              </Button>
            </>
          ) : (
            <Notice tone="amber">
              <span className="font-semibold">Email is not set up in this prototype.</span> In development, the link is written to the server log.
            </Notice>
          )}
        </div>
      ) : (
        <>
          <p className="mt-1 text-[15px] text-ink-muted">Enter your work email to get a reset link.</p>
          <form onSubmit={form.handleSubmit((v) => request.mutate(v.email))} noValidate className="mt-6 flex flex-col gap-4">
            {request.error && (
              <Notice tone="danger" role="alert">
                {errorMessage(request.error)}
              </Notice>
            )}
            <Field id="email" label="Work email" error={form.formState.errors.email?.message}>
              <Input type="email" autoComplete="username" placeholder={`name@${ORGANISATION.emailDomain}`} {...bind(form, 'email')} />
            </Field>
            <Button type="submit" size="lg" loading={request.isPending}>
              Send reset link
            </Button>
          </form>
        </>
      )}
      <p className="mt-4">
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  )
}
