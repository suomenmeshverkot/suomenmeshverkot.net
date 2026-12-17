import type { Network } from '../shared/mesh.ts'

export const NETWORK_LABEL: Record<Network, string> = {
  meshtastic: 'Meshtastic',
  meshcore: 'MeshCore',
}

/** Relative time in Finnish, e.g. "5 min sitten". */
export function ago(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000))
  if (s < 90) return 'juuri äsken'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min sitten`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h sitten`
  return `${Math.round(h / 24)} pv sitten`
}
