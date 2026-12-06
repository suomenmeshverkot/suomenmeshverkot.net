import { config } from './config.ts'
import { createHttpServer } from './http.ts'
import { log } from './log.ts'
import { MeshtasticSource } from './sources/meshtastic/index.ts'
import type { MeshSource } from './sources/types.ts'
import { MeshStore } from './store.ts'

const store = new MeshStore({
  nodeTtlMs: config.nodeTtlHours * 60 * 60 * 1000,
  recentPacketLimit: config.recentPacketLimit,
  denylist: config.nodeDenylist,
})
await store.load(config.stateFile)

const privacy = {
  exposeTextMessages: config.exposeTextMessages,
  maxPositionPrecisionBits: config.maxPositionPrecisionBits,
}
const sources: MeshSource[] = []
if (config.meshtastic.enabled) sources.push(new MeshtasticSource(config.meshtastic, store, privacy))
// Future: if (config.meshcore.enabled) sources.push(new MeshcoreSource(...))
if (sources.length === 0) log.warn('No sources enabled; the API will serve persisted state only')

const server = createHttpServer(store, {
  corsOrigins: config.corsOrigins,
  maxSseClients: config.maxSseClients,
  sourceStatus: () => sources.map((s) => s.status()),
})

async function persist(): Promise<void> {
  try {
    await store.save(config.stateFile)
  } catch (err) {
    log.error('Failed to save state:', (err as Error).message)
  }
}

const timers = [
  setInterval(() => store.flush(), 1000),
  setInterval(() => store.emitStats(), 10_000),
  setInterval(() => store.prune(), 60_000),
  setInterval(persist, 60_000),
]

server.listen(config.port, config.host, () => {
  log.info(`API listening on http://${config.host}:${config.port}`)
  for (const source of sources) source.start()
})

let shuttingDown = false
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return
  shuttingDown = true
  log.info(`${signal} received, shutting down`)
  for (const timer of timers) clearInterval(timer)
  await Promise.allSettled(sources.map((s) => s.stop()))
  server.close()
  await persist()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
