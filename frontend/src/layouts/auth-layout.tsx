import { Outlet } from 'react-router'
import { Wordmark } from '@/components/brand'
import { ORGANISATION, PRODUCT } from '@/config/organisation'
import { MAIN_STAGES, STATUS_LABEL } from '@/lib/lifecycle'
import { cn } from '@/lib/utils'

const STAGE_NOTE: Record<(typeof MAIN_STAGES)[number], string> = {
  SUBMITTED: 'You describe the issue and attach evidence.',
  UNDER_REVIEW: 'An administrator checks it and sets the priority.',
  ASSIGNED: 'A named handler takes responsibility.',
  IN_PROGRESS: 'You see updates and answer questions.',
  RESOLVED: 'The action taken is recorded.',
  CLOSED: 'You confirm it, or reopen it.',
}

/** Signed-out screens: the form beside the stages every grievance goes through. */
export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-surface lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <main className="flex flex-1 flex-col px-5 py-6 sm:px-10 lg:min-h-dvh xl:px-16">
        <Wordmark />
        <div className="flex flex-1 items-center py-9">
          <div className="mx-auto w-full max-w-[440px]">
            <Outlet />
          </div>
        </div>
        <p className="text-xs leading-relaxed text-ink-subtle">
          {PRODUCT.disclaimer} {ORGANISATION.name} is the case-study organisation. All people and records are fictional.
        </p>
      </main>

      <aside className="hidden flex-col justify-between bg-steel-900 px-12 py-12 text-white lg:flex xl:px-16">
        <div>
          <h2 className="wide max-w-lg text-[32px] leading-[1.15] font-bold tracking-[-0.015em]">Raise a workplace issue and see who is dealing with it.</h2>
          <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-steel-200">
            For employees in production, quality, warehouse, logistics, sales and office teams. Every grievance follows the same six stages.
          </p>
        </div>

        <ol aria-label="Stages of a grievance" className="my-10 grid grid-cols-2 gap-px xl:grid-cols-3">
          {MAIN_STAGES.map((s, i) => (
            <li key={s} className={cn('flex min-h-32 flex-col justify-between gap-3 p-4', i === 0 ? 'bg-primary' : 'bg-steel-800')}>
              <span className="wide font-semibold">{STATUS_LABEL[s]}</span>
              <span className="text-[13px] leading-snug text-steel-200">{STAGE_NOTE[s]}</span>
            </li>
          ))}
        </ol>

        <div className="text-xs leading-relaxed text-steel-300">
          <p>
            Academic project for {PRODUCT.course}, {PRODUCT.academicYear}
          </p>
          <p>
            {PRODUCT.team.join(', ')}. Guide: {PRODUCT.guide}
          </p>
        </div>
      </aside>
    </div>
  )
}
