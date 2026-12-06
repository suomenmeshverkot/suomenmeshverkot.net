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
      <div class="hero-line" aria-hidden="true"><span></span></div>
      <p class="signature">Suomen Meshverkot <span>·</span> Yhteisöllistä verkkoa Suomessa</p>
    </section>

    <footer class="footer">
      <span>© {{ new Date().getFullYear() }} Suomen Meshverkot</span
      ><span class="footer-note">Kiitos kun odotat.</span>
    </footer>
  </main>
</template>
