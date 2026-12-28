import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { MOCK_MODE } from '@/config/data-source'
import { useAuth, useCurrentUser } from '@/features/auth/auth-context'
import { useMyTotals, useNotifications, useResetDemo } from '@/hooks/queries'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'
import { COUNT_LABEL, NAVIGATION, type NavCount } from './navigation'

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useCurrentUser()
  const { refresh } = useAuth()
  const totals = useMyTotals()
  const notifications = useNotifications()
  const reset = useResetDemo()
  const [confirmReset, setConfirmReset] = useState(false)

  const counts: Record<NavCount, number> = {
    open: totals.data?.open ?? 0,
    unassigned: totals.data?.unassigned ?? 0,
    escalated: totals.data?.escalated ?? 0,
    unread: notifications.data?.filter((n) => !n.isRead).length ?? 0,
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      <nav aria-label="Main" className="flex-1 overflow-y-auto py-4">
        {NAVIGATION[user.role].map((section) => (
          <div key={section.title} className="mb-5">
            <p className="mb-1 px-5 text-xs font-semibold text-ink-subtle">{section.title}</p>
            <ul>
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex h-9 items-center gap-3 border-l-3 pr-4 pl-[17px] font-medium transition-colors duration-100 focus-visible:-outline-offset-2',
                        isActive
                          ? 'border-primary bg-primary-soft font-semibold text-primary [&>svg]:text-primary'
                          : 'border-transparent text-ink-muted hover:bg-surface-sunken hover:text-ink [&>svg]:text-ink-subtle',
                      )
                    }
                  >
                    <item.icon className="size-4 shrink-0" aria-hidden />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.count && counts[item.count] > 0 && (
                      <span className="text-[13px] font-semibold tabular">
                        {counts[item.count]}
                        <span className="sr-only"> {COUNT_LABEL[item.count]}</span>
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-line px-5 py-3.5 text-xs leading-relaxed text-ink-subtle">
        {MOCK_MODE ? (
          <>
            <p>
              <span className="font-semibold text-ink">Demonstration data.</span> Fictional records saved in this browser only. No server is connected.
            </p>
            <button type="button" onClick={() => setConfirmReset(true)} className="mt-1.5 inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <RotateCcw className="size-3.5" aria-hidden /> Reset demo data
            </button>
          </>
        ) : (
          <p>
            <span className="font-semibold text-ink">Academic prototype.</span> All people and records are fictional.
          </p>
        )}
      </div>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset demo data?"
        description="Every grievance, assignment, setting and account you created or changed in this browser is replaced with the original sample data. If you signed in with an account you registered, you will be signed out."
        confirmLabel="Reset demo data"
        destructive
        onConfirm={async () => {
          try {
            await reset.mutateAsync()
            toast.success('Demo data reset', { description: 'The original sample data is back.' })
            onNavigate?.()
            await refresh()
          } catch (err) {
            toast.error('Demo data was not reset', { description: errorMessage(err) })
            throw err
          }
        }}
      />
    </div>
  )
}
