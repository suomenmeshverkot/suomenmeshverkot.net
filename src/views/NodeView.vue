<script setup lang="ts">
// Public node page behind the label QR code: /n/<code>.
import { computed, onMounted, ref } from 'vue'
import type { ContactRequest, Network, PublicNodeProfile } from '../../shared/mesh.ts'
import { ApiRequestError, apiJson, solvePow } from '@/api'
import { useSubmit } from '@/composables/useSubmit'
import { MESH_FINLAND_DISCORD } from '@/links'

const props = defineProps<{ code: string }>()
const code = props.code.toUpperCase()

const node = ref<PublicNodeProfile | null>(null)
const notFound = ref(false)
const loadError = ref('')

onMounted(async () => {
  try {
    node.value = await apiJson<PublicNodeProfile>(`/api/registrations/${encodeURIComponent(code)}`)
    document.title = `${node.value.name} · Suomen Meshverkot`
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 404) notFound.value = true
    else loadError.value = (err as Error).message
  }
})

const NETWORK_LABEL: Record<Network, string> = { meshtastic: 'Meshtastic', meshcore: 'MeshCore' }

function ago(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000))
  if (s < 90) return 'juuri äsken'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min sitten`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h sitten`
  return `${Math.round(h / 24)} pv sitten`
}

const live = computed(() => node.value?.live)
const battery = computed(() => {
  const level = live.value?.device?.batteryLevel
  if (level == null) return null
  return level > 100 ? 'Verkkovirta' : `${level} %`
})

// Contact form.
const contact = ref({ senderName: '', senderEmail: '', message: '', website: '' })
const sent = ref(false)
const send = useSubmit(['senderName', 'email', 'message'])
async function onSend(): Promise<void> {
  await send.submit(async () => {
    const body: ContactRequest = { ...contact.value, pow: await solvePow() }
    await apiJson(`/api/contact/${code}`, { body })
    sent.value = true
  })
}
</script>

<template>
  <main class="sub-page">
    <div class="sub-inner">
      <header class="sub-top">
        <RouterLink class="sub-back" to="/">← suomenmeshverkot</RouterLink>
      </header>

      <template v-if="notFound">
        <h1>Nodea ei löytynyt</h1>
        <p class="sub-lede">
          Koodilla <span class="sub-mono">{{ code }}</span> ei ole rekisteröityä nodea. Tarkista
          lapussa oleva koodi tai ota yhteyttä
          <a :href="MESH_FINLAND_DISCORD" target="_blank" rel="noopener"
            >Mesh Finland -Discordissa</a
          >.
        </p>
      </template>

      <p v-else-if="loadError" class="sub-notice warn" role="alert">{{ loadError }}</p>
      <p v-else-if="!node" class="sub-muted">Ladataan…</p>

      <template v-else>
        <p class="sub-eyebrow">{{ NETWORK_LABEL[node.network] }}-node</p>
        <h1>{{ node.name }}</h1>
        <p class="sub-lede">
          <span class="sub-mono">{{ node.nodeId }}</span>
          <template v-if="node.locationHint"> · {{ node.locationHint }}</template>
        </p>

        <p v-if="node.description" class="description">{{ node.description }}</p>

        <section class="sub-card" aria-labelledby="what-title">
          <h2 id="what-title">Mikä tämä laite on?</h2>
          <p>
            Tämä on harmiton, pienitehoinen LoRa-radio, osa vapaaehtoisten ylläpitämää
            <strong>mesh-verkkoa</strong>. Verkon nodet välittävät toistensa lyhyitä viestejä ja
            tilatietoja ilman internetiä tai matkapuhelinverkkoa, esimerkiksi retkillä tai
            sähkökatkon aikana. Laite toimii luvanvapaalla 868 MHz:n taajuudella, samalla jolla
            toimivat monet kodin langattomat laitteet.
          </p>
          <p class="sub-muted">
            Jos laite on mielestäsi väärässä paikassa, vaurioitunut tai häiritsee, ota yhteyttä
            omistajaan.
          </p>
        </section>

        <section class="sub-card" aria-labelledby="status-title">
          <h2 id="status-title">Tila verkossa</h2>
          <dl v-if="live" class="sub-facts">
            <div>
              <dt>Viimeksi kuultu</dt>
              <dd>{{ ago(live.lastSeen) }}</dd>
            </div>
            <div v-if="live.hwModel">
              <dt>Laite</dt>
              <dd>{{ live.hwModel }}</dd>
            </div>
            <div v-if="live.role">
              <dt>Rooli</dt>
              <dd>{{ live.role }}</dd>
            </div>
            <div v-if="battery">
              <dt>Akku</dt>
              <dd>{{ battery }}</dd>
            </div>
            <div v-if="live.isGateway">
              <dt>Internet</dt>
              <dd>MQTT-yhdyskäytävä</dd>
            </div>
          </dl>
          <p v-else class="sub-muted">
            Nodea ei ole kuultu viime päivinä internetiin yhdistettyjen nodejen kautta. Se voi silti
            toimia normaalisti radioverkossa.
          </p>
          <p v-if="live" class="sub-hint">
            Tiedot internetiin yhdistettyjen nodejen kautta.
            <RouterLink to="/live">Katso koko verkko →</RouterLink>
          </p>
        </section>

        <section class="sub-card" aria-labelledby="contact-title">
          <h2 id="contact-title">Ota yhteyttä omistajaan</h2>
          <template v-if="!node.contactEnabled">
            <p class="sub-muted">
              Omistaja ei ole ottanut yhteydenottolomaketta käyttöön. Voit kysyä nodesta
              <a :href="MESH_FINLAND_DISCORD" target="_blank" rel="noopener"
                >Mesh Finland -Discordissa</a
              >.
            </p>
          </template>
          <p v-else-if="sent" class="sub-notice" aria-live="polite">
            Viesti lähetetty. Omistaja vastaa sähköpostiisi, jos haluaa.
          </p>
          <form v-else class="sub-form" novalidate @submit.prevent="onSend">
            <label class="sub-field" :class="{ invalid: send.fieldErrors.value.senderName }">
              <span>Nimesi</span>
              <input
                v-model="contact.senderName"
                type="text"
                required
                maxlength="60"
                autocomplete="name"
              />
              <span v-if="send.fieldErrors.value.senderName" class="sub-error">{{
                send.fieldErrors.value.senderName
              }}</span>
            </label>
            <label class="sub-field" :class="{ invalid: send.fieldErrors.value.email }">
              <span>Sähköpostisi</span>
              <input v-model="contact.senderEmail" type="email" required autocomplete="email" />
              <small>Välitetään omistajalle, jotta hän voi vastata.</small>
              <span v-if="send.fieldErrors.value.email" class="sub-error">{{
                send.fieldErrors.value.email
              }}</span>
            </label>
            <label class="sub-field" :class="{ invalid: send.fieldErrors.value.message }">
              <span>Viesti</span>
              <textarea
                v-model="contact.message"
                required
                minlength="10"
                maxlength="2000"
              ></textarea>
              <span v-if="send.fieldErrors.value.message" class="sub-error">{{
                send.fieldErrors.value.message
              }}</span>
            </label>
            <!-- Honeypot for bots; hidden from people and screen readers. -->
            <label class="sub-hidden" aria-hidden="true">
              Website
              <input v-model="contact.website" type="text" tabindex="-1" autocomplete="off" />
            </label>
            <p v-if="send.error.value" class="sub-notice warn" role="alert">
              {{ send.error.value }}
            </p>
            <div class="sub-actions">
              <button class="sub-btn" type="submit" :disabled="send.busy.value">
                {{ send.busy.value ? 'Lähetetään…' : 'Lähetä viesti' }}
              </button>
            </div>
          </form>
        </section>

        <p class="sub-hint footer-cta">
          Onko sinulla oma node? <RouterLink to="/lappu">Tee sille lappu →</RouterLink>
        </p>
      </template>
    </div>
  </main>
</template>

<style scoped>
.description {
  margin: 0 0 8px;
  color: #d6e8de;
  white-space: pre-line;
}
.footer-cta {
  margin-top: 28px;
}
</style>
