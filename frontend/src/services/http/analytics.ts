import type { AnalyticsService } from '../contracts'
import { http } from './client'

export const httpAnalyticsService: AnalyticsService = {
  myTotals: () => http.get('/analytics/me'),
  dashboard: () => http.get('/analytics/dashboard'),
  report: (params) => http.get('/analytics/report', { ...params }),
  activity: (limit) => http.get('/activity', { limit }),
}
