import type { ApiError, PowChallenge, PowSolution } from '../shared/mesh.ts'

/** Empty in dev (Vite proxies /api); set VITE_API_BASE for production builds. */
const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '')

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

/** Error from the API. `field` names the form input that failed validation, if any. */
export class ApiRequestError extends Error {
  readonly status: number
  readonly field?: string
  constructor(status: number, message: string, field?: string) {
    super(message)
    this.status = status
    this.field = field
  }
}

/** JSON request helper. Throws ApiRequestError with the server's (Finnish) message. */
export async function apiJson<T>(
  path: string,
  init: { method?: string; body?: unknown; token?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = {}
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  if (init.token) headers.Authorization = `Bearer ${init.token}`
  let res: Response
  try {
    res = await fetch(apiUrl(path), {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch {
    throw new ApiRequestError(0, 'Palvelimeen ei saada yhteyttä. Yritä hetken päästä uudelleen.')
  }
  if (res.status === 204) return undefined as T
  const data = (await res.json().catch(() => ({}))) as unknown
  if (!res.ok) {
    const err = data as Partial<ApiError>
    throw new ApiRequestError(res.status, err.error ?? `Virhe ${res.status}`, err.field)
  }
  return data as T
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Fetches and solves an anti-spam proof-of-work challenge (about a second of CPU).
 * Used instead of a third-party captcha so visitors are not tracked.
 */
export async function solvePow(): Promise<PowSolution> {
  const c = await apiJson<PowChallenge>('/api/pow')
  for (let n = 0; n <= c.maxNumber; n++) {
    if ((await sha256Hex(c.salt + n)) === c.challenge)
      return { challenge: c.challenge, salt: c.salt, number: n, signature: c.signature }
  }
  throw new ApiRequestError(0, 'Roskapostitarkistus epäonnistui, yritä uudelleen.')
}

/** Public URL of a node page, as encoded in the label QR. */
export function nodePageUrl(code: string): string {
  return `${window.location.origin}/n/${code}`
}
