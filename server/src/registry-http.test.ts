import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import type {
  ManageOverview,
  PowChallenge,
  PowSolution,
  PrivateNodeProfile,
  PublicNodeProfile,
} from '../../shared/mesh.ts'
import { createHttpServer } from './http.ts'
import type { Mail } from './mail.ts'
import { Pow } from './pow.ts'
import { Registry } from './registry.ts'
import { createRegistryHandler } from './registry-http.ts'
import { MeshStore } from './store.ts'

const mails: Mail[] = []
const store = new MeshStore({ nodeTtlMs: 60_000, recentPacketLimit: 10, denylist: new Set() })
const registry = new Registry(':memory:')
const { handle } = createRegistryHandler({
  registry,
  store,
  mailer: { send: async (mail) => void mails.push(mail) },
  pow: new Pow({ secret: 'test', maxNumber: 200, ttlMs: 60_000 }),
  siteUrl: 'https://example.fi/',
  trustProxy: false,
})
const server = createHttpServer(store, {
  corsOrigins: ['*'],
  maxSseClients: 1,
  sourceStatus: () => [],
  registry: handle,
})
let base = ''

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => {
  server.close()
  registry.close()
})

async function solve(): Promise<PowSolution> {
  const c = (await (await fetch(`${base}/api/pow`)).json()) as PowChallenge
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

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

test('register, confirm by link, view publicly, contact owner, delete', async () => {
  store.upsertNode('meshtastic', '!a1b2c3d4', { longName: 'Live name' })
  const form = {
    network: 'meshtastic',
    nodeId: '!a1b2c3d4',
    name: 'Testinode',
    email: 'owner@example.fi',
    contactEnabled: true,
  }

  assert.equal((await post('/api/registrations', form)).status, 400, 'pow required')
  const pow = await solve()
  assert.equal((await post('/api/registrations', { ...form, pow })).status, 202)
  assert.equal((await post('/api/registrations', { ...form, pow })).status, 400, 'pow single use')

  const link = /https:\/\/example\.fi\/hallinta\/(\w{6})\?vahvista=1#t=(\S+)/.exec(
    mails.at(-1)!.text,
  )!
  const [, code, token] = link
  const isPublic = async () => (await fetch(`${base}/api/registrations/${code}`)).status === 200
  assert.equal(await isPublic(), false, 'private until confirmed')

  const auth = { Authorization: `Bearer ${token}` }
  const owned = await fetch(`${base}/api/manage/${code}`, { headers: auth })
  assert.equal(owned.status, 200)
  const ownedBody = (await owned.json()) as PrivateNodeProfile
  assert.equal(ownedBody.email, 'owner@example.fi')
  assert.equal(ownedBody.confirmed, false)
  assert.equal(await isPublic(), false, 'viewing does not confirm')

  const confirm = await fetch(`${base}/api/manage/${code}/confirm`, {
    method: 'POST',
    headers: auth,
  })
  assert.equal(((await confirm.json()) as PrivateNodeProfile).confirmed, true)

  const pub = (await (
    await fetch(`${base}/api/registrations/${code!.toLowerCase()}`)
  ).json()) as PublicNodeProfile
  assert.equal(pub.name, 'Testinode')
  assert.equal(pub.live?.longName, 'Live name')
  assert.equal('email' in pub, false, 'email never public')
  assert.equal('confirmed' in pub, false)

  const contact = await post(`/api/contact/${code}`, {
    senderName: 'Löytäjä',
    senderEmail: 'finder@example.fi',
    message: 'Löysin laitteesi katolta.',
    pow: await solve(),
  })
  assert.equal(contact.status, 202)
  assert.equal(mails.at(-1)!.to, 'owner@example.fi')
  assert.match(mails.at(-1)!.replyTo!, /finder@example\.fi/)
  assert.doesNotMatch(mails.at(-1)!.text, /#t=/, 'relayed mail carries no manage token')

  const bad = await post(`/api/contact/${code}`, {
    senderName: 'x',
    senderEmail: 'nope',
    message: 'Löysin laitteesi katolta.',
    pow: await solve(),
  })
  assert.deepEqual(await bad.json(), { error: 'Tarkista sähköpostiosoite.', field: 'email' })

  const put = await fetch(`${base}/api/manage/${code}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify({ ...form, name: 'Uusi nimi', contactEnabled: false }),
  })
  assert.equal(((await put.json()) as PublicNodeProfile).name, 'Uusi nimi')
  const blocked = await post(`/api/contact/${code}`, {
    senderName: 'x',
    senderEmail: 'finder@example.fi',
    message: 'Löysin laitteesi katolta.',
    pow: await solve(),
  })
  assert.equal(blocked.status, 404, 'contact disabled')

  const del = await fetch(`${base}/api/manage/${code}`, { method: 'DELETE', headers: auth })
  assert.equal(del.status, 204)
  assert.equal((await fetch(`${base}/api/registrations/${code}`)).status, 404)
})

test("one manage link lists and unlocks all of an owner's nodes", async () => {
  const register = async (nodeId: string, email: string) => {
    const form = { network: 'meshtastic', nodeId, name: `Node ${nodeId}`, contactEnabled: false }
    const res = await post('/api/registrations', { ...form, email, pow: await solve() })
    assert.equal(res.status, 202)
    return /\/hallinta\/(\w{6})/.exec(mails.at(-1)!.text)![1]!
  }
  const a = await register('!0000000a', 'many@example.fi')
  const b = await register('!0000000b', 'Many@example.fi')
  const other = await register('!0000000c', 'someone@example.fi')

  const sent = mails.length
  assert.equal(
    (await post('/api/manage-link', { email: 'many@example.fi', pow: await solve() })).status,
    202,
  )
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(mails.length, sent + 1, 'one mail')
  const text = mails.at(-1)!.text
  const links = [...text.matchAll(/https:\/\/example\.fi\/hallinta\S*/g)].map((m) => m[0])
  assert.equal(links.length, 1, 'one link')
  const token = /^https:\/\/example\.fi\/hallinta#t=(\S+)$/.exec(links[0]!)![1]!
  assert.match(text, /Node !0000000a/)
  assert.match(text, /Node !0000000b/)

  const auth = { Authorization: `Bearer ${token}` }
  const overview = (await (
    await fetch(`${base}/api/manage`, { headers: auth })
  ).json()) as ManageOverview
  assert.deepEqual(
    overview.nodes.map((n) => n.code),
    [a, b],
  )
  assert.equal((await fetch(`${base}/api/manage/${b}`, { headers: auth })).status, 200)
  assert.equal(
    (await fetch(`${base}/api/manage/${other}`, { headers: auth })).status,
    404,
    "another owner's node",
  )
  assert.equal((await fetch(`${base}/api/manage`)).status, 401)
})

test('manage-link answers the same for unknown addresses', async () => {
  const before = mails.length
  const res = await post('/api/manage-link', { email: 'nobody@example.fi', pow: await solve() })
  assert.equal(res.status, 202)
  assert.equal(mails.length, before)
})
