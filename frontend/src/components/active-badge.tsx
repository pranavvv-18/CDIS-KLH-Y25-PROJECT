import { cn } from '@/lib/utils'

export function ActiveBadge({ active, className }: { active: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-[5px] px-2 text-xs font-bold whitespace-nowrap',
        active ? 'bg-success-soft text-success' : 'bg-st-submitted-soft text-st-submitted',
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', active ? 'bg-success' : 'bg-st-submitted')} aria-hidden />
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}
