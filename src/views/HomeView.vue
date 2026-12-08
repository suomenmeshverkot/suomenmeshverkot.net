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
          <RouterLink class="pulse-link" to="/live">Seuraa liikennettä livenä →</RouterLink>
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
.landing {
  position: relative;
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  overflow: hidden;
  padding: 34px clamp(24px, 7vw, 104px) 25px;
  isolation: isolate;
  background:
    radial-gradient(ellipse at 70% 48%, rgba(12, 72, 55, 0.22), transparent 43%),
    linear-gradient(135deg, #071714 0%, #091d19 53%, #071512 100%);
}

.landing::before {
  position: absolute;
  z-index: -1;
  inset: 0;
  background-image:
    linear-gradient(rgba(196, 232, 214, 0.025) 1px, transparent 1px),
    linear-gradient(90deg, rgba(196, 232, 214, 0.025) 1px, transparent 1px);
  background-size: 64px 64px;
  content: '';
  mask-image: linear-gradient(90deg, transparent, #000 65%);
}

.topbar,
.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.wordmark {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: #f0f7f3;
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.04em;
  text-decoration: none;
}

.wordmark-light {
  color: #9fb6ac;
  font-weight: 400;
}

.mark {
  position: relative;
  display: flex;
  width: 25px;
  height: 25px;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border: 1px solid rgba(176, 218, 196, 0.36);
  border-radius: 8px;
}

.mark i {
  width: 3px;
  border-radius: 4px;
  background: #a4e7b5;
}

.mark i:nth-child(1) { height: 8px; opacity: 0.6; }
.mark i:nth-child(2) { height: 13px; }
.mark i:nth-child(3) { height: 9px; opacity: 0.75; }

.status {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: #adc1b8;
  font-size: 12px;
  letter-spacing: 0.02em;
}

.status-dot,
.eyebrow span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #9ce8a8;
  box-shadow: 0 0 14px rgba(156, 232, 168, 0.7);
}

.hero {
  width: min(100%, 790px);
  margin: auto 0;
  padding: 90px 0 105px;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 27px;
  color: #a8c6b5;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.eyebrow span { width: 6px; height: 6px; }

h1 {
  margin: 0;
  color: #f3f7f3;
  font-size: clamp(52px, 8vw, 96px);
  font-weight: 560;
  letter-spacing: -0.075em;
  line-height: 0.99;
}

h1 span { color: #a0dfad; }

.intro {
  max-width: 440px;
  margin: 27px 0 0;
  color: #afc1b8;
  font-size: clamp(15px, 1.5vw, 17px);
  line-height: 1.8;
}

.hero-line {
  width: min(100%, 470px);
  height: 1px;
  margin: 48px 0 18px;
  background: linear-gradient(90deg, rgba(160, 223, 173, 0.65), rgba(160, 223, 173, 0));
}

.signature {
  margin: 0;
  color: #789187;
  font-size: 11px;
  letter-spacing: 0.035em;
}

.signature span { padding: 0 6px; color: #a0dfad; }

.footer {
  color: #71877d;
  font-size: 10px;
  letter-spacing: 0.04em;
}

.footer-note { color: #94aa9f; }

.glow {
  position: absolute;
  z-index: -1;
  width: 380px;
  height: 380px;
  border: 1px solid rgba(153, 223, 175, 0.07);
  border-radius: 50%;
  pointer-events: none;
}

.glow::before,
.glow::after {
  position: absolute;
  inset: 34px;
  border: 1px solid rgba(153, 223, 175, 0.055);
  border-radius: inherit;
  content: '';
}

.glow::after { inset: 77px; }
.glow-one { top: 24%; right: 3%; }
.glow-two { top: 34%; right: 9%; width: 195px; height: 195px; border-color: rgba(153, 223, 175, 0.09); }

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
  .landing { padding: 24px 23px 20px; }
  .status { font-size: 10px; }
  .hero { padding: 80px 0 90px; }
  h1 { font-size: clamp(48px, 14vw, 72px); }
  .glow-one { top: 23%; right: -260px; }
  .glow-two { top: 36%; right: -80px; }
  .footer { gap: 18px; font-size: 9px; }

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
