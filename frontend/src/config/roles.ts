import type { Role } from '@/types'

export const ROLE_LABEL: Record<Role, string> = { employee: 'Employee', handler: 'Grievance handler', admin: 'Administrator' }
export const ROLE_HOME: Record<Role, string> = { employee: '/employee', handler: '/handler', admin: '/admin' }

export function grievancePath(role: Role, id: string) {
  return `${ROLE_HOME[role]}/grievances/${id}`
}

/** What each demo account shows, for the sign-in page and the role switcher. */
export const DEMO_PERSONAS: { role: Role; name: string; detail: string }[] = [
  { role: 'employee', name: 'Kiran Bhaskar', detail: 'Line operator. Submits and tracks grievances.' },
  { role: 'handler', name: 'Vivek Raghunath', detail: 'Maintenance supervisor. Works on assigned grievances.' },
  { role: 'admin', name: 'Meera Nandakumar', detail: 'Reviews, assigns and reports on every grievance.' },
]
