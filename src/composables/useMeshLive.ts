import { computed, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef } from 'vue'
import type { MeshNode, MeshPacketSummary, NetworkStats, Snapshot } from '../../shared/mesh.ts'
import { apiUrl } from '@/api'

export type StreamStatus = 'connecting' | 'live' | 'reconnecting' | 'offline'

const RETRY_AFTER_CLOSE_MS = 15_000

/**
 * Live view of the mesh network over SSE. Each (re)connect starts with a full snapshot,
 * followed by incremental node/packet/stats events.
 */
export function useMeshLive(packetLimit = 100) {
  const nodeMap = shallowRef(new Map<string, MeshNode>())
  const packets = shallowRef<MeshPacketSummary[]>([])
  const stats = shallowRef<NetworkStats | null>(null)
  const status = ref<StreamStatus>('connecting')

  let source: EventSource | null = null
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let renderQueued = false

  // Batch bursts of events into one re-render per frame.
  function queueRender(): void {
    if (renderQueued) return
    renderQueued = true
    requestAnimationFrame(() => {
      renderQueued = false
      triggerRef(nodeMap)
      triggerRef(packets)
    })
  }

  function on<T>(es: EventSource, type: string, handler: (data: T) => void): void {
    es.addEventListener(type, (event) => handler(JSON.parse((event as MessageEvent).data) as T))
  }

  function connect(): void {
    status.value = 'connecting'
    const es = new EventSource(apiUrl('/api/stream'))
    source = es

    on<Snapshot>(es, 'snapshot', (snap) => {
      nodeMap.value = new Map(snap.nodes.map((n) => [n.key, n]))
      packets.value = snap.recentPackets.slice(-packetLimit).reverse()
      stats.value = snap.stats
      status.value = 'live'
    })
    on<MeshNode>(es, 'node', (node) => {
      nodeMap.value.set(node.key, node)
      queueRender()
    })
    on<{ key: string }>(es, 'nodeRemoved', ({ key }) => {
      nodeMap.value.delete(key)
      queueRender()
    })
    on<MeshPacketSummary>(es, 'packet', (packet) => {
      packets.value.unshift(packet)
      if (packets.value.length > packetLimit) packets.value.pop()
      queueRender()
    })
    on<NetworkStats>(es, 'stats', (s) => (stats.value = s))

    es.addEventListener('error', () => {
      if (es.readyState === EventSource.CLOSED) {
        // Non-200 responses (e.g. 503 when the server is full) are not retried by the browser.
        status.value = 'offline'
        es.close()
        retryTimer = setTimeout(connect, RETRY_AFTER_CLOSE_MS)
      } else {
        status.value = 'reconnecting'
      }
    })
  }

  onMounted(connect)
  onBeforeUnmount(() => {
    clearTimeout(retryTimer)
    source?.close()
  })

  const nodes = computed(() => [...nodeMap.value.values()].sort((a, b) => b.lastSeen - a.lastSeen))
  const nodeByKey = (key: string) => nodeMap.value.get(key)

  return { nodes, nodeByKey, packets, stats, status }
}
