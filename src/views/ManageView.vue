<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { NodeProfileInput, PrivateNodeProfile } from '../../shared/mesh.ts'
import { ApiRequestError, apiJson, nodePageUrl } from '@/api'
import LabelPrinter from '@/components/LabelPrinter.vue'
import NodeProfileFields from '@/components/NodeProfileFields.vue'
import { useSubmit } from '@/composables/useSubmit'

const props = defineProps<{ code: string }>()
const router = useRouter()
const code = props.code.toUpperCase()
const storageKey = `smv-manage:${code}`

const profile = ref<PrivateNodeProfile | null>(null)
const form = ref<NodeProfileInput | null>(null)
const loadError = ref('')
const saved = ref(false)
let token = ''

function toForm(p: PrivateNodeProfile): NodeProfileInput {
  return {
    network: p.network,
    nodeId: p.nodeId,
    name: p.name,
    description: p.description ?? '',
    locationHint: p.locationHint ?? '',
    contactEnabled: p.contactEnabled,
  }
}

/**
 * The emailed link carries the token in the URL fragment (#t=…), which browsers never send to a
 * server. Keep it for this tab only and remove it from the address bar.
 */
function takeToken(): string {
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('t')
  try {
    if (fromHash) sessionStorage.setItem(storageKey, fromHash)
  } catch {
    // Storage blocked: the token still works for this page view.
  }
  if (fromHash) history.replaceState(history.state, '', window.location.pathname)
  try {
    return fromHash ?? sessionStorage.getItem(storageKey) ?? ''
  } catch {
    return fromHash ?? ''
  }
}

onMounted(async () => {
  token = takeToken()
  if (!token) {
    loadError.value = 'Tämä sivu avautuu sähköpostiin lähetetyllä hallintalinkillä.'
    return
  }
  try {
    profile.value = await apiJson<PrivateNodeProfile>(`/api/manage/${code}`, { token })
    form.value = toForm(profile.value)
  } catch (err) {
    loadError.value =
      err instanceof ApiRequestError && err.status === 401
        ? 'Hallintalinkki on vanhentunut tai virheellinen. Pyydä uusi linkki.'
        : (err as Error).message
  }
})

const save = useSubmit(['network', 'nodeId', 'name', 'description', 'locationHint'])
async function onSave(): Promise<void> {
  saved.value = false
  await save.submit(async () => {
    profile.value = await apiJson<PrivateNodeProfile>(`/api/manage/${code}`, {
      method: 'PUT',
      body: form.value,
      token,
    })
    form.value = toForm(profile.value)
    saved.value = true
  })
}

const remove = useSubmit()
async function onDelete(): Promise<void> {
  if (!confirm('Poistetaanko node ja sen tiedot pysyvästi? Tulostettu lappu lakkaa toimimasta.'))
    return
  const ok = await remove.submit(() => apiJson(`/api/manage/${code}`, { method: 'DELETE', token }))
  if (ok) {
    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      // ignore
    }
    await router.replace({ name: 'register', query: { poistettu: '1' } })
  }
}
</script>

<template>
  <main class="sub-page">
    <div class="sub-inner">
      <header class="sub-top">
        <RouterLink class="sub-back" to="/">← suomenmeshverkot</RouterLink>
      </header>

      <p class="sub-eyebrow">Noden hallinta</p>

      <template v-if="loadError">
        <h1>Hallintalinkki</h1>
        <p class="sub-notice warn" role="alert">{{ loadError }}</p>
        <p><RouterLink to="/lappu">Pyydä uusi hallintalinkki →</RouterLink></p>
      </template>

      <p v-else-if="!profile" class="sub-muted">Ladataan…</p>

      <template v-else>
        <h1>{{ profile.name }}</h1>
        <p class="sub-lede">
          Sähköposti vahvistettu ja nodesivu julkaistu:
          <RouterLink :to="`/n/${profile.code}`">{{ nodePageUrl(profile.code) }}</RouterLink>
        </p>

        <section class="sub-card">
          <h2>Tulosta lappu</h2>
          <LabelPrinter
            :code="profile.code"
            :name="profile.name"
            :node-id="profile.nodeId"
            :network="profile.network"
          />
        </section>

        <section v-if="form" class="sub-card">
          <h2>Muokkaa tietoja</h2>
          <form class="sub-form" novalidate @submit.prevent="onSave">
            <NodeProfileFields v-model="form" :errors="save.fieldErrors.value" />
            <p class="sub-hint">
              Vaihdoitko laitetta? Päivitä uusi ID tähän, niin vanha lappu ohjaa edelleen oikeaan
              paikkaan. Sähköpostiosoite: {{ profile.email }} (vaihda poistamalla ja rekisteröimällä
              uudelleen).
            </p>
            <p v-if="save.error.value" class="sub-notice warn" role="alert">
              {{ save.error.value }}
            </p>
            <p v-if="saved" class="sub-notice" aria-live="polite">Tallennettu.</p>
            <div class="sub-actions">
              <button class="sub-btn" type="submit" :disabled="save.busy.value">
                {{ save.busy.value ? 'Tallennetaan…' : 'Tallenna' }}
              </button>
            </div>
          </form>
        </section>

        <section class="sub-card">
          <h2>Poista node</h2>
          <p class="sub-muted">
            Poistaa tiedot ja nodesivun pysyvästi. Lapun QR-koodi lakkaa toimimasta.
          </p>
          <p v-if="remove.error.value" class="sub-notice warn" role="alert">
            {{ remove.error.value }}
          </p>
          <button
            class="sub-btn danger"
            type="button"
            :disabled="remove.busy.value"
            @click="onDelete"
          >
            Poista node
          </button>
        </section>
      </template>
    </div>
  </main>
</template>
