// All configuration comes from environment variables. See server/.env.example.

function str(name: string, fallback: string): string {
  return process.env[name]?.trim() || fallback
}

function int(name: string, fallback: number): number {
  const raw = process.env[name]?.trim()
  if (!raw) return fallback
  const value = Number(raw)
  if (!Number.isInteger(value)) throw new Error(`Env var ${name} must be an integer, got "${raw}"`)
  return value
}

function bool(name: string, fallback: boolean): boolean {
  const raw = process.env[name]?.trim().toLowerCase()
  if (!raw) return fallback
  return ['1', 'true', 'yes', 'on'].includes(raw)
}

function list(name: string, fallback: string[]): string[] {
  const raw = process.env[name]
  if (raw === undefined) return fallback
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export interface ChannelKey {
  name: string
  /** Base64 PSK as shown in the Meshtastic app, e.g. `AQ==` for the default key. */
  psk: string
}

function parseChannelKeys(entries: string[]): ChannelKey[] {
  return entries.map((entry) => {
    const eq = entry.indexOf('=')
    if (eq <= 0)
      throw new Error(`Invalid MESHTASTIC_CHANNEL_KEYS entry "${entry}", expected Name=base64psk`)
    return { name: entry.slice(0, eq), psk: entry.slice(eq + 1) }
  })
}

export const config = {
  host: str('HOST', '0.0.0.0'),
  port: int('PORT', 8080),
  /** Allowed browser origins for CORS. `*` allows any origin. */
  corsOrigins: list('CORS_ORIGINS', ['https://suomenmeshverkot.net', 'http://localhost:5173']),
  stateFile: str('STATE_FILE', './data/state.json'),
  /** Nodes not heard for this long are dropped. */
  nodeTtlHours: int('NODE_TTL_HOURS', 168),
  maxSseClients: int('MAX_SSE_CLIENTS', 500),
  recentPacketLimit: int('RECENT_PACKET_LIMIT', 200),

  /** Behind a reverse proxy: take the client IP from X-Forwarded-For (for rate limits). */
  trustProxy: bool('TRUST_PROXY', false),

  // Node registry (QR labels, node pages, contact relay)
  registry: {
    enabled: bool('REGISTRY_ENABLED', true),
    dbFile: str('REGISTRY_DB', './data/registry.db'),
    /** Public website origin, used in emailed links. */
    siteUrl: str('PUBLIC_SITE_URL', 'https://suomenmeshverkot.net'),
    /** e.g. smtps://user:pass@smtp.example.fi:465. Empty: mails are printed to the log. */
    smtpUrl: str('SMTP_URL', ''),
    smtpUser: str('SMTP_USER', ''),
    smtpPass: process.env.SMTP_PASS ?? '',
    mailFrom: str('MAIL_FROM', 'Suomen Meshverkot <noreply@suomenmeshverkot.net>'),
    /** HMAC key for anti-spam challenges. Random per start if unset. */
    powSecret: str('POW_SECRET', ''),
    /** Proof-of-work difficulty: average cost is maxNumber / 2 SHA-256 hashes in the browser. */
    powMaxNumber: int('POW_MAX_NUMBER', 50_000),
  },

  // Privacy
  /** Publish the text of broadcast text messages. Off by default. */
  exposeTextMessages: bool('EXPOSE_TEXT_MESSAGES', false),
  /** Positions are reduced to at most this many bits of precision (32 = untouched). */
  maxPositionPrecisionBits: int('MAX_POSITION_PRECISION_BITS', 32),
  /** Node ids that are never stored or published, e.g. `!a1b2c3d4`. */
  nodeDenylist: new Set(list('NODE_DENYLIST', []).map((id) => id.toLowerCase())),

  meshtastic: {
    enabled: bool('MESHTASTIC_ENABLED', true),
    mqttUrl: str('MESHTASTIC_MQTT_URL', ''),
    username: str('MESHTASTIC_MQTT_USERNAME', ''),
    password: str('MESHTASTIC_MQTT_PASSWORD', ''),
    topics: list('MESHTASTIC_MQTT_TOPICS', ['msh/EU_868/#']),
    channelKeys: parseChannelKeys(list('MESHTASTIC_CHANNEL_KEYS', ['LongFast=AQ=='])),
  },
}

export type Config = typeof config

if (config.meshtastic.enabled && !config.meshtastic.mqttUrl) {
  throw new Error('MESHTASTIC_MQTT_URL is required when MESHTASTIC_ENABLED is true')
}
