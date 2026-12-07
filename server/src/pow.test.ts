import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import type { PowChallenge } from '../../shared/mesh.ts'
import { Pow } from './pow.ts'

function solve(c: PowChallenge) {
  for (let n = 0; n <= c.maxNumber; n++) {
    if (
      createHash('sha256')
        .update(c.salt + n)
        .digest('hex') === c.challenge
    )
      return { challenge: c.challenge, salt: c.salt, number: n, signature: c.signature }
  }
  throw new Error('unsolvable')
}

test('valid solutions pass once; forged, wrong or expired ones fail', () => {
  const pow = new Pow({ secret: 's', maxNumber: 500, ttlMs: 1000 })
  const t0 = Date.now()
  const solution = solve(pow.create(t0))
  assert.equal(pow.verify({ ...solution, number: solution.number + 1 }, t0), false)
  assert.equal(pow.verify({ ...solution, signature: 'x'.repeat(64) }, t0), false)
  assert.equal(pow.verify(solution, t0 + 2000), false)
  assert.equal(pow.verify(solution, t0), true)
  assert.equal(pow.verify(solution, t0), false)

  const other = new Pow({ secret: 'other', maxNumber: 500, ttlMs: 1000 })
  assert.equal(other.verify(solve(pow.create(t0)), t0), false)
  assert.equal(pow.verify(null), false)
})
