import { ArrowUpRight, CircleCheck, CircleSlash, FileText, Hourglass, Lock, Search, UserCheck, Wrench, type LucideIcon } from 'lucide-react'
import type { GrievanceStatus } from '@/types'

export const STATUS_TONE: Record<GrievanceStatus, { badge: string; icon: LucideIcon }> = {
  SUBMITTED: { badge: 'bg-st-submitted-soft text-st-submitted', icon: FileText },
  UNDER_REVIEW: { badge: 'bg-st-review-soft text-st-review', icon: Search },
  ASSIGNED: { badge: 'bg-st-assigned-soft text-st-assigned', icon: UserCheck },
  IN_PROGRESS: { badge: 'bg-st-progress-soft text-st-progress', icon: Wrench },
  PENDING_EMPLOYEE: { badge: 'bg-st-pending-soft text-st-pending', icon: Hourglass },
  ESCALATED: { badge: 'bg-st-escalated-soft text-st-escalated', icon: ArrowUpRight },
  RESOLVED: { badge: 'bg-st-resolved-soft text-st-resolved', icon: CircleCheck },
  CLOSED: { badge: 'bg-st-closed-soft text-st-closed', icon: Lock },
  REJECTED: { badge: 'bg-st-rejected-soft text-st-rejected', icon: CircleSlash },
}
