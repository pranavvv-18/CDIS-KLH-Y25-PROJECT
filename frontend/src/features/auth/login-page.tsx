import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { Notice } from '@/components/notice'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ORGANISATION } from '@/config/organisation'
import { MOCK_MODE } from '@/config/data-source'
import { DEMO_PERSONAS, ROLE_HOME, ROLE_LABEL } from '@/config/roles'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { bind } from '@/lib/forms'
import { loginSchema, type LoginValues } from '@/lib/validation'
import { errorMessage } from '@/services'
import type { Role, Session } from '@/types'
import { useAuth } from './auth-context'

export function LoginPage() {
  useDocumentTitle('Sign in')
  const { login, switchDemoRole } = useAuth()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [error, setError] = useState<string | null>(null)
  const [demoBusy, setDemoBusy] = useState<Role | null>(null)
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '', rememberMe: false } })
  const { errors, isSubmitting } = form.formState

  async function enter(request: Promise<Session>) {
    setError(null)
    try {
      const { user } = await request
      const home = ROLE_HOME[user.role]
      await navigate(from?.startsWith(home) ? from : home, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <>
      <h1 className="wide text-[26px] font-bold tracking-[-0.01em] text-steel-900">Sign in</h1>
      <p className="mt-1 text-[15px] text-ink-muted">Use your work email and password.</p>

      <form onSubmit={form.handleSubmit((v) => enter(login(v)))} noValidate className="mt-6 flex flex-col gap-4">
        {error && (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        )}
        <Field id="email" label="Work email" error={errors.email?.message}>
          <Input type="email" autoComplete="username" placeholder={`name@${ORGANISATION.emailDomain}`} {...bind(form, 'email')} />
        </Field>
        <Field
          id="password"
          label="Password"
          error={errors.password?.message}
          aside={
            <Link to="/forgot-password" className="text-[13px] font-semibold text-primary hover:underline">
              Forgot password?
            </Link>
          }
        >
          <PasswordInput autoComplete="current-password" {...bind(form, 'password')} />
        </Field>
        <label className="flex cursor-pointer items-center gap-2.5 text-ink-muted">
          <Checkbox checked={form.watch('rememberMe')} onCheckedChange={(v) => form.setValue('rememberMe', v === true)} />
          Keep me signed in on this device
        </label>
        <Button type="submit" size="lg" loading={isSubmitting}>
          Sign in
        </Button>
      </form>
      <p className="mt-4 text-ink-muted">
        New employee?{' '}
        <Link to="/register" className="font-semibold text-primary hover:underline">
          Register an account
        </Link>
      </p>

      {MOCK_MODE && (
        <section aria-labelledby="demo-h" className="mt-8 rounded-lg border border-dashed border-amber bg-amber-soft/50">
        <div className="px-4 pt-3.5 pb-3">
          <h2 id="demo-h" className="font-semibold text-steel-900">
            Demonstration access
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            For evaluators: open a sample account without a password. Sign-in is simulated in the browser and is not real security.
          </p>
        </div>
        <ul>
          {DEMO_PERSONAS.map((p) => (
            <li key={p.role} className="border-t border-amber/30">
              <button
                type="button"
                disabled={!!demoBusy}
                onClick={async () => {
                  setDemoBusy(p.role)
                  await enter(switchDemoRole(p.role))
                  setDemoBusy(null)
                }}
                className="w-full px-4 py-2.5 text-left transition-colors hover:bg-amber-soft focus-visible:-outline-offset-2 disabled:opacity-60"
              >
                <span className="flex items-baseline justify-between gap-3 font-semibold text-primary">
                  {ROLE_LABEL[p.role]}
                  {demoBusy === p.role && <span className="text-xs font-normal text-ink-subtle">Opening…</span>}
                </span>
                <span className="block text-[13px] text-ink-muted">
                  {p.name}. {p.detail}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      )}
    </>
  )
}
