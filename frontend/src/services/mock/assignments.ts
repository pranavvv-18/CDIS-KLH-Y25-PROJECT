import { isOpen } from '@/lib/lifecycle'
import { getDb, latency } from '@/mocks/db'
import type { AssignmentService } from '../contracts'
import { requireActor } from './actor'
import { transact } from './grievances'
import { handlerRef, overdue } from './mappers'

export const mockAssignmentService: AssignmentService = {
  async assign(grievanceId, req) {
    await latency(250, 450)
    requireActor('admin')
    return transact(grievanceId, () => ({ type: 'ASSIGN', ...req }))
  },

  async workload() {
    await latency()
    requireActor('admin')
    const db = getDb()
    return db.users
      .filter((u) => u.role === 'handler')
      .map((u) => {
        const mine = db.grievances.filter((g) => g.handlerId === u.id)
        const count = (s: string) => mine.filter((g) => g.status === s).length
        return {
          handler: handlerRef(db, u),
          isActive: u.isActive,
          open: mine.filter((g) => isOpen(g.status)).length,
          newlyAssigned: count('ASSIGNED'),
          inProgress: count('IN_PROGRESS'),
          pendingEmployee: count('PENDING_EMPLOYEE'),
          escalated: count('ESCALATED'),
          overdue: mine.filter(overdue).length,
          completed: count('RESOLVED') + count('CLOSED'),
        }
      })
      .sort((a, b) => b.open - a.open || a.handler.fullName.localeCompare(b.handler.fullName))
  },
}
