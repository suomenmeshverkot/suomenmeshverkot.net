<script setup lang="ts">
// Printable node label: QR code to the node page plus the same URL in plain text, the node name
// and id, and a note that the device is harmless (nodes on roofs and trees get reported or removed).
// Without `code` the label is standalone (not tied to this site): the owner's email is printed in
// plain text and the QR opens the general "what is this device" page instead of a node page.
// Drawn as SVG in millimetres so it prints at exact size and downloads as a vector file.
import { computed, useTemplateRef } from 'vue'
import { encode } from 'uqr'
import type { Network } from '../../shared/mesh.ts'
import type { LabelDrawing } from '@/labelPdf'

const props = defineProps<{
  /** Registry code. Omit for a standalone label. */
  code?: string
  /** Standalone label: owner's public contact email. */
  email?: string
  /** Standalone label: optional free-text line, e.g. "Älä siirrä / Please don't move". */
  note?: string
  name: string
  nodeId: string
  network: Network
  widthMm: number
  heightMm: number
}>()

const svg = useTemplateRef<SVGSVGElement>('svg')

const SITE = window.location.host
const NETWORK_LABEL: Record<Network, string> = { meshtastic: 'Meshtastic', meshcore: 'MeshCore' }
const FONT = 'Helvetica, Arial, sans-serif'
const MONO = 'Menlo, Consolas, monospace'

// Uppercase keeps the URL inside the QR alphanumeric mode: one QR version smaller, so bigger
// modules on a small label. Hostnames are case-insensitive and the router ignores path case.
const qr = computed(() =>
  props.code
    ? encode(`${window.location.protocol}//${SITE}/N/${props.code}`.toUpperCase(), {
        ecc: 'Q',
        border: 0,
      })
    : encode(`${window.location.protocol}//${SITE}/MIKA-TAMA-ON/${props.network}`.toUpperCase(), {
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

  const clip = (text: string, max: number) =>
    text.length > max ? `${text.slice(0, max - 1)}…` : text
  const name = clip(props.name, 32)
  const id = clip(props.nodeId, 18)
  const network = NETWORK_LABEL[props.network].toUpperCase()
  const NOTE_FI = 'Harmiton radiolaite – yhteisön mesh-verkko'
  const NOTE_EN = 'Harmless community radio node'

  let lines: Line[]
  if (props.code) {
    const header = `SUOMEN MESHVERKOT · ${network}`
    const url = `/n/${props.code}`
    lines = [
      { text: header, size: fit(header, h * 0.07, 0.68), weight: 700, spacing: 0.06 },
      { text: name, size: fit(name, h * 0.15, 0.6), weight: 700, gapBefore: 0.35 },
      { text: id, size: fit(id, h * 0.085, 0.62), family: MONO },
      { text: SITE, size: fit(SITE, h * 0.085, 0.56), gapBefore: 0.45 },
      { text: url, size: fit(url, h * 0.11, 0.62), weight: 700, family: MONO },
    ]
  } else {
    const header = `${network} · MESH-RADIONODE`
    const contact = 'Omistaja / Owner:'
    const email = clip(props.email ?? '', 40)
    const note = clip(props.note?.trim() ?? '', 48)
    lines = [
      { text: header, size: fit(header, h * 0.07, 0.68), weight: 700, spacing: 0.06 },
      { text: name, size: fit(name, h * 0.15, 0.6), weight: 700, gapBefore: 0.35 },
    ]
    if (id) lines.push({ text: id, size: fit(id, h * 0.085, 0.62), family: MONO })
    lines.push(
      { text: contact, size: fit(contact, h * 0.065, 0.55), gapBefore: 0.45 },
      { text: email, size: fit(email, h * 0.1, 0.6), weight: 700 },
    )
    if (note) lines.push({ text: note, size: fit(note, h * 0.07, 0.53), gapBefore: 0.3 })
  }

  // Shared "this is harmless" note, both languages at the same size.
  const noteSize = Math.min(fit(NOTE_FI, h * 0.06, 0.53), fit(NOTE_EN, h * 0.06, 0.53))
  lines.push({ text: NOTE_FI, size: noteSize, gapBefore: 0.5 }, { text: NOTE_EN, size: noteSize })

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

/** The same label as plain geometry, for the PDF export. */
const drawing = computed<LabelDrawing>(() => {
  const l = layout.value
  return {
    widthMm: l.w,
    heightMm: l.h,
    qr: { x: l.pad, y: l.pad, moduleMm: l.qrSide / qr.value.size, modules: qr.value.data },
    texts: l.lines.map((line) => ({
      text: line.text,
      x: l.textX,
      y: line.y,
      size: line.size,
      bold: (line.weight ?? 400) >= 600,
      mono: line.family === MONO,
      spacing: line.spacing ? line.size * line.spacing : 0,
    })),
  }
})

defineExpose({ svg, drawing })
</script>

<template>
  <svg
    ref="svg"
    xmlns="http://www.w3.org/2000/svg"
    :width="`${layout.w}mm`"
    :height="`${layout.h}mm`"
    :viewBox="`0 0 ${layout.w} ${layout.h}`"
    role="img"
    :aria-label="
      code ? `Nodelappu: ${name}, ${nodeId}, ${SITE}/n/${code}` : `Nodelappu: ${name}, ${email}`
    "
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
