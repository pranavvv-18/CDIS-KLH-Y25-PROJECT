import * as React from 'react'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { Breadcrumb, type Crumb } from './ui/breadcrumb'

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
}: {
  title: string
  description?: React.ReactNode
  breadcrumbs?: Crumb[]
  actions?: React.ReactNode
}) {
  useDocumentTitle(title)
  return (
    <div className="mb-5 flex flex-col gap-2.5">
      {breadcrumbs && <Breadcrumb items={breadcrumbs} />}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="wide text-[23px] leading-tight font-bold tracking-[-0.01em] text-steel-900">{title}</h1>
          {description && <p className="mt-1 max-w-[72ch] text-ink-muted">{description}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}
