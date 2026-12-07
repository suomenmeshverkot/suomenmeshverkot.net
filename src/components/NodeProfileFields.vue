<script setup lang="ts">
// Owner-editable node fields, shared by the register and manage pages.
import type { MeshNode, NodeProfileInput } from '../../shared/mesh.ts'
import { apiJson } from '@/api'

const model = defineModel<NodeProfileInput>({ required: true })
defineProps<{ errors: Partial<Record<string, string>> }>()

/** Same rules as the server: `!a1b2c3d4`, `a1b2c3d4` or the decimal node number. */
function meshtasticId(raw: string): string | null {
  const v = raw.trim().toLowerCase()
  if (/^!?[0-9a-f]{8}$/.test(v)) return `!${v.replace('!', '')}`
  if (/^\d{1,10}$/.test(v) && Number(v) <= 0xffffffff)
    return `!${Number(v).toString(16).padStart(8, '0')}`
  return null
}

/** Tidy the id and, if the name is still empty, take it from the live network. */
async function onNodeIdBlur(): Promise<void> {
  if (model.value.network !== 'meshtastic') return
  const id = meshtasticId(model.value.nodeId)
  if (!id) return
  model.value.nodeId = id
  if (model.value.name.trim()) return
  try {
    const node = await apiJson<MeshNode>(`/api/nodes/meshtastic/${encodeURIComponent(id)}`)
    if (!model.value.name.trim() && node.longName) model.value.name = node.longName.slice(0, 40)
  } catch {
    // Not heard by the live network; the owner types the name.
  }
}
</script>

<template>
  <fieldset class="sub-field plain">
    <legend class="sub-legend">Verkko</legend>
    <div class="sub-radios">
      <label class="sub-check">
        <input v-model="model.network" type="radio" value="meshtastic" /> Meshtastic
      </label>
      <label class="sub-check">
        <input v-model="model.network" type="radio" value="meshcore" /> MeshCore
      </label>
    </div>
  </fieldset>

  <label class="sub-field" :class="{ invalid: errors.nodeId }">
    <span>Noden ID</span>
    <input
      v-model="model.nodeId"
      type="text"
      required
      autocomplete="off"
      spellcheck="false"
      class="sub-mono"
      :placeholder="model.network === 'meshtastic' ? '!a1b2c3d4' : 'julkinen avain (hex)'"
      @blur="onNodeIdBlur"
    />
    <small v-if="model.network === 'meshtastic'">
      Löytyy Meshtastic-sovelluksesta noden tiedoista, esim. <code>!a1b2c3d4</code>.
    </small>
    <small v-else>Noden julkinen avain heksana (vähintään 8 ensimmäistä merkkiä).</small>
    <span v-if="errors.nodeId" class="sub-error">{{ errors.nodeId }}</span>
  </label>

  <label class="sub-field" :class="{ invalid: errors.name }">
    <span>Nimi lapussa</span>
    <input v-model="model.name" type="text" required maxlength="40" placeholder="Kallio Repeater" />
    <span v-if="errors.name" class="sub-error">{{ errors.name }}</span>
  </label>

  <label class="sub-field" :class="{ invalid: errors.locationHint }">
    <span>Sijainti sanallisesti <span class="sub-muted">(valinnainen)</span></span>
    <input
      v-model="model.locationHint"
      type="text"
      maxlength="80"
      placeholder="Esim. Tampere, kerrostalon katolla"
    />
    <small>Älä kirjoita tarkkaa osoitetta, jos et halua sitä julkiseksi.</small>
    <span v-if="errors.locationHint" class="sub-error">{{ errors.locationHint }}</span>
  </label>

  <label class="sub-field" :class="{ invalid: errors.description }">
    <span>Kuvaus <span class="sub-muted">(valinnainen)</span></span>
    <textarea
      v-model="model.description"
      maxlength="500"
      placeholder="Mikä node on, mihin se on tarkoitettu, laitteisto, antenni…"
    ></textarea>
    <span v-if="errors.description" class="sub-error">{{ errors.description }}</span>
  </label>

  <label class="sub-check">
    <input v-model="model.contactEnabled" type="checkbox" />
    <span>
      Näytä nodesivulla yhteydenottolomake. Viestit välitetään sähköpostiisi, eikä osoitettasi
      näytetä kenellekään.
    </span>
  </label>
</template>

<style scoped>
.plain {
  margin: 0;
  padding: 0;
  border: 0;
}
code {
  font-size: 0.95em;
}
</style>
