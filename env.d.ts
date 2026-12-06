/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the mesh API, e.g. https://api.suomenmeshverkot.net. Empty = same origin. */
  readonly VITE_API_BASE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
