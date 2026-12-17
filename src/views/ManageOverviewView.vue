<script setup lang="ts">
// Owner's overview: every node registered to the manage link's email address.
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import type { ManageOverview } from '../../shared/mesh.ts'
import { ApiRequestError, apiJson } from '@/api'
import { ago, NETWORK_LABEL } from '@/format'
import { EXPIRED_LINK_MESSAGE, NO_LINK_MESSAGE, takeManageToken } from '@/manageToken'

const overview = ref<ManageOverview | null>(null)
const loadError = ref('')
const deleted = useRoute().query.poistettu === '1'

onMounted(async () => {
  const token = takeManageToken()
  if (!token) {
    loadError.value = NO_LINK_MESSAGE
    return
  }
  try {
    overview.value = await apiJson<ManageOverview>('/api/manage', { token })
  } catch (err) {
    loadError.value =
      err instanceof ApiRequestError && err.status === 401
        ? EXPIRED_LINK_MESSAGE
        : (err as Error).message
  }
})
</script>

<template>
  <main class="sub-page">
    <div class="sub-inner">
      <header class="sub-top">
        <RouterLink class="sub-back" to="/">← suomenmeshverkot</RouterLink>
      </header>

      <p class="sub-eyebrow">Nodejen hallinta</p>

      <template v-if="loadError">
        <h1>Hallintalinkki</h1>
        <p class="sub-notice warn" role="alert">{{ loadError }}</p>
        <p><RouterLink to="/lappu">Pyydä uusi hallintalinkki →</RouterLink></p>
      </template>

      <p v-else-if="!overview" class="sub-muted">Ladataan…</p>

      <template v-else>
        <h1>Nodesi</h1>
        <p class="sub-lede">
          Kaikki osoitteeseen <strong>{{ overview.email }}</strong> rekisteröidyt nodet. Jokaisella
          nodella on oma lappunsa ja nodesivunsa.
        </p>

        <p v-if="deleted" class="sub-notice" aria-live="polite">
          Node ja sen tiedot on poistettu. Sen lappu ei enää toimi.
        </p>

        <p v-if="overview.nodes.length === 0" class="sub-notice">
          Tällä osoitteella ei ole enää rekisteröityjä nodeja.
        </p>

        <ul v-else class="sub-node-list">
          <li v-for="node in overview.nodes" :key="node.code">
            <RouterLink class="sub-card sub-node-row" :to="`/hallinta/${node.code}`">
              <span class="sub-node-main">
                <strong>{{ node.name }}</strong>
                <span class="sub-muted">
                  {{ NETWORK_LABEL[node.network] }} ·
                  <span class="sub-mono">{{ node.nodeId }}</span>
                  <template v-if="node.live"> · kuultu {{ ago(node.live.lastSeen) }}</template>
                </span>
              </span>
              <span v-if="node.confirmed" class="sub-node-status">
                Lappu <span class="sub-mono">{{ node.code }}</span>
              </span>
              <span v-else class="sub-node-status pending">Odottaa vahvistusta</span>
            </RouterLink>
          </li>
        </ul>

        <div class="sub-actions sub-spaced">
          <RouterLink class="sub-btn secondary" to="/lappu">Rekisteröi uusi node</RouterLink>
        </div>
      </template>
    </div>
  </main>
</template>
