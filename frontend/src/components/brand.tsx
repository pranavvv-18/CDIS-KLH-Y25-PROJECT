import { PRODUCT } from '@/config/organisation'
import { cn } from '@/lib/utils'

/**
 * Text-only product name. AEL's logo belongs to the company and this is an
 * unofficial academic prototype, so no company mark is used or imitated.
 */
export function Wordmark({ inverted, className }: { inverted?: boolean; className?: string }) {
  return (
    <div className={cn('min-w-0 leading-tight', className)}>
      <p className={cn('wide text-[13px] sm:truncate sm:text-[15px] font-bold tracking-[-0.005em]', inverted ? 'text-white' : 'text-steel-900')}>{PRODUCT.name}</p>
      <p className={cn('hidden truncate text-xs sm:block', inverted ? 'text-steel-300' : 'text-ink-subtle')}>{PRODUCT.subtitle}</p>
    </div>
  )
}
