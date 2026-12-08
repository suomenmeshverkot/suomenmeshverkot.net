<script setup lang="ts">
// Label that isn't tied to this site: nothing is sent to the server or stored here, and the owner's
// email is printed on the label for anyone to see. The QR opens the general /mika-tama-on page.
import { computed, ref, watch } from 'vue'
import type { Network } from '../../shared/mesh.ts'
import LabelPrinter from '@/components/LabelPrinter.vue'

interface Draft {
  network: Network
  name: string
  nodeId: string
  email: string
  note: string
}

// Remember the form in this browser only, so a reprint doesn't mean retyping.
const STORAGE_KEY = 'smv-standalone-label'
function loadDraft(): Draft {
  const empty: Draft = { network: 'meshtastic', name: '', nodeId: '', email: '', note: '' }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...empty, ...(JSON.parse(raw) as Partial<Draft>) } : empty
  } catch {
    return empty
  }
}
const draft = ref<Draft>(loadDraft())
watch(
  draft,
  (d) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(d))
    } catch {
      // Storage blocked: the form just won't be remembered.
    }
  },
  { deep: true },
)

function clearDraft(): void {
  draft.value = { network: draft.value.network, name: '', nodeId: '', email: '', note: '' }
}

const emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.value.email.trim()))
const ready = computed(() => draft.value.name.trim() !== '' && emailValid.value)
</script>

<template>
  <main class="sub-page">
    <div class="sub-inner">
      <header class="sub-top">
        <RouterLink class="sub-back" to="/lappu">← Nodelappu</RouterLink>
      </header>

      <p class="sub-eyebrow">Nodelappu ilman rekisteröintiä</p>
      <h1>Tee lappu omilla yhteystiedoilla</h1>
      <p class="sub-lede">
        Lappu ei ole sidottu tähän sivustoon: tietoja ei lähetetä minnekään eikä nodelle tehdä omaa
        sivua. Lapussa lukee valmiiksi, että laite on harmiton yhteisön radionode, ja sen alle
        tulevat antamasi tiedot. QR-koodi avaa löytäjälle
        <RouterLink :to="`/mika-tama-on/${draft.network}`" target="_blank">sivun</RouterLink>, joka
        kertoo, mikä laite on ja miksi se on siinä.
      </p>

      <p class="sub-notice warn">
        <strong>Sähköpostiosoitteesi näkyy lapussa julkisesti</strong> kaikille, jotka näkevät
        laitteen. Jos et halua sitä, <RouterLink to="/lappu">rekisteröi node</RouterLink> – silloin
        viestit välitetään ilman, että osoitteesi näkyy.
      </p>

      <section class="sub-card">
        <h2>Lapun tiedot</h2>
        <form class="sub-form" novalidate @submit.prevent>
          <fieldset class="sub-field plain">
            <legend class="sub-legend">Verkko</legend>
            <div class="sub-radios">
              <label class="sub-check">
                <input v-model="draft.network" type="radio" value="meshtastic" /> Meshtastic
              </label>
              <label class="sub-check">
                <input v-model="draft.network" type="radio" value="meshcore" /> MeshCore
              </label>
            </div>
          </fieldset>

          <label class="sub-field">
            <span>Nimi lapussa</span>
            <input
              v-model="draft.name"
              type="text"
              required
              maxlength="40"
              placeholder="Kallio Repeater"
            />
          </label>

          <label class="sub-field">
            <span>Noden ID <span class="sub-muted">(valinnainen)</span></span>
            <input
              v-model="draft.nodeId"
              type="text"
              maxlength="64"
              autocomplete="off"
              spellcheck="false"
              class="sub-mono"
              :placeholder="draft.network === 'meshtastic' ? '!a1b2c3d4' : 'julkinen avain (hex)'"
            />
          </label>

          <label class="sub-field" :class="{ invalid: draft.email !== '' && !emailValid }">
            <span>Sähköposti lappuun (julkinen)</span>
            <input
              v-model="draft.email"
              type="email"
              required
              maxlength="80"
              autocomplete="email"
              placeholder="nimi@esimerkki.fi"
            />
            <small>Tulostuu lappuun sellaisenaan.</small>
            <span v-if="draft.email !== '' && !emailValid" class="sub-error">
              Tarkista sähköpostiosoite.
            </span>
          </label>

          <label class="sub-field">
            <span>Lisärivi <span class="sub-muted">(valinnainen)</span></span>
            <input
              v-model="draft.note"
              type="text"
              maxlength="48"
              placeholder="Esim. Älä siirrä – please don't move"
            />
          </label>

          <div class="sub-actions">
            <button class="sub-btn secondary" type="button" @click="clearDraft">Tyhjennä</button>
          </div>
          <p class="sub-hint">Tiedot muistetaan vain tässä selaimessa.</p>
        </form>
      </section>

      <section class="sub-card">
        <h2>Tulosta lappu</h2>
        <p v-if="!ready" class="sub-muted">Täytä nimi ja sähköposti, niin lapun voi tulostaa.</p>
        <LabelPrinter
          :email="draft.email.trim() || 'nimi@esimerkki.fi'"
          :note="draft.note"
          :name="draft.name.trim() || 'Noden nimi'"
          :node-id="draft.nodeId.trim()"
          :network="draft.network"
          :disabled="!ready"
        />
      </section>
    </div>
  </main>
</template>

<style scoped>
.plain {
  margin: 0;
  padding: 0;
  border: 0;
}
</style>
