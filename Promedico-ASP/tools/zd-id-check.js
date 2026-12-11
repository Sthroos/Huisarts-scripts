// zd-id-check.js — controleert ieder choose-product-ID in zorgdomein-instellingen.js rechtstreeks
// bij Zorgdomein (GET /api/v1/matcher/products/<id>/protocol: 200 = bestaat, 404 = verdwenen).
//
// Gebruik (DevTools-console op www.zorgdomein.nl, ingelogd, NIET vanuit een lopende verwijzing):
//   1. Laad ZORGDOMEIN_INSTELLINGEN (extensiecontext kiezen, of zorgdomein-instellingen.js plakken).
//   2. Plak dit script. Duurt ±5 minuten; voortgang staat in de console.
//   3. Het rapport staat daarna op het klembord.
//
// Alleen-lezen: vraagt productmetadata op (naam, aanbieder), maakt geen verwijzing/transactie aan,
// stuurt geen patiëntgegevens. Stopt direct bij een verlopen sessie.
(async () => {
  'use strict';

  if (typeof ZORGDOMEIN_INSTELLINGEN === 'undefined' || !Array.isArray(ZORGDOMEIN_INSTELLINGEN)) {
    throw new Error('ZORGDOMEIN_INSTELLINGEN ontbreekt: kies de extensiecontext of plak eerst zorgdomein-instellingen.js.');
  }
  if (location.origin !== 'https://www.zorgdomein.nl') throw new Error('Draai dit op www.zorgdomein.nl.');

  // Console-helper direct vastleggen: na een await is copy() in Firefox niet altijd meer beschikbaar.
  const kopieer = typeof copy === 'function' ? copy : null;
  const PAUZE_MS = 300;
  const TIMEOUT_MS = 10000;
  const ID_PATROON = /^[0-9a-f-]{1,36}$/i;

  const xsrf = decodeURIComponent((document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/) || [])[1] || '');
  const wacht = ms => new Promise(r => setTimeout(r, ms));
  const productId = url => (/\/choose-product\/([^/?#]+)/.exec(url || '') || [])[1] || null;

  // Uniek per ID: hetzelfde product kan bij meerdere instellingen staan.
  const perId = new Map();
  for (const instelling of ZORGDOMEIN_INSTELLINGEN) {
    for (const product of instelling.producten) {
      const id = productId(product.url);
      const regel = { instelling: instelling.id, label: product.label, id: id || '(geen ID)' };
      if (!id || !ID_PATROON.test(id)) { perId.set(regel.id + '|' + regel.label, [regel]); continue; }
      if (!perId.has(id)) perId.set(id, []);
      perId.get(id).push(regel);
    }
  }

  async function controleer(id) {
    const res = await fetch(`/api/v1/matcher/products/${encodeURIComponent(id)}/protocol`, {
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: { Accept: 'application/json', 'X-Zd-Origin': 'choose-product', ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}) },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 401 || res.status === 403) throw new Error(`Sessie verlopen of geen toegang (HTTP ${res.status}); log opnieuw in en start opnieuw.`);
    if (res.status === 404) return { status: 'DOOD' };
    if (!res.ok) return { status: `FOUT ${res.status}` };
    const data = await res.json();
    return { status: 'OK', zdNaam: String(data?.name ?? ''), zdAanbieder: String(data?.brandLocation?.brandLocationLabel ?? '') };
  }

  const resultaten = [];
  const ids = [...perId.keys()];
  for (let i = 0; i < ids.length; i++) {
    const sleutel = ids[i], regels = perId.get(sleutel);
    let uitkomst;
    if (!ID_PATROON.test(sleutel)) uitkomst = { status: 'ONGELDIGE URL' };
    else {
      try { uitkomst = await controleer(sleutel); }
      catch (e) {
        if (/Sessie verlopen/.test(e.message)) throw e;
        uitkomst = { status: e.name === 'TimeoutError' ? 'TIMEOUT' : 'FOUT netwerk' };
      }
      await wacht(PAUZE_MS);
    }
    regels.forEach(r => resultaten.push({ ...r, ...uitkomst }));
    if ((i + 1) % 50 === 0) console.log(`${i + 1}/${ids.length} gecontroleerd…`);
  }

  const afwijkend = resultaten.filter(r => r.status !== 'OK');
  const telling = resultaten.reduce((t, r) => (t[r.status] = (t[r.status] || 0) + 1, t), {});
  console.log('Telling:', telling);
  console.table(afwijkend);

  const rapport = JSON.stringify({ versie: 1, datum: new Date().toISOString().slice(0, 10), telling, afwijkend }, null, 1);
  window.zdIdRapport = rapport;
  try { kopieer(rapport); console.log('Rapport (alleen afwijkingen) op klembord.'); }
  catch { console.log('Kopiëren niet gelukt: voer  copy(zdIdRapport)  uit.'); }
})().catch(e => console.error('[zd-id-check]', e.message));
