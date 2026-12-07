import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { StreamEvent } from '../../shared/mesh.ts'
import { MeshStore } from './store.ts'

function makeStore(denylist: string[] = []): MeshStore {
  return new MeshStore({ nodeTtlMs: 60_000, recentPacketLimit: 2, denylist: new Set(denylist) })
}

test('upsert merges patches, keeps isGateway sticky and coalesces node events', () => {
  const store = makeStore()
  const events: StreamEvent[] = []
  store.subscribe((e) => events.push(e))
  store.upsertNode('meshtastic', '!00000001', { isGateway: true })
  store.upsertNode('meshtastic', '!00000001', { longName: 'Alpha', isGateway: false })
  store.upsertNode('meshtastic', '!00000001', { longName: undefined, shortName: 'A' })
  assert.equal(events.length, 0)
  store.flush()
  assert.equal(events.length, 1)
  const node = store.getNode('meshtastic', '!00000001')!
  assert.equal(node.longName, 'Alpha')
  assert.equal(node.shortName, 'A')
  assert.equal(node.isGateway, true)
})

test('denylisted nodes are never stored or published', () => {
  const store = makeStore(['!0000000a'])
  store.upsertNode('meshtastic', '!0000000A', { longName: 'Hidden' })
  store.recordPacket({
    key: 'k',
    network: 'meshtastic',
    from: '!0000000a',
    to: '^all',
    type: 'X',
    time: 0,
  })
  assert.equal(store.snapshot().nodes.length, 0)
  assert.equal(store.stats().packetsTotal, 0)
})

test('dedupe and recent packet limit', () => {
  const store = makeStore()
  assert.equal(store.isDuplicate('a'), false)
  assert.equal(store.isDuplicate('a'), true)
  for (const key of ['p1', 'p2', 'p3']) {
    store.recordPacket({
      key,
      network: 'meshtastic',
      from: '!1',
      to: '^all',
      type: 'X',
      time: Date.now(),
    })
  }
  assert.deepEqual(
    store.snapshot().recentPackets.map((p) => p.key),
    ['p2', 'p3'],
  )
  assert.equal(store.stats().packetsPerMinute, 3)
})

test('save and load round-trip nodes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mesh-store-'))
  try {
    const file = join(dir, 'nested', 'state.json')
    const a = makeStore()
    a.upsertNode('meshtastic', '!00000002', { longName: 'Beta' })
    await a.save(file)
    const b = makeStore()
    await b.load(file)
    assert.equal(b.getNode('meshtastic', '!00000002')?.longName, 'Beta')
    await makeStore().load(join(dir, 'missing.json'))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
