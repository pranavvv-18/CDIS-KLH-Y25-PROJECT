import { Progress as ProgressPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Progress({ value, className, label }: { value: number; className?: string; label: string }) {
  return (
    <ProgressPrimitive.Root value={value} aria-label={label} className={cn('relative h-1.5 w-full overflow-hidden rounded-full bg-steel-100', className)}>
      <ProgressPrimitive.Indicator
        className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
        style={{ width: `${value}%` }}
      />
    </ProgressPrimitive.Root>
  )
}
