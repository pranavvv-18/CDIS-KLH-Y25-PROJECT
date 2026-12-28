/** The FastAPI backend. Endpoints are described in docs/API_CONTRACT.md. */
import type { Services } from '../contracts'
import { ApiError } from '../errors'
import { httpAnalyticsService } from './analytics'
import { httpAssignmentService } from './assignments'
import { httpAuthService } from './auth'
import { httpGrievanceService } from './grievances'
import { httpNotificationService } from './notifications'
import { httpCategoryService, httpDepartmentService, httpLocationService } from './setup'
import { httpUserService } from './users'

export const httpServices: Services = {
  auth: httpAuthService,
  grievances: httpGrievanceService,
  assignments: httpAssignmentService,
  users: httpUserService,
  departments: httpDepartmentService,
  locations: httpLocationService,
  categories: httpCategoryService,
  notifications: httpNotificationService,
  analytics: httpAnalyticsService,
  demo: { reset: () => Promise.reject(new ApiError(404, 'Demo data can be reset here only in mock mode.')) },
}
