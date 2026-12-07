import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ConflictError,
  normalizeCode,
  normalizeNodeId,
  parseProfileInput,
  Registry,
  ValidationError,
} from './registry.ts'

const input = parseProfileInput({
  network: 'meshtastic',
  nodeId: 'A1B2C3D4',
  name: '  Kallio   repeater ',
  contactEnabled: true,
})

test('input is normalised and validated', () => {
  assert.equal(input.nodeId, '!a1b2c3d4')
  assert.equal(input.name, 'Kallio repeater')
  assert.equal(input.description, undefined)
  assert.equal(normalizeNodeId('meshtastic', '2712847316'), '!a1b2c3d4')
  assert.equal(normalizeNodeId('meshtastic', '!xyz'), null)
  assert.equal(normalizeNodeId('meshcore', 'ABCDEF0123'), 'abcdef0123')
  assert.throws(() => parseProfileInput({ ...input, name: '' }), ValidationError)
  assert.throws(() => parseProfileInput({ ...input, network: 'x' }), ValidationError)
  assert.throws(() => parseProfileInput({ ...input, name: 'x'.repeat(41) }), ValidationError)
})

test('codes accept hand-typed look-alikes', () => {
  assert.equal(normalizeCode('k7q2ab'), 'K7Q2AB')
  assert.equal(normalizeCode('kOq2iL'), 'K0Q211')
  assert.equal(normalizeCode('K7Q2A'), null)
  assert.equal(normalizeCode('K7Q2AU'), null)
})

test('registration is private until the manage link is used', () => {
  const reg = new Registry(':memory:')
  const { code, token } = reg.create(input, 'owner@example.fi')
  assert.equal(reg.getPublic(code), undefined)
  assert.equal(reg.authorize(code, 'wrong'), undefined)
  assert.equal(reg.authorize(code, token)?.email, 'owner@example.fi')
  assert.equal(reg.getPublic(code)?.name, 'Kallio repeater')
  reg.close()
})

test('a node can have only one confirmed owner', () => {
  const reg = new Registry(':memory:')
  const a = reg.create(input, 'a@example.fi')
  const b = reg.create(input, 'b@example.fi')
  reg.authorize(a.code, a.token)
  assert.throws(() => reg.authorize(b.code, b.token), ConflictError)
  assert.throws(() => reg.create(input, 'c@example.fi'), ConflictError)
  // Moving a's label to another node frees the first one.
  reg.update(a.code, { ...input, nodeId: '!00000001' })
  assert.equal(reg.authorize(b.code, b.token)?.code, b.code)
  assert.throws(() => reg.update(a.code, input), ConflictError)
  reg.close()
})

test('tokens expire, unconfirmed registrations are pruned, delete cascades', () => {
  const reg = new Registry(':memory:')
  const t0 = Date.now()
  const pending = reg.create(input, 'a@example.fi', t0)
  const confirmed = reg.create({ ...input, nodeId: '!00000002' }, 'a@example.fi', t0)
  reg.authorize(confirmed.code, confirmed.token, t0)
  const later = t0 + 8 * 24 * 60 * 60 * 1000
  assert.equal(reg.authorize(confirmed.code, confirmed.token, later), undefined)
  reg.prune(later)
  assert.deepEqual(
    reg.codesForEmail('A@example.fi').map((r) => r.code),
    [confirmed.code],
  )
  assert.equal(reg.authorize(pending.code, pending.token, t0), undefined)
  reg.delete(confirmed.code)
  assert.equal(reg.getPublic(confirmed.code), undefined)
  reg.close()
})
