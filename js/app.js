/* App shell: routing, navigation, search, favorites, recents, themes, languages, settings. */
(() => {
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
  };
  let favs = new Set(store.get('pk-favs', []));
  const catOf = id => Kit.cats.find(c => c.id === id);
  const toolsIn = cat => Kit.tools.filter(t => t.cat === cat);
  const root = document.documentElement;
  const withC = (el, color) => { el.style.setProperty('--c', color); return el; };

  /* ---------- themes ---------- */
  const THEMES = [
    { id: 'auto', name: 'System', pv: ['linear-gradient(135deg,#f6f7fb 50%,#0e0f13 50%)', '#ffffff', '#8b7dff'] },
    { id: 'light', name: 'Light', pv: ['#f6f7fb', '#ffffff', '#5b4bdb'] },
    { id: 'dark', name: 'Dark', dark: 1, pv: ['#0e0f13', '#1f2028', '#8b7dff'] },
    { id: 'midnight', name: 'Midnight', dark: 1, pv: ['#0a0f1f', '#18213f', '#5ea0ff'] },
    { id: 'grape', name: 'Grape', dark: 1, pv: ['#16121f', '#2a233e', '#c084fc'] },
    { id: 'graphite', name: 'Graphite', dark: 1, pv: ['#161618', '#29292d', '#e4e4e7'] },
    { id: 'terminal', name: 'Terminal', dark: 1, pv: ['#070b07', '#132013', '#3ddc5a'] },
    { id: 'ocean', name: 'Ocean', pv: ['#eff7f9', '#ffffff', '#0b8ba3'] },
    { id: 'forest', name: 'Forest', pv: ['#f2f6ef', '#ffffff', '#2b8a49'] },
    { id: 'sunset', name: 'Sunset', pv: ['#fff5ef', '#ffffff', '#e0592f'] },
    { id: 'rose', name: 'Rose', pv: ['#fdf3f6', '#ffffff', '#d33876'] },
    { id: 'sepia', name: 'Sepia', pv: ['#f3ead5', '#fbf6e8', '#9c5d27'] },
    { id: 'contrast', name: 'High contrast', dark: 1, pv: ['#000', '#121212', '#ffd400'] },
  ];
  const ACCENTS = ['#5b4bdb', '#2563eb', '#0891b2', '#0d9488', '#16a34a', '#ca8a04', '#ea580c', '#dc2626', '#db2777', '#9333ea'];
  const sysDark = matchMedia('(prefers-color-scheme: dark)');
  const settings = { theme: store.get('pk-theme', 'auto'), accent: store.get('pk-accent', null), density: store.get('pk-density', 'comfortable') };
  if (!THEMES.some(x => x.id === settings.theme)) settings.theme = 'auto';
  const lum = hex => { const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f((n >> 8) & 255) + .0722 * f(n & 255); };
  const isDark = () => root.dataset.dark !== undefined;
  function applySettings() {
    const id = settings.theme === 'auto' ? (sysDark.matches ? 'dark' : 'light') : settings.theme;
    root.dataset.theme = id;
    if (THEMES.find(x => x.id === id)?.dark) root.dataset.dark = ''; else delete root.dataset.dark;
    if (settings.accent) { root.style.setProperty('--accent', settings.accent); root.style.setProperty('--on-accent', lum(settings.accent) > .45 ? '#111' : '#fff'); }
    else { root.style.removeProperty('--accent'); root.style.removeProperty('--on-accent'); }
    root.dataset.density = settings.density;
    store.set('pk-theme', settings.theme); store.set('pk-accent', settings.accent); store.set('pk-density', settings.density);
    $('#themeBtn').textContent = isDark() ? '☾' : '☀';
  }
  sysDark.addEventListener('change', () => settings.theme === 'auto' && applySettings());
  applySettings();
  $('#themeBtn').onclick = () => { settings.theme = isDark() ? 'light' : 'dark'; applySettings(); if (!pop.hidden) drawSettings(); };

  /* ---------- settings popover ---------- */
  const pop = $('#settingsPop');
  function drawSettings() {
    const sec = (title, ...kids) => h('div', {}, h('h4', {}, title), ...kids);
    const set = (k, v) => () => { settings[k] = v; applySettings(); drawSettings(); };
    const custom = h('input', { type: 'color', value: settings.accent || '#5b4bdb', title: 'Custom', style: { width: '34px', height: '30px', minHeight: '0' } });
    custom.addEventListener('input', () => { settings.accent = custom.value; applySettings(); });
    custom.addEventListener('change', drawSettings);
    const offline = Offline.controls(() => { if (!pop.hidden) drawSettings(); });
    pop.replaceChildren(
      sec('🌐 ' + t('language'), h('div', { class: 'lang-grid' }, Object.entries(I18N).map(([code, d]) => h('button', { class: code === Lang.code ? 'on' : '', lang: code, onclick: () => { Lang.set(code); refreshLang(); } }, d._name))), h('div', { class: 'muted', style: { marginTop: '6px' } }, t('toolsNote'))),
      sec('🎨 ' + t('theme'), h('div', { class: 'theme-grid' }, THEMES.map(th => h('button', { class: 'theme-opt' + (settings.theme === th.id ? ' on' : ''), onclick: set('theme', th.id) },
        h('div', { class: 'pv', style: { background: th.pv[0] } }, h('i', { style: { background: th.pv[1], width: '45%', height: '70%' } }), h('i', { style: { background: th.pv[2], width: '22%', height: '40%' } })), h('span', {}, th.name))))),
      sec('✦ ' + t('accent'), h('div', { class: 'accent-row' },
        h('button', { class: 'accent-dot def' + (!settings.accent ? ' on' : ''), title: t('themeDefault'), onclick: set('accent', null) }),
        ACCENTS.map(c => h('button', { class: 'accent-dot' + (settings.accent === c ? ' on' : ''), style: { background: c }, title: c, onclick: set('accent', c) })), custom)),
      sec('↕ ' + t('density'), h('div', { class: 'seg' }, ['comfortable', 'compact'].map(d => h('button', { class: settings.density === d ? 'on' : '', onclick: set('density', d) }, t(d))))),
      sec('💾 ' + t('bkTitle'), ...Backup.controls(reloadData)),
      offline ? sec('📴 ' + t('offTitle'), ...offline) : '');
  }
  /* After an import: take everything from storage again and redraw. */
  function reloadData() {
    favs = new Set(store.get('pk-favs', []));
    Object.assign(settings, { theme: store.get('pk-theme', 'auto'), accent: store.get('pk-accent', null), density: store.get('pk-density', 'comfortable') });
    if (!THEMES.some(x => x.id === settings.theme)) settings.theme = 'auto';
    applySettings(); Lang.set(store.get('pk-lang', Lang.code)); refreshLang();
  }
  const togglePop = (show = pop.hidden) => { pop.hidden = !show; if (show) drawSettings(); };
  $('#settingsBtn').onclick = e => { e.stopPropagation(); togglePop(); };
  $('#langBtn').onclick = e => { e.stopPropagation(); togglePop(true); pop.querySelector('.lang-grid button.on')?.focus(); };
  document.addEventListener('click', e => { if (!pop.hidden && !e.composedPath().includes(pop)) togglePop(false); });

  /* Images section: previews open at their real pixel size (100%), in a scrollable frame with zoom buttons. */
  function nativeSize(body) {
    body.classList.add('native-size');
    const scan = n => { if (n.nodeType !== 1) return; if (n.matches('.preview-img')) zoomFrame(n); n.querySelectorAll('.preview-img').forEach(zoomFrame); };
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(body, { childList: true, subtree: true });
  }
  const ZOOMS = [.05, .1, .25, .33, .5, .67, .75, 1, 1.5, 2, 3, 4, 6, 8];
  function zoomFrame(el) {
    if (el.parentElement?.classList.contains('img-scroll')) return;
    let z = 1, fit = false;
    const size = () => [el.naturalWidth || el.width || 1, el.naturalHeight || el.height || 1];
    const btn = (label, key, fn) => h('button', { class: 'btn sm', type: 'button', title: t(key), 'aria-label': t(key), onclick: fn }, label);
    const box = h('div', { class: 'img-scroll' });
    const set = (v, at) => {
      v = Math.max(.02, Math.min(8, v));
      const r = box.getBoundingClientRect(), x = at ? at.clientX - r.left : box.clientWidth / 2, y = at ? at.clientY - r.top : box.clientHeight / 2;
      const px = (box.scrollLeft + x) / z, py = (box.scrollTop + y) / z; // image point to keep in place
      z = v; el.style.zoom = z; el.classList.toggle('pixels', z >= 3);
      box.scrollLeft = px * z - x; box.scrollTop = py * z - y;
      pct.textContent = Math.round(z * 100) + ' %'; minus.disabled = z <= ZOOMS[0]; plus.disabled = z >= 8; fitBtn.classList.toggle('on', fit);
    };
    const step = d => { fit = false; set(d > 0 ? ZOOMS.find(v => v > z * 1.05) ?? 8 : ZOOMS.findLast(v => v < z * .95) ?? ZOOMS[0]); };
    const doFit = () => { const [w, hh] = size(); if (bar.clientWidth) set(Math.min(1, (bar.clientWidth - 2) / w, (innerHeight * .75 - 2) / hh)); };
    const minus = btn('−', 'zoomOut', () => step(-1)), plus = btn('+', 'zoomIn', () => step(1));
    const pct = btn('100 %', 'zoomReal', () => { fit = false; set(1); }), fitBtn = btn(t('zoomFit'), 'zoomFit', () => { fit = true; doFit(); });
    pct.classList.add('pct');
    const bar = h('div', { class: 'zoom-bar no-tr' }, minus, pct, plus, fitBtn);
    // Trackpad pinch and Ctrl/⌘ + wheel zoom around the pointer.
    box.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); fit = false; set(z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .008), e); }, { passive: false });
    const frame = h('div', { class: 'img-zoom' }, bar, box);
    el.replaceWith(frame); box.append(el);
    // "Fit" follows the image and the window when their size changes.
    const ro = new ResizeObserver(() => fit && requestAnimationFrame(doFit)); ro.observe(el); ro.observe(bar);
  }

  /* ---------- static labels + sidebar ---------- */
  function refreshLang() {
    $$('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n));
    $('#langCode').textContent = Lang.code.toUpperCase();
    $('#paletteInput').placeholder = t('searchAll');
    $('#navCats').replaceChildren(...Kit.cats.map(c => withC(h('a', { href: `#/cat/${c.id}`, 'data-nav': 'cat-' + c.id }, h('span', { class: 'nav-ic' }, c.icon), h('span', { class: 'lbl' }, catName(c)), h('span', { class: 'count' }, toolsIn(c.id).length)), c.color)));
    if (!pop.hidden) drawSettings();
    route();
    UITr.refresh();
  }
  $('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
  $('#backdrop').onclick = () => $('#sidebar').classList.remove('open');

  /* ---------- cards ---------- */
  const favBtn = (tl, big) => {
    const b = h('button', { class: big ? 'btn' : 'fav', title: t('favorites'), 'aria-label': t('favorites') });
    const paint = () => { const on = favs.has(tl.id); b.textContent = (on ? '★' : '☆') + (big ? ' ' + t('favorites') : ''); if (!big) b.classList.toggle('on', on); else b.style.color = on ? '#e0a800' : ''; };
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); favs.has(tl.id) ? favs.delete(tl.id) : favs.add(tl.id); store.set('pk-favs', [...favs]); paint(); };
    paint(); return b;
  };
  const card = tl => withC(h('a', { class: 'card', href: `#/tool/${tl.id}` }, favBtn(tl), h('div', { class: 'ic' }, tl.icon), h('div', { class: 'cb' }, h('h3', {}, tName(tl)), h('p', {}, tDesc(tl)))), catOf(tl.cat).color);
  const grid = (list, cls = '') => list.length ? h('div', { class: 'grid ' + cls }, list.map(card)) : h('div', { class: 'empty' }, t('nothing'));
  const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const score = (tl, q) => { const n = norm(tName(tl)), all = n + ' ' + norm(tDesc(tl)) + ' ' + norm(tl.name) + ' ' + norm(tl.desc) + ' ' + norm(catName(catOf(tl.cat))) + ' ' + catOf(tl.cat).name.toLowerCase() + ' ' + tl.id; if (!q.split(/\s+/).filter(Boolean).every(w => all.includes(w))) return 0; return (n.startsWith(q) ? 4 : 0) + (n.includes(q) ? 2 : 0) + 1; };
  const search = q => { q = norm(q.trim()); return Kit.tools.map(tl => [tl, score(tl, q)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]); };
  const icTile = (c, big) => { const s = withC(h('span', { class: 'nav-ic' }, c.icon), c.color); if (big) Object.assign(s.style, { width: '46px', height: '46px', fontSize: '22px', borderRadius: '14px' }); return s; };

  const view = $('#view');
  const crumbs = (...parts) => parts.map((p, i) => i < parts.length - 1 ? `<a href="${p[1]}">${esc(p[0])}</a><span class="sep">/</span>` : `<b>${esc(p[0])}</b>`).join('');
  const setNav = (key, cr) => { $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === key)); $('#crumbs').innerHTML = cr; $('#sidebar').classList.remove('open'); };

  let homeCat = '';
  function home() {
    setNav('home', crumbs([t('allTools')]));
    const q = h('input', { placeholder: t('searchN', { n: Kit.tools.length }), 'aria-label': t('search') });
    const body = h('div'), chips = h('div', { class: 'chips' });
    const pickCat = id => () => { homeCat = id; drawChips(); draw(); };
    const drawChips = () => chips.replaceChildren(h('button', { class: 'chip' + (!homeCat ? ' on' : ''), onclick: pickCat('') }, t('all'), h('span', { class: 'n' }, Kit.tools.length)),
      ...Kit.cats.map(c => h('button', { class: 'chip' + (homeCat === c.id ? ' on' : ''), onclick: pickCat(c.id) }, c.icon, ' ', catName(c), h('span', { class: 'n' }, toolsIn(c.id).length))));
    const draw = () => {
      const s = q.value.trim();
      if (s) { const r = search(s); body.replaceChildren(h('div', { class: 'muted', style: { marginBottom: '12px' } }, t('results', { n: r.length })), grid(r)); return; }
      if (homeCat) { const c = catOf(homeCat); body.replaceChildren(h('div', { class: 'cat-block' }, h('h2', {}, icTile(c), catName(c), h('span', { class: 'count' }, catDesc(c))), grid(toolsIn(c.id)))); return; }
      const fav = Kit.tools.filter(x => favs.has(x.id)), rec = store.get('pk-recent', []).map(id => Kit.get(id)).filter(Boolean).slice(0, 8);
      body.replaceChildren(
        fav.length ? h('div', { class: 'cat-block' }, h('h2', {}, h('span', { class: 'nav-ic', style: { color: '#e0a800' } }, '★'), t('favorites')), grid(fav, 'compact-list')) : null,
        rec.length ? h('div', { class: 'cat-block' }, h('h2', {}, h('span', { class: 'nav-ic' }, '↺'), t('recent')), grid(rec, 'compact-list')) : null,
        ...Kit.cats.map(c => { const all = toolsIn(c.id); return h('div', { class: 'cat-block' }, h('h2', {}, icTile(c), h('a', { href: `#/cat/${c.id}` }, catName(c)), h('span', { class: 'count' }, t('toolsN', { n: all.length })), all.length > 8 ? h('a', { class: 'all-link', href: `#/cat/${c.id}` }, t('all') + ' →') : null), grid(all.slice(0, 8))); }));
    };
    q.addEventListener('input', draw);
    const homeDrop = dropZone(fs => Send.open(fs), { multiple: true, label: t('dropAny') }); homeDrop.classList.add('home-drop');
    const title = t('heroTitle'), cut = title.search(/[,，、–—:]/);
    const h1 = cut > 0 ? [title.slice(0, cut + 1) + ' ', h('em', {}, title.slice(cut + 1).trim())] : [h('em', {}, title)];
    view.replaceChildren(h('div', { class: 'home-hero' }, h('h1', {}, h1), h('p', {}, t('heroText', { n: Kit.tools.length })),
      h('div', { class: 'searchbox' }, q, h('kbd', {}, '/')),
      homeDrop,
      h('div', { class: 'stats-row' }, h('span', {}, h('b', {}, Kit.tools.length), t('statTools')), h('span', {}, h('b', {}, Kit.cats.length), t('statCats')), h('span', {}, h('b', {}, '100%'), t('statLocal')))),
      chips, body);
    drawChips(); draw(); if (matchMedia('(pointer:fine)').matches) q.focus({ preventScroll: true });
  }
  function category(id) {
    const c = catOf(id); if (!c) return home();
    setNav('cat-' + id, crumbs([t('allTools'), '#/'], [catName(c)]));
    view.replaceChildren(h('div', { class: 'hero' }, h('h1', {}, icTile(c, true), catName(c)), h('p', {}, catDesc(c) + ' · ' + t('toolsN', { n: toolsIn(id).length }))), grid(toolsIn(id)));
  }
  function listPage(key, title, ids, emptyMsg) {
    setNav(key, crumbs([title]));
    const list = ids.map(id => Kit.get(id)).filter(Boolean);
    view.replaceChildren(h('div', { class: 'hero' }, h('h1', {}, title)), list.length ? grid(list) : h('div', { class: 'empty' }, emptyMsg || t('nothing')));
  }
  function tool(id) {
    const tl = Kit.get(id); if (!tl) return home();
    const c = catOf(tl.cat);
    setNav('cat-' + tl.cat, crumbs([t('allTools'), '#/'], [catName(c), `#/cat/${c.id}`], [tName(tl)]));
    store.set('pk-recent', [id, ...store.get('pk-recent', []).filter(x => x !== id)].slice(0, 24));
    const body = h('div', { class: 'tool-body', dir: 'ltr', lang: I18N_UI[Lang.code] ? Lang.code : 'en' });
    const related = toolsIn(tl.cat).filter(x => x.id !== id).slice(0, 8);
    const head = withC(h('div', { class: 'tool-head' }, h('div', { class: 'tool-ic' }, tl.icon),
      h('div', {}, h('a', { class: 'cat-pill', href: `#/cat/${c.id}` }, c.icon, ' ', catName(c)), h('h1', {}, tName(tl)), h('p', {}, tDesc(tl))),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => copyText(location.href) }, '🔗 ' + t('shareLink')), favBtn(tl, true))), c.color);
    view.replaceChildren(head, body, related.length ? h('div', { class: 'cat-block', style: { marginTop: '40px' } }, h('h2', {}, icTile(c), t('more', { cat: catName(c) })), grid(related, 'compact-list')) : null);
    document.title = `${tName(tl)} — Pocket Toolkit`;
    if (tl.cat === 'images') nativeSize(body);
    Send.decorate(body);
    try { tl.render(body); } catch (e) { console.error(e); body.append(h('div', { class: 'err' }, t('failed') + ' ' + e.message)); }
    window.scrollTo(0, 0);
    Send.deliver(id, body);
  }

  function route() {
    const [, kind, id] = location.hash.replace(/^#\/?/, '/').split('/');
    document.title = 'Pocket Toolkit — private in-browser tools';
    if (kind === 'tool') tool(id);
    else if (kind === 'cat') category(id);
    else if (kind === 'favorites') listPage('favorites', '★ ' + t('favorites'), [...favs], t('noFav'));
    else if (kind === 'recent') listPage('recent', t('recent'), store.get('pk-recent', []));
    else home();
  }
  window.addEventListener('hashchange', route);

  /* ---------- command palette ---------- */
  const pal = $('#palette'), pin = $('#paletteInput'), plist = $('#paletteList'); let sel = 0, results = [];
  const drawPal = () => {
    const s = pin.value.trim();
    results = (s ? search(s) : store.get('pk-recent', []).map(id => Kit.get(id)).filter(Boolean).concat(Kit.tools)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 50);
    sel = Math.max(0, Math.min(sel, results.length - 1));
    plist.replaceChildren(...results.map((x, i) => { const c = catOf(x.cat); return withC(h('a', { href: `#/tool/${x.id}`, class: i === sel ? 'sel' : '', onclick: closePal }, h('span', { class: 'ic' }, x.icon), h('span', { class: 'nm' }, tName(x)), h('span', { class: 'ct' }, catName(c))), c.color); }));
    plist.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  };
  const openPal = () => { pal.hidden = false; pin.value = ''; sel = 0; drawPal(); pin.focus(); };
  function closePal() { pal.hidden = true; }
  $('#openSearch').onclick = openPal;
  pal.addEventListener('click', e => { if (e.target === pal) closePal(); });
  pin.addEventListener('input', () => { sel = 0; drawPal(); });
  pin.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(results.length - 1, sel + 1); drawPal(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); drawPal(); e.preventDefault(); }
    else if (e.key === 'Enter' && results[sel]) { location.hash = `#/tool/${results[sel].id}`; closePal(); }
    else if (e.key === 'Escape') closePal();
  });
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.hidden ? openPal() : closePal(); }
    else if (e.key === 'Escape' && !pop.hidden) togglePop(false);
    else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); openPal(); }
  });

  refreshLang();
  UITr.start();
})();
