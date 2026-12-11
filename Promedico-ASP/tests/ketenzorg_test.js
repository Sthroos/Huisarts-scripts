// Gebruik (vanuit Promedico-ASP/, met jsdom): node tests/ketenzorg_test.js scripts/ketenzorg-highlights.js
// Synthetische meetwaardetabel, geen patiëntgegevens.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const assert = require('assert');
const SCRIPT = fs.readFileSync(process.argv[2], 'utf8');
const RIJEN = ['Systolische bloeddruk', 'Systolische bloeddruk streefwaarde', 'Systolische bloeddruk (thuismeting)', 'Diastolische bloeddruk (thuismeting)',
  'Diastolische bloeddruk', 'gemiddelde syst. bloeddruk (24-u meting)', 'gem.diast.bloeddruk (5-7 dg thuismeting)', 'gemid. syst. bloeddruk (30 min.meting)',
  'Mate van dyspneu (MRC-schaal)', 'Hoe vaak kortademig in rust (CCQ1)', 'Inhalatietechniek', 'Aanwijzingen kwetsbaarheid (ouderenzorg)', 'Gewicht'];

async function run(leeftijd) {
  const dom = new JSDOM(`<body><div id="PanelPatientDossierBarCore-lblPatientPersonalInfo">Test (${leeftijd})</div><table>${RIJEN.map(r => `<tr><td valign="top">${r}</td></tr>`).join('')}</table></body>`, { runScripts: 'outside-only' });
  const w = dom.window;
  Object.defineProperty(w.HTMLElement.prototype, 'innerText', { get() { return this.textContent; } });
  w.eval(SCRIPT);
  await new Promise(r => setTimeout(r, 2300));   // twee intervalrondes: ook idempotentie
  const uit = [...w.document.querySelectorAll('td')].map(td => ({ html: td.innerHTML, kleur: td.style.color }));
  w.close();
  return uit;
}

(async () => {
  const r = await run(80);
  const ORANJE = 'rgb(217, 119, 6)';
  const verwacht = [
    ['Systolische bloeddruk (Vereist voor ketenzorg)', 'red'],
    ['Systolische bloeddruk streefwaarde', ''],
    ['Systolische bloeddruk (thuismeting) (telt ook mee)', ORANJE],
    ['Diastolische bloeddruk (thuismeting) (telt ook mee)', ORANJE],
    ['Diastolische bloeddruk (Vereist voor ketenzorg)', 'red'],
    ['gemiddelde syst. bloeddruk (24-u meting) (telt ook mee 2027)', ORANJE],
    ['gem.diast.bloeddruk (5-7 dg thuismeting) (telt ook mee 2027)', ORANJE],
    ['gemid. syst. bloeddruk (30 min.meting) (telt ook mee 2027)', ORANJE],
    ['Mate van dyspneu (MRC-schaal)<br>(MRC of CCQ telt voor variabele beloning 2027)', 'red'],
    ['Hoe vaak kortademig in rust (CCQ1)<br>(CCQ of MRC telt voor variabele beloning 2027)', 'red'],
    ['Inhalatietechniek (Vereist voor ketenzorg)<br>(Inhalatiecheck telt voor variabele beloning 2027; vergeet CCQ of MRC niet)', 'red'],
    ['Aanwijzingen kwetsbaarheid (ouderenzorg)<br>Zet ICPC A49.01 of A05 in episode lijst als patient kwetsbaar is.', 'red'],
    ['Gewicht', ''],
  ];
  verwacht.forEach(([html, kleur], i) => { assert.equal(r[i].html, html, RIJEN[i]); assert.equal(r[i].kleur, kleur, RIJEN[i] + ' kleur'); });
  const jong = await run(60);
  assert.equal(jong[11].html, 'Aanwijzingen kwetsbaarheid (ouderenzorg)'); assert.equal(jong[11].kleur, '');
  console.log('Ketenzorg: alle regels (incl. 2027) geslaagd');
})().catch(e => { console.error(e.message); process.exit(1); });
