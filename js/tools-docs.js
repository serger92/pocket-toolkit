/* Document tools: sign a PDF, read text in images and scans (OCR), clean photos in batches. */

/* ---------- PDF.js: draws PDF pages ---------- */
async function pdfJs() {
  const L = await import(LIB + 'pdf.js');
  L.GlobalWorkerOptions.workerSrc = LIB + 'pdf.worker.js';
  return L;
}
/* isEvalSupported: false keeps crafted fonts from ever being turned into code. */
async function openPdf(bytes) {
  const L = await pdfJs();
  try { return await L.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise; }
  catch (e) { throw new Error(e?.name === 'PasswordException' ? 'This PDF is protected by a password. Remove the password first.' : 'Could not read that PDF'); }
}
async function pdfPageCanvas(page, scale) {
  const vp = page.getViewport({ scale }), c = canvasOf(Math.round(vp.width), Math.round(vp.height));
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  return c;
}
const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

/* ---------- Sign PDF ---------- */
/** Crops a canvas to its visible pixels; null when it is empty. */
function trimCanvas(c, pad = 6) {
  const { width: W, height: H } = c, d = c.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const o = canvasOf(x1 - x0 + 1 + 2 * pad, y1 - y0 + 1 + 2 * pad); o.getContext('2d').drawImage(c, pad - x0, pad - y0); return o;
}
/** Turns photographed paper transparent and keeps the ink. */
function paperToAlpha(c) {
  const x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Uint32Array(256), n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 250) return c; hist[Math.min(d[i], d[i + 1], d[i + 2])]++; }
  let paper = 255, seen = 0; while (paper > 1 && (seen += hist[paper]) < n * .3) paper--;
  for (let i = 0; i < d.length; i += 4) d[i + 3] = 255 * Math.max(0, Math.min(1, (paper * .82 - Math.min(d[i], d[i + 1], d[i + 2])) / (paper * .3)));
  x.putImageData(im, 0, 0); return c;
}
function textCanvas(text, font, color) {
  const size = 96, f = `${size}px ${font}`, m = canvasOf(1, 1).getContext('2d'); m.font = f;
  const c = canvasOf(Math.min(4000, Math.ceil(m.measureText(text).width + size * 2)), size * 2.4), x = c.getContext('2d');
  x.font = f; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, size, c.height / 2); return trimCanvas(c);
}

Kit.add({
  id: 'sign-pdf', cat: 'pdf', icon: '🖋️', name: 'Sign PDF',
  desc: 'Draw, type or import your signature and place it on any page',
  render(root) {
    let file = null, bytes = null, pdf = null, cur = 0, items = [], sel = null, mode = 'draw', color = '#1b1f3b', drawn = 0, imgSig = null, task = 0;
    const err = h('div', { class: 'err' }), info = h('div', { class: 'muted' }), warn = h('div', { class: 'err' });

    /* Signature sources */
    const pad = h('canvas', { width: 1200, height: 380, class: 'sig-pad', 'aria-label': 'Signature area' }), px = pad.getContext('2d'); const strokes = [];
    const redraw = () => {
      px.clearRect(0, 0, pad.width, pad.height); px.lineCap = px.lineJoin = 'round'; px.lineWidth = 7; px.strokeStyle = px.fillStyle = color;
      for (const s of strokes) {
        px.beginPath(); px.moveTo(...s[0]);
        if (s.length === 1) { px.arc(...s[0], 4, 0, 7); px.fill(); continue; }
        for (let i = 1; i < s.length - 1; i++) px.quadraticCurveTo(...s[i], (s[i][0] + s[i + 1][0]) / 2, (s[i][1] + s[i + 1][1]) / 2);
        px.lineTo(...s[s.length - 1]); px.stroke();
      }
    };
    const pos = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
    pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); drawn = 1; strokes.push([pos(e)]); redraw(); });
    pad.addEventListener('pointermove', e => { if (!drawn) return; for (const v of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) strokes[strokes.length - 1].push(pos(v)); redraw(); });
    ['pointerup', 'pointercancel'].forEach(k => pad.addEventListener(k, () => drawn = 0));
    const typed = input({ placeholder: 'Your name', style: { width: '260px' } }), font = select([['"Snell Roundhand","Segoe Script","Dancing Script",cursive', 'Handwriting'], ['"Bradley Hand","Ink Free","Comic Sans MS",cursive', 'Casual'], ['Georgia,"Times New Roman",serif', 'Serif']]);
    const typedPv = h('div', { class: 'sig-typed no-tr' });
    const drawTyped = () => { typedPv.textContent = typed.value; typedPv.style.fontFamily = font.value; typedPv.style.color = color; }; typed.oninput = font.onchange = drawTyped;
    const clean = check('Remove the paper background', true), imgPv = h('div', { class: 'sig-img' }); let imgFile = null;
    const loadSig = async () => {
      if (!imgFile) return;
      try {
        const im = await loadImage(imgFile), k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = canvasOf(Math.max(1, Math.round(im.naturalWidth * k)), Math.max(1, Math.round(im.naturalHeight * k)));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); imgSig = trimCanvas(clean.checked ? paperToAlpha(c) : c, 0); imgPv.replaceChildren(imgSig || h('div', { class: 'err' }, 'Nothing left after removing the background'));
      } catch (e) { imgSig = null; imgPv.replaceChildren(h('div', { class: 'err' }, e.message)); }
    };
    clean.input.onchange = loadSig;
    const panes = {
      draw: h('div', { class: 'stack' }, pad, h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { strokes.pop(); redraw(); } }, '↶ Undo'), h('button', { class: 'btn sm', onclick: () => { strokes.length = 0; redraw(); } }, 'Clear'))),
      type: h('div', { class: 'stack' }, h('div', { class: 'row' }, field('Name', typed), field('Style', font)), typedPv),
      image: h('div', { class: 'stack' }, h('input', { type: 'file', accept: 'image/*,.heic,.heif', onchange: async e => { [imgFile] = await Heic.convertAll([...e.target.files]); loadSig(); } }), clean, imgPv),
    };
    const seg = h('div', { class: 'seg' }), pane = h('div'), dots = h('div', { class: 'row' });
    const drawMode = () => {
      seg.replaceChildren(...[['draw', '✒️ Draw'], ['type', '⌨️ Type'], ['image', '🖼 Image']].map(([k, l]) => h('button', { class: mode === k ? 'on' : '', onclick: () => { mode = k; drawMode(); } }, l)));
      pane.replaceChildren(panes[mode]); dots.hidden = mode === 'image';
      dots.replaceChildren(...['#1b1f3b', '#0b57d0', '#b3261e'].map(c => h('button', { class: 'accent-dot' + (c === color ? ' on' : ''), style: { background: c }, 'aria-label': c, onclick: () => { color = c; drawMode(); redraw(); drawTyped(); } })));
    };
    const extra = input({ value: new Date().toLocaleDateString(Lang.code), style: { width: '220px' } });

    /* Page and placed items: x, y, w, h are fractions of the page as displayed. */
    const cv = h('canvas', { class: 'sign-canvas' }), layer = h('div', { class: 'sign-layer' }), sheet = h('div', { class: 'sign-sheet' }, cv, layer), pageNo = h('span', { class: 'mono' });
    const place = (src, wFrac, hFrac) => {
      if (!pdf) return toast('Add a PDF first');
      if (!src) return toast(mode === 'draw' ? 'Draw your signature first' : 'Nothing to add yet');
      const asp = src.width / src.height, pw = cv.width, ph = cv.height; let w = wFrac ?? hFrac * ph * asp / pw, hh = w * pw / asp / ph;
      const k = Math.min(1, .9 / w, .5 / hh); w *= k; hh *= k;
      const n = items.filter(i => i.page === cur).length; sel = { page: cur, src: src.toDataURL('image/png'), w, h: hh, x: Math.max(0, Math.min(1 - w, .58 - n * .03)), y: Math.max(0, Math.min(1 - hh, .78 - n * .07)) };
      items.push(sel); drawItems(); const el = layer.lastElementChild; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true });
    };
    const clampIt = i => { i.x = Math.max(0, Math.min(1 - i.w, i.x)); i.y = Math.max(0, Math.min(1 - i.h, i.y)); };
    const remove = i => { items = items.filter(x => x !== i); if (sel === i) sel = null; drawItems(); };
    function drawItems() {
      layer.replaceChildren(...items.filter(i => i.page === cur).map(i => {
        const el = h('div', { class: 'sign-item' + (i === sel ? ' on' : ''), tabindex: 0, 'aria-label': 'Placed item. Arrow keys move it, plus and minus resize it, Delete removes it.' }, h('img', { src: i.src, draggable: 'false', alt: '' }), h('button', { class: 'sign-x', 'aria-label': 'Remove', onclick: e => { e.stopPropagation(); remove(i); } }, '✕'), h('span', { class: 'sign-grip' }));
        const put = () => { clampIt(i); Object.assign(el.style, { left: i.x * 100 + '%', top: i.y * 100 + '%', width: i.w * 100 + '%', height: i.h * 100 + '%' }); };
        const resize = w => { const r = i.h / i.w; w = Math.max(.02, Math.min(w, 1 - i.x, (1 - i.y) / r)); i.w = w; i.h = w * r; put(); };
        const pick = () => { sel = i; layer.querySelectorAll('.sign-item').forEach(x => x.classList.toggle('on', x === el)); };
        el.addEventListener('focus', pick);
        el.addEventListener('pointerdown', e => {
          if (e.target.closest('.sign-x')) return; e.preventDefault(); el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId);
          const r = layer.getBoundingClientRect(), grip = e.target.classList.contains('sign-grip'), s = { x: e.clientX, y: e.clientY, ix: i.x, iy: i.y, w: i.w };
          const mv = v => { const dx = (v.clientX - s.x) / r.width, dy = (v.clientY - s.y) / r.height; if (grip) resize(s.w + dx); else { i.x = s.ix + dx; i.y = s.iy + dy; put(); } };
          const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
          el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
        });
        el.addEventListener('keydown', e => {
          const st = e.shiftKey ? .02 : .004, k = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
          if (e.target !== el) return;
          if (k) { e.preventDefault(); i.x += k[0]; i.y += k[1]; put(); }
          else if (e.key === '+' || e.key === '=') resize(i.w * 1.05); else if (e.key === '-') resize(i.w / 1.05);
          else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(i); }
        });
        put(); return el;
      }));
    }
    async function showPage(n) {
      cur = Math.max(0, Math.min(pdf.numPages - 1, n)); sel = null; const me = ++task;
      pageNo.textContent = `${cur + 1} / ${pdf.numPages}`;
      const page = await pdf.getPage(cur + 1), v = page.getViewport({ scale: 1 }), c = await pdfPageCanvas(page, Math.min(3, 1640 / v.width));
      if (me !== task) return;
      cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); drawItems();
    }
    const everywhere = async () => {
      if (!sel) return toast('Select a placed item first');
      const s = { ...sel }, doc = pdf, size = async p => (await doc.getPage(p + 1)).getViewport({ scale: 1 }), v0 = await size(s.page), asp = s.w * v0.width / (s.h * v0.height), copies = [];
      for (let p = 0; p < doc.numPages; p++) { // pages can differ in size: keep the item's real size and proportions
        if (p === s.page) continue; const v = await size(p), pw = Math.min(s.w * v0.width, v.width * .9, v.height * .5 * asp), c = { ...s, page: p, w: pw / v.width, h: pw / asp / v.height };
        clampIt(c); copies.push(c);
      }
      if (doc !== pdf) return; items.push(...copies);
      toast('Copied to every page');
    };
    const save = async () => {
      if (!pdf) return toast('Add a PDF first'); if (!items.length) return toast('Place a signature first');
      err.textContent = ''; const was = file;
      try {
        const L = await pdfLib(), doc = await L.PDFDocument.load(bytes, { updateMetadata: false }), png = {};
        for (const i of items) {
          const v = (await pdf.getPage(i.page + 1)).getViewport({ scale: 1 }), at = (fx, fy) => v.convertToPdfPoint(fx * v.width, fy * v.height);
          const [ax, ay] = at(i.x, i.y + i.h), [bx, by] = at(i.x + i.w, i.y + i.h), [cx, cy] = at(i.x, i.y); // bottom-left, bottom-right, top-left as displayed
          doc.getPage(i.page).drawImage(png[i.src] ||= await doc.embedPng(i.src), { x: ax, y: ay, width: Math.hypot(bx - ax, by - ay), height: Math.hypot(cx - ax, cy - ay), rotate: L.radians(Math.atan2(by - ay, bx - ax)) });
        }
        await download(pdfBlob(await doc.save()), `${baseName(was.name)}-signed.pdf`);
      } catch (e) { err.textContent = /encrypted/i.test(e.message) ? 'This PDF is protected against changes, so it cannot be signed here.' : e.message; }
    };
    const work = h('div', { class: 'stack', hidden: true },
      h('div', { class: 'row' }, h('button', { class: 'btn sm', 'aria-label': 'Previous page', onclick: () => showPage(cur - 1) }, '←'), pageNo, h('button', { class: 'btn sm', 'aria-label': 'Next page', onclick: () => showPage(cur + 1) }, '→'), h('button', { class: 'btn sm', onclick: everywhere }, 'Copy selected item to every page'), h('button', { class: 'btn primary dl', onclick: save }, '⬇ Download signed PDF')),
      err, sheet, h('div', { class: 'muted' }, 'Drag to move, pull the corner to resize. Keyboard: arrows, + and −, Delete.'));
    root.append(
      h('div', { class: 'panel stack' }, dropZone(async ([f]) => {
        err.textContent = warn.textContent = ''; info.textContent = 'Loading…';
        try {
          const b = new Uint8Array(await readBuf(f)), d = await openPdf(b);
          pdf?.destroy(); file = f; bytes = b; pdf = d; items = []; work.hidden = false; await showPage(0);
          info.textContent = `${f.name} · ${fmtBytes(f.size)} · ${pdf.numPages} pages`;
          if (new TextDecoder('latin1').decode(b).includes('/ByteRange')) warn.textContent = '⚠ This PDF already carries a certified digital signature. Changing it will make that signature invalid.';
        } catch (e) { info.textContent = ''; warn.textContent = e.message; }
      }, { accept: 'application/pdf,.pdf', label: 'Drop a PDF here or click to choose' }), info, warn),
      h('div', { class: 'panel stack' }, h('div', { class: 'row' }, seg, dots), pane,
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => place(mode === 'draw' ? trimCanvas(pad) : mode === 'type' ? (typed.value.trim() ? textCanvas(typed.value.trim(), font.value, color) : null) : imgSig, .3) }, '＋ Place signature'),
          field('Date or text', extra), h('button', { class: 'btn', onclick: () => place(extra.value.trim() ? textCanvas(extra.value.trim(), 'Helvetica,Arial,sans-serif', color) : null, null, .016) }, '＋ Place text'))),
      h('div', { class: 'panel stack' }, work, h('div', { class: 'muted' }, 'This adds an image of your signature. It is not a certified electronic signature: it does not prove who signed or that the file was not changed. Your PDF is never uploaded.')));
    drawMode();
  }
});

/* ---------- OCR ---------- */
const OCR_LANGS = [['eng', 'English'], ['fra', 'Français'], ['spa', 'Español'], ['deu', 'Deutsch'], ['ita', 'Italiano'], ['por', 'Português'], ['nld', 'Nederlands'], ['pol', 'Polski'], ['rus', 'Русский'], ['jpn', '日本語'], ['chi_sim', '简体中文'], ['ara', 'العربية']];
const OCR_OF = { en: 'eng', fr: 'fra', es: 'spa', de: 'deu', it: 'ita', pt: 'por', nl: 'nld', pl: 'pol', ru: 'rus', ja: 'jpn', zh: 'chi_sim', ar: 'ara' };
const OCR = {
  worker: null, langs: '', onProgress: null, gen: 0,
  /*
   * Models are shipped as ocr/<lang>.js because the page may not fetch from other sites.
   * The worker asks for "<lang>.traineddata.gz"; this small bootstrap answers from those files.
   */
  async start(langs) {
    if (this.worker && this.langs === langs) return this.worker;
    this.stop(); const gen = this.gen;
    const T = await loadScript(LIB + 'tesseract.js', 'Tesseract');
    const boot = `const net = self.fetch;
self.fetch = (u, o) => {
  const m = String(u).match(/\\/([a-z_]+)\\.traineddata\\.gz$/); if (!m) return net(u, o);
  importScripts(${JSON.stringify(new URL('ocr/', document.baseURI).href)} + m[1] + '.js');
  const s = atob(self.OCR_DATA[m[1]]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  delete self.OCR_DATA[m[1]]; return Promise.resolve(new Response(b));
};
importScripts(${JSON.stringify(LIB + 'tesseract.worker.js')});`;
    const url = URL.createObjectURL(new Blob([boot], { type: 'text/javascript' }));
    let fail; const failed = new Promise((_, rej) => { fail = rej; }); failed.catch(() => { });
    const made = T.createWorker(langs, 1, { workerPath: url, workerBlobURL: false, corePath: LIB.replace(/\/$/, ''), langPath: 'local', cacheMethod: 'none', logger: m => this.onProgress?.(m), errorHandler: e => fail(new Error(String(e?.message || e))) });
    try {
      const w = await Promise.race([made, failed]);
      if (gen !== this.gen) { w.terminate(); throw new Error('Stopped'); } // stopped while loading
      this.worker = w; this.langs = langs; return w;
    } finally { URL.revokeObjectURL(url); }
  },
  stop() { this.gen++; this.worker?.terminate(); this.worker = null; this.langs = ''; },
};
/** Tesseract puts spaces between Chinese and Japanese characters; these languages use none. */
const tidyCjk = s => s.replace(/([\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef]) +(?=[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef])/g, '$1');
/** Joins lines of a paragraph; repairs words cut by a hyphen at a line end. */
const joinLines = s => s.split(/\n\s*\n/).map(p => p.replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2').replace(/([\u3040-\u30ff\u4e00-\u9fff])\n(?=[\u3040-\u30ff\u4e00-\u9fff])/g, '$1').replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).join('\n\n');

Kit.add({
  id: 'image-to-text', cat: 'images', icon: '🔎', name: 'Image to Text (OCR)',
  desc: 'Read the text in photos, screenshots and scanned PDFs, without uploading them',
  render(root) {
    let files = [], parts = [], run = 0, busy = false;
    const lang = select(OCR_LANGS, OCR_OF[Lang.code] || 'eng'), lang2 = select([['', '—'], ...OCR_LANGS], ''), join = check('Join lines into paragraphs'), force = check('Read PDF pages as images even if they contain text');
    lang.classList.add('no-tr');
    const step = h('span'), pct = h('span', { class: 'mono' }), bar = h('progress', { max: 1, value: 0, class: 'ocr-bar' }), err = h('div', { class: 'err' }), sure = h('div', { class: 'muted' }), pv = h('div'), out = textarea({ class: 'prose', dir: 'auto', style: { minHeight: '320px' }, 'aria-label': 'Text' });
    const stopBtn = h('button', { class: 'btn sm', onclick: () => { run++; busy = false; OCR.stop(); prog.hidden = true; } }, 'Stop'), prog = h('div', { class: 'stack', hidden: true }, h('div', { class: 'row' }, step, pct, stopBtn), bar);
    const show = () => {
      const f = s => join.checked ? joinLines(s) : s.trim();
      out.value = parts.length === 1 ? f(parts[0].text) : parts.map(p => `— ${p.name} —\n${f(p.text)}`).join('\n\n');
    };
    join.input.onchange = show;
    /* Small text is read far better when enlarged; very large photos only slow things down. */
    const fit = (src, w, hh) => { const big = Math.max(w, hh), k = big < 1000 ? 3 : big < 2000 ? 2 : Math.min(1, 4000 / big), c = canvasOf(Math.round(w * k), Math.round(hh * k)), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c; };
    async function go() {
      if (!files.length) return; const me = ++run, mine = () => me === run && out.isConnected; if (busy) OCR.stop(); busy = true; parts = []; const conf = [];
      err.textContent = sure.textContent = pct.textContent = out.value = ''; pv.replaceChildren(); prog.hidden = false; bar.value = 0; step.textContent = 'Preparing…';
      const read = async (canvas, name) => {
        OCR.onProgress = m => { if (!mine()) return; if (m.status === 'recognizing text') { step.textContent = 'Reading the text…'; bar.value = m.progress; pct.textContent = `${name} · ${Math.round(m.progress * 100)} %`; } else step.textContent = 'Loading the reader (first use only)…'; };
        const w = await OCR.start([...new Set([lang.value, lang2.value].filter(Boolean))].join('+')); if (!mine()) return;
        const { data } = await w.recognize(canvas, { rotateAuto: true }); if (!mine()) return;
        if (data.text.trim()) conf.push(data.confidence); parts.push({ name, text: tidyCjk(data.text) }); show();
      };
      try {
        for (const f of files) {
          if (isPdf(f)) {
            const pdf = await openPdf(new Uint8Array(await readBuf(f)));
            for (let p = 1; p <= pdf.numPages && mine(); p++) {
              const page = await pdf.getPage(p), name = `${f.name} · ${p}/${pdf.numPages}`;
              const own = force.checked ? '' : (await page.getTextContent()).items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('');
              if (own.trim().length > 20) { parts.push({ name, text: own }); show(); continue; }
              const v = page.getViewport({ scale: 1 }); await read(await pdfPageCanvas(page, Math.min(4, 2400 / Math.max(v.width, v.height))), name);
            }
            pdf.destroy();
          } else {
            const im = await loadImage(f).catch(() => { throw new Error('Could not read that image'); }); if (!mine()) return;
            if (files.length === 1) pv.replaceChildren(h('img', { src: im.src, class: 'preview-img', alt: '' }));
            await read(fit(im, im.naturalWidth, im.naturalHeight), f.name);
          }
          if (!mine()) return;
        }
        if (!out.value.replace(/— .* —/g, '').trim()) err.textContent = 'No text found. Check the language, or try a sharper picture.';
        else if (conf.length) { const c = Math.min(...conf); sure.textContent = c < 75 ? '⚠ The picture was hard to read: check the text carefully.' : 'Check names, numbers and amounts: the reader can make mistakes.'; }
      } catch (e) { if (mine()) { err.textContent = e.message || String(e); OCR.stop(); } }
      finally { if (me === run) { busy = false; prog.hidden = true; } if (!out.isConnected) OCR.stop(); }
    }
    lang.onchange = lang2.onchange = force.input.onchange = go;
    addEventListener('hashchange', function off() { if (out.isConnected) return; removeEventListener('hashchange', off); if (busy || OCR.worker) { run++; OCR.stop(); } });
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Language of the text', lang), field('Second language', lang2), force),
      dropZone(f => { files = f; go(); }, { accept: 'image/*,application/pdf,.pdf', multiple: true, label: 'Drop images or PDFs here or click to choose' }), prog, err),
      h('div', { class: 'panel stack' }, h('div', { class: 'cols' }, h('div', { class: 'stack' }, h('div', { class: 'row' }, copyBtn(() => out.value), h('button', { class: 'btn sm dl', onclick: () => out.value ? download(out.value, `${files.length === 1 ? baseName(files[0].name) : 'text'}.txt`, 'text/plain') : toast('Nothing to save yet') }, '⬇ TXT'), join), out, sure), pv),
        h('div', { class: 'muted' }, 'Runs on your device with Tesseract. The first use loads the reader and the language, a few MB. Printed text works best; handwriting is rarely readable.')));
  }
});

/* ---------- Batch photo metadata remover ---------- */
/*
 * Rewrites the file container only, so the picture data is copied byte for byte (no quality loss).
 * Kept: color profile, and the orientation when the photo is stored rotated.
 */
const PhotoClean = (() => {
  const ascii = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));
  const join = parts => { const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
  /** Smallest TIFF block: orientation and nothing else. */
  const tiff = n => new Uint8Array([0x4D, 0x4D, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, n, 0, 0, 0, 0, 0, 0]);
  const parse = (b, o) => { try { return parseTiff(new DataView(b.buffer, b.byteOffset, b.byteLength), o); } catch { return {}; } };
  const note = (f, ex) => {
    if (ex['GPS latitude'] != null) { f.gps = true; f.where ||= [ex['GPS latitude'], ex['GPS longitude']]; }
    if (ex.Make || ex.Model || ex.Lens || ex['Camera serial']) { f.camera = true; f.model ||= [ex.Make, ex.Model].filter(Boolean).join(' '); }
    if (ex['Date taken'] || ex['Date modified']) f.date = true;
    if (ex.Artist || ex.Copyright) f.author = true;
    if (Object.keys(ex).some(k => k !== 'Orientation')) f.other = true;
    if (ex.Orientation >= 2 && ex.Orientation <= 8) f.orient = ex.Orientation;
  };
  const xmp = (f, s) => { f.other = true; if (/GPSL(at|ong)itude/.test(s)) f.gps = true; if (/<tiff:Model|tiff:Model=/.test(s)) f.camera = true; if (/CreateDate|DateCreated/.test(s)) f.date = true; if (/dc:creator|photoshop:Credit/.test(s)) f.author = true; };

  function jpeg(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), keep = [], f = {}; let o = 2;
    while (o < b.length) {
      if (b[o] !== 0xFF) throw new Error('This file is damaged');
      while (b[o + 1] === 0xFF) o++;
      const m = b[o + 1];
      if (m === 0xD9) { keep.push(b.subarray(o, o + 2)); o += 2; break; }
      const len = v.getUint16(o + 2), end = o + 2 + len, seg = b.subarray(o, end); if (len < 2 || end > b.length) throw new Error('This file is damaged');
      const id = ascii(seg, 4, Math.min(32, seg.length - 4));
      if (m === 0xDA) { // picture data: runs up to the next real marker
        let e = end; while (e < b.length - 1 && !(b[e] === 0xFF && b[e + 1] !== 0 && b[e + 1] !== 0xFF && !(b[e + 1] >= 0xD0 && b[e + 1] <= 0xD7))) e++;
        if (e >= b.length - 1) { keep.push(b.subarray(o), ...(b[b.length - 2] === 0xFF && b[b.length - 1] === 0xD9 ? [] : [new Uint8Array([0xFF, 0xD9])])); o = b.length; break; }
        keep.push(b.subarray(o, e)); o = e; continue;
      }
      if (m === 0xE1 && id.startsWith('Exif')) { if (seg.length > 40) f.other = true; note(f, parse(b, o + 10)); }
      else if (m === 0xE1) xmp(f, new TextDecoder('latin1').decode(seg));
      else if ((m >= 0xE0 && m <= 0xEF) || m === 0xFE) {
        if ((m === 0xE0 && id.startsWith('JFIF')) || (m === 0xE2 && id.startsWith('ICC_PROFILE')) || (m === 0xEE && id.startsWith('Adobe'))) keep.push(seg); else f.other = true;
      } else keep.push(seg);
      o = end;
    }
    if (o < b.length) f.extra = b.length - o; // second image, motion photo, gain map…
    if (f.orient) { const t = tiff(f.orient), n = t.length + 8; keep.splice(keep[0]?.[1] === 0xE0 ? 1 : 0, 0, new Uint8Array([0xFF, 0xE1, n >> 8, n & 255, 0x45, 0x78, 0x69, 0x66, 0, 0, ...t])); }
    return { data: join([b.subarray(0, 2), ...keep]), found: f };
  }
  function pngChunk(type, body) { const c = new Uint8Array(12 + body.length), v = new DataView(c.buffer); v.setUint32(0, body.length); c.set(enc.encode(type), 4); c.set(body, 8); v.setUint32(8 + body.length, crc32(c.subarray(4, 8 + body.length))); return c; }
  function png(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), keep = [b.subarray(0, 8)], f = {}, OK = /^(IHDR|PLTE|IDAT|IEND|tRNS|gAMA|cHRM|sRGB|iCCP|cICP|sBIT|bKGD|pHYs|acTL|fcTL|fdAT|mDCV|cLLI)$/; let o = 8;
    while (o + 12 <= b.length) {
      const len = v.getUint32(o), type = ascii(b, o + 4, 4), end = o + 12 + len; if (end > b.length) throw new Error('This file is damaged');
      if (OK.test(type)) keep.push(b.subarray(o, end));
      else { if (type !== 'eXIf' || len > 30) f.other = true; if (type === 'eXIf') note(f, parse(b, o + 8)); else if (type === 'tIME') f.date = true; else if (type === 'iTXt') xmp(f, new TextDecoder().decode(b.subarray(o + 8, end - 4))); }
      o = end; if (type === 'IEND') break;
    }
    if (o < b.length) f.extra = b.length - o;
    if (f.orient) keep.splice(2, 0, pngChunk('eXIf', tiff(f.orient)));
    return { data: join(keep), found: f };
  }
  function webp(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), keep = [], f = {}, stop = Math.min(b.length, 8 + v.getUint32(4, true)); let o = 12, head = null;
    while (o + 8 <= stop) {
      const id = ascii(b, o, 4), len = v.getUint32(o + 4, true), end = o + 8 + len + (len & 1); if (o + 8 + len > b.length) throw new Error('This file is damaged');
      if (id === 'EXIF') { if (len > 36) f.other = true; note(f, parse(b, o + 8 + (ascii(b, o + 8, 4) === 'Exif' ? 6 : 0))); }
      else if (id === 'XMP ') xmp(f, new TextDecoder().decode(b.subarray(o + 8, o + 8 + len)));
      else if (/^(VP8 |VP8L|VP8X|ALPH|ANIM|ANMF|ICCP)$/.test(id)) { const c = b.slice(o, end); if (id === 'VP8X') { head = c; c[8] &= ~0x0C; } keep.push(c); }
      else f.other = true;
      o = end;
    }
    if (stop < b.length) f.extra = b.length - stop;
    if (f.orient && head) { const t = tiff(f.orient), c = new Uint8Array(8 + t.length); c.set(enc.encode('EXIF')); c[4] = t.length; c.set(t, 8); head[8] |= 8; keep.push(c); }
    const body = join(keep), out = new Uint8Array(12 + body.length); out.set(b.subarray(0, 12)); new DataView(out.buffer).setUint32(4, 4 + body.length, true); out.set(body, 12);
    return { data: out, found: f };
  }
  /** Returns { data, type, ext, found }. Looks at the content, not at the name. */
  function clean(b) {
    if (b[0] === 0xFF && b[1] === 0xD8) return { ...jpeg(b), type: 'image/jpeg' };
    if (ascii(b, 0, 8) === '\x89PNG\r\n\x1a\n') return { ...png(b), type: 'image/png' };
    if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return { ...webp(b), type: 'image/webp' };
    throw new Error(/^ftyp(hei|hev|mif|msf)/.test(ascii(b, 4, 8)) ? 'Could not read that HEIC photo' : 'Only JPEG, PNG and WebP are supported');
  }
  return { clean };
})();

Kit.add({
  id: 'photo-cleaner', cat: 'security', icon: '🧼', name: 'Photo Cleaner (GPS & Metadata)',
  desc: 'Remove location, camera, dates and hidden data from many photos at once, with no quality loss',
  render(root) {
    let rows = [], batch = 0;
    const list = h('div', { class: 'list-items' }), sum = h('div', { style: { fontWeight: 650 } }), rename = check('Rename the photos (photo-1, photo-2…)'), actions = h('div', { class: 'row', hidden: true });
    const tags = f => [f.gps && ['📍 ', 'location', 1], f.camera && ['', 'camera'], f.date && ['', 'dates'], f.author && ['', 'author'], f.other && !f.camera && !f.date && !f.gps && !f.author && ['', 'other data'], f.extra && ['', 'hidden extra image or video']].filter(Boolean);
    const draw = () => {
      const ok = rows.filter(r => r.data), gps = ok.filter(r => r.found.gps).length;
      list.replaceChildren(...rows.map(r => {
        const g = r.data ? tags(r.found) : [];
        return h('div', {}, h('span', { class: 'no-tr' }, r.file.name), r.error ? h('span', { class: 'err' }, r.error) : h('span', { class: 'row clean-tags' }, g.length ? g.map(([ic, x, red]) => h('span', { class: red ? 'err' : 'muted', title: red && r.found.where ? r.found.where.join(', ') : x === 'camera' ? r.found.model : null }, ic, h('span', {}, x))) : h('span', { class: 'ok' }, 'nothing to remove')));
      }));
      sum.replaceChildren(h('span', {}, String(ok.length)), ' ', h('span', {}, 'photos ready'), ' · ', h('span', {}, String(gps)), ' ', h('span', {}, 'contained a location'));
      sum.hidden = !rows.length; actions.hidden = !ok.length;
    };
    const names = () => {
      const used = new Set();
      return rows.filter(r => r.data).map((r, i) => {
        const base = rename.checked ? `photo-${i + 1}` : baseName(r.file.name), ext = rename.checked ? extFor(r.type) : r.file.name.match(/\.([^.]+)$/)?.[1] || extFor(r.type);
        let n = `${base}.${ext}`, k = 2; while (used.has(n.toLowerCase())) n = `${base}-${k++}.${ext}`; used.add(n.toLowerCase()); return { name: n, data: r.data, type: r.type };
      });
    };
    const save = async () => { const f = names(); if (f.length === 1) return download(new Blob([f[0].data], { type: f[0].type }), rename.checked ? f[0].name : f[0].name.replace(/(\.[^.]+)$/, '-clean$1')); return download(await makeZip(f), 'photos-clean.zip'); };
    actions.append(h('button', { class: 'btn primary dl', onclick: save }, '⬇ Download clean photos'), rename);
    root.append(h('div', { class: 'panel stack' }, dropZone(async fs => {
      const me = ++batch; rows = []; draw();
      for (const file of fs) { let r; try { r = { file, ...PhotoClean.clean(new Uint8Array(await readBuf(file))) }; } catch (e) { r = { file, error: e.message }; } if (me !== batch) return; rows.push(r); if (rows.length % 10 === 0) draw(); }
      draw();
    }, { accept: 'image/*', multiple: true }), sum, list, actions,
      h('div', { class: 'muted' }, 'JPEG, PNG, WebP and HEIC. HEIC photos are converted to JPEG. For the others, the picture itself is copied unchanged; only its orientation and color profile are kept. Extra data such as motion photos and HDR layers is removed. Anything visible in the photo stays visible.')));
  }
});
