# Promedico ASP Helper

Browserextensie die Promedico ASP uitbreidt met handige automatiseringen voor huisartspraktijken. Beschikbaar voor Firefox, Chrome en Edge.

---

## Installatie voor eindgebruikers

### Firefox
1. Ga naar [Firefox Browser Add-ons](https://addons.mozilla.org) en zoek op **Promedico ASP Helper**
2. Klik op **Toevoegen aan Firefox**

### Chrome
1. Ga naar de [Chrome Web Store](https://chromewebstore.google.com) en zoek op **Promedico ASP Helper**
2. Klik op **Toevoegen aan Chrome**

### Edge
1. Ga naar [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com) en zoek op **Promedico ASP Helper**
2. Klik op **Ophalen**

> **Let op:** Na een update wordt de extensie automatisch bijgewerkt via de betreffende store.

---

## Ontwikkelaars / testversie (Firefox)

Voor ontwikkelaars of vroege testers is er een aparte **unlisted dev-versie** voor Firefox met de nieuwste wijzigingen, die niet via de officiële store loopt maar automatisch bijgewerkt wordt via GitHub.

1. Download `Promedico-Helper-Dev.xpi` uit deze repository
2. Open Firefox → `about:addons` → tandwiel-icoon → **Installeer add-on uit bestand**
3. Selecteer het gedownloade `.xpi` bestand

> **Let op:** De dev-versie kan onstabiele of experimentele functies bevatten. Updates worden automatisch aangeboden zodra een nieuwe versie op GitHub staat.

---

## Scripts

De extensie bevat de volgende scripts, elk afzonderlijk aan/uit te zetten via de popup:

| Script | Omschrijving |
|--------|-------------|
| Agenda Menu Items | Snelkoppelingen in het agendamenu (Berichten, E-consult, Recept) |
| Auto-delete Berichten | Automatisch verwijderen van verwerkte spamberichten |
| Auto-check MEDOVD & Auto-download | Automatisch controleren en downloaden van MEDOVD dossiers |
| Brieven Verwerken | Extraheert SOEP-velden automatisch uit binnenkomende brieven (HAP, specialisten, paramedici) |
| Consult Kopiëren | Kopieer één of meerdere consulten uit het journaal als opgemaakte tekst |
| Contactsoort Quick Buttons | Snelknoppen voor contactsoort bij consulten |
| Correspondentie Upload | Drag & drop bestanden uploaden naar correspondentie |
| Dubbele medicatie samenvoegen | Voegt dubbele medicatieregels van de geopende patiënt samen via Promedico's samenvoegscherm; per middel te kiezen |
| Verplaats en Verberg Delen | UI-aanpassingen voor de delenweergave |
| E-consult Template Responses | Vaste antwoordteksten voor e-consulten |
| Episodes samenvoegen (zelfde ICPC) | Voegt episodes met dezelfde ICPC-code samen; per groep kiezen welke episode overblijft |
| Herhaalrecepten Verwerken | Automatisering van herhaalrecepten workflow (vult ook *Genoeg voor* in met 30 dagen als leeg) |
| Initialen in S-veld | Plaatst automatisch je initialen in het S-veld bij het openen van een consult |
| Inschrijven en MEDOVD Import | Favorieten menu + inschrijven/MEDOVD automatisering |
| Meetwaarden Highlights (2 regels) | Twee-regelweergave bij meetwaarden in ketenzorg |
| Copy Phone, Email, BSN, Address | Kopieerknopjes voor patiëntgegevens |
| LSP-instellingen | Snelle toegang tot LSP-instellingen |
| P veld herinneringen | Automatische herinnering popup bij teksten in het P-veld |
| Snel Consulten Invoeren | Snel consultteksten terugplaatsen en invoeren na een crash of na offline werken |
| SOEP Measurements | Meetwaarden (gewicht, RR, pols, temp, etc.) invoeren vanuit SOEP |
| SOEP Sjablonen | Sjablonen voor SOEP-notities |
| Tarieven bijwerken (jaarlijks) | Zet de Praktijk-tarieven in Onderhoud > Tarieven over naar het nieuwe jaar, met proefrun vooraf (ZK, Menzis, VGZ, CZ) |
| Verrichting Quick Buttons | Snel verrichtingen toevoegen via knoppen op het declaratiescherm |
| Zneller Formulieren | Directe formulierenintegratie met Zneller.nl vanuit de P-regel |
| Zorgdomein Quick Menu | Snelmenu voor Zorgdomein verwijzingen |

---

## Mappenstructuur (voor ontwikkelaars / build log referentie)

```
Promedico-ASP/
├── shared/                      # Gedeelde bestanden (voor alle browsers)
│   ├── config.js                # Scriptconfiguratie (welke scripts, URL-patronen)
│   ├── popup.html               # Popup UI
│   ├── popup.js                 # Popup logica
│   ├── background.js            # Service worker / achtergrondscript
│   ├── storage-bridge-client.js # Cross-browser storage abstractie
│   ├── onboarding.html          # Onboarding wizard UI
│   ├── onboarding.js            # Onboarding logica
│   ├── profiles.js              # Gebruikersprofielen
│   ├── zorgdomein-instellingen.js # Zorginstellingen voor Zorgdomein menu
│   └── icons/
├── firefox/                     # Firefox MV2 specifiek
│   ├── manifest.json
│   ├── content.js
│   ├── storage-bridge-client.js
│   └── updates.json             # Auto-update manifest voor unlisted versie
├── chrome/                      # Chrome/Edge MV3 specifiek
│   ├── manifest.json
│   ├── content.js
│   └── storage-bridge-client.js
├── scripts/                     # Alle userscripts (gedeeld voor alle browsers)
│   └── *.js
├── tarieven/                    # Tarievenbestanden per jaar voor 'Tarieven bijwerken'
│   └── <jaar>.json
├── dist/                        # Gegenereerd door build.sh, niet committen
├── build.sh                     # Bouwt Firefox en Chrome distributies
├── release.sh                   # Versie bumpen, signen, stores uploaden, GitHub push
└── .env                         # API credentials (nooit committen!)
```

---

## Ontwikkelomgeving opzetten

### Vereisten

```bash
# Node.js (voor web-ext)
# Installeer web-ext globaal
npm install -g web-ext
```

### Lokaal testen

**Firefox:**
```bash
cd Promedico-ASP
./build.sh firefox-dev
# Installeer dist/firefox-dev.zip in Firefox Developer Edition:
# about:debugging → Tandwiel icon → Tijdelijke extensie laden → dist/firefox-dev.zip
```

> De dev-build heeft hetzelfde extensie-ID als de storeversie (zie `build.sh`). Test daarom in een apart profiel (Developer Edition) en herlaad Promedico met **F5** na elke nieuwe build; anders reageert de storage-bridge niet (time-out).

**Chrome/Edge:**
```bash
./build.sh chrome
# Laad dist/chrome/ als unpacked extensie:
# chrome://extensions → Ontwikkelaarsmodus aan → Uitgepakte extensie laden → dist/chrome/
```

### Werken aan scripts

Scripts staan in `scripts/`. Elk script heeft een vermelding in `shared/config.js`:

```js
{
  id: 'mijnScript',
  name: 'Mijn Script',
  description: 'Wat het doet',
  enabled: false,              // nieuwe schrijfscripts standaard uit
  riskLevel: 'write',          // of 'ui' / 'read' (icoon in de popup)
  scriptFile: 'scripts/mijn-script.js',
  urlPatterns: ['https://www.promedico-asp.nl/promedico/*']
},
```

Schrijfscripts staan standaard uit. Heeft de gebruiker in de onboarding *uitgebreide functionaliteit* aangezet (`uitgebreidIngeschakeld`), dan zet `background.js` een nieuw schrijfscript bij de update automatisch aan.

Alle scripts worden als `<script>`-tag in de pagina geïnjecteerd (zie `Architecture.md`). Een script dat alleen in het hoofdvenster moet draaien, begint met `if (window !== window.top) return;`. Gebruik geen `document.currentScript`: Firefox geeft daar `null` voor scripts die een extensie invoegt.

Na een wijziging: `./build.sh all` en herlaad de extensie in de browser.

---

## Release uitbrengen

Er zijn twee manieren; beide doen hetzelfde.

**A. GitHub Actions (voorkeur):** *Actions → Release → Run workflow*, vul versie en release notes in. De credentials staan als secrets in de environment `release` (zie `Maintainers.md`).

**B. Lokaal met `release.sh`:** vereist een `.env` in `Promedico-ASP/` (nooit committen). Zet waarden tussen enkele aanhalingstekens, zodat tekens als `;` of `&` in sleutels de shell niet breken:

```bash
AMO_API_KEY='user:12345:678'
AMO_API_SECRET='…'
EDGE_CLIENT_ID='…'
EDGE_API_KEY='…'            # verloopt na ~90 dagen
EDGE_PRODUCT_ID='…'
CHROME_CLIENT_ID='…apps.googleusercontent.com'
CHROME_CLIENT_SECRET='…'
CHROME_REFRESH_TOKEN='…'    # zie hieronder
CHROME_PUBLISHER_ID='…'
CHROME_EXTENSION_ID='…'
```

```bash
cd Promedico-ASP
./release.sh 2.6.0 "Beschrijving van de wijzigingen"
```

Het script controleert eerst de credentials (ongeldig = die store wordt overgeslagen) en vraagt dan om bevestiging. Daarna:
1. Versienummer bijwerken in beide manifests en `./build.sh all` (listed Firefox krijgt automatisch +1 patch)
2. Firefox unlisted signeren via AMO en `updates.json` bijwerken
3. Chrome en Edge uploaden en publiceren via hun API's
4. Committen en pushen naar GitHub

**Na de release:**
- **Firefox listed:** upload `dist/firefox.zip` handmatig op [addons.mozilla.org/developers](https://addons.mozilla.org/nl/developers/).
- **Chrome:** review duurt vaak 7+ dagen. Weigert de store het publiceren (`INVALID_ITEM_METADATA`), controleer dan in het [Developer Dashboard](https://chrome.google.com/webstore/devconsole) de privacy-vragen en of de links naar privacybeleid en support bereikbaar zijn. Gebruik:
  - Privacybeleid: `https://github.com/Sthroos/Huisarts-scripts/blob/main/Promedico-ASP/chrome/Privacy.md`
  - Support: `https://github.com/Sthroos/Huisarts-scripts/issues`
- Laat gebruikers weten dat ze Promedico na de update één keer herladen (F5).

**Credentials vernieuwen:**
- **Edge:** [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge) → Publish API → *Create API credentials*.
- **Chrome:** zet het OAuth-toestemmingsscherm in Google Cloud op **In production** (in *Testing* verlopen refresh tokens na 7 dagen). Nieuwe refresh token via de [OAuth Playground](https://developers.google.com/oauthplayground): eigen client-ID/secret, scope `https://www.googleapis.com/auth/chromewebstore`.
- Werk na vernieuwen zowel `.env` als de GitHub-secrets bij.

### Jaarlijks: tarievenbestand

Voor *Tarieven bijwerken* hoort er vóór de jaarwisseling een `tarieven/<jaar>.json` te zijn (NZa-tariefbeschikking + tarievenlijsten van ZK, Menzis, VGZ, CZ). Voeg het nieuwe jaar toe, verwijder het oudste en breng een release uit.

---

## Bijdragen

Wijzigingen in gedeelde bestanden (`shared/`, `scripts/`) werken automatisch voor beide browsers. Browser-specifieke fixes gaan in `firefox/` of `chrome/`.

```bash
# Wijziging maken
# Testen met ./build.sh all
# Dan committen vanuit Huisarts-scripts/ (repo root):
cd ..
git add .
git commit -m "Beschrijving"
git push origin main
```
