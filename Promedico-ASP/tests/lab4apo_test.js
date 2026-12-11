// Gebruik (vanuit Promedico-ASP/, eenmalig: npm i --no-save jsdom@24.1.3):
//   node tests/lab4apo_test.js scripts/lab4apo.js
// Synthetische fixture, geen echte patiëntgegevens.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const assert = require('assert');
const SCRIPT = fs.readFileSync(process.argv[2], 'utf8');
const HTML = `<div id="PanelPatientDossierBarCore-lblPatientPersonalInfo">Test BSN: 000000000</div>
<div id="DisplayMedlab10"><table><tr><td id="DisplayMedlab10-txtOnderwerp">Lab</td></tr></table></div>
<select id="ProcessBerichtTopView-episode"><option>&lt;Nieuw&gt;</option><option>Bestaande episode</option></select>
<input id="ProcessBerichtTopView-txtEpisodeICPC"><textarea id="ProcessBerichtTopView-txtToelichting"></textarea>
<textarea id="ProcessBerichtTopView-txtObjectief">LAB4APO</textarea><input id="ProcessBerichtTopView-txtEvaluatie">
<input id="ProcessBerichtTopView-txtEvaluatieICPC"><textarea id="ProcessBerichtTopView-txtPlan"></textarea>
<button id="ProcessBerichtTopView-btnTerug">Terug</button><button id="ProcessBerichtTopView-btnAfronden" disabled>Afronden</button>`;

async function scenario(naam, wijziging, verwacht, wachtMs = 2200) {
  const dom = new JSDOM(`<body>${HTML}</body>`, { url: 'https://www.promedico-asp.nl/promedico/index.html', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window, d = w.document;
  w.Element.prototype.getClientRects = function () { return this.isConnected ? [{}] : []; };
  Object.defineProperty(w.HTMLElement.prototype, 'innerText', { get() { return this.textContent; } });
  const O = d.getElementById('ProcessBerichtTopView-txtObjectief'), knop = d.getElementById('ProcessBerichtTopView-btnAfronden');
  let clicks = 0; knop.addEventListener('click', () => clicks++);
  O.addEventListener('input', () => { knop.disabled = O.value !== ''; });   // gedrag Promedico
  if (wijziging) wijziging(d, w);
  w.eval(SCRIPT);
  await new Promise(r => setTimeout(r, wachtMs));
  assert.equal(clicks, verwacht.clicks, naam + ': clicks');
  assert.equal(O.value, verwacht.O, naam + ': O-veld');
  w.close();
  console.log('ok -', naam);
}

(async () => {
  await scenario('standaard LAB4APO wordt afgerond', null, { clicks: 1, O: '' });
  await scenario('S-veld gevuld', d => d.getElementById('ProcessBerichtTopView-txtToelichting').value = 'x', { clicks: 0, O: 'LAB4APO' });
  await scenario('bestaande episode gekozen', d => d.querySelector('select').selectedIndex = 1, { clicks: 0, O: 'LAB4APO' });
  await scenario('geen labbericht (DisplayMedlab10 ontbreekt)', d => d.getElementById('DisplayMedlab10').remove(), { clicks: 0, O: 'LAB4APO' });
  await scenario('extra tekst in O', d => d.getElementById('ProcessBerichtTopView-txtObjectief').value = 'LAB4APO\nExtra', { clicks: 0, O: 'LAB4APO\nExtra' });
  await scenario('correspondentiescherm', d => d.body.insertAdjacentHTML('beforeend', '<input id="ProcessBerichtTopView-txtOnderwerp">'), { clicks: 0, O: 'LAB4APO' });
  await scenario('geen BSN in kop', d => d.getElementById('PanelPatientDossierBarCore-lblPatientPersonalInfo').textContent = 'Test', { clicks: 0, O: 'LAB4APO' });
  await scenario('Afronden wordt niet actief → marker terug', (d, w) => {
    const O = d.getElementById('ProcessBerichtTopView-txtObjectief');
    O.addEventListener('input', e => e.stopImmediatePropagation(), true);
  }, { clicks: 0, O: 'LAB4APO' }, 4000);
  console.log('LAB4APO: alle scenario\'s geslaagd');
})().catch(e => { console.error(e.message); process.exit(1); });
