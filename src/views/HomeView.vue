<script setup lang="ts">
import AnimatedNumber from '@/components/AnimatedNumber.vue'
import { useMeshStats } from '@/composables/useMeshStats'
import { COMMUNITY_SITES, MESH_FINLAND_DISCORD } from '@/links'

const { stats, live } = useMeshStats()
</script>

<template>
  <main class="landing">
    <div class="glow glow-one" aria-hidden="true"></div>
    <div class="glow glow-two" aria-hidden="true"></div>

    <header class="topbar">
      <a class="wordmark" href="/" aria-label="Suomen Meshverkot, etusivu">
        <span class="mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>suomen<span class="wordmark-light">meshverkot</span></span>
      </a>
      <span class="status"><span class="status-dot"></span> Uusi sivusto työn alla</span>
    </header>

    <section class="hero" aria-labelledby="page-title">
      <p class="eyebrow"><span></span> Yhdessä yhteydessä</p>
      <h1 id="page-title">Uusi verkkosivusto<br /><span>tulossa pian.</span></h1>
      <p class="intro">Rakennamme Suomen Meshverkot sivustoa.</p>
      <div class="community">
        <a class="discord-cta" :href="MESH_FINLAND_DISCORD" target="_blank" rel="noopener">
          Liity Mesh Finland -Discordiin <span aria-hidden="true">→</span>
        </a>
      </div>

      <!-- Shown only once the mesh API answers; the page works without it. -->
      <Transition name="pulse-in">
        <div v-if="stats" class="pulse">
          <p class="pulse-label">
            <span class="pulse-dot" :class="{ stale: !live }" aria-hidden="true"></span>
            Sivu rakenteilla, verkko jo käynnissä
          </p>
          <dl class="pulse-stats">
            <div>
              <dt>aktiivista nodea</dt>
              <dd><AnimatedNumber :value="stats.activeNodes" /></dd>
            </div>
            <div>
              <dt title="Internetiin yhdistetty node, joka välittää verkon liikenteen MQTT:hen">
                MQTT-nodea
              </dt>
              <dd><AnimatedNumber :value="stats.activeGateways" /></dd>
            </div>
            <div>
              <dt>pakettia / min</dt>
              <dd><AnimatedNumber :value="stats.packetsPerMinute" /></dd>
            </div>
          </dl>
          <p class="pulse-note">
            Live-luvut toistaiseksi vain Meshtastic-verkosta. MeshCore tulossa myöhemmin.
          </p>
          <div class="pulse-links">
            <RouterLink class="pulse-link" to="/live">Seuraa liikennettä livenä →</RouterLink>
            <RouterLink class="pulse-link" to="/lappu">Tee nodellesi QR-lappu →</RouterLink>
          </div>
        </div>
      </Transition>

      <div class="community">
        <p class="community-intro">
          Odottaessasi sivuton valmistumista, käythän tutustumassa myös muihin liittyviin
          sivustoihin kuten
        </p>
        <ul class="sites" aria-label="Protokollakohtaiset sivustot">
          <li v-for="site in COMMUNITY_SITES" :key="site.href">
            <span class="site-protocol">{{ site.protocol }}</span>
            <a :href="site.href" target="_blank" rel="noopener">{{ site.label }}</a>
          </li>
        </ul>
      </div>

      <div class="hero-line" aria-hidden="true"><span></span></div>
      <p class="signature">Suomen Meshverkot <span>·</span> Yhteisöllistä verkkoa Suomessa</p>
    </section>

    <footer class="footer">
      <span>© {{ new Date().getFullYear() }} Suomen Meshverkot</span
      ><span class="footer-note"
        >Kiitos kun odotat. ·
        <a class="footer-link" :href="MESH_FINLAND_DISCORD" target="_blank" rel="noopener"
          >Discord</a
        ><template v-for="site in COMMUNITY_SITES" :key="site.href">
          ·
          <a class="footer-link" :href="site.href" target="_blank" rel="noopener">{{
            site.label
          }}</a></template
        ></span
      >
    </footer>
  </main>
</template>

<style scoped>
.community {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px 26px;
  margin-top: 28px;
}

.sites {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
}
.community-intro {
  flex-basis: 100%;
  margin: 0;
  color: #789187;
  font-size: 13px;
}
.sites li {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.site-protocol {
  color: #789187;
  font-size: 11px;
  letter-spacing: 0.04em;
}
.sites a {
  padding-bottom: 1px;
  border-bottom: 1px solid rgba(160, 223, 173, 0.3);
  color: #a0dfad;
  text-decoration: none;
  transition: border-color 0.2s;
}
.sites a:hover {
  border-color: #a0dfad;
}

.discord-cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border: 1px solid rgba(160, 223, 173, 0.35);
  border-radius: 999px;
  background: rgba(160, 223, 173, 0.08);
  color: #f0f7f3;
  font-size: 14px;
  font-weight: 550;
  text-decoration: none;
  transition:
    background 0.2s,
    border-color 0.2s;
}
.discord-cta:hover {
  border-color: #a0dfad;
  background: rgba(160, 223, 173, 0.16);
}
.discord-cta span {
  color: #a0dfad;
}

.footer-link {
  color: #a0dfad;
  text-decoration: none;
}
.footer-link:hover {
  text-decoration: underline;
}

.pulse {
  margin-top: 40px;
}

.pulse-label {
  display: flex;
  align-items: center;
  gap: 11px;
  margin: 0 0 18px;
  color: #a8c6b5;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.pulse-dot {
  position: relative;
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: 50%;
  background: #9ce8a8;
}
.pulse-dot::after {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: inherit;
  content: '';
  animation: ping 2s ease-out infinite;
}
.pulse-dot.stale {
  background: #789187;
}
.pulse-dot.stale::after {
  animation: none;
}

@keyframes ping {
  from {
    opacity: 0.7;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(3.2);
  }
}

.pulse-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 44px;
  margin: 0;
}
.pulse-stats div {
  display: flex;
  /* Number above its label, while keeping dt before dd in the markup. */
  flex-direction: column-reverse;
  gap: 6px;
}
.pulse-stats dd {
  margin: 0;
  color: #f3f7f3;
  font-size: clamp(30px, 3.6vw, 40px);
  font-variant-numeric: tabular-nums;
  font-weight: 560;
  letter-spacing: -0.04em;
  line-height: 1;
}
.pulse-stats dt {
  color: #789187;
  font-size: 12px;
  letter-spacing: 0.02em;
}

.pulse-note {
  margin: 16px 0 0;
  color: #789187;
  font-size: 12px;
  letter-spacing: 0.02em;
}

.pulse-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0 22px;
}
.pulse-link {
  display: inline-block;
  margin-top: 14px;
  padding-bottom: 2px;
  border-bottom: 1px solid rgba(160, 223, 173, 0.3);
  color: #a0dfad;
  font-size: 13px;
  text-decoration: none;
  transition: border-color 0.2s;
}
.pulse-link:hover {
  border-color: #a0dfad;
}

.pulse-in-enter-active {
  transition:
    opacity 0.6s ease,
    transform 0.6s ease;
}
.pulse-in-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 600px) {
  .pulse-stats {
    gap: 14px 28px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pulse-dot::after {
    animation: none;
  }
  .pulse-in-enter-active {
    transition: none;
  }
}
</style>
