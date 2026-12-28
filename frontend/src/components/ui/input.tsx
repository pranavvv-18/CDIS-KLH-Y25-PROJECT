import * as React from 'react'
import { cn } from '@/lib/utils'

export const fieldBase =
  'w-full rounded-md border border-line-strong bg-surface text-ink placeholder:text-ink-subtle transition-[border-color,box-shadow] duration-150 hover:border-steel-300 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:opacity-70 aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/20'

export function Input({ className, type = 'text', ...props }: React.ComponentProps<'input'>) {
  return <input type={type} className={cn(fieldBase, 'h-9 px-3 text-sm', className)} {...props} />
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn(fieldBase, 'min-h-28 px-3 py-2 text-sm leading-relaxed', className)} {...props} />
}
