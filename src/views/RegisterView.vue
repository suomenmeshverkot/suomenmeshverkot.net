<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import type { NodeProfileInput, RegisterRequest } from '../../shared/mesh.ts'
import { apiJson, solvePow } from '@/api'
import NodeProfileFields from '@/components/NodeProfileFields.vue'
import { useSubmit } from '@/composables/useSubmit'

const PROFILE_FIELDS = ['network', 'nodeId', 'name', 'description', 'locationHint'] as const

const profile = ref<NodeProfileInput>({
  network: 'meshtastic',
  nodeId: '',
  name: '',
  description: '',
  locationHint: '',
  contactEnabled: true,
})
const deleted = useRoute().query.poistettu === '1'
const email = ref('')
const consent = ref(false)
const sentTo = ref('')
const { busy, error, fieldErrors, submit } = useSubmit([...PROFILE_FIELDS, 'email'])

async function register(): Promise<void> {
  await submit(async () => {
    const body: RegisterRequest = { ...profile.value, email: email.value, pow: await solvePow() }
    await apiJson('/api/registrations', { body })
    sentTo.value = email.value
  })
}

// "Lost your link?" form.
const linkEmail = ref('')
const linkSent = ref(false)
const link = useSubmit(['email'])
async function requestLink(): Promise<void> {
  await link.submit(async () => {
    await apiJson('/api/manage-link', { body: { email: linkEmail.value, pow: await solvePow() } })
    linkSent.value = true
  })
}
</script>

<template>
  <main class="sub-page">
    <div class="sub-inner">
      <header class="sub-top">
        <RouterLink class="sub-back" to="/">← suomenmeshverkot</RouterLink>
      </header>

      <p class="sub-eyebrow">Nodelappu</p>
      <h1>Tee nodellesi lappu</h1>
      <p class="sub-lede">
        Kiinnitä nodeen tarra, jossa on QR-koodi ja osoite noden omalle sivulle. Laitteen löytäjä
        näkee, mikä se on ja kenen se on, ja voi halutessasi lähettää sinulle viestin ilman, että
        sähköpostiosoitteesi näkyy. Lappu kertoo myös, että laite on harmiton – katoille ja puihin
        asennettuja nodeja luullaan välillä epäilyttäviksi.
      </p>

      <p class="sub-muted">
        Etkö halua rekisteröityä?
        <RouterLink to="/lappu/oma">Tee lappu omilla yhteystiedoilla</RouterLink> – silloin
        sähköpostiosoitteesi näkyy lapussa.
      </p>

      <p v-if="deleted && !sentTo" class="sub-notice">Node ja sen tiedot on poistettu.</p>

      <section v-if="sentTo" class="sub-card" aria-live="polite">
        <h2>Tarkista sähköpostisi</h2>
        <p>
          Lähetimme vahvistuslinkin osoitteeseen <strong>{{ sentTo }}</strong
          >. Avaa linkki, niin nodesivu julkaistaan ja pääset tulostamaan lapun. Linkki on voimassa
          7 päivää.
        </p>
        <p class="sub-muted">Eikö viestiä kuulu? Katso roskapostikansio.</p>
      </section>

      <form v-else class="sub-card sub-form" novalidate @submit.prevent="register">
        <NodeProfileFields v-model="profile" :errors="fieldErrors" />

        <label class="sub-field" :class="{ invalid: fieldErrors.email }">
          <span>Sähköpostisi</span>
          <input v-model="email" type="email" required autocomplete="email" />
          <small>
            Saat tähän vahvistus- ja hallintalinkin sekä nodesivun kautta lähetetyt viestit.
            Osoitetta ei näytetä julkisesti.
          </small>
          <span v-if="fieldErrors.email" class="sub-error">{{ fieldErrors.email }}</span>
        </label>

        <label class="sub-check">
          <input v-model="consent" type="checkbox" required />
          <span>
            Hyväksyn, että tietoni tallennetaan
            <RouterLink to="/tietosuoja" target="_blank">tietosuojaselosteen</RouterLink>
            mukaisesti.
          </span>
        </label>

        <p v-if="error" class="sub-notice warn" role="alert">{{ error }}</p>
        <div class="sub-actions">
          <button class="sub-btn" type="submit" :disabled="busy || !consent">
            {{ busy ? 'Lähetetään…' : 'Rekisteröi node' }}
          </button>
        </div>
      </form>

      <section class="sub-card">
        <h2>Onko nodesi jo rekisteröity?</h2>
        <p v-if="linkSent" class="sub-muted" aria-live="polite">
          Jos osoitteella on rekisteröityjä nodeja, lähetimme sinne uudet hallintalinkit.
        </p>
        <form v-else class="sub-form" novalidate @submit.prevent="requestLink">
          <label class="sub-field" :class="{ invalid: link.fieldErrors.value.email }">
            <span>Pyydä uusi hallintalinkki sähköpostiin</span>
            <input v-model="linkEmail" type="email" required autocomplete="email" />
            <span v-if="link.fieldErrors.value.email" class="sub-error">{{
              link.fieldErrors.value.email
            }}</span>
          </label>
          <p v-if="link.error.value" class="sub-notice warn" role="alert">
            {{ link.error.value }}
          </p>
          <div class="sub-actions">
            <button class="sub-btn secondary" type="submit" :disabled="link.busy.value">
              {{ link.busy.value ? 'Lähetetään…' : 'Lähetä linkki' }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </main>
</template>
