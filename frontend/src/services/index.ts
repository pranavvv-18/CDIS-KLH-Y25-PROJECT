/**
 * The one place the UI gets its data source from: the FastAPI backend, or
 * in-browser demonstration data when the app was started with `npm run dev:mock`.
 * No page or component imports either implementation.
 */
import { MOCK_MODE } from '@/config/data-source'
import type { Services } from './contracts'
import { httpServices } from './http'
import { onHttpSessionEnded } from './http/client'
import { mockServices } from './mock'

export const api: Services = MOCK_MODE ? mockServices : httpServices

/** Calls back when the session ends by itself. Returns a function that stops listening. */
export const onSessionEnded: (listener: () => void) => () => void = MOCK_MODE ? () => () => undefined : onHttpSessionEnded

export { ApiError, errorMessage } from './errors'
