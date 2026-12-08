<script setup lang="ts">
import SitePageHeader from '@/components/SitePageHeader.vue'
import SitePageFooter from '@/components/SitePageFooter.vue'
</script>
<template>
  <div class="about">
    <h1>This is an about page</h1>
    <SitePageFooter />
  </main>
</template>

<style>
@media (min-width: 1024px) {
  .about {
    min-height: 100vh;
    display: flex;
    align-items: center;
  }
}
</style>
