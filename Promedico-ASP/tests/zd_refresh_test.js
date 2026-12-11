// Gebruik (vanuit Promedico-ASP/): node tests/zd_refresh_test.js shared/config.js shared/zorgdomein-instellingen.js shared/background.js
// Test: verversZorgdomeinProducten in background.js met gemockte browser-API.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
let store={}, listeners={};
const ev=n=>({addListener:f=>listeners[n]=f});
const api={storage:{local:{get:async k=>{const ks=Array.isArray(k)?k:[k];return Object.fromEntries(ks.filter(x=>x in store).map(x=>[x,store[x]]));},set:async o=>Object.assign(store,o)}},
 runtime:{onInstalled:ev('inst'),onMessage:ev('msg'),getManifest:()=>({name:'x'}),getURL:x=>x,onStartup:ev('st')},tabs:{create:()=>{},onRemoved:ev('rm'),onUpdated:ev('up')},action:{}};
const ctx={chrome:api,console,setTimeout,Promise,Object,Array,Error};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2],'utf8'),ctx);   // config.js
vm.runInContext(fs.readFileSync(process.argv[3],'utf8'),ctx);   // zorgdomein-instellingen.js
vm.runInContext(fs.readFileSync(process.argv[4],'utf8'),ctx);   // background.js
(async()=>{
  store={onboardingDone:true,geselecteerdeInstellingen:['meander','bestaat_niet','streeklab_haarlem'],
    geselecteerdeInstellingenData:{meander:{naam:'Meander',producten:[{label:'oud',url:'x/5f294c40'}]}}};
  listeners.inst({reason:'update'}); await new Promise(r=>setTimeout(r,50));
  assert.deepEqual([...store.geselecteerdeInstellingen],['meander','streeklab_haarlem']);
  assert(store.geselecteerdeInstellingenData.meander.producten.some(p=>p.url.includes('2b5bfa50')));
  assert(!JSON.stringify(store.geselecteerdeInstellingenData).includes('5f294c40'));
  assert.equal(store.geselecteerdeInstellingenData.streeklab_haarlem.naam,'Regiolab (voorheen Streeklab Haarlem)');
  store={}; listeners.inst({reason:'update'}); await new Promise(r=>setTimeout(r,50));
  assert(!('geselecteerdeInstellingenData' in store));
  console.log('Verversing bij update: alle tests geslaagd');
})().catch(e=>{console.error(e);process.exit(1);});
