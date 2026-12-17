// Types shared between the backend (server/) and the Vue frontend (src/).
// Type-only module: keep it free of runtime code so both sides can import it with `import type`.

/** Mesh networks the backend can ingest. MeshCore is reserved for a future source. */
export type Network = 'meshtastic' | 'meshcore'

export interface NodePosition {
  lat: number
  lon: number
  alt?: number
  /** Meshtastic position precision in bits (32 = full precision). */
  precisionBits?: number
  /** Unix ms when the position was received. */
  time: number
}

export interface DeviceTelemetry {
  batteryLevel?: number
  voltage?: number
  channelUtilization?: number
  airUtilTx?: number
  uptimeSeconds?: number
  time: number
}

export interface EnvironmentTelemetry {
  temperature?: number
  relativeHumidity?: number
  barometricPressure?: number
  time: number
}

export interface NodeNeighbor {
  id: string
  snr: number
}

export interface MeshNode {
  /** Globally unique key: `${network}:${id}`. */
  key: string
  network: Network
  /** Network-native id, e.g. `!a1b2c3d4` for Meshtastic. */
  id: string
  longName?: string
  shortName?: string
  hwModel?: string
  role?: string
  firmwareVersion?: string
  modemPreset?: string
  region?: string
  position?: NodePosition
  device?: DeviceTelemetry
  environment?: EnvironmentTelemetry
  neighbors?: NodeNeighbor[]
  /** Hops between the node and the gateway that last heard it. */
  hopsAway?: number
  /** Node uplinks packets to MQTT. */
  isGateway: boolean
  /** Unix ms. */
  firstSeen: number
  /** Unix ms. */
  lastSeen: number
}

export interface MeshPacketSummary {
  /** Dedupe key: `${network}:${from}:${packetId}`. */
  key: string
  network: Network
  from: string
  /** Destination node id, or `^all` for broadcast. */
  to: string
  /** Payload type, e.g. `POSITION_APP`, or `ENCRYPTED` when it could not be decrypted. */
  type: string
  channel?: string
  /** First gateway that uplinked the packet. */
  gateway?: string
  hops?: number
  snr?: number
  rssi?: number
  /** Only present for broadcast text messages when the server enables EXPOSE_TEXT_MESSAGES. */
  text?: string
  /** Unix ms. */
  time: number
}

export interface NetworkStats {
  startedAt: number
  nodes: number
  /** Nodes heard in the last hour. */
  activeNodes: number
  /** Gateways heard in the last hour. */
  activeGateways: number
  nodesWithPosition: number
  packetsTotal: number
  packetsPerMinute: number
}

export interface Snapshot {
  generatedAt: number
  nodes: MeshNode[]
  recentPackets: MeshPacketSummary[]
  stats: NetworkStats
}

/**
 * Events sent over the SSE stream at GET /api/stream. Event name = `type`, data = JSON `data`.
 * With `?only=stats` the stream carries only `stats` events.
 */
export type StreamEvent =
  | { type: 'snapshot'; data: Snapshot }
  | { type: 'node'; data: MeshNode }
  | { type: 'nodeRemoved'; data: { key: string } }
  | { type: 'packet'; data: MeshPacketSummary }
  | { type: 'stats'; data: NetworkStats }

// ---------------------------------------------------------------------------------------------
// Node registry: owners register a node, print a QR label linking to /n/<code>, and visitors can
// contact the owner through a relayed form. The owner's email is never part of a public type.

/** Fields the owner fills in. Shared by the register and edit forms. */
export interface NodeProfileInput {
  network: Network
  /** Network-native id, e.g. `!a1b2c3d4`. Normalised by the server. */
  nodeId: string
  /** Name printed on the label and shown on the node page. */
  name: string
  description?: string
  /** Rough location in words, e.g. "Tampere, kerrostalon katolla". Never coordinates. */
  locationHint?: string
  /** Show the "contact the owner" form on the public page. */
  contactEnabled: boolean
}

export interface RegisterRequest extends NodeProfileInput {
  email: string
  pow: PowSolution
}

/** Public data behind /n/<code>. */
export interface PublicNodeProfile extends NodeProfileInput {
  /** Short code in the label URL, e.g. `K7Q2AB`. */
  code: string
  createdAt: number
  updatedAt: number
  /** Current state from the live network, when the node has been heard. */
  live?: MeshNode
}

/** What the owner sees on the manage pages. */
export interface PrivateNodeProfile extends PublicNodeProfile {
  email: string
  /** False until the owner confirms the registration; only confirmed nodes are public. */
  confirmed: boolean
}

/** GET /api/manage: every node registered to the manage link's email address. */
export interface ManageOverview {
  email: string
  nodes: PrivateNodeProfile[]
}

export interface ContactRequest {
  senderName: string
  senderEmail: string
  message: string
  pow: PowSolution
  /** Honeypot: must stay empty. */
  website?: string
}

export interface ManageLinkRequest {
  email: string
  pow: PowSolution
}

/** Proof-of-work challenge from GET /api/pow (anti-spam, no third-party captcha). */
export interface PowChallenge {
  algorithm: 'SHA-256'
  /** Find `number` in [0, maxNumber] such that sha256(salt + number) === challenge (hex). */
  challenge: string
  salt: string
  maxNumber: number
  signature: string
}

export interface PowSolution {
  challenge: string
  salt: string
  number: number
  signature: string
}

/** Error body for 4xx/5xx responses. `field` names the input that failed validation. */
export interface ApiError {
  error: string
  field?: string
}
