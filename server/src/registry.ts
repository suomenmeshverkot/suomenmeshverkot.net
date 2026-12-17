// Node registry: owner-entered node profiles behind the QR labels. Stored in SQLite (node:sqlite,
// built into Node) because unlike the live mesh state this is personal data that must persist.
import { createHash, randomBytes, randomInt } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Network, NodeProfileInput, PrivateNodeProfile } from '../../shared/mesh.ts'

export const LIMITS = {
  name: 40,
  description: 500,
  locationHint: 80,
  email: 254,
  /** Registrations per email address, to limit abuse. */
  perEmail: 20,
} as const

/** Manage links work this long after they are sent. A link covers every node of one email. */
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000
/** Registrations whose email is never confirmed are deleted after this. */
const UNVERIFIED_TTL_MS = 48 * 60 * 60 * 1000

// Crockford base32 without I, L, O, U: no ambiguous characters when typed from a printed label.
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CODE_LENGTH = 6

export class ValidationError extends Error {
  readonly field: string
  constructor(field: string, message: string) {
    super(message)
    this.field = field
  }
}

export class ConflictError extends Error {
  readonly field: string
  constructor(message: string, field = 'nodeId') {
    super(message)
    this.field = field
  }
}

/** Uppercase, and map look-alikes typed by hand (O → 0, I/L → 1). Returns null if malformed. */
export function normalizeCode(raw: string): string | null {
  const code = raw.trim().toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1')
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c))
    ? code
    : null
}

function newCode(): string {
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return code
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** Accepts `!a1b2c3d4`, `a1b2c3d4` or the decimal node number for Meshtastic; hex key for MeshCore. */
export function normalizeNodeId(network: Network, raw: string): string | null {
  const value = raw.trim().toLowerCase()
  if (network === 'meshtastic') {
    if (/^!?[0-9a-f]{8}$/.test(value)) return `!${value.replace('!', '')}`
    if (/^\d{1,10}$/.test(value) && Number(value) <= 0xffffffff)
      return `!${Number(value).toString(16).padStart(8, '0')}`
    return null
  }
  // MeshCore nodes are identified by their public key; accept a prefix of at least 8 hex chars.
  return /^[0-9a-f]{8,64}$/.test(value) ? value : null
}

const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i

export function normalizeEmail(raw: unknown): string {
  const email = typeof raw === 'string' ? raw.trim() : ''
  if (email.length > LIMITS.email || !EMAIL_RE.test(email))
    throw new ValidationError('email', 'Tarkista sähköpostiosoite.')
  return email
}

function text(raw: unknown, field: keyof typeof LIMITS, required: boolean): string | undefined {
  // Single-line fields: collapse whitespace; description keeps line breaks.
  let value = typeof raw === 'string' ? raw.trim() : ''
  value =
    field === 'description'
      ? value.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n')
      : value.replace(/\s+/g, ' ')
  if (!value) {
    if (required) throw new ValidationError(field, 'Pakollinen kenttä.')
    return undefined
  }
  if (value.length > LIMITS[field])
    throw new ValidationError(field, `Enintään ${LIMITS[field]} merkkiä.`)
  return value
}

/** Validates and normalises untrusted form input. */
export function parseProfileInput(body: Record<string, unknown>): NodeProfileInput {
  const network = body.network
  if (network !== 'meshtastic' && network !== 'meshcore')
    throw new ValidationError('network', 'Valitse verkko.')
  const nodeId = normalizeNodeId(network, typeof body.nodeId === 'string' ? body.nodeId : '')
  if (!nodeId)
    throw new ValidationError(
      'nodeId',
      network === 'meshtastic'
        ? 'Anna noden ID muodossa !a1b2c3d4.'
        : 'Anna noden julkinen avain (heksana, vähintään 8 merkkiä).',
    )
  return {
    network,
    nodeId,
    name: text(body.name, 'name', true)!,
    description: text(body.description, 'description', false),
    locationHint: text(body.locationHint, 'locationHint', false),
    contactEnabled: body.contactEnabled === true,
  }
}

interface Row {
  code: string
  network: Network
  node_id: string
  name: string
  description: string | null
  location_hint: string | null
  contact_enabled: number
  email: string
  verified_at: number | null
  created_at: number
  updated_at: number
}

function toProfile(row: Row): PrivateNodeProfile {
  return {
    code: row.code,
    network: row.network,
    nodeId: row.node_id,
    name: row.name,
    description: row.description ?? undefined,
    locationHint: row.location_hint ?? undefined,
    contactEnabled: row.contact_enabled === 1,
    email: row.email,
    confirmed: row.verified_at !== null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export class Registry {
  readonly #db: DatabaseSync

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
    this.#db = new DatabaseSync(file)
    this.#db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS registrations (
        code            TEXT PRIMARY KEY,
        network         TEXT NOT NULL,
        node_id         TEXT NOT NULL,
        name            TEXT NOT NULL,
        description     TEXT,
        location_hint   TEXT,
        contact_enabled INTEGER NOT NULL DEFAULT 0,
        email           TEXT NOT NULL COLLATE NOCASE,
        verified_at     INTEGER,
        created_at      INTEGER NOT NULL,
        updated_at      INTEGER NOT NULL
      );
      -- A node can have only one confirmed owner. Unconfirmed claims may overlap until one confirms.
      CREATE UNIQUE INDEX IF NOT EXISTS registrations_node
        ON registrations (network, node_id) WHERE verified_at IS NOT NULL;
      CREATE INDEX IF NOT EXISTS registrations_email ON registrations (email);
    `)
    this.#migrateTokens()
    this.#db.exec(`
      -- A manage token belongs to an email address and unlocks every node registered to it.
      CREATE TABLE IF NOT EXISTS tokens (
        hash       TEXT PRIMARY KEY,
        email      TEXT NOT NULL COLLATE NOCASE,
        expires_at INTEGER NOT NULL
      );
    `)
  }

  /** Tokens used to belong to a single registration; re-key live ones to its email address. */
  #migrateTokens(): void {
    const columns = this.#db.prepare('PRAGMA table_info(tokens)').all() as { name: string }[]
    if (!columns.some((c) => c.name === 'code')) return
    this.#db.exec(`
      BEGIN;
      CREATE TABLE tokens_by_email (
        hash       TEXT PRIMARY KEY,
        email      TEXT NOT NULL COLLATE NOCASE,
        expires_at INTEGER NOT NULL
      );
      INSERT INTO tokens_by_email (hash, email, expires_at)
        SELECT t.hash, r.email, t.expires_at FROM tokens t JOIN registrations r ON r.code = t.code;
      DROP TABLE tokens;
      ALTER TABLE tokens_by_email RENAME TO tokens;
      COMMIT;
    `)
  }

  close(): void {
    this.#db.close()
  }

  #row(code: string): Row | undefined {
    return this.#db.prepare('SELECT * FROM registrations WHERE code = ?').get(code) as
      Row | undefined
  }

  #nodeTaken(network: Network, nodeId: string, exceptCode: string): boolean {
    return !!this.#db
      .prepare(
        `SELECT 1 FROM registrations
         WHERE network = ? AND node_id = ? AND verified_at IS NOT NULL AND code != ?`,
      )
      .get(network, nodeId, exceptCode)
  }

  /**
   * Creates an unconfirmed registration and returns its code plus a manage token to email. The
   * token covers all of the address's nodes; opening the link does not confirm anything by itself.
   */
  create(
    input: NodeProfileInput,
    email: string,
    now = Date.now(),
  ): { code: string; token: string } {
    if (this.#nodeTaken(input.network, input.nodeId, ''))
      throw new ConflictError('Tämä node on jo rekisteröity.')
    const { n } = this.#db
      .prepare('SELECT COUNT(*) AS n FROM registrations WHERE email = ?')
      .get(email) as { n: number }
    if (n >= LIMITS.perEmail)
      throw new ConflictError('Tällä sähköpostilla on jo liikaa rekisteröityjä nodeja.', 'email')

    const insert = this.#db.prepare(`
      INSERT INTO registrations
        (code, network, node_id, name, description, location_hint, contact_enabled, email,
         created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    for (let attempt = 0; ; attempt++) {
      const code = newCode()
      try {
        insert.run(
          code,
          input.network,
          input.nodeId,
          input.name,
          input.description ?? null,
          input.locationHint ?? null,
          input.contactEnabled ? 1 : 0,
          email,
          now,
          now,
        )
        return { code, token: this.issueToken(email, now) }
      } catch (err) {
        // Code collision (1 in ~10^9 per existing row): retry with a new one.
        if (attempt < 5 && /UNIQUE|PRIMARY/.test((err as Error).message)) continue
        throw err
      }
    }
  }

  issueToken(email: string, now = Date.now()): string {
    const token = randomBytes(32).toString('base64url')
    this.#db
      .prepare('INSERT INTO tokens (hash, email, expires_at) VALUES (?, ?, ?)')
      .run(hashToken(token), email, now + TOKEN_TTL_MS)
    return token
  }

  /** The email address a manage token belongs to, if the token is valid. */
  session(token: string, now = Date.now()): string | undefined {
    const row = this.#db
      .prepare('SELECT email FROM tokens WHERE hash = ? AND expires_at > ?')
      .get(hashToken(token), now) as { email: string } | undefined
    return row?.email
  }

  /** All registrations of an address, confirmed or not, oldest first. */
  listOwned(email: string): PrivateNodeProfile[] {
    const rows = this.#db
      .prepare('SELECT * FROM registrations WHERE email = ? ORDER BY created_at, code')
      .all(email) as unknown as Row[]
    return rows.map(toProfile)
  }

  /** One registration, if it belongs to the address. */
  getOwned(email: string, code: string): PrivateNodeProfile | undefined {
    const row = this.#db
      .prepare('SELECT * FROM registrations WHERE code = ? AND email = ?')
      .get(code, email) as Row | undefined
    return row && toProfile(row)
  }

  /**
   * Confirms a registration, which makes it public. Fails if someone else confirmed the same node
   * in the meantime. Confirming twice is harmless.
   */
  confirm(code: string, now = Date.now()): PrivateNodeProfile {
    const row = this.#row(code)
    if (!row) throw new ConflictError('Nodea ei löytynyt.')
    if (row.verified_at === null) {
      if (this.#nodeTaken(row.network, row.node_id, code))
        throw new ConflictError('Joku muu ehti vahvistaa tämän noden ensin.')
      this.#db.prepare('UPDATE registrations SET verified_at = ? WHERE code = ?').run(now, code)
    }
    return toProfile(this.#row(code)!)
  }

  /** Public lookup: only confirmed registrations exist publicly. */
  getPublic(code: string): PrivateNodeProfile | undefined {
    const row = this.#row(code)
    return row && row.verified_at !== null ? toProfile(row) : undefined
  }

  update(code: string, input: NodeProfileInput, now = Date.now()): PrivateNodeProfile {
    if (this.#nodeTaken(input.network, input.nodeId, code))
      throw new ConflictError('Tämä node on jo rekisteröity toiselle omistajalle.')
    this.#db
      .prepare(
        `UPDATE registrations SET network = ?, node_id = ?, name = ?, description = ?,
           location_hint = ?, contact_enabled = ?, updated_at = ?
         WHERE code = ?`,
      )
      .run(
        input.network,
        input.nodeId,
        input.name,
        input.description ?? null,
        input.locationHint ?? null,
        input.contactEnabled ? 1 : 0,
        now,
        code,
      )
    return toProfile(this.#row(code)!)
  }

  delete(code: string): void {
    this.#db.prepare('DELETE FROM registrations WHERE code = ?').run(code)
  }

  /**
   * Delete expired tokens, registrations that were never confirmed, and tokens of addresses that
   * no longer have any registrations (so a deleted owner's address does not linger).
   */
  prune(now = Date.now()): void {
    this.#db
      .prepare('DELETE FROM registrations WHERE verified_at IS NULL AND created_at <= ?')
      .run(now - UNVERIFIED_TTL_MS)
    this.#db
      .prepare(
        `DELETE FROM tokens
         WHERE expires_at <= ? OR email NOT IN (SELECT email FROM registrations)`,
      )
      .run(now)
  }
}
