import type { AssignmentService } from '../contracts'
import { http } from './client'

export const httpAssignmentService: AssignmentService = {
  assign: (grievanceId, req) => http.put(`/grievances/${grievanceId}/assignment`, req),
  workload: () => http.get('/assignments/workload'),
}
