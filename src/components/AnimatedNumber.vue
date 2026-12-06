<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{ value: number }>()

const DURATION_MS = 900
const format = new Intl.NumberFormat('fi-FI')
const reduceMotion =
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Counts up from 0 on first render, then eases between values as they change.
const shown = ref(0)
let frame = 0

function animateTo(target: number): void {
  cancelAnimationFrame(frame)
  if (reduceMotion) {
    shown.value = target
    return
  }
  const from = shown.value
  const start = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / DURATION_MS)
    const eased = 1 - (1 - t) ** 3
    shown.value = Math.round(from + (target - from) * eased)
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}

watch(() => props.value, animateTo, { immediate: true })
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <span>{{ format.format(shown) }}</span>
</template>
