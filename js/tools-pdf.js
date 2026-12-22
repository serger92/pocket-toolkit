/* PDF tools — powered by pdf-lib, loaded on first use and run entirely in the browser. */
const PDFLIB_URL = LIB + 'pdf-lib.js';
const pdfLib = () => loadScript(PDFLIB_URL, 'PDFLib');

function parseRanges(spec, n) {
  const out = [];
  for (let part of spec.split(',').map(s => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
    if (m) { const a = m[1] ? +m[1] : 1, b = m[2] ? +m[2] : n; if (a < 1 || b > n || a > b) throw new Error(`Range "${part}" is outside 1–${n}`); for (let i = a; i <= b; i++) out.push(i - 1); }
    else if (/^\d+$/.test(part)) { const v = +part; if (v < 1 || v > n) throw new Error(`Page ${v} is outside 1–${n}`); out.push(v - 1); }
    else if (/^(odd|even)$/i.test(part)) { for (let i = /odd/i.test(part) ? 0 : 1; i < n; i += 2) out.push(i); }
    else throw new Error(`Can't read "${part}". Use e.g. 1-3, 5, 8-, odd, even`);
  }
  return out;
}
const pdfBlob = bytes => new Blob([bytes], { type: 'application/pdf' });

/**
 * Scaffold for single-PDF tools: drop a PDF, show info, run an action.
 * action(doc, PDFLib, file) -> Promise<Uint8Array | {bytes, name} | Array<{bytes,name}>>
 */
function pdfTool(root, { controls = [], action, button = 'Apply & download', suffix = 'edited', onLoad }) {
  let file = null, doc = null;
  const info = h('div', { class: 'muted' }), err = h('div', { class: 'err' }), status = h('div', { class: 'ok' });
  const btn = h('button', { class: 'btn primary', disabled: true }, button);
  btn.onclick = async () => {
    err.textContent = ''; status.textContent = 'Working…'; btn.disabled = true;
    try {
      const L = await pdfLib(); const fresh = await L.PDFDocument.load(await readBuf(file), { ignoreEncryption: true });
      let r = await action(fresh, L, file); if (!Array.isArray(r)) r = [r];
      for (const [i, x] of r.entries()) { const bytes = x.bytes || x; download(pdfBlob(bytes), x.name || `${baseName(file.name)}-${suffix}.pdf`); if (r.length > 1) await new Promise(z => setTimeout(z, 300)); }
      status.textContent = `✓ Done (${r.length} file${r.length > 1 ? 's' : ''})`;
    } catch (e) { status.textContent = ''; err.textContent = e.message; }
    btn.disabled = false;
  };
  root.append(h('div', { class: 'panel stack' }, dropZone(async ([f]) => {
    err.textContent = ''; status.textContent = 'Loading…';
    try {
      const L = await pdfLib(); file = f; doc = await L.PDFDocument.load(await readBuf(f), { ignoreEncryption: true });
      const p = doc.getPage(0).getSize();
      info.textContent = `${f.name} · ${fmtBytes(f.size)} · ${doc.getPageCount()} pages · first page ${Math.round(p.width)}×${Math.round(p.height)} pt${doc.isEncrypted ? ' · encrypted (output may not open)' : ''}`;
      btn.disabled = false; status.textContent = ''; onLoad?.(doc);
    } catch (e) { status.textContent = ''; err.textContent = e.message; }
  }, { accept: 'application/pdf,.pdf', label: 'Drop a PDF here or click to choose' }), info, h('div', { class: 'row' }, controls), h('div', { class: 'row' }, btn), status, err,
    h('div', { class: 'muted' }, 'Processed locally with pdf-lib; your PDF is never uploaded.')));
  return { get doc() { return doc; } };
}

Kit.add({
  id: 'merge-pdf', cat: 'pdf', icon: '📚', name: 'Merge PDF',
  desc: 'Combine multiple PDFs in any order',
  render(root) {
    let files = [];
    const list = h('div', { class: 'list-items' }), err = h('div', { class: 'err' }), status = h('div', { class: 'ok' });
    const draw = () => list.replaceChildren(...files.map((f, i) => h('div', {}, h('span', {}, `${i + 1}. ${f.name} · ${fmtBytes(f.size)}`), h('span', {},
      h('button', { class: 'btn sm', onclick: () => { if (i) { [files[i - 1], files[i]] = [files[i], files[i - 1]]; draw(); } } }, '↑'), ' ',
      h('button', { class: 'btn sm', onclick: () => { if (i < files.length - 1) { [files[i + 1], files[i]] = [files[i], files[i + 1]]; draw(); } } }, '↓'), ' ',
      h('button', { class: 'btn sm', onclick: () => { files.splice(i, 1); draw(); } }, '✕')))));
    const merge = async () => {
      err.textContent = ''; status.textContent = 'Merging…';
      try {
        const L = await pdfLib(), out = await L.PDFDocument.create();
        for (const f of files) { const d = await L.PDFDocument.load(await readBuf(f), { ignoreEncryption: true }); (await out.copyPages(d, d.getPageIndices())).forEach(p => out.addPage(p)); }
        download(pdfBlob(await out.save()), 'merged.pdf'); status.textContent = `✓ Merged ${files.length} files, ${out.getPageCount()} pages`;
      } catch (e) { status.textContent = ''; err.textContent = e.message; }
    };
    root.append(h('div', { class: 'panel stack' }, dropZone(fs => { files.push(...fs.filter(f => /pdf/i.test(f.type) || /\.pdf$/i.test(f.name))); draw(); }, { accept: 'application/pdf,.pdf', multiple: true, label: 'Drop PDFs here (add as many as you like)' }),
      list, h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => files.length > 1 ? merge() : toast('Add at least 2 PDFs') }, 'Merge & download'), h('button', { class: 'btn', onclick: () => { files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); draw(); } }, 'Sort by name')), status, err));
  }
});

Kit.add({
  id: 'split-pdf', cat: 'pdf', icon: '✂️', name: 'Split & Extract Pages',
  desc: 'Extract page ranges into one PDF, or split every page / every N pages',
  render(root) {
    const ranges = input({ value: '1-2', style: { width: '200px' } }), mode = select([['ranges', 'Extract ranges into one PDF'], ['each', 'Every page as its own PDF'], ['everyN', 'Split every N pages'], ['groups', 'One PDF per comma group']], 'ranges'), n = num(2, { min: 1, width: '70px' });
    pdfTool(root, {
      controls: [field('Mode', mode), field('Pages (e.g. 1-3, 5, 8-, odd)', ranges), field('N', n)], button: 'Split & download', suffix: 'extract',
      async action(doc, L, f) {
        const total = doc.getPageCount(), make = async idx => { const o = await L.PDFDocument.create(); (await o.copyPages(doc, idx)).forEach(p => o.addPage(p)); return o.save(); }, b = baseName(f.name);
        if (mode.value === 'ranges') return { bytes: await make(parseRanges(ranges.value, total)), name: `${b}-pages-${ranges.value.replace(/[^\w-]+/g, '_')}.pdf` };
        if (mode.value === 'each') return Promise.all(doc.getPageIndices().map(async i => ({ bytes: await make([i]), name: `${b}-page-${i + 1}.pdf` })));
        if (mode.value === 'groups') return Promise.all(ranges.value.split(',').filter(s => s.trim()).map(async (g, i) => ({ bytes: await make(parseRanges(g, total)), name: `${b}-part-${i + 1}.pdf` })));
        const N = Math.max(1, +n.value), out = []; for (let i = 0; i < total; i += N) out.push({ bytes: await make(Array.from({ length: Math.min(N, total - i) }, (_, k) => i + k)), name: `${b}-${i + 1}-${Math.min(i + N, total)}.pdf` }); return out;
      }
    });
  }
});

Kit.add({
  id: 'organize-pdf', cat: 'pdf', icon: '🗂️', name: 'Organize Pages',
  desc: 'Delete, reorder, reverse, duplicate or keep odd/even pages',
  render(root) {
    const op = select([['delete', 'Delete pages'], ['order', 'Reorder (give the new order)'], ['reverse', 'Reverse page order'], ['duplicate', 'Duplicate pages'], ['blank', 'Insert blank page after']], 'delete');
    const pages = input({ value: '2', style: { width: '220px' } });
    pdfTool(root, {
      controls: [field('Operation', op), field('Pages (e.g. 3,1,2 or 2-4, odd)', pages)], suffix: 'organized',
      async action(doc, L) {
        const n = doc.getPageCount(), out = await L.PDFDocument.create(); let idx;
        if (op.value === 'delete') { const del = new Set(parseRanges(pages.value, n)); idx = doc.getPageIndices().filter(i => !del.has(i)); if (!idx.length) throw new Error('That would delete every page'); }
        else if (op.value === 'order') { idx = parseRanges(pages.value, n); }
        else if (op.value === 'reverse') idx = doc.getPageIndices().reverse();
        else if (op.value === 'duplicate') { const d = new Set(parseRanges(pages.value, n)); idx = doc.getPageIndices().flatMap(i => d.has(i) ? [i, i] : [i]); }
        else { const b = new Set(parseRanges(pages.value, n)); const copied = await out.copyPages(doc, doc.getPageIndices()); copied.forEach((p, i) => { out.addPage(p); if (b.has(i)) { const { width, height } = p.getSize(); out.addPage([width, height]); } }); return out.save(); }
        (await out.copyPages(doc, idx)).forEach(p => out.addPage(p));
        return out.save();
      }
    });
  }
});

Kit.add({
  id: 'rotate-pdf', cat: 'pdf', icon: '🔃', name: 'Rotate Pages',
  desc: 'Turn individual pages or the whole document',
  render(root) {
    const deg = select([['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise']], '90'), pages = input({ value: '1-', style: { width: '160px' } });
    pdfTool(root, {
      controls: [field('Rotation', deg), field('Pages (1- = all)', pages)], suffix: 'rotated',
      async action(doc, L) { for (const i of parseRanges(pages.value, doc.getPageCount())) { const p = doc.getPage(i); p.setRotation(L.degrees((p.getRotation().angle + +deg.value) % 360)); } return doc.save(); }
    });
  }
});

Kit.add({
  id: 'page-numbers-pdf', cat: 'pdf', icon: '#️⃣', name: 'Add Page Numbers / Bates',
  desc: 'Number pages with your format and position, or legal Bates numbering',
  render(root) {
    const fmt = input({ value: 'Page {n} of {total}', style: { width: '200px' } }), pos = select([['bc', 'Bottom center'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tc', 'Top center'], ['tr', 'Top right'], ['tl', 'Top left']], 'bc');
    const size = num(10, { width: '70px' }), start = num(1, { width: '70px' }), skip = check('Skip first page'), pad = num(0, { width: '70px' });
    pdfTool(root, {
      controls: [field('Format ({n}, {total})', fmt), field('Position', pos), field('Font size', size), field('Start at', start), field('Zero-pad digits (Bates: 6)', pad), skip,
        h('button', { class: 'btn sm', onclick: () => { fmt.value = 'ACME-{n}'; pad.value = 6; pos.value = 'br'; } }, 'Bates preset')], suffix: 'numbered',
      async action(doc, L) {
        const font = await doc.embedFont(L.StandardFonts.Helvetica), pgs = doc.getPages(), total = pgs.length, fs = +size.value || 10;
        pgs.forEach((p, i) => {
          if (skip.checked && i === 0) return;
          const n = String(i + +start.value - (skip.checked ? 1 : 0)).padStart(+pad.value || 0, '0');
          const t = fmt.value.replace(/\{n\}/g, n).replace(/\{total\}/g, total), { width, height } = p.getSize(), tw = font.widthOfTextAtSize(t, fs), m = 28;
          const x = pos.value[1] === 'c' ? (width - tw) / 2 : pos.value[1] === 'r' ? width - tw - m : m, y = pos.value[0] === 'b' ? m - fs / 2 : height - m;
          p.drawText(t, { x, y, size: fs, font, color: L.rgb(.2, .2, .2) });
        });
        return doc.save();
      }
    });
  }
});

Kit.add({
  id: 'watermark-pdf', cat: 'pdf', icon: '💧', name: 'Watermark PDF',
  desc: 'Stamp text diagonally across every page',
  render(root) {
    const text = input({ value: 'CONFIDENTIAL', style: { width: '200px' } }), size = num(60, { width: '70px' }), op = input({ type: 'range', min: 5, max: 100, value: 20 }), color = input({ type: 'color', value: '#c43b3b' }), diag = check('Diagonal', true);
    pdfTool(root, {
      controls: [field('Text', text), field('Font size', size), field('Opacity', op), field('Color', color), diag], suffix: 'watermarked',
      async action(doc, L) {
        const font = await doc.embedFont(L.StandardFonts.HelveticaBold), c = Color.parse(color.value), fs = +size.value || 60;
        for (const p of doc.getPages()) {
          const { width, height } = p.getSize(), tw = font.widthOfTextAtSize(text.value, fs), a = diag.checked ? Math.atan2(height, width) : 0;
          p.drawText(text.value, { x: width / 2 - Math.cos(a) * tw / 2 + Math.sin(a) * fs / 3, y: height / 2 - Math.sin(a) * tw / 2 - Math.cos(a) * fs / 3, size: fs, font, color: L.rgb(c.r / 255, c.g / 255, c.b / 255), opacity: op.value / 100, rotate: L.radians(a) });
        }
        return doc.save();
      }
    });
  }
});

Kit.add({
  id: 'metadata-pdf', cat: 'pdf', icon: '🏷️', name: 'PDF Metadata Editor',
  desc: 'View, edit or strip title, author, subject, keywords and producer',
  render(root) {
    const f = { title: input({ style: { width: '220px' } }), author: input({ style: { width: '180px' } }), subject: input({ style: { width: '180px' } }), keywords: input({ style: { width: '220px' } }), creator: input({ style: { width: '160px' } }), producer: input({ style: { width: '160px' } }) };
    const strip = check('Remove all metadata instead');
    pdfTool(root, {
      controls: [...Object.entries(f).map(([k, el]) => field(k[0].toUpperCase() + k.slice(1), el)), strip], suffix: 'metadata',
      onLoad(doc) { f.title.value = doc.getTitle() || ''; f.author.value = doc.getAuthor() || ''; f.subject.value = doc.getSubject() || ''; f.keywords.value = doc.getKeywords() || ''; f.creator.value = doc.getCreator() || ''; f.producer.value = doc.getProducer() || ''; },
      async action(doc) {
        if (strip.checked) { doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]); doc.setCreator(''); doc.setProducer(''); return doc.save({ updateFieldAppearances: false }); }
        doc.setTitle(f.title.value); doc.setAuthor(f.author.value); doc.setSubject(f.subject.value); doc.setKeywords(f.keywords.value.split(/[,;]\s*/).filter(Boolean)); doc.setCreator(f.creator.value); doc.setProducer(f.producer.value); doc.setModificationDate(new Date());
        return doc.save();
      }
    });
  }
});

Kit.add({
  id: 'images-to-pdf', cat: 'pdf', icon: '🖼️', name: 'Images to PDF',
  desc: 'Combine JPG, PNG or WebP images into a single PDF',
  render(root) {
    let files = [];
    const size = select([['fit', 'Page = image size'], ['a4', 'A4'], ['letter', 'US Letter']], 'a4'), orient = select([['auto', 'Auto orientation'], ['p', 'Portrait'], ['l', 'Landscape']], 'auto'), margin = num(24, { width: '70px' });
    const thumbs = h('div', { class: 'thumbs' }), status = h('div', { class: 'ok' }), err = h('div', { class: 'err' });
    const draw = () => thumbs.replaceChildren(...files.map((f, i) => h('div', { class: 'thumb' }, h('img', { src: URL.createObjectURL(f) }), h('div', {}, h('button', { class: 'btn sm', onclick: () => { if (i) { [files[i - 1], files[i]] = [files[i], files[i - 1]]; draw(); } } }, '◀'), h('button', { class: 'btn sm', onclick: () => { files.splice(i, 1); draw(); } }, '✕')))));
    const make = async () => {
      err.textContent = ''; status.textContent = 'Building PDF…';
      try {
        const L = await pdfLib(), doc = await L.PDFDocument.create();
        for (const f of files) {
          let embedded;
          if (f.type === 'image/jpeg') embedded = await doc.embedJpg(await readBuf(f));
          else if (f.type === 'image/png') embedded = await doc.embedPng(await readBuf(f));
          else { const img = await loadImage(f), c = canvasOf(img.naturalWidth, img.naturalHeight), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0); embedded = await doc.embedJpg(await (await canvasBlob(c, 'image/jpeg', .92)).arrayBuffer()); }
          const iw = embedded.width, ih = embedded.height;
          if (size.value === 'fit') { doc.addPage([iw, ih]).drawImage(embedded, { x: 0, y: 0, width: iw, height: ih }); continue; }
          let [pw, ph] = size.value === 'a4' ? [595.28, 841.89] : [612, 792];
          if (orient.value === 'l' || (orient.value === 'auto' && iw > ih)) [pw, ph] = [ph, pw];
          const m = +margin.value || 0, s = Math.min((pw - 2 * m) / iw, (ph - 2 * m) / ih), w = iw * s, hh = ih * s;
          doc.addPage([pw, ph]).drawImage(embedded, { x: (pw - w) / 2, y: (ph - hh) / 2, width: w, height: hh });
        }
        download(pdfBlob(await doc.save()), 'images.pdf'); status.textContent = `✓ ${files.length} page PDF created`;
      } catch (e) { status.textContent = ''; err.textContent = e.message; }
    };
    root.append(h('div', { class: 'panel stack' }, dropZone(fs => { files.push(...fs.filter(f => f.type.startsWith('image/'))); draw(); }, { accept: 'image/*', multiple: true, label: 'Drop images (in page order)' }), thumbs,
      h('div', { class: 'row' }, field('Page size', size), field('Orientation', orient), field('Margin (pt)', margin), h('button', { class: 'btn primary', onclick: () => files.length ? make() : toast('Add some images first') }, 'Create PDF')), status, err));
  }
});

Kit.add({
  id: 'text-to-pdf', cat: 'pdf', icon: '📃', name: 'Text / Markdown to PDF',
  desc: 'Turn plain text into a clean, paginated PDF',
  render(root) {
    const ta = textarea({ class: 'prose', value: 'My document\n\nThis plain text becomes a paginated PDF with wrapped lines, margins and page numbers.\n\nEverything happens in your browser.', style: { minHeight: '260px' } });
    const fs = num(11, { width: '70px' }), font = select([['Helvetica', 'Helvetica'], ['TimesRoman', 'Times'], ['Courier', 'Courier']], 'Helvetica'), size = select([['a4', 'A4'], ['letter', 'US Letter']], 'a4'), nums = check('Page numbers', true), firstBold = check('First line as title', true);
    const status = h('div', { class: 'muted' });
    const make = async () => {
      const L = await pdfLib(), doc = await L.PDFDocument.create(), F = await doc.embedFont(L.StandardFonts[font.value]), FB = await doc.embedFont(L.StandardFonts[font.value === 'TimesRoman' ? 'TimesRomanBold' : font.value + 'Bold']);
      const [pw, ph] = size.value === 'a4' ? [595.28, 841.89] : [612, 792], m = 64, s = +fs.value || 11, lh = s * 1.45, maxW = pw - 2 * m;
      const clean = t => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\t/g, '    ').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
      let page = doc.addPage([pw, ph]), y = ph - m, replaced = 0;
      const lines = ta.value.split('\n');
      lines.forEach((raw, li) => {
        const isTitle = firstBold.checked && li === 0, f = isTitle ? FB : F, sz = isTitle ? s * 1.6 : s, t = clean(raw); if (t !== raw) replaced++;
        const words = t.split(' '); let line = ''; const out = [];
        for (const w of words) { const tt = line ? line + ' ' + w : w; if (f.widthOfTextAtSize(tt, sz) > maxW && line) { out.push(line); line = w; } else line = tt; }
        out.push(line);
        for (const l of out) { if (y < m + lh) { page = doc.addPage([pw, ph]); y = ph - m; } page.drawText(l, { x: m, y, size: sz, font: f }); y -= isTitle ? sz * 1.5 : lh; }
      });
      if (nums.checked) doc.getPages().forEach((p, i, a) => { const t = `${i + 1} / ${a.length}`; p.drawText(t, { x: (pw - F.widthOfTextAtSize(t, 9)) / 2, y: 30, size: 9, font: F, color: L.rgb(.45, .45, .45) }); });
      download(pdfBlob(await doc.save()), 'document.pdf');
      status.textContent = `✓ ${doc.getPageCount()} page(s).` + (replaced ? ' Note: characters outside Latin-1 were replaced with "?" (standard PDF fonts). For other scripts use Markdown Editor → Print / PDF.' : '');
    };
    root.append(h('div', { class: 'panel stack' }, ta, h('div', { class: 'row' }, field('Font', font), field('Size', fs), field('Paper', size), nums, firstBold, h('button', { class: 'btn primary', onclick: () => make().catch(e => status.textContent = e.message) }, 'Create PDF')), status));
  }
});
