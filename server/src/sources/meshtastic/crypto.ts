import { createDecipheriv } from 'node:crypto'

// Meshtastic's well-known default channel key. A 1-byte PSK N selects this key with its
// last byte incremented by N - 1, so `AQ==` (0x01) is this key unchanged.
const DEFAULT_PSK = Buffer.from([
  0xd4, 0xf1, 0xbb, 0x3a, 0x20, 0x29, 0x07, 0x59, 0xf0, 0xbc, 0xff, 0xab, 0xcf, 0x4e, 0x69, 0x01,
])

/** Expand a base64 channel PSK to an AES key. Returns null for unencrypted channels. */
export function expandPsk(base64: string): Buffer | null {
  const raw = Buffer.from(base64, 'base64')
  if (raw.length === 0 || (raw.length === 1 && raw[0] === 0)) return null
  if (raw.length === 1) {
    const key = Buffer.from(DEFAULT_PSK)
    key[15] = (key[15]! + raw[0]! - 1) & 0xff
    return key
  }
  if (raw.length === 16 || raw.length === 32) return raw
  throw new Error(`Invalid PSK length ${raw.length}, expected 0, 1, 16 or 32 bytes`)
}

function xorBytes(bytes: Uint8Array): number {
  let hash = 0
  for (const b of bytes) hash ^= b
  return hash
}

/** The 1-byte channel hash carried in MeshPacket.channel for encrypted packets. */
export function channelHash(name: string, key: Buffer | null): number {
  return xorBytes(Buffer.from(name, 'utf8')) ^ (key ? xorBytes(key) : 0)
}

/** AES-CTR with nonce = packetId (u64 LE) || fromNode (u32 LE) || 0 (u32). */
export function decryptPacket(
  key: Buffer,
  packetId: number,
  from: number,
  data: Uint8Array,
): Buffer {
  const nonce = Buffer.alloc(16)
  nonce.writeUInt32LE(packetId >>> 0, 0)
  nonce.writeUInt32LE(from >>> 0, 8)
  const decipher = createDecipheriv(key.length === 32 ? 'aes-256-ctr' : 'aes-128-ctr', key, nonce)
  return Buffer.concat([decipher.update(data), decipher.final()])
}
