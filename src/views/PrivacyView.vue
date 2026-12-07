<script setup lang="ts">
import { MESH_FINLAND_DISCORD } from '@/links'
</script>

<template>
  <main class="sub-page">
    <div class="sub-inner">
      <header class="sub-top">
        <RouterLink class="sub-back" to="/">← suomenmeshverkot</RouterLink>
      </header>

      <p class="sub-eyebrow">Tietosuoja</p>
      <h1>Nodelappujen tietosuojaseloste</h1>
      <p class="sub-lede">
        Koskee nodelappupalvelua (rekisteröinti, nodesivut ja yhteydenottolomake).
      </p>

      <section class="sub-card">
        <h2>Rekisterinpitäjä</h2>
        <p>
          Suomen Meshverkot -sivuston ylläpito. Yhteydenotot
          <a :href="MESH_FINLAND_DISCORD" target="_blank" rel="noopener">Mesh Finland -Discordin</a>
          kautta.
        </p>
      </section>

      <section class="sub-card">
        <h2>Mitä tietoja tallennetaan ja miksi</h2>
        <ul>
          <li>
            <strong>Noden tiedot</strong> (verkko, ID, nimi, kuvaus, sanallinen sijainti): näytetään
            julkisesti nodesivulla.
          </li>
          <li>
            <strong>Sähköpostiosoitteesi</strong>: vahvistus- ja hallintalinkkejä sekä nodesivun
            kautta lähetettyjen viestien välittämistä varten. Sitä ei näytetä julkisesti eikä
            luovuteta eteenpäin.
          </li>
          <li>
            <strong>Yhteydenottoviestit</strong> välitetään omistajalle sähköpostina, eikä niitä
            tallenneta palvelimelle. Lähettäjän nimi ja sähköposti näkyvät omistajalle, jotta hän
            voi vastata.
          </li>
          <li>
            IP-osoitteita käytetään vain hetkellisesti muistissa väärinkäytösten rajoittamiseen,
            eikä niitä tallenneta.
          </li>
        </ul>
        <p>Käsittelyn peruste on suostumuksesi, jonka annat rekisteröityessäsi.</p>
      </section>

      <section class="sub-card">
        <h2>Säilytys ja poistaminen</h2>
        <p>
          Tiedot säilyvät, kunnes poistat noden. Vahvistamattomat rekisteröinnit poistetaan
          automaattisesti 48 tunnin kuluttua. Voit muokata tai poistaa tietosi milloin tahansa
          hallintalinkillä; uuden linkin saat <RouterLink to="/lappu">lappusivulta</RouterLink>.
        </p>
        <p>
          Sähköpostit lähetetään sähköpostipalvelun kautta, joka käsittelee viestit niiden
          toimittamiseksi. Sivusto ei käytä seurantaevästeitä eikä kolmannen osapuolen
          captcha-palveluita.
        </p>
      </section>
    </div>
  </main>
</template>

<style scoped>
ul {
  margin: 0 0 12px;
  padding-left: 20px;
  line-height: 1.65;
}
li + li {
  margin-top: 8px;
}
</style>
