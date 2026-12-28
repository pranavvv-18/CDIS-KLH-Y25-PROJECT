import type { Category, CategoryInput, Department, DepartmentInput, Location, LocationInput } from '@/types'
import type { SetupService } from '../contracts'
import { http } from './client'

const setupService = <T, Input>(path: string): SetupService<T, Input> => ({
  list: () => http.get(path),
  create: (input) => http.post(path, input),
  update: (id, input) => http.put(`${path}/${id}`, input),
})

export const httpDepartmentService = setupService<Department, DepartmentInput>('/departments')
export const httpLocationService = setupService<Location, LocationInput>('/locations')
export const httpCategoryService = setupService<Category, CategoryInput>('/categories')
