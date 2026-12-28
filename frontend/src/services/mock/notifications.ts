import { commit, getDb, latency } from '@/mocks/db'
import type { NotificationService } from '../contracts'
import { requireActor } from './actor'

export const mockNotificationService: NotificationService = {
  async list() {
    await latency(80, 200)
    const user = requireActor()
    const db = getDb()
    return db.notifications
      .filter((n) => n.userId === user.id)
      .map(({ userId: _userId, ...n }) => ({ ...n, reference: db.grievances.find((g) => g.id === n.grievanceId)?.reference ?? '' }))
      .sort((a, b) => b.at.localeCompare(a.at))
  },

  async markRead(id) {
    const user = requireActor()
    const n = getDb().notifications.find((x) => x.id === id && x.userId === user.id)
    if (n) n.isRead = true
    commit()
  },

  async markAllRead() {
    const user = requireActor()
    for (const n of getDb().notifications) if (n.userId === user.id) n.isRead = true
    commit()
  },
}
