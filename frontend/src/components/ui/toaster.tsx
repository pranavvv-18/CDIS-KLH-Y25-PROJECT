import { Toaster as Sonner } from 'sonner'

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            '!rounded-lg !border !border-line !bg-surface !text-ink !shadow-float !font-sans !text-sm !gap-2.5 !items-start',
          title: '!font-semibold !text-steel-900',
          description: '!text-ink-muted !text-[13px]',
          success: '[&_[data-icon]]:!text-success',
          error: '[&_[data-icon]]:!text-danger',
          closeButton: '!border-line !bg-surface !text-ink-subtle hover:!bg-surface-sunken',
        },
      }}
    />
  )
}
