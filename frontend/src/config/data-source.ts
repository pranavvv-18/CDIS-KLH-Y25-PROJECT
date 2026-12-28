/**
 * Where the data comes from, decided once when the app is built or started.
 *
 *   npm run dev        the FastAPI backend at VITE_API_BASE_URL
 *   npm run dev:mock   demonstration data in the browser, no backend
 *
 * There is no switching while running and no fallback: when the backend cannot
 * be reached, the app says so instead of showing demonstration data.
 */
export const MOCK_MODE = import.meta.env.VITE_DATA_SOURCE === 'mock'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '')).replace(/\/+$/, '') + '/api/v1'
