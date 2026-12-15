<script setup lang="ts">
import { nextTick, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import Markdown from '@/components/Markdown.vue'
import SitePageHeader from '@/components/SitePageHeader.vue'
import SitePageFooter from '@/components/SitePageFooter.vue'

defineProps<{ slug: string; title?: string; useAnchors: boolean }>()

const route = useRoute()
let highlightTimer: number | undefined

async function highlightSection(hash: string) {
  if (!hash || typeof document === 'undefined') return

  await nextTick()
  const section = document.getElementById(decodeURIComponent(hash.slice(1)))
  if (!section) return

  section.scrollIntoView({ behavior: 'smooth', block: 'start' })
  section.classList.remove('section-highlight')
  void section.offsetWidth
  section.classList.add('section-highlight')

  if (highlightTimer !== undefined) window.clearTimeout(highlightTimer)
  highlightTimer = window.setTimeout(() => section.classList.remove('section-highlight'), 2600)
}

watch(() => route.hash, highlightSection, { immediate: true, flush: 'post' })
onBeforeUnmount(() => {
  if (highlightTimer !== undefined) window.clearTimeout(highlightTimer)
})
</script>

<template>
  <div class="content-page">
    <SitePageHeader />
    <main class="content-page__main">
      <Markdown :src="`content/${slug}.md`" :title="title" :use-anchors="useAnchors" />
    </main>
    <SitePageFooter />
  </div>
</template>
