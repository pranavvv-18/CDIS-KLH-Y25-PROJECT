/**
 * Browser persistence for DEMONSTRATION data only.
 *
 * Isolated behind a tiny adapter so it can be removed when the FastAPI
 * backend replaces the mock services. Nothing stored here leaves the
 * browser; it is not server persistence.
 */
export interface PersistenceAdapter<T> {
  load(): T | null
  save(value: T): void
  clear(): void
}

export function localStorageAdapter<T>(key: string): PersistenceAdapter<T> {
  const available = (() => {
    try {
      const probe = '__agms_probe__'
      window.localStorage.setItem(probe, '1')
      window.localStorage.removeItem(probe)
      return true
    } catch {
      return false
    }
  })()

  return {
    load() {
      if (!available) return null
      try {
        const raw = window.localStorage.getItem(key)
        return raw ? (JSON.parse(raw) as T) : null
      } catch {
        return null
      }
    },
    save(value) {
      if (!available) return
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
      } catch {
        // Quota exceeded or storage disabled: the demo keeps working in memory.
      }
    },
    clear() {
      if (available) window.localStorage.removeItem(key)
    },
  }
}
