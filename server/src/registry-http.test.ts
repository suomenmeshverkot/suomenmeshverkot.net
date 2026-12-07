import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import type { PowChallenge, PowSolution, PublicNodeProfile } from '../../shared/mesh.ts'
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

  const link = /https:\/\/example\.fi\/hallinta\/(\w{6})#t=(\S+)/.exec(mails.at(-1)!.text)!
  const [, code, token] = link
  assert.equal(
    (await fetch(`${base}/api/registrations/${code}`)).status,
    404,
    'private until confirmed',
  )

  const auth = { Authorization: `Bearer ${token}` }
  const owned = await fetch(`${base}/api/manage/${code}`, { headers: auth })
  assert.equal(owned.status, 200)
  assert.equal(((await owned.json()) as { email: string }).email, 'owner@example.fi')

  const pub = (await (
    await fetch(`${base}/api/registrations/${code!.toLowerCase()}`)
  ).json()) as PublicNodeProfile
  assert.equal(pub.name, 'Testinode')
  assert.equal(pub.live?.longName, 'Live name')
  assert.equal('email' in pub, false, 'email never public')

  const contact = await post(`/api/contact/${code}`, {
    senderName: 'Löytäjä',
    senderEmail: 'finder@example.fi',
    message: 'Löysin laitteesi katolta.',
    pow: await solve(),
  })
  assert.equal(contact.status, 202)
  assert.equal(mails.at(-1)!.to, 'owner@example.fi')
  assert.match(mails.at(-1)!.replyTo!, /finder@example\.fi/)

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

test('manage-link answers the same for unknown addresses', async () => {
  const before = mails.length
  const res = await post('/api/manage-link', { email: 'nobody@example.fi', pow: await solve() })
  assert.equal(res.status, 202)
  assert.equal(mails.length, before)
})
