import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form'
import { describedBy } from '@/components/ui/field'
import { ApiError, errorMessage } from '@/services'

/** Props that bind an input to a field and to its label, hint and error. */
export function bind<T extends FieldValues>(form: UseFormReturn<T>, name: FieldPath<T>, opts: { id?: string; hint?: unknown } = {}) {
  const id = opts.id ?? name
  const { error } = form.getFieldState(name, form.formState)
  return { id, 'aria-invalid': !!error, 'aria-describedby': describedBy(id, { error: error?.message, hint: opts.hint }), ...form.register(name) }
}

/**
 * Put an API error next to the field it is about. Returns the message to show
 * elsewhere when it is not about a field in this form.
 */
export function applyApiError<T extends FieldValues>(form: UseFormReturn<T>, err: unknown): string | null {
  if (err instanceof ApiError && err.field && err.field in form.getValues()) {
    form.setError(err.field as FieldPath<T>, { message: err.message }, { shouldFocus: true })
    return null
  }
  return errorMessage(err)
}
