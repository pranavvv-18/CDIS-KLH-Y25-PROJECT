import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form'
import { Field, describedBy } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export interface Option {
  value: string
  label: string
  disabled?: boolean
}

/** Label + select + hint/error bound to a react-hook-form field. */
export function FormSelect<T extends FieldValues>({
  control,
  name,
  id = name,
  label,
  options,
  placeholder,
  hint,
  disabled,
  className,
}: {
  control: Control<T>
  name: FieldPath<T>
  id?: string
  label: string
  options: Option[]
  placeholder?: string
  hint?: React.ReactNode
  disabled?: boolean
  className?: string
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field id={id} label={label} error={fieldState.error?.message} hint={hint} className={className}>
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger
              id={id}
              ref={field.ref}
              onBlur={field.onBlur}
              aria-invalid={!!fieldState.error}
              aria-describedby={describedBy(id, { error: fieldState.error?.message, hint })}
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
    />
  )
}
