/**
 * In-browser demo database. Generated on first use, persisted to localStorage
 * so changes survive a refresh, and resettable from the UI. Only the mock
 * services import this module.
 */
import { DB_VERSION, generateDatabase } from './generate'
import type { DemoDatabase } from './records'
import { localStorageAdapter } from './storage'

const store = localStorageAdapter<DemoDatabase>('ael-grievance.demo-db')

let db: DemoDatabase | null = null

export function getDb(): DemoDatabase {
  if (db) return db
  const stored = store.load()
  if (stored && stored.version === DB_VERSION) {
    db = stored
  } else {
    db = generateDatabase()
    store.save(db)
  }
  return db
}

/** Persist after a mutation. */
export function commit() {
  if (db) store.save(db)
}

/** Discard all demo changes and regenerate the seed dataset. */
export function resetDb() {
  db = generateDatabase()
  store.save(db)
}

/** Simulated network latency so loading states are visible in the demo. */
export function latency(min = 120, max = 320) {
  const ms = min + Math.random() * (max - min)
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

export function newId(prefix: string) {
  // randomUUID needs a secure context; the fallback keeps LAN demos working.
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(16).slice(2).padEnd(12, '0')
  return `${prefix}-${id.slice(0, 13)}`
}

/**
 * Object URLs for files chosen in this browser session, so newly attached
 * files can be previewed. Not persisted: a refresh drops the previews and the
 * file details remain. Seeded attachments have no contents.
 */
const sessionFiles = new Map<string, string>()

export function rememberFile(attachmentId: string, file: File) {
  sessionFiles.set(attachmentId, URL.createObjectURL(file))
}

export function sessionFileUrl(attachmentId: string) {
  return sessionFiles.get(attachmentId) ?? null
}
