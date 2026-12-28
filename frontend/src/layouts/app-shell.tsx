import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { PRODUCT } from '@/config/organisation'
import { Sidebar } from './sidebar'
import { Topbar } from './topbar'

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  // Each new page starts at the top.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded-md bg-primary px-3 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <Topbar onOpenMenu={() => setMenuOpen(true)} />

      <aside data-shell className="fixed top-14 bottom-0 left-0 z-30 hidden w-60 border-r border-line lg:block">
        <Sidebar />
      </aside>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="pt-12" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <Sidebar onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div data-shell-body className="flex min-h-[calc(100dvh-3.5rem)] flex-col lg:pl-60">
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 focus:outline-none sm:px-6 lg:px-7 lg:py-6">
          <Outlet />
        </main>
        <footer className="mx-auto w-full max-w-[1440px] px-4 pb-5 text-xs text-ink-subtle sm:px-6 lg:px-7">{PRODUCT.disclaimer} All people and records are fictional.</footer>
      </div>
    </div>
  )
}
