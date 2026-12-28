import { Bell, ChevronDown, FlaskConical, LogOut, Menu, Search, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Wordmark } from '@/components/brand'
import { Avatar } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MOCK_MODE } from '@/config/data-source'
import { DEMO_PERSONAS, ROLE_HOME, ROLE_LABEL, grievancePath } from '@/config/roles'
import { useAuth, useCurrentUser } from '@/features/auth/auth-context'
import { useMarkNotifications, useNotifications } from '@/hooks/queries'
import { formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/services'
import type { Role } from '@/types'

const barButton =
  'inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md text-steel-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white disabled:opacity-60'

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { role } = useCurrentUser()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const placeholder = role === 'admin' ? 'Search by ID, title, employee or handler' : 'Search by ID, title or category'

  function search(e: FormEvent) {
    e.preventDefault()
    const term = q.trim()
    void navigate(`${ROLE_HOME[role]}/grievances${term ? `?q=${encodeURIComponent(term)}` : ''}`)
    setQ('')
  }

  return (
    <header data-shell className="sticky top-0 z-40 flex h-14 items-center gap-2 bg-steel-900 px-3 sm:gap-3 sm:px-5">
      <button type="button" className={cn(barButton, 'size-9 lg:hidden')} onClick={onOpenMenu} aria-label="Open navigation">
        <Menu className="size-5" aria-hidden />
      </button>
      <Link to={ROLE_HOME[role]} className="min-w-0 rounded-sm focus-visible:outline-white" aria-label="Aparna Grievance Management System, dashboard">
        <Wordmark inverted />
      </Link>

      <form role="search" onSubmit={search} className="relative mx-auto hidden w-full max-w-md xl:block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-steel-300" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-9 w-full rounded-md border border-steel-600 bg-steel-800 pr-3 pl-9 text-sm text-white placeholder:text-steel-300 focus-visible:border-white focus-visible:outline-none"
        />
      </form>

      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2 xl:ml-0">
        {MOCK_MODE && <DemoRoleSwitcher />}
        <NotificationMenu />
        <UserMenu />
      </div>
    </header>
  )
}

function DemoRoleSwitcher() {
  const user = useCurrentUser()
  const { switchDemoRole } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  async function change(value: string) {
    const role = value as Role
    setBusy(true)
    try {
      const s = await switchDemoRole(role)
      await navigate(ROLE_HOME[role])
      toast.success(`Now viewing as ${s.user.fullName}`, { description: `${ROLE_LABEL[role]} demo account` })
    } catch (err) {
      toast.error('Role was not switched', { description: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={busy}
          aria-label={`Demonstration role switcher. Current role: ${ROLE_LABEL[user.role]}`}
          className={cn(barButton, 'border border-dashed border-amber px-2.5 text-[13px] font-semibold text-white')}
        >
          <FlaskConical className="size-4 text-amber" aria-hidden />
          <span className="hidden md:inline">Demo: {ROLE_LABEL[user.role]}</span>
          <ChevronDown className="size-3.5" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80">
        <DropdownMenuLabel className="leading-relaxed font-normal">
          <span className="font-semibold text-ink">Demonstration only.</span> Switch between sample accounts to see each role. A real system would never offer this.
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={user.role} onValueChange={(v) => void change(v)}>
          {DEMO_PERSONAS.map((p) => (
            <DropdownMenuRadioItem key={p.role} value={p.role}>
              <span>
                <span className="block font-semibold">{ROLE_LABEL[p.role]}</span>
                <span className="block text-xs text-ink-subtle">
                  {p.name}. {p.detail}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NotificationMenu() {
  const { role } = useCurrentUser()
  const navigate = useNavigate()
  const { data = [] } = useNotifications()
  const mark = useMarkNotifications()
  const unread = data.filter((n) => !n.isRead).length

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={cn(barButton, 'relative size-9')} aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell className="size-[18px]" aria-hidden />
          {unread > 0 && (
            <span aria-hidden className="absolute -top-0.5 -right-0.5 min-w-[18px] rounded-md bg-amber px-1 text-center text-[11px] leading-[18px] font-bold text-steel-950">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[min(22rem,calc(100vw-1.5rem))]">
        <DropdownMenuLabel>{unread ? `${unread} unread` : 'No unread notifications'}</DropdownMenuLabel>
        {data.slice(0, 5).map((n) => (
          <DropdownMenuItem
            key={n.id}
            className="items-start"
            onSelect={() => {
              if (!n.isRead) mark.mutate(n.id)
              void navigate(grievancePath(role, n.grievanceId))
            }}
          >
            <span aria-hidden className={cn('mt-1.5 size-2 shrink-0', n.isRead ? 'bg-transparent' : 'bg-primary')} />
            <span className="min-w-0 flex-1">
              <span className="flex justify-between gap-2">
                <span className="truncate font-semibold">{n.title}</span>
                <span className="shrink-0 text-xs text-ink-subtle">{formatRelative(n.at)}</span>
              </span>
              <span className="block truncate text-[13px] text-ink-muted">{n.body}</span>
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="font-semibold text-primary" onSelect={() => void navigate(`${ROLE_HOME[role]}/notifications`)}>
          View all notifications
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function UserMenu() {
  const user = useCurrentUser()
  const { logout } = useAuth()
  const navigate = useNavigate()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={cn(barButton, 'px-1')} aria-label={`Account menu for ${user.fullName}`}>
          <Avatar name={user.fullName} className="size-7" />
          <ChevronDown className="hidden size-3.5 sm:block" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <div className="px-2.5 py-2">
          <p className="truncate font-semibold">{user.fullName}</p>
          <p className="truncate text-xs text-ink-subtle">{user.email}</p>
          <p className="mt-0.5 text-xs text-ink-subtle">{ROLE_LABEL[user.role]}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void navigate(`${ROLE_HOME[user.role]}/profile`)}>
          <UserRound /> Profile and settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            try {
              await logout()
            } catch (err) {
              toast.error('You are still signed in', { description: errorMessage(err) })
              return
            }
            await navigate('/login', { replace: true })
            toast.success('Signed out')
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
