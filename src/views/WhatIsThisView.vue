<script setup lang="ts">
// Landing page for the standalone label QR: explains to whoever found the device what it is, that
// it's harmless, and what to do. Nothing node-specific is stored; the owner's contact is on the label.
import { computed } from 'vue'
import { COMMUNITY_SITES, MESH_FINLAND_DISCORD } from '@/links'

const props = defineProps<{ network?: string }>()

const NETWORKS: Record<string, string> = { meshtastic: 'Meshtastic', meshcore: 'MeshCore' }
const networkName = computed(() => NETWORKS[props.network?.toLowerCase() ?? ''])
const site = computed(() => COMMUNITY_SITES.find((s) => s.protocol === networkName.value))
</script>

<template>
  <main class="sub-page">
    <div class="sub-inner">
      <header class="sub-top">
        <RouterLink class="sub-back" to="/">← suomenmeshverkot</RouterLink>
      </header>

      <p class="sub-eyebrow">Löysitkö tämän laitteen?</p>
      <h1>Harmiton radiolaite yhteisön mesh-verkossa</h1>
      <p class="sub-lede">
        Laite, josta skannasit koodin, on
        <template v-if="networkName"
          ><strong>{{ networkName }}</strong
          >-verkon</template
        ><template v-else>mesh-verkon</template>
        radionode. Se välittää lyhyitä tekstiviestejä muiden vastaavien laitteiden välillä ilman
        matkapuhelinverkkoa tai internetiä. Laitteen on asentanut vapaaehtoinen harrastaja.
      </p>

      <section class="sub-card">
        <h2>Onko se vaarallinen?</h2>
        <ul>
          <li>
            Ei. Se on pienitehoinen LoRa-radio, joka käyttää luvasta vapaata 868 MHz:n
            taajuusaluetta – samaa, jota käyttävät esimerkiksi älykodin anturit ja kauko-ohjaimet.
            Lähetysteho on pienempi kuin matkapuhelimella.
          </li>
          <li>Siinä ei ole kameraa eikä mikrofonia, eikä se kerää tietoja ympäristöstään.</li>
          <li>Virta tulee yleensä pienestä aurinkopaneelista ja akusta tai USB-laturista.</li>
        </ul>
      </section>

      <section class="sub-card">
        <h2>Mitä minun pitäisi tehdä?</h2>
        <p>
          Ei mitään – anna laitteen olla paikallaan. Jokainen node laajentaa verkkoa, jonka kautta
          viestit kulkevat myös silloin, kun muut yhteydet eivät toimi.
        </p>
        <p>
          Jos laite on sinun kiinteistölläsi ilman lupaa, se on vaurioitunut tai siitä on haittaa,
          ota yhteyttä omistajaan <strong>lapussa näkyvällä sähköpostiosoitteella</strong>. Älä avaa
          laitetta.
        </p>
      </section>

      <section class="sub-card">
        <h2>Mikä mesh-verkko on?</h2>
        <p>
          Mesh-verkossa jokainen laite välittää viestejä eteenpäin, joten viesti voi kulkea kymmeniä
          kilometrejä hyppien nodelta toiselle. Verkkoa rakentavat ja ylläpitävät harrastajat ympäri
          Suomea. Kuka tahansa voi liittyä mukaan omalla laitteellaan.
        </p>
        <div class="sub-actions">
          <RouterLink class="sub-btn" to="/">Lue lisää Suomen mesh-verkoista</RouterLink>
          <a
            v-if="site"
            class="sub-btn secondary"
            :href="site.href"
            target="_blank"
            rel="noopener"
            >{{ site.label }}</a
          >
          <a class="sub-btn secondary" :href="MESH_FINLAND_DISCORD" target="_blank" rel="noopener"
            >Mesh Finland -Discord</a
          >
        </div>
      </section>

      <section class="sub-card" lang="en">
        <h2>In English</h2>
        <p>
          This is a harmless, low-power LoRa radio node in a community
          <template v-if="networkName">{{ networkName }} </template>mesh network. It relays short
          text messages between similar devices without the mobile network or the internet. It has
          no camera or microphone and transmits on the licence-free 868 MHz band, at lower power
          than a mobile phone. Please leave it in place. If it is on your property without
          permission, damaged or causing a problem, contact the owner at the email address printed
          on the label.
        </p>
      </section>
    </div>
  </main>
</template>
