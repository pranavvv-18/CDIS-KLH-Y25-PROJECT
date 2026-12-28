/**
 * Where the client keeps the current session. "Remember me" uses
 * localStorage; otherwise sessionStorage (cleared when the tab closes).
 * Mock mode only. With the backend, nothing about the session is stored here:
 * the access token stays in memory and the refresh token is an HttpOnly cookie.
 */
import type { Session } from '@/types'

const KEY = 'ael-grievance.session'

export const sessionStore = {
  get(): Session | null {
    for (const storage of [window.sessionStorage, window.localStorage]) {
      try {
        const raw = storage.getItem(KEY)
        if (raw) return JSON.parse(raw) as Session
      } catch {
        /* ignore */
      }
    }
    return null
  },
  set(session: Session, remember: boolean) {
    this.clear()
    try {
      ;(remember ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(session))
    } catch {
      /* storage unavailable */
    }
  },
  /** Replace the stored session in whichever storage holds it. */
  update(session: Session) {
    try {
      const inLocal = window.localStorage.getItem(KEY) !== null
      ;(inLocal ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(session))
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      window.localStorage.removeItem(KEY)
      window.sessionStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
  },
}
