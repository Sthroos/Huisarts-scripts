// Promedico ASP Helper - LAB4APO automatisch afronden
//
// LAB4APO-berichten zijn nierfunctie-uitslagen die de specialist al heeft gezien en die op grond
// van regionale afspraken naar de huisarts gaan (dossier + apotheek). Promedico zet 'LAB4APO' in
// het O-veld en houdt Afronden uitgeschakeld tot dat veld leeg is. Dit script wist die marker en
// klikt Afronden, uitsluitend als het scherm exact dit scenario is.
//
// Gebaseerd op scripts/lab4apo.js uit Tolgaarde HIS Tools 0.6.0 (David), met toestemming hergebruikt.
// Aanpassing: marker alleen geldig in een zichtbaar labbericht (DisplayMedlab10) en eigen polling.
(function () {
  'use strict';

  const DEBUG = false;
  function dbg(...args) { if (DEBUG) console.log('[LAB4APO]', ...args); }

  if (window.__pmhLab4apo) return;
  window.__pmhLab4apo = true;
  if (location.origin !== 'https://www.promedico-asp.nl') return;

  const PREFIX = 'ProcessBerichtTopView-';
  const LAB_BERICHT = 'DisplayMedlab10';
  const BRIEF_DISPLAYS = ['DisplayMedvry31', 'DisplayMedspe31', 'DisplayMedvri10', 'DisplayMedspe10'];
  const POLL_MS = 500;
  const STABIEL_MS = 300;       // scherm moet zo lang onveranderd zijn vóór we iets doen
  const AFRONDEN_TIMEOUT_MS = 2500;
  const MARKER = 'LAB4APO';

  const byId = id => document.getElementById(id);
  const veld = suffix => byId(PREFIX + suffix);
  const zichtbaar = e => !!e && e.isConnected && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const actief = e => zichtbaar(e) && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && !/\b(?:gwt-Button-disabled|disabled)\b/.test(e.className || '');
  const waarde = e => (e && (e.value ?? e.innerText)) || '';
  const leeg = e => !String(waarde(e)).trim();
  const isNieuwOptie = t => /^(?:<\s*Nieuw\s*>|Nieuw)$/i.test(String(t || '').trim());

  const geprobeerd = new WeakMap();   // O-veld → Set van schermstaten waarvoor al een poging is gedaan
  let lopend = null, stabiel = null, melding = null;

  // Marker in het O-veld én een zichtbaar labbericht (DisplayMedlab10). De bepalingentabel staat
  // niet op het verwerkingsscherm, dus daar kan niet op worden gecontroleerd.
  function isLab4apoBericht(O) {
    return String(O?.value || '').trim() === MARKER && zichtbaar(byId(LAB_BERICHT));
  }

  function isCorrespondentie() {
    return BRIEF_DISPLAYS.some(id => zichtbaar(byId(id))) || zichtbaar(veld('txtOnderwerp'));
  }

  // Geeft de schermcontext terug als exact het LAB4APO-scenario zichtbaar is, anders null.
  function context() {
    if (document.hidden || isCorrespondentie()) return null;
    const O = veld('txtObjectief'), S = veld('txtToelichting'), E = veld('txtEvaluatie'), P = veld('txtPlan');
    const knop = veld('btnAfronden'), terug = veld('btnTerug');
    const patient = byId('PanelPatientDossierBarCore-lblPatientPersonalInfo');
    if (![O, S, E, P, knop, terug, patient].every(zichtbaar)) return null;
    if (!O.matches('textarea,input[type=text]') || O.disabled || O.readOnly) return null;
    if (!/^Afronden$/i.test(String(knop.innerText || knop.value || '').trim())) return null;
    const kop = patient.innerText;
    if (!/\bBSN:\s*\d{8,9}\b/i.test(kop)) return null;

    // Alle overige SOEP- en episodevelden leeg: anders heeft iemand al iets ingevuld.
    if (![S, E, P, veld('txtEpisodeICPC'), veld('txtEvaluatieICPC'), veld('txtEpisodeNaam'), veld('txtEpisodeName')].filter(Boolean).every(leeg)) return null;

    const controls = [...document.querySelectorAll(`input[id^="${PREFIX}"],textarea[id^="${PREFIX}"],select[id^="${PREFIX}"]`)]
      .filter(e => zichtbaar(e) && e !== O && !/^(button|submit|reset)$/i.test(e.type || ''));
    // Geen bestaande episode koppelen of wissen: exact één episodekeuze, staand op <Nieuw>.
    const episode = controls.filter(e => e.tagName === 'SELECT' && isNieuwOptie(e.selectedOptions[0]?.textContent));
    if (episode.length !== 1) return null;
    // Geen extra ingevulde tekstvelden (datum/contactsoort zijn context en mogen gevuld zijn).
    if (controls.some(e => ![S, E, P, episode[0]].includes(e) && !e.disabled && !e.readOnly &&
        e.matches('textarea,input:not([type]),input[type=text]') && !/datum|date|contactsoort/i.test(e.id) && !leeg(e))) return null;
    // Geen aangevinkte keuzes (bijv. een controlevlag).
    if (controls.some(e => e.type === 'checkbox' && e.checked)) return null;

    const bronnen = [...document.querySelectorAll('[id^="DisplayMed"]')].filter(e => zichtbaar(e) && !e.querySelector(`[id^="${PREFIX}"]`));
    const staat = JSON.stringify([location.href, kop, controls.map(e => [e.id, e.value, e.checked]), bronnen.map(e => [e.id, e.innerText])]);
    return { O, knop, terug, patient, controls, bronnen, staat };
  }

  function zelfde(a, b) {
    return !!a && !!b && a.staat === b.staat && a.O === b.O && a.knop === b.knop && a.terug === b.terug && a.patient === b.patient &&
      a.controls.length === b.controls.length && a.controls.every((e, i) => e === b.controls[i]) &&
      a.bronnen.length === b.bronnen.length && a.bronnen.every((e, i) => e === b.bronnen[i]);
  }

  // Native setter + GWT-events, zodat Promedico de wijziging ziet en Afronden activeert.
  function schrijf(el, v) {
    const inputType = v ? 'insertText' : 'deleteContentBackward';
    if (!el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType, data: v || null }))) return false;
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data: v || null }));
    el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Backspace', code: 'Backspace', bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value === v;
  }

  function toon(O, tekst) {
    if (melding?.isConnected && melding.previousElementSibling === O && melding.textContent === tekst) return;
    melding?.remove();
    melding = document.createElement('div');
    melding.id = 'pmh-lab4apo-status';
    melding.setAttribute('role', 'status');
    melding.style.cssText = 'font:12px Arial;color:#80631c;margin:4px 0';
    melding.textContent = tekst;
    O.insertAdjacentElement('afterend', melding);
  }

  // Herstel de marker als het scherm nog hetzelfde is, en meld dat handmatig afronden nodig is.
  function mislukt(p, tekst) {
    const c = context();
    if (zelfde(p.c, c) && c.O.value === '') { schrijf(c.O, p.origineel); toon(c.O, tekst); }
    lopend = null; stabiel = null;
  }

  function tick() {
    const c = context();

    if (lopend) {
      const p = lopend;
      if (p.onderbroken) { mislukt(p, 'LAB4APO niet automatisch afgerond; controleer het bericht.'); return; }
      if (!zelfde(p.c, c) || c.O.value !== '') { lopend = null; stabiel = null; return; }
      if (actief(c.knop)) {
        lopend = null; stabiel = null; melding?.remove();
        dbg('Afronden');
        c.knop.click();
        return;
      }
      if (performance.now() - p.tijd > AFRONDEN_TIMEOUT_MS) mislukt(p, 'LAB4APO: Afronden niet beschikbaar; controleer het bericht.');
      return;
    }

    if (!c || !isLab4apoBericht(c.O) || actief(c.knop)) {
      stabiel = null;
      const O = veld('txtObjectief');
      if (!c && zichtbaar(O) && isLab4apoBericht(O) && !isCorrespondentie()) toon(O, 'LAB4APO: scherm niet volledig herkend; handmatig afronden.');
      else if (!(zichtbaar(O) && isLab4apoBericht(O))) melding?.remove();
      return;
    }
    if (geprobeerd.get(c.O)?.has(c.staat)) return;
    if (!zelfde(stabiel?.c, c)) { stabiel = { c, tijd: performance.now() }; return; }
    if (performance.now() - stabiel.tijd < STABIEL_MS) return;

    const gezien = geprobeerd.get(c.O) || new Set();
    gezien.add(c.staat);
    geprobeerd.set(c.O, gezien);
    const p = { c, origineel: c.O.value, tijd: performance.now(), onderbroken: false };
    lopend = p; stabiel = null;
    try {
      if (!schrijf(c.O, '')) mislukt(p, 'LAB4APO niet gewist; controleer het bericht.');
    } catch {
      mislukt(p, 'LAB4APO niet automatisch verwerkt; controleer het bericht.');
    }
  }

  // Elke echte gebruikersactie tijdens de verwerking breekt de automatische afronding af.
  for (const type of ['pointerdown', 'keydown', 'input', 'change']) {
    document.addEventListener(type, e => { if (lopend && e.isTrusted) lopend.onderbroken = true; }, true);
  }

  // Polling i.p.v. MutationObserver: GWT-navigatie triggert geen betrouwbare DOM-events.
  setInterval(() => { try { tick(); } catch (e) { dbg('tick fout', e); } }, POLL_MS);
})();
