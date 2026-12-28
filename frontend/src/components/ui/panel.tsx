import * as React from 'react'
import { cn } from '@/lib/utils'

/** The white, hairline-ruled work surface every page is built from. */
export function Panel({ className, ...props }: React.ComponentProps<'section'>) {
  return <section className={cn('rounded-lg border border-line bg-surface shadow-raise', className)} {...props} />
}

export function PanelHeader({
  title,
  description,
  actions,
  className,
  id,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  id?: string
}) {
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-3.5', className)}>
      <div className="min-w-0">
        <h2 id={id} className="text-[15px] font-bold text-steel-900">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-[13px] text-ink-subtle">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}

export function PanelBody({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('px-5 py-4', className)} {...props} />
}
