<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import type { Network } from '../../shared/mesh.ts'
import NodeLabel from './NodeLabel.vue'
import { labelPdf } from '@/labelPdf'

const props = defineProps<{
  /** Registry code. Omit for a standalone label (see NodeLabel). */
  code?: string
  email?: string
  note?: string
  name: string
  nodeId: string
  network: Network
  /** Disable printing, e.g. while a standalone form is incomplete. */
  disabled?: boolean
}>()

/** Filename/title part: the registry code, or a slug of the node name. */
const fileTag = computed(
  () =>
    props.code ??
    (props.name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') ||
      'node'),
)

interface Preset {
  id: string
  label: string
  w: number
  h: number
}
const PRESETS: Preset[] = [
  { id: '62x29', label: '62 × 29 mm (Brother DK-11209)', w: 62, h: 29 },
  { id: '89x36', label: '89 × 36 mm (Dymo 99012)', w: 89, h: 36 },
  { id: '50x25', label: '50 × 25 mm (pieni)', w: 50, h: 25 },
  { id: '100x50', label: '100 × 50 mm (iso, ulkotarra)', w: 100, h: 50 },
]
const presetId = ref('62x29')
const preset = computed(() => PRESETS.find((p) => p.id === presetId.value) ?? PRESETS[0]!)

const label = useTemplateRef<InstanceType<typeof NodeLabel>>('label')

function svgMarkup(): string {
  const el = label.value?.svg
  if (!el) throw new Error('label not rendered')
  return new XMLSerializer().serializeToString(el)
}

/** Print through a throwaway iframe so the page's own styles and layout don't interfere. */
function printDocument(body: string, page: string): void {
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0'
  document.body.append(frame)
  const doc = frame.contentDocument!
  doc.open()
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Nodelappu ${fileTag.value}</title>
<style>@page{${page}}html,body{margin:0;padding:0}svg{display:block}
.sheet{display:flex;flex-wrap:wrap;gap:4mm;padding:0}
.sheet svg{outline:0.2mm dashed #999}</style></head><body>${body}</body></html>`)
  doc.close()
  const win = frame.contentWindow!
  win.addEventListener('afterprint', () => frame.remove())
  // Give the browser a frame to lay out before opening the dialog.
  setTimeout(() => {
    win.focus()
    win.print()
    setTimeout(() => frame.remove(), 60_000)
  }, 100)
}

function printLabel(): void {
  if (props.disabled) return
  const { w, h } = preset.value
  printDocument(svgMarkup(), `size:${w}mm ${h}mm;margin:0`)
}

/** A4 sheet filled with copies and dashed cut lines, for sticker paper in a normal printer. */
function printSheet(): void {
  const { w, h } = preset.value
  const MARGIN = 10
  const GAP = 4
  const cols = Math.max(1, Math.floor((210 - 2 * MARGIN + GAP) / (w + GAP)))
  const rows = Math.max(1, Math.floor((297 - 2 * MARGIN + GAP) / (h + GAP)))
  const one = svgMarkup()
  const sheetWidth = cols * w + (cols - 1) * GAP
  printDocument(
    `<div class="sheet" style="width:${sheetWidth}mm">${one.repeat(cols * rows)}</div>`,
    `size:A4;margin:${MARGIN}mm`,
  )
}

function downloadPdf(): void {
  if (props.disabled) return
  const drawing = label.value?.drawing
  if (!drawing) throw new Error('label not rendered')
  const blob = new Blob([labelPdf(drawing, `Nodelappu ${fileTag.value}`)], {
    type: 'application/pdf',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `nodelappu-${fileTag.value}-${preset.value.id}.pdf`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<template>
  <div class="printer">
    <div class="preview" :style="{ '--w': preset.w }">
      <NodeLabel
        ref="label"
        :code="code"
        :email="email"
        :note="note"
        :name="name"
        :node-id="nodeId"
        :network="network"
        :width-mm="preset.w"
        :height-mm="preset.h"
      />
    </div>
    <form class="sub-form" @submit.prevent="printLabel">
      <label class="sub-field">
        <span>Koko</span>
        <select v-model="presetId">
          <option v-for="p in PRESETS" :key="p.id" :value="p.id">{{ p.label }}</option>
        </select>
      </label>
      <div class="sub-actions">
        <button class="sub-btn" type="submit" :disabled="disabled">Tulosta tarra</button>
        <button class="sub-btn secondary" type="button" :disabled="disabled" @click="printSheet">
          Tulosta A4-arkki
        </button>
        <button class="sub-btn secondary" type="button" :disabled="disabled" @click="downloadPdf">
          Lataa PDF
        </button>
      </div>
      <p class="sub-hint">
        Tarratulostimessa valitse tulostusasetuksista oikea tarrakoko ja 100 % skaalaus. Ulos
        tulevaan laitteeseen kannattaa käyttää säänkestävää vinyylitarraa tai laminoida lappu.
        Testaa QR-koodi puhelimella ennen kiinnitystä.
      </p>
    </form>
  </div>
</template>

<style scoped>
.printer {
  display: grid;
  gap: 18px;
}
.preview {
  display: flex;
  justify-content: center;
  padding: 24px 12px;
  border-radius: 10px;
  background: repeating-conic-gradient(rgba(255, 255, 255, 0.03) 0 25%, transparent 0 50%) 0 0 /
    16px 16px;
}
/* Preview at roughly 2.5x physical size, capped to the container. */
.preview :deep(svg) {
  width: min(100%, calc(var(--w, 62) * 4px));
  height: auto;
  max-width: 100%;
  border-radius: 3px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
}
</style>
