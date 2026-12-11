# Smoke-test checklist — vóór elke release

Uit te voeren tegen een test-Promedico-omgeving, per
release, vóór het triggeren van de CI-release-workflow. Vink af, noteer
afwijkingen onderaan.

## agendaMenu — Agenda Menu Items
- [ ] Berichten/E-consult/Recept-item verschijnt in het agenda-menu
- [ ] Klik opent het juiste scherm

## autoDelete — Auto-delete Berichten
- [ ] Spam-bericht wordt automatisch verwijderd
- [ ] Niet-spam-bericht blijft staan

## autoCheckMedovd — Auto-check MEDOVD & Auto-download
- [ ] MEDOVD-check triggert op uitschrijfpagina
- [ ] Download start correct

## briefVerwerker — Verwerk brieven
- [ ] Preview-balk toont geëxtraheerde SOEP/ICPC-velden
- [ ] "Annuleren" doet geen schrijfactie
- [ ] "Voer in" schrijft de juiste velden
- [ ] HAP-brief met lege velden: automatisch ingevuld (onderwerp `HAP - <E>`, S met `HAP - `, O/E/P, ICPC), groene balk zichtbaar
- [ ] Herstel zet alle velden (incl. ICPC-omschrijvingen) terug; na eigen wijziging weigert Herstel
- [ ] HAP-brief met al ingevuld veld: preview i.p.v. automatisch invullen
- [ ] Episode-ICPC en episodenaam alleen bij episode `<Nieuw>`

## lab4apo — LAB4APO automatisch afronden
- [ ] LAB4APO-bericht openen: marker verdwijnt uit O, bericht wordt binnen ~1 s afgerond
- [ ] Labwaarden staan daarna in het dossier; geen lege journaalregel
- [ ] Met tekst in S of een bestaande episode: niets automatisch

## consultCopy — Consult kopiëren
- [ ] Consult wordt gekopieerd met juiste inhoud
- [ ] Datum/tijd van kopie klopt

## contactsoortButtons — Contactsoort Quick Buttons
- [ ] Knoppen verschijnen bij nieuw contact
- [ ] Klik zet juiste contactsoort

## correspondentieUpload — Correspondentie Upload
- [ ] Drag & drop uploadt bestand
- [ ] sessionStorage wordt geleegd na voltooien workflow

## delenWeghalen — Verplaats en Verberg Delen
- [ ] "Delen"-blok correct verborgen in deelcontact

## medicatieSamenvoegen — Dubbele medicatie samenvoegen (testpatiënt!)
- [ ] Knop verschijnt op het medicatieoverzicht
- [ ] Overzicht toont alleen middelen met exact dezelfde productnaam, met aantal
- [ ] Uitgevinkt middel wordt niet samengevoegd; aangevinkt wel
- [ ] Andere sterkte/vorm (bijv. 10 mg vs 50 mg) blijft apart

## episodesSamenvoegen — Episodes samenvoegen (testpatiënt!)
- [ ] Knop verschijnt op het episodeoverzicht
- [ ] Per groep is de doelepisode te kiezen
- [ ] Twee groepen achter elkaar worden beide samengevoegd
- [ ] Gekozen doelepisode (omschrijving) blijft over

## econsultTemplates — E-consult Template Responses
- [ ] Sjabloon-knop vult juiste tekst in

## herhaalRecepten — Herhaalrecepten Verwerken
- [ ] Start-knop verschijnt op werklijst
- [ ] Eén recept wordt correct verwerkt (test met 1, niet de hele lijst)
- [ ] Terugkeer naar werklijst werkt na verwerking

## initialenSVeld — Initialen in S-veld
- [ ] Initialen verschijnen automatisch bij openen consult

## inschrijvenMedovd — Inschrijven en MEDOVD Import
- [ ] Huisarts-selectie (voorletters/achternaam) uit instellingen werkt
- [ ] Import voltooit zonder fouten

## medicatieGenoegVoor — Medicatie "Genoeg voor"
- [ ] Leeg veld wordt gevuld met 30 dagen
- [ ] Al-ingevuld veld wordt niet overschreven

## meetwaardenHighlights — Meetwaarden Highlights
- [ ] Highlight verschijnt bij afwijkende meetwaarde

## copyButtons — Copy Phone/Email/BSN/Address
- [ ] Kopieerknop verschijnt bij elk veldtype
- [ ] BSN-knop verschijnt alleen bij geldige elfproef

## lspInstellingen — LSP-instellingen
- [ ] Redirect naar verificatiepagina toont de tooltip-melding
- [ ] LSP aan/uit werkt na verificatie

## pVeldherinnering — P-veld herinneringen
- [ ] COPD-trefwoord triggert herinnering-popup

## promedicoCrash — Snel consulten invoeren
- [ ] (staat default uit — alleen testen als je 'm bewust aanzet)

## soepMeasurements — SOEP Measurements
- [ ] Dagelijkse ID-validatie draait bij eerste meting van de dag
- [ ] **Lengte in cm ingevoerd → als meters opgeslagen in Promedico** (cm/m-fix)
- [ ] Mismatch-scenario: veld grijst uit met waarschuwing (test evt. met tijdelijk fout ID)
- [ ] AF ingevuld → opgeslagen als ADFR en 'AF n/min' in O-veld

## soepSjablonen — SOEP Sjablonen
- [ ] Sjabloon vult juiste SOEP-velden
- [ ] Klachten-sjabloon: S komt direct achter initialen ('AB: …'), ICPC wordt gezet, E-tekst blijft staan
- [ ] Vermoeidheid/Buikpijn: menstruatieregel wel bij vrouw, niet bij man

## tarievenBijwerken — Tarieven bijwerken
- [ ] Knop verschijnt op Onderhoud > Tarieven
- [ ] Verzekeraarkeuze toont alle verzekeraars uit `tarieven/<jaar>.json`
- [ ] Proefrun toont bij codes de huidige Praktijk/CTG-rijen (niet overal "—")
- [ ] Eén code opslaan → nieuwe Praktijk-rij 01-01-jjjj t/m 01-01-jjjj+1; oude rij ongewijzigd
- [ ] Tweede proefrun: die code staat bij "al goed"
- [ ] Valrisico: zonder VALRI → vinkje *Valrisico toevoegen* aan; na opslaan bestaat VALRI (Vektis 12011, niveau Praktijk, geen tarief) en zijn 31457/31467 niet actief
- [ ] Valrisico: met VALRI en 31457/31467 inactief → "Al ingericht"
- [ ] Proefrun met VALRI aanwezig: geen fout over dubbele 12011

## teleqBellen — Bellen via TeleQ
- [ ] 📞-knop verschijnt bij telefoonnummer
- [ ] Klik opent/hergebruikt TeleQ-tab en vult nummer correct in
- [ ] SSO-redirect tijdens het proces hervat correct (nummer niet kwijt)

## verrichtingQuickButtons — Verrichting Quick Buttons
- [ ] Dagelijkse ID-validatie op verrichting-IDs werkt

## znellerFormulieren — ZN formulieren via Zneller.nl
- [ ] Formulier vult correct in vanuit P-tekst
- [ ] Werkt zowel vanaf promedico-asp.nl als zneller.nl

## zorgdomeinQuickMenu — Zorgdomein Quick Menu
- [ ] Menu verschijnt met juiste regio-instellingen
- [ ] Verwijzing opent juiste Zorgdomein-formulier
- [ ] HCR-route (Diagnostiek → Echo) en choose-product-route (regio-instelling) werken beide
- [ ] `tools/zd-id-check.js` in de Zorgdomein-console: `DOOD: 0`
- [ ] Na extensie-update (zonder opnieuw onboarden) gebruikt het menu de nieuwe product-URL's

---

## Algemeen (elke release)
- [ ] `manifest.json` versienummer klopt (chrome/firefox consistent)
- [ ] Extensie laadt zonder console-errors bij page load (DEBUG=true tijdelijk aan om te checken)
- [ ] Master-toggle uit → alle scripts inactief
- [ ] Onboarding-wizard doorlopen op schone install
- [ ] Na update van de extensie + F5: storage-bridge werkt (bijv. Zorgdomein-menu toont instellingen)
- [ ] Console toont geen `Bridge-verzoek geweigerd` bij normaal gebruik (TeleQ, Zneller, Zorgdomein, tarieven, inschrijven, SOEP-sjablonen)
- [ ] `window.promedicoHelper.bellen('0612345678')` vanuit de console wordt geweigerd
- [ ] `node tests/bridge_test.js shared/content.js` en `node tests/zd_refresh_test.js shared/config.js shared/zorgdomein-instellingen.js shared/background.js` slagen; met jsdom ook `tests/lab4apo_test.js` en `tests/hap_test.js`
- [ ] Links naar privacybeleid en support in de store-listings zijn bereikbaar

## Afwijkingen gevonden tijdens deze test-ronde
_(vul in, of verwijder deze sectie als alles slaagt)_
