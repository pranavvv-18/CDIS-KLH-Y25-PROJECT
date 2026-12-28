/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the backend, for example http://localhost:8000. Empty means the same origin as the page. */
  readonly VITE_API_BASE_URL?: string
  /** `mock` for in-browser demonstration data. Anything else uses the backend. */
  readonly VITE_DATA_SOURCE?: string
}
