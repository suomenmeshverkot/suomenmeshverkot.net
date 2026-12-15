---
title: Meshtastic
description: Suomen Meshverkkojen Meshtastic-verkon suositellut radio- ja kanava-asetukset.
useAnchors: true
draft: true
---

# Meshtastic

## Mikä Meshtastic on?

Meshtastic on avoimen lähdekoodin viestintäjärjestelmä, jossa laitteet välittävät viestejä toisilleen LoRa-radion avulla. Verkko toimii ilman matkapuhelinverkkoa ja internetiä; puhelinta käytetään tavallisesti laitteen hallintaan ja viestien kirjoittamiseen.

## LoRa-radioasetukset

Suositeltu yhteinen radioprofiili Suomessa on **EdgeFastLow (EFL)**. Yhteinen profiili mahdollistaa muiden laitteiden kuulemisen.

- Käytä esiasetusta (Use Preset): pois päältä
- Kaistanleveys (Bandwith): 62
- Levennyskerroin (Spread Factor): 8
- Koodausnopeus (Coding Rate): 8
- Taajuuspaikka (Frequency Slot): 1
- Hyppyjen määrä (Hop Limit): 7 (suositus)

Helsingin alueella on edelleen käytössä myös **LongFast**. Sen kantama ja hitaampi tiedonsiirto eivät palvele verkkoa yhtä hyvin tässä käytössä. Suosittelemme vaihtamaan EFL-profiiliin, jotta laitteet toimivat yhteensopivasti muun Suomen verkon kanssa.

## Kanava-asetukset

Kanavan asetukset määrittävät, millä kanavalla viestit näkyvät ja millä avaimella ne salataan. Valitse alueellasi käytössä oleva kanava ja syötä avain täsmälleen annettuna.

### EdgeFastLow

- Kanavan nimi: **EdgeFastLow**
- Kanava-avain: **`AQ==`**
- Älä käytä tätä kanavaa automaattisten bottiviestien lähettämiseen.

### LongFast

Käytä **LongFast**-kanavaa alueilla, joilla LongFast radioasetus on käytössä.

- Kanavan nimi: **LongFast**
- Kanava-avain: **`AQ==`**
- Älä käytä tätä kanavaa automaattisten bottiviestien lähettämiseen.

### Tunnetut yhteisökanavat

| Kanava  | Avain  | Käyttö                       |
| ------- | ------ | ---------------------------- |
| WX      | `WQ==` | Ajantasaiset säätiedot       |
| Traffic | `TQ==` | Liikennetiedot ja hälytykset |

Bottien tulee käyttää kohtuullisen pientä enimmäishyppymäärää. Näin automaattiset viestit eivät leviä turhaan laajalle.
