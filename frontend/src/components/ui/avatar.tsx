import { cn, initials } from '@/lib/utils'

/** Square name plate. Role is always written beside it, never implied by colour. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-steel-700 text-xs font-semibold text-white', className)}>
      {initials(name)}
    </span>
  )
}
