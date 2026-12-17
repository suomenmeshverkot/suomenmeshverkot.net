<script setup lang="ts">
// One node's page under the owner's manage link: confirm, print the label, edit, delete.
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { NodeProfileInput, PrivateNodeProfile } from '../../shared/mesh.ts'
import { ApiRequestError, apiJson, nodePageUrl } from '@/api'
import LabelPrinter from '@/components/LabelPrinter.vue'
import NodeProfileFields from '@/components/NodeProfileFields.vue'
import { useSubmit } from '@/composables/useSubmit'
import { EXPIRED_LINK_MESSAGE, NO_LINK_MESSAGE, takeManageToken } from '@/manageToken'

const props = defineProps<{ code: string }>()
const route = useRoute()
const router = useRouter()
const code = props.code.toUpperCase()

const profile = ref<PrivateNodeProfile | null>(null)
const form = ref<NodeProfileInput | null>(null)
const loadError = ref('')
/** The token is valid, so the overview link works even when this node is not found. */
const signedIn = ref(false)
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

function show(p: PrivateNodeProfile): void {
  profile.value = p
  form.value = toForm(p)
}

const confirmation = useSubmit()
async function onConfirm(): Promise<void> {
  await confirmation.submit(async () => {
    show(
      await apiJson<PrivateNodeProfile>(`/api/manage/${code}/confirm`, { method: 'POST', token }),
    )
  })
}

onMounted(async () => {
  token = takeManageToken()
  if (!token) {
    loadError.value = NO_LINK_MESSAGE
    return
  }
  try {
    show(await apiJson<PrivateNodeProfile>(`/api/manage/${code}`, { token }))
    signedIn.value = true
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) loadError.value = EXPIRED_LINK_MESSAGE
    else {
      signedIn.value = err instanceof ApiRequestError && err.status === 404
      loadError.value = (err as Error).message
    }
    return
  }
  // The link in the registration email confirms that one node. Other unconfirmed nodes under the
  // same address wait for the owner to press the button: they may not be the owner's doing.
  if ('vahvista' in route.query) {
    await router.replace({ query: {} })
    if (profile.value && !profile.value.confirmed) await onConfirm()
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
  if (ok) await router.replace({ name: 'manage-overview', query: { poistettu: '1' } })
}
</script>

<template>
  <main class="sub-page">
    <div class="sub-inner">
      <header class="sub-top">
        <RouterLink v-if="signedIn" class="sub-back" to="/hallinta">← Kaikki nodesi</RouterLink>
        <RouterLink v-else class="sub-back" to="/">← suomenmeshverkot</RouterLink>
      </header>

      <p class="sub-eyebrow">Noden hallinta</p>

      <template v-if="loadError">
        <h1>Hallintalinkki</h1>
        <p class="sub-notice warn" role="alert">{{ loadError }}</p>
        <p v-if="signedIn"><RouterLink to="/hallinta">Näytä kaikki nodesi →</RouterLink></p>
        <p v-else><RouterLink to="/lappu">Pyydä uusi hallintalinkki →</RouterLink></p>
      </template>

      <p v-else-if="!profile" class="sub-muted">Ladataan…</p>

      <template v-else>
        <h1>{{ profile.name }}</h1>

        <template v-if="profile.confirmed">
          <p class="sub-lede">
            Nodesivu on julkaistu:
            <RouterLink :to="`/n/${profile.code}`">{{ nodePageUrl(profile.code) }}</RouterLink>
          </p>
        </template>
        <section v-else class="sub-card">
          <h2>Vahvista rekisteröinti</h2>
          <p>
            Tätä nodea ei ole vielä vahvistettu, joten sen sivu ei ole julkinen eikä lappua voi
            tulostaa. Jos rekisteröit sen itse, vahvista se. Jos et, poista se alta.
          </p>
          <p v-if="confirmation.error.value" class="sub-notice warn" role="alert">
            {{ confirmation.error.value }}
          </p>
          <button
            class="sub-btn"
            type="button"
            :disabled="confirmation.busy.value"
            @click="onConfirm"
          >
            {{ confirmation.busy.value ? 'Vahvistetaan…' : 'Vahvista ja julkaise' }}
          </button>
        </section>

        <section v-if="profile.confirmed" class="sub-card">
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
