import type { UserService } from '../contracts'
import { http } from './client'

export const httpUserService: UserService = {
  list: (params) => http.get('/users', { ...params }),
  create: (input) => http.post('/users', input),
  update: (id, input) => http.put(`/users/${id}`, input),
  setActive: (id, isActive) => http.patch(`/users/${id}`, { isActive }),
}
