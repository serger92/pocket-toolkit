/*
 * Export / import of everything the toolkit keeps in this browser (localStorage "pk-*" keys).
 * SHAPES lists each key with a check, so a damaged or foreign file can never leave a tool unable to open.
 */
const Backup = (() => {
  const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), str = v => typeof v === 'string', num0 = v => typeof v === 'number' && isFinite(v);
  const list = f => v => Array.isArray(v) && v.every(f);
  const zoneOk = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return str(z); } catch { return false; } };
  const SHAPES = {
    'pk-lang': v => str(v) && !!I18N[v],
    'pk-theme': v => str(v) && /^[a-z]+$/.test(v),
    'pk-accent': v => v === null || /^#[0-9a-f]{6}$/i.test(v),
    'pk-density': v => v === 'comfortable' || v === 'compact',
    'pk-favs': list(str),
    'pk-recent': list(str),
    'pk-notes': list(n => obj(n) && str(n.id) && str(n.body) && num0(n.updated)),
    'pk-todos': list(x => obj(x) && str(x.text)),
    'pk-kanban': v => obj(v) && list(c => obj(c) && str(c.name) && list(x => obj(x) && str(x.text))(c.cards))(v.cols),
    'pk-habits': list(x => obj(x) && str(x.name) && obj(x.days)),
    'pk-flash': str,
    'pk-typing-best': num0,
    'pk-split': v => obj(v) && list(str)(v.people) && list(i => obj(i) && Array.isArray(i.for))(v.items),
    'pk-invoice': v => obj(v) && ['num', 'date', 'due', 'from', 'to', 'cur', 'notes'].every(k => str(v[k])) && num0(v.tax) && num0(v.disc) && list(i => obj(i) && str(i.d) && num0(i.q) && num0(i.p))(v.items),
    'pk-play': v => obj(v) && str(v.html) && str(v.css) && str(v.js),
    'pk-zones': list(zoneOk),
    'pk-md': str,
  };
  /* Tool that owns each key, used to name things in the summary. */
  const OWNER = { 'pk-notes': 'notes', 'pk-todos': 'todo-list', 'pk-kanban': 'kanban-board', 'pk-habits': 'habit-tracker', 'pk-flash': 'flashcards', 'pk-typing-best': 'typing-test', 'pk-split': 'expense-splitter', 'pk-invoice': 'invoice-generator', 'pk-play': 'code-playground', 'pk-zones': 'time-zone-converter', 'pk-md': 'markdown-editor' };
  const RAW = new Set(['pk-md']); // stored as plain text, not JSON

  function read() {
    const data = {};
    for (const k in SHAPES) {
      const s = localStorage.getItem(k); if (s == null) continue;
      if (RAW.has(k)) data[k] = s; else try { data[k] = JSON.parse(s); } catch { }
    }
    return data;
  }
  const put = (k, v) => localStorage.setItem(k, RAW.has(k) ? v : JSON.stringify(v));

  /** With a password the content is encrypted (sealText); only the date stays readable. */
  async function save(pass) {
    const now = new Date(), head = { app: 'pocket-toolkit', version: 1, date: now.toISOString() }, body = pass ? { sealed: await sealText(JSON.stringify(read()), pass) } : { data: read() };
    await download(JSON.stringify({ ...head, ...body }, null, 2), `pocket-toolkit-${now.toLocaleDateString('en-CA')}.json`, 'application/json');
  }
  const sealedIn = text => { try { const o = JSON.parse(text); return obj(o) && o.app === 'pocket-toolkit' && str(o.sealed) ? o : null; } catch { return null; } };
  /** Small dialog with one password field. go(password) returns false to stay open. */
  function askPass(title, hint, action, go) {
    const close = () => box.remove(), pw = h('input', { type: 'password', autocomplete: 'off', 'aria-label': t('bkPass'), style: { width: '100%' } }), err = h('div', { class: 'err' }), yes = h('button', { class: 'btn primary', type: 'submit' }, action);
    const box = h('div', { class: 'palette send-pal no-tr', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, onclick: e => { if (e.target === box) close(); }, onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } },
      h('div', { class: 'palette-box' }, h('div', { class: 'send-head' }, h('span', { class: 'send-ic' }, '🔒'), h('b', {}, title)),
        h('form', { class: 'bk-body', onsubmit: async e => { e.preventDefault(); err.textContent = ''; yes.disabled = true; const ok = await go(pw.value).catch(() => false); yes.disabled = false; if (ok === false) { err.textContent = t('bkWrong'); pw.select(); } else close(); } },
          h('p', {}, hint), field(t('bkPass'), pw), err, h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', type: 'button', onclick: close }, t('bkCancel')), yes))));
    document.body.append(box); pw.focus();
  }
  /** Returns { date, data } with valid entries only, or null when the file is not a backup. */
  function parse(text) {
    let o; try { o = JSON.parse(text); } catch { return null; }
    if (!obj(o) || o.app !== 'pocket-toolkit' || !obj(o.data)) return null;
    const data = {};
    for (const k in SHAPES) if (Object.hasOwn(o.data, k)) { let ok = false; try { ok = SHAPES[k](o.data[k]); } catch { } if (ok) data[k] = o.data[k]; }
    return Object.keys(data).length ? { date: new Date(o.date), data } : null;
  }

  let undo = null; // previous values, kept until the page closes
  /** Writes entries all together; on failure (storage full or blocked) puts the old ones back. */
  function write(data) {
    const before = Object.fromEntries(Object.keys(data).map(k => [k, localStorage.getItem(k)]));
    const restore = () => { for (const k in before) before[k] == null ? localStorage.removeItem(k) : localStorage.setItem(k, before[k]); };
    try { for (const k in data) put(k, data[k]); } catch (e) { try { restore(); } catch { } return null; }
    return restore;
  }

  function confirm(b, onDone) {
    const close = () => box.remove();
    const row = (ic, name, n) => h('div', {}, h('span', {}, ic + ' ' + name), h('span', { class: 'muted' }, n ?? ''));
    const count = v => Array.isArray(v) ? v.length : null;
    const rows = Object.keys(b.data).filter(k => OWNER[k]).map(k => { const tl = Kit.get(OWNER[k]); return row(tl.icon, tName(tl), count(b.data[k])); });
    if (b.data['pk-favs']) rows.unshift(row('★', t('favorites'), b.data['pk-favs'].length));
    if (['pk-lang', 'pk-theme', 'pk-accent', 'pk-density'].some(k => k in b.data)) rows.push(row('⚙', t('bkSettings')));
    const yes = h('button', { class: 'btn primary', onclick: () => { const r = write(b.data); close(); if (!r) return toast(t('bkFail')); undo = r; onDone(); toast(t('bkDone')); } }, t('bkReplace'));
    const box = h('div', { class: 'palette send-pal no-tr', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('bkImport'), onclick: e => { if (e.target === box) close(); }, onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } },
      h('div', { class: 'palette-box' },
        h('div', { class: 'send-head' }, h('span', { class: 'send-ic' }, '💾'), h('div', {}, h('b', {}, t('bkImport')), isNaN(b.date) ? null : h('div', { class: 'muted' }, b.date.toLocaleString(Lang.code, { dateStyle: 'long', timeStyle: 'short' })))),
        h('div', { class: 'bk-body' }, h('p', {}, t('bkAsk')), h('div', { class: 'list-items bk-list' }, rows),
          h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: close }, t('bkCancel')), yes))));
    document.body.append(box); yes.focus();
  }

  /** Buttons for the settings panel. onDone() must reload settings and redraw. */
  function controls(onDone) {
    const fi = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = fi.files[0]; fi.value = ''; if (!f) return; const text = await f.text(), s = sealedIn(text);
      const next = b => b ? confirm(b, onDone) : toast(t('bkBad'));
      if (s) askPass(t('bkImport'), t('bkLocked'), t('bkImport'), async p => { const data = JSON.parse(await openText(s.sealed, p)); next(parse(JSON.stringify({ app: s.app, date: s.date, data }))); }); else next(parse(text)); } });
    return [h('div', { class: 'row' },
      h('button', { class: 'btn sm', onclick: () => askPass(t('bkExport'), t('bkPassHint'), t('bkExport'), save) }, '⬇ ' + t('bkExport')), h('button', { class: 'btn sm', onclick: () => fi.click() }, '⬆ ' + t('bkImport')),
      undo ? h('button', { class: 'btn sm', onclick: () => { try { undo(); undo = null; onDone(); toast(t('bkUndone')); } catch { toast(t('bkFail')); } } }, '↩ ' + t('bkUndo')) : null, fi),
      h('div', { class: 'muted', style: { marginTop: '6px' } }, t('bkHint'))];
  }
  return { SHAPES, read, parse, write, controls };
})();
