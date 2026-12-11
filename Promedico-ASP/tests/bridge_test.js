// Test harness: laadt content.js met gestubde browser-API's en controleert de allowlist.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(process.argv[2], 'utf8');

async function run(host, activation) {
  const calls = [], posts = [], warns = [];
  let listener;
  const win = {
    location: { origin: 'https://' + host, hostname: host, href: 'https://' + host + '/promedico/x' },
    addEventListener: (t, f) => { if (t === 'message') listener = f; },
    postMessage: (d, o) => posts.push({ d, o }),
  };
  const ok = name => (...a) => { calls.push([name, a]); return Promise.resolve({}); };
  const api = { storage: { local: { get: ok('get'), set: ok('set'), remove: ok('remove') } },
    runtime: { sendMessage: m => m.type ? (calls.push(['msg', [m]]), Promise.resolve({ scriptsEnabled: false, scripts: [] })) : Promise.resolve({}), getURL: x => x } };
  const ctx = { window: win, chrome: api, navigator: { userActivation: { isActive: activation } },
    document: { documentElement: { hasAttribute: () => false, setAttribute: () => {} } },
    console: { warn: (...a) => warns.push(a.join(' ')), log() {}, error() {} } };
  ctx.window.window = win;
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const send = async (method, args) => {
    posts.length = 0; calls.length = 0;
    listener({ source: win, origin: win.location.origin, data: { source: 'promedico-page', requestId: 1, method, args } });
    await new Promise(r => setImmediate(r));
    return { calls: calls.filter(c => c[0] !== 'msg' || c[1][0].type === 'belNummer'), post: posts[0] };
  };
  return { send, warns };
}

(async () => {
  const P = await run('www.promedico-asp.nl', true);
  let r;
  r = await P.send('storage.local.get', ['teleqBellenEnabled']); assert.equal(r.calls.length, 1); assert.equal(r.post.o, 'https://www.promedico-asp.nl');
  r = await P.send('storage.local.get', [null]); assert.equal(r.calls.length, 0); assert.equal(r.post.d.error, 'Niet toegestaan');
  r = await P.send('storage.local.get', [['zneller_patient_data']]); assert.equal(r.calls.length, 0);
  r = await P.send('storage.local.set', [{ herhaalReceptenEnabled: true }]); assert.equal(r.calls.length, 0);
  r = await P.send('storage.local.set', [{ zneller_patient_data: '{"a":1}', zneller_expires_at: Date.now() + 60000 }]); assert.equal(r.calls.length, 1);
  r = await P.send('storage.local.set', [{ zorgdomein_target_url_global: 'javascript:alert(1)' }]); assert.equal(r.calls.length, 0);
  r = await P.send('storage.local.set', [{ zorgdomein_target_url_global: 'https://www.zorgdomein.nl/x#pmh-hcr=PAZERG' }]); assert.equal(r.calls.length, 1);
  r = await P.send('storage.local.set', [{ tarievenVariabel_2027_zk: { a: 1 } }]); assert.equal(r.calls.length, 1);
  r = await P.send('storage.local.get', ['tarievenVariabel_2027_zk']); assert.equal(r.calls.length, 1);
  r = await P.send('storage.local.get', [['geselecteerdeInstellingen', 'geselecteerdeInstellingenData']]); assert.equal(r.calls.length, 1);
  r = await P.send('storage.local.get', [['inschrijvenHuisartsVoorletters', 'inschrijvenHuisartsAchternaam']]); assert.equal(r.calls.length, 1);
  r = await P.send('storage.local.get', [['bvoKoerier', 'crpPoct']]); assert.equal(r.calls.length, 1);
  r = await P.send('actie.bellen', ['06-12345678']); assert.equal(r.calls.length, 1);
  r = await P.send('actie.bellen', ['0900; rm']); assert.equal(r.calls.length, 0);
  r = await P.send('storage.local.clear', []); assert.equal(r.calls.length, 0);
  assert(!P.warns.join().includes('12345678'));

  const noAct = await run('www.promedico-asp.nl', false);
  r = await noAct.send('actie.bellen', ['06-12345678']); assert.equal(r.calls.length, 0);

  const ZN = await run('www.zneller.nl', true);
  r = await ZN.send('storage.local.get', [['zneller_patient_data', 'zneller_expires_at']]); assert.equal(r.calls.length, 1);
  r = await ZN.send('storage.local.remove', [['zneller_patient_data', 'zneller_expires_at']]); assert.equal(r.calls.length, 1);
  r = await ZN.send('storage.local.set', [{ zneller_patient_data: 'x' }]); assert.equal(r.calls.length, 0);
  r = await ZN.send('actie.bellen', ['06-12345678']); assert.equal(r.calls.length, 0);

  const ZD = await run('www.zorgdomein.nl', true);
  r = await ZD.send('storage.local.get', [['zorgdomein_target_url_global']]); assert.equal(r.calls.length, 1);
  r = await ZD.send('storage.local.remove', ['zorgdomein_target_url_global']); assert.equal(r.calls.length, 1);
  r = await ZD.send('storage.local.get', [['zneller_patient_data']]); assert.equal(r.calls.length, 0);
  console.log('Bridge allowlist: alle tests geslaagd');
})().catch(e => { console.error(e); process.exit(1); });
