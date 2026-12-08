import { randomBytes } from 'node:crypto'
import { config } from './config.ts'
import { createHttpServer } from './http.ts'
import { log } from './log.ts'
import { createMailer } from './mail.ts'
import { Pow } from './pow.ts'
import { Registry } from './registry.ts'
import { createRegistryHandler } from './registry-http.ts'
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

const registry = config.registry.enabled ? new Registry(config.registry.dbFile) : undefined
const registryHttp = registry
  ? createRegistryHandler({
      registry,
      store,
      mailer: createMailer(
        {
          url: config.registry.smtpUrl,
          user: config.registry.smtpUser,
          pass: config.registry.smtpPass,
        },
        config.registry.mailFrom,
      ),
      pow: new Pow({
        secret: config.registry.powSecret || randomBytes(32).toString('hex'),
        maxNumber: config.registry.powMaxNumber,
        ttlMs: 10 * 60 * 1000,
      }),
      siteUrl: config.registry.siteUrl,
      trustProxy: config.trustProxy,
    })
  : undefined

const server = createHttpServer(store, {
  corsOrigins: config.corsOrigins,
  maxSseClients: config.maxSseClients,
  sourceStatus: () => sources.map((s) => s.status()),
  registry: registryHttp?.handle,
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
  setInterval(() => registryHttp?.prune(), 10 * 60_000),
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
  registry?.close()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
