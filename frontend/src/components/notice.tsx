import { CircleAlert, Info } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/lib/utils'

const TONE = {
  info: 'border-line bg-surface-sunken text-ink-muted [&>svg]:text-primary',
  amber: 'border-amber/50 bg-amber-soft text-ink [&>svg]:text-st-pending',
  danger: 'border-danger/30 bg-danger-soft text-danger [&>svg]:text-danger',
} as const

export function Notice({ tone = 'info', className, children, role }: { tone?: keyof typeof TONE; className?: string; children: React.ReactNode; role?: string }) {
  const Icon = tone === 'info' ? Info : CircleAlert
  return (
    <div role={role} className={cn('flex gap-2.5 rounded-md border px-3 py-2.5 text-[13px] leading-relaxed', TONE[tone], className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
