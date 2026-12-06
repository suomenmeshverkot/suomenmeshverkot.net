import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type {
  MeshNode,
  MeshPacketSummary,
  Network,
  NetworkStats,
  Snapshot,
  StreamEvent,
} from '../../shared/mesh.ts'
import { log } from './log.ts'

export type NodePatch = Partial<Omit<MeshNode, 'key' | 'network' | 'id' | 'firstSeen' | 'lastSeen'>>

type Listener = (event: StreamEvent) => void

export interface StoreOptions {
  nodeTtlMs: number
  recentPacketLimit: number
  denylist: Set<string>
}

const HOUR = 60 * 60 * 1000
const DEDUPE_WINDOW_MS = 10 * 60 * 1000
const STATE_VERSION = 1

/** In-memory network state. Sources write into it; the HTTP layer reads and subscribes. */
export class MeshStore {
  readonly #options: StoreOptions
  readonly #nodes = new Map<string, MeshNode>()
  readonly #recent: MeshPacketSummary[] = []
  readonly #seenPackets = new Map<string, number>()
  readonly #packetTimes: number[] = []
  readonly #dirtyNodes = new Set<string>()
  readonly #listeners = new Set<Listener>()
  readonly #startedAt = Date.now()
  #packetsTotal = 0

  constructor(options: StoreOptions) {
    this.#options = options
  }

  subscribe(listener: Listener): () => void {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  #emit(event: StreamEvent): void {
    for (const listener of this.#listeners) listener(event)
  }

  isDenied(id: string): boolean {
    return this.#options.denylist.has(id.toLowerCase())
  }

  /** Returns true if this packet was already seen (e.g. uplinked by another gateway). */
  isDuplicate(key: string): boolean {
    if (this.#seenPackets.has(key)) return true
    this.#seenPackets.set(key, Date.now())
    return false
  }

  upsertNode(network: Network, id: string, patch: NodePatch = {}): void {
    if (this.isDenied(id)) return
    const key = `${network}:${id}`
    const now = Date.now()
    let node = this.#nodes.get(key)
    if (!node) {
      node = { key, network, id, isGateway: false, firstSeen: now, lastSeen: now }
      this.#nodes.set(key, node)
    }
    const { isGateway, ...fields } = patch
    for (const [field, value] of Object.entries(fields)) {
      if (value !== undefined) (node as unknown as Record<string, unknown>)[field] = value
    }
    // Once a node has been seen uplinking, it stays marked as a gateway.
    if (isGateway) node.isGateway = true
    node.lastSeen = now
    // Node events are coalesced and sent by flush(), so a burst of updates becomes one event.
    this.#dirtyNodes.add(key)
  }

  recordPacket(packet: MeshPacketSummary): void {
    if (this.isDenied(packet.from)) return
    this.#packetsTotal++
    this.#packetTimes.push(packet.time)
    this.#recent.push(packet)
    if (this.#recent.length > this.#options.recentPacketLimit) this.#recent.shift()
    this.#emit({ type: 'packet', data: packet })
  }

  /** Emit coalesced node updates. Call on a short interval. */
  flush(): void {
    for (const key of this.#dirtyNodes) {
      const node = this.#nodes.get(key)
      if (node) this.#emit({ type: 'node', data: node })
    }
    this.#dirtyNodes.clear()
  }

  emitStats(): void {
    this.#emit({ type: 'stats', data: this.stats() })
  }

  /** Drop expired nodes and old dedupe entries. */
  prune(): void {
    const now = Date.now()
    for (const [key, node] of this.#nodes) {
      if (now - node.lastSeen > this.#options.nodeTtlMs) {
        this.#nodes.delete(key)
        this.#dirtyNodes.delete(key)
        this.#emit({ type: 'nodeRemoved', data: { key } })
      }
    }
    for (const [key, seenAt] of this.#seenPackets) {
      if (now - seenAt > DEDUPE_WINDOW_MS) this.#seenPackets.delete(key)
    }
  }

  stats(): NetworkStats {
    const now = Date.now()
    while (this.#packetTimes.length && now - this.#packetTimes[0]! > 60_000)
      this.#packetTimes.shift()
    let activeNodes = 0
    let activeGateways = 0
    let nodesWithPosition = 0
    for (const node of this.#nodes.values()) {
      const active = now - node.lastSeen <= HOUR
      if (active) activeNodes++
      if (active && node.isGateway) activeGateways++
      if (node.position) nodesWithPosition++
    }
    return {
      startedAt: this.#startedAt,
      nodes: this.#nodes.size,
      activeNodes,
      activeGateways,
      nodesWithPosition,
      packetsTotal: this.#packetsTotal,
      packetsPerMinute: this.#packetTimes.length,
    }
  }

  snapshot(): Snapshot {
    return {
      generatedAt: Date.now(),
      nodes: [...this.#nodes.values()],
      recentPackets: [...this.#recent],
      stats: this.stats(),
    }
  }

  getNode(network: Network, id: string): MeshNode | undefined {
    return this.#nodes.get(`${network}:${id}`)
  }

  async save(file: string): Promise<void> {
    await mkdir(dirname(file), { recursive: true })
    const tmp = `${file}.tmp`
    const state = { version: STATE_VERSION, savedAt: Date.now(), nodes: [...this.#nodes.values()] }
    await writeFile(tmp, JSON.stringify(state))
    await rename(tmp, file)
  }

  async load(file: string): Promise<void> {
    let raw: string
    try {
      raw = await readFile(file, 'utf8')
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return
      throw err
    }
    const state = JSON.parse(raw) as { version?: number; nodes?: MeshNode[] }
    if (state.version !== STATE_VERSION || !Array.isArray(state.nodes)) {
      log.warn(`Ignoring state file ${file}: unknown format`)
      return
    }
    for (const node of state.nodes) {
      if (typeof node?.key === 'string' && !this.isDenied(node.id)) this.#nodes.set(node.key, node)
    }
    this.prune()
    log.info(`Loaded ${this.#nodes.size} nodes from ${file}`)
  }
}
