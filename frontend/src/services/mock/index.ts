import { latency, resetDb } from '@/mocks/db'
import type { Services } from '../contracts'
import { mockAnalyticsService } from './analytics'
import { mockAssignmentService } from './assignments'
import { mockAuthService } from './auth'
import { mockGrievanceService } from './grievances'
import { mockNotificationService } from './notifications'
import { mockCategoryService, mockDepartmentService, mockLocationService } from './setup'
import { mockUserService } from './users'

export const mockServices: Services = {
  auth: mockAuthService,
  grievances: mockGrievanceService,
  assignments: mockAssignmentService,
  users: mockUserService,
  departments: mockDepartmentService,
  locations: mockLocationService,
  categories: mockCategoryService,
  notifications: mockNotificationService,
  analytics: mockAnalyticsService,
  demo: {
    async reset() {
      await latency(250, 400)
      resetDb()
    },
  },
}
