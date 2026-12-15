<template>
  <main class="not-found landing">
    <div class="glow glow-one" aria-hidden="true"></div>
    <div class="glow glow-two" aria-hidden="true"></div>

    <header class="topbar">
      <RouterLink class="wordmark" to="/" aria-label="Suomen Meshverkot, etusivu">
        <span class="mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>suomen<span class="wordmark-light">meshverkot</span></span>
      </RouterLink>
      <span class="status"
        ><span class="status-dot" aria-hidden="true"></span>Suomen meshverkot</span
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
      <span>© {{ new Date().getFullYear() }} Suomen Meshverkot</span>
      <span class="footer-note">Yhteisöllistä verkkoa Suomessa</span>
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
    radial-gradient(ellipse at 70% 48%, rgb(12 72 55 / 22%), transparent 43%),
    linear-gradient(135deg, #071714 0%, #091d19 53%, #071512 100%);
}

.landing::before {
  position: absolute;
  z-index: -1;
  inset: 0;
  background-image:
    linear-gradient(rgb(196 232 214 / 2.5%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(196 232 214 / 2.5%) 1px, transparent 1px);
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
  border: 1px solid rgb(176 218 196 / 36%);
  border-radius: 8px;
}

.mark i {
  width: 3px;
  border-radius: 4px;
  background: #a4e7b5;
}
.mark i:nth-child(1) {
  height: 8px;
  opacity: 0.6;
}
.mark i:nth-child(2) {
  height: 13px;
}
.mark i:nth-child(3) {
  height: 9px;
  opacity: 0.75;
}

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
  box-shadow: 0 0 14px rgb(156 232 168 / 70%);
}

.hero {
  position: relative;
  z-index: 1;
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

.eyebrow span {
  width: 6px;
  height: 6px;
}

.hero h1 {
  margin: 0;
  color: #f3f7f3;
  font-size: clamp(88px, 16vw, 172px);
  font-weight: 560;
  letter-spacing: -0.075em;
  line-height: 0.99;
}

.hero h1 span {
  color: #a0dfad;
}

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
  background: linear-gradient(90deg, rgb(160 223 173 / 65%), rgb(160 223 173 / 0%));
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

.footer {
  color: #71877d;
  font-size: 10px;
  letter-spacing: 0.04em;
}

.footer-note {
  color: #94aa9f;
}

.glow {
  position: absolute;
  z-index: -1;
  width: 380px;
  height: 380px;
  border: 1px solid rgb(153 223 175 / 7%);
  border-radius: 50%;
  pointer-events: none;
}

.glow::before,
.glow::after {
  position: absolute;
  inset: 34px;
  border: 1px solid rgb(153 223 175 / 5.5%);
  border-radius: inherit;
  content: '';
}

.glow::after {
  inset: 77px;
}
.glow-one {
  top: 24%;
  right: 3%;
}
.glow-two {
  top: 34%;
  right: 9%;
  width: 195px;
  height: 195px;
  border-color: rgb(153 223 175 / 9%);
}

@media (max-width: 600px) {
  .landing {
    padding: 24px 23px 20px;
  }
  .status {
    font-size: 10px;
  }
  .hero {
    padding: 80px 0 90px;
  }
  .hero h1 {
    font-size: clamp(88px, 24vw, 144px);
  }
  .glow-one {
    top: 23%;
    right: -260px;
  }
  .glow-two {
    top: 36%;
    right: -80px;
  }
  .footer {
    gap: 18px;
    font-size: 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-link {
    transition: none;
  }
}
</style>
