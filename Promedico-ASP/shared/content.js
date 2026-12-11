// Browser API shim
const _api = typeof browser !== 'undefined' ? browser : chrome;

// Content script — browser-naïef (werkt in Firefox MV2 en Chrome/Edge MV3)
// De _api shim zorgt voor compatibiliteit. Dit bestand zit in shared/ en wordt
// door build.sh gekopieerd naar alle browser-builds.
(function() {
  'use strict';

  const DEBUG = false;
  function dbg(...args)    { if (DEBUG) console.log(...args); }
  function dbgErr(...args) { if (DEBUG) console.error(...args); }

  if (document.documentElement.hasAttribute('data-promedico-loaded')) return;
  document.documentElement.setAttribute('data-promedico-loaded', '1');

  dbg('[Promedico Helper] Content script loaded');

  // ── Bridge: luistert naar postMessage van page context scripts ──────────────
  // Scripts draaien in page context en hebben geen directe toegang tot
  // extension storage of runtime. Ze sturen berichten via window.postMessage,
  // wij voeren de echte aanroep uit en sturen het resultaat terug.
  //
  // De page context is geen vertrouwde omgeving: elk script op de pagina (derden,
  // andere extensies, een XSS-lek) kan hetzelfde bericht sturen. Daarom geldt een
  // allowlist per sleutel, per actie en per host, met waardecontrole op schrijven.
  const HOST_PROMEDICO  = 'www.promedico-asp.nl';
  const HOST_ZORGDOMEIN = 'www.zorgdomein.nl';
  const HOST_ZNELLER    = 'www.zneller.nl';

  const isPlainObject   = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isTimestamp     = v => Number.isSafeInteger(v) && v > 0;
  const isShortString   = v => typeof v === 'string' && v.length <= 20000;
  // Voorkomt open redirect en javascript:-URL's via window.location.href in het ZD-script.
  const isZorgdomeinUrl = v => typeof v === 'string' && v.length <= 2000 && v.startsWith('https://www.zorgdomein.nl/');

  const BRIDGE_KEYS = {
    teleqBellenEnabled:             { get: [HOST_PROMEDICO] },
    inschrijvenHuisartsVoorletters: { get: [HOST_PROMEDICO] },
    inschrijvenHuisartsAchternaam:  { get: [HOST_PROMEDICO] },
    geselecteerdeInstellingen:      { get: [HOST_PROMEDICO] },
    geselecteerdeInstellingenData:  { get: [HOST_PROMEDICO] },
    bvoKoerier:                     { get: [HOST_PROMEDICO] },
    crpPoct:                        { get: [HOST_PROMEDICO] },
    zorgdomein_target_url_global:   { set: [HOST_PROMEDICO], get: [HOST_ZORGDOMEIN], remove: [HOST_ZORGDOMEIN], valid: isZorgdomeinUrl },
    // Patiëntdata: alleen schrijven vanuit Promedico, alleen lezen/wissen op Zneller.
    zneller_patient_data:           { set: [HOST_PROMEDICO], get: [HOST_ZNELLER], remove: [HOST_ZNELLER], valid: isShortString },
    zneller_expires_at:             { set: [HOST_PROMEDICO], get: [HOST_ZNELLER], remove: [HOST_ZNELLER], valid: isTimestamp },
  };
  const TARIEVEN_KEY  = /^tarievenVariabel_\d{4}_[a-z]{2,12}$/;
  const TARIEVEN_RULE = { get: [HOST_PROMEDICO], set: [HOST_PROMEDICO], valid: isPlainObject };
  const TELEFOONNUMMER = /^\+?\d[\d\s-]{5,20}$/;

  function ruleFor(key) {
    if (Object.prototype.hasOwnProperty.call(BRIDGE_KEYS, key)) return BRIDGE_KEYS[key];
    return TARIEVEN_KEY.test(key) ? TARIEVEN_RULE : null;
  }

  function toKeyList(arg) {
    if (typeof arg === 'string') return [arg];
    if (Array.isArray(arg) && arg.every(k => typeof k === 'string')) return arg;
    return null;
  }

  function keysAllowed(action, keys, host) {
    return keys.length > 0 && keys.every(k => (ruleFor(k)?.[action] || []).includes(host));
  }

  /**
   * Zet een bridge-verzoek om in de echte extensie-aanroep.
   * @param {unknown} method - Gevraagde actie uit de page context.
   * @param {unknown} args - Argumenten uit de page context.
   * @param {string} host - Hostname van het frame waarin het verzoek ontstond.
   * @returns {(() => Promise<unknown>) | null} Aanroep, of null als het verzoek niet is toegestaan.
   */
  function bridgeRequest(method, args, host) {
    if (!Array.isArray(args)) return null;
    const arg = args[0];

    if (method === 'storage.local.get' || method === 'storage.local.remove') {
      const action = method === 'storage.local.get' ? 'get' : 'remove';
      const keys = toKeyList(arg);
      if (!keys || !keysAllowed(action, keys, host)) return null;
      return () => _api.storage.local[action](keys);
    }

    if (method === 'storage.local.set') {
      if (!isPlainObject(arg)) return null;
      const entries = Object.entries(arg);
      if (!keysAllowed('set', entries.map(([k]) => k), host)) return null;
      if (!entries.every(([k, v]) => ruleFor(k).valid(v))) return null;
      return () => _api.storage.local.set(arg);
    }

    if (method === 'actie.bellen') {
      if (host !== HOST_PROMEDICO || typeof arg !== 'string' || !TELEFOONNUMMER.test(arg)) return null;
      // TeleQ belt automatisch: alleen direct na een echte gebruikersklik, zodat een
      // paginascript niet ongemerkt een willekeurig nummer kan laten bellen.
      if (navigator.userActivation?.isActive !== true) return null;
      return () => _api.runtime.sendMessage({ type: 'belNummer', nummer: arg });
    }

    return null;
  }

  // Alleen sleutelnamen en actie loggen, nooit waarden (kunnen patiëntdata bevatten).
  function describeRequest(method, args) {
    const arg = Array.isArray(args) ? args[0] : undefined;
    const keys = isPlainObject(arg) ? Object.keys(arg) : (toKeyList(arg) || []);
    return JSON.stringify({ method: String(method).slice(0, 40), keys: method === 'actie.bellen' ? [] : keys.slice(0, 10).map(k => k.slice(0, 60)) });
  }

  window.addEventListener('message', function(event) {
    if (event.source !== window) return;
    if (event.origin !== window.location.origin) return;
    if (!event.data || event.data.source !== 'promedico-page') return;

    const { requestId, method, args } = event.data;
    if (!Number.isSafeInteger(requestId)) return;

    const reply = data => window.postMessage({ source: 'promedico-extension', requestId, ...data }, window.location.origin);

    const call = bridgeRequest(method, args, window.location.hostname);
    if (!call) {
      console.warn('[Promedico Helper] Bridge-verzoek geweigerd', describeRequest(method, args));
      reply({ error: 'Niet toegestaan' });
      return;
    }

    call()
      .then(result => reply({ result: result || {} }))
      .catch(() => reply({ error: 'Actie mislukt' }));
  });

  function urlMatches(pattern) {
    const regexPattern = pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');
    return new RegExp('^' + regexPattern + '$').test(window.location.href);
  }

  // In MV2 (Firefox) én MV3 (Chrome) werkt script-injectie via src-tag.
  // De storage-bridge-client wordt als eerste geladen zodat hij beschikbaar is
  // voor alle scripts die daarna geïnjecteerd worden.
  function injectPageContextShim(callback) {
    if (document.documentElement.hasAttribute('data-promedico-shim')) { callback(); return; }
    document.documentElement.setAttribute('data-promedico-shim', '1');
    const s = document.createElement('script');
    s.charset = 'utf-8';
    s.src = _api.runtime.getURL('storage-bridge-client.js');
    s.onload = function() { this.remove(); callback(); };
    s.onerror = function() { this.remove(); callback(); };
    (document.head || document.documentElement).appendChild(s);
  }

  Promise.all([
    _api.runtime.sendMessage({type: 'getSettings'}),
    _api.runtime.sendMessage({type: 'getScriptConfig'})
  ]).then(([settings, config]) => {
    dbg('[Promedico Helper] Current URL:', window.location.href);

    if (!settings.scriptsEnabled) {
      dbg('[Promedico Helper] Scripts disabled by master toggle');
      return;
    }

    injectPageContextShim(() => {
      config.scripts.forEach(script => {
        const enabledKey = script.id + 'Enabled';
        const isEnabled = settings[enabledKey] !== undefined ? settings[enabledKey] : script.enabled;
        if (!isEnabled) { dbg('[Promedico Helper] Script disabled:', script.name); return; }

        if (script.urlPatterns?.length > 0) {
          if (!script.urlPatterns.some(p => urlMatches(p))) {
            dbg('[Promedico Helper] URL does not match for:', script.name);
            return;
          }
        }

        dbg('[Promedico Helper] Loading script:', script.name);

        if (script.id === 'zorgdomeinQuickMenu') {
          const menuFile = settings.activeMenuFile || 'zorgdomein-menu-data.js';
          injectAsScriptTag(_api.runtime.getURL(menuFile), 'ZD menu data', () => {
            injectAsScriptTag(_api.runtime.getURL(script.scriptFile), script.name);
          });
        } else {
          injectAsScriptTag(_api.runtime.getURL(script.scriptFile), script.name);
        }
      });
    });
  }).catch(err => dbgErr('[Promedico Helper] Failed:', err));

  function injectAsScriptTag(url, name, callback) {
    const s = document.createElement('script');
    s.src = url;
    s.charset = 'utf-8';
    s.onload = function() { dbg('[Promedico Helper] Loaded:', name); this.remove(); if (callback) callback(); };
    s.onerror = function() { dbgErr('[Promedico Helper] Failed:', name); this.remove(); if (callback) callback(); };
    (document.head || document.documentElement).appendChild(s);
  }

  // ── Tab-sluiting cleanup ────────────────────────────────────────────────────
  if (window.location.hostname.includes('promedico-asp.nl')) {
    window.addEventListener('beforeunload', () => {
      _api.runtime.sendMessage({ type: 'promedico_tab_unloading' }).catch(() => {});
    });
  }

})();
