import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { NetworkStats } from '../../shared/mesh.ts'
import { apiUrl } from '@/api'

const RETRY_AFTER_CLOSE_MS = 30_000

/**
 * Network stats only, over the lightweight `?only=stats` stream (one small event every ~10 s).
 * `stats` stays null until the API answers, so callers can hide the widget when it is offline.
 */
export function useMeshStats() {
  const stats = shallowRef<NetworkStats | null>(null)
  const live = ref(false)

  let source: EventSource | null = null
  let retryTimer: ReturnType<typeof setTimeout> | undefined

  function connect(): void {
    const es = new EventSource(apiUrl('/api/stream?only=stats'))
    source = es
    es.addEventListener('stats', (event) => {
      stats.value = JSON.parse((event as MessageEvent).data) as NetworkStats
      live.value = true
    })
    es.addEventListener('error', () => {
      live.value = false
      if (es.readyState === EventSource.CLOSED) {
        es.close()
        retryTimer = setTimeout(connect, RETRY_AFTER_CLOSE_MS)
      }
    })
  }

  onMounted(connect)
  onBeforeUnmount(() => {
    clearTimeout(retryTimer)
    source?.close()
  })

  return { stats, live }
}
