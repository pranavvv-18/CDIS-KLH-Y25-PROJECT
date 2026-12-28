/** Departments, locations and categories: the lists an administrator maintains. */
import { commit, getDb, latency, newId } from '@/mocks/db'
import type { DemoDatabase } from '@/mocks/records'
import type { Category, CategoryInput, Department, DepartmentInput, Location, LocationInput } from '@/types'
import type { SetupService } from '../contracts'
import { ApiError } from '../errors'
import { requireActor } from './actor'
import { toCategory, toDepartment, toLocation } from './mappers'

interface BaseRecord {
  id: string
  name: string
  createdAt: string
}

function setupService<R extends BaseRecord, T, Input extends { name: string }>(opts: {
  noun: string
  prefix: string
  records: (db: DemoDatabase) => R[]
  map: (db: DemoDatabase, r: R) => T
  clean: (input: Input, id?: string) => Omit<R, 'id' | 'createdAt'>
}): SetupService<T, Input> {
  function assertUniqueName(name: string, id?: string) {
    if (opts.records(getDb()).some((r) => r.id !== id && r.name.toLowerCase() === name.trim().toLowerCase())) {
      throw new ApiError(409, `A ${opts.noun} with this name already exists.`, 'name')
    }
  }
  return {
    async list() {
      await latency()
      requireActor()
      const db = getDb()
      return opts.records(db).map((r) => opts.map(db, r))
    },
    async create(input) {
      await latency(250, 400)
      requireActor('admin')
      const db = getDb()
      assertUniqueName(input.name)
      const record = { id: newId(opts.prefix), createdAt: new Date().toISOString(), ...opts.clean(input) } as R
      opts.records(db).push(record)
      commit()
      return opts.map(db, record)
    },
    async update(id, input) {
      await latency(250, 400)
      requireActor('admin')
      const db = getDb()
      const record = opts.records(db).find((r) => r.id === id)
      if (!record) throw new ApiError(404, `This ${opts.noun} no longer exists.`)
      assertUniqueName(input.name, id)
      Object.assign(record, opts.clean(input, id))
      commit()
      return opts.map(db, record)
    },
  }
}

export const mockDepartmentService: SetupService<Department, DepartmentInput> = setupService({
  noun: 'department',
  prefix: 'd',
  records: (db) => db.departments,
  map: toDepartment,
  clean: (input: DepartmentInput, id) => {
    const code = input.code.trim().toUpperCase()
    if (getDb().departments.some((d) => d.id !== id && d.code === code)) throw new ApiError(409, 'This code is already used.', 'code')
    return { code, name: input.name.trim(), description: input.description.trim(), isActive: input.isActive }
  },
})

export const mockLocationService: SetupService<Location, LocationInput> = setupService({
  noun: 'location',
  prefix: 'l',
  records: (db) => db.locations,
  map: toLocation,
  clean: (input: LocationInput) => ({ name: input.name.trim(), description: input.description.trim(), isActive: input.isActive }),
})

export const mockCategoryService: SetupService<Category, CategoryInput> = setupService({
  noun: 'category',
  prefix: 'c',
  records: (db) => db.categories,
  map: toCategory,
  clean: (input: CategoryInput) => {
    if (input.responsibleDepartmentId && !getDb().departments.some((d) => d.id === input.responsibleDepartmentId)) {
      throw new ApiError(422, 'Choose a department from the list.', 'responsibleDepartmentId')
    }
    return { name: input.name.trim(), description: input.description.trim(), responsibleDepartmentId: input.responsibleDepartmentId, isActive: input.isActive }
  },
})
