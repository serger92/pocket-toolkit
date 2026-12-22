/* Core: tool registry + UI helpers shared by every tool. */
const Kit = {
  cats: [
    { id: 'images', color: '#e2603b', name: 'Images', icon: '🖼️', desc: 'Edit, convert, compress and transform images locally.' },
    { id: 'pdf', color: '#d63b3b', name: 'PDF', icon: '📄', desc: 'Merge, split, rotate, number and watermark PDFs privately.' },
    { id: 'data', color: '#0e8fa6', name: 'Data', icon: '📊', desc: 'Explore, clean and convert CSV and JSON.' },
    { id: 'developer', color: '#5b4bdb', name: 'Developer', icon: '🧑‍💻', desc: 'Formatters, encoders, decoders, generators and references.' },
    { id: 'text', color: '#c47f00', name: 'Text', icon: '✍️', desc: 'Write, clean, count and transform text.' },
    { id: 'design', color: '#d63b7a', name: 'Design', icon: '🎨', desc: 'Colors, gradients, shadows and CSS helpers.' },
    { id: 'files', color: '#6b7280', name: 'Files', icon: '🗂️', desc: 'Inspect and fingerprint files.' },
    { id: 'utilities', color: '#2f8f4e', name: 'Utilities', icon: '🧮', desc: 'Converters and everyday calculators.' },
    { id: 'business', color: '#1f6feb', name: 'Business', icon: '💼', desc: 'Invoices and the numbers behind a business.' },
    { id: 'social', color: '#0ea5e9', name: 'Social', icon: '💬', desc: 'Character limits, captions and campaign links.' },
    { id: 'security', color: '#7c3aed', name: 'Security', icon: '🔒', desc: 'Passwords, secrets, encryption and 2FA.' },
    { id: 'media', color: '#db2777', name: 'Media', icon: '🎬', desc: 'Audio and video tools, tones and recording.' },
    { id: 'productivity', color: '#0d9488', name: 'Productivity', icon: '✅', desc: 'Notes, to-dos, boards and focus tools.' },
  ],
  tools: [],
  add(t) { this.tools.push(t); },
  get(id) { return this.tools.find(t => t.id === id); },
};

/* Let append/prepend/replaceChildren skip null/false/undefined (used for optional UI pieces). */
for (const m of ['append', 'prepend', 'replaceChildren']) {
  const orig = Element.prototype[m];
  Element.prototype[m] = function (...kids) { return orig.apply(this, kids.filter(k => k != null && k !== false)); };
}

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'checked' || k === 'selected' || k === 'disabled' || k === 'readOnly') e[k] = !!v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    e.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return e;
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1600);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const ta = h('textarea', { value: text }); document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast(t('copied'));
}
function copyBtn(get, label = t('copy')) {
  return h('button', { class: 'btn sm', onclick: () => copyText(typeof get === 'function' ? get() : get) }, label);
}
/* Inside a claude.ai artifact, downloads go through the platform's `downloads` capability. */
const ALLOWED_EXT = /\.(gif|png|jpe?g|webp|mp4|webm|txt|json|md|docx|pptx|epub|csv|ttf|html|svg|pdf|xlsx|zip|ics|mp3|m4a|tiff?|otf|woff2)$/i;
const dlCap = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
async function download(data, filename, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (Send.take(blob, filename)) return;
  if (dlCap) {
    const d = await dlCap;
    if (d) {
      let name = filename;
      if (!ALLOWED_EXT.test(name)) {
        if (/\.(ico|wav)$/i.test(name)) { toast(`.${name.split('.').pop()} files can't be saved from this page; open the local copy of the toolkit`); return; }
        name += '.txt';
      }
      try { await d.save({ filename: name, data: blob }); toast('Saved ' + name); }
      catch (e) { if (e?.code !== 'declined') toast('Could not save: ' + (e?.message || e?.code || e)); }
      return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function fmtBytes(n) {
  if (!isFinite(n)) return '—';
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i ? n.toFixed(n < 10 ? 2 : 1) : n) + ' ' + u[i];
}
const fmtNum = (n, d = 2) => isFinite(n) ? Number(n).toLocaleString(undefined, { maximumFractionDigits: d }) : '—';
const debounce = (fn, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* Form controls */
function field(label, control, extra) { return h('label', { class: 'f' }, label, control, extra); }
function input(props = {}) { return h('input', props); }
function num(value, props = {}) { return h('input', { type: 'number', value, step: 'any', ...props, style: { width: props.width || '110px' } }); }
function check(label, checked = false) {
  const c = h('input', { type: 'checkbox', checked });
  const l = h('label', { class: 'chk' }, c, label); l.input = c;
  Object.defineProperty(l, 'checked', { get: () => c.checked, set: v => { c.checked = v; } });
  return l;
}
function select(options, value) {
  const s = h('select');
  for (const o of options) {
    const [v, t] = Array.isArray(o) ? o : [o, o];
    s.append(h('option', { value: v, selected: v === value }, t));
  }
  return s;
}
function textarea(props = {}) { return h('textarea', { spellcheck: 'false', ...props }); }

/** Output block: label + copy button + readonly textarea. */
function outputBox(label = t('output'), rows) {
  const ta = textarea({ readOnly: true, style: rows ? { minHeight: rows + 'px' } : null });
  const wrap = h('div', {}, h('div', { class: 'out-head' }, h('span', {}, label), h('span', {}, copyBtn(() => ta.value), ' ', h('button', { class: 'btn sm dl', onclick: () => download(ta.value, 'output.txt', 'text/plain') }, t('download')))), ta);
  wrap.ta = ta;
  Object.defineProperty(wrap, 'value', { get: () => ta.value, set: v => { ta.value = v; } });
  return wrap;
}

/**
 * Common "text in → text out" tool.
 * opts: { sample, placeholder, controls: [nodes], run(input) -> string | {out, info}, outLabel, side }
 */
function textTool(root, opts) {
  const inp = textarea({ placeholder: opts.placeholder || t('paste'), value: opts.sample || '' });
  const out = outputBox(opts.outLabel || t('output'));
  const info = h('div', { class: 'muted' });
  const err = h('div', { class: 'err' });
  const go = () => {
    err.textContent = ''; info.textContent = '';
    try {
      const r = opts.run(inp.value);
      if (r && typeof r === 'object') { out.value = r.out ?? ''; info.textContent = r.info || ''; if (r.error) err.textContent = r.error; }
      else out.value = r ?? '';
    } catch (e) { out.value = ''; err.textContent = e.message || String(e); }
  };
  const ctr = h('div', { class: 'row' }, opts.controls || []);
  const body = opts.side === false
    ? h('div', { class: 'stack' }, field(opts.inLabel || t('input'), inp), out)
    : h('div', { class: 'cols' }, field(opts.inLabel || t('input'), inp), out);
  root.append(h('div', { class: 'panel stack' }, (opts.controls || []).length ? ctr : null, body, err, info));
  root.addEventListener('input', debounce(go, 80));
  root.addEventListener('change', go);
  go();
  return { inp, out, go };
}

/** File picker + drop zone. onFiles(FileList as array) */
function dropZone(onFiles, { accept = '*/*', multiple = false, label } = {}) {
  const fi = h('input', { type: 'file', accept: /image\/\*/.test(accept) ? accept + ',.heic,.heif' : accept, multiple, hidden: true, onchange: () => { const f = [...fi.files]; fi.value = ''; if (f.length) give(f); } });
  const text = h('div', {}, label || (multiple ? t('dropMany') : t('dropOne')));
  /* HEIC photos become JPEG before any image tool sees them (heic.js). */
  const give = async f => {
    if (/image\/\*/.test(accept)) { const was = text.textContent; try { f = await Heic.convertAll(f, (n, all) => { text.textContent = 'Converting HEIC photos…' + (all > 1 ? ` ${n}/${all}` : ''); }); } finally { if (text.textContent !== was) text.textContent = was; } }
    return onFiles(f);
  };
  const z = h('div', { class: 'drop', onclick: () => fi.click() },
    h('div', { class: 'drop-ic' }, '⇪'), text, fi);
  z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
  z.addEventListener('dragleave', () => z.classList.remove('over'));
  z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('over'); const f = [...e.dataTransfer.files]; if (f.length) z.receive(f); });
  z.receive = f => give(multiple ? f : [f[0]]);
  return z;
}

function loadImage(file) {
  return new Promise((res, rej) => {
    const url = typeof file === 'string' ? file : URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Could not read that image'));
    img.src = url;
  });
}
const readText = f => f.text();
const readBuf = f => f.arrayBuffer();
function canvasOf(w, hgt) { const c = document.createElement('canvas'); c.width = w; c.height = hgt; return c; }
function canvasBlob(c, type = 'image/png', q = 0.92) { return new Promise(r => c.toBlob(r, type, q)); }
function baseName(name) { return name.replace(/\.[^.]+$/, ''); }
const extFor = t => ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif' }[t] || 'bin');

/* Libraries are shipped with the app (see lib/LICENSES.txt); nothing is loaded from other sites. */
const LIB = new URL('lib/', document.baseURI).href;
function loadScript(src, globalName) {
  if (globalName && window[globalName]) return Promise.resolve(window[globalName]);
  return new Promise((res, rej) => {
    const s = h('script', { src });
    s.onload = () => res(globalName ? window[globalName] : true);
    s.onerror = () => rej(new Error('Could not load library (are you offline?): ' + src));
    document.head.append(s);
  });
}

/* Random + bytes helpers */
function randInt(max) { // uniform in [0, max)
  const lim = Math.floor(0x100000000 / max) * max; const b = new Uint32Array(1);
  do crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % max;
}
const enc = new TextEncoder(), dec = new TextDecoder();
const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
function bytesToB64(bytes) { let s = ''; const b = new Uint8Array(bytes); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
function b64ToBytes(b64) { const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '') + '==='.slice((b64.replace(/\s/g, '').length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); }

/* Password encryption: AES-256-GCM, key from PBKDF2-SHA-256. 600,000 rounds since version 2; version 1 data used 310,000. */
const KDF_NOW = 600000, KDF_V1 = 310000;
async function aesKey(pass, salt, rounds = KDF_NOW) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: rounds, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** Text ⇄ "pk2:…" (salt, iv, ciphertext in Base64). Also opens older "pk1:…" text. */
async function sealText(text, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(pass, salt), enc.encode(text))), all = new Uint8Array(28 + ct.length);
  all.set(salt); all.set(iv, 16); all.set(ct, 28); return 'pk2:' + bytesToB64(all);
}
async function openText(s, pass) {
  s = s.trim(); const b = b64ToBytes(s.replace(/^pk[12]:/, ''));
  return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, await aesKey(pass, b.slice(0, 16), s.startsWith('pk2:') ? KDF_NOW : KDF_V1), b.slice(28)));
}
