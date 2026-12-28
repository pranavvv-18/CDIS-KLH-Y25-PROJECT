/**
 * The one place the UI gets its data source from.
 *
 * Phase 1 (this build): in-browser mock services with demonstration data.
 * Phase 2: add `./http/*` implementing the same `Services` interfaces against
 * the FastAPI backend and select it here. No page or component imports a mock.
 */
import type { Services } from './contracts'
import { mockServices } from './mock'

export const api: Services = mockServices

export { ApiError, errorMessage } from './errors'
