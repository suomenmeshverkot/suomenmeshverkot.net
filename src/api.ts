/** Empty in dev (Vite proxies /api); set VITE_API_BASE for production builds. */
const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '')

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}
