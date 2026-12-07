import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { Network, StreamEvent } from '../../shared/mesh.ts'
import { sendJson as json } from './http-util.ts'
import type { RegistryHandler } from './registry-http.ts'
import type { SourceStatus } from './sources/types.ts'
import type { MeshStore } from './store.ts'

export interface HttpOptions {
  corsOrigins: string[]
  maxSseClients: number
  sourceStatus: () => SourceStatus[]
  /** Node registry routes; omitted when the registry is disabled. */
  registry?: RegistryHandler
}

const NETWORKS: readonly Network[] = ['meshtastic', 'meshcore']
const HEARTBEAT_MS = 25_000
/** Drop SSE clients that stop reading once this much output is queued for them. */
const MAX_CLIENT_BUFFER = 1024 * 1024

function sseFrame(event: StreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`
}

/** `full`: snapshot then every event. `stats`: only stats events (cheap, for summary widgets). */
type StreamMode = 'full' | 'stats'

export function createHttpServer(store: MeshStore, options: HttpOptions): Server {
  const clients = new Map<ServerResponse, StreamMode>()
  const allowAnyOrigin = options.corsOrigins.includes('*')

  function write(res: ServerResponse, chunk: string): void {
    if (!res.write(chunk) && res.writableLength > MAX_CLIENT_BUFFER) {
      clients.delete(res)
      res.destroy()
    }
  }

  // Serialize each event once and fan it out to every client that wants it.
  store.subscribe((event) => {
    if (clients.size === 0) return
    const frame = sseFrame(event)
    for (const [res, mode] of clients) {
      if (mode === 'full' || event.type === 'stats') write(res, frame)
    }
  })

  const heartbeat = setInterval(() => {
    for (const res of clients.keys()) write(res, ': ping\n\n')
  }, HEARTBEAT_MS)

  function setCors(req: IncomingMessage, res: ServerResponse): void {
    const origin = req.headers.origin
    if (allowAnyOrigin) res.setHeader('Access-Control-Allow-Origin', '*')
    else if (origin && options.corsOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Vary', 'Origin')
    }
  }

  function stream(req: IncomingMessage, res: ServerResponse, mode: StreamMode): void {
    if (clients.size >= options.maxSseClients) {
      res.writeHead(503, { 'Retry-After': '30' })
      res.end()
      return
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      // Stop nginx from buffering the stream.
      'X-Accel-Buffering': 'no',
    })
    // Every (re)connect starts with current state, so clients never need to merge history.
    res.write('retry: 5000\n\n')
    res.write(
      sseFrame(
        mode === 'stats'
          ? { type: 'stats', data: store.stats() }
          : { type: 'snapshot', data: store.snapshot() },
      ),
    )
    clients.set(res, mode)
    req.on('close', () => clients.delete(res))
  }

  const server = createServer((req, res) => {
    setCors(req, res)
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
      })
      res.end()
      return
    }
    const { pathname, searchParams } = new URL(req.url ?? '/', 'http://localhost')
    if (
      options.registry &&
      /^\/api\/(pow|registrations|manage|manage-link|contact)(\/|$)/.test(pathname)
    ) {
      void options.registry(req, res, pathname).then((handled) => {
        if (!handled) json(res, 404, { error: 'not found' })
      })
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return json(res, 405, { error: 'method not allowed' })

    if (pathname === '/api/health') {
      return json(res, 200, {
        ok: true,
        uptimeSeconds: Math.round(process.uptime()),
        streamClients: clients.size,
        sources: options.sourceStatus(),
      })
    }
    if (pathname === '/api/snapshot') return json(res, 200, store.snapshot())
    if (pathname === '/api/stats') return json(res, 200, store.stats())
    if (pathname === '/api/stream') {
      return stream(req, res, searchParams.get('only') === 'stats' ? 'stats' : 'full')
    }

    const nodeMatch = /^\/api\/nodes\/([a-z]+)\/([^/]+)$/.exec(pathname)
    if (nodeMatch) {
      const network = nodeMatch[1] as Network
      const node = NETWORKS.includes(network)
        ? store.getNode(network, decodeURIComponent(nodeMatch[2]!))
        : undefined
      return node ? json(res, 200, node) : json(res, 404, { error: 'node not found' })
    }
    json(res, 404, { error: 'not found' })
  })

  server.on('close', () => {
    clearInterval(heartbeat)
    for (const res of clients.keys()) res.end()
    clients.clear()
  })
  return server
}
