// Proof-of-work anti-spam, same scheme as ALTCHA: the client brute-forces a hidden number, which
// costs a browser about a second but makes bulk form spam expensive. No third-party service.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import type { PowChallenge, PowSolution } from '../../shared/mesh.ts'

export interface PowOptions {
  /** HMAC key. Random per process unless set, which invalidates open challenges on restart. */
  secret: string
  maxNumber: number
  ttlMs: number
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

export class Pow {
  readonly #options: PowOptions
  /** Solved challenges, kept until they expire so each one can be used once. */
  readonly #used = new Map<string, number>()

  constructor(options: PowOptions) {
    this.#options = options
  }

  #sign(challenge: string): string {
    return createHmac('sha256', this.#options.secret).update(challenge).digest('hex')
  }

  create(now = Date.now()): PowChallenge {
    const expires = now + this.#options.ttlMs
    const salt = `${randomBytes(12).toString('hex')}?expires=${expires}&`
    const challenge = sha256(salt + randomInt(this.#options.maxNumber + 1))
    return {
      algorithm: 'SHA-256',
      challenge,
      salt,
      maxNumber: this.#options.maxNumber,
      signature: this.#sign(challenge),
    }
  }

  verify(solution: unknown, now = Date.now()): boolean {
    if (!solution || typeof solution !== 'object') return false
    const { challenge, salt, number, signature } = solution as Partial<PowSolution>
    if (
      typeof challenge !== 'string' ||
      typeof salt !== 'string' ||
      typeof signature !== 'string' ||
      !Number.isInteger(number)
    )
      return false
    const expected = Buffer.from(this.#sign(challenge))
    const given = Buffer.from(signature)
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false
    const expires = Number(/[?&]expires=(\d+)/.exec(salt)?.[1])
    if (!expires || expires < now) return false
    if (sha256(salt + number) !== challenge) return false
    if (this.#used.has(challenge)) return false
    this.#used.set(challenge, expires)
    return true
  }

  prune(now = Date.now()): void {
    for (const [challenge, expires] of this.#used) if (expires < now) this.#used.delete(challenge)
  }
}
