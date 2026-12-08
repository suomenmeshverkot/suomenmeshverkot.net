<script setup lang="ts">
import { MESH_FINLAND_DISCORD } from '@/links'
</script>

<template>
  <footer class="content-footer">
    <RouterLink class="content-link" to="/">← suomenmeshverkot</RouterLink>
    <div class="content-footer-actions">
      <slot />
    </div>
  </footer>
</template>

<style scoped>
.content-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 48px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.content-link {
  color: #a0dfad;
  font-size: 0.9rem;
  text-decoration: none;
}

.content-link:hover,
.content-link:focus-visible {
  color: #d3f0d7;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.content-footer-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

@media (max-width: 600px) {
  .content-footer {
    margin-top: 36px;
  }
}
</style>
