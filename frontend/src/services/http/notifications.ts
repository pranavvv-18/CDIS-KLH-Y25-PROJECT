import type { NotificationService } from '../contracts'
import { http } from './client'

export const httpNotificationService: NotificationService = {
  list: () => http.get('/notifications'),
  markRead: (id) => http.post(`/notifications/${id}/read`),
  markAllRead: () => http.post('/notifications/read-all'),
}
