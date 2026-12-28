/**
 * Per-browser interface preferences. These are display settings, not account
 * data, so they stay in localStorage even after the backend exists.
 */
import { useSyncExternalStore } from 'react'

export interface Preferences {
  reduceMotion: boolean
  compactTables: boolean
}

const KEY = 'ael-grievance.preferences'
const DEFAULTS: Preferences = { reduceMotion: false, compactTables: false }
const listeners = new Set<() => void>()

function read(): Preferences {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Preferences>) } : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

let current = typeof window === 'undefined' ? DEFAULTS : read()

function apply(p: Preferences) {
  const root = document.documentElement
  root.dataset.motion = p.reduceMotion ? 'reduced' : 'full'
  root.dataset.density = p.compactTables ? 'compact' : 'comfortable'
}

export function initPreferences() {
  apply(current)
}

export function setPreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
  current = { ...current, [key]: value }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* storage unavailable */
  }
  apply(current)
  listeners.forEach((l) => l())
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current,
  )
}
