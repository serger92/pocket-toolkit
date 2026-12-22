/* Image tools: everything runs on <canvas>, nothing is uploaded. */

/** Export controls: format + quality + download, with live size. */
function exportBar(getCanvas, getName, defFormat = 'image/png') {
  const fmt = select([['image/png', 'PNG'], ['image/jpeg', 'JPEG'], ['image/webp', 'WebP']], defFormat);
  const q = input({ type: 'range', min: 10, max: 100, value: 90 }), qv = h('span', { class: 'muted' }, '90%'), size = h('span', { class: 'muted' });
  const measure = debounce(async () => { const c = getCanvas(); if (!c) return; const b = await canvasBlob(c, fmt.value, q.value / 100); size.textContent = b ? `${c.width}×${c.height} · ${fmtBytes(b.size)}` : ''; }, 250);
  q.addEventListener('input', () => { qv.textContent = q.value + '%'; measure(); }); fmt.addEventListener('change', measure);
  const bar = h('div', { class: 'row', style: { alignItems: 'center' } }, field('Format', fmt), field('Quality (JPEG/WebP)', h('div', { class: 'row' }, q, qv)),
    h('button', { class: 'btn primary', onclick: async () => { const c = getCanvas(); if (!c) return; download(await canvasBlob(c, fmt.value, q.value / 100), `${getName()}.${extFor(fmt.value)}`); } }, '⬇ Download'),
    h('button', { class: 'btn', onclick: async () => { const c = getCanvas(); if (!c) return; try { const b = await canvasBlob(c, 'image/png'); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Image copied'); } catch { toast('Copy not supported here'); } } }, 'Copy'), size);
  bar.measure = measure; bar.fmt = fmt; bar.q = q;
  return bar;
}

/**
 * Single-image editor scaffold.
 * draw(img, canvas) must size and paint the canvas. Controls re-run draw on input/change.
 */
function imageTool(root, { controls = [], draw, format = 'image/png', suffix = 'edited', sample = true, after, noExport }) {
  let img = null, name = 'image';
  const cv = h('canvas', { class: 'preview-img' });
  const ctr = h('div', { class: 'row' }, controls);
  const exp = exportBar(() => img && cv, () => `${name}-${suffix}`, format);
  const info = h('div', { class: 'muted' });
  if (noExport) exp.hidden = true;
  const work = h('div', { class: 'stack', hidden: true }, ctr, cv, exp);
  const redraw = () => { if (!img) return; draw(img, cv); exp.measure(); };
  const load = async f => { try { img = await loadImage(f); name = typeof f === 'string' ? 'sample' : baseName(f.name); info.textContent = `${typeof f === 'string' ? 'Sample image' : f.name} · ${img.naturalWidth}×${img.naturalHeight}${f.size ? ' · ' + fmtBytes(f.size) : ''}`; work.hidden = false; redraw(); after?.(img, cv, redraw); } catch (e) { toast(e.message); } };
  root.append(h('div', { class: 'panel stack' }, dropZone(([f]) => load(f), { accept: 'image/*', label: 'Drop an image here, click to choose, or paste (⌘V)' }),
    sample ? h('button', { class: 'btn sm', style: { alignSelf: 'flex-start' }, onclick: () => load(sampleImage()) }, 'Use a sample image') : null, info, work));
  root.addEventListener('input', debounce(redraw, 30)); root.addEventListener('change', redraw);
  const paste = e => { if (!root.isConnected) return document.removeEventListener('paste', paste); const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/')); if (f) load(f); };
  document.addEventListener('paste', paste);
  return { redraw, get img() { return img; }, cv };
}

/** Generates a colorful sample image as a data URL. */
function sampleImage() {
  const c = canvasOf(800, 520), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 800, 520); g.addColorStop(0, '#ffb86b'); g.addColorStop(.5, '#ff6b8b'); g.addColorStop(1, '#6b5bff'); x.fillStyle = g; x.fillRect(0, 0, 800, 520);
  x.fillStyle = '#fff6'; x.beginPath(); x.arc(600, 150, 90, 0, 7); x.fill();
  x.fillStyle = '#2b1e5c'; x.beginPath(); x.moveTo(0, 520); x.lineTo(240, 260); x.lineTo(420, 430); x.lineTo(560, 300); x.lineTo(800, 520); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 54px sans-serif'; x.fillText('Sample photo', 40, 90);
  return c.toDataURL('image/png');
}

function fitSize(w, hgt, maxW, maxH) { const s = Math.min(1, maxW ? maxW / w : 1, maxH ? maxH / hgt : 1); return [Math.round(w * s), Math.round(hgt * s)]; }

Kit.add({
  id: 'image-converter', cat: 'images', icon: '🗜️', name: 'Image Compressor & Converter',
  desc: 'Compress and convert PNG, JPEG, WebP (and AVIF where supported) in batches',
  render(root) {
    const fmt = select([['image/jpeg', 'JPEG'], ['image/webp', 'WebP'], ['image/png', 'PNG'], ['image/avif', 'AVIF (if supported)']], 'image/webp');
    const q = input({ type: 'range', min: 10, max: 100, value: 80 }), qv = h('span', { class: 'muted' }, '80%');
    const maxW = num('', { placeholder: 'any', width: '90px' }), maxH = num('', { placeholder: 'any', width: '90px' }), bgc = input({ type: 'color', value: '#ffffff' });
    q.addEventListener('input', () => qv.textContent = q.value + '%');
    const list = h('div', { class: 'stack' }), summary = h('div', { style: { fontWeight: 600 } });
    let files = [], results = [];
    const run = async () => {
      results = []; list.replaceChildren(); let before = 0, after = 0;
      for (const f of files) {
        try {
          const img = await loadImage(f); const [w, hh] = fitSize(img.naturalWidth, img.naturalHeight, +maxW.value, +maxH.value);
          const c = canvasOf(w, hh), x = c.getContext('2d');
          if (fmt.value === 'image/jpeg') { x.fillStyle = bgc.value; x.fillRect(0, 0, w, hh); }
          x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, hh);
          let b = await canvasBlob(c, fmt.value, q.value / 100);
          const actual = b?.type || 'image/png';
          results.push({ b, name: `${baseName(f.name)}.${extFor(actual)}` }); before += f.size; after += b.size;
          const pct = Math.round((1 - b.size / f.size) * 100);
          list.append(h('div', { class: 'row', style: { alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: '8px' } },
            h('div', { class: 'row', style: { alignItems: 'center' } }, h('img', { src: URL.createObjectURL(b), style: { width: '56px', height: '56px', objectFit: 'contain', borderRadius: '6px', background: 'var(--panel2)' } }), h('div', {}, h('div', {}, f.name), h('div', { class: 'muted' }, `${img.naturalWidth}×${img.naturalHeight} → ${w}×${hh} · ${fmtBytes(f.size)} → ${fmtBytes(b.size)} `, h('b', { style: { color: pct >= 0 ? 'var(--ok)' : 'var(--bad)' } }, pct >= 0 ? `−${pct}%` : `+${-pct}%`), actual !== fmt.value ? ` (browser fell back to ${extFor(actual).toUpperCase()})` : ''))),
            h('button', { class: 'btn sm', onclick: () => download(b, results.find(r => r.b === b).name) }, 'Download')));
        } catch (e) { list.append(h('div', { class: 'err' }, `${f.name}: ${e.message}`)); }
      }
      summary.textContent = files.length ? `${files.length} image(s): ${fmtBytes(before)} → ${fmtBytes(after)} (${before ? Math.round((1 - after / before) * 100) : 0}% smaller). Re-encoding also strips EXIF/GPS metadata.` : '';
    };
    root.append(h('div', { class: 'panel stack' },
      dropZone(fs => { files = fs.filter(f => f.type.startsWith('image/')); run(); }, { accept: 'image/*', multiple: true }),
      h('div', { class: 'row' }, field('Output format', fmt), field('Quality', h('div', { class: 'row' }, q, qv)), field('Max width', maxW), field('Max height', maxH), field('JPEG background', bgc),
        h('button', { class: 'btn', onclick: run }, 'Re-run'), h('button', { class: 'btn primary', onclick: async () => { for (const r of results) { download(r.b, r.name); await new Promise(z => setTimeout(z, 300)); } } }, 'Download all')),
      summary, list));
    root.addEventListener('change', e => { if (e.target.type !== 'file' && files.length) run(); });
  }
});

Kit.add({
  id: 'image-resizer', cat: 'images', icon: '↔️', name: 'Image Resizer',
  desc: 'Resize by pixels or percentage with aspect lock',
  render(root) {
    const w = num(800), hh = num(600), pct = num(100, { width: '80px' }), lock = check('Lock aspect ratio', true);
    let ratio = 1;
    w.addEventListener('input', () => { if (lock.checked) hh.value = Math.round(w.value / ratio); });
    hh.addEventListener('input', () => { if (lock.checked) w.value = Math.round(hh.value * ratio); });
    let natural = [1, 1];
    pct.addEventListener('input', () => { w.value = Math.round(natural[0] * pct.value / 100); hh.value = Math.round(natural[1] * pct.value / 100); });
    imageTool(root, {
      controls: [field('Width (px)', w), field('Height (px)', hh), field('Scale %', pct), lock], suffix: 'resized',
      after: img => { natural = [img.naturalWidth, img.naturalHeight]; ratio = natural[0] / natural[1]; w.value = natural[0]; hh.value = natural[1]; pct.value = 100; },
      draw(img, c) { c.width = Math.max(1, Math.min(16384, +w.value || 1)); c.height = Math.max(1, Math.min(16384, +hh.value || 1)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); }
    });
  }
});

Kit.add({
  id: 'rotate-flip', cat: 'images', icon: '🔄', name: 'Rotate & Flip',
  desc: 'Rotate by 90° steps or any angle, mirror horizontally or vertically',
  render(root) {
    let rot = 0; const angle = input({ type: 'range', min: -45, max: 45, value: 0, step: 0.5 }), fh = check('Flip horizontal'), fv = check('Flip vertical'), crop = check('Crop to hide corners when straightening');
    const t = imageTool(root, {
      controls: [h('button', { class: 'btn', onclick: () => { rot = (rot + 270) % 360; t.redraw(); } }, '⟲ 90°'), h('button', { class: 'btn', onclick: () => { rot = (rot + 90) % 360; t.redraw(); } }, '⟳ 90°'), field('Straighten', angle), fh, fv, crop], suffix: 'rotated',
      draw(img, c) {
        const a = (rot + +angle.value) * Math.PI / 180, W = img.naturalWidth, H = img.naturalHeight;
        let cw = Math.round(Math.abs(W * Math.cos(a)) + Math.abs(H * Math.sin(a))), ch = Math.round(Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a)));
        let scale = 1;
        if (crop.checked && +angle.value) { const r = Math.abs(+angle.value) * Math.PI / 180, bw = rot % 180 ? H : W, bh = rot % 180 ? W : H; cw = bw; ch = bh; scale = Math.max((bw * Math.cos(r) + bh * Math.sin(r)) / bw, (bw * Math.sin(r) + bh * Math.cos(r)) / bh); }
        c.width = cw; c.height = ch; const x = c.getContext('2d');
        x.translate(cw / 2, ch / 2); x.rotate(a); x.scale((fh.checked ? -1 : 1) * scale, (fv.checked ? -1 : 1) * scale); x.drawImage(img, -W / 2, -H / 2);
      }
    });
  }
});

/** Drag-to-select rectangle on a canvas (in image pixel coords). */
function rectSelector(cv, onChange, getRatio = () => 0) {
  let start = null, rect = null;
  const pt = e => { const b = cv.getBoundingClientRect(), p = e.touches ? e.touches[0] : e; return [Math.max(0, Math.min(cv.width, (p.clientX - b.left) * cv.width / b.width)), Math.max(0, Math.min(cv.height, (p.clientY - b.top) * cv.height / b.height))]; };
  const down = e => { e.preventDefault(); start = pt(e); };
  const move = e => {
    if (!start) return; const [x, y] = pt(e); let w = x - start[0], hh = y - start[1]; const r = getRatio();
    if (r) hh = Math.sign(hh || 1) * Math.abs(w) / r;
    rect = { x: Math.min(start[0], start[0] + w), y: Math.min(start[1], start[1] + hh), w: Math.abs(w), h: Math.abs(hh) };
    onChange(rect, false);
  };
  const up = () => { if (start && rect && rect.w > 3 && rect.h > 3) onChange(rect, true); start = null; };
  cv.style.cursor = 'crosshair'; cv.style.touchAction = 'none';
  cv.addEventListener('mousedown', down); cv.addEventListener('touchstart', down);
  window.addEventListener('mousemove', move); window.addEventListener('touchmove', move); window.addEventListener('mouseup', up); window.addEventListener('touchend', up);
}

Kit.add({
  id: 'image-cropper', cat: 'images', icon: '✂️', name: 'Image Cropper',
  desc: 'Drag to crop, with aspect ratio presets and circle crop for avatars',
  render(root) {
    const ratio = select([['0', 'Free'], ['1', '1:1 square'], ['1.3333', '4:3'], ['1.7778', '16:9'], ['0.8', '4:5 portrait'], ['0.5625', '9:16 story'], ['3', '3:1 banner']], '0');
    const circle = check('Circle (transparent PNG)');
    let sel = null, cropped = null; const out = h('canvas', { class: 'preview-img' }), hint = h('div', { class: 'muted' }, 'Drag on the image to select the crop area.');
    const exp = exportBar(() => cropped, () => 'cropped');
    const t = imageTool(root, {
      controls: [field('Aspect ratio', ratio), circle, hint], suffix: 'source', noExport: true,
      draw(img, c) {
        c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        if (sel) { x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.rect(0, 0, c.width, c.height); if (circle.checked) x.ellipse(sel.x + sel.w / 2, sel.y + sel.h / 2, sel.w / 2, sel.h / 2, 0, 0, 7, true); else x.rect(sel.x + sel.w, sel.y, -sel.w, sel.h); x.fill('evenodd'); x.strokeStyle = '#fff'; x.lineWidth = Math.max(2, c.width / 400); x.setLineDash([8, 6]); x.strokeRect(sel.x, sel.y, sel.w, sel.h); }
        if (sel) { const W = Math.round(sel.w), H = Math.round(sel.h); cropped = canvasOf(W, H); const y = cropped.getContext('2d'); if (circle.checked) { y.beginPath(); y.ellipse(W / 2, H / 2, W / 2, H / 2, 0, 0, 7); y.clip(); } y.drawImage(img, sel.x, sel.y, sel.w, sel.h, 0, 0, W, H); out.width = W; out.height = H; out.getContext('2d').drawImage(cropped, 0, 0); exp.measure(); }
      },
      after(img, c, redraw) { sel = null; cropped = null; rectSelector(c, r => { sel = r; redraw(); }, () => +ratio.value); }
    });
    root.querySelector('.panel').append(h('div', { class: 'out-head' }, 'Result'), out, exp);
  }
});

const EFFECTS = {
  none: null,
  grayscale: d => { for (let i = 0; i < d.length; i += 4) { const v = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = v; } },
  sepia: d => { for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]]; d[i] = .393 * r + .769 * g + .189 * b; d[i + 1] = .349 * r + .686 * g + .168 * b; d[i + 2] = .272 * r + .534 * g + .131 * b; } },
  invert: d => { for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; } },
  threshold: (d, k) => { const t = 255 * k; for (let i = 0; i < d.length; i += 4) { const v = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2] > t ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; } },
  posterize: (d, k) => { const lv = Math.max(2, Math.round(2 + k * 10)), s = 255 / (lv - 1); for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = Math.round(Math.round(d[i + j] / s) * s); },
  solarize: (d, k) => { const t = 255 * k; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) if (d[i + j] > t) d[i + j] = 255 - d[i + j]; },
  duotone: (d, k, o) => { const a = Color.parse(o.c1), b = Color.parse(o.c2); for (let i = 0; i < d.length; i += 4) { const v = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255; d[i] = a.r + (b.r - a.r) * v; d[i + 1] = a.g + (b.g - a.g) * v; d[i + 2] = a.b + (b.b - a.b) * v; } },
  colorize: (d, k, o) => { const a = Color.parse(o.c1); for (let i = 0; i < d.length; i += 4) { const v = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255; d[i] = a.r * v * (1 + k); d[i + 1] = a.g * v * (1 + k); d[i + 2] = a.b * v * (1 + k); } },
  grain: (d, k) => { for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 120 * k; d[i] += n; d[i + 1] += n; d[i + 2] += n; } },
  vignette: (d, k, o) => { const { w, hgt } = o, cx = w / 2, cy = hgt / 2, md = Math.hypot(cx, cy); for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, f = 1 - k * Math.pow(Math.hypot(x - cx, y - cy) / md, 2); d[i] *= f; d[i + 1] *= f; d[i + 2] *= f; } },
};
function convolve(src, w, hgt, kernel) {
  const out = new Uint8ClampedArray(src.length), k = Math.sqrt(kernel.length) | 0, half = k >> 1;
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let ky = 0; ky < k; ky++) for (let kx = 0; kx < k; kx++) { const px = Math.min(w - 1, Math.max(0, x + kx - half)), py = Math.min(hgt - 1, Math.max(0, y + ky - half)), i = (py * w + px) * 4, wt = kernel[ky * k + kx]; r += src[i] * wt; g += src[i + 1] * wt; b += src[i + 2] * wt; }
    const o = (y * w + x) * 4; out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = src[o + 3];
  }
  return out;
}
Kit.add({
  id: 'image-effects', cat: 'images', icon: '✨', name: 'Image Filters & Effects',
  desc: 'Brightness, contrast, saturation plus grayscale, sepia, duotone, sketch, emboss, pixelate…',
  render(root) {
    const eff = select([['none', 'No effect'], ['grayscale', 'Grayscale'], ['sepia', 'Sepia'], ['invert', 'Invert'], ['threshold', 'Black & white threshold'], ['posterize', 'Posterize'], ['solarize', 'Solarize'], ['duotone', 'Duotone'], ['colorize', 'Colorize'], ['grain', 'Film grain'], ['vignette', 'Vignette'], ['sharpen', 'Sharpen'], ['emboss', 'Emboss'], ['edges', 'Edge detection'], ['sketch', 'Pencil sketch'], ['pixelate', 'Pixelate'], ['blur', 'Blur']], 'none');
    const amt = input({ type: 'range', min: 0, max: 100, value: 50 });
    const br = input({ type: 'range', min: -100, max: 100, value: 0 }), co = input({ type: 'range', min: -100, max: 100, value: 0 }), sa = input({ type: 'range', min: -100, max: 100, value: 0 }), hue = input({ type: 'range', min: -180, max: 180, value: 0 });
    const c1 = input({ type: 'color', value: '#1b1464' }), c2 = input({ type: 'color', value: '#ffcc33' });
    imageTool(root, {
      controls: [field('Effect', eff), field('Effect strength', amt), field('Color 1', c1), field('Color 2', c2), field('Brightness', br), field('Contrast', co), field('Saturation', sa), field('Hue shift', hue),
        h('button', { class: 'btn sm', onclick: () => { [br, co, sa, hue].forEach(e => e.value = 0); amt.value = 50; eff.value = 'none'; root.dispatchEvent(new Event('change')); } }, 'Reset')],
      suffix: 'effect', format: 'image/jpeg',
      draw(img, c) {
        let w = img.naturalWidth, hh = img.naturalHeight; c.width = w; c.height = hh; const x = c.getContext('2d'); const k = amt.value / 100;
        if (eff.value === 'pixelate') { const s = Math.max(2, Math.round(2 + k * 40)); const sm = canvasOf(Math.ceil(w / s), Math.ceil(hh / s)); sm.getContext('2d').drawImage(img, 0, 0, sm.width, sm.height); x.imageSmoothingEnabled = false; x.drawImage(sm, 0, 0, w, hh); }
        else x.drawImage(img, 0, 0, w, hh);
        const id = x.getImageData(0, 0, w, hh); let d = id.data;
        const B = +br.value * 1.28, C = (259 * (+co.value * 1.28 + 255)) / (255 * (259 - +co.value * 1.28)), S = 1 + sa.value / 100, Hs = +hue.value;
        if (B || +co.value || +sa.value || Hs) for (let i = 0; i < d.length; i += 4) {
          let r = d[i], g = d[i + 1], b = d[i + 2];
          if (Hs || +sa.value) { const hsl = Color.rgbToHsl({ r, g, b }); ({ r, g, b } = Color.hslToRgb(((hsl.h + Hs) % 360 + 360) % 360, Math.min(100, hsl.s * S), hsl.l)); }
          d[i] = C * (r + B - 128) + 128; d[i + 1] = C * (g + B - 128) + 128; d[i + 2] = C * (b + B - 128) + 128;
        }
        const e = eff.value;
        if (EFFECTS[e]) EFFECTS[e](d, k, { c1: c1.value, c2: c2.value, w, hgt: hh });
        else if (e === 'sharpen') { const a = k * 2; d.set(convolve(d, w, hh, [0, -a, 0, -a, 1 + 4 * a, -a, 0, -a, 0])); }
        else if (e === 'emboss') { d.set(convolve(d, w, hh, [-2, -1, 0, -1, 1, 1, 0, 1, 2])); }
        else if (e === 'blur') { const r = Math.max(1, Math.round(k * 4)), n = (2 * r + 1) ** 2; for (let p = 0; p < 2; p++) d.set(convolve(d, w, hh, Array(n).fill(1 / n))); }
        else if (e === 'edges' || e === 'sketch') {
          EFFECTS.grayscale(d); const gx = convolve(d, w, hh, [-1, 0, 1, -2, 0, 2, -1, 0, 1]), gy = convolve(d, w, hh, [-1, -2, -1, 0, 0, 0, 1, 2, 1]);
          for (let i = 0; i < d.length; i += 4) { let v = Math.min(255, Math.hypot(gx[i], gy[i]) * (0.5 + k)); if (e === 'sketch') v = 255 - v; d[i] = d[i + 1] = d[i + 2] = v; }
        }
        x.putImageData(id, 0, 0);
      }
    });
  }
});

Kit.add({
  id: 'frame-corners', cat: 'images', icon: '🖼', name: 'Rounded Corners, Border & Frame',
  desc: 'Round corners, crop to a circle, add padding, border and shadow',
  render(root) {
    const rad = input({ type: 'range', min: 0, max: 50, value: 8 }), circle = check('Circle'), pad = input({ type: 'range', min: 0, max: 200, value: 0 }), bw = input({ type: 'range', min: 0, max: 60, value: 0 });
    const bc = input({ type: 'color', value: '#ffffff' }), bg = input({ type: 'color', value: '#eeeeee' }), transp = check('Transparent background', true), shadow = check('Drop shadow');
    imageTool(root, {
      controls: [field('Corner radius %', rad), circle, field('Padding', pad), field('Border width', bw), field('Border color', bc), field('Background', bg), transp, shadow], suffix: 'framed',
      draw(img, c) {
        let W = img.naturalWidth, H = img.naturalHeight; if (circle.checked) W = H = Math.min(W, H);
        const p = +pad.value + (shadow.checked ? 40 : 0), b = +bw.value; c.width = W + 2 * (p + b); c.height = H + 2 * (p + b);
        const x = c.getContext('2d'); if (!transp.checked) { x.fillStyle = bg.value; x.fillRect(0, 0, c.width, c.height); }
        const r = circle.checked ? W / 2 + b : Math.min(W, H) * rad.value / 100;
        const path = (X, Y, w, hh, rr) => { x.beginPath(); x.roundRect(X, Y, w, hh, Math.min(rr, w / 2, hh / 2)); };
        if (shadow.checked) { x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30; x.shadowOffsetY = 12; path(p, p, W + 2 * b, H + 2 * b, r); x.fillStyle = b ? bc.value : '#000'; x.fill(); x.restore(); }
        if (b) { path(p, p, W + 2 * b, H + 2 * b, r); x.fillStyle = bc.value; x.fill(); }
        x.save(); path(p + b, p + b, W, H, Math.max(0, r - b)); x.clip();
        const sx = (img.naturalWidth - W) / 2, sy = (img.naturalHeight - H) / 2; x.drawImage(img, sx, sy, W, H, p + b, p + b, W, H); x.restore();
      }
    });
  }
});

Kit.add({
  id: 'screenshot-studio', cat: 'images', icon: '💻', name: 'Screenshot Beautifier',
  desc: 'Frame screenshots in a window with gradient background and shadow',
  render(root) {
    const pad = input({ type: 'range', min: 0, max: 200, value: 70 }), rad = input({ type: 'range', min: 0, max: 40, value: 12 });
    const frame = select([['mac', 'macOS window'], ['win', 'Windows window'], ['browser', 'Browser window'], ['none', 'No frame']], 'mac');
    const bgs = { Sunset: ['#ff9a8b', '#ff6a88', '#ff99ac'], Ocean: ['#4facfe', '#00f2fe'], Grape: ['#a18cd1', '#fbc2eb'], Forest: ['#0ba360', '#3cba92'], Night: ['#232526', '#414345'], White: ['#ffffff', '#f2f2f2'] };
    const bg = select(Object.keys(bgs), 'Grape'), title = input({ value: 'example.com', style: { width: '160px' } }), dark = check('Dark frame');
    imageTool(root, {
      controls: [field('Frame', frame), field('Background', bg), field('Padding', pad), field('Radius', rad), field('Title / URL', title), dark], suffix: 'framed',
      draw(img, c) {
        const W = img.naturalWidth, H = img.naturalHeight, s = Math.max(1, W / 1200), p = +pad.value * s, bar = frame.value === 'none' ? 0 : (frame.value === 'browser' ? 44 : 34) * s, r = +rad.value * s;
        c.width = W + 2 * p; c.height = H + bar + 2 * p; const x = c.getContext('2d');
        const g = x.createLinearGradient(0, 0, c.width, c.height); const cols = bgs[bg.value]; cols.forEach((cc, i) => g.addColorStop(i / (cols.length - 1), cc)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
        x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 50 * s; x.shadowOffsetY = 20 * s; x.beginPath(); x.roundRect(p, p, W, H + bar, r); x.fillStyle = dark.checked ? '#2b2b30' : '#f3f3f5'; x.fill(); x.restore();
        x.save(); x.beginPath(); x.roundRect(p, p, W, H + bar, r); x.clip();
        x.fillStyle = dark.checked ? '#2b2b30' : '#ececef'; x.fillRect(p, p, W, bar);
        const tc = dark.checked ? '#bbb' : '#555';
        if (frame.value === 'mac' || frame.value === 'browser') ['#ff5f57', '#febc2e', '#28c840'].forEach((cc, i) => { x.fillStyle = cc; x.beginPath(); x.arc(p + (20 + i * 20) * s, p + bar / 2, 6 * s, 0, 7); x.fill(); });
        if (frame.value === 'win') { x.strokeStyle = tc; x.lineWidth = 1.5 * s; const yy = p + bar / 2; [[W - 110, '—'], [W - 70, '▢'], [W - 30, '✕']].forEach(([xx, t]) => { x.fillStyle = tc; x.font = `${13 * s}px sans-serif`; x.textAlign = 'center'; x.fillText(t, p + xx * s / s, yy + 5 * s); }); }
        if (frame.value === 'browser') { x.fillStyle = dark.checked ? '#1d1d21' : '#fff'; x.beginPath(); x.roundRect(p + 90 * s, p + 9 * s, W - 180 * s, bar - 18 * s, 8 * s); x.fill(); }
        if (bar && title.value) { x.fillStyle = tc; x.font = `${13 * s}px -apple-system, sans-serif`; x.textAlign = 'center'; x.fillText(title.value, p + W / 2, p + bar / 2 + 4.5 * s); }
        x.drawImage(img, p, p + bar); x.restore();
      }
    });
  }
});

Kit.add({
  id: 'color-extractor', cat: 'images', icon: '🎨', name: 'Color Palette from Image',
  desc: 'Pull the dominant colors out of a photo as a CSS-ready palette',
  render(root) {
    const n = num(8, { min: 2, max: 16, width: '70px' }), sw = h('div', { class: 'swatches' }), css = outputBox('CSS variables', 120);
    imageTool(root, {
      controls: [field('Colors', n)], suffix: 'palette',
      draw(img, c) {
        const w = img.naturalWidth, hh = img.naturalHeight; c.width = w; c.height = hh; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, hh);
        const sm = canvasOf(100, Math.max(1, Math.round(100 * hh / w))), y = sm.getContext('2d'); y.drawImage(img, 0, 0, sm.width, sm.height);
        const d = y.getImageData(0, 0, sm.width, sm.height).data, px = [];
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) px.push([d[i], d[i + 1], d[i + 2]]);
        const k = Math.min(16, Math.max(2, +n.value || 8));
        let cents = Array.from({ length: k }, (_, i) => px[Math.floor(i * px.length / k)] || [0, 0, 0]);
        let groups;
        for (let it = 0; it < 12; it++) {
          groups = cents.map(() => []);
          for (const p of px) { let bi = 0, bd = Infinity; cents.forEach((cc, i) => { const dd = (p[0] - cc[0]) ** 2 + (p[1] - cc[1]) ** 2 + (p[2] - cc[2]) ** 2; if (dd < bd) { bd = dd; bi = i; } }); groups[bi].push(p); }
          cents = groups.map((g, i) => g.length ? [0, 1, 2].map(j => g.reduce((s, p) => s + p[j], 0) / g.length) : cents[i]);
        }
        const res = cents.map((cc, i) => ({ hex: Color.hex({ r: cc[0], g: cc[1], b: cc[2] }), share: groups[i].length / px.length })).sort((a, b) => b.share - a.share);
        sw.replaceChildren(...res.map(r => swatch(r.hex, Math.round(r.share * 100) + '%')));
        css.value = ':root {\n' + res.map((r, i) => `  --palette-${i + 1}: ${r.hex};`).join('\n') + '\n}';
      }
    });
    root.querySelector('.panel').append(sw, css);
  }
});

Kit.add({
  id: 'watermark', cat: 'images', icon: '©', name: 'Image Watermark',
  desc: 'Stamp text once or tiled across an image',
  render(root) {
    const text = input({ value: '© My Name 2026', style: { width: '200px' } }), size = input({ type: 'range', min: 1, max: 20, value: 5 }), op = input({ type: 'range', min: 5, max: 100, value: 35 });
    const color = input({ type: 'color', value: '#ffffff' }), pos = select([['tile', 'Tiled diagonal'], ['center', 'Center'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right']], 'tile');
    imageTool(root, {
      controls: [field('Text', text), field('Size', size), field('Opacity', op), field('Color', color), field('Position', pos)], suffix: 'watermarked', format: 'image/jpeg',
      draw(img, c) {
        c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const fs = Math.max(10, c.width * size.value / 100); x.font = `bold ${fs}px sans-serif`; x.fillStyle = color.value; x.globalAlpha = op.value / 100;
        x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = fs / 8; const m = fs * .6, tw = x.measureText(text.value).width;
        if (pos.value === 'tile') { x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(-Math.PI / 6); const D = Math.hypot(c.width, c.height); for (let yy = -D; yy < D; yy += fs * 3) for (let xx = -D; xx < D; xx += tw + fs * 2) x.fillText(text.value, xx + ((yy / (fs * 3)) % 2 ? (tw + fs * 2) / 2 : 0), yy); x.restore(); }
        else { x.textBaseline = 'middle'; const p = { center: [(c.width - tw) / 2, c.height / 2], br: [c.width - tw - m, c.height - m], bl: [m, c.height - m], tr: [c.width - tw - m, m + fs / 2] }[pos.value]; x.fillText(text.value, ...p); }
        x.globalAlpha = 1;
      }
    });
  }
});

Kit.add({
  id: 'meme-generator', cat: 'images', icon: '😂', name: 'Meme & Caption Maker',
  desc: 'Classic top and bottom text, or a clean caption bar',
  render(root) {
    const top = input({ value: 'WHEN THE TOOL', style: { width: '220px' } }), bot = input({ value: 'RUNS 100% OFFLINE', style: { width: '220px' } });
    const style = select([['meme', 'Classic meme'], ['caption', 'Caption bar above'], ['captionb', 'Caption bar below']], 'meme'), size = input({ type: 'range', min: 4, max: 16, value: 9 });
    imageTool(root, {
      controls: [field('Top text', top), field('Bottom text', bot), field('Style', style), field('Font size', size)], suffix: 'meme', format: 'image/jpeg',
      draw(img, c) {
        const W = img.naturalWidth, H = img.naturalHeight, fs = Math.max(14, W * size.value / 100);
        const wrap = (x, t, maxW) => { const words = t.split(' '), lines = []; let l = ''; for (const w of words) { const tt = l ? l + ' ' + w : w; if (x.measureText(tt).width > maxW && l) { lines.push(l); l = w; } else l = tt; } if (l) lines.push(l); return lines; };
        if (style.value === 'meme') {
          c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
          x.font = `900 ${fs}px Impact, "Arial Black", sans-serif`; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = fs / 8; x.lineJoin = 'round';
          const draw = (t, fromBottom) => { const ls = wrap(x, t.toUpperCase(), W * .92); ls.forEach((l, i) => { const yy = fromBottom ? H - fs * .3 - (ls.length - 1 - i) * fs : fs * 1.05 + i * fs; x.strokeText(l, W / 2, yy); x.fillText(l, W / 2, yy); }); };
          draw(top.value, false); draw(bot.value, true);
        } else {
          const t = [top.value, bot.value].filter(Boolean).join(' '), tmp = canvasOf(1, 1).getContext('2d'); tmp.font = `600 ${fs * .6}px -apple-system, sans-serif`;
          const ls = wrap(tmp, t, W * .9), barH = ls.length * fs * .8 + fs * .8;
          c.width = W; c.height = H + barH; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, c.height);
          const above = style.value === 'caption'; x.drawImage(img, 0, above ? barH : 0);
          x.font = tmp.font; x.fillStyle = '#111'; x.textAlign = 'left'; ls.forEach((l, i) => x.fillText(l, W * .05, (above ? 0 : H) + fs * .4 + (i + 1) * fs * .8 - fs * .15));
        }
      }
    });
  }
});

Kit.add({
  id: 'remove-background', cat: 'images', icon: '🪄', name: 'Remove Solid Background',
  desc: 'Make white, green-screen or any plain background transparent',
  render(root) {
    const key = input({ type: 'color', value: '#ffffff' }), tol = input({ type: 'range', min: 0, max: 200, value: 40 }), feather = input({ type: 'range', min: 0, max: 100, value: 20 });
    const mode = select([['all', 'All matching pixels'], ['edges', 'Only connected to the edges']], 'all'), auto = h('button', { class: 'btn sm' }, 'Pick corner color');
    const t = imageTool(root, {
      controls: [field('Background color', key), auto, field('Tolerance', tol), field('Feather', feather), field('Mode', mode), h('span', { class: 'muted' }, 'Tip: click the preview to sample a color.')], suffix: 'transparent', sample: false,
      draw(img, c) {
        c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const id = x.getImageData(0, 0, c.width, c.height), d = id.data, k = Color.parse(key.value), T = +tol.value, F = +feather.value, W = c.width, H = c.height;
        const dist = i => Math.sqrt((d[i] - k.r) ** 2 + (d[i + 1] - k.g) ** 2 + (d[i + 2] - k.b) ** 2);
        const apply = i => { const dd = dist(i); if (dd <= T) d[i + 3] = 0; else if (dd <= T + F) d[i + 3] = Math.min(d[i + 3], 255 * (dd - T) / F); };
        if (mode.value === 'all') for (let i = 0; i < d.length; i += 4) apply(i);
        else {
          const seen = new Uint8Array(W * H), st = [];
          for (let xx = 0; xx < W; xx++) st.push(xx, (H - 1) * W + xx); for (let yy = 0; yy < H; yy++) st.push(yy * W, yy * W + W - 1);
          while (st.length) { const p = st.pop(); if (seen[p]) continue; seen[p] = 1; const i = p * 4; if (dist(i) > T + F) continue; apply(i); const px = p % W, py = (p / W) | 0; if (px > 0) st.push(p - 1); if (px < W - 1) st.push(p + 1); if (py > 0) st.push(p - W); if (py < H - 1) st.push(p + W); }
        }
        x.putImageData(id, 0, 0);
      },
      after(img, c, redraw) {
        const sample = (sx, sy) => { const tmp = canvasOf(img.naturalWidth, img.naturalHeight).getContext('2d'); tmp.drawImage(img, 0, 0); const p = tmp.getImageData(sx, sy, 1, 1).data; key.value = Color.hex({ r: p[0], g: p[1], b: p[2] }); redraw(); };
        auto.onclick = () => sample(0, 0);
        c.onclick = e => { const b = c.getBoundingClientRect(); sample(Math.floor((e.clientX - b.left) * c.width / b.width), Math.floor((e.clientY - b.top) * c.height / b.height)); };
        sample(0, 0);
      }
    });
  }
});

Kit.add({
  id: 'redact-image', cat: 'images', icon: '🙈', name: 'Blur, Pixelate & Redact',
  desc: 'Hide faces, names and numbers by dragging over them',
  render(root) {
    const mode = select([['pixel', 'Pixelate'], ['blur', 'Blur'], ['black', 'Black box']], 'pixel'), strength = input({ type: 'range', min: 4, max: 60, value: 16 });
    let regions = [], live = null;
    const t = imageTool(root, {
      controls: [field('Style', mode), field('Strength', strength), h('button', { class: 'btn sm', onclick: () => { regions.pop(); t.redraw(); } }, 'Undo'), h('button', { class: 'btn sm', onclick: () => { regions = []; t.redraw(); } }, 'Clear'), h('span', { class: 'muted' }, 'Drag over areas to hide them.')], suffix: 'redacted', format: 'image/jpeg',
      draw(img, c) {
        c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        for (const r of [...regions, ...(live ? [live] : [])]) {
          const R = { x: Math.round(r.x), y: Math.round(r.y), w: Math.max(1, Math.round(r.w)), h: Math.max(1, Math.round(r.h)) };
          if (r.mode === 'black') { x.fillStyle = '#000'; x.fillRect(R.x, R.y, R.w, R.h); }
          else if (r.mode === 'pixel') { const s = r.s, sm = canvasOf(Math.max(1, Math.ceil(R.w / s)), Math.max(1, Math.ceil(R.h / s))); sm.getContext('2d').drawImage(c, R.x, R.y, R.w, R.h, 0, 0, sm.width, sm.height); x.imageSmoothingEnabled = false; x.drawImage(sm, R.x, R.y, R.w, R.h); x.imageSmoothingEnabled = true; }
          else { const sm = canvasOf(Math.max(1, Math.ceil(R.w / r.s * 2)), Math.max(1, Math.ceil(R.h / r.s * 2))); sm.getContext('2d').drawImage(c, R.x, R.y, R.w, R.h, 0, 0, sm.width, sm.height); x.imageSmoothingQuality = 'high'; x.drawImage(sm, R.x, R.y, R.w, R.h); }
        }
      },
      after(img, c, redraw) { regions = []; rectSelector(c, (r, done) => { const reg = { ...r, mode: mode.value, s: +strength.value }; if (done) { regions.push(reg); live = null; } else live = reg; redraw(); }); }
    });
  }
});

Kit.add({
  id: 'image-combiner', cat: 'images', icon: '🧱', name: 'Combine & Stitch Images',
  desc: 'Join images side by side, stacked, or in a grid',
  render(root) {
    let imgs = [];
    const layout = select([['v', 'Vertical stack'], ['h', 'Side by side'], ['g', 'Grid']], 'v'), cols = num(3, { min: 1, width: '70px' }), gap = input({ type: 'range', min: 0, max: 60, value: 10 }), bg = input({ type: 'color', value: '#ffffff' }), match = check('Match sizes', true);
    const cv = h('canvas', { class: 'preview-img' }), thumbs = h('div', { class: 'thumbs' });
    const exp = exportBar(() => imgs.length && cv, () => 'combined');
    const draw = () => {
      if (!imgs.length) return; const g = +gap.value;
      if (layout.value === 'v') { const W = match.checked ? Math.min(...imgs.map(i => i.naturalWidth)) : Math.max(...imgs.map(i => i.naturalWidth)); const sz = imgs.map(i => match.checked ? [W, i.naturalHeight * W / i.naturalWidth] : [i.naturalWidth, i.naturalHeight]); cv.width = W; cv.height = sz.reduce((s, z) => s + z[1], 0) + g * (imgs.length - 1); const x = cv.getContext('2d'); x.fillStyle = bg.value; x.fillRect(0, 0, cv.width, cv.height); let y = 0; imgs.forEach((im, i) => { x.drawImage(im, 0, y, ...sz[i]); y += sz[i][1] + g; }); }
      else if (layout.value === 'h') { const H = match.checked ? Math.min(...imgs.map(i => i.naturalHeight)) : Math.max(...imgs.map(i => i.naturalHeight)); const sz = imgs.map(i => match.checked ? [i.naturalWidth * H / i.naturalHeight, H] : [i.naturalWidth, i.naturalHeight]); cv.height = H; cv.width = sz.reduce((s, z) => s + z[0], 0) + g * (imgs.length - 1); const x = cv.getContext('2d'); x.fillStyle = bg.value; x.fillRect(0, 0, cv.width, cv.height); let xx = 0; imgs.forEach((im, i) => { x.drawImage(im, xx, 0, ...sz[i]); xx += sz[i][0] + g; }); }
      else { const C = Math.max(1, +cols.value), R = Math.ceil(imgs.length / C), cell = Math.min(800, Math.min(...imgs.map(i => Math.min(i.naturalWidth, i.naturalHeight)))); cv.width = C * cell + (C + 1) * g; cv.height = R * cell + (R + 1) * g; const x = cv.getContext('2d'); x.fillStyle = bg.value; x.fillRect(0, 0, cv.width, cv.height); imgs.forEach((im, i) => { const s = Math.min(im.naturalWidth, im.naturalHeight); x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, g + (i % C) * (cell + g), g + Math.floor(i / C) * (cell + g), cell, cell); }); }
      exp.measure();
    };
    const drawThumbs = () => thumbs.replaceChildren(...imgs.map((im, i) => h('div', { class: 'thumb' }, h('img', { src: im.src }), h('div', { class: 'row', style: { justifyContent: 'center', gap: '2px' } },
      h('button', { class: 'btn sm', onclick: () => { if (i) { [imgs[i - 1], imgs[i]] = [imgs[i], imgs[i - 1]]; drawThumbs(); draw(); } } }, '◀'), h('button', { class: 'btn sm', onclick: () => { imgs.splice(i, 1); drawThumbs(); draw(); } }, '✕'), h('button', { class: 'btn sm', onclick: () => { if (i < imgs.length - 1) { [imgs[i + 1], imgs[i]] = [imgs[i], imgs[i + 1]]; drawThumbs(); draw(); } } }, '▶')))));
    root.append(h('div', { class: 'panel stack' }, dropZone(async fs => { for (const f of fs) imgs.push(await loadImage(f)); drawThumbs(); draw(); }, { accept: 'image/*', multiple: true, label: 'Drop several images (you can add more later)' }),
      thumbs, h('div', { class: 'row' }, field('Layout', layout), field('Grid columns', cols), field('Gap', gap), field('Background', bg), match), cv, exp));
    root.addEventListener('input', e => { if (e.target.type !== 'file') draw(); }); root.addEventListener('change', e => { if (e.target.type !== 'file') draw(); });
  }
});

Kit.add({
  id: 'image-splitter', cat: 'images', icon: '🔲', name: 'Image Splitter (Grid)',
  desc: 'Cut an image into a grid of tiles, e.g. for Instagram',
  render(root) {
    const rows = num(1, { min: 1, max: 10, width: '70px' }), cols = num(3, { min: 1, max: 10, width: '70px' }), tiles = h('div', { class: 'thumbs' });
    let tileCanvases = [];
    const t = imageTool(root, {
      controls: [field('Rows', rows), field('Columns', cols), h('button', { class: 'btn primary', onclick: async () => { for (const [i, c] of tileCanvases.entries()) { download(await canvasBlob(c), `tile-${i + 1}.png`); await new Promise(r => setTimeout(r, 250)); } } }, 'Download all tiles')], suffix: 'full',
      draw(img, c) {
        c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const R = Math.max(1, +rows.value), C = Math.max(1, +cols.value), tw = c.width / C, th = c.height / R;
        x.strokeStyle = '#fff'; x.lineWidth = Math.max(2, c.width / 300); for (let i = 1; i < C; i++) { x.beginPath(); x.moveTo(i * tw, 0); x.lineTo(i * tw, c.height); x.stroke(); } for (let i = 1; i < R; i++) { x.beginPath(); x.moveTo(0, i * th); x.lineTo(c.width, i * th); x.stroke(); }
        tileCanvases = []; for (let r = 0; r < R; r++) for (let cc = 0; cc < C; cc++) { const tc = canvasOf(Math.round(tw), Math.round(th)); tc.getContext('2d').drawImage(img, cc * tw, r * th, tw, th, 0, 0, tc.width, tc.height); tileCanvases.push(tc); }
        tiles.replaceChildren(...tileCanvases.map((tc, i) => h('div', { class: 'thumb' }, h('img', { src: tc.toDataURL(), onclick: async () => download(await canvasBlob(tc), `tile-${i + 1}.png`), style: { cursor: 'pointer' } }), `#${i + 1}`)));
      }
    });
    root.querySelector('.panel').append(tiles);
  }
});

Kit.add({
  id: 'placeholder-image', cat: 'images', icon: '⬜', name: 'Placeholder Image Generator',
  desc: 'Dummy images of any size as PNG, JPEG, WebP or SVG',
  render(root) {
    const w = num(1200), hh = num(630), bg = input({ type: 'color', value: '#d9d6f5' }), fg = input({ type: 'color', value: '#4a3fb5' }), txt = input({ placeholder: 'Default: W × H', style: { width: '180px' } });
    const cv = h('canvas', { class: 'preview-img' }), exp = exportBar(() => cv, () => `placeholder-${w.value}x${hh.value}`);
    const label = () => txt.value || `${w.value} × ${hh.value}`;
    const draw = () => { cv.width = Math.min(8000, Math.max(1, +w.value)); cv.height = Math.min(8000, Math.max(1, +hh.value)); const x = cv.getContext('2d'); x.fillStyle = bg.value; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = fg.value; x.font = `600 ${Math.max(10, Math.min(cv.width / label().length * 1.4, cv.height / 4))}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label(), cv.width / 2, cv.height / 2); exp.measure(); };
    const svg = () => `<svg xmlns="http://www.w3.org/2000/svg" width="${w.value}" height="${hh.value}" viewBox="0 0 ${w.value} ${hh.value}"><rect width="100%" height="100%" fill="${bg.value}"/><text x="50%" y="50%" fill="${fg.value}" font-family="sans-serif" font-size="${Math.round(Math.min(w.value / label().length * 1.4, hh.value / 4))}" text-anchor="middle" dominant-baseline="middle">${esc(label())}</text></svg>`;
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Width', w), field('Height', hh), field('Background', bg), field('Text color', fg), field('Text', txt),
      h('div', { class: 'row' }, [[1200, 630, 'OG'], [1080, 1080, 'Square'], [1920, 1080, 'HD'], [1080, 1920, 'Story'], [300, 250, 'Ad']].map(([a, b, n]) => h('button', { class: 'btn sm', onclick: () => { w.value = a; hh.value = b; draw(); } }, n)))),
      cv, exp, h('div', { class: 'row' }, copyBtn(svg, 'Copy SVG'), h('button', { class: 'btn sm', onclick: () => download(svg(), `placeholder-${w.value}x${hh.value}.svg`, 'image/svg+xml') }, 'Download SVG'), copyBtn(() => 'data:image/svg+xml,' + encodeURIComponent(svg()), 'Copy SVG data URI'))));
    root.addEventListener('input', debounce(draw, 50)); draw();
  }
});

Kit.add({
  id: 'image-ascii', cat: 'images', icon: '🔤', name: 'Image to ASCII Art',
  desc: 'Turn a picture into text art',
  render(root) {
    const width = num(100, { min: 20, max: 300, width: '80px' }), set = select([['@%#*+=-:. ', 'Classic'], ['█▓▒░ ', 'Blocks'], ['$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^`\'. ', 'Detailed'], ['10 ', 'Binary']], '@%#*+=-:. '), inv = check('Invert (for dark backgrounds)');
    const out = outputBox('ASCII art', 360); out.ta.style.fontSize = '7px'; out.ta.style.lineHeight = '1'; out.ta.style.whiteSpace = 'pre'; out.ta.wrap = 'off';
    imageTool(root, {
      controls: [field('Width (characters)', width), field('Character set', set), inv], suffix: 'ascii',
      draw(img, c) {
        const w = img.naturalWidth, hh = img.naturalHeight; c.width = w; c.height = hh; c.getContext('2d').drawImage(img, 0, 0, w, hh);
        const cw = Math.min(300, Math.max(20, +width.value)), ch = Math.round(cw * img.naturalHeight / img.naturalWidth * .5), sm = canvasOf(cw, ch), x = sm.getContext('2d'); x.drawImage(img, 0, 0, cw, ch);
        const d = x.getImageData(0, 0, cw, ch).data; let chars = set.value; if (inv.checked) chars = [...chars].reverse().join(''); let s = '';
        for (let y = 0; y < ch; y++) { for (let xx = 0; xx < cw; xx++) { const i = (y * cw + xx) * 4, v = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255 * (d[i + 3] / 255) + (1 - d[i + 3] / 255); s += chars[Math.min(chars.length - 1, Math.floor(v * chars.length))]; } s += '\n'; }
        out.value = s;
      }
    });
    root.querySelector('.panel').append(out);
  }
});

/** Build an .ico file containing PNG images. */
async function buildIco(canvases) {
  const pngs = await Promise.all(canvases.map(async c => new Uint8Array(await (await canvasBlob(c, 'image/png')).arrayBuffer())));
  const head = 6 + 16 * pngs.length, total = head + pngs.reduce((s, p) => s + p.length, 0), buf = new Uint8Array(total), dv = new DataView(buf.buffer);
  dv.setUint16(2, 1, true); dv.setUint16(4, pngs.length, true); let off = head;
  pngs.forEach((p, i) => { const e = 6 + 16 * i, s = canvases[i].width; buf[e] = s >= 256 ? 0 : s; buf[e + 1] = s >= 256 ? 0 : s; dv.setUint16(e + 4, 1, true); dv.setUint16(e + 6, 32, true); dv.setUint32(e + 8, p.length, true); dv.setUint32(e + 12, off, true); buf.set(p, off); off += p.length; });
  return new Blob([buf], { type: 'image/x-icon' });
}
Kit.add({
  id: 'favicon-generator', cat: 'images', icon: '⭐', name: 'Favicon Generator',
  desc: 'favicon.ico, PNG icons and Apple touch icon from an image, letter or emoji',
  render(root) {
    let src = null;
    const text = input({ value: 'P', style: { width: '80px', fontSize: '18px' } }), bg = input({ type: 'color', value: '#5b4bdb' }), fg = input({ type: 'color', value: '#ffffff' });
    const shape = select([['round', 'Rounded square'], ['circle', 'Circle'], ['square', 'Square'], ['none', 'No background']], 'round');
    const prev = h('div', { class: 'row', style: { alignItems: 'flex-end' } }), html = outputBox('HTML to add in <head>', 110);
    const render = size => {
      const c = canvasOf(size, size), x = c.getContext('2d');
      if (shape.value !== 'none') { x.fillStyle = bg.value; x.beginPath(); if (shape.value === 'circle') x.arc(size / 2, size / 2, size / 2, 0, 7); else x.roundRect(0, 0, size, size, shape.value === 'round' ? size * .22 : 0); x.fill(); }
      if (src) { const p = shape.value === 'none' ? 0 : size * .1, s = Math.min((size - 2 * p) / src.naturalWidth, (size - 2 * p) / src.naturalHeight); x.drawImage(src, (size - src.naturalWidth * s) / 2, (size - src.naturalHeight * s) / 2, src.naturalWidth * s, src.naturalHeight * s); }
      else { x.fillStyle = fg.value; x.font = `700 ${size * (text.value.length > 1 ? .45 : .62)}px -apple-system, "Segoe UI Emoji", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text.value, size / 2, size * .54); }
      return c;
    };
    const draw = () => { prev.replaceChildren(...[16, 32, 48, 64, 180].map(s => h('div', { class: 'thumb', style: { width: 'auto' } }, (() => { const c = render(s); c.style.width = Math.max(32, Math.min(s, 96)) + 'px'; c.style.imageRendering = s < 48 ? 'pixelated' : 'auto'; return c; })(), `${s}px`))); };
    html.value = '<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">';
    root.append(h('div', { class: 'panel stack' },
      h('div', { class: 'row' }, field('Letter / emoji', text), field('Background', bg), field('Text color', fg), field('Shape', shape)),
      dropZone(async ([f]) => { src = await loadImage(f); draw(); }, { accept: 'image/*', label: '…or drop a logo image (optional)' }),
      h('button', { class: 'btn sm', style: { alignSelf: 'flex-start' }, onclick: () => { src = null; draw(); } }, 'Use letter instead of image'), prev,
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: async () => download(await buildIco([16, 32, 48].map(render)), 'favicon.ico') }, '⬇ favicon.ico'),
        ...[[16, 'favicon-16x16.png'], [32, 'favicon-32x32.png'], [180, 'apple-touch-icon.png'], [192, 'android-chrome-192x192.png'], [512, 'android-chrome-512x512.png']].map(([s, n]) => h('button', { class: 'btn sm', onclick: async () => download(await canvasBlob(render(s)), n) }, n)),
        h('button', { class: 'btn sm', onclick: () => download(JSON.stringify({ name: 'My App', short_name: 'App', icons: [{ src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }, { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' }], theme_color: bg.value, background_color: '#ffffff', display: 'standalone' }, null, 2), 'site.webmanifest', 'application/json') }, 'site.webmanifest')),
      html));
    root.addEventListener('input', debounce(draw, 40)); root.addEventListener('change', draw); draw();
  }
});

Kit.add({
  id: 'image-info', cat: 'images', icon: 'ℹ️', name: 'Image Info & Metadata Remover',
  desc: 'Dimensions, aspect ratio, megapixels, EXIF presence; save a clean copy',
  render(root) {
    const out = h('div', { class: 'stack' });
    root.append(h('div', { class: 'panel stack' }, dropZone(async ([f]) => {
      const img = await loadImage(f), buf = new Uint8Array(await readBuf(f)), W = img.naturalWidth, H = img.naturalHeight, g = (a, b) => b ? g(b, a % b) : a, d = g(W, H);
      const s = String.fromCharCode(...buf.subarray(0, Math.min(buf.length, 65536)));
      const meta = [s.includes('Exif') && 'EXIF', s.includes('http://ns.adobe.com/xap') && 'XMP', /GPS/.test(s) && 'possible GPS tags', s.includes('ICC_PROFILE') && 'ICC color profile', s.includes('iTXt') || s.includes('tEXt') ? 'PNG text chunks' : null].filter(Boolean);
      const rows = [['File', f.name], ['Type', f.type || 'unknown'], ['Size', fmtBytes(f.size)], ['Dimensions', `${W} × ${H} px`], ['Aspect ratio', `${W / d}:${H / d} (${(W / H).toFixed(3)})`], ['Megapixels', (W * H / 1e6).toFixed(2) + ' MP'], ['Last modified', new Date(f.lastModified).toLocaleString()], ['Embedded metadata', meta.length ? meta.join(', ') : 'none found']];
      const c = canvasOf(W, H); c.getContext('2d').drawImage(img, 0, 0);
      const type = ['image/jpeg', 'image/webp'].includes(f.type) ? f.type : 'image/png';
      out.replaceChildren(h('img', { src: img.src, class: 'preview-img', style: { maxHeight: '260px' } }), h('table', { class: 't' }, rows.map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v)))),
        h('button', { class: 'btn primary', style: { alignSelf: 'flex-start' }, onclick: async () => download(await canvasBlob(c, type, .95), `${baseName(f.name)}-clean.${extFor(type)}`) }, 'Download copy without metadata'));
    }, { accept: 'image/*' }), out));
  }
});
