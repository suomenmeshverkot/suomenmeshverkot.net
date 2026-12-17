import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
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

test('registration is private until confirmed', () => {
  const reg = new Registry(':memory:')
  const { code, token } = reg.create(input, 'owner@example.fi')
  assert.equal(reg.getPublic(code), undefined)
  assert.equal(reg.session('wrong'), undefined)
  assert.equal(reg.session(token), 'owner@example.fi')
  assert.equal(reg.getOwned('owner@example.fi', code)?.confirmed, false)
  assert.equal(reg.getPublic(code), undefined, 'a valid token alone does not confirm')
  assert.equal(reg.confirm(code).confirmed, true)
  assert.equal(reg.getPublic(code)?.name, 'Kallio repeater')
  reg.close()
})

test('one token covers every node of an address, and only those', () => {
  const reg = new Registry(':memory:')
  const first = reg.create(input, 'owner@example.fi')
  const second = reg.create({ ...input, nodeId: '!00000002' }, 'OWNER@example.fi')
  const other = reg.create({ ...input, nodeId: '!00000003' }, 'other@example.fi')
  const email = reg.session(first.token)!
  assert.deepEqual(
    reg.listOwned(email).map((n) => n.code),
    [first.code, second.code],
  )
  assert.equal(reg.getOwned(email, second.code)?.code, second.code)
  assert.equal(reg.getOwned(email, other.code), undefined)
  // The token from the second registration works for the first node too.
  assert.equal(reg.getOwned(reg.session(second.token)!, first.code)?.code, first.code)
  // Each node keeps its own label code.
  assert.notEqual(first.code, second.code)
  reg.close()
})

test('a node can have only one confirmed owner', () => {
  const reg = new Registry(':memory:')
  const a = reg.create(input, 'a@example.fi')
  const b = reg.create(input, 'b@example.fi')
  reg.confirm(a.code)
  assert.throws(() => reg.confirm(b.code), ConflictError)
  assert.throws(() => reg.create(input, 'c@example.fi'), ConflictError)
  // Moving a's label to another node frees the first one.
  reg.update(a.code, { ...input, nodeId: '!00000001' })
  assert.equal(reg.confirm(b.code).code, b.code)
  assert.throws(() => reg.update(a.code, input), ConflictError)
  reg.close()
})

test('tokens expire, unconfirmed registrations are pruned, orphan tokens go', () => {
  const reg = new Registry(':memory:')
  const t0 = Date.now()
  const pending = reg.create(input, 'a@example.fi', t0)
  const confirmed = reg.create({ ...input, nodeId: '!00000002' }, 'a@example.fi', t0)
  reg.confirm(confirmed.code, t0)
  const later = t0 + 8 * 24 * 60 * 60 * 1000
  assert.equal(reg.session(confirmed.token, later), undefined)
  reg.prune(later)
  assert.deepEqual(
    reg.listOwned('A@example.fi').map((n) => n.code),
    [confirmed.code],
  )
  assert.equal(reg.getOwned('a@example.fi', pending.code), undefined)

  const fresh = reg.issueToken('a@example.fi', later)
  reg.delete(confirmed.code)
  assert.equal(reg.getPublic(confirmed.code), undefined)
  assert.equal(reg.session(fresh, later), 'a@example.fi', 'kept until prune')
  reg.prune(later)
  assert.equal(reg.session(fresh, later), undefined, 'no nodes left: token removed')
  reg.close()
})

test('per-node tokens from the old schema are re-keyed to the email', () => {
  const dir = mkdtempSync(join(tmpdir(), 'registry-'))
  const file = join(dir, 'registry.db')
  try {
    const old = new DatabaseSync(file)
    old.exec(`
      CREATE TABLE registrations (
        code TEXT PRIMARY KEY, network TEXT NOT NULL, node_id TEXT NOT NULL, name TEXT NOT NULL,
        description TEXT, location_hint TEXT, contact_enabled INTEGER NOT NULL DEFAULT 0,
        email TEXT NOT NULL COLLATE NOCASE, verified_at INTEGER, created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL);
      CREATE TABLE tokens (hash TEXT PRIMARY KEY, code TEXT NOT NULL, expires_at INTEGER NOT NULL);
      INSERT INTO registrations VALUES ('K7Q2AB', 'meshtastic', '!a1b2c3d4', 'Vanha', NULL, NULL,
        0, 'old@example.fi', 1, 1, 1);
    `)
    old
      .prepare('INSERT INTO tokens VALUES (?, ?, ?)')
      .run(createHash('sha256').update('legacy').digest('hex'), 'K7Q2AB', Date.now() + 60_000)
    old.close()

    const reg = new Registry(file)
    assert.equal(reg.session('legacy'), 'old@example.fi')
    assert.equal(reg.listOwned('old@example.fi')[0]?.confirmed, true)
    reg.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
