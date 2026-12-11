// Gebruik (vanuit Promedico-ASP/, eenmalig: npm i --no-save jsdom@24.1.3):
//   node tests/hap_test.js scripts/brief-verwerker.js
// Synthetische HAP-brief, geen echte patiëntgegevens.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const assert = require('assert');
const SCRIPT = fs.readFileSync(process.argv[2], 'utf8');
const HAP = `(S) Klacht/beloop: Fictieve hoest sinds 3 dagen.
Medicatie: -
(S Arts) Geen koorts.
(O) Longen schoon.
(E) Acute bronchitis
(E icpc) R78
(P) Uitleg, terug bij koorts.
Verrichting: C`;
const velden = ['Onderwerp', 'Toelichting', 'Objectief', 'Evaluatie', 'EvaluatieICPC', 'EvaluatieIcpcOmschrijving', 'Plan', 'EpisodeICPC', 'EpisodeIcpcOmschrijving', 'NieuweEpisodeNaam']
  .map(v => `<${/Toelichting|Objectief|Plan/.test(v) ? 'textarea' : 'input'} id="ProcessBerichtTopView-txt${v}">${/Toelichting|Objectief|Plan/.test(v) ? '</textarea>' : ''}`).join('');

async function pagina({ tekst = HAP, episode = 0, vooraf = {} } = {}) {
  const dom = new JSDOM(`<body><div id="DisplayMedvry31"><pre id="DisplayMedvry31-txtTekst"></pre><span id="DisplayMedvry31-txtAfzender">Huisartsenpost Test</span></div>
    <select id="ProcessBerichtTopView-comboEpisoden"><option>&lt;Nieuw&gt;</option><option>Bestaande episode</option></select>${velden}
    <button id="ProcessBerichtTopView-btnAfdrukken">Afdrukken</button><button id="ProcessBerichtTopView-btnTerug">Terug</button></body>`,
    { url: 'https://www.promedico-asp.nl/promedico/index.html', runScripts: 'outside-only' });
  const w = dom.window, d = w.document;
  Object.defineProperty(w.HTMLElement.prototype, 'innerText', { get() { return this.textContent; } });
  d.getElementById('DisplayMedvry31-txtTekst').textContent = tekst;
  d.getElementById('ProcessBerichtTopView-comboEpisoden').selectedIndex = episode;
  for (const [k, v] of Object.entries(vooraf)) d.getElementById('ProcessBerichtTopView-txt' + k).value = v;
  w.setChanged = () => { w.changed = true; };
  w.eval(SCRIPT);
  await new Promise(r => setTimeout(r, 100));   // init draait na DOMContentLoaded
  return { w, d, v: k => d.getElementById('ProcessBerichtTopView-txt' + k).value };
}

(async () => {
let p = await pagina();
assert.equal(p.v('Onderwerp'), 'HAP - Acute bronchitis');
assert.equal(p.v('Toelichting'), 'HAP - Fictieve hoest sinds 3 dagen. Geen koorts.');
assert.equal(p.v('Objectief'), 'Longen schoon.');
assert.equal(p.v('Evaluatie'), 'Acute bronchitis');
assert.equal(p.v('EvaluatieICPC'), 'R78');
assert.equal(p.v('Plan'), 'Uitleg, terug bij koorts.');
assert.equal(p.v('EpisodeICPC'), 'R78');
assert.equal(p.v('NieuweEpisodeNaam'), 'Acute bronchitis');
assert(p.w.changed, 'setChanged aangeroepen');
assert(p.d.getElementById('pmh-brief-preview').textContent.includes('automatisch ingevuld'));
console.log('ok - automatisch ingevuld bij lege velden');

[...p.d.querySelectorAll('#pmh-brief-preview button')].find(b => b.textContent.includes('Herstel')).click();
['Onderwerp', 'Toelichting', 'Objectief', 'Evaluatie', 'EvaluatieICPC', 'Plan', 'EpisodeICPC', 'NieuweEpisodeNaam'].forEach(k => assert.equal(p.v(k), '', 'herstel ' + k));
console.log('ok - herstel zet alles terug');

p = await pagina();
p.d.getElementById('ProcessBerichtTopView-txtPlan').value = 'Zelf aangepast';
[...p.d.querySelectorAll('#pmh-brief-preview button')].find(b => b.textContent.includes('Herstel')).click();
assert.equal(p.v('Plan'), 'Zelf aangepast'); assert.equal(p.v('Onderwerp'), 'HAP - Acute bronchitis');
console.log('ok - geen herstel na eigen wijziging');

p = await pagina({ vooraf: { Onderwerp: 'VRIJ: Huisartsenpost Test' } });
assert.equal(p.v('Onderwerp'), 'HAP - Acute bronchitis');
console.log('ok - voorgevuld Huisartsenpost-onderwerp telt als leeg');

p = await pagina({ vooraf: { Plan: 'Bestaande tekst' } });
assert.equal(p.v('Plan'), 'Bestaande tekst'); assert.equal(p.v('Toelichting'), '');
assert(p.d.getElementById('pmh-brief-preview').textContent.includes('controleer de extractie'));
console.log('ok - bij ingevuld veld: preview i.p.v. automatisch');

p = await pagina({ episode: 1 });
assert.equal(p.v('EpisodeICPC'), ''); assert.equal(p.v('NieuweEpisodeNaam'), ''); assert.equal(p.v('EvaluatieICPC'), 'R78');
assert(p.d.getElementById('pmh-brief-preview').textContent.includes('Bestaande episode'));
console.log('ok - bestaande episode niet aangeraakt');

p = await pagina({ tekst: HAP.replace('(E icpc) R78', '(E icpc) R78\n(E) Tweede\n(E icpc) R74') });
assert.equal(p.v('EvaluatieICPC'), ''); assert.equal(p.v('NieuweEpisodeNaam'), '');
console.log('ok - meerdere E/ICPC: geen ICPC of episodenaam');

p = await pagina({ tekst: 'Gewone vrije brief zonder structuur, Geachte collega.' });
assert.equal(p.v('Toelichting'), ''); assert(p.d.getElementById('pmh-brief-preview'));
console.log('ok - geen HAP: bestaande preview');
console.log('HAP: alle tests geslaagd');
})().catch(e => { console.error(e.message); process.exit(1); });
