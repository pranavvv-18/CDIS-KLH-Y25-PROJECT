import { AlertCircle } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/lib/utils'
import { Label } from './label'

interface FieldProps {
  id: string
  label: React.ReactNode
  hint?: React.ReactNode
  error?: string
  optional?: boolean
  className?: string
  /** Extra element aligned right of the label (e.g. a character count or link). */
  aside?: React.ReactNode
  children: React.ReactNode
}

/**
 * Label + control + hint/error, wired for screen readers. The control should
 * receive `id`, `aria-invalid` and `aria-describedby={describedBy(id, ...)}`.
 */
export function Field({ id, label, hint, error, optional, className, aside, children }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>
          {label}
          {optional && <span className="ml-1.5 font-normal text-ink-subtle">(optional)</span>}
        </Label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-start gap-1.5 text-[13px] text-danger">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-ink-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function describedBy(id: string, opts: { error?: string; hint?: unknown }) {
  if (opts.error) return `${id}-error`
  if (opts.hint) return `${id}-hint`
  return undefined
}
