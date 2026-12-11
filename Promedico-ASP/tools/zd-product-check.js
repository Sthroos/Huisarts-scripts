// zd-product-check.js — controleert de choose-product-ID's in zorgdomein-instellingen.js
// tegen een Zorgdomein-pagina met zorgaanbieder-kaarten (zoekresultaat of aanbiederpagina).
//
// Gebruik (DevTools-console op www.zorgdomein.nl, ingelogd):
//   1. Scroll de pagina helemaal naar beneden zodat alle kaarten geladen zijn.
//   2. Chrome/Edge: kies in de console-contextkiezer de extensie "Promedico ASP Helper";
//      ZORGDOMEIN_INSTELLINGEN is dan al beschikbaar.
//      Anders (of Firefox): plak eerst de volledige inhoud van shared/zorgdomein-instellingen.js.
//   3. Plak dit script. Het resultaat staat als tabel in de console en als JSON op het klembord.
//
// Leest alleen productnamen en -ID's van de pagina; geen patiëntgegevens. Schrijft niets.
(() => {
  'use strict';

  if (typeof ZORGDOMEIN_INSTELLINGEN === 'undefined' || !Array.isArray(ZORGDOMEIN_INSTELLINGEN)) {
    throw new Error('ZORGDOMEIN_INSTELLINGEN ontbreekt: kies de extensiecontext of plak eerst zorgdomein-instellingen.js.');
  }

  const PRODUCT_PREFIX = 'brand-location-product-';
  const MIN_SCORE = 0.5;

  const normaliseerNaam = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
  // "- samenwerkend in Diamid" e.d. is een organisatie-toevoeging, geen productnaam.
  const SYNONIEMEN = { ha: 'huisartsen' };
  const tokens = s => new Set(String(s).toLowerCase().normalize('NFKD')
    .replace(/\s+-\s+samenwerkend in .*$/, '')
    .split(/[^a-z0-9]+/).filter(t => t.length > 1).map(t => SYNONIEMEN[t] || t));

  // Dice-coëfficiënt: extra woorden aan één kant verlagen de score.
  function score(a, b) {
    const x = tokens(a), y = tokens(b);
    if (!x.size || !y.size) return 0;
    const gedeeld = [...x].filter(t => y.has(t)).length;
    return 2 * gedeeld / (x.size + y.size);
  }

  function productId(url) {
    const m = /\/choose-product\/([^/?#]+)/.exec(url || '');
    return m ? m[1] : null;
  }

  /** @returns {Map<string, {naam: string, producten: {id: string, label: string}[]}>} genormaliseerde naam → kaart */
  function leesPagina() {
    const kaarten = new Map();
    document.querySelectorAll(`[id^="${PRODUCT_PREFIX}"]`).forEach(el => {
      let kaart = el.parentElement;
      while (kaart && !kaart.querySelector('.brand-location-card__location-name')) kaart = kaart.parentElement;
      if (!kaart) return;
      const naam = kaart.querySelector('.brand-location-card__location-name').textContent.trim();
      const sleutel = normaliseerNaam(naam);
      if (!kaarten.has(sleutel)) kaarten.set(sleutel, { naam, producten: [] });
      kaarten.get(sleutel).producten.push({ id: el.id.slice(PRODUCT_PREFIX.length), label: el.textContent.trim() });
    });
    return kaarten;
  }

  const kaarten = leesPagina();
  if (!kaarten.size) throw new Error('Geen zorgaanbieder-kaarten gevonden. Open een aanbieder- of zoekresultaatpagina en scroll naar beneden.');

  const alleIdsOpPagina = new Set([...kaarten.values()].flatMap(k => k.producten.map(p => p.id)));
  const resultaten = [];
  const nieuwOpPagina = [];

  for (const instelling of ZORGDOMEIN_INSTELLINGEN) {
    const kaart = kaarten.get(normaliseerNaam(instelling.naam));
    if (!kaart) continue;

    const bekendeIds = new Set();
    const ontbrekend = [];
    for (const product of instelling.producten) {
      const oud = productId(product.url);
      if (oud && alleIdsOpPagina.has(oud)) {
        bekendeIds.add(oud);
        resultaten.push({ instelling: instelling.id, label: product.label, status: 'OK', oud, nieuw: '', paginaLabel: '', score: '' });
      } else {
        ontbrekend.push({ product, oud });
      }
    }

    // Eén-op-één toewijzing, hoogste score eerst, zodat twee oude producten nooit hetzelfde nieuwe krijgen.
    const paren = ontbrekend.flatMap(o => kaart.producten
      .filter(p => !bekendeIds.has(p.id))
      .map(p => ({ o, p, s: score(o.product.label, p.label) })))
      .sort((a, b) => b.s - a.s);
    const toegewezen = new Map();
    for (const { o, p, s } of paren) {
      if (s < MIN_SCORE || toegewezen.has(o) || bekendeIds.has(p.id)) continue;
      toegewezen.set(o, { p, s });
      bekendeIds.add(p.id);
    }
    for (const o of ontbrekend) {
      const match = toegewezen.get(o);
      resultaten.push({
        instelling: instelling.id,
        label: o.product.label,
        status: match ? 'VERVANGEN?' : 'NIET GEVONDEN',
        oud: o.oud,
        nieuw: match ? match.p.id : '',
        paginaLabel: match ? match.p.label : '',
        score: match ? match.s.toFixed(2) : '',
      });
    }

    kaart.producten
      .filter(p => !bekendeIds.has(p.id))
      .forEach(p => nieuwOpPagina.push({ instelling: instelling.id, paginaLabel: p.label, id: p.id }));
  }

  const nietOpPagina = ZORGDOMEIN_INSTELLINGEN.filter(i => !kaarten.has(normaliseerNaam(i.naam))).length;
  const paginaZonderInstelling = [...kaarten.values()]
    .filter(k => !ZORGDOMEIN_INSTELLINGEN.some(i => normaliseerNaam(i.naam) === normaliseerNaam(k.naam)))
    .map(k => k.naam);

  console.table(resultaten);
  if (nieuwOpPagina.length) { console.log('Op de pagina, niet in de extensie:'); console.table(nieuwOpPagina); }
  if (paginaZonderInstelling.length) console.log('Aanbieders op de pagina zonder exacte naammatch in de extensie:', paginaZonderInstelling);
  console.log(`${resultaten.length} producten gecontroleerd; ${nietOpPagina} instellingen niet op deze pagina.`);

  const rapport = JSON.stringify({ versie: 1, pagina: location.pathname, resultaten: resultaten.filter(r => r.status !== 'OK'), nieuwOpPagina, paginaZonderInstelling }, null, 1);
  if (typeof copy === 'function') { copy(rapport); console.log('Rapport (alleen afwijkingen) op klembord.'); }
  else console.log(rapport);
})();
