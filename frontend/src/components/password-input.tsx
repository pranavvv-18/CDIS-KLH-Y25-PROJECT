import { Eye, EyeOff } from 'lucide-react'
import * as React from 'react'
import { Input } from './ui/input'

export function PasswordInput(props: React.ComponentProps<'input'>) {
  const [show, setShow] = React.useState(false)
  const Icon = show ? EyeOff : Eye
  return (
    <div className="relative">
      <Input {...props} type={show ? 'text' : 'password'} className="pr-10" />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
        className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-sm text-ink-subtle hover:bg-steel-100 hover:text-ink"
      >
        <Icon className="size-4" aria-hidden />
      </button>
    </div>
  )
}
