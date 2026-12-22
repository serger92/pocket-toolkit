/*
 * HEIC photos (iPhone): browsers other than Safari cannot show them, so image drop zones turn them
 * into JPEG first. EXIF is carried over, so the metadata tools still report what the photo contains.
 */
const Heic = (() => {
  const DECODER = LIB + 'libheif.js';
  const text = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));
  const isHeic = async f => /^ftyp(hei[cxms]|hev[cxms]|mif1|msf1)/.test(text(new Uint8Array(await f.slice(0, 16).arrayBuffer()), 4, 8));

  let worker = null, seq = 0, idle; const waits = new Map();
  function decode(buf) {
    if (!worker) {
      const src = `importScripts(${JSON.stringify(DECODER)});
let lib; const get = async () => lib ||= await (typeof libheif === 'function' ? libheif() : libheif);
onmessage = async ({ data: { id, buf } }) => {
  try {
    const L = await get(); if (L.ready) await L.ready;
    const all = new L.HeifDecoder().decode(new Uint8Array(buf)); if (!all.length) throw new Error('empty');
    const im = all.find(i => i.is_primary?.()) || all[0], width = im.get_width(), height = im.get_height(), px = new Uint8ClampedArray(width * height * 4);
    await new Promise((ok, no) => im.display({ data: px, width, height }, d => d ? ok() : no(new Error('display'))));
    all.forEach(i => i.free?.()); postMessage({ id, width, height, px }, [px.buffer]);
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); worker = new Worker(url); setTimeout(() => URL.revokeObjectURL(url), 10000);
      worker.onmessage = ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); data.error ? w?.no(new Error(data.error)) : w?.ok(data); };
      worker.onerror = e => { e.preventDefault?.(); for (const w of waits.values()) w.no(new Error('decoder')); waits.clear(); worker = null; };
    }
    clearTimeout(idle); idle = setTimeout(function stop() { if (waits.size) idle = setTimeout(stop, 60000); else { worker?.terminate(); worker = null; } }, 60000);
    return new Promise((ok, no) => { waits.set(++seq, { ok, no }); worker.postMessage({ id: seq, buf }, [buf]); });
  }

  /** Finds the EXIF block through the file's item tables (iinf + iloc); null when there is none. */
  function exifOf(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const boxes = (o, end) => { const r = {}; while (o + 8 <= end) { let n = v.getUint32(o), hd = 8; if (n === 1) { n = Number(v.getBigUint64(o + 8)); hd = 16; } if (n === 0) n = end - o; if (n < hd || o + n > end) break; (r[text(b, o + 4, 4)] ||= []).push([o + hd, o + n]); o += n; } return r; };
    const meta = boxes(0, b.length).meta?.[0]; if (!meta) return null;
    const m = boxes(meta[0] + 4, meta[1]); if (!m.iinf || !m.iloc) return null;
    const [is, ie] = m.iinf[0], ids = (boxes(is + (b[is] ? 8 : 6), ie).infe || []).map(([o]) => { const wide = b[o] === 3, id = wide ? v.getUint32(o + 4) : v.getUint16(o + 4); return [id, text(b, o + (wide ? 10 : 8), 4)]; }), exif = ids.find(x => x[1] === 'Exif'); if (!exif) return null;
    let o = m.iloc[0][0]; const ver = b[o], big = ver === 2, num = n => { let x = 0; for (let i = 0; i < n; i++) x = x * 256 + b[o++]; return x; };
    o += 4; const s1 = num(1), s2 = num(1), offN = s1 >> 4, lenN = s1 & 15, baseN = s2 >> 4, idxN = ver ? s2 & 15 : 0, count = num(big ? 4 : 2);
    for (let i = 0; i < count; i++) {
      const id = num(big ? 4 : 2), how = ver ? num(2) & 15 : 0; num(2); const base = num(baseN), ext = num(2); let at = 0, len = 0;
      for (let k = 0; k < ext; k++) { num(idxN); const a = num(offN), l = num(lenN); if (!k) { at = base + a; len = l; } }
      if (id !== exif[0]) continue; if (how !== 0 || at + len > b.length || len < 12) return null;
      return b.slice(at + 4 + v.getUint32(at), at + len);
    }
    return null;
  }
  /** The pixels come out upright, so the EXIF orientation must say "normal". */
  function upright(t) {
    const v = new DataView(t.buffer), le = v.getUint16(0) === 0x4949, at = v.getUint32(4, le), n = v.getUint16(at, le);
    for (let i = 0; i < n; i++) { const e = at + 2 + 12 * i; if (v.getUint16(e, le) === 0x0112) v.setUint16(e + 8, 1, le); }
    return t;
  }
  const isP3 = b => { const s = new TextDecoder('latin1').decode(b.subarray(0, 65536)).replace(/\0/g, ''), i = new TextDecoder('latin1').decode(b.subarray(0, 65536)).indexOf('colrnclx'); return s.includes('Display P3') || (i > 0 && b[i + 9] === 12); };

  async function toJpeg(f) {
    const buf = await f.arrayBuffer(), b = new Uint8Array(buf.slice(0)); let c;
    try {
      const { px, width, height } = await decode(buf); c = canvasOf(width, height);
      c.getContext('2d').putImageData(isP3(b) ? new ImageData(px, width, height, { colorSpace: 'display-p3' }) : new ImageData(px, width, height), 0, 0);
    } catch { // Safari can read these files by itself
      const im = await loadImage(f).catch(() => { throw new Error('Could not read that HEIC photo'); }); c = canvasOf(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0);
    }
    const jpg = await canvasBlob(c, 'image/jpeg', .93), parts = [jpg]; let ex = null; try { ex = exifOf(b); if (ex) ex = upright(ex); } catch { ex = null; }
    if (ex && ex.length < 65000) { const n = ex.length + 8; parts.splice(0, 1, new Uint8Array([0xFF, 0xD8, 0xFF, 0xE1, n >> 8, n & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]), ex, jpg.slice(2)); }
    const out = new File(parts, baseName(f.name) + '.jpg', { type: 'image/jpeg', lastModified: f.lastModified }); out.fromHeic = true; return out;
  }
  /** Replaces HEIC files by JPEG ones. A photo that cannot be read is passed on as it is. */
  async function convertAll(files, onStep) {
    const flags = await Promise.all(files.map(isHeic)), total = flags.filter(Boolean).length; if (!total) return files;
    const out = []; let n = 0;
    for (const [i, f] of files.entries()) { if (!flags[i]) { out.push(f); continue; } onStep?.(++n, total); try { out.push(await toJpeg(f)); } catch (e) { toast(e.message); out.push(f); } }
    return out;
  }
  return { isHeic, convertAll, exifOf };
})();
