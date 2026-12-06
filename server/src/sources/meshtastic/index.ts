import { randomBytes } from 'node:crypto'
import { fromBinary } from '@bufbuild/protobuf'
import { Config, Mesh, Mqtt, Portnums, Telemetry } from '@meshtastic/protobufs'
import { connect, type MqttClient } from 'mqtt'
import type { MeshPacketSummary, NodePosition } from '../../../../shared/mesh.ts'
import type { Config as AppConfig } from '../../config.ts'
import { log } from '../../log.ts'
import type { MeshStore, NodePatch } from '../../store.ts'
import type { MeshSource, SourceStatus } from '../types.ts'
import { channelHash, decryptPacket, expandPsk } from './crypto.ts'

const { PortNum } = Portnums
const BROADCAST = 0xffffffff
const GATEWAY_ID = /^![0-9a-f]{8}$/
/** `.../2/e/<channel>/<gateway>`, legacy `.../2/c/...` and map reports `.../2/map/`. */
const ENVELOPE_TOPIC = /\/2\/(?:e\/[^/]+\/![0-9a-fA-F]{8}|c\/[^/]+\/![0-9a-fA-F]{8}|map\/?)$/
/** Data.bitfield bit 0: the sender allows its packets to be uplinked to MQTT. */
const OK_TO_MQTT = 1
const MAX_TEXT_LENGTH = 500

export function nodeId(num: number): string {
  return `!${(num >>> 0).toString(16).padStart(8, '0')}`
}

function round(value: number | undefined, digits: number): number | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined
  const f = 10 ** digits
  return Math.round(value * f) / f
}

/** Same truncation the firmware applies: keep the top `bits` bits and centre in the cell. */
function reducePrecision(valueI: number, bits: number): number {
  if (bits >= 32) return valueI
  return ((valueI & (~0 << (32 - bits))) + (1 << (31 - bits))) | 0
}

interface Channel {
  name: string
  key: Buffer | null
  hash: number
}

interface PrivacyOptions {
  exposeTextMessages: boolean
  maxPositionPrecisionBits: number
}

export class MeshtasticSource implements MeshSource {
  readonly name = 'meshtastic'
  readonly #cfg: AppConfig['meshtastic']
  readonly #store: MeshStore
  readonly #privacy: PrivacyOptions
  readonly #channels: Channel[]
  #client: MqttClient | null = null
  #connected = false
  #lastMessageAt: number | null = null
  #messages = 0
  #errors = 0

  constructor(cfg: AppConfig['meshtastic'], store: MeshStore, privacy: PrivacyOptions) {
    this.#cfg = cfg
    this.#store = store
    this.#privacy = privacy
    this.#channels = cfg.channelKeys.map(({ name, psk }) => {
      const key = expandPsk(psk)
      return { name, key, hash: channelHash(name, key) }
    })
  }

  start(): void {
    const client = connect(this.#cfg.mqttUrl, {
      clientId: `mesh-api-${randomBytes(4).toString('hex')}`,
      username: this.#cfg.username || undefined,
      password: this.#cfg.password || undefined,
      clean: true,
      reconnectPeriod: 5000,
      connectTimeout: 15_000,
    })
    this.#client = client

    client.on('connect', () => {
      this.#connected = true
      log.info(`[meshtastic] connected to ${this.#cfg.mqttUrl}`)
      client.subscribe(this.#cfg.topics, { qos: 0 }, (err) => {
        if (err) log.error('[meshtastic] subscribe failed:', err.message)
        else log.info(`[meshtastic] subscribed to ${this.#cfg.topics.join(', ')}`)
      })
    })
    client.on('close', () => {
      if (this.#connected) log.warn('[meshtastic] disconnected, reconnecting')
      this.#connected = false
    })
    client.on('error', (err) => log.error('[meshtastic] mqtt error:', err.message))
    client.on('message', (topic, payload) => {
      this.#messages++
      this.#lastMessageAt = Date.now()
      try {
        this.#handle(topic, payload)
      } catch {
        // Malformed payloads happen on shared brokers; count them, don't log each one.
        this.#errors++
      }
    })
  }

  async stop(): Promise<void> {
    await this.#client?.endAsync()
    this.#client = null
  }

  status(): SourceStatus {
    return {
      name: this.name,
      network: 'meshtastic',
      connected: this.#connected,
      lastMessageAt: this.#lastMessageAt,
      messages: this.#messages,
      errors: this.#errors,
    }
  }

  #handle(topic: string, payload: Buffer): void {
    // Only protobuf ServiceEnvelope topics. JSON/stat topics duplicate them, and shared brokers
    // carry plenty of unrelated junk under msh/.
    if (!ENVELOPE_TOPIC.test(topic)) return

    const envelope = fromBinary(Mqtt.ServiceEnvelopeSchema, payload)
    const packet = envelope.packet
    if (!packet?.from) return

    const from = nodeId(packet.from)
    const gateway = GATEWAY_ID.test(envelope.gatewayId) ? envelope.gatewayId : undefined
    if (gateway) this.#store.upsertNode('meshtastic', gateway, { isGateway: true })

    const key = `meshtastic:${from}:${packet.id >>> 0}`
    if (this.#store.isDuplicate(key)) return

    const data = this.#decode(packet)
    // Respect the sender's MQTT opt-out (firmware 2.5+ sets this bit when allowed).
    if (data?.bitfield !== undefined && (data.bitfield & OK_TO_MQTT) === 0) return

    const hops = packet.hopStart > 0 ? packet.hopStart - packet.hopLimit : undefined
    const summary: MeshPacketSummary = {
      key,
      network: 'meshtastic',
      from,
      to: packet.to === BROADCAST ? '^all' : nodeId(packet.to),
      type: data ? (PortNum[data.portnum] ?? `PORT_${data.portnum}`) : 'ENCRYPTED',
      channel: envelope.channelId || undefined,
      gateway,
      hops,
      snr: packet.rxSnr || undefined,
      rssi: packet.rxRssi || undefined,
      time: Date.now(),
    }
    const patch: NodePatch = { hopsAway: hops }
    if (data) {
      try {
        this.#applyPayload(data, summary, patch)
      } catch {
        this.#errors++
      }
    }

    this.#store.upsertNode('meshtastic', from, patch)
    this.#store.recordPacket(summary)
  }

  #decode(packet: Mesh.MeshPacket): Mesh.Data | null {
    const variant = packet.payloadVariant
    if (variant.case === 'decoded') return variant.value
    // PKI-encrypted direct messages cannot (and should not) be decrypted.
    if (variant.case !== 'encrypted' || packet.pkiEncrypted) return null

    for (const channel of this.#channels) {
      if (!channel.key || channel.hash !== packet.channel) continue
      try {
        const plain = decryptPacket(channel.key, packet.id, packet.from, variant.value)
        const data = fromBinary(Mesh.DataSchema, plain)
        if (data.portnum !== PortNum.UNKNOWN_APP && PortNum[data.portnum] !== undefined) return data
      } catch {
        // Wrong key for this packet; try the next channel with the same hash.
      }
    }
    return null
  }

  #applyPayload(data: Mesh.Data, summary: MeshPacketSummary, patch: NodePatch): void {
    const now = Date.now()
    switch (data.portnum) {
      case PortNum.TEXT_MESSAGE_APP: {
        if (this.#privacy.exposeTextMessages && summary.to === '^all') {
          summary.text = Buffer.from(data.payload).toString('utf8').slice(0, MAX_TEXT_LENGTH)
        }
        break
      }
      case PortNum.POSITION_APP: {
        const pos = fromBinary(Mesh.PositionSchema, data.payload)
        patch.position = this.#position(
          pos.latitudeI,
          pos.longitudeI,
          pos.altitude,
          pos.precisionBits,
        )
        break
      }
      case PortNum.NODEINFO_APP: {
        const user = fromBinary(Mesh.UserSchema, data.payload)
        patch.longName = user.longName || undefined
        patch.shortName = user.shortName || undefined
        patch.hwModel = Mesh.HardwareModel[user.hwModel]
        patch.role = Config.Config_DeviceConfig_Role[user.role]
        break
      }
      case PortNum.TELEMETRY_APP: {
        const { variant } = fromBinary(Telemetry.TelemetrySchema, data.payload)
        if (variant.case === 'deviceMetrics') {
          const m = variant.value
          patch.device = {
            batteryLevel: m.batteryLevel,
            voltage: round(m.voltage, 2),
            channelUtilization: round(m.channelUtilization, 1),
            airUtilTx: round(m.airUtilTx, 1),
            uptimeSeconds: m.uptimeSeconds,
            time: now,
          }
        } else if (variant.case === 'environmentMetrics') {
          const m = variant.value
          patch.environment = {
            temperature: round(m.temperature, 1),
            relativeHumidity: round(m.relativeHumidity, 1),
            barometricPressure: round(m.barometricPressure, 1),
            time: now,
          }
        }
        break
      }
      case PortNum.NEIGHBORINFO_APP: {
        const info = fromBinary(Mesh.NeighborInfoSchema, data.payload)
        patch.neighbors = info.neighbors.map((n) => ({
          id: nodeId(n.nodeId),
          snr: round(n.snr, 1) ?? 0,
        }))
        break
      }
      case PortNum.MAP_REPORT_APP: {
        const report = fromBinary(Mqtt.MapReportSchema, data.payload)
        patch.longName = report.longName || undefined
        patch.shortName = report.shortName || undefined
        patch.hwModel = Mesh.HardwareModel[report.hwModel]
        patch.role = Config.Config_DeviceConfig_Role[report.role]
        patch.firmwareVersion = report.firmwareVersion || undefined
        patch.modemPreset = Config.Config_LoRaConfig_ModemPreset[report.modemPreset]
        patch.region = Config.Config_LoRaConfig_RegionCode[report.region]
        patch.position = this.#position(
          report.latitudeI,
          report.longitudeI,
          report.altitude,
          report.positionPrecision,
        )
        break
      }
    }
  }

  #position(
    latI: number | undefined,
    lonI: number | undefined,
    alt: number | undefined,
    packetBits: number | undefined,
  ): NodePosition | undefined {
    if (!latI || !lonI) return undefined
    // 0 means "not set" (older firmware sends full precision).
    const sent = packetBits && packetBits < 32 ? packetBits : 32
    const bits = Math.min(sent, this.#privacy.maxPositionPrecisionBits)
    if (bits <= 0) return undefined
    const lat = reducePrecision(latI, bits) * 1e-7
    const lon = reducePrecision(lonI, bits) * 1e-7
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return undefined
    return {
      lat: round(lat, 6)!,
      lon: round(lon, 6)!,
      alt: alt || undefined,
      precisionBits: bits,
      time: Date.now(),
    }
  }
}
