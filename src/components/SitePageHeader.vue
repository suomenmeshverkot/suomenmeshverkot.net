<script setup lang="ts">
import { MESH_FINLAND_DISCORD } from '@/links'
</script>

<template>
  <header class="content-header">
    <RouterLink class="content-link" to="/">← suomenmeshverkot</RouterLink>
    <div class="content-header-actions">
      <a class="content-link" :href="MESH_FINLAND_DISCORD" target="_blank" rel="noopener">
        Discord
      </a>
      <slot />
    </div>
  </header>
</template>

<style scoped>
.content-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 48px;
}

.content-header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

@media (max-width: 600px) {
  .content-header {
    margin-bottom: 36px;
  }
}
</style>
