import type { Network } from '../../../shared/mesh.ts'

export interface SourceStatus {
  name: string
  network: Network
  connected: boolean
  lastMessageAt: number | null
  messages: number
  errors: number
}

/**
 * A source ingests one network's traffic and writes it into the MeshStore.
 * Add a MeshCore source by implementing this interface and registering it in src/index.ts.
 */
export interface MeshSource {
  readonly name: string
  start(): void
  stop(): Promise<void>
  status(): SourceStatus
}
