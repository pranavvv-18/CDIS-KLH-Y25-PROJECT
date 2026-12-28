import { Button } from '@/components/ui/button'

/** Shown by the router when a page fails to render or load. */
export function ErrorPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ground px-6" role="alert">
      <div className="max-w-md">
        <h1 className="wide text-2xl font-bold text-steel-900">This page could not be shown</h1>
        <p className="mt-2 text-ink-muted">Your saved demo data is not affected. Reload the page to try again.</p>
        <Button className="mt-5" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </div>
    </div>
  )
}
