<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <main class="landing not-found">
    <div class="glow glow-one" aria-hidden="true"></div>
    <div class="glow glow-two" aria-hidden="true"></div>

    <header class="topbar">
      <RouterLink class="wordmark" to="/" aria-label="Suomen Mesh-verkot, etusivu">
        <span class="mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>suomen<span class="wordmark-light">meshverkot</span>.net</span>
      </RouterLink>
      <span class="status"
        ><span class="status-dot" aria-hidden="true"></span>Suomen mesh-verkot</span
      >
    </header>

    <section class="hero" aria-labelledby="not-found-title">
      <p class="eyebrow"><span aria-hidden="true"></span>Yhteys katkesi</p>
      <h1 id="not-found-title">404<span>.</span></h1>
      <p class="intro">
        Tätä sivua ei löytynyt. Osoite saattaa olla vanhentunut tai sivu on siirtynyt.
      </p>
      <div class="hero-line" aria-hidden="true"></div>
      <RouterLink class="home-link" to="/">
        <span aria-hidden="true">←</span> Takaisin etusivulle
      </RouterLink>
    </section>

    <footer class="footer">
      <span>Hajautettu verkko, yhteinen yhteys.</span>
    </footer>
  </main>
</template>

<style scoped>
.not-found {
  min-height: 100svh;
}
.hero {
  position: relative;
  z-index: 1;
}
.hero h1 {
  font-size: clamp(88px, 16vw, 172px);
}
.home-link {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: #a0dfad;
  font-size: 14px;
  font-weight: 550;
  text-decoration: none;
  transition:
    color 160ms ease,
    gap 160ms ease;
}
.home-link span {
  font-size: 19px;
}
.home-link:hover {
  gap: 16px;
  color: #c2f0ca;
}
.home-link:focus-visible {
  outline: 2px solid #a0dfad;
  outline-offset: 6px;
  border-radius: 2px;
}

@media (max-width: 600px) {
  .not-found {
    min-height: 100svh;
  }
  .not-found .hero {
    padding: 80px 0 90px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-link {
    transition: none;
  }
}
</style>
