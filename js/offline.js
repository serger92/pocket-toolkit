/* Offline use and installation of the local copy. Artifacts on claude.ai do not allow either, so nothing shows there. */
const Offline = (() => {
  const v = new URL(document.currentScript.src).searchParams.get('v') || '0';
  const can = !!window.STRICT_CSP && 'serviceWorker' in navigator && window.isSecureContext && 'caches' in window;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let state = 'wait', ask = null, redraw = null, getting = false, langs = 0;
  const paint = () => redraw?.();
  const models = () => OCR_LANGS.map(([c]) => new URL(`ocr/${c}.js`, document.baseURI).href);
  const count = async () => { const c = await caches.open('pk-ocr'), have = new Set((await c.keys()).map(r => r.url)); langs = models().filter(u => have.has(u)).length; return have; };

  if (can) {
    for (const [rel, href] of [['manifest', 'manifest.webmanifest'], ['apple-touch-icon', 'icons/icon-180.png'], ['icon', 'icons/icon-192.png']]) document.head.append(h('link', { rel, href }));
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; paint(); });
    addEventListener('appinstalled', () => { ask = null; paint(); });
    const set = s => { state = s; paint(); };
    navigator.serviceWorker.register('sw.js?v=' + v).then(async reg => {
      const w = reg.installing || reg.waiting; count().then(paint, () => { });
      if (!w) return set('ready');
      const check = () => { if (w.state === 'activated') set('ready'); else if (w.state === 'redundant') set(reg.active ? 'ready' : 'fail'); };
      w.addEventListener('statechange', check); check();
    }).catch(async () => { // server stopped: the saved copy may be the one running now
      set(navigator.serviceWorker.controller ? 'ready' : 'fail'); count().then(paint, () => { });
    });
  }

  async function allLangs() {
    getting = true; paint();
    try {
      navigator.storage?.persist?.().catch(() => { });
      const have = await count(), c = await caches.open('pk-ocr');
      for (const u of models()) if (!have.has(u)) { await c.add(u); langs++; paint(); }
    } catch { toast(t('offFail')); }
    getting = false; paint();
  }
  /** Settings section; null where offline use is not possible. */
  function controls(onChange) {
    if (!can) return null; redraw = onChange; const all = OCR_LANGS.length;
    return [h('div', { class: state === 'fail' ? 'err' : state === 'ready' ? 'ok' : 'muted' }, t(state === 'ready' ? 'offReady' : state === 'fail' ? 'offFail' : 'offWait')),
      h('div', { class: 'row', style: { marginTop: '8px' } },
        ask && !installed() ? h('button', { class: 'btn sm primary', onclick: async () => { const p = ask; ask = null; navigator.storage?.persist?.().catch(() => { }); await p.prompt(); paint(); } }, '⬇ ' + t('offInstall')) : null,
        state === 'ready' && langs < all ? h('button', { class: 'btn sm', disabled: getting, onclick: allLangs }, `🔎 ${t('offOcr')} · ${langs}/${all}`) : null),
      h('div', { class: 'muted', style: { marginTop: '6px' } }, installed() ? '' : ask ? '' : t('offHow'))];
  }
  return { controls };
})();
