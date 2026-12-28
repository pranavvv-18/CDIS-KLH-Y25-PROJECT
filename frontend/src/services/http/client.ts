/**
 * The HTTP client every service uses: access token, renewal, errors, timeouts
 * and uploads.
 *
 * The access token is kept in memory only. The refresh token is an HttpOnly
 * cookie that this code cannot read; the browser sends it to /auth/refresh.
 */
import { API_BASE_URL } from '@/config/data-source'
import type { ProgressCallback, Session } from '@/types'
import { ApiError } from '../errors'

const TIMEOUT = 20_000
const UPLOAD_TIMEOUT = 120_000
/** Renew a little early, so a token does not expire on the way. */
const EARLY = 15_000

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH'
type Query = Record<string, string | number | boolean | null | undefined>

let session: Session | null = null
let renewal: Promise<Session | null> | null = null
let notifyEnded: () => void = () => undefined

/** Called when a session ends by itself, for example when it expires or is revoked. */
export function onHttpSessionEnded(listener: () => void) {
  notifyEnded = listener
  return () => {
    notifyEnded = () => undefined
  }
}

export function setSession(next: Session | null) {
  session = next
  return next
}

function toError(status: number, body: unknown) {
  const { message, field } = (body ?? {}) as { message?: unknown; field?: unknown }
  const text = typeof message === 'string' && message ? message : 'Something went wrong on the server. Please try again.'
  return new ApiError(status, text, typeof field === 'string' ? field : undefined)
}

const unreachable = () => new ApiError(0, 'Could not reach the server. Check your connection and try again.')
const tooSlow = () => new ApiError(0, 'The server took too long to answer. Please try again.')

function parse(text: string): unknown {
  try {
    return text ? JSON.parse(text) : undefined
  } catch {
    return undefined
  }
}

async function send(method: Method, path: string, body?: unknown): Promise<{ status: number; body: unknown }> {
  let res: Response
  let text: string
  try {
    res = await fetch(API_BASE_URL + path, {
      method,
      credentials: path.startsWith('/auth/') ? 'include' : 'omit',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(session ? { Authorization: `Bearer ${session.accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    })
    text = await res.text()
  } catch (err) {
    throw err instanceof DOMException && err.name === 'TimeoutError' ? tooSlow() : unreachable()
  }
  return { status: res.status, body: parse(text) }
}

/** fetch cannot report upload progress, so requests with files use XMLHttpRequest. */
function sendForm(path: string, form: FormData, onProgress?: ProgressCallback): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', API_BASE_URL + path)
    xhr.timeout = UPLOAD_TIMEOUT
    if (session) xhr.setRequestHeader('Authorization', `Bearer ${session.accessToken}`)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => resolve({ status: xhr.status, body: parse(xhr.responseText) })
    xhr.onerror = () => reject(unreachable())
    xhr.ontimeout = () => reject(tooSlow())
    xhr.send(form)
  })
}

/** Get a new access token from the session cookie. Null means there is no session. */
export function renewSession(): Promise<Session | null> {
  // Requests that need this at the same moment share one renewal.
  renewal ??= (async () => {
    const previous = session?.user.id
    const { status, body } = await send('POST', '/auth/refresh')
    if (status === 204 || status === 401) return setSession(null)
    if (status !== 200) throw toError(status, body)
    const next = body as Session
    // Another tab signed in as someone else. This page must not carry on as them.
    if (previous && previous !== next.user.id) return setSession(null)
    return setSession(next)
  })().finally(() => {
    renewal = null
  })
  return renewal
}

async function renewOrEnd() {
  if (await renewSession()) return
  notifyEnded()
  throw new ApiError(401, 'Your session has ended. Sign in again.')
}

async function authorised<T>(attempt: () => Promise<{ status: number; body: unknown }>): Promise<T> {
  if (renewal) await renewal.catch(() => undefined)
  if (session && new Date(session.expiresAt).getTime() - Date.now() < EARLY) await renewOrEnd()
  const signedIn = session !== null
  let result = await attempt()
  if (result.status === 401 && signedIn) {
    await renewOrEnd()
    result = await attempt()
  }
  if (result.status < 200 || result.status >= 300) throw toError(result.status, result.body)
  return result.body as T
}

function withQuery(path: string, query?: Query) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== '' && v !== false) params.set(k, String(v))
  return params.size ? `${path}?${params}` : path
}

export const http = {
  get: <T>(path: string, query?: Query) => authorised<T>(() => send('GET', withQuery(path, query))),
  post: <T = void>(path: string, body?: unknown) => authorised<T>(() => send('POST', path, body)),
  put: <T>(path: string, body: unknown) => authorised<T>(() => send('PUT', path, body)),
  patch: <T>(path: string, body: unknown) => authorised<T>(() => send('PATCH', path, body)),
  form: <T>(path: string, form: FormData, onProgress?: ProgressCallback) => authorised<T>(() => sendForm(path, form, onProgress)),
  /** For signing in: no token is sent, and a 401 is about the password, not the session. */
  async open<T>(path: string, body: unknown): Promise<T> {
    const result = await send('POST', path, body)
    if (result.status < 200 || result.status >= 300) throw toError(result.status, result.body)
    return result.body as T
  },
}

export function toForm(fields: Record<string, string | boolean>, files: File[]) {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, String(v))
  for (const f of files) form.append('attachments', f, f.name)
  return form
}
