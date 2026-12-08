<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { MeshNode } from '../../shared/mesh.ts'
import { useMeshLive, type StreamStatus } from '@/composables/useMeshLive'
import SitePageHeader from '@/components/SitePageHeader.vue'
import SitePageFooter from '@/components/SitePageFooter.vue'
import { MESH_FINLAND_DISCORD } from '@/links'

const { nodes, nodeByKey, packets, stats, status } = useMeshLive(80)

const now = ref(Date.now())
const clock = setInterval(() => (now.value = Date.now()), 5000)
onBeforeUnmount(() => clearInterval(clock))

const search = ref('')
const NODE_ROWS = 150
const filteredNodes = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = q
    ? nodes.value.filter((n) =>
        [n.id, n.longName, n.shortName, n.hwModel].some((v) => v?.toLowerCase().includes(q)),
      )
    : nodes.value
  return list.slice(0, NODE_ROWS)
})

const statusLabel: Record<StreamStatus, string> = {
  connecting: 'Yhdistetään…',
  live: 'Live',
  reconnecting: 'Yhdistetään uudelleen…',
  offline: 'Ei yhteyttä',
}

const typeLabel: Record<string, string> = {
  TEXT_MESSAGE_APP: 'Viesti',
  POSITION_APP: 'Sijainti',
  NODEINFO_APP: 'Nodetiedot',
  TELEMETRY_APP: 'Telemetria',
  NEIGHBORINFO_APP: 'Naapurit',
  MAP_REPORT_APP: 'Karttaraportti',
  TRACEROUTE_APP: 'Reitinjäljitys',
  ROUTING_APP: 'Reititys',
  STORE_FORWARD_APP: 'Store & Forward',
  RANGE_TEST_APP: 'Kantamatesti',
  WAYPOINT_APP: 'Reittipiste',
  ENCRYPTED: 'Salattu',
}

function nodeName(id: string): string {
  if (id === '^all') return 'Kaikki'
  const node = nodeByKey(`meshtastic:${id}`)
  return node?.longName || node?.shortName || id
}

function displayName(node: MeshNode): string {
  return node.longName || node.shortName || node.id
}

function ago(ms: number): string {
  const s = Math.max(0, Math.round((now.value - ms) / 1000))
  if (s < 60) return `${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h`
  return `${Math.round(h / 24)} pv`
}

function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString('fi-FI', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
</script>

<template>
  <main class="live-page">
    <header class="live-top">
      <RouterLink class="back" to="/">← suomenmeshverkot</RouterLink>
      <div class="top-right">
        <a class="back" :href="MESH_FINLAND_DISCORD" target="_blank" rel="noopener">Discord</a>
        <span class="pill" :class="status"><span class="dot"></span>{{ statusLabel[status] }}</span>
      </div>
    </header>

    <h1>Verkko nyt</h1>
    <p class="lede">
      Meshtastic-verkon liikenne internetiin yhdistettyjen MQTT-nodejen kautta, reaaliajassa.
      Toistaiseksi mukana vain Meshtastic, MeshCore tulossa myöhemmin.
    </p>

    <section class="stats" aria-label="Tilastot">
      <div class="stat">
        <span class="value">{{ stats?.activeNodes ?? '–' }}</span>
        <span class="label">Aktiivista nodea (1 h)</span>
      </div>
      <div class="stat">
        <span class="value">{{ stats?.nodes ?? '–' }}</span>
        <span class="label">Nodea yhteensä</span>
      </div>
      <div class="stat">
        <span class="value">{{ stats?.activeGateways ?? '–' }}</span>
        <span
          class="label"
          title="Internetiin yhdistetty node, joka välittää verkon liikenteen MQTT:hen"
          >MQTT-nodea (1 h)</span
        >
      </div>
      <div class="stat">
        <span class="value">{{ stats?.packetsPerMinute ?? '–' }}</span>
        <span class="label">Pakettia / min</span>
      </div>
    </section>

    <div class="columns">
      <section class="panel" aria-labelledby="nodes-title">
        <div class="panel-head">
          <h2 id="nodes-title">Nodet</h2>
          <input v-model="search" type="search" placeholder="Hae nimellä, ID:llä tai laitteella" />
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nimi</th>
                <th>Laite</th>
                <th>Akku</th>
                <th>Kuultu</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="node in filteredNodes" :key="node.key">
                <td>
                  <span class="name">{{ displayName(node) }}</span>
                  <span class="sub">
                    {{ node.id
                    }}<span
                      v-if="node.isGateway"
                      class="tag"
                      title="Internetiin yhdistetty node, joka välittää verkon liikenteen MQTT:hen"
                      >MQTT</span
                    >
                  </span>
                </td>
                <td class="muted">{{ node.hwModel ?? '–' }}</td>
                <td class="muted">
                  {{
                    node.device?.batteryLevel != null
                      ? `${Math.min(node.device.batteryLevel, 100)} %`
                      : '–'
                  }}
                </td>
                <td class="muted nowrap">{{ ago(node.lastSeen) }}</td>
              </tr>
              <tr v-if="filteredNodes.length === 0">
                <td colspan="4" class="muted empty">Ei nodeja.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel" aria-labelledby="feed-title">
        <div class="panel-head">
          <h2 id="feed-title">Liikenne</h2>
        </div>
        <ol class="feed">
          <li v-for="p in packets" :key="p.key">
            <span class="time">{{ clockTime(p.time) }}</span>
            <span class="type" :class="{ enc: p.type === 'ENCRYPTED' }">{{
              typeLabel[p.type] ?? p.type
            }}</span>
            <span class="route">
              {{ nodeName(p.from)
              }}<template v-if="p.to !== '^all'"> → {{ nodeName(p.to) }}</template>
              <q v-if="p.text">{{ p.text }}</q>
            </span>
            <span class="meta">
              {{ p.channel
              }}<template v-if="p.hops !== undefined">
                · {{ p.hops }} hyppy{{ p.hops === 1 ? '' : 'ä' }}</template
              >
            </span>
          </li>
          <li v-if="packets.length === 0" class="muted empty">Odotetaan paketteja…</li>
        </ol>
      </section>
    </div>
    <SitePageFooter />
  </main>
</template>

<style scoped>
.live-page {
  min-height: 100vh;
  padding: 28px clamp(16px, 5vw, 72px) 48px;
  background: linear-gradient(135deg, #071714 0%, #091d19 53%, #071512 100%);
}

.live-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.top-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.back {
  color: #94aa9f;
  font-size: 0.9rem;
  text-decoration: none;
}
.back:hover {
  color: #a0dfad;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px;
  white-space: nowrap;
  border: 1px solid rgba(153, 223, 175, 0.18);
  border-radius: 999px;
  color: #adc1b8;
  font-size: 0.82rem;
}
.dot {
  --dot: #789187;
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--dot);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--dot) 15%, transparent);
}
.pill.live .dot {
  --dot: #9ce8a8;
}
.pill.reconnecting .dot,
.pill.connecting .dot {
  --dot: #e5c07b;
}
.pill.offline .dot {
  --dot: #e07b7b;
}

h1 {
  margin: 36px 0 6px;
  color: #f3f7f3;
  font-size: clamp(2rem, 5vw, 3rem);
  letter-spacing: -0.02em;
}
.lede {
  margin: 0 0 28px;
  color: #94aa9f;
}

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}
.stat,
.panel {
  border: 1px solid rgba(153, 223, 175, 0.1);
  border-radius: 14px;
  background: rgba(153, 223, 175, 0.035);
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 18px;
}
.stat .value {
  color: #a4e7b5;
  font-size: 1.9rem;
  font-variant-numeric: tabular-nums;
  font-weight: 650;
}
.stat .label {
  color: #94aa9f;
  font-size: 0.85rem;
}

.columns {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 16px;
}
@media (max-width: 900px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
}

.panel {
  display: flex;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
}
.panel-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(153, 223, 175, 0.08);
}
h2 {
  margin: 0;
  color: #f0f7f3;
  font-size: 1.05rem;
}
input[type='search'] {
  min-width: 0;
  flex: 1 1 200px;
  max-width: 320px;
  padding: 7px 12px;
  border: 1px solid rgba(153, 223, 175, 0.16);
  border-radius: 8px;
  background: rgba(7, 23, 20, 0.6);
  color: #edf5f2;
  font: inherit;
  font-size: 0.88rem;
}

.table-wrap,
.feed {
  max-height: 640px;
  overflow: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}
th {
  position: sticky;
  top: 0;
  padding: 9px 16px;
  background: #0a1d19;
  color: #789187;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-align: left;
  text-transform: uppercase;
}
td {
  padding: 9px 16px;
  border-top: 1px solid rgba(153, 223, 175, 0.05);
  vertical-align: top;
}
.name {
  display: block;
  color: #edf5f2;
}
.sub {
  color: #71877d;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.75rem;
}
.tag {
  margin-left: 6px;
  padding: 0 5px;
  border-radius: 4px;
  background: rgba(160, 223, 173, 0.14);
  color: #a0dfad;
  font-family: inherit;
}
.muted {
  color: #94aa9f;
}
.nowrap {
  white-space: nowrap;
}
.empty {
  padding: 24px 16px;
  text-align: center;
}

.feed {
  margin: 0;
  padding: 0;
  list-style: none;
}
.feed li {
  display: grid;
  grid-template-columns: auto auto 1fr;
  gap: 2px 10px;
  padding: 9px 16px;
  border-top: 1px solid rgba(153, 223, 175, 0.05);
  font-size: 0.86rem;
}
.time {
  color: #71877d;
  font-variant-numeric: tabular-nums;
}
.type {
  color: #a0dfad;
  font-weight: 600;
}
.type.enc {
  color: #789187;
  font-weight: 500;
}
.route {
  min-width: 0;
  overflow-wrap: anywhere;
}
.route q {
  display: block;
  color: #adc1b8;
}
.meta {
  grid-column: 2 / -1;
  color: #71877d;
  font-size: 0.78rem;
}
</style>
