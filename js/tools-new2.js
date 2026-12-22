/* Images, design, developer, data, security and files tools (batch 3, part 2). */

/* ---------- Images ---------- */
Kit.add({
  id: 'drawing-pad', cat: 'images', icon: '✏️', name: 'Drawing Pad & Signature',
  desc: 'Sketch or sign with pen, highlighter and eraser; export a transparent PNG',
  render(root) {
    const cv = h('canvas', { width: 1200, height: 600, style: { width: '100%', touchAction: 'none', cursor: 'crosshair', borderRadius: '12px', border: '1px solid var(--line)' } });
    const col = input({ type: 'color', value: '#1b1f3b' }), size = input({ type: 'range', min: 1, max: 60, value: 4 }), tool = h('div', { class: 'seg' }), bg = select([['transparent', 'Transparent'], ['#ffffff', 'White'], ['#fffbea', 'Paper']], 'transparent'), trim = check('Trim to drawing (signatures)', true);
    const x = cv.getContext('2d'); let mode = 'pen', drawing = false, last = null; const undo = [];
    const paintBg = () => { cv.style.background = bg.value === 'transparent' ? 'repeating-conic-gradient(#eee 0 25%, #fff 0 50%) 0 0/20px 20px' : bg.value; };
    const drawTool = () => tool.replaceChildren(...[['pen', '✒️ Pen'], ['marker', '🖍 Highlighter'], ['eraser', '🧽 Eraser']].map(([k, l]) => h('button', { class: mode === k ? 'on' : '', onclick: () => { mode = k; drawTool(); } }, l)));
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height, e.pressure || .5]; };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); drawing = true; undo.push(x.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 40) undo.shift(); last = pos(e); stroke(last, last); });
    cv.addEventListener('pointermove', e => { if (!drawing) return; const p = pos(e); stroke(last, p); last = p; });
    ['pointerup', 'pointercancel'].forEach(ev => cv.addEventListener(ev, () => drawing = false));
    function stroke(a, b) {
      x.save(); x.lineCap = x.lineJoin = 'round'; const s = +size.value;
      if (mode === 'eraser') { x.globalCompositeOperation = 'destination-out'; x.lineWidth = s * 3; x.strokeStyle = '#000'; }
      else if (mode === 'marker') { x.globalAlpha = .3; x.lineWidth = s * 3; x.strokeStyle = col.value; x.lineCap = 'square'; }
      else { x.lineWidth = s * (0.5 + b[2]); x.strokeStyle = col.value; }
      x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); x.restore();
    }
    const exportPng = async () => {
      let out = canvasOf(cv.width, cv.height), o = out.getContext('2d'); if (bg.value !== 'transparent') { o.fillStyle = bg.value; o.fillRect(0, 0, out.width, out.height); } o.drawImage(cv, 0, 0);
      if (trim.checked) { const d = x.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1; for (let y = 0; y < cv.height; y++) for (let xx = 0; xx < cv.width; xx++) if (d[(y * cv.width + xx) * 4 + 3] > 8) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return toast('Nothing drawn yet'); const p = 12, w = x1 - x0 + 1 + 2 * p, hh = y1 - y0 + 1 + 2 * p, t2 = canvasOf(w, hh); t2.getContext('2d').drawImage(out, x0 - p, y0 - p, w, hh, 0, 0, w, hh); out = t2; }
      download(await canvasBlob(out), 'drawing.png');
    };
    bg.onchange = paintBg;
    document.addEventListener('keydown', function k(e) { if (!alive(cv)) return document.removeEventListener('keydown', k); if ((e.metaKey || e.ctrlKey) && e.key === 'z' && undo.length) { e.preventDefault(); x.putImageData(undo.pop(), 0, 0); } });
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, tool, field('Color', col), field('Size', size), field('Background', bg), h('button', { class: 'btn', onclick: () => undo.length && x.putImageData(undo.pop(), 0, 0) }, '↶ Undo'), h('button', { class: 'btn', onclick: () => { undo.push(x.getImageData(0, 0, cv.width, cv.height)); x.clearRect(0, 0, cv.width, cv.height); } }, 'Clear')),
      h('div', { class: 'row' }, ['#1b1f3b', '#0b57d0', '#d93025', '#188038', '#f9ab00', '#9334e6', '#ffffff'].map(c => h('button', { class: 'accent-dot', style: { background: c }, onclick: () => { col.value = c; } })), trim, h('button', { class: 'btn primary', onclick: exportPng }, '⬇ PNG')), cv, h('div', { class: 'muted' }, 'Pen pressure is used on tablets and styluses. ⌘/Ctrl+Z undoes.')));
    drawTool(); paintBg();
  }
});

Kit.add({
  id: 'image-base64', cat: 'images', icon: '🧬', name: 'Image ⇄ Base64 Data URI',
  desc: 'Turn an image into a data URI (with HTML/CSS snippets) or a data URI back into a file',
  render(root) {
    const out = h('div', { class: 'stack' }), back = textarea({ placeholder: 'Paste a data:image/…;base64,… string here', style: { minHeight: '100px' } }), backOut = h('div', { class: 'stack' });
    const snip = (label, text) => h('div', {}, h('div', { class: 'out-head' }, h('span', {}, label), copyBtn(text)), h('pre', { class: 'matchbox', style: { maxHeight: '110px' } }, text.length > 1200 ? text.slice(0, 1200) + `… (${text.length.toLocaleString()} chars)` : text));
    root.append(h('div', { class: 'cols' },
      h('div', { class: 'panel stack' }, h('b', {}, 'Image → Base64'), dropZone(async ([f]) => { const b64 = bytesToB64(await readBuf(f)), uri = `data:${f.type || 'application/octet-stream'};base64,${b64}`; const img = await loadImage(f).catch(() => null);
        out.replaceChildren(h('div', { class: 'muted' }, `${f.name} · ${fmtBytes(f.size)} → ${fmtBytes(uri.length)} as text (+${Math.round((uri.length / f.size - 1) * 100)}%)${img ? ` · ${img.naturalWidth}×${img.naturalHeight}` : ''}`), img ? h('img', { src: uri, class: 'preview-img', style: { maxHeight: '160px' } }) : null,
          snip('Data URI', uri), snip('HTML', `<img src="${uri}" alt="">`), snip('CSS', `background-image: url("${uri}");`), snip('Base64 only', b64)); }, { accept: 'image/*' }), out),
      h('div', { class: 'panel stack' }, h('b', {}, 'Base64 → Image'), back, backOut)));
    back.addEventListener('input', debounce(async () => {
      const s = back.value.trim(); if (!s) return backOut.replaceChildren();
      const m = s.match(/^data:([\w/+.-]+);base64,(.*)$/s), type = m ? m[1] : 'image/png', b = m ? m[2] : s;
      try { const bytes = b64ToBytes(b), blob = new Blob([bytes], { type }), url = URL.createObjectURL(blob); await loadImage(url);
        backOut.replaceChildren(h('img', { src: url, class: 'preview-img' }), h('div', { class: 'muted' }, `${type} · ${fmtBytes(bytes.length)}`), h('button', { class: 'btn primary', style: { alignSelf: 'flex-start' }, onclick: () => download(blob, 'image.' + (type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg')) }, '⬇ Download'));
      } catch { backOut.replaceChildren(h('div', { class: 'err' }, 'That is not valid Base64 image data.')); }
    }, 200));
  }
});

Kit.add({
  id: 'qr-scanner', cat: 'images', icon: '🔍', name: 'QR Code Scanner',
  desc: 'Read QR codes (and barcodes where supported) from an image or a pasted screenshot',
  render(root) {
    const out = h('div', { class: 'stack' }), cv = h('canvas', { class: 'preview-img', style: { maxHeight: '320px' } });
    const scan = async file => {
      out.replaceChildren(h('div', { class: 'muted' }, 'Scanning…'));
      try {
        const img = await loadImage(file), w = img.naturalWidth, hh = img.naturalHeight; cv.width = w; cv.height = hh; const x = cv.getContext('2d'); x.drawImage(img, 0, 0, w, hh);
        const found = [];
        if ('BarcodeDetector' in window) { try { for (const r of await new BarcodeDetector().detect(cv)) found.push({ text: r.rawValue, format: r.format, pts: r.cornerPoints }); } catch { } }
        if (!found.length) { const jsQR = await loadScript(LIB + 'jsqr.js', 'jsQR'); const r = jsQR(x.getImageData(0, 0, w, hh).data, w, hh, { inversionAttempts: 'attemptBoth' }); if (r) { const L = r.location; found.push({ text: r.data, format: 'qr_code', pts: [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner] }); } }
        x.lineWidth = Math.max(3, w / 200); x.strokeStyle = '#22c55e'; for (const f of found) if (f.pts?.length) { x.beginPath(); f.pts.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.closePath(); x.stroke(); }
        out.replaceChildren(...(found.length ? found.map(f => { const url = /^https?:\/\//i.test(f.text); return h('div', { class: 'panel stack', style: { padding: '12px' } }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', { class: 'pill', style: { background: 'var(--accent-soft)', color: 'var(--accent)' } }, f.format.replace(/_/g, ' ').toUpperCase()), copyBtn(f.text)), h('div', { class: 'matchbox' }, f.text),
          url ? h('div', { class: 'muted' }, 'Link: ', h('a', { href: f.text, target: '_blank', rel: 'noopener noreferrer' }, new URL(f.text).hostname), ' — check the address before opening it.') : null,
          /^WIFI:/i.test(f.text) ? h('div', { class: 'muted' }, 'Wi-Fi network: ' + ((f.text.match(/S:([^;]*)/) || [])[1] || '?')) : null); }) : [h('div', { class: 'err' }, 'No code found. Try a sharper, larger or better-cropped image.')]));
      } catch (e) { out.replaceChildren(h('div', { class: 'err' }, e.message)); }
    };
    const onPaste = e => { if (!alive(cv)) return document.removeEventListener('paste', onPaste); const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (f) scan(f); };
    document.addEventListener('paste', onPaste);
    root.append(h('div', { class: 'cols' }, h('div', { class: 'panel stack' }, dropZone(([f]) => scan(f), { accept: 'image/*', label: 'Drop an image with a QR code, click to choose, or paste a screenshot (⌘/Ctrl+V)' }), cv), h('div', { class: 'stack' }, out)));
  }
});

/* GIF encoder: fixed 6×7×6 palette with optional ordered dithering + LZW. */
function gifEncode(frames, w, hh, { loop = 0, dither = true } = {}) {
  const out = [], b = (...a) => out.push(...a), w16 = v => b(v & 255, (v >> 8) & 255), str = s => [...s].forEach(c => b(c.charCodeAt(0)));
  str('GIF89a'); w16(w); w16(hh); b(0xF7, 0, 0);
  for (let i = 0; i < 256; i++) { if (i < 252) b(Math.round(Math.floor(i / 42) * 51), Math.round(Math.floor(i / 6) % 7 * 42.5), (i % 6) * 51); else b(0, 0, 0); }
  b(0x21, 0xFF, 0x0B); str('NETSCAPE2.0'); b(3, 1); w16(loop); b(0);
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (const { data, delay } of frames) {
    b(0x21, 0xF9, 4, 0x04); w16(Math.round(delay / 10)); b(0, 0);
    b(0x2C); w16(0); w16(0); w16(w); w16(hh); b(0);
    const idx = new Uint8Array(w * hh), d = data.data;
    for (let y = 0, p = 0; y < hh; y++) for (let x = 0; x < w; x++, p++) {
      const t = dither ? (B4[(y & 3) * 4 + (x & 3)] / 16 - .5) : 0, q = (v, n) => Math.min(n, Math.max(0, Math.round(v / 255 * n + t)));
      idx[p] = q(d[p * 4], 5) * 42 + q(d[p * 4 + 1], 6) * 6 + q(d[p * 4 + 2], 5);
    }
    b(8); const lz = gifLzw(idx, 8); for (let i = 0; i < lz.length; i += 255) { const c = lz.subarray(i, i + 255); b(c.length); for (const v of c) out.push(v); } b(0);
  }
  b(0x3B); return new Uint8Array(out);
}
function gifLzw(ind, min) {
  const clear = 1 << min, eoi = clear + 1, out = []; let size = min + 1, next = eoi + 1, dict = new Map(), cur = 0, bits = 0;
  const emit = c => { cur |= c << bits; bits += size; while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8; } };
  emit(clear); let pre = ind[0];
  for (let i = 1; i < ind.length; i++) {
    const k = ind[i], key = (pre << 8) | k, v = dict.get(key);
    if (v !== undefined) { pre = v; continue; }
    emit(pre);
    if (next === 4096) { emit(clear); dict = new Map(); next = eoi + 1; size = min + 1; }
    else { if (next >= (1 << size)) size++; dict.set(key, next++); }
    pre = k;
  }
  emit(pre); emit(eoi); if (bits > 0) out.push(cur & 255);
  return new Uint8Array(out);
}
Kit.add({
  id: 'gif-maker', cat: 'images', icon: '🎞️', name: 'GIF Maker',
  desc: 'Turn a set of images into an animated GIF with timing, size and looping',
  render(root) {
    let items = []; const list = h('div', { class: 'thumbs' }), W = num(480, { width: '90px' }), delay = num(500, { width: '90px' }), fit = select([['contain', 'Fit (letterbox)'], ['cover', 'Fill (crop)']], 'contain'), bg = input({ type: 'color', value: '#ffffff' }), loop = select([['0', 'Forever'], ['1', 'Once more'], ['3', '3 times']], '0'), dith = check('Dithering (smoother gradients)', true), boom = check('Boomerang (play back and forth)');
    const res = h('div', { class: 'stack' });
    const draw = () => list.replaceChildren(...items.map((it, i) => h('div', { class: 'thumb' }, h('img', { src: it.url }), h('div', { class: 'row', style: { gap: '2px', justifyContent: 'center' } }, h('button', { class: 'btn sm', onclick: () => { if (i) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; draw(); } } }, '◀'), h('button', { class: 'btn sm', onclick: () => { items.splice(i, 1); draw(); } }, '✕'), h('button', { class: 'btn sm', onclick: () => { if (i < items.length - 1) { [items[i + 1], items[i]] = [items[i], items[i + 1]]; draw(); } } }, '▶')))));
    const make = async () => {
      if (items.length < 1) return toast('Add images first');
      res.replaceChildren(h('div', { class: 'muted' }, 'Encoding…')); await new Promise(r => setTimeout(r, 30));
      const first = items[0].img, w = Math.max(16, Math.min(1200, +W.value || 480)), hh = Math.round(w * first.naturalHeight / first.naturalWidth), c = canvasOf(w, hh), x = c.getContext('2d', { willReadFrequently: true });
      let seq = items.map(i => i.img); if (boom.checked && seq.length > 2) seq = [...seq, ...seq.slice(1, -1).reverse()];
      const frames = seq.map(img => { x.fillStyle = bg.value; x.fillRect(0, 0, w, hh); const s = (fit.value === 'cover' ? Math.max : Math.min)(w / img.naturalWidth, hh / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s; x.drawImage(img, (w - dw) / 2, (hh - dh) / 2, dw, dh); return { data: x.getImageData(0, 0, w, hh), delay: +delay.value || 100 }; });
      const blob = new Blob([gifEncode(frames, w, hh, { loop: +loop.value, dither: dith.checked })], { type: 'image/gif' });
      res.replaceChildren(h('img', { src: URL.createObjectURL(blob), class: 'preview-img' }), h('div', { class: 'row', style: { alignItems: 'center' } }, h('button', { class: 'btn primary', onclick: () => download(blob, 'animation.gif') }, '⬇ Download GIF'), h('span', { class: 'muted' }, `${w}×${hh} · ${frames.length} frames · ${fmtBytes(blob.size)}`)));
    };
    root.append(h('div', { class: 'panel stack' }, dropZone(async fs => { for (const f of fs) { try { const img = await loadImage(f); items.push({ img, url: img.src }); } catch { } } draw(); }, { accept: 'image/*', multiple: true, label: 'Drop images (frames, in order) or click to choose' }), list,
      h('div', { class: 'row' }, field('Width (px)', W), field('Frame delay (ms)', delay), field('Fit', fit), field('Background', bg), field('Loop', loop), dith, boom, h('button', { class: 'btn primary', onclick: make }, '🎞 Make GIF')), res,
      h('div', { class: 'muted' }, 'Uses a fixed 252-color palette, which suits graphics, screenshots and photos alike. Frame size follows the first image.')));
  }
});

/* ---------- Design ---------- */
const CLIP = { Triangle: [[50, 0], [100, 100], [0, 100]], Trapezoid: [[20, 0], [80, 0], [100, 100], [0, 100]], Parallelogram: [[25, 0], [100, 0], [75, 100], [0, 100]], Rhombus: [[50, 0], [100, 50], [50, 100], [0, 50]], Pentagon: [[50, 0], [100, 38], [82, 100], [18, 100], [0, 38]], Hexagon: [[25, 0], [75, 0], [100, 50], [75, 100], [25, 100], [0, 50]], Octagon: [[30, 0], [70, 0], [100, 30], [100, 70], [70, 100], [30, 100], [0, 70], [0, 30]], Star: [[50, 0], [61, 35], [98, 35], [68, 57], [79, 91], [50, 70], [21, 91], [32, 57], [2, 35], [39, 35]], 'Arrow right': [[0, 20], [60, 20], [60, 0], [100, 50], [60, 100], [60, 80], [0, 80]], Chevron: [[75, 0], [100, 50], [75, 100], [0, 100], [25, 50], [0, 0]], Message: [[0, 0], [100, 0], [100, 75], [75, 75], [75, 100], [50, 75], [0, 75]], Cross: [[20, 0], [80, 0], [80, 20], [100, 20], [100, 80], [80, 80], [80, 100], [20, 100], [20, 80], [0, 80], [0, 20], [20, 20]], 'Slanted edge': [[0, 0], [100, 0], [100, 85], [0, 100]] };
Kit.add({
  id: 'clip-path', cat: 'design', icon: '✂️', name: 'CSS Clip-Path Generator',
  desc: 'Drag points to shape images and boxes with clip-path polygons',
  render(root) {
    let pts = CLIP.Hexagon.map(p => [...p]); const stage = h('div', { style: { position: 'relative', width: '320px', height: '320px', margin: '20px auto' } }), shape = h('div', { style: { position: 'absolute', inset: 0, background: 'linear-gradient(135deg, var(--accent), #ff7ab6 60%, #ffd166)' } });
    const ghost = h('div', { style: { position: 'absolute', inset: 0, background: 'var(--panel2)', borderRadius: '6px' } }), out = outputBox('CSS', 80), handles = h('div', { style: { position: 'absolute', inset: 0 } });
    const css = () => `clip-path: polygon(${pts.map(([a, b]) => `${Math.round(a)}% ${Math.round(b)}%`).join(', ')});`;
    const draw = () => { shape.style.clipPath = css().slice(11, -1); out.value = css(); handles.replaceChildren(...pts.map((p, i) => { const d = h('div', { title: 'Drag · double-click to remove', style: { position: 'absolute', left: `calc(${p[0]}% - 8px)`, top: `calc(${p[1]}% - 8px)`, width: '16px', height: '16px', borderRadius: '50%', background: '#fff', border: '3px solid var(--accent)', cursor: 'grab', touchAction: 'none', boxShadow: '0 2px 6px rgba(0,0,0,.3)' } });
      d.addEventListener('pointerdown', e => { d.setPointerCapture(e.pointerId); const mv = ev => { const r = stage.getBoundingClientRect(); p[0] = Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100)); p[1] = Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100)); draw(); }; d.addEventListener('pointermove', mv); d.addEventListener('pointerup', () => d.removeEventListener('pointermove', mv), { once: true }); });
      d.addEventListener('dblclick', () => { if (pts.length > 3) { pts.splice(i, 1); draw(); } }); return d; })); };
    stage.append(ghost, shape, handles);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, Object.keys(CLIP).map(k => h('button', { class: 'btn sm', onclick: () => { pts = CLIP[k].map(p => [...p]); draw(); } }, k)), h('button', { class: 'btn sm', onclick: () => { const [a, b] = [pts.at(-1), pts[0]]; pts.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); draw(); } }, '+ Point')), stage, out, h('div', { class: 'muted' }, 'Drag the white handles; double-click a handle to remove it.')));
    draw();
  }
});

Kit.add({
  id: 'cubic-bezier', cat: 'design', icon: '〰️', name: 'Cubic Bézier Easing Editor',
  desc: 'Design CSS timing functions and compare them against linear motion',
  render(root) {
    let P = [.25, .1, .25, 1]; const S = 260, PAD = 60, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${S} ${S + PAD * 2}`); Object.assign(svg.style, { width: '260px', height: '380px', touchAction: 'none', overflow: 'visible' });
    const out = outputBox('CSS', 60), dur = num(1, { width: '70px', step: .1 }), track = (lbl) => { const ball = h('div', { style: { width: '26px', height: '26px', borderRadius: '50%', background: 'var(--accent)', position: 'absolute', left: '0', top: '7px' } }); return [h('div', { style: { position: 'relative', height: '40px', background: 'var(--panel2)', borderRadius: '99px', margin: '6px 0' } }, ball, h('span', { class: 'muted', style: { position: 'absolute', right: '14px', top: '10px' } }, lbl)), ball]; };
    const [t1, b1] = track('Your curve'), [t2, b2] = track('linear');
    const X = v => v * S, Y = v => PAD + (1 - v) * S, ns = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); return e; };
    const draw = () => { const c = getComputedStyle(document.documentElement).getPropertyValue('--accent');
      svg.replaceChildren(ns('rect', { x: 0, y: PAD, width: S, height: S, fill: 'none', stroke: 'rgba(128,128,128,.3)' }), ns('line', { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), stroke: 'rgba(128,128,128,.35)', 'stroke-dasharray': 4 }),
        ns('line', { x1: X(0), y1: Y(0), x2: X(P[0]), y2: Y(P[1]), stroke: '#999', 'stroke-width': 2 }), ns('line', { x1: X(1), y1: Y(1), x2: X(P[2]), y2: Y(P[3]), stroke: '#999', 'stroke-width': 2 }),
        ns('path', { d: `M${X(0)},${Y(0)} C${X(P[0])},${Y(P[1])} ${X(P[2])},${Y(P[3])} ${X(1)},${Y(1)}`, fill: 'none', stroke: c, 'stroke-width': 4, 'stroke-linecap': 'round' }),
        ...[0, 2].map(i => { const k = ns('circle', { cx: X(P[i]), cy: Y(P[i + 1]), r: 10, fill: i ? '#ff5fa2' : c, stroke: '#fff', 'stroke-width': 3, style: 'cursor:grab' });
          k.addEventListener('pointerdown', e => { k.setPointerCapture(e.pointerId); const mv = ev => { const r = svg.getBoundingClientRect(), sx = r.width / S; P[i] = +Math.max(0, Math.min(1, (ev.clientX - r.left) / sx / S)).toFixed(2); P[i + 1] = +Math.max(-.5, Math.min(1.5, 1 - ((ev.clientY - r.top) / sx - PAD) / S)).toFixed(2); draw(); }; k.addEventListener('pointermove', mv); k.addEventListener('pointerup', () => k.removeEventListener('pointermove', mv), { once: true }); }); return k; }));
      out.value = `transition-timing-function: cubic-bezier(${P.join(', ')});\n/* or */ animation-timing-function: cubic-bezier(${P.join(', ')});`; };
    const play = () => { [b1, b2].forEach((b, i) => { b.style.transition = 'none'; b.style.left = '0'; b.offsetWidth; b.style.transition = `left ${dur.value}s ${i ? 'linear' : `cubic-bezier(${P.join(',')})`}`; b.style.left = 'calc(100% - 26px)'; }); };
    const PRE = { ease: [.25, .1, .25, 1], 'ease-in': [.42, 0, 1, 1], 'ease-out': [0, 0, .58, 1], 'ease-in-out': [.42, 0, .58, 1], easeInBack: [.36, 0, .66, -.56], easeOutBack: [.34, 1.56, .64, 1], easeInOutBack: [.68, -.6, .32, 1.6], easeOutExpo: [.16, 1, .3, 1], easeInOutCubic: [.65, 0, .35, 1], snappy: [.2, .9, .3, 1.3] };
    root.append(h('div', { class: 'panel', style: { display: 'flex', gap: '28px', flexWrap: 'wrap' } }, svg, h('div', { class: 'stack', style: { flex: 1, minWidth: '260px' } }, h('div', { class: 'row' }, Object.keys(PRE).map(k => h('button', { class: 'btn sm', onclick: () => { P = [...PRE[k]]; draw(); play(); } }, k))), h('div', { class: 'row' }, field('Duration (s)', dur), h('button', { class: 'btn primary', onclick: play }, '▶ Preview')), t1, t2, out)));
    draw(); setTimeout(play, 300);
  }
});

const ANIMS = { 'fade-in': '0% { opacity: 0; }\n100% { opacity: 1; }', 'slide-up': '0% { transform: translateY(40px); opacity: 0; }\n100% { transform: translateY(0); opacity: 1; }', 'zoom-in': '0% { transform: scale(.6); opacity: 0; }\n100% { transform: scale(1); opacity: 1; }', bounce: '0%, 100% { transform: translateY(0); animation-timing-function: cubic-bezier(.8,0,1,1); }\n50% { transform: translateY(-40px); animation-timing-function: cubic-bezier(0,0,.2,1); }', pulse: '0%, 100% { transform: scale(1); }\n50% { transform: scale(1.12); }', shake: '0%, 100% { transform: translateX(0); }\n20%, 60% { transform: translateX(-10px); }\n40%, 80% { transform: translateX(10px); }', spin: '0% { transform: rotate(0); }\n100% { transform: rotate(360deg); }', wobble: '0%, 100% { transform: rotate(0); }\n25% { transform: rotate(-8deg); }\n75% { transform: rotate(8deg); }', flip: '0% { transform: perspective(400px) rotateY(0); }\n100% { transform: perspective(400px) rotateY(360deg); }', heartbeat: '0%, 100% { transform: scale(1); }\n14%, 42% { transform: scale(1.25); }\n28% { transform: scale(1); }', 'swing-in': '0% { transform: rotateX(-100deg); transform-origin: top; opacity: 0; }\n100% { transform: rotateX(0); transform-origin: top; opacity: 1; }', float: '0%, 100% { transform: translateY(0); }\n50% { transform: translateY(-14px); }' };
Kit.add({
  id: 'css-animation', cat: 'design', icon: '💫', name: 'CSS Animation Generator',
  desc: 'Pick keyframes, timing and repeat options; preview and copy the CSS',
  render(root) {
    const kind = select(Object.keys(ANIMS), 'bounce'), dur = num(1, { width: '70px', step: .1 }), delay = num(0, { width: '70px', step: .1 }), ease = select(['ease', 'linear', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-bezier(.34,1.56,.64,1)'], 'ease'), iter = select(['infinite', '1', '2', '3'], 'infinite'), dir = select(['normal', 'alternate', 'reverse', 'alternate-reverse'], 'normal'), fill = select(['none', 'forwards', 'backwards', 'both'], 'both');
    const kf = textarea({ style: { minHeight: '120px' } }), styleEl = h('style'), box = h('div', { style: { width: '110px', height: '110px', borderRadius: '22px', background: 'linear-gradient(135deg, var(--accent), #ff7ab6)', boxShadow: 'var(--shadow-lg)' } }), out = outputBox('CSS', 150);
    const stage = h('div', { style: { height: '240px', display: 'grid', placeItems: 'center', background: 'var(--panel2)', borderRadius: '14px', perspective: '600px' } }, box);
    const go = () => { const name = kind.value.replace(/[^\w-]/g, ''), css = `@keyframes ${name} {\n${kf.value.split('\n').map(l => '  ' + l).join('\n')}\n}\n\n.animated {\n  animation: ${name} ${dur.value}s ${ease.value} ${delay.value}s ${iter.value} ${dir.value} ${fill.value};\n}`; out.value = css; styleEl.textContent = css.replace('.animated', '.pk-anim-box').replace(`@keyframes ${name}`, '@keyframes pk-' + name).replace(`animation: ${name}`, 'animation: pk-' + name); box.className = ''; box.offsetWidth; box.className = 'pk-anim-box'; };
    kind.addEventListener('change', () => { kf.value = ANIMS[kind.value]; go(); });
    root.append(styleEl, h('div', { class: 'panel stack' }, h('div', { class: 'cols' }, stage, h('div', { class: 'stack' }, h('div', { class: 'row' }, field('Preset', kind), field('Duration (s)', dur), field('Delay (s)', delay)), h('div', { class: 'row' }, field('Easing', ease), field('Repeat', iter), field('Direction', dir), field('Fill', fill)), h('button', { class: 'btn', style: { alignSelf: 'flex-start' }, onclick: go }, '↻ Replay'))), field('Keyframes (editable)', kf), out));
    kf.value = ANIMS[kind.value]; root.addEventListener('input', debounce(go, 200)); root.addEventListener('change', e => { if (e.target !== kind) go(); }); go();
  }
});

Kit.add({
  id: 'flexbox-playground', cat: 'design', icon: '↔️', name: 'Flexbox Playground',
  desc: 'Try every flex container option live and copy the CSS',
  render(root) {
    const o = { 'flex-direction': ['row', 'row-reverse', 'column', 'column-reverse'], 'flex-wrap': ['nowrap', 'wrap', 'wrap-reverse'], 'justify-content': ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'], 'align-items': ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'], 'align-content': ['normal', 'flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'stretch'] };
    const sel = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, select(v, v[0])])); sel['flex-wrap'].value = 'wrap';
    const gap = num(10, { width: '70px' }), n = num(6, { min: 1, max: 30, width: '70px' }), vary = check('Varied item sizes', true), pg = h('div', { class: 'playground' }), out = outputBox('CSS', 140);
    const go = () => { const css = Object.keys(o).map(k => `  ${k}: ${sel[k].value};`).join('\n') + `\n  gap: ${gap.value}px;`; pg.style.cssText = `display:flex;min-height:260px;${css.replace(/\n/g, '')}`;
      pg.replaceChildren(...Array.from({ length: +n.value || 1 }, (_, i) => h('div', { style: vary.checked ? { width: (50 + (i * 37) % 70) + 'px', height: (40 + (i * 53) % 60) + 'px' } : { width: '70px', height: '60px' } }, i + 1)));
      out.value = `.container {\n  display: flex;\n${css}\n}`; };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, Object.entries(sel).map(([k, s]) => field(k, s)), field('gap (px)', gap), field('Items', n), vary), pg, out));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'css-grid', cat: 'design', icon: '▦', name: 'CSS Grid Generator',
  desc: 'Build grid-template columns, rows and gaps visually, with spanning items',
  render(root) {
    const cols = input({ value: 'repeat(3, 1fr)', style: { width: '220px', fontFamily: 'var(--mono)' } }), rows = input({ value: '100px auto', style: { width: '200px', fontFamily: 'var(--mono)' } }), cg = num(12, { width: '70px' }), rg = num(12, { width: '70px' }), n = num(7, { width: '70px' }), ji = select(['stretch', 'start', 'center', 'end'], 'stretch'), ai = select(['stretch', 'start', 'center', 'end'], 'stretch'), span = input({ value: '1:2', placeholder: 'item:colspan', style: { width: '120px', fontFamily: 'var(--mono)' } });
    const pg = h('div', { class: 'playground' }), out = outputBox('CSS', 160);
    const presets = { 'Holy grail': ['200px 1fr 200px', 'auto 1fr auto', 5, '1:3,5:3'], 'Responsive cards': ['repeat(auto-fill, minmax(140px, 1fr))', 'auto', 8, ''], Dashboard: ['repeat(4, 1fr)', '80px 160px 160px', 7, '1:4,2:2'], Gallery: ['repeat(4, 1fr)', 'repeat(3, 110px)', 9, '1:2,4:2'] };
    const go = () => { const spans = Object.fromEntries(span.value.split(',').map(s => s.split(':').map(Number)).filter(a => a.length === 2 && a.every(Boolean)));
      pg.style.cssText = `display:grid;grid-template-columns:${cols.value};grid-template-rows:${rows.value};column-gap:${cg.value}px;row-gap:${rg.value}px;justify-items:${ji.value};align-items:${ai.value};min-height:260px`;
      pg.replaceChildren(...Array.from({ length: Math.min(60, +n.value || 1) }, (_, i) => h('div', { style: spans[i + 1] ? { gridColumn: `span ${spans[i + 1]}` } : {} }, i + 1)));
      out.value = `.grid {\n  display: grid;\n  grid-template-columns: ${cols.value};\n  grid-template-rows: ${rows.value};\n  column-gap: ${cg.value}px;\n  row-gap: ${rg.value}px;\n  justify-items: ${ji.value};\n  align-items: ${ai.value};\n}` + Object.entries(spans).map(([i, s]) => `\n.grid > :nth-child(${i}) { grid-column: span ${s}; }`).join(''); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, Object.entries(presets).map(([k, p]) => h('button', { class: 'btn sm', onclick: () => { [cols.value, rows.value, n.value, span.value] = p; go(); } }, k))),
      h('div', { class: 'row' }, field('Columns', cols), field('Rows', rows), field('Column gap', cg), field('Row gap', rg), field('Items', n), field('Spans (item:cols, …)', span), field('justify-items', ji), field('align-items', ai)), pg, out));
    root.addEventListener('input', debounce(go, 80)); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'font-preview', cat: 'design', icon: '🔤', name: 'Font Preview & Checker',
  desc: 'Compare fonts installed on this device side by side with your own text',
  render(root) {
    const text = input({ value: 'Sphinx of black quartz, judge my vow — 0123456789', style: { width: '100%' } }), size = input({ type: 'range', min: 10, max: 96, value: 32 }), weight = select(['300', '400', '500', '600', '700', '800', '900'], '400'), italic = check('Italic'), only = check('Hide fonts not installed', true);
    const fonts = textarea({ value: 'system-ui\nGeorgia\nTimes New Roman\nHelvetica Neue\nArial\nVerdana\nTrebuchet MS\nGill Sans\nAvenir Next\nFutura\nOptima\nPalatino\nBaskerville\nDidot\nRockwell\nCourier New\nMenlo\nConsolas\nSegoe UI\nRoboto\nInter\nOpen Sans\nLato\nComic Sans MS\nImpact\nBrush Script MT\nSF Pro Display\nNoto Sans\nUbuntu\nCalibri\nCambria', style: { minHeight: '260px' } }), list = h('div', { class: 'stack' }), info = h('div', { class: 'muted' });
    const cx = canvasOf(10, 10).getContext('2d'), probe = 'mmmmmmmmmmlli1WWW@#ÅÉ', base = ['monospace', 'serif', 'sans-serif'].map(b => { cx.font = `72px ${b}`; return cx.measureText(probe).width; });
    const has = f => ['system-ui', 'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy'].includes(f) || ['monospace', 'serif', 'sans-serif'].some((b, i) => { cx.font = `72px "${f}", ${b}`; return cx.measureText(probe).width !== base[i]; });
    const go = () => { let shown = 0, total = 0; list.replaceChildren(...fonts.value.split('\n').map(s => s.trim()).filter(Boolean).map(f => { total++; const ok = has(f); if (!ok && only.checked) return null; shown++;
      return h('div', { style: { borderBottom: '1px solid var(--line)', paddingBottom: '10px' } }, h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } }, h('span', { class: 'muted' }, f, ok ? '' : ' · not installed'), copyBtn(`font-family: ${/\s/.test(f) ? `"${f}"` : f}, sans-serif;`, 'Copy CSS')), h('div', { style: { fontFamily: `"${f}", ${/mono|courier|menlo|consolas/i.test(f) ? 'monospace' : 'sans-serif'}`, fontSize: size.value + 'px', fontWeight: weight.value, fontStyle: italic.checked ? 'italic' : 'normal', lineHeight: 1.25, overflowWrap: 'anywhere', opacity: ok ? 1 : .5 } }, text.value)); }));
      info.textContent = `${shown} of ${total} fonts shown`; };
    root.append(h('div', { class: 'cols', style: { gridTemplateColumns: 'minmax(180px, 240px) 1fr' } }, h('div', { class: 'panel stack' }, field('Fonts to try (one per line)', fonts)), h('div', { class: 'panel stack' }, text, h('div', { class: 'row' }, field('Size', size), field('Weight', weight), italic, only), info, list)));
    root.addEventListener('input', debounce(go, 120)); root.addEventListener('change', go); go();
  }
});

/* ---------- Developer ---------- */
const SQL_BREAK = ['SELECT', 'SELECT DISTINCT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'UNION', 'UNION ALL', 'EXCEPT', 'INTERSECT', 'WITH', 'RETURNING', 'ON CONFLICT', 'WINDOW'];
const SQL_JOIN = ['JOIN', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'CROSS JOIN', 'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'NATURAL JOIN'];
const SQL_KW = new Set('select from where and or not in is null like ilike between case when then else end as on join inner left right full outer cross natural union all distinct group by order having limit offset insert into values update set delete with returning asc desc exists create table alter drop index primary key foreign references default count sum avg min max coalesce over partition cast true false interval if replace view'.split(' '));
function formatSQL(src, { upper = true, ind = '  ', minify = false } = {}) {
  const toks = src.match(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'?|"(?:[^"]|"")*"?|`[^`]*`?|\d+(?:\.\d+)?|[A-Za-z_][\w$]*|<>|!=|<=|>=|::|\|\||[(),;.*=<>+\-\/%]|\S/g) || [];
  const words = []; for (let i = 0; i < toks.length; i++) { let m = null; for (const n of [3, 2]) { const s = toks.slice(i, i + n).join(' ').toUpperCase(); if (SQL_BREAK.includes(s) || SQL_JOIN.includes(s)) { m = [s, n]; break; } } if (m) { words.push(m[0]); i += m[1] - 1; } else words.push(toks[i]); }
  const kw = w => SQL_KW.has(w.toLowerCase()) || SQL_BREAK.includes(w.toUpperCase()) || SQL_JOIN.includes(w.toUpperCase()) ? (upper ? w.toUpperCase() : w.toLowerCase()) : w;
  if (minify) return words.filter(w => !/^(--|\/\*)/.test(w)).map(kw).join(' ').replace(/\s*([(),;.=<>+*\/-]|<>|!=|<=|>=|::)\s*/g, '$1').replace(/\b(AND|OR|ON|AS|IN|NOT|IS|LIKE|BETWEEN|THEN|ELSE|WHEN|END)\(/gi, '$1 (').replace(/,/g, ', ');
  let out = '', lvl = 0, glue = false, prev = ''; const stack = [];
  const nl = (extra = 0) => { out = out.replace(/[ \t]+$/, '') + '\n' + ind.repeat(Math.max(0, lvl + extra)); glue = true; };
  const put = s => { out += (glue || !out ? '' : ' ') + s; glue = false; };
  words.forEach((w, i) => {
    const U = w.toUpperCase(), nxt = (words[i + 1] || '').toUpperCase();
    if (SQL_BREAK.includes(U)) { if (out.trim()) nl(); put(kw(w)); nl(1); }
    else if (SQL_JOIN.includes(U)) { nl(1); put(kw(w)); }
    else if ((U === 'AND' || U === 'OR') && stack.at(-1) !== 'p') { nl(1); put(kw(w)); }
    else if (w === '(') { const fn = /^[A-Za-z_][\w$]*$/.test(prev) && !SQL_KW.has(prev.toLowerCase()) || /^(COUNT|SUM|AVG|MIN|MAX|COALESCE|CAST|IF|REPLACE)$/i.test(prev); if (fn) glue = true; put('('); glue = true; if (nxt === 'SELECT' || nxt === 'WITH') { stack.push('s'); lvl += 2; } else stack.push('p'); }
    else if (w === ')') { const s = stack.pop(); if (s === 's') { lvl -= 2; nl(1); } glue = true; put(')'); }
    else if (w === ',') { glue = true; put(','); if (stack.at(-1) !== 'p') nl(1); }
    else if (w === ';') { glue = true; put(';'); out += '\n'; lvl = 0; glue = true; stack.length = 0; }
    else if (w === '.') { glue = true; put('.'); glue = true; }
    else if (/^--/.test(w)) { put(w); nl(1); }
    else put(kw(w));
    prev = w;
  });
  return out.trim().replace(/\n\s*\n+/g, '\n\n');
}
Kit.add({
  id: 'sql-formatter', cat: 'developer', icon: '🛢️', name: 'SQL Formatter',
  desc: 'Beautify or minify SQL queries with consistent keyword case',
  render(root) {
    const mode = select([['pretty', 'Beautify'], ['min', 'Minify']], 'pretty'), kcase = select([['upper', 'UPPERCASE keywords'], ['lower', 'lowercase keywords']], 'upper'), ind = select([['  ', '2 spaces'], ['    ', '4 spaces'], ['\t', 'Tab']], '  ');
    textTool(root, { sample: "select u.id, u.name, count(o.id) as orders, sum(o.total) total from users u left join orders o on o.user_id = u.id and o.status <> 'cancelled' where u.active = 1 and u.created_at > '2024-01-01' and u.id in (select user_id from vip) group by u.id, u.name having count(o.id) > 2 order by total desc limit 20;", controls: [field('Mode', mode), field('Keywords', kcase), field('Indent', ind)],
      run: s => formatSQL(s, { upper: kcase.value === 'upper', ind: ind.value, minify: mode.value === 'min' }) });
  }
});

const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
function prettyMarkup(src, html, ind = '  ') {
  const doc = new DOMParser().parseFromString(src, html ? 'text/html' : 'application/xml');
  if (!html && doc.querySelector('parsererror')) throw new Error(doc.querySelector('parsererror').textContent.split('\n').slice(0, 2).join(' '));
  const attrs = el => [...el.attributes].map(a => ` ${a.name}="${a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');
  const escT = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const walk = (n, d) => {
    const p = ind.repeat(d);
    if (n.nodeType === 3) { const tx = n.nodeValue.replace(/\s+/g, ' ').trim(); return tx ? p + escT(tx) + '\n' : ''; }
    if (n.nodeType === 4) return p + `<![CDATA[${n.nodeValue}]]>\n`;
    if (n.nodeType === 8) return p + `<!--${n.nodeValue}-->\n`;
    if (n.nodeType === 7) return p + `<?${n.target} ${n.data}?>\n`;
    if (n.nodeType === 10) return `<!DOCTYPE ${n.name}>\n`;
    if (n.nodeType !== 1) return '';
    const tag = html ? n.tagName.toLowerCase() : n.tagName, kids = [...(n.content || n).childNodes].filter(k => !(k.nodeType === 3 && !k.nodeValue.trim()));
    if (html && VOID.has(tag)) return `${p}<${tag}${attrs(n)}>\n`;
    if (!kids.length) return html ? `${p}<${tag}${attrs(n)}></${tag}>\n` : `${p}<${tag}${attrs(n)}/>\n`;
    if (html && /^(pre|textarea|script|style)$/.test(tag)) return `${p}<${tag}${attrs(n)}>${tag === 'pre' || tag === 'textarea' ? n.innerHTML : n.textContent}</${tag}>\n`;
    if (kids.length === 1 && kids[0].nodeType === 3 && kids[0].nodeValue.trim().length < 80) return `${p}<${tag}${attrs(n)}>${escT(kids[0].nodeValue.replace(/\s+/g, ' ').trim())}</${tag}>\n`;
    return `${p}<${tag}${attrs(n)}>\n${kids.map(k => walk(k, d + 1)).join('')}${p}</${tag}>\n`;
  };
  if (html) { const full = /<html[\s>]/i.test(src); return (full ? (/<!doctype/i.test(src) ? '<!DOCTYPE html>\n' : '') + walk(doc.documentElement, 0) : [...doc.head.childNodes, ...doc.body.childNodes].map(k => walk(k, 0)).join('')).trim(); }
  const decl = (src.match(/^\s*<\?xml[^>]*\?>/) || [''])[0].trim();
  return ((decl ? decl + '\n' : '') + [...doc.childNodes].map(k => walk(k, 0)).join('')).trim();
}
Kit.add({
  id: 'xml-formatter', cat: 'developer', icon: '🏷️', name: 'XML & HTML Formatter',
  desc: 'Pretty-print or minify XML and HTML, with XML validation',
  render(root) {
    const lang = select([['xml', 'XML'], ['html', 'HTML']], 'xml'), mode = select([['pretty', 'Beautify'], ['min', 'Minify']], 'pretty'), ind = select([['  ', '2 spaces'], ['    ', '4 spaces'], ['\t', 'Tab']], '  ');
    textTool(root, { sample: '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="bk101"><author>Gambardella, Matthew</author><title>XML Developer\'s Guide</title><price currency="USD">44.95</price><tags><tag>xml</tag><tag>guide</tag></tags></book><book id="bk102"><author>Ralls, Kim</author><title>Midnight Rain</title><price currency="USD">5.95</price></book></catalog>', controls: [field('Language', lang), field('Mode', mode), field('Indent', ind)],
      run: s => { if (mode.value === 'min') { if (lang.value === 'xml') prettyMarkup(s, false); return s.replace(/<!--(?!\[if)[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim(); } const o = prettyMarkup(s, lang.value === 'html', ind.value); return { out: o, info: lang.value === 'xml' ? '✓ Well-formed XML' : '' }; } });
  }
});

/* JSON → types */
const emptyShape = () => ({ prims: new Set(), obj: null, arr: undefined, n: 0 });
function shapeOf(v) {
  const s = emptyShape();
  if (v === null) s.prims.add('null');
  else if (Array.isArray(v)) s.arr = v.reduce((a, x) => mergeShape(a, shapeOf(x)), emptyShape());
  else if (typeof v === 'object') { s.obj = new Map(Object.entries(v).map(([k, x]) => [k, { s: shapeOf(x), c: 1 }])); s.n = 1; }
  else s.prims.add(typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v);
  return s;
}
function mergeShape(a, b) {
  if (!a) return b; if (!b) return a;
  const s = { prims: new Set([...a.prims, ...b.prims]), obj: null, arr: a.arr || b.arr ? mergeShape(a.arr, b.arr) : undefined, n: a.n + b.n };
  if (s.prims.has('number')) s.prims.delete('integer');
  if (a.obj || b.obj) { s.obj = new Map(); for (const src of [a.obj, b.obj]) if (src) for (const [k, f] of src) { const e = s.obj.get(k); s.obj.set(k, e ? { s: mergeShape(e.s, f.s), c: e.c + f.c } : { s: f.s, c: f.c }); } }
  return s;
}
const pascal = s => (String(s).replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => c ? c.toUpperCase() : '').replace(/^./, c => c.toUpperCase()) || 'Item').replace(/^\d/, 'T$&');
const singular = s => s.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
function emitTypes(data, root, lang) {
  const defs = [], used = new Set(), uniq = n => { let x = n, i = 2; while (used.has(x)) x = n + i++; used.add(x); return x; };
  const isArr = s => s.arr !== undefined;
  const ts = (s, hint) => { const p = [...s.prims].map(x => x === 'integer' ? 'number' : x); if (s.obj) p.push(tsObj(s, hint)); if (isArr(s)) { const t = ts(s.arr, singular(hint)); p.push(/\|/.test(t) ? `(${t})[]` : t + '[]'); } return [...new Set(p)].join(' | ') || 'unknown'; };
  const tsObj = (s, hint) => { const name = uniq(pascal(hint)); const body = [...s.obj].map(([k, f]) => `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${f.c < s.n ? '?' : ''}: ${ts(f.s, k)};`); defs.push(`export interface ${name} {\n${body.join('\n')}\n}`); return name; };
  const go = (s, hint) => { const p = [...s.prims].filter(x => x !== 'null'), nul = s.prims.has('null'), kinds = p.length + (s.obj ? 1 : 0) + (isArr(s) ? 1 : 0);
    if (kinds !== 1) return 'interface{}';
    if (s.obj) return '*' + goObj(s, hint);
    if (isArr(s)) return '[]' + go(s.arr, singular(hint)).replace(/^\*/, '');
    return (nul ? '*' : '') + { string: 'string', integer: 'int64', number: 'float64', boolean: 'bool' }[p[0]]; };
  const goObj = (s, hint) => { const name = uniq(pascal(hint)); const body = [...s.obj].map(([k, f]) => `\t${pascal(k)} ${go(f.s, k)} \`json:"${k}${f.c < s.n ? ',omitempty' : ''}"\``); defs.push(`type ${name} struct {\n${body.join('\n')}\n}`); return name; };
  const schema = s => { const types = [...s.prims]; const o = {}; if (s.obj) { types.push('object'); o.properties = Object.fromEntries([...s.obj].map(([k, f]) => [k, schema(f.s)])); const req = [...s.obj].filter(([, f]) => f.c === s.n).map(([k]) => k); if (req.length) o.required = req; } if (isArr(s)) { types.push('array'); o.items = schema(s.arr); } return types.length ? { type: types.length === 1 ? types[0] : types, ...o } : {}; };
  const py = (s, hint) => { const p = [...s.prims].filter(x => x !== 'null').map(x => ({ string: 'str', integer: 'int', number: 'float', boolean: 'bool' }[x])); if (s.obj) p.push(pyObj(s, hint)); if (isArr(s)) p.push(`list[${py(s.arr, singular(hint))}]`); let t = p.join(' | ') || 'Any'; if (s.prims.has('null')) t = `Optional[${t}]`; return t; };
  const pyObj = (s, hint) => { const name = uniq(pascal(hint)); const fl = [...s.obj], req = fl.filter(([, f]) => f.c === s.n), opt = fl.filter(([, f]) => f.c < s.n); const body = [...req.map(([k, f]) => `    ${k}: ${py(f.s, k)}`), ...opt.map(([k, f]) => `    ${k}: Optional[${py(f.s, k)}] = None`)]; defs.push(`@dataclass\nclass ${name}:\n${body.join('\n') || '    pass'}`); return name; };
  const s = shapeOf(data), R = pascal(root);
  if (lang === 'schema') return JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: R, ...schema(s) }, null, 2);
  if (lang === 'ts') { const top = ts(s, root); return defs.join('\n\n') + (s.obj ? '' : `\n\nexport type ${R}List = ${top};`); }
  if (lang === 'go') { const top = go(s, root); return defs.reverse().join('\n\n') + (s.obj ? '' : `\n\ntype ${R}List ${top}`); }
  const top = py(s, root); return 'from dataclasses import dataclass\nfrom typing import Any, Optional\n\n\n' + defs.join('\n\n\n') + (s.obj ? '' : `\n\n${R}List = ${top}`);
}
Kit.add({
  id: 'json-to-types', cat: 'developer', icon: '🧩', name: 'JSON to TypeScript, Go, Python & Schema',
  desc: 'Generate interfaces, structs, dataclasses or a JSON Schema from sample JSON',
  render(root) {
    const lang = select([['ts', 'TypeScript interfaces'], ['go', 'Go structs'], ['py', 'Python dataclasses'], ['schema', 'JSON Schema']], 'ts'), name = input({ value: 'User', style: { width: '140px' } });
    textTool(root, { sample: JSON.stringify([{ id: 1, name: 'Ada', email: 'ada@example.com', active: true, score: 9.5, tags: ['admin'], address: { city: 'London', zip: 'N1' } }, { id: 2, name: 'Alan', email: null, active: false, score: 7, tags: [], phone: '+44 20 0000' }], null, 2), controls: [field('Output', lang), field('Root name', name)],
      run: s => emitTypes(JSON.parse(s), name.value || 'Root', lang.value) });
  }
});

const ESC = {
  json: [s => JSON.stringify(s).slice(1, -1), s => JSON.parse(`"${s.replace(/(^|[^\\])"/g, '$1\\"')}"`)],
  js: [s => JSON.stringify(s).slice(1, -1).replace(/'/g, "\\'").replace(/`/g, '\\`').replace(/\$\{/g, '\\${'), s => JSON.parse(`"${s.replace(/\\'/g, "'").replace(/\\`/g, '`').replace(/\\\$/g, '$').replace(/(^|[^\\])"/g, '$1\\"')}"`)],
  html: [s => esc(s), s => new DOMParser().parseFromString(`<textarea>${s.replace(/</g, '&lt;')}</textarea>`, 'text/html').querySelector('textarea').value],
  url: [encodeURIComponent, s => decodeURIComponent(s.replace(/\+/g, ' '))],
  sql: [s => s.replace(/'/g, "''"), s => s.replace(/''/g, "'")],
  regex: [s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'), s => s.replace(/\\([.*+?^${}()|[\]\\\/])/g, '$1')],
  csv: [s => /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s, s => /^".*"$/s.test(s) ? s.slice(1, -1).replace(/""/g, '"') : s],
  shell: [s => `'${s.replace(/'/g, `'\\''`)}'`, s => s.replace(/^'|'$/g, '').replace(/'\\''/g, "'")],
  unicode: [s => [...s].map(c => { const cp = c.codePointAt(0); return cp < 128 ? c : cp > 0xFFFF ? `\\u{${cp.toString(16)}}` : '\\u' + cp.toString(16).padStart(4, '0'); }).join(''), s => s.replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})/gi, (_, a, b) => String.fromCodePoint(parseInt(a || b, 16)))],
};
Kit.add({
  id: 'string-escape', cat: 'developer', icon: '⧵', name: 'String Escape / Unescape',
  desc: 'Escape text for JSON, JavaScript, HTML, URLs, SQL, regex, CSV, shell and Unicode',
  render(root) {
    const kind = select([['json', 'JSON / C / Java'], ['js', 'JavaScript'], ['html', 'HTML / XML'], ['url', 'URL component'], ['sql', 'SQL string'], ['regex', 'Regular expression'], ['csv', 'CSV field'], ['shell', 'Shell (single quotes)'], ['unicode', 'Unicode \\u escapes']], 'json'), dir = select([['0', 'Escape'], ['1', 'Unescape']], '0');
    textTool(root, { sample: 'She said "it\'s 5 > 3 & café costs $5" \n\tthen left.', controls: [field('Format', kind), field('Direction', dir)], run: s => ESC[kind.value][+dir.value](s) });
  }
});

Kit.add({
  id: 'keycode', cat: 'developer', icon: '⌨', name: 'Keyboard Event Tester',
  desc: 'Press any key to see event.key, code, keyCode, location and modifiers',
  render(root) {
    const big = h('div', { style: { fontSize: '64px', fontWeight: 800, textAlign: 'center', minHeight: '90px', fontFamily: 'var(--mono)' } }, '⌨'), kv = h('div', { class: 'kv' }), hist = h('div', { class: 'row', style: { gap: '6px' } }), hint = h('div', { class: 'muted', style: { textAlign: 'center' } }, 'Press any key…');
    const on = e => { if (!alive(big)) return window.removeEventListener('keydown', on, true); if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) e.preventDefault(); hint.textContent = '';
      big.textContent = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
      const rows = [['event.key', JSON.stringify(e.key)], ['event.code', JSON.stringify(e.code)], ['event.keyCode / which', `${e.keyCode} / ${e.which}`], ['event.location', ['0 · standard', '1 · left', '2 · right', '3 · numpad'][e.location]], ['Modifiers', ['ctrlKey', 'shiftKey', 'altKey', 'metaKey'].filter(m => e[m]).join(' + ') || 'none'], ['repeat', e.repeat], ['Unicode', e.key.length === 1 ? 'U+' + e.key.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') : '—'], ['JS check', `e.key === ${JSON.stringify(e.key)}`]];
      kv.replaceChildren(...rows.flatMap(([k, v]) => [h('div', { class: 'k' }, k), h('div', { class: 'v' }, String(v)), copyBtn(String(v))]));
      hist.prepend(h('kbd', {}, e.code)); while (hist.children.length > 20) hist.lastChild.remove(); };
    window.addEventListener('keydown', on, true);
    root.append(h('div', { class: 'panel stack' }, big, hint, kv, h('b', {}, 'History'), hist, h('div', { class: 'muted' }, 'Some shortcuts (like ⌘W or Ctrl+Tab) are reserved by the browser and never reach the page.')));
  }
});

const ip4 = s => { const p = s.trim().split('.'); if (p.length !== 4 || p.some(x => !/^\d{1,3}$/.test(x) || +x > 255)) return null; return p.reduce((a, x) => a * 256 + +x, 0); };
const ip4s = n => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');
function ip6parse(s) {
  s = s.trim().replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  const m = s.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (m) { const v = ip4(m[2]); if (v === null) return null; s = m[1] + Math.floor(v / 65536).toString(16) + ':' + (v % 65536).toString(16); }
  const halves = s.split('::'); if (halves.length > 2) return null;
  const a = halves[0] ? halves[0].split(':') : [], b = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = 8 - a.length - b.length; if (halves.length === 1 ? fill !== 0 : fill < 1) return null;
  const g = [...a, ...Array(halves.length === 2 ? fill : 0).fill('0'), ...b];
  if (g.length !== 8 || g.some(x => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  return g.map(x => parseInt(x, 16));
}
const ip6compress = g => { let best = [-1, 0], cur = [-1, 0]; g.forEach((v, i) => { if (v === 0) { if (cur[0] < 0) cur = [i, 0]; cur[1]++; if (cur[1] > best[1]) best = [...cur]; } else cur = [-1, 0]; }); const hx = g.map(v => v.toString(16)); if (best[1] < 2) return hx.join(':'); return hx.slice(0, best[0]).join(':') + '::' + hx.slice(best[0] + best[1]).join(':'); };
Kit.add({
  id: 'ip-tools', cat: 'developer', icon: '🌐', name: 'IP Address Converter (IPv4 & IPv6)',
  desc: 'Convert IPs to integer, hex and binary; expand or compress IPv6; check if an IP is in a CIDR range',
  render(root) {
    const ip = input({ value: '192.168.10.42', style: { width: '300px', fontFamily: 'var(--mono)' } }), cidr = input({ value: '192.168.0.0/16', style: { width: '220px', fontFamily: 'var(--mono)' } }), out = h('div', { class: 'stack' });
    const kind4 = n => { const a = Math.floor(n / 16777216), b = Math.floor(n / 65536) % 256; return a === 10 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) ? 'Private (RFC 1918)' : a === 127 ? 'Loopback' : a === 169 && b === 254 ? 'Link-local' : a === 100 && b >= 64 && b < 128 ? 'Carrier-grade NAT' : a >= 224 && a < 240 ? 'Multicast' : a >= 240 ? 'Reserved' : a === 0 ? '“This network”' : 'Public'; };
    const inRange = (v, c) => { const [base, bits] = c.trim().split('/'); const b4 = ip4(base); if (typeof v === 'number' && b4 !== null) { const n = +bits, m = n === 0 ? 0 : 2 ** 32 - 2 ** (32 - n); return Math.floor(v / 2 ** (32 - n)) === Math.floor(b4 / 2 ** (32 - n)) && n >= 0 && n <= 32 ? true : false; } const g = ip6parse(base); if (Array.isArray(v) && g) { let n = +bits; for (let i = 0; i < 8 && n > 0; i++, n -= 16) { const k = Math.min(16, n), mask = (0xFFFF << (16 - k)) & 0xFFFF; if ((v[i] & mask) !== (g[i] & mask)) return false; } return true; } return null; };
    const go = () => { const s = ip.value.trim(); let rows, v;
      if ((v = ip4(s)) !== null) rows = [['Type', 'IPv4 · ' + kind4(v)], ['Integer', v], ['Hex', '0x' + v.toString(16).toUpperCase().padStart(8, '0')], ['Binary', [24, 16, 8, 0].map(x => (Math.floor(v / 2 ** x) % 256).toString(2).padStart(8, '0')).join('.')], ['Octal parts', s.split('.').map(x => (+x).toString(8)).join('.')], ['IPv4-mapped IPv6', '::ffff:' + s], ['Reverse DNS', s.split('.').reverse().join('.') + '.in-addr.arpa'], ['Class', ['A', 'B', 'C', 'D', 'E'][[128, 192, 224, 240, 256].findIndex(x => Math.floor(v / 16777216) < x)]]];
      else if (/^\d+$/.test(s) && +s < 2 ** 32) { v = +s; rows = [['Type', 'Integer → IPv4'], ['IPv4', ip4s(v)]]; }
      else if ((v = ip6parse(s))) rows = [['Type', 'IPv6' + (v[0] === 0xfe80 ? ' · Link-local' : (v[0] & 0xfe00) === 0xfc00 ? ' · Unique local' : v.slice(0, 7).every(x => !x) && v[7] === 1 ? ' · Loopback' : v.slice(0, 5).every(x => !x) && v[5] === 0xffff ? ' · IPv4-mapped' : (v[0] & 0xff00) === 0xff00 ? ' · Multicast' : (v[0] & 0xe000) === 0x2000 ? ' · Global unicast' : '')], ['Compressed', ip6compress(v)], ['Expanded', v.map(x => x.toString(16).padStart(4, '0')).join(':')], ['Reverse DNS', v.map(x => x.toString(16).padStart(4, '0')).join('').split('').reverse().join('.') + '.ip6.arpa'], ...(v.slice(0, 5).every(x => !x) && v[5] === 0xffff ? [['Embedded IPv4', ip4s(v[6] * 65536 + v[7])]] : [])];
      else rows = [['Error', 'Not a valid IPv4 or IPv6 address']];
      const r = cidr.value.trim() ? inRange(v, cidr.value) : null;
      out.replaceChildren(h('div', { class: 'kv' }, rows.flatMap(([k, x]) => [h('div', { class: 'k' }, k), h('div', { class: 'v' }, String(x)), copyBtn(String(x))])), r === null ? null : h('div', {}, h('span', { class: 'pill ' + (r ? 'pass' : 'fail') }, r ? `✓ inside ${cidr.value}` : `✕ outside ${cidr.value}`))); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('IP address or integer', ip), field('Check against CIDR range', cidr), h('div', { class: 'row' }, ['8.8.8.8', '2001:db8::ff00:42:8329', '::ffff:10.0.0.1', 'fe80::1', '3232238122'].map(x => h('button', { class: 'btn sm mono', onclick: () => { ip.value = x; go(); } }, x)))), out, h('div', { class: 'muted' }, 'For subnet masks and host ranges, use the Subnet Calculator.')));
    root.addEventListener('input', go); go();
  }
});

/* ---------- Data ---------- */
Kit.add({
  id: 'markdown-table', cat: 'data', icon: '▤', name: 'Markdown Table Generator',
  desc: 'Edit a table in a grid and export Markdown, HTML or CSV; import from CSV',
  render(root) {
    let rows = [['Feature', 'Free', 'Pro'], ['Users', '1', 'Unlimited'], ['Storage', '5 GB', '1 TB'], ['Support', 'Community', 'Priority']], align = ['l', 'c', 'c'];
    const grid = h('div', { class: 'scroll', style: { border: 0, maxHeight: 'none' } }), fmt = select([['md', 'Markdown'], ['html', 'HTML'], ['csv', 'CSV']], 'md'), out = outputBox(t('output'), 160), imp = textarea({ placeholder: 'Paste CSV, TSV or a spreadsheet selection here and click Import', style: { minHeight: '70px' } });
    const W = () => Math.max(...rows.map(r => r.length));
    const render = () => { const w = W(); rows = rows.map(r => [...r, ...Array(w - r.length).fill('')]); align = [...align, ...Array(w).fill('l')].slice(0, w);
      const width = c => Math.max(3, ...rows.map(r => [...r[c]].length)), pad = (s, c) => { const n = width(c) - [...s].length; return align[c] === 'r' ? ' '.repeat(n) + s : align[c] === 'c' ? ' '.repeat(Math.floor(n / 2)) + s + ' '.repeat(Math.ceil(n / 2)) : s + ' '.repeat(n); };
      const cellE = s => s.replace(/\|/g, '\\|');
      if (fmt.value === 'md') out.value = [rows[0], null, ...rows.slice(1)].map(r => r ? '| ' + r.map((s, c) => pad(cellE(s), c)).join(' | ') + ' |' : '| ' + align.map((a, c) => (a === 'c' ? ':' : '-') + '-'.repeat(width(c) - 2) + (a === 'l' ? '-' : ':')).join(' | ') + ' |').join('\n');
      else if (fmt.value === 'html') { const st = c => align[c] === 'l' ? '' : ` style="text-align:${align[c] === 'c' ? 'center' : 'right'}"`; out.value = `<table>\n  <thead>\n    <tr>${rows[0].map((s, c) => `<th${st(c)}>${esc(s)}</th>`).join('')}</tr>\n  </thead>\n  <tbody>\n${rows.slice(1).map(r => `    <tr>${r.map((s, c) => `<td${st(c)}>${esc(s)}</td>`).join('')}</tr>`).join('\n')}\n  </tbody>\n</table>`; }
      else out.value = toCSV(rows); };
    const draw = () => { const w = W();
      grid.replaceChildren(h('table', { class: 't' }, h('tr', {}, Array.from({ length: w }, (_, c) => h('th', {}, h('div', { class: 'row', style: { gap: '2px', flexWrap: 'nowrap' } }, ...[['l', '⇤'], ['c', '↔'], ['r', '⇥']].map(([a, l]) => h('button', { class: 'btn sm', style: align[c] === a ? { background: 'var(--accent-soft)', color: 'var(--accent)' } : {}, onclick: () => { align[c] = a; draw(); } }, l)), h('button', { class: 'btn sm', title: 'Delete column', onclick: () => { if (w > 1) { rows.forEach(r => r.splice(c, 1)); align.splice(c, 1); draw(); } } }, '✕')))), h('th', {})),
        rows.map((r, ri) => h('tr', {}, r.map((s, c) => h('td', { style: { padding: '3px' } }, h('input', { value: s, style: { width: '100%', minWidth: '90px', fontWeight: ri ? 400 : 700 }, oninput: e => { rows[ri][c] = e.target.value; render(); } }))), h('td', {}, ri ? h('button', { class: 'btn sm', onclick: () => { rows.splice(ri, 1); draw(); } }, '✕') : null)))));
      render(); };
    fmt.addEventListener('change', render);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { rows.push(Array(W()).fill('')); draw(); } }, '+ Row'), h('button', { class: 'btn', onclick: () => { rows.forEach((r, i) => r.push(i ? '' : 'Column ' + (r.length + 1))); draw(); } }, '+ Column'), h('button', { class: 'btn', onclick: () => { rows = rows[0].map((_, c) => rows.map(r => r[c])); align = rows[0].map(() => 'l'); draw(); } }, '⤡ Transpose'), field('Output', fmt)), grid,
      h('details', {}, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, 'Import data'), h('div', { class: 'stack', style: { marginTop: '8px' } }, imp, h('button', { class: 'btn', style: { alignSelf: 'flex-start' }, onclick: () => { const s = imp.value.trim(); if (!s) return; if (/^\s*\|/.test(s)) rows = s.split('\n').filter(l => !/^\s*\|?\s*:?-{3,}/.test(l)).map(l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(x => x.trim().replace(/\\\|/g, '|'))); else rows = parseCSV(s); align = []; draw(); } }, 'Import (CSV, TSV or Markdown)'))), out));
    draw();
  }
});

function xmlToObj(node) {
  const o = {}; for (const a of node.attributes || []) o['@' + a.name] = a.value;
  const kids = [...node.childNodes]; let text = '';
  for (const k of kids) { if (k.nodeType === 1) { const v = xmlToObj(k); if (k.tagName in o) { if (!Array.isArray(o[k.tagName])) o[k.tagName] = [o[k.tagName]]; o[k.tagName].push(v); } else o[k.tagName] = v; } else if (k.nodeType === 3 || k.nodeType === 4) text += k.nodeValue; }
  text = text.trim(); const keys = Object.keys(o);
  if (!keys.length) return text === '' ? null : isFinite(text) && text !== '' && !/^0\d/.test(text) ? +text : text === 'true' ? true : text === 'false' ? false : text;
  if (text) o['#text'] = text; return o;
}
function objToXml(v, name, d = 0, ind = '  ') {
  const p = ind.repeat(d), tag = String(name).replace(/[^\w.-]/g, '_').replace(/^(\d)/, '_$1');
  if (Array.isArray(v)) return v.map(x => objToXml(x, name, d, ind)).join('');
  if (v === null || v === undefined) return `${p}<${tag}/>\n`;
  if (typeof v !== 'object') return `${p}<${tag}>${esc(String(v))}</${tag}>\n`;
  const attrs = Object.entries(v).filter(([k]) => k.startsWith('@')).map(([k, x]) => ` ${k.slice(1)}="${esc(String(x))}"`).join(''), kids = Object.entries(v).filter(([k]) => !k.startsWith('@') && k !== '#text');
  if (!kids.length) return v['#text'] != null ? `${p}<${tag}${attrs}>${esc(String(v['#text']))}</${tag}>\n` : `${p}<${tag}${attrs}/>\n`;
  return `${p}<${tag}${attrs}>\n${v['#text'] != null ? ind.repeat(d + 1) + esc(String(v['#text'])) + '\n' : ''}${kids.map(([k, x]) => objToXml(x, k, d + 1, ind)).join('')}${p}</${tag}>\n`;
}
Kit.add({
  id: 'xml-json', cat: 'data', icon: '🔁', name: 'XML ⇄ JSON Converter',
  desc: 'Convert XML to JSON (attributes as @name) and JSON back to XML',
  render(root) {
    const dir = select([['x2j', 'XML → JSON'], ['j2x', 'JSON → XML']], 'x2j'), rootName = input({ value: 'root', style: { width: '120px' } });
    const t = textTool(root, { sample: '<library city="Lyon">\n  <book id="1" lang="fr"><title>Le Petit Prince</title><year>1943</year></book>\n  <book id="2"><title>Candide</title><year>1759</year><available>true</available></book>\n</library>', controls: [field('Direction', dir), field('Root element (JSON → XML)', rootName)],
      run: s => { if (dir.value === 'x2j') { const doc = new DOMParser().parseFromString(s, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('Invalid XML: ' + doc.querySelector('parsererror').textContent.split('\n')[0]); const r = doc.documentElement; return JSON.stringify({ [r.tagName]: xmlToObj(r) }, null, 2); }
        const j = JSON.parse(s), keys = j && typeof j === 'object' && !Array.isArray(j) ? Object.keys(j) : []; return '<?xml version="1.0" encoding="UTF-8"?>\n' + (keys.length === 1 ? objToXml(j[keys[0]], keys[0]) : objToXml(j, rootName.value || 'root')).trimEnd(); } });
    dir.addEventListener('change', () => { try { const v = t.out.value; if (v) { t.inp.value = v.replace(/^<\?xml[^>]*\?>\n/, ''); t.go(); } } catch { } });
  }
});

/* ---------- Security ---------- */
const shiftChar = (c, k) => { const b = c >= 'a' && c <= 'z' ? 97 : c >= 'A' && c <= 'Z' ? 65 : 0; return b ? String.fromCharCode((c.charCodeAt(0) - b + k % 26 + 26) % 26 + b) : c; };
const CIPHERS = {
  caesar: (s, d, k) => [...s].map(c => shiftChar(c, d ? -k : k)).join(''),
  rot13: s => [...s].map(c => shiftChar(c, 13)).join(''),
  rot47: s => [...s].map(c => { const n = c.charCodeAt(0); return n >= 33 && n <= 126 ? String.fromCharCode(33 + (n - 33 + 47) % 94) : c; }).join(''),
  atbash: s => [...s].map(c => /[a-z]/.test(c) ? String.fromCharCode(219 - c.charCodeAt(0)) : /[A-Z]/.test(c) ? String.fromCharCode(155 - c.charCodeAt(0)) : c).join(''),
  vigenere: (s, d, _, key) => { const k = key.toLowerCase().replace(/[^a-z]/g, ''); if (!k) throw new Error('Enter a key made of letters'); let i = 0; return [...s].map(c => /[a-z]/i.test(c) ? shiftChar(c, (d ? -1 : 1) * (k.charCodeAt(i++ % k.length) - 97)) : c).join(''); },
  a1z26: (s, d) => d ? s.split(/(\s+)/).map(w => /\s/.test(w) ? w : w.split('-').map(n => /^\d+$/.test(n) && +n >= 1 && +n <= 26 ? String.fromCharCode(96 + +n) : n).join('')).join('') : s.split(/(\s+)/).map(w => /\s/.test(w) ? w : [...w].map(c => /[a-z]/i.test(c) ? c.toLowerCase().charCodeAt(0) - 96 : c).join('-')).join(''),
  railfence: (s, d, k) => { k = Math.max(2, k); const n = s.length, pat = Array.from({ length: n }, (_, i) => { const c = i % (2 * k - 2); return c < k ? c : 2 * k - 2 - c; }); if (!d) return Array.from({ length: k }, (_, r) => [...s].filter((_, i) => pat[i] === r).join('')).join(''); const order = pat.map((r, i) => [r, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), out = []; order.forEach(([, i], j) => out[i] = s[j]); return out.join(''); },
};
Kit.add({
  id: 'classic-ciphers', cat: 'security', icon: '🗝️', name: 'Classic Ciphers',
  desc: 'Caesar, ROT13, ROT47, Atbash, Vigenère, A1Z26 and rail fence, with Caesar brute force',
  render(root) {
    const kind = select([['caesar', 'Caesar shift'], ['rot13', 'ROT13'], ['rot47', 'ROT47'], ['atbash', 'Atbash'], ['vigenere', 'Vigenère'], ['a1z26', 'A1Z26 (letters ↔ numbers)'], ['railfence', 'Rail fence']], 'caesar'), dir = select([['0', 'Encode'], ['1', 'Decode']], '0'), k = num(3, { width: '70px' }), key = input({ value: 'LEMON', style: { width: '130px' } }), brute = h('div');
    textTool(root, { sample: 'Attack at dawn! Meet at the old mill.', controls: [field('Cipher', kind), field('Direction', dir), field('Shift / rails', k), field('Key (Vigenère)', key)],
      run: s => { const r = CIPHERS[kind.value](s, dir.value === '1', +k.value || 0, key.value); brute.replaceChildren(kind.value === 'caesar' ? h('details', { class: 'panel', style: { marginTop: '14px' } }, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, 'Brute force: all 25 Caesar shifts of the input'), h('div', { class: 'list-items mono', style: { marginTop: '8px' } }, Array.from({ length: 25 }, (_, i) => h('div', {}, h('span', { class: 'muted' }, `−${i + 1}`), h('span', { style: { flex: 1 } }, CIPHERS.caesar(s.slice(0, 120), true, i + 1)))))) : null); return { out: r, info: 'These historical ciphers are for puzzles and learning only — they offer no real security. Use “Encrypt / Decrypt Text” for that.' }; } });
    root.append(brute);
  }
});

Kit.add({
  id: 'key-pair', cat: 'security', icon: '🔑', name: 'Key Pair Generator',
  desc: 'Generate RSA, ECDSA, ECDH or Ed25519 key pairs as PEM and JWK, locally',
  render(root) {
    const A = { 'RSA-PSS 2048 (sign)': [{ name: 'RSA-PSS', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, ['sign', 'verify']], 'RSA-PSS 4096 (sign)': [{ name: 'RSA-PSS', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, ['sign', 'verify']], 'RSA-OAEP 2048 (encrypt)': [{ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, ['encrypt', 'decrypt']], 'RSA-OAEP 4096 (encrypt)': [{ name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, ['encrypt', 'decrypt']], 'ECDSA P-256 (ES256)': [{ name: 'ECDSA', namedCurve: 'P-256' }, ['sign', 'verify']], 'ECDSA P-384 (ES384)': [{ name: 'ECDSA', namedCurve: 'P-384' }, ['sign', 'verify']], 'ECDH P-256 (key agreement)': [{ name: 'ECDH', namedCurve: 'P-256' }, ['deriveKey', 'deriveBits']], 'Ed25519 (sign)': [{ name: 'Ed25519' }, ['sign', 'verify']], 'X25519 (key agreement)': [{ name: 'X25519' }, ['deriveKey', 'deriveBits']] };
    const alg = select(Object.keys(A), 'ECDSA P-256 (ES256)'), out = h('div', { class: 'stack' }), status = h('div', { class: 'muted' });
    const pem = (label, buf) => `-----BEGIN ${label}-----\n${bytesToB64(buf).match(/.{1,64}/g).join('\n')}\n-----END ${label}-----`;
    const box = (label, text, file) => { const o = outputBox(label, Math.min(260, 40 + text.split('\n').length * 18)); o.value = text; o.querySelector('.out-head span:last-child').append(' ', h('button', { class: 'btn sm', onclick: () => download(text, file, 'text/plain') }, '⬇ ' + file)); return o; };
    const gen = async () => { status.textContent = 'Generating…'; out.replaceChildren(); const t0 = performance.now();
      try { const [p, u] = A[alg.value], kp = await crypto.subtle.generateKey(p, true, u), spki = await crypto.subtle.exportKey('spki', kp.publicKey), pk8 = await crypto.subtle.exportKey('pkcs8', kp.privateKey), jwkPub = await crypto.subtle.exportKey('jwk', kp.publicKey), jwkPriv = await crypto.subtle.exportKey('jwk', kp.privateKey);
        const fp = bytesToB64(await crypto.subtle.digest('SHA-256', spki)).replace(/=+$/, '');
        status.textContent = `Done in ${Math.round(performance.now() - t0)} ms · SHA-256 fingerprint ${fp}`;
        out.replaceChildren(h('div', { class: 'cols' }, box('Public key (PEM, SPKI)', pem('PUBLIC KEY', spki), 'public.pem'), box('Private key (PEM, PKCS#8)', pem('PRIVATE KEY', pk8), 'private.pem')), h('div', { class: 'cols' }, box('Public JWK', JSON.stringify(jwkPub, null, 2), 'public.jwk.json'), box('Private JWK', JSON.stringify(jwkPriv, null, 2), 'private.jwk.json')));
      } catch (e) { status.textContent = ''; out.replaceChildren(h('div', { class: 'err' }, `This browser does not support ${alg.value}: ${e.message}`)); } };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Algorithm', alg), h('button', { class: 'btn primary', onclick: gen }, '🔑 Generate key pair')), status, out, h('div', { class: 'muted' }, 'Keys are generated with your browser’s Web Crypto API and never leave this page. Keep private keys secret.')));
  }
});

/* ---------- Files ---------- */
function md5(bytes) {
  const K = new Int32Array(64), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  const len = bytes.length, nb = ((len + 8) >>> 6) + 1, w = new Int32Array(nb * 16);
  for (let i = 0; i < len; i++) w[i >> 2] |= bytes[i] << ((i % 4) * 8);
  w[len >> 2] |= 0x80 << ((len % 4) * 8); w[nb * 16 - 2] = (len * 8) >>> 0; w[nb * 16 - 1] = Math.floor(len / 0x20000000);
  let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
  for (let o = 0; o < w.length; o += 16) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      const r = i >> 4; let F, g;
      if (r === 0) { F = (B & C) | (~B & D); g = i; } else if (r === 1) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; } else if (r === 2) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const x = (A + F + K[i] + w[o + g]) | 0, s = S[(r << 2) | (i & 3)];
      A = D; D = C; C = B; B = (B + ((x << s) | (x >>> (32 - s)))) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  return [a0, b0, c0, d0].map(v => [0, 8, 16, 24].map(s => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}
Kit.add({
  id: 'checksum-verifier', cat: 'files', icon: '✅', name: 'File Checksum Verifier',
  desc: 'MD5, SHA-1, SHA-256, SHA-512 and CRC32 of files; paste an expected hash to verify a download',
  render(root) {
    const expect = input({ placeholder: 'Optional: paste the expected checksum from the download page', style: { width: '100%', fontFamily: 'var(--mono)' } }), out = h('div', { class: 'stack' }), upper = check('Uppercase');
    let last = [];
    const show = () => { const want = expect.value.trim().toLowerCase().replace(/^[a-z0-9-]+[:=]\s*/i, '').replace(/\s+.*/, '');
      out.replaceChildren(...last.map(({ f, sums }) => { const hit = want && Object.entries(sums).find(([, v]) => v === want);
        return h('div', { class: 'panel stack', style: { padding: '14px' } }, h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } }, h('b', {}, f.name, h('span', { class: 'muted' }, ' · ' + fmtBytes(f.size))), want ? h('span', { class: 'pill ' + (hit ? 'pass' : 'fail') }, hit ? `✓ ${hit[0]} matches` : '✕ No match') : null),
          h('div', { class: 'kv' }, Object.entries(sums).flatMap(([k, v]) => { const s = upper.checked ? v.toUpperCase() : v; return [h('div', { class: 'k' }, k), h('div', { class: 'v', style: hit && hit[0] === k ? { color: 'var(--ok)', fontWeight: 700 } : {} }, s), copyBtn(s)]; }))); })); };
    expect.addEventListener('input', show); upper.input.addEventListener('change', show);
    root.append(h('div', { class: 'panel stack' }, dropZone(async fs => { out.replaceChildren(h('div', { class: 'muted' }, 'Hashing…')); last = [];
      for (const f of fs) { const buf = await readBuf(f), u8 = new Uint8Array(buf), sums = { MD5: md5(u8) }; for (const a of ['SHA-1', 'SHA-256', 'SHA-512']) sums[a] = toHex(await crypto.subtle.digest(a, buf)); sums.CRC32 = crc32(u8).toString(16).padStart(8, '0'); last.push({ f, sums }); }
      show(); }, { multiple: true }), h('div', { class: 'row' }, h('label', { class: 'f', style: { flex: 1 } }, 'Expected checksum', expect), upper), out, h('div', { class: 'muted' }, 'MD5 and SHA-1 detect accidental corruption but are not safe against deliberate tampering; prefer SHA-256 when available.')));
  }
});
