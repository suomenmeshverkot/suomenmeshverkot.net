import assert from 'node:assert/strict'
import { createCipheriv } from 'node:crypto'
import { test } from 'node:test'
import { channelHash, decryptPacket, expandPsk } from './crypto.ts'

test('AQ== expands to the default key', () => {
  assert.equal(expandPsk('AQ==')?.toString('base64'), '1PG7OiApB1nwvP+rz05pAQ==')
})

test('AA== and empty PSK mean no encryption', () => {
  assert.equal(expandPsk('AA=='), null)
  assert.equal(expandPsk(''), null)
})

test('simple PSK index offsets the last byte', () => {
  assert.equal(expandPsk('Ag==')?.[15], 0x02)
})

test('LongFast with the default key hashes to 8', () => {
  assert.equal(channelHash('LongFast', expandPsk('AQ==')), 8)
})

test('decryptPacket reverses AES-CTR with the Meshtastic nonce layout', () => {
  const key = expandPsk('AQ==')!
  const packetId = 0xdeadbeef
  const from = 0x12345678
  const nonce = Buffer.alloc(16)
  nonce.writeUInt32LE(packetId, 0)
  nonce.writeUInt32LE(from, 8)
  const plain = Buffer.from('hello mesh, this spans more than one AES block')
  const cipher = createCipheriv('aes-128-ctr', key, nonce)
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()])
  assert.deepEqual(decryptPacket(key, packetId, from, encrypted), plain)
})
