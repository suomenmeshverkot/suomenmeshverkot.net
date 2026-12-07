<script setup lang="ts">
// Printable node label: QR code to the node page plus the same URL in plain text, the node name
// and id, and a note that the device is harmless (nodes on roofs and trees get reported or removed).
// Drawn as SVG in millimetres so it prints at exact size and downloads as a vector file.
import { computed, useTemplateRef } from 'vue'
import { encode } from 'uqr'
import type { Network } from '../../shared/mesh.ts'

const props = defineProps<{
  code: string
  name: string
  nodeId: string
  network: Network
  widthMm: number
  heightMm: number
}>()

const svg = useTemplateRef<SVGSVGElement>('svg')
defineExpose({ svg })

const SITE = window.location.host
const NETWORK_LABEL: Record<Network, string> = { meshtastic: 'Meshtastic', meshcore: 'MeshCore' }
const FONT = 'Helvetica, Arial, sans-serif'
const MONO = 'Menlo, Consolas, monospace'

// Uppercase keeps the URL inside the QR alphanumeric mode: one QR version smaller, so bigger
// modules on a small label. Hostnames are case-insensitive and the router ignores path case.
const qr = computed(() =>
  encode(`${window.location.protocol}//${SITE}/N/${props.code}`.toUpperCase(), {
    ecc: 'Q',
    border: 0,
  }),
)

const qrPath = computed(() => {
  const { data } = qr.value
  let d = ''
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) d += `M${x} ${y}h1v1h-1z`
    })
  })
  return d
})

interface Line {
  text: string
  size: number
  weight?: number
  family?: string
  spacing?: number
  gapBefore?: number
}

const layout = computed(() => {
  const w = props.widthMm
  const h = props.heightMm
  const pad = Math.max(1.5, h * 0.07)
  const qrSide = h - pad * 2
  const textX = pad + qrSide + Math.max(2, h * 0.08)
  const textW = w - textX - pad

  // Shrink a line's font until its estimated width fits the text column.
  const fit = (text: string, max: number, charW: number) =>
    Math.min(max, textW / Math.max(1, text.length * charW))

  const name = props.name.length > 32 ? `${props.name.slice(0, 31)}…` : props.name
  const header = `SUOMEN MESHVERKOT · ${NETWORK_LABEL[props.network].toUpperCase()}`
  const id = props.nodeId.length > 18 ? `${props.nodeId.slice(0, 17)}…` : props.nodeId
  const url = `/n/${props.code}`

  const lines: Line[] = [
    { text: header, size: fit(header, h * 0.07, 0.68), weight: 700, spacing: 0.06 },
    { text: name, size: fit(name, h * 0.15, 0.6), weight: 700, gapBefore: 0.35 },
    { text: id, size: fit(id, h * 0.085, 0.62), family: MONO },
    { text: SITE, size: fit(SITE, h * 0.085, 0.56), gapBefore: 0.45 },
    { text: url, size: fit(url, h * 0.11, 0.62), weight: 700, family: MONO },
    { text: 'Harmiton radiolaite – yhteisön mesh-verkko', size: 0, gapBefore: 0.5 },
    { text: 'Harmless community radio node', size: 0 },
  ]
  const noteSize = Math.min(
    fit(lines[5]!.text, h * 0.06, 0.53),
    fit(lines[6]!.text, h * 0.06, 0.53),
  )
  lines[5]!.size = lines[6]!.size = noteSize

  // Stack lines, then scale everything down if the column is too short.
  const LEADING = 1.2
  const total = lines.reduce((sum, l) => sum + l.size * (LEADING + (l.gapBefore ?? 0)), 0)
  const scale = Math.min(1, qrSide / total)
  let y = pad + (qrSide - total * scale) / 2
  const placed = lines.map((l) => {
    const size = l.size * scale
    y += size * (l.gapBefore ?? 0)
    y += size
    const at = y - size * 0.2
    y += size * (LEADING - 1)
    return { ...l, size, y: at }
  })

  return { w, h, pad, qrSide, textX, lines: placed }
})
</script>

<template>
  <svg
    ref="svg"
    xmlns="http://www.w3.org/2000/svg"
    :width="`${layout.w}mm`"
    :height="`${layout.h}mm`"
    :viewBox="`0 0 ${layout.w} ${layout.h}`"
    role="img"
    :aria-label="`Nodelappu: ${name}, ${nodeId}, ${SITE}/n/${code}`"
  >
    <rect width="100%" height="100%" fill="#fff" />
    <g :transform="`translate(${layout.pad} ${layout.pad}) scale(${layout.qrSide / qr.size})`">
      <path :d="qrPath" fill="#000" shape-rendering="crispEdges" />
    </g>
    <text
      v-for="(line, i) in layout.lines"
      :key="i"
      :x="layout.textX"
      :y="line.y"
      :font-size="line.size"
      :font-weight="line.weight ?? 400"
      :font-family="line.family ?? FONT"
      :letter-spacing="line.spacing ? line.size * line.spacing : undefined"
      fill="#000"
    >
      {{ line.text }}
    </text>
  </svg>
</template>
