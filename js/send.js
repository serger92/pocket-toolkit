/*
 * Chains tools together. Every tool saves through download() and reads through dropZone()
 * (or a textarea), so results can move between tools without the tools knowing about it:
 *  - decorate() adds "Send to…" next to download buttons;
 *  - clicking it runs the tool's own download button while download() hands files to take();
 *  - open() lists the tools that accept those files, and deliver() drops them into the chosen one.
 */
const Send = (() => {
  const IMAGE = ['image-resizer', 'image-cropper', 'image-converter', 'watermark', 'image-effects', 'rotate-flip', 'frame-corners', 'remove-background', 'redact-image', 'screenshot-studio', 'meme-generator', 'social-image-resizer', 'image-combiner', 'image-splitter', 'images-to-pdf', 'gif-maker', 'color-extractor', 'qr-scanner', 'image-to-text', 'photo-cleaner', 'image-info', 'exif-viewer', 'image-ascii', 'color-blindness', 'favicon-generator', 'image-base64'];
  const TEXT = ['word-counter', 'text-cleaner', 'case-converter', 'find-replace', 'extractor', 'text-redactor', 'readability', 'diff-checker', 'text-to-pdf', 'markdown-editor', 'text-to-speech', 'thread-splitter', 'encrypt-text', 'base64', 'hash-generator'];
  const ANY = ['zip-creator', 'encrypt-file', 'checksum-verifier', 'file-inspector', 'hex-viewer', 'batch-rename', 'duplicate-files'];
  /* Tools per kind of file, most useful first. */
  const MAP = {
    image: IMAGE,
    svg: ['svg-tools', ...IMAGE],
    pdf: ['sign-pdf', 'compress-pdf', 'fill-pdf', 'redact-pdf', 'pdf-to-images', 'image-to-text', 'merge-pdf', 'split-pdf', 'organize-pdf', 'rotate-pdf', 'page-numbers-pdf', 'watermark-pdf', 'metadata-pdf'],
    csv: ['csv-studio', 'csv-json', 'csv-sql', ...TEXT],
    json: ['json-formatter', 'json-tools', 'json-to-types', 'jsonpath', 'json-diff', ...TEXT],
    xml: ['xml-formatter', 'xml-json', ...TEXT],
    md: ['markdown-editor', 'markdown-html', ...TEXT.filter(x => x !== 'markdown-editor')],
    sql: ['sql-formatter', ...TEXT],
    text: TEXT,
    audio: ['audio-trimmer', 'audio-effects'],
    video: ['video-thumbnails', 'video-frames', 'audio-effects'],
    any: [],
  };
  const MULTI = new Set(['photo-cleaner', 'image-to-text', 'image-converter', 'image-combiner', 'images-to-pdf', 'gif-maker', 'merge-pdf', 'zip-creator', 'checksum-verifier', 'batch-rename', 'duplicate-files']);
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif', gif: 'image/gif', bmp: 'image/bmp', ico: 'image/x-icon', svg: 'image/svg+xml', pdf: 'application/pdf', csv: 'text/csv', tsv: 'text/tab-separated-values', json: 'application/json', xml: 'application/xml', md: 'text/markdown', html: 'text/html', txt: 'text/plain', sql: 'text/plain', wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', zip: 'application/zip' };
  const TEXT_EXT = /^(txt|log|html?|css|js|ts|yml|yaml|ini|env|srt|vtt|gitignore|py|go|rs|sh|toml)$/;
  const extOf = f => (f.name.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();

  async function kindOf(f) {
    const ext = extOf(f), type = f.type && f.type !== 'application/octet-stream' ? f.type : MIME[ext] || '';
    if (/svg/.test(type)) return 'svg';
    if (type.startsWith('image/')) return 'image';
    if (type.startsWith('audio/')) return 'audio';
    if (type.startsWith('video/')) return 'video';
    if (type === 'application/pdf') return 'pdf';
    if (/csv|tab-separated/.test(type) || /^[ct]sv$/.test(ext)) return 'csv';
    if (/json/.test(type)) return 'json';
    if (/markdown/.test(type) || ext === 'md') return 'md';
    if (ext === 'sql') return 'sql';
    if (/xml$/.test(type)) return 'xml';
    if (!type.startsWith('text/') && !TEXT_EXT.test(ext)) return 'any';
    // Tools name their text results "output.txt", so look inside.
    const s = (await f.slice(0, 2e6).text()).trim();
    if (/^[{[]/.test(s)) { try { JSON.parse(s); return 'json'; } catch { } }
    if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(s)) return 'svg';
    if (/^<\?xml/i.test(s)) return 'xml';
    return 'text';
  }
  async function toolsFor(files) {
    const kinds = [...new Set((await Promise.all(files.map(kindOf))).map(k => k === 'svg' && files.length > 1 ? 'image' : k))];
    const ids = [...(kinds.length === 1 ? MAP[kinds[0]] : []), ...ANY, ...(files.length < 3 ? ['file-compare'] : [])];
    return ids.filter(id => files.length === 1 || MULTI.has(id)).map(id => Kit.get(id)).filter(Boolean);
  }

  /* ---------- collecting a result ---------- */
  let cap = null;
  const endCap = () => { if (!cap) return null; const c = cap; cap = null; clearTimeout(c.timer); c.src.disabled = false; c.src.textContent = c.label; return c; };
  /** Called by download(): returns true when the file was collected instead of saved. */
  function take(blob, name) {
    if (!cap) return false;
    const type = blob.type && blob.type !== 'application/octet-stream' ? blob.type : MIME[(name.split('.').pop() || '').toLowerCase()] || '';
    cap.files.push(new File([blob], name, { type }));
    clearTimeout(cap.timer);
    cap.timer = setTimeout(() => { const c = endCap(), fs = c.files.filter(f => f.size); fs.length ? open(fs) : toast(t('sendNone')); }, 500); // tools save batches ~300 ms apart
    return true;
  }
  function collect(btn, src) {
    endCap();
    if (btn.disabled) return toast(t('sendNone'));
    cap = { files: [], src, label: src.textContent };
    src.disabled = true; src.textContent = t('sendWait');
    const wait = () => { if (!cap) return; if (btn.isConnected && btn.disabled) cap.timer = setTimeout(wait, 1000); else { endCap(); toast(t('sendNone')); } };
    cap.timer = setTimeout(wait, 12000);
    btn.click();
  }
  // Any other real click means the person moved on: later downloads must save normally.
  document.addEventListener('click', e => { if (e.isTrusted && cap && !cap.files.length && e.target !== cap.src) endCap(); }, true);
  window.addEventListener('hashchange', () => endCap());

  const english = b => [...b.childNodes].map(n => n.__en ?? n.textContent).join('');
  function decorate(body) {
    const add = b => {
      if (b.__send || !(b.classList.contains('dl') || /⬇|\b(download|export|create (the )?pdf)\b/i.test(english(b)))) return;
      b.__send = true;
      if (b.parentElement?.querySelector(':scope > .send-btn')) return;
      const s = h('button', { class: 'btn send-btn' + (b.classList.contains('sm') ? ' sm' : ''), type: 'button', onclick: e => { e.stopPropagation(); collect(b, s); } }, '↗ ' + t('sendTo'));
      b.after(' ', s);
    };
    const scan = n => { if (n.nodeType !== 1) return; if (n.matches('button')) add(n); n.querySelectorAll('button').forEach(add); };
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(body, { childList: true, subtree: true });
  }

  /* ---------- choosing a tool ---------- */
  let box = null;
  const close = () => { box?.remove(); box = null; };
  async function open(files) {
    close();
    const here = location.hash.match(/^#\/tool\/([^/]+)/)?.[1], list = (await toolsFor(files)).filter(x => x.id !== here);
    const q = h('input', { placeholder: t('search'), 'aria-label': t('search'), autocomplete: 'off' }), items = h('div', { class: 'palette-list' });
    const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    let shown = [], sel = 0;
    const draw = () => {
      const w = norm(q.value.trim());
      shown = list.filter(x => !w || norm(tName(x) + ' ' + tDesc(x) + ' ' + x.name).includes(w)); sel = Math.max(0, Math.min(sel, shown.length - 1));
      items.replaceChildren(...(shown.length ? shown.map((x, i) => {
        const c = Kit.cats.find(k => k.id === x.cat), a = h('a', { href: `#/tool/${x.id}`, class: i === sel ? 'sel' : '', onclick: e => { e.preventDefault(); go(x.id, files); } }, h('span', { class: 'ic' }, x.icon), h('span', { class: 'nm' }, tName(x)), h('span', { class: 'ct' }, catName(c)));
        a.style.setProperty('--c', c.color); return a;
      }) : [h('div', { class: 'empty' }, t('nothing'))]));
      items.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
    };
    q.addEventListener('input', () => { sel = 0; draw(); });
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sel += e.key === 'ArrowDown' ? 1 : -1; draw(); e.preventDefault(); }
      else if (e.key === 'Enter' && shown[sel]) go(shown[sel].id, files);
    });
    const size = fmtBytes(files.reduce((a, f) => a + f.size, 0));
    const thumb = files[0].type.startsWith('image/') ? h('img', { src: URL.createObjectURL(files[0]), alt: '', onload: e => URL.revokeObjectURL(e.target.src) }) : h('span', { class: 'send-ic' }, '📄');
    box = h('div', { class: 'palette send-pal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('sendPick'), onclick: e => { if (e.target === box) close(); }, onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } },
      h('div', { class: 'palette-box' },
        h('div', { class: 'send-head' }, thumb, h('div', {}, h('b', {}, t('sendPick')), h('div', { class: 'muted no-tr' }, files.length > 1 ? `${files[0].name} +${files.length - 1} · ${size}` : `${files[0].name} · ${size}`)), h('button', { class: 'icon-btn', 'aria-label': '✕', onclick: close }, '✕')),
        q, items));
    document.body.append(box); draw(); q.focus();
  }

  /* ---------- handing over ---------- */
  let pending = null;
  function go(id, files) {
    close(); pending = { id, files };
    const to = `#/tool/${id}`;
    if (location.hash === to) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = to;
  }
  /** Called once a tool has rendered. */
  async function deliver(id, body) {
    const p = pending; pending = null;
    if (!p || p.id !== id) return;
    const zone = body.querySelector('.drop');
    if (zone?.receive) zone.receive(p.files);
    else {
      const ta = [...body.querySelectorAll('textarea')].find(x => !x.readOnly); if (!ta) return;
      ta.value = await p.files[0].text();
      for (const ev of ['input', 'change']) ta.dispatchEvent(new Event(ev, { bubbles: true }));
    }
    toast(t('sendGot'));
  }

  /* Files dropped outside a drop zone: offer the matching tools instead of leaving the page. */
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  document.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener('drop', e => { if (e.defaultPrevented || !hasFiles(e)) return; e.preventDefault(); const f = [...e.dataTransfer.files]; if (f.length) open(f); });

  return { MAP, ANY, MULTI, kindOf, toolsFor, take, decorate, open, go, deliver };
})();
