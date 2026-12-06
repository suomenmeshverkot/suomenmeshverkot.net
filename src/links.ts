/** Permanent invite to the Mesh Finland Discord, the shared community hub for all mesh protocols. */
export const MESH_FINLAND_DISCORD = 'https://discord.com/invite/GHnaVAjqed'

export interface CommunitySite {
  label: string
  href: string
  /** Protocol the site focuses on. */
  protocol: string
}

/** Finnish protocol-specific sites, linked for setup guides. */
export const COMMUNITY_SITES: readonly CommunitySite[] = [
  { label: 'meshabout.fi', href: 'https://www.meshabout.fi/', protocol: 'Meshtastic' },
  { label: 'meshcore.fi', href: 'https://meshcore.fi/', protocol: 'MeshCore' },
]
