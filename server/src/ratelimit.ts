/** Fixed-window counter per key, in memory. Good enough for a single small instance. */
export class RateLimiter {
  readonly #limit: number
  readonly #windowMs: number
  readonly #hits = new Map<string, { count: number; resetAt: number }>()

  constructor(limit: number, windowMs: number) {
    this.#limit = limit
    this.#windowMs = windowMs
  }

  /** Counts a hit; returns false once the key is over its limit for the current window. */
  take(key: string, now = Date.now()): boolean {
    const entry = this.#hits.get(key)
    if (!entry || entry.resetAt <= now) {
      this.#hits.set(key, { count: 1, resetAt: now + this.#windowMs })
      return true
    }
    entry.count++
    return entry.count <= this.#limit
  }

  prune(now = Date.now()): void {
    for (const [key, entry] of this.#hits) if (entry.resetAt <= now) this.#hits.delete(key)
  }
}
