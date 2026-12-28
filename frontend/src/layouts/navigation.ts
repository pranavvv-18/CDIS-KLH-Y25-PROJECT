import { ArrowUpRight, Bell, Building2, ChartColumn, FilePlus2, LayoutDashboard, ListChecks, Tags, UserCheck, UserRound, Users, type LucideIcon } from 'lucide-react'
import type { Role } from '@/types'

/** Which live number sits beside the item. */
export type NavCount = 'open' | 'unassigned' | 'escalated' | 'unread'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Match only the exact path. */
  end?: boolean
  count?: NavCount
}

export interface NavSection {
  title: string
  items: NavItem[]
}

const account = (base: string): NavSection => ({
  title: 'Account',
  items: [
    { label: 'Notifications', to: `${base}/notifications`, icon: Bell, count: 'unread' },
    { label: 'Profile and settings', to: `${base}/profile`, icon: UserRound },
  ],
})

/** Each role only ever sees its own sections. */
export const NAVIGATION: Record<Role, NavSection[]> = {
  employee: [
    {
      title: 'Grievances',
      items: [
        { label: 'Dashboard', to: '/employee', icon: LayoutDashboard, end: true },
        { label: 'Submit a grievance', to: '/employee/grievances/new', icon: FilePlus2 },
        { label: 'My grievances', to: '/employee/grievances', icon: ListChecks, end: true, count: 'open' },
      ],
    },
    account('/employee'),
  ],
  handler: [
    {
      title: 'Casework',
      items: [
        { label: 'Dashboard', to: '/handler', icon: LayoutDashboard, end: true },
        { label: 'Assigned grievances', to: '/handler/grievances', icon: ListChecks, count: 'open' },
      ],
    },
    account('/handler'),
  ],
  admin: [
    {
      title: 'Operations',
      items: [
        { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
        { label: 'All grievances', to: '/admin/grievances', icon: ListChecks, count: 'open' },
        { label: 'Assignments', to: '/admin/assignments', icon: UserCheck, count: 'unassigned' },
        { label: 'Escalations', to: '/admin/escalations', icon: ArrowUpRight, count: 'escalated' },
        { label: 'Analytics and reports', to: '/admin/analytics', icon: ChartColumn },
      ],
    },
    {
      title: 'Setup',
      items: [
        { label: 'Departments and locations', to: '/admin/departments', icon: Building2 },
        { label: 'Grievance categories', to: '/admin/categories', icon: Tags },
        { label: 'Users and roles', to: '/admin/users', icon: Users },
      ],
    },
    account('/admin'),
  ],
}

export const COUNT_LABEL: Record<NavCount, string> = { open: 'open', unassigned: 'awaiting assignment', escalated: 'awaiting a decision', unread: 'unread' }
