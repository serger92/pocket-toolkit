/* PDF tools, part 2: pages to images, compression, form filling, redaction. Uses pdfJs/openPdf from tools-docs.js. */

/** Drop zone + file info + messages shared by the tools below. onOpen(pdf, bytes, file) */
function pdfPicker(onOpen, { editing = false } = {}) {
  const info = h('div', { class: 'muted' }), warn = h('div', { class: 'err' }); let turn = 0, last = null;
  const zone = dropZone(async ([f]) => {
    const me = ++turn; warn.textContent = ''; info.textContent = 'Loading…';
    try {
      const bytes = new Uint8Array(await readBuf(f)), pdf = await openPdf(bytes); if (me !== turn) return pdf.destroy();
      last?.destroy(); last = pdf; info.textContent = `${f.name} · ${fmtBytes(f.size)} · ${pdf.numPages} pages`;
      if (editing && new TextDecoder('latin1').decode(bytes).includes('/ByteRange')) warn.textContent = '⚠ This PDF already carries a certified digital signature. Changing it will make that signature invalid.';
      await onOpen(pdf, bytes, f);
    } catch (e) { if (me === turn) { info.textContent = ''; warn.textContent = e.message; } }
  }, { accept: 'application/pdf,.pdf', label: 'Drop a PDF here or click to choose' });
  return { nodes: [zone, info, warn], warn };
}
const pdfEditError = e => /encrypted/i.test(e.message) ? 'This PDF is protected against changes, so it cannot be edited here.' : e.message;
const progressRow = () => { const bar = h('progress', { max: 1, value: 0, class: 'ocr-bar' }), box = h('div', { hidden: true }, bar); return { box, set: v => { box.hidden = v == null; bar.value = v ?? 0; } }; };

/* ---------- PDF to images ---------- */
Kit.add({
  id: 'pdf-to-images', cat: 'pdf', icon: '🖼️', name: 'PDF to Images',
  desc: 'Save each page as a PNG or JPEG, at the resolution you choose',
  render(root) {
    let pdf = null, file = null;
    const fmt = select([['image/jpeg', 'JPEG'], ['image/png', 'PNG']], 'image/jpeg'), dpi = select([['96', '96 DPI'], ['150', '150 DPI'], ['200', '200 DPI'], ['300', '300 DPI']], '150'), range = input({ placeholder: 'All pages', style: { width: '160px' } }), err = h('div', { class: 'err' }), pv = h('div'), bar = progressRow();
    const p = pdfPicker(async (d, b, f) => { pdf = d; file = f; err.textContent = ''; work.hidden = false; const pg = await d.getPage(1), c = await pdfPageCanvas(pg, 260 / pg.getViewport({ scale: 1 }).width); c.className = 'pdf-thumb'; pv.replaceChildren(c); });
    const btn = h('button', { class: 'btn primary dl' }, '⬇ Download images');
    btn.onclick = async () => {
      if (!pdf) return toast('Add a PDF first'); err.textContent = ''; btn.disabled = true;
      try {
        const pages = range.value.trim() ? [...new Set(parseRanges(range.value, pdf.numPages))] : [...Array(pdf.numPages).keys()], ext = extFor(fmt.value), out = [], w = String(pdf.numPages).length; bar.set(0);
        for (const [i, n] of pages.entries()) {
          const pg = await pdf.getPage(n + 1), v = pg.getViewport({ scale: 1 }), c = await pdfPageCanvas(pg, Math.min(+dpi.value / 72, 12000 / Math.max(v.width, v.height))), data = await canvasBlob(c, fmt.value, .92); c.width = 0;
          if (!data) throw new Error('This page is too large for that resolution'); out.push({ name: `${baseName(file.name)}-${String(n + 1).padStart(w, '0')}.${ext}`, data }); bar.set((i + 1) / pages.length);
        }
        if (out.length === 1) await download(out[0].data, out[0].name); else await download(await makeZip(out), `${baseName(file.name)}-images.zip`);
      } catch (e) { err.textContent = e.message; } finally { bar.set(null); btn.disabled = false; }
    };
    const work = h('div', { class: 'stack', hidden: true }, h('div', { class: 'row' }, field('Format', fmt), field('Resolution', dpi), field('Pages', range)), h('div', { class: 'row' }, btn), bar.box, err, pv);
    root.append(h('div', { class: 'panel stack' }, p.nodes, work, h('div', { class: 'muted' }, 'Several pages are saved together in a ZIP. 150 DPI suits screens, 300 DPI suits printing.')));
  }
});

/* ---------- Compress PDF ---------- */
/**
 * Re-encodes the pictures inside a PDF as smaller JPEGs. Text, fonts, links and layout are untouched.
 * Pictures it does not fully understand (CMYK, indexed, masks…) are left alone.
 */
async function compressPdf(bytes, { max, q }, onStep) {
  const L = await pdfLib(), doc = await L.PDFDocument.load(bytes, { updateMetadata: false }), N = s => L.PDFName.of(s), ctx = doc.context;
  const get = (d, k) => { const v = d.get(N(k)); return v instanceof L.PDFRef ? ctx.lookup(v) : v; }, int = (d, k) => get(d, k)?.asNumber?.() ?? 0;
  const imgs = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof L.PDFRawStream && get(o.dict, 'Subtype') === N('Image'));
  const masks = new Set(imgs.flatMap(([, o]) => ['SMask', 'Mask'].map(k => o.dict.get(N(k)))).filter(r => r instanceof L.PDFRef).map(String));
  const channels = cs => {
    if (cs === N('DeviceRGB')) return 3; if (cs === N('DeviceGray')) return 1;
    if (cs instanceof L.PDFArray) { const t = cs.lookup(0); if (t === N('ICCBased')) return int(cs.lookup(1).dict, 'N'); if (t === N('CalRGB')) return 3; if (t === N('CalGray')) return 1; }
    return 0;
  };
  const inflate = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const unpredict = (d, w, hh, n) => { // PNG row filters
    const row = w * n, out = new Uint8Array(row * hh); if (d.length < (row + 1) * hh) throw new Error('short');
    for (let y = 0; y < hh; y++) {
      const t = d[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
      for (let x = 0; x < row; x++) { const a = x >= n ? out[o + x - n] : 0, b = y ? out[o + x - row] : 0, c = x >= n && y ? out[o + x - row - n] : 0; let p = 0; if (t === 1) p = a; else if (t === 2) p = b; else if (t === 3) p = (a + b) >> 1; else if (t === 4) { const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } out[o + x] = d[s + x] + p; }
    }
    return out;
  };
  let changed = 0;
  for (const [i, [ref, o]] of imgs.entries()) {
    onStep?.((i + 1) / imgs.length); const d = o.dict;
    try {
      if (masks.has(String(ref)) || d.has(N('ImageMask')) || d.has(N('Decode')) || get(d, 'Mask') instanceof L.PDFArray) continue;
      let f = get(d, 'Filter'); if (f instanceof L.PDFArray) { if (f.size() !== 1) continue; f = f.lookup(0); }
      const w = int(d, 'Width'), hh = int(d, 'Height'), n = channels(get(d, 'ColorSpace')); if ((n !== 1 && n !== 3) || w * hh < 10000) continue;
      let src;
      if (f === N('DCTDecode')) src = await createImageBitmap(new Blob([o.contents], { type: 'image/jpeg' }), { imageOrientation: 'none', colorSpaceConversion: 'none' });
      else if (f === N('FlateDecode') && int(d, 'BitsPerComponent') === 8) {
        let parms = get(d, 'DecodeParms'); if (parms instanceof L.PDFArray) parms = parms.lookup(0); const pr = parms?.get ? int(parms, 'Predictor') || 1 : 1; if (pr !== 1 && pr < 10) continue;
        let raw = await inflate(o.contents); if (pr >= 10) raw = unpredict(raw, w, hh, n); if (raw.length < w * hh * n) continue;
        const im = new ImageData(w, hh); for (let p = 0, k = 0; p < im.data.length; p += 4, k += n) { im.data[p] = raw[k]; im.data[p + 1] = raw[k + (n > 1 ? 1 : 0)]; im.data[p + 2] = raw[k + (n > 1 ? 2 : 0)]; im.data[p + 3] = 255; }
        src = canvasOf(w, hh); src.getContext('2d').putImageData(im, 0, 0);
      } else continue;
      const k = Math.min(1, max / Math.max(src.width, src.height)), c = canvasOf(Math.max(1, Math.round(src.width * k)), Math.max(1, Math.round(src.height * k))), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); src.close?.();
      const jpg = new Uint8Array(await (await canvasBlob(c, 'image/jpeg', q)).arrayBuffer()); if (jpg.length > o.contents.length * .92) continue;
      const nd = d.clone(ctx); nd.set(N('Width'), L.PDFNumber.of(c.width)); nd.set(N('Height'), L.PDFNumber.of(c.height)); nd.set(N('BitsPerComponent'), L.PDFNumber.of(8)); nd.set(N('Filter'), N('DCTDecode')); nd.delete(N('DecodeParms')); nd.set(N('Length'), L.PDFNumber.of(jpg.length)); if (n === 1) nd.set(N('ColorSpace'), N('DeviceRGB'));
      ctx.assign(ref, L.PDFRawStream.of(nd, jpg)); changed++;
    } catch { /* unreadable picture: keep the original */ }
  }
  return { bytes: await doc.save(), images: imgs.length, changed };
}
Kit.add({
  id: 'compress-pdf', cat: 'pdf', icon: '🗜️', name: 'Compress PDF',
  desc: 'Make a PDF lighter by reducing its pictures; text stays sharp and selectable',
  render(root) {
    let bytes = null, file = null, res = null, turn = 0;
    const level = select([['light', 'Light: near original quality'], ['mid', 'Medium: good for email'], ['strong', 'Strong: smallest file']], 'mid'), LV = { light: { max: 2600, q: .82 }, mid: { max: 1700, q: .68 }, strong: { max: 1100, q: .5 } };
    const bar = progressRow(), err = h('div', { class: 'err' }), out = h('div', { class: 'stack' });
    const go = async () => {
      if (!bytes) return; const me = ++turn; err.textContent = ''; out.replaceChildren(); bar.set(0);
      try {
        const r = await compressPdf(bytes, LV[level.value], v => me === turn && bar.set(v)); if (me !== turn) return;
        if (r.bytes.length >= bytes.length * .98) { out.replaceChildren(h('div', {}, r.images ? 'This PDF is already compact: nothing worth saving at this level.' : 'This PDF has no pictures to reduce, so it cannot get much smaller.')); return; }
        res = r.bytes; out.replaceChildren(h('div', { style: { fontSize: '20px', fontWeight: 700 } }, `${fmtBytes(bytes.length)} → ${fmtBytes(res.length)} (−${Math.round((1 - res.length / bytes.length) * 100)} %)`), h('div', { class: 'row' }, h('button', { class: 'btn primary dl', onclick: () => download(pdfBlob(res), `${baseName(file.name)}-compressed.pdf`) }, '⬇ Download compressed PDF')));
      } catch (e) { if (me === turn) err.textContent = pdfEditError(e); } finally { if (me === turn) bar.set(null); }
    };
    level.onchange = go;
    const p = pdfPicker((d, b, f) => { bytes = b; file = f; return go(); }, { editing: true });
    root.append(h('div', { class: 'panel stack' }, p.nodes, h('div', { class: 'row' }, field('Compression', level)), bar.box, err, out, h('div', { class: 'muted' }, 'Works best on scans and PDFs full of photos. Check the result before you delete the original.')));
  }
});

/* ---------- Fill PDF form ---------- */
Kit.add({
  id: 'fill-pdf', cat: 'pdf', icon: '📝', name: 'Fill PDF Form',
  desc: 'Type into the fields of a PDF form, tick its boxes and save it',
  render(root) {
    let bytes = null, file = null, edits = new Map(), ro = null;
    const pages = h('div', { class: 'stack' }), err = h('div', { class: 'err' }), note = h('div'), lock = check('Lock the answers (they can no longer be edited)');
    const work = h('div', { class: 'stack', hidden: true }, h('div', { class: 'row' }, h('button', { class: 'btn primary dl', onclick: () => save() }, '⬇ Download filled PDF'), lock), err, pages);
    const control = a => {
      const name = a.fieldName, base = { 'aria-label': a.alternativeText || name, title: a.alternativeText || null };
      if (a.fieldType === 'Tx') {
        const el = a.multiLine ? h('textarea', { ...base, spellcheck: 'false' }) : h('input', { ...base, type: a.password ? 'password' : 'text' }); el.value = edits.get(name)?.v ?? a.fieldValue ?? ''; if (a.maxLen) el.maxLength = a.maxLen; if (a.textAlignment) el.style.textAlign = ['left', 'center', 'right'][a.textAlignment];
        el.oninput = () => { edits.set(name, { kind: 'text', v: el.value }); same(el, name); }; return el;
      }
      if (a.fieldType === 'Btn' && (a.checkBox || a.radioButton)) {
        const on = a.radioButton ? a.buttonValue : a.exportValue, el = h('input', { ...base, type: a.radioButton ? 'radio' : 'checkbox', name: 'pdf-' + name, checked: a.fieldValue === on }); el.dataset.on = on;
        el.onchange = () => { edits.set(name, { kind: 'button', v: el.checked ? on : 'Off' }); if (!a.radioButton) same(el, name); }; return el;
      }
      if (a.fieldType === 'Ch') {
        const cur = [a.fieldValue].flat(), el = h('select', { ...base, multiple: a.multiSelect || null }, a.combo ? h('option', { value: '' }, '') : null, a.options.map(o => h('option', { value: o.displayValue, selected: cur.includes(o.exportValue) || cur.includes(o.displayValue) }, o.displayValue))); if (!a.combo && !a.multiSelect) el.size = Math.max(2, a.options.length);
        el.onchange = () => { edits.set(name, { kind: 'choice', v: [...el.selectedOptions].map(o => o.value).filter(Boolean) }); same(el, name); }; return el;
      }
      return null;
    };
    /* A field can appear in several places: keep them equal. */
    const same = (el, name) => pages.querySelectorAll('[data-field]').forEach(x => { if (x === el || x.dataset.field !== name) return; if (x.type === 'checkbox') x.checked = el.checked && x.dataset.on === el.dataset.on; else if (x.type !== 'radio') x.value = el.value; });
    const p = pdfPicker(async (pdf, b, f) => {
      bytes = b; file = f; edits = new Map(); err.textContent = note.textContent = ''; pages.replaceChildren(); work.hidden = true; ro?.disconnect(); ro = new ResizeObserver(es => es.forEach(e => e.target.style.setProperty('--s', e.contentRect.width / +e.target.dataset.w))); let count = 0; const L = await pdfJs();
      for (let n = 1; n <= pdf.numPages; n++) {
        const pg = await pdf.getPage(n), v = pg.getViewport({ scale: 1 }), all = await pg.getAnnotations(), k = Math.min(2.5, 1640 / v.width), vp = pg.getViewport({ scale: k }), cv = canvasOf(Math.round(vp.width), Math.round(vp.height)); if (bytes !== b) return;
        await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp, annotationMode: L.AnnotationMode.ENABLE_FORMS }).promise; if (bytes !== b) return; cv.className = 'sign-canvas';
        const layer = h('div', { class: 'sign-layer no-tr' }), sheet = h('div', { class: 'sign-sheet', 'data-w': v.width }, cv, layer);
        for (const a of all) {
          if (a.subtype !== 'Widget' || a.hidden || a.readOnly || !a.fieldName) continue; const el = control(a); if (!el) continue; count++; // locked fields are already drawn on the page
          const r = v.convertToViewportRectangle(a.rect), x = Math.min(r[0], r[2]), y = Math.min(r[1], r[3]), w = Math.abs(r[2] - r[0]), hh = Math.abs(r[3] - r[1]), set = a.defaultAppearanceData?.fontSize, fs = a.multiLine ? (set && set <= 16 ? set : 12) : Math.min(set || 12, hh * .8);
          el.dataset.field = a.fieldName; el.classList.add('pdf-field'); Object.assign(el.style, { left: x / v.width * 100 + '%', top: y / v.height * 100 + '%', width: w / v.width * 100 + '%', height: hh / v.height * 100 + '%', fontSize: `calc(var(--s, 1) * ${fs}px)` }); layer.append(el);
        }
        pages.append(sheet); ro.observe(sheet);
      }
      work.hidden = !count; if (!count) note.textContent = 'This PDF has no fields to fill. Use the Sign PDF tool to place text on it.';
    }, { editing: true });
    async function save() {
      if (!bytes) return toast('Add a PDF first'); err.textContent = '';
      try {
        const L = await pdfLib(), doc = await L.PDFDocument.load(bytes, { updateMetadata: false }), form = doc.getForm(), N = s => L.PDFName.of(s), missed = [];
        for (const [name, { kind, v }] of edits) {
          const fl = form.getFieldMaybe(name); if (!fl) { missed.push(name); continue; }
          if (kind === 'text') { if (fl.isMultiline() && +(fl.acroField.getDefaultAppearance()?.match(/([\d.]+)\s+Tf/)?.[1] ?? 0) > 16) fl.setFontSize(12); fl.setText(v || undefined); }
          else if (kind === 'choice') v.length ? fl.select(v) : fl.clear();
          else { const val = N(v); fl.acroField.dict.set(N('V'), val); for (const w of fl.acroField.getWidgets()) w.setAppearanceState(w.getOnValue() === val ? val : N('Off')); }
        }
        let out, plain = false;
        try { if (lock.checked) form.flatten(); out = await doc.save(); }
        catch (e) { // letters outside the built-in font: let the PDF reader draw them
          if (!/WinAnsi|cannot encode/i.test(e.message)) throw e;
          if (lock.checked) throw new Error('Some letters are not in the PDF’s built-in font. Untick “Lock the answers” and try again.');
          form.acroForm.dict.set(N('NeedAppearances'), L.PDFBool.True); out = await doc.save({ updateFieldAppearances: false }); plain = true;
        }
        if (missed.length) err.textContent = 'Some fields could not be filled. Check the saved file.'; else if (plain) toast('Saved: open it in a PDF reader to check the letters');
        await download(pdfBlob(out), `${baseName(file.name)}-filled.pdf`);
      } catch (e) { err.textContent = pdfEditError(e); }
    }
    root.append(h('div', { class: 'panel stack' }, p.nodes, note, work, h('div', { class: 'muted' }, 'Your answers stay on this device and are gone when you leave this page, so save the PDF first.')));
  }
});

/* ---------- Redact PDF ---------- */
const REDACT_FIND = {
  email: () => /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  iban: () => /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g,
  phone: () => /(?:\+\d{1,3}|\b0)[\d .()-]{7,17}\d/g,
};
/** Boxes (fractions of the page) around every match of re in the page's text. */
async function pdfFind(page, re, ok = () => true) {
  const v = page.getViewport({ scale: 1 }), items = (await page.getTextContent()).items, m = canvasOf(1, 1).getContext('2d'), boxes = []; m.font = '20px Helvetica,Arial,sans-serif'; let s = ''; const at = [];
  for (const i of items) { at.push([s.length, i]); s += i.str + (i.hasEOL ? '\n' : ''); }
  for (const hit of s.matchAll(re)) {
    if (!hit[0].trim() || !ok(hit[0])) continue; const a = hit.index, b = a + hit[0].length;
    for (const [o, i] of at) {
      const x = Math.max(a, o) - o, y = Math.min(b, o + i.str.length) - o; if (x >= y || !i.width) continue;
      const full = m.measureText(i.str).width || 1, f0 = m.measureText(i.str.slice(0, x)).width / full, f1 = m.measureText(i.str.slice(0, y)).width / full, [ta, tb, tc, td, e, f] = i.transform, hw = Math.hypot(ta, tb) || 1, hv = Math.hypot(tc, td) || 1, size = hv, ux = ta / hw, uy = tb / hw, px = tc / hv, py = td / hv, pad = size * .22;
      const pts = [[f0 * i.width - pad, -.28], [f1 * i.width + pad, -.28], [f0 * i.width - pad, 1], [f1 * i.width + pad, 1]].map(([l, up]) => v.convertToViewportPoint(e + ux * l + px * up * size, f + uy * l + py * up * size)), xs = pts.map(p => p[0] / v.width), ys = pts.map(p => p[1] / v.height), x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys));
      boxes.push({ x: x0, y: y0, w: Math.min(1, Math.max(...xs)) - x0, h: Math.min(1, Math.max(...ys)) - y0 });
    }
  }
  return boxes;
}
Kit.add({
  id: 'redact-pdf', cat: 'pdf', icon: '⬛', name: 'Redact PDF',
  desc: 'Black out names, IBANs or addresses so they are really gone, not just covered',
  render(root) {
    let pdf = null, file = null, cur = 0, boxes = [], task = 0;
    const err = h('div', { class: 'err' }), bar = progressRow(), pageNo = h('span', { class: 'mono' }), cv = h('canvas', { class: 'sign-canvas' }), layer = h('div', { class: 'sign-layer redact' }), sheet = h('div', { class: 'sign-sheet' }, cv, layer), total = h('span', { class: 'mono' });
    const draw = () => { total.textContent = String(boxes.length); layer.replaceChildren(...boxes.filter(b => b.page === cur).map(b => h('button', { class: 'redact-box', 'aria-label': 'Remove this black box', title: 'Remove this black box', style: { left: b.x * 100 + '%', top: b.y * 100 + '%', width: b.w * 100 + '%', height: b.h * 100 + '%' }, onclick: () => { boxes = boxes.filter(x => x !== b); draw(); } }, '✕'))); };
    const show = async n => { cur = Math.max(0, Math.min(pdf.numPages - 1, n)); const me = ++task; pageNo.textContent = `${cur + 1} / ${pdf.numPages}`; const pg = await pdf.getPage(cur + 1), c = await pdfPageCanvas(pg, Math.min(3, 1640 / pg.getViewport({ scale: 1 }).width)); if (me !== task) return; cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); draw(); };
    layer.addEventListener('pointerdown', e => {
      if (e.target !== layer || !pdf) return; e.preventDefault(); layer.setPointerCapture(e.pointerId); const r = layer.getBoundingClientRect(), pt = v => [Math.max(0, Math.min(1, (v.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (v.clientY - r.top) / r.height))], [sx, sy] = pt(e), b = { page: cur, x: sx, y: sy, w: 0, h: 0 }, ghost = h('div', { class: 'redact-box' }); layer.append(ghost);
      const mv = v => { const [x, y] = pt(v); b.x = Math.min(sx, x); b.y = Math.min(sy, y); b.w = Math.abs(x - sx); b.h = Math.abs(y - sy); Object.assign(ghost.style, { left: b.x * 100 + '%', top: b.y * 100 + '%', width: b.w * 100 + '%', height: b.h * 100 + '%' }); };
      const up = v => { ['pointermove', 'pointerup', 'pointercancel'].forEach(k => layer.removeEventListener(k, k === 'pointermove' ? mv : up)); if (v.type === 'pointerup' && b.w * r.width > 4 && b.h * r.height > 4) boxes.push(b); draw(); };
      layer.addEventListener('pointermove', mv); layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
    });
    const mark = async (re, ok) => {
      if (!pdf) return toast('Add a PDF first'); const doc = pdf; let n = 0, first = null, words = false; err.textContent = '';
      for (let p = 0; p < doc.numPages; p++) {
        const pg = await doc.getPage(p + 1), found = await pdfFind(pg, re(), ok); words ||= (await pg.getTextContent()).items.some(i => i.str.trim()); if (doc !== pdf) return;
        for (const b of found) if (!boxes.some(x => x.page === p && Math.abs(x.x - b.x) < .002 && Math.abs(x.y - b.y) < .002 && Math.abs(x.w - b.w) < .002)) { boxes.push({ ...b, page: p }); n++; first ??= p; }
      }
      if (!words) err.textContent = 'This PDF is a scan: its text cannot be searched. Draw the boxes by hand.'; else toast(n ? UITr.trStr('Black boxes added') + ' : ' + n : 'Nothing new found');
      if (first != null && first !== cur) await show(first); else draw();
    };
    const word = input({ placeholder: 'Name, address…', style: { width: '220px' } }), findWord = () => { const q = word.value.trim(); if (!q) return toast('Type the text to black out'); return mark(() => new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gi')); }; word.onkeydown = e => { if (e.key === 'Enter') findWord(); };
    const save = async () => {
      if (!pdf) return toast('Add a PDF first'); if (!boxes.length) return toast('Black out something first'); err.textContent = ''; bar.set(0); saveBtn.disabled = true;
      try {
        /* A new file made of page pictures: nothing of the original (text, layers, attachments, properties) is copied. */
        const L = await pdfLib(), out = await L.PDFDocument.create();
        for (let p = 0; p < pdf.numPages; p++) {
          const pg = await pdf.getPage(p + 1), v = pg.getViewport({ scale: 1 }), c = await pdfPageCanvas(pg, Math.min(200 / 72, 5000 / Math.max(v.width, v.height))), x = c.getContext('2d'); x.fillStyle = '#000';
          for (const b of boxes) if (b.page === p) { const x0 = Math.floor(b.x * c.width), y0 = Math.floor(b.y * c.height); x.fillRect(x0, y0, Math.ceil((b.x + b.w) * c.width) - x0, Math.ceil((b.y + b.h) * c.height) - y0); }
          const im = await out.embedJpg(await (await canvasBlob(c, 'image/jpeg', .86)).arrayBuffer()); c.width = 0; out.addPage([v.width, v.height]).drawImage(im, { x: 0, y: 0, width: v.width, height: v.height }); bar.set((p + 1) / pdf.numPages);
        }
        await download(pdfBlob(await out.save()), `${baseName(file.name)}-redacted.pdf`);
      } catch (e) { err.textContent = e.message; } finally { bar.set(null); saveBtn.disabled = false; }
    };
    const saveBtn = h('button', { class: 'btn primary dl', onclick: save }, '⬇ Download redacted PDF');
    const p = pdfPicker(async (d, b, f) => { pdf = d; file = f; boxes = []; err.textContent = ''; work.hidden = false; await show(0); });
    const digits = s => { const n = s.replace(/\D/g, '').length; return n >= 9 && n <= 15; };
    const work = h('div', { class: 'stack', hidden: true },
      h('div', { class: 'row' }, field('Text to black out', word), h('button', { class: 'btn', onclick: findWord }, 'Find everywhere'), h('button', { class: 'btn sm', onclick: () => mark(REDACT_FIND.email) }, 'Emails'), h('button', { class: 'btn sm', onclick: () => mark(REDACT_FIND.phone, digits) }, 'Phone numbers'), h('button', { class: 'btn sm', onclick: () => mark(REDACT_FIND.iban) }, 'IBANs')),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', 'aria-label': 'Previous page', onclick: () => show(cur - 1) }, '←'), pageNo, h('button', { class: 'btn sm', 'aria-label': 'Next page', onclick: () => show(cur + 1) }, '→'), h('span', { class: 'muted' }, 'Black boxes'), total, h('button', { class: 'btn sm', onclick: () => { boxes = []; draw(); } }, 'Remove all'), saveBtn),
      bar.box, err, h('div', { class: 'muted' }, 'Drag on the page to black out an area. Click a box to remove it. Check every page: the search can miss text in pictures or split across lines.'), sheet);
    root.append(h('div', { class: 'panel stack' }, p.nodes, work, h('div', { class: 'muted' }, 'Every page is saved as a picture, so the hidden text cannot be copied or recovered. The text of the whole PDF is no longer selectable; the OCR tool can read it again.')));
  }
});
