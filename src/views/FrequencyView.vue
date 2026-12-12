<script setup lang="ts">
import { ref } from 'vue'
import SitePageHeader from '@/components/SitePageHeader.vue'
import SitePageFooter from '@/components/SitePageFooter.vue'

type Band = {
  id: string
  name: string
  center: number
  width: number
  color: string
  enabled: boolean
  group?: 'meshtastic' | 'meshcore' | 'lorawan' | 'other' | 'custom'
}
type FrequencySlot = { index: number; center: number; width: number }
const presetDetails: Record<string, { sf: number; cr: string }> = {
  'short-turbo': { sf: 7, cr: '4/5' },
  'short-fast': { sf: 7, cr: '4/5' },
  'short-slow': { sf: 8, cr: '4/5' },
  'medium-turbo': { sf: 9, cr: '4/5' },
  'medium-fast': { sf: 9, cr: '4/5' },
  'medium-slow': { sf: 10, cr: '4/5' },
  'long-turbo': { sf: 11, cr: '4/8' },
  longfast: { sf: 11, cr: '4/5' },
  'long-moderate': { sf: 11, cr: '4/8' },
  efl: { sf: 8, cr: '4/8' },
  'lite-fast': { sf: 9, cr: '4/5' },
  'lite-slow': { sf: 10, cr: '4/5' },
  'narrow-fast': { sf: 7, cr: '4/6' },
  narrow: { sf: 8, cr: '4/6' },
  'tiny-fast': { sf: 7, cr: '4/5' },
  'tiny-slow': { sf: 8, cr: '4/6' },
  'eu-uk-narrow': { sf: 8, cr: '4/8' },
  'eu-uk-deprecated': { sf: 11, cr: '4/5' },
}
const bandNotes: Record<string, string> = {
  repeat: 'Special client-repeat frequency · not a preset',
  'eu-uk-deprecated': 'Deprecated preset',
}
const start = 869.25,
  end = 869.8
const chartScroll = ref<HTMLElement | null>(null)
const cursorLine = ref<HTMLElement | null>(null)
const cursorReadout = ref<HTMLElement | null>(null)
let dragStartX = 0
let dragStartScroll = 0
let isDragging = false
const center = ref(869.525),
  bandwidth = ref(250)
const bands = ref<Band[]>([
  {
    id: 'rx2',
    name: 'LoRaWAN EU868 RX2',
    center: 869.525,
    width: 125,
    color: 'gold',
    enabled: true,
    group: 'lorawan',
  },
  {
    id: 'short-turbo',
    name: 'Short Range / Turbo',
    center: 869.525,
    width: 500,
    color: 'blue',
    enabled: true,
  },
  {
    id: 'short-fast',
    name: 'Short Range / Fast',
    center: 869.525,
    width: 250,
    color: 'blue',
    enabled: true,
  },
  {
    id: 'short-slow',
    name: 'Short Range / Slow',
    center: 869.525,
    width: 250,
    color: 'blue',
    enabled: true,
  },
  {
    id: 'medium-turbo',
    name: 'Medium Range / Turbo',
    center: 869.525,
    width: 500,
    color: 'teal',
    enabled: true,
  },
  {
    id: 'medium-fast',
    name: 'Medium Range / Fast',
    center: 869.525,
    width: 250,
    color: 'teal',
    enabled: true,
  },
  {
    id: 'medium-slow',
    name: 'Medium Range / Slow',
    center: 869.525,
    width: 250,
    color: 'teal',
    enabled: true,
  },
  {
    id: 'long-turbo',
    name: 'Long Range / Turbo',
    center: 869.525,
    width: 500,
    color: 'lime',
    enabled: true,
  },
  {
    id: 'longfast',
    name: 'Long Range / Fast (LongFast)',
    center: 869.525,
    width: 250,
    color: 'blue',
    enabled: true,
  },
  {
    id: 'long-moderate',
    name: 'Long Range / Moderate',
    center: 869.525,
    width: 125,
    color: 'lime',
    enabled: true,
  },
  { id: 'efl', name: 'EdgeFastLow', center: 869.43125, width: 62.5, color: 'teal', enabled: true },
  {
    id: 'lite-fast',
    name: 'Lite / Fast',
    center: 869.525,
    width: 125,
    color: 'purple',
    enabled: true,
  },
  {
    id: 'lite-slow',
    name: 'Lite / Slow',
    center: 869.525,
    width: 125,
    color: 'purple',
    enabled: true,
  },
  {
    id: 'narrow-fast',
    name: 'Narrow / Fast',
    center: 869.525,
    width: 62.5,
    color: 'lime',
    enabled: true,
  },
  {
    id: 'narrow',
    name: 'Narrow / Slow (NarrowSlow)',
    center: 869.525,
    width: 62.5,
    color: 'lime',
    enabled: true,
  },
  {
    id: 'tiny-fast',
    name: 'Tiny / Fast',
    center: 869.525,
    width: 15.6,
    color: 'orange',
    enabled: true,
  },
  {
    id: 'tiny-slow',
    name: 'Tiny / Slow',
    center: 869.525,
    width: 15.6,
    color: 'orange',
    enabled: true,
  },
  { id: 'aidon', name: 'Aidon', center: 869.525, width: 25, color: 'purple', enabled: true },
  {
    id: 'repeat',
    name: 'Client Repeat (special mode)',
    center: 869.495,
    width: 62.5,
    color: 'orange',
    enabled: true,
  },
  {
    id: 'eu-uk-narrow',
    name: 'EU/UK Narrow',
    center: 869.618,
    width: 62.5,
    color: 'violet',
    enabled: true,
    group: 'meshcore',
  },
  {
    id: 'eu-uk-deprecated',
    name: 'EU/UK (Deprecated)',
    center: 869.525,
    width: 250,
    color: 'orange',
    enabled: true,
    group: 'meshcore',
  },
])
for (const band of bands.value) {
  if (!band.group)
    band.group =
      band.id === 'repeat' || band.id === 'eu-uk-narrow' || band.id === 'eu-uk-deprecated'
        ? 'meshcore'
        : band.id === 'rx2'
          ? 'lorawan'
          : band.id === 'aidon'
            ? 'other'
            : 'meshtastic'
}
const groups = [
  { id: 'meshtastic', label: 'Meshtastic', open: true },
  { id: 'meshcore', label: 'MeshCore', open: false },
  { id: 'lorawan', label: 'LoRaWAN', open: false },
  { id: 'other', label: 'Muut vertailualueet', open: false },
] as const
const x = (freq: number) => `${((freq - start) / (end - start)) * 100}%`
const barWidth = (c: number, bw: number) =>
  `${((Math.min(end, c + bw / 2000) - Math.max(start, c - bw / 2000)) / (end - start)) * 100}%`
const left = (c: number, bw: number) => x(Math.max(start, c - bw / 2000))
const right = (c: number, bw: number) => x(Math.min(end, c + bw / 2000))
function frequencySlots(band: Band): FrequencySlot[] {
  if (band.group !== 'meshtastic') return []
  const regionWidth = 250
  const count = Math.max(1, Math.round(regionWidth / band.width))
  return Array.from({ length: count }, (_, index) => ({
    index: index + 1,
    center: 869.4 + band.width / 2000 + (index * band.width) / 1000,
    width: band.width,
  }))
}
const ticks = [869.25, 869.35, 869.45, 869.55, 869.65, 869.75, 869.8]
const fmt = (n: number) => n.toFixed(5).replace('.', ',')
function beginPan(event: PointerEvent) {
  if (event.button !== 0 || !chartScroll.value) return
  const plotTrack = chartScroll.value.querySelector<HTMLElement>('.track')
  if (!plotTrack) return
  const plotBounds = plotTrack.getBoundingClientRect()
  if (event.clientX < plotBounds.left || event.clientX > plotBounds.right) return
  isDragging = true
  dragStartX = event.clientX
  dragStartScroll = chartScroll.value.scrollLeft
  chartScroll.value.setPointerCapture(event.pointerId)
}
function pan(event: PointerEvent) {
  if (isDragging && chartScroll.value)
    chartScroll.value.scrollLeft = dragStartScroll - (event.clientX - dragStartX)
  const chart = chartScroll.value?.querySelector<HTMLElement>('.chart')
  if (!chart) return
  const track = chart.querySelector<HTMLElement>('.track')
  if (!track) return
  const trackRect = track.getBoundingClientRect()
  const relativeX = (event.clientX - trackRect.left) / trackRect.width
  if (relativeX < 0 || relativeX > 1) {
    clearCursor()
    return
  }
  if (cursorLine.value) {
    cursorLine.value.style.display = 'block'
    cursorLine.value.style.left = `${trackRect.left - chart.getBoundingClientRect().left + relativeX * trackRect.width}px`
  }
  if (cursorReadout.value)
    cursorReadout.value.textContent = `Osoitin: ${fmt(start + relativeX * (end - start))} MHz · `
}
function endPan() {
  isDragging = false
}
function clearCursor() {
  if (isDragging) return
  if (cursorLine.value) cursorLine.value.style.display = 'none'
  if (cursorReadout.value) cursorReadout.value.textContent = ''
}
function addBand() {
  bands.value.push({
    id: `band-${Date.now()}`,
    name: 'Oma alue',
    center: center.value,
    width: bandwidth.value,
    color: 'custom',
    enabled: true,
    group: 'custom',
  })
}
function removeBand(id: string) {
  bands.value = bands.value.filter((band) => band.id !== id)
}
</script>

<template>
  <div class="content-page frequency-page">
    <SitePageHeader
      ><RouterLink class="content-link" to="/live">Verkko livenä</RouterLink></SitePageHeader
    >
    <main class="content-page__main">
      <p class="eyebrow">RADIOVERKOT · 869 MHZ</p>
      <h1>Taajuusalueiden vertailu</h1>
      <p class="intro">
        Säädä Meshtasticin kanavan keskitaajuutta ja kaistanleveyttä. Kaavio näyttää, miten valittu
        alue asettuu muiden yleisten radioasetusten rinnalle.
      </p>
      <section class="controls" aria-label="Oman vertailualueen asetukset">
        <label
          >Oman alueen keskitaajuus (MHz)<input
            v-model.number="center"
            type="number"
            min="869.39"
            max="869.66"
            step="0.001"
        /></label>
        <label
          >Kaistanleveys (kHz)<select v-model.number="bandwidth">
            <option :value="15.6">15,6</option>
            <option :value="31.25">31,25</option>
            <option :value="62.5">62,5</option>
            <option :value="125">125</option>
            <option :value="250">250</option>
          </select></label
        >
        <button type="button" @click="addBand">+ Lisää oma alue · {{ bandwidth }} kHz</button>
      </section>
      <section class="chart-card" aria-label="Taajuuskaavio">
        <div class="chart-head">
          <strong>869,250–869,800 MHz</strong
          ><span><span ref="cursorReadout"></span>EU_868-alue 869,400–869,650 MHz</span>
        </div>
        <div
          ref="chartScroll"
          class="chart-scroll"
          @pointerdown="beginPan"
          @pointermove="pan"
          @pointerup="endPan"
          @pointercancel="endPan"
          @lostpointercapture="endPan"
          @pointerleave="clearCursor"
        >
          <div class="chart">
            <div ref="cursorLine" class="frequency-cursor" aria-hidden="true"></div>
            <div
              v-for="band in bands.filter((b) => b.enabled && b.group === 'custom')"
              :key="band.id"
              class="row custom-row"
            >
              <div class="label">
                <button
                  v-if="band.id.startsWith('band-')"
                  class="toggle"
                  :aria-label="'Poista ' + band.name"
                  @click="removeBand(band.id)"
                >
                  ×</button
                ><span class="label-text"><span>{{ band.name }}</span><small>Oma vertailualue</small></span>
              </div>
              <div class="track">
                <div
                  class="range own"
                  :style="{ left: left(band.center, band.width), width: barWidth(band.center, band.width) }"
                >
                  <b>{{ fmt(band.center) }} MHz · {{ band.width }} kHz</b><i></i>
                </div>
                <span class="edge" :style="{ left: left(band.center, band.width) }">{{ fmt(band.center - band.width / 2000) }}</span>
                <span class="edge" :style="{ left: right(band.center, band.width) }">{{ fmt(band.center + band.width / 2000) }}</span>
              </div>
            </div>
            <div v-for="group in groups" :key="group.id" class="band-group">
              <details :open="group.open">
                <summary>
                  {{ group.label }}
                  <span>{{ bands.filter((b) => b.group === group.id).length }} aluetta</span>
                </summary>
                <div
                  v-for="band in bands.filter((b) => b.enabled && b.group === group.id)"
                  :key="band.id"
                  class="row"
                >
                  <div class="label">
                    <button
                      v-if="band.id.startsWith('band-')"
                      class="toggle"
                      :aria-label="`Poista ${band.name}`"
                      @click="removeBand(band.id)"
                    >
                      ×</button
                    ><span class="label-text"
                      ><span
                        ><template v-if="band.id === 'efl'">EU_868 <u>EdgeFastLow</u></template
                        ><template v-else-if="band.id === 'longfast'"
                          >Long Range / Fast (<u>LongFast</u>)</template
                        ><template v-else>{{ band.name }}</template></span
                      ><small v-if="presetDetails[band.id]"
                        >BW {{ band.width }} kHz · SF {{ presetDetails[band.id]?.sf }} · CR
                        {{ presetDetails[band.id]?.cr
                        }}<template v-if="band.id === 'efl'"> · slot 1</template><template v-if="band.id === 'eu-uk-deprecated'"> · not recommended</template></small
                      ><small v-else-if="bandNotes[band.id]">{{ bandNotes[band.id] }}</small
                      ></span
                    >
                  </div>
                  <div class="track" :class="{ 'track--region': band.group === 'meshtastic' }">
                    <template v-if="band.group === 'meshtastic'">
                      <div
                        v-for="slot in frequencySlots(band)"
                        :key="slot.index"
                        class="range slot-range"
                        :class="band.color"
                        :title="`${band.name} · Slot ${slot.index}: ${fmt(slot.center)} MHz · ${slot.width} kHz`"
                        :style="{
                          left: left(slot.center, slot.width),
                          width: barWidth(slot.center, slot.width),
                        }"
                      >
                        <b>{{ slot.index }}</b>
                      </div>
                    </template>
                    <template v-else
                      ><div
                        class="range"
                        :class="band.color"
                        :style="{
                          left: left(band.center, band.width),
                          width: barWidth(band.center, band.width),
                        }"
                      >
                        <b>{{ fmt(band.center) }} MHz · {{ band.width }} kHz</b>
                      </div>
                      <span class="edge" :style="{ left: left(band.center, band.width) }">{{
                        fmt(band.center - band.width / 2000)
                      }}</span
                      ><span class="edge" :style="{ left: right(band.center, band.width) }">{{
                        fmt(band.center + band.width / 2000)
                      }}</span></template
                    >
                  </div>
                </div>
              </details>
            </div>
            <div class="axis">
              <span v-for="tick in ticks" :key="tick" :style="{ left: x(tick) }">{{
                tick.toFixed(3).replace('.', ',')
              }}</span>
            </div>
          </div>
        </div>
        <div class="legend">
          <span><i class="swatch"></i>Oma alue</span><span>Omat vertailualueet voi poistaa ×-painikkeella</span>
        </div>
      </section>
      <p class="note">
        Meshtastic-rivit on jaettu EU_868-taajuusalueen 869,400–869,650 MHz esimerkkipaikkoihin.
        Valitse alue ja preset laitteellasi: Narrow-, Tiny- ja Lite-presetit kuuluvat eri
        alueasetuksiin, ja 500 kHz Turbo -presetit eivät ole käytettävissä EU_868-alueella. Näytä
        taajuus viemällä osoitin paikan päälle. Tarkista paikalliset määräykset ja laitteesi
        asetukset ennen lähetystä.
        <a
          href="https://meshtastic.org/docs/overview/radio-settings/"
          target="_blank"
          rel="noopener"
          >Meshtasticin radioasetusten dokumentaatio</a
        >.
      </p>
      <p class="note">
        Suomen MeshCore-yhteisö käyttää EU/UK Narrow -asetusta: 869,618 MHz, BW 62,5 kHz, SF8,
        CR8. Client Repeat on erillinen erikoistila eikä preset. Vanha 250 kHz EU/UK -preset on
        merkitty vanhentuneeksi. MeshCore-sovelluksen presetit ovat yhteisön ehdottamia ja voivat
        vaihdella alueittain; tarkista oman alueesi verkon asetukset.
        <a href="https://meshcore.fi/en/users/settings/" target="_blank" rel="noopener">MeshCore Finlandin asetukset</a>
        · <a href="https://docs.meshcore.io/radio_presets/" target="_blank" rel="noopener">MeshCore-radioasetusdokumentaatio</a>.
      </p>
    </main>
    <SitePageFooter />
  </div>
</template>

<style scoped>
.frequency-page {
  background:
    radial-gradient(ellipse at 70% 30%, rgba(12, 72, 55, 0.2), transparent 50%),
    linear-gradient(135deg, #071714, #091d19 53%, #071512);
}
.frequency-page > .content-page__main {
  width: min(100%, 1380px);
}
.eyebrow {
  color: #a0dfad;
  font-size: 0.72rem;
  letter-spacing: 0.14em;
}
.frequency-page h1 {
  font-size: clamp(2rem, 5vw, 3.3rem);
}
.intro {
  max-width: 900px;
  color: #a9bdb3;
  line-height: 1.7;
  margin: 0 0 28px;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 14px;
  padding: 18px;
  border: 1px solid rgba(153, 223, 175, 0.16);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.025);
}
.controls label {
  display: grid;
  gap: 7px;
  color: #a9bdb3;
  font-size: 0.78rem;
}
.controls input:not([type='checkbox']),
.controls select {
  min-width: 150px;
  padding: 10px 12px;
  border: 1px solid #34564a;
  border-radius: 8px;
  background: #0b211b;
  color: #f0f7f3;
  font: inherit;
}
.controls .check {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: 40px;
}
.controls button {
  min-height: 40px;
  border: 1px solid rgba(160, 223, 173, 0.35);
  border-radius: 8px;
  padding: 0 14px;
  background: rgba(160, 223, 173, 0.08);
  color: #c3e8cc;
  cursor: pointer;
}
.chart-card {
  margin-top: 20px;
  overflow: hidden;
  border: 1px solid rgba(153, 223, 175, 0.16);
  border-radius: 14px;
  background: #0a1a16;
}
.chart-head,
.legend {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 20px;
  color: #a9bdb3;
  font-size: 0.8rem;
}
.chart-head strong {
  color: #e4efe8;
}
.chart-scroll {
  overflow-x: auto;
  user-select: none;
  touch-action: pan-y;
}
.track {
  cursor: grab;
}
.track:active {
  cursor: grabbing;
}
.chart {
  position: relative;
  isolation: isolate;
  min-width: 1500px;
  padding: 8px 18px 34px;
}
.chart::before {
  position: absolute;
  z-index: 0;
  top: 8px;
  bottom: 34px;
  left: calc(27.2727% + 191.4px);
  width: calc(45.4546% - 130.91px);
  background: rgba(132, 195, 151, 0.055);
  content: '';
  pointer-events: none;
}
.frequency-cursor {
  position: absolute;
  z-index: 2;
  display: none;
  top: 8px;
  bottom: 34px;
  width: 2px;
  background: #ff3545;
  box-shadow: 0 0 7px rgba(255, 53, 69, 0.7);
  pointer-events: none;
}
.band-group,
.axis {
  position: relative;
  z-index: 1;
}
.row {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  align-items: center;
  min-height: 62px;
  gap: 12px;
}
.label {
  position: sticky;
  left: 18px;
  z-index: 3;
  margin-left: 0;
  width: 240px;
  background: #0a1a16;
  color: #d5e5db;
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.25;
  text-align: right;
  overflow-wrap: anywhere;
}
.label-text {
  display: inline-flex;
  flex-direction: column;
  gap: 3px;
  vertical-align: middle;
}
.label-text small {
  color: #8ca398;
  font-size: 0.67rem;
  font-weight: 400;
}
.toggle {
  border: 0;
  background: none;
  color: #769486;
  cursor: pointer;
  font-size: 1.1rem;
  margin-right: 5px;
}
.track {
  position: relative;
  height: 40px;
  overflow: hidden;
  background: repeating-linear-gradient(
    90deg,
    transparent 0 calc(18.1818% - 1px),
    rgba(163, 201, 178, 0.11) calc(18.1818% - 1px) 18.1818%
  );
}
.range {
  position: absolute;
  z-index: 1;
  top: 4px;
  height: 32px;
  min-width: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid;
  border-radius: 4px;
  white-space: nowrap;
  color: #10221b;
  font-size: clamp(9px, 0.85vw, 12px);
}
.slot-range {
  border-radius: 2px;
}
.slot-range b {
  font-size: 10px;
}
.range i {
  position: absolute;
  height: 100%;
  left: 50%;
  border-left: 2px dashed rgba(18, 34, 27, 0.8);
}
.gold {
  background: #edd787;
  border-color: #a88b31;
}
.blue {
  background: #8fc0ee;
  border-color: #4388c1;
}
.teal {
  background: #7bd2bd;
  border-color: #398f7b;
}
.lime {
  background: #c9dc7b;
  border-color: #829638;
}
.purple {
  background: #d59be3;
  border-color: #9853a9;
}
.orange {
  background: #efa284;
  border-color: #bd674b;
}
.violet {
  background: #ad9ae4;
  border-color: #7861b5;
}
.custom,
.own {
  background: #a0dfad;
  border-color: #6dbb7e;
}
.own {
  box-shadow:
    0 0 0 2px #071714,
    0 0 0 4px #a0dfad;
}
.edge {
  position: absolute;
  top: 37px;
  color: #8ca398;
  font-size: 9px;
  transform: translateX(-50%);
  white-space: nowrap;
}
.axis {
  position: relative;
  margin-left: 252px;
  height: 22px;
  margin-top: 4px;
  border-top: 1px solid rgba(163, 201, 178, 0.2);
}
.axis span {
  position: absolute;
  top: 7px;
  transform: translateX(-50%);
  color: #a8bcb2;
  font-size: 10px;
  white-space: nowrap;
}
.axis span:first-child {
  transform: none;
}
.axis span:last-child {
  transform: translateX(-100%);
}
.legend span {
  display: flex;
  align-items: center;
  gap: 8px;
}
.swatch {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: #a0dfad;
}
.note {
  color: #789187;
  font-size: 0.78rem;
  line-height: 1.6;
  margin-top: 14px;
}
.band-group + .band-group {
  border-top: 1px solid rgba(153, 223, 175, 0.12);
}
.band-group summary {
  position: sticky;
  left: 18px;
  z-index: 3;
  display: flex;
  align-items: center;
  width: 240px;
  min-height: 56px;
  margin-left: 0;
  background: #0a1a16;
  padding: 9px 0;
  color: #d5e5db;
  font-size: 0.85rem;
  font-weight: 650;
  cursor: pointer;
  list-style: none;
}
.band-group summary::-webkit-details-marker {
  display: none;
}
.band-group summary::before {
  content: '＋';
  color: #a0dfad;
  margin-right: 9px;
}
.band-group details[open] > summary::before {
  content: '−';
}
.band-group summary span {
  display: none;
}
@media (max-width: 600px) {
  .controls {
    align-items: stretch;
  }
  .controls label {
    flex: 1;
  }
  .controls input:not([type='checkbox']),
  .controls select {
    min-width: 0;
    width: 100%;
  }
  .chart-head {
    flex-direction: column;
  }
  .chart {
    min-width: 1500px;
  }
}
</style>
