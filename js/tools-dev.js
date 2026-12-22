/* Developer tools */
Kit.add({
  id: 'regex-tester', cat: 'developer', icon: '.*', name: 'Regex Tester',
  desc: 'Live matching with highlights, capture groups and replace',
  render(root) {
    const pat = input({ value: '(\\w+)@(\\w+)\\.com', style: { flex: 1, fontFamily: 'var(--mono)' } });
    const flags = input({ value: 'gi', style: { width: '70px', fontFamily: 'var(--mono)' } });
    const txt = textarea({ value: 'Contact alice@example.com, bob@test.com or carol@site.org', style: { minHeight: '120px' } });
    const rep = input({ value: '$1 at $2', style: { width: '100%', fontFamily: 'var(--mono)' } });
    const box = h('div', { class: 'matchbox' }), err = h('div', { class: 'err' }), groups = h('div'), repOut = h('div', { class: 'matchbox' });
    const go = () => {
      err.textContent = ''; groups.replaceChildren();
      let re; try { re = new RegExp(pat.value, flags.value.includes('g') ? flags.value : flags.value + 'g'); } catch (e) { err.textContent = e.message; box.textContent = txt.value; return; }
      const s = txt.value; let html = '', last = 0, n = 0; const rows = [];
      for (const m of s.matchAll(re)) {
        if (m[0] === '' && m.index === last && n > 5000) break;
        html += esc(s.slice(last, m.index)) + `<mark class="hl">${esc(m[0]) || '​'}</mark>`; last = m.index + m[0].length; n++;
        rows.push(m); if (n > 2000) break;
      }
      box.innerHTML = html + esc(s.slice(last));
      groups.append(h('div', { class: 'out-head' }, `${n} match${n === 1 ? '' : 'es'}`),
        rows.length ? h('div', { class: 'scroll', style: { maxHeight: '240px' } }, h('table', { class: 't' },
          h('tr', {}, h('th', {}, '#'), h('th', {}, 'Index'), h('th', {}, 'Match'), h('th', {}, 'Groups')),
          rows.slice(0, 300).map((m, i) => h('tr', {}, h('td', {}, i + 1), h('td', {}, m.index), h('td', { class: 'mono' }, m[0]),
            h('td', { class: 'mono' }, [...m].slice(1).map((g, j) => `$${j + 1}=${g ?? '∅'}`).join('  ') + (m.groups ? '  ' + Object.entries(m.groups).map(([k, v]) => `${k}=${v}`).join(' ') : '')))))) : null);
      try { repOut.textContent = s.replace(new RegExp(pat.value, flags.value), rep.value); } catch { }
    };
    root.append(h('div', { class: 'panel stack' },
      h('div', { class: 'row' }, field('Pattern', pat), field('Flags', flags)), err,
      field('Test string', txt), h('div', {}, h('div', { class: 'out-head' }, 'Matches highlighted'), box), groups,
      field('Replace with ($1, $<name>)', rep), repOut,
      h('details', {}, h('summary', { class: 'muted' }, 'Common patterns'), h('div', { class: 'row', style: { marginTop: '8px' } },
        Object.entries({ Email: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', URL: 'https?:\\/\\/[^\\s]+', 'IPv4': '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', 'Date (YYYY-MM-DD)': '\\d{4}-\\d{2}-\\d{2}', 'Hex color': '#(?:[0-9a-fA-F]{3}){1,2}\\b', 'Phone': '\\+?\\d[\\d\\s().-]{7,}\\d', 'Digits': '\\d+', 'Whitespace runs': '\\s{2,}' })
          .map(([k, v]) => h('button', { class: 'btn sm', onclick: () => { pat.value = v; go(); } }, k))))));
    root.addEventListener('input', debounce(go, 80)); go();
  }
});

function lineDiff(a, b) {
  const A = a.split('\n'), B = b.split('\n'), n = A.length, m = B.length;
  if (n * m > 4e6) throw new Error('Texts too large for line diff (limit ≈ 2000×2000 lines).');
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push([' ', A[i], i + 1, j + 1]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(['-', A[i], i + 1, '']); i++; }
    else { out.push(['+', B[j], '', j + 1]); j++; }
  }
  while (i < n) { out.push(['-', A[i], i + 1, '']); i++; }
  while (j < m) { out.push(['+', B[j], '', j + 1]); j++; }
  return out;
}
Kit.add({
  id: 'diff-checker', cat: 'developer', icon: '±', name: 'Diff Checker',
  desc: 'Compare two texts, JSON or code line by line',
  render(root) {
    const a = textarea({ value: 'apple\nbanana\ncherry\ndate' }), b = textarea({ value: 'apple\nblueberry\ncherry\ndate\nelderberry' });
    const ws = check('Ignore whitespace'), ci = check('Ignore case');
    const out = h('div', { class: 'diff scroll', style: { maxHeight: '520px' } }), info = h('div', { class: 'muted' }), err = h('div', { class: 'err' });
    const go = () => {
      err.textContent = '';
      const norm = s => { if (ci.checked) s = s.toLowerCase(); if (ws.checked) s = s.split('\n').map(l => l.trim().replace(/\s+/g, ' ')).join('\n'); return s; };
      let d; try { d = lineDiff(norm(a.value), norm(b.value)); } catch (e) { err.textContent = e.message; return; }
      const add = d.filter(x => x[0] === '+').length, del = d.filter(x => x[0] === '-').length;
      info.innerHTML = `<span class="ok">+${add} added</span> · <span class="err">−${del} removed</span> · ${d.length - add - del} unchanged`;
      out.replaceChildren(...d.map(([t, l, x, y]) => h('div', { class: t === '+' ? 'add' : t === '-' ? 'del' : '' }, h('span', { class: 'ln' }, x), h('span', { class: 'ln' }, y), (t === ' ' ? '  ' : t + ' ') + l)));
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'cols' }, field('Original', a), field('Changed', b)), h('div', { class: 'row' }, ws, ci), info, err, out));
    root.addEventListener('input', debounce(go, 200)); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'json-formatter', cat: 'data', icon: '{ }', name: 'JSON Formatter & Validator',
  desc: 'Beautify, minify, sort keys and find syntax errors with line and column',
  render(root) {
    const ind = select([['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tabs'], ['min', 'Minify']], '2'), sortK = check('Sort keys');
    const sortDeep = v => Array.isArray(v) ? v.map(sortDeep) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortDeep(v[k])])) : v;
    textTool(root, {
      sample: '{"name":"Pocket Toolkit","version":1,"tags":["private","fast"],"owner":{"id":42,"active":true}}',
      controls: [field('Indent', ind), sortK],
      run(s) {
        if (!s.trim()) return '';
        let v;
        try { v = JSON.parse(s); } catch (e) {
          const m = e.message.match(/position (\d+)/); let where = '';
          if (m) { const p = +m[1]; const before = s.slice(0, p).split('\n'); where = ` (line ${before.length}, column ${before.at(-1).length + 1})`; }
          return { out: '', error: '✗ Invalid JSON: ' + e.message + where };
        }
        if (sortK.checked) v = sortDeep(v);
        const out = ind.value === 'min' ? JSON.stringify(v) : JSON.stringify(v, null, ind.value === 'tab' ? '\t' : +ind.value);
        return { out, info: `✓ Valid JSON · ${fmtBytes(enc.encode(s).length)} → ${fmtBytes(enc.encode(out).length)}` };
      }
    });
  }
});

Kit.add({
  id: 'json-tools', cat: 'data', icon: '🧩', name: 'JSON Toolbox',
  desc: 'Flatten, unflatten, escape, unescape, to TypeScript, to YAML, schema',
  render(root) {
    const mode = select([['flatten', 'Flatten to dot paths'], ['unflatten', 'Unflatten dot paths'], ['escape', 'Text → JSON string'], ['unescape', 'JSON string → text'], ['ts', 'JSON → TypeScript'], ['yaml', 'JSON → YAML'], ['schema', 'JSON → JSON Schema']], 'flatten');
    const flatten = (o, p = '', r = {}) => { if (o && typeof o === 'object' && Object.keys(o).length) { for (const k of Object.keys(o)) flatten(o[k], p ? `${p}.${k}` : k, r); } else r[p] = o; return r; };
    const unflatten = o => { const r = {}; for (const [k, v] of Object.entries(o)) { const ps = k.split('.'); let c = r; ps.forEach((p, i) => { if (i === ps.length - 1) c[p] = v; else c = c[p] ??= /^\d+$/.test(ps[i + 1]) ? [] : {}; }); } return r; };
    const tsType = (v, name, defs) => {
      if (v === null) return 'null';
      if (Array.isArray(v)) { const ts = [...new Set(v.map(x => tsType(x, name.replace(/s$/, '') || 'Item', defs)))]; return ts.length ? (ts.length === 1 ? ts[0] : `(${ts.join(' | ')})`) + '[]' : 'unknown[]'; }
      if (typeof v === 'object') { const n = name[0].toUpperCase() + name.slice(1); defs.push(`export interface ${n} {\n${Object.entries(v).map(([k, x]) => `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${tsType(x, k, defs)};`).join('\n')}\n}`); return n; }
      return typeof v;
    };
    const yaml = (v, ind = '') => {
      const sc = x => x === null ? 'null' : typeof x === 'string' ? (/^[\w][\w .,/-]*$/.test(x) && !/^(true|false|null|yes|no|\d.*)$/i.test(x) ? x : JSON.stringify(x)) : String(x);
      if (Array.isArray(v)) return v.length ? v.map(x => x && typeof x === 'object' ? `${ind}-\n${yaml(x, ind + '  ')}` : `${ind}- ${sc(x)}`).join('\n') : ind + '[]';
      if (v && typeof v === 'object') return Object.keys(v).length ? Object.entries(v).map(([k, x]) => x && typeof x === 'object' && (Array.isArray(x) ? x.length : Object.keys(x).length) ? `${ind}${k}:\n${yaml(x, ind + '  ')}` : `${ind}${k}: ${x && typeof x === 'object' ? (Array.isArray(x) ? '[]' : '{}') : sc(x)}`).join('\n') : ind + '{}';
      return ind + sc(v);
    };
    const schema = v => v === null ? { type: 'null' } : Array.isArray(v) ? { type: 'array', items: v.length ? schema(v[0]) : {} } : typeof v === 'object' ? { type: 'object', properties: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, schema(x)])), required: Object.keys(v) } : { type: Number.isInteger(v) ? 'integer' : typeof v };
    textTool(root, {
      sample: '{"user":{"id":1,"name":"Ada","roles":["admin","dev"],"address":{"city":"Paris"}},"active":true}', controls: [field('Operation', mode)],
      run(s) {
        if (!s.trim()) return '';
        switch (mode.value) {
          case 'flatten': return JSON.stringify(flatten(JSON.parse(s)), null, 2);
          case 'unflatten': return JSON.stringify(unflatten(JSON.parse(s)), null, 2);
          case 'escape': return JSON.stringify(s);
          case 'unescape': { const v = JSON.parse(s.trim().startsWith('"') ? s : `"${s}"`); return typeof v === 'string' ? v : JSON.stringify(v); }
          case 'ts': { const defs = []; const t = tsType(JSON.parse(s), 'Root', defs); return defs.length ? defs.reverse().join('\n\n') : `export type Root = ${t};`; }
          case 'yaml': return yaml(JSON.parse(s));
          case 'schema': return JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema(JSON.parse(s)) }, null, 2);
        }
      }
    });
  }
});

Kit.add({
  id: 'jwt-decoder', cat: 'developer', icon: '🎫', name: 'JWT Decoder',
  desc: 'Decode header and claims, check expiry, verify HMAC signatures',
  render(root) {
    const tok = textarea({ value: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c', style: { minHeight: '100px' } });
    const secret = input({ value: 'your-256-bit-secret', style: { width: '260px' } });
    const hd = h('pre', { class: 'matchbox' }), pl = h('pre', { class: 'matchbox' }), info = h('div', { class: 'stack' }), ver = h('div');
    const go = async () => {
      info.replaceChildren(); ver.textContent = '';
      const parts = tok.value.trim().split('.');
      try {
        if (parts.length < 2) throw new Error('A JWT has 3 parts separated by dots.');
        const H = JSON.parse(dec.decode(b64ToBytes(parts[0]))), P = JSON.parse(dec.decode(b64ToBytes(parts[1])));
        hd.textContent = JSON.stringify(H, null, 2); pl.textContent = JSON.stringify(P, null, 2);
        const now = Date.now() / 1000;
        for (const k of ['iat', 'nbf', 'exp']) if (P[k]) info.append(h('div', {}, h('b', {}, k + ': '), new Date(P[k] * 1000).toLocaleString(), k === 'exp' ? h('span', { class: 'pill ' + (P.exp > now ? 'pass' : 'fail'), style: { marginLeft: '8px' } }, P.exp > now ? 'valid' : 'expired') : null));
        const alg = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }[H.alg];
        if (alg && parts[2] !== undefined) {
          const key = await crypto.subtle.importKey('raw', enc.encode(secret.value), { name: 'HMAC', hash: alg }, false, ['sign']);
          const sig = await crypto.subtle.sign('HMAC', key, enc.encode(parts[0] + '.' + parts[1]));
          const ok = bytesToB64(sig).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === parts[2];
          ver.replaceChildren(h('span', { class: 'pill ' + (ok ? 'pass' : 'fail') }, ok ? 'Signature verified' : 'Invalid signature'));
        } else ver.textContent = `Signature check is available for HS256/384/512 (this token uses ${H.alg}).`;
      } catch (e) { hd.textContent = ''; pl.textContent = ''; info.replaceChildren(h('div', { class: 'err' }, e.message)); }
    };
    root.append(h('div', { class: 'panel stack' }, field('Token', tok), h('div', { class: 'cols' }, field('Header', hd), field('Payload', pl)), info, h('div', { class: 'row' }, field('HMAC secret', secret), ver)));
    root.addEventListener('input', debounce(go, 120)); go();
  }
});

Kit.add({
  id: 'base64', cat: 'developer', icon: 'B64', name: 'Base64 Encode / Decode',
  desc: 'Text or files to Base64 and data URLs, UTF-8 safe',
  render(root) {
    const mode = select([['enc', 'Encode'], ['dec', 'Decode']], 'enc'), urlsafe = check('URL-safe (- _ no padding)');
    textTool(root, {
      sample: 'Hello, wörld! 👋', controls: [field('Mode', mode), urlsafe],
      run(s) {
        if (mode.value === 'enc') { let r = bytesToB64(enc.encode(s)); if (urlsafe.checked) r = r.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return r; }
        return dec.decode(b64ToBytes(s.trim().replace(/^data:[^,]*,/, '')));
      }
    });
    const res = h('div', { class: 'stack' });
    root.append(h('div', { class: 'panel stack', style: { marginTop: '14px' } }, h('b', {}, 'File → Base64 data URL'), dropZone(async ([f]) => {
      const b64 = bytesToB64(await readBuf(f)); const url = `data:${f.type || 'application/octet-stream'};base64,${b64}`;
      res.replaceChildren(h('div', { class: 'muted' }, `${f.name} · ${fmtBytes(f.size)} → ${fmtBytes(url.length)} as text`), h('div', { class: 'row' }, copyBtn(url, 'Copy data URL'), copyBtn(b64, 'Copy Base64 only'), f.type.startsWith('image/') ? copyBtn(`<img src="${url}" alt="">`, 'Copy <img>') : null, f.type.startsWith('image/') ? copyBtn(`background-image: url("${url}");`, 'Copy CSS') : null));
    }), res));
  }
});

Kit.add({
  id: 'url-tools', cat: 'developer', icon: '%', name: 'URL Encode, Decode & Parse',
  desc: 'Percent-encode text, decode URLs and see every part and parameter',
  render(root) {
    const mode = select([['ec', 'Encode component'], ['eu', 'Encode full URL'], ['d', 'Decode']], 'ec');
    textTool(root, { sample: 'https://example.com/search?q=café & crème&lang=fr', controls: [field('Mode', mode)],
      run: s => mode.value === 'ec' ? encodeURIComponent(s) : mode.value === 'eu' ? encodeURI(s) : decodeURIComponent(s.replace(/\+/g, ' ')) });
    const u = input({ value: 'https://user:pw@shop.example.com:8080/path/to/page.html?utm_source=news&id=42&tag=a&tag=b#reviews', style: { width: '100%' } });
    const tbl = h('div');
    const go = () => {
      try {
        const x = new URL(u.value.trim());
        const rows = [['Protocol', x.protocol], ['Username', x.username], ['Password', x.password], ['Host', x.hostname], ['Port', x.port || '(default)'], ['Path', decodeURIComponent(x.pathname)], ['Query', x.search], ['Fragment', x.hash], ['Origin', x.origin]];
        tbl.replaceChildren(h('table', { class: 't' }, rows.filter(r => r[1]).map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', { class: 'mono' }, v)))),
          [...x.searchParams].length ? h('table', { class: 't', style: { marginTop: '10px' } }, h('tr', {}, h('th', {}, 'Parameter'), h('th', {}, 'Value (decoded)')), [...x.searchParams].map(([k, v]) => h('tr', {}, h('td', { class: 'mono' }, k), h('td', { class: 'mono' }, v)))) : null);
      } catch { tbl.replaceChildren(h('div', { class: 'err' }, 'Not a valid absolute URL')); }
    };
    u.addEventListener('input', go);
    root.append(h('div', { class: 'panel stack', style: { marginTop: '14px' } }, h('b', {}, 'URL parser'), u, tbl)); go();
  }
});

const TRACKING = /^(utm_\w+|fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|mc_cid|mc_eid|igshid|si|yclid|_hsenc|_hsmi|mkt_tok|ref_src|spm|scid|twclid|ttclid|li_fat_id|vero_id|oly_\w+|__s|s_cid|ncid)$/i;
Kit.add({
  id: 'url-cleaner', cat: 'social', icon: '🧽', name: 'URL Cleaner',
  desc: 'Strip utm_, fbclid, gclid and other tracking parameters from links',
  render(root) {
    const keepHash = check('Keep #fragment', true);
    textTool(root, {
      sample: 'https://shop.example.com/item/123?utm_source=newsletter&utm_medium=email&color=blue&fbclid=IwAR0abc&gclid=xyz#details\nhttps://news.example.org/a?id=9&utm_campaign=x', controls: [keepHash],
      run(s) {
        let removed = 0;
        const out = s.split('\n').map(l => l.replace(/https?:\/\/\S+/g, m => { try { const x = new URL(m); for (const k of [...x.searchParams.keys()]) if (TRACKING.test(k)) { x.searchParams.delete(k); removed++; } if (!keepHash.checked) x.hash = ''; return x.toString().replace(/\?$/, ''); } catch { return m; } })).join('\n');
        return { out, info: `${removed} tracking parameter${removed === 1 ? '' : 's'} removed` };
      }
    });
  }
});

Kit.add({
  id: 'html-entities', cat: 'developer', icon: '&;', name: 'HTML Entity Encode / Decode',
  desc: 'Escape text as HTML entities, or turn &amp; back into characters',
  render(root) {
    const mode = select([['e', 'Encode (minimal)'], ['ea', 'Encode all non-ASCII'], ['d', 'Decode']], 'e');
    textTool(root, { sample: '<a href="x">Café & “quotes”</a>', controls: [field('Mode', mode)],
      run(s) {
        if (mode.value === 'd') { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; }
        let r = esc(s); if (mode.value === 'ea') r = r.replace(/[^\x00-\x7F]/gu, c => `&#${c.codePointAt(0)};`); return r;
      } });
  }
});

async function digestAll(data) {
  const out = {};
  for (const a of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) out[a] = toHex(await crypto.subtle.digest(a, data));
  return out;
}
Kit.add({
  id: 'hash-generator', cat: 'developer', icon: '#', name: 'Hash Generator',
  desc: 'SHA-1, SHA-256, SHA-384, SHA-512 and HMAC for text or files',
  render(root) {
    const ta = textarea({ value: 'hello world', style: { minHeight: '100px' } });
    const key = input({ placeholder: 'Optional HMAC key', style: { width: '260px' } });
    const upper = check('Uppercase');
    const kv = h('div', { class: 'kv' });
    const show = r => kv.replaceChildren(...Object.entries(r).flatMap(([k, v]) => { v = upper.checked ? v.toUpperCase() : v; return [h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), copyBtn(v)]; }));
    const go = async () => {
      const data = enc.encode(ta.value);
      if (key.value) {
        const r = {};
        for (const a of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) { const k = await crypto.subtle.importKey('raw', enc.encode(key.value), { name: 'HMAC', hash: a }, false, ['sign']); r['HMAC-' + a] = toHex(await crypto.subtle.sign('HMAC', k, data)); }
        show(r);
      } else show(await digestAll(data));
    };
    root.append(h('div', { class: 'panel stack' }, field('Text', ta), h('div', { class: 'row' }, field('HMAC key', key), upper), kv,
      h('div', { class: 'muted' }, 'Or hash a file (stays on your device):'), dropZone(async ([f]) => { ta.value = ''; key.value = ''; show({ File: f.name + ' · ' + fmtBytes(f.size), ...(await digestAll(await readBuf(f))) }); })));
    root.addEventListener('input', debounce(go, 120)); upper.input.addEventListener('change', go); go();
  }
});

function uuidv7() {
  const b = crypto.getRandomValues(new Uint8Array(16)); const ts = Date.now();
  for (let i = 0; i < 6; i++) b[i] = Math.floor(ts / 2 ** (8 * (5 - i))) & 0xff;
  b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80;
  const x = toHex(b); return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
Kit.add({
  id: 'uuid-generator', cat: 'developer', icon: '🆔', name: 'UUID & Nano ID Generator',
  desc: 'UUID v4, time-ordered v7 and short URL-safe Nano IDs',
  render(root) {
    const ver = select([['v4', 'UUID v4 (random)'], ['v7', 'UUID v7 (time-ordered)'], ['nano', 'Nano ID']], 'v4');
    const count = num(10, { min: 1, max: 1000 }), upper = check('Uppercase'), nohy = check('No hyphens'), nlen = num(21, { min: 4, max: 64 });
    const alpha = input({ value: 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict', style: { width: '320px' } });
    const out = outputBox('IDs', 260);
    const go = () => {
      const n = Math.min(1000, Math.max(1, +count.value || 1)); const ids = [];
      for (let i = 0; i < n; i++) {
        let id;
        if (ver.value === 'nano') { const a = alpha.value || 'abc'; id = Array.from({ length: +nlen.value || 21 }, () => a[randInt(a.length)]).join(''); }
        else { id = ver.value === 'v4' ? crypto.randomUUID() : uuidv7(); if (upper.checked) id = id.toUpperCase(); if (nohy.checked) id = id.replace(/-/g, ''); }
        ids.push(id);
      }
      out.value = ids.join('\n');
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Type', ver), field('How many', count), upper, nohy, h('button', { class: 'btn primary', onclick: go }, 'Generate')),
      h('div', { class: 'row' }, field('Nano ID length', nlen), field('Nano ID alphabet', alpha)), out));
    root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'timestamp-converter', cat: 'developer', icon: '⏱️', name: 'Timestamp Converter',
  desc: 'Unix seconds or milliseconds ⇄ ISO 8601, local and UTC dates',
  render(root) {
    const now = h('div', { class: 'big-code', style: { fontSize: '28px' } });
    const tick = setInterval(() => { if (!now.isConnected) return clearInterval(tick); now.textContent = Math.floor(Date.now() / 1000); }, 250);
    const ts = input({ value: String(Math.floor(Date.now() / 1000)), style: { width: '220px', fontFamily: 'var(--mono)' } });
    const dt = input({ type: 'datetime-local', step: 1 });
    const tz = select(['UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Asia/Tokyo', 'Asia/Kolkata', 'Australia/Sydney', Intl.DateTimeFormat().resolvedOptions().timeZone].filter((v, i, a) => a.indexOf(v) === i), Intl.DateTimeFormat().resolvedOptions().timeZone);
    const kv = h('div', { class: 'kv' });
    const show = d => {
      if (isNaN(d)) { kv.replaceChildren(h('div', { class: 'err' }, 'Invalid date')); return; }
      const diff = (d - Date.now()) / 1000, rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
      const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
      const [u, s] = units.find(([, s]) => Math.abs(diff) >= s) || ['second', 1];
      const rows = [['Unix (s)', Math.floor(d / 1000)], ['Unix (ms)', d.getTime()], ['ISO 8601', d.toISOString()], ['UTC', d.toUTCString()], ['Local', d.toString()],
        [tz.value, d.toLocaleString(undefined, { timeZone: tz.value, dateStyle: 'full', timeStyle: 'long' })], ['Relative', rtf.format(Math.round(diff / s), u)], ['Day of year', Math.ceil((d - new Date(d.getFullYear(), 0, 1)) / 864e5) || 1]];
      kv.replaceChildren(...rows.flatMap(([k, v]) => [h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), copyBtn(String(v))]));
    };
    ts.addEventListener('input', () => { const v = ts.value.trim(); const n = +v; const d = v === '' ? new Date(NaN) : isNaN(n) ? new Date(v) : new Date(Math.abs(n) < 1e11 ? n * 1000 : n); show(d); });
    dt.addEventListener('input', () => { const d = new Date(dt.value); ts.value = Math.floor(d / 1000); show(d); });
    tz.addEventListener('change', () => ts.dispatchEvent(new Event('input')));
    root.append(h('div', { class: 'panel stack' }, h('div', {}, h('div', { class: 'muted' }, 'Current Unix time'), now),
      h('div', { class: 'row' }, field('Timestamp or date string (s/ms auto-detected)', ts), field('…or pick a date', dt), field('Time zone', tz), h('button', { class: 'btn', onclick: () => { ts.value = Math.floor(Date.now() / 1000); ts.dispatchEvent(new Event('input')); } }, 'Now')), kv));
    ts.dispatchEvent(new Event('input'));
  }
});

Kit.add({
  id: 'number-base', cat: 'developer', icon: '01', name: 'Number Base Converter',
  desc: 'Binary, octal, decimal, hex and any base 2–36, with big integers',
  render(root) {
    const bases = [[2, 'Binary'], [8, 'Octal'], [10, 'Decimal'], [16, 'Hexadecimal'], [36, 'Base 36']];
    const custom = num(32, { min: 2, max: 36, width: '70px' });
    const inputs = {}; const err = h('div', { class: 'err' });
    const parse = (s, b) => { s = s.trim().toLowerCase().replace(/[_\s]/g, ''); const neg = s.startsWith('-'); if (neg) s = s.slice(1); s = s.replace(/^0[xob]/, ''); if (!s) return null; let r = 0n; for (const c of s) { const d = parseInt(c, 36); if (isNaN(d) || d >= b) throw new Error(`"${c}" is not a valid base-${b} digit`); r = r * BigInt(b) + BigInt(d); } return neg ? -r : r; };
    const set = (val, except) => { for (const [b, el] of Object.entries(inputs)) if (el !== except) { const base = b === 'c' ? +custom.value : +b; el.value = val === null ? '' : val.toString(base); } };
    const mk = (b, label) => { const el = input({ style: { width: '100%', fontFamily: 'var(--mono)' } }); inputs[b] = el; el.addEventListener('input', () => { err.textContent = ''; try { set(parse(el.value, b === 'c' ? +custom.value : +b), el); } catch (e) { err.textContent = e.message; } }); return field(label, el); };
    root.append(h('div', { class: 'panel stack' }, ...bases.map(([b, l]) => mk(b, `${l} (base ${b})`)), h('div', { class: 'row' }, field('Custom base', custom), h('div', { style: { flex: 1 } }, mk('c', 'Value in custom base'))), err));
    custom.addEventListener('input', () => inputs[10].dispatchEvent(new Event('input')));
    inputs[10].value = '255'; inputs[10].dispatchEvent(new Event('input'));
  }
});

const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.' };
const MORSE_R = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(bytes) { let bits = 0, val = 0, out = ''; for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(val << (5 - bits)) & 31]; while (out.length % 8) out += '='; return out; }
function base32Decode(s) { s = s.toUpperCase().replace(/[=\s-]/g, ''); let bits = 0, val = 0; const out = []; for (const c of s) { const i = B32.indexOf(c); if (i < 0) throw new Error(`Invalid Base32 character "${c}"`); val = (val << 5) | i; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); }
const ENCODERS = {
  binary: ['Text ⇄ Binary', s => [...enc.encode(s)].map(b => b.toString(2).padStart(8, '0')).join(' '), s => dec.decode(Uint8Array.from(s.trim().split(/\s+/).filter(Boolean), x => parseInt(x, 2)))],
  hex: ['Text ⇄ Hex', s => [...enc.encode(s)].map(b => b.toString(16).padStart(2, '0')).join(' '), s => dec.decode(Uint8Array.from(s.replace(/0x|[^0-9a-f]/gi, '').match(/../g) || [], x => parseInt(x, 16)))],
  ascii: ['Text ⇄ Decimal bytes', s => [...enc.encode(s)].join(' '), s => dec.decode(Uint8Array.from(s.trim().split(/[\s,]+/).filter(Boolean), Number))],
  octal: ['Text ⇄ Octal', s => [...enc.encode(s)].map(b => b.toString(8).padStart(3, '0')).join(' '), s => dec.decode(Uint8Array.from(s.trim().split(/\s+/).filter(Boolean), x => parseInt(x, 8)))],
  unicode: ['Text ⇄ \\u escapes', s => [...s].map(c => { const cp = c.codePointAt(0); return cp < 128 ? c : cp > 0xffff ? `\\u{${cp.toString(16)}}` : '\\u' + cp.toString(16).padStart(4, '0'); }).join(''), s => s.replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})/gi, (m, a, b) => String.fromCodePoint(parseInt(a || b, 16)))],
  codepoints: ['Text ⇄ U+ code points', s => [...s].map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' '), s => (s.match(/U\+[0-9a-f]+/gi) || []).map(x => String.fromCodePoint(parseInt(x.slice(2), 16))).join('')],
  base32: ['Text ⇄ Base32', s => base32Encode(enc.encode(s)), s => dec.decode(base32Decode(s))],
  morse: ['Text ⇄ Morse code', s => s.toLowerCase().split(/\s+/).filter(Boolean).map(w => [...w].map(c => MORSE[c] || '').filter(Boolean).join(' ')).join(' / '), s => s.trim().split(/\s*\/\s*|\s{3,}/).map(w => w.split(/\s+/).map(c => MORSE_R[c] || '').join('')).join(' ')],
  rot13: ['ROT13', s => s.replace(/[a-z]/gi, c => String.fromCharCode((c <= 'Z' ? 65 : 97) + (c.toLowerCase().charCodeAt(0) - 97 + 13) % 26)), null],
  reverse: ['Reverse text', s => [...s].reverse().join(''), null],
};
Kit.add({
  id: 'text-encoders', cat: 'developer', icon: '🔣', name: 'Text Encoders',
  desc: 'Binary, hex, octal, Base32, Morse, ROT13, Unicode escapes',
  render(root) {
    const kind = select(Object.entries(ENCODERS).map(([k, v]) => [k, v[0]]), 'binary');
    const dir = select([['e', 'Encode'], ['d', 'Decode']], 'e');
    textTool(root, { sample: 'Hi 👋', controls: [field('Encoding', kind), field('Direction', dir)],
      run(s) { const [, e, d] = ENCODERS[kind.value]; return dir.value === 'e' || !d ? e(s) : d(s); } });
  }
});

Kit.add({
  id: 'subnet-calculator', cat: 'developer', icon: '🌐', name: 'Subnet / CIDR Calculator',
  desc: 'Network, broadcast, host range and mask for any IPv4 CIDR',
  render(root) {
    const ci = input({ value: '192.168.1.130/26', style: { width: '240px', fontFamily: 'var(--mono)' } });
    const kv = h('div', { class: 'kv' });
    const ip2n = s => { const p = s.split('.').map(Number); if (p.length !== 4 || p.some(x => !(x >= 0 && x <= 255) || isNaN(x))) throw new Error('Invalid IPv4 address'); return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0; };
    const n2ip = n => [24, 16, 8, 0].map(s => (n >>> s) & 255).join('.');
    const go = () => {
      try {
        let [ip, pre] = ci.value.trim().split('/'); pre = pre === undefined ? 32 : pre.includes('.') ? 32 - Math.log2(2 ** 32 - ip2n(pre)) : +pre;
        if (!(pre >= 0 && pre <= 32) || !Number.isInteger(pre)) throw new Error('Prefix must be 0–32');
        const a = ip2n(ip), mask = pre === 0 ? 0 : (0xffffffff << (32 - pre)) >>> 0, net = (a & mask) >>> 0, bc = (net | ~mask) >>> 0, total = 2 ** (32 - pre);
        const first = pre >= 31 ? net : net + 1, last = pre >= 31 ? bc : bc - 1;
        const cls = a >>> 28 < 8 ? 'A' : a >>> 28 < 12 ? 'B' : a >>> 28 < 14 ? 'C' : a >>> 28 < 15 ? 'D (multicast)' : 'E';
        const priv = (a >>> 24 === 10) || (a >>> 20 === 0xac1) || (a >>> 16 === 0xc0a8) ? 'Private (RFC 1918)' : (a >>> 24 === 127 ? 'Loopback' : (a >>> 16 === 0xa9fe ? 'Link-local' : (a >>> 22 === 0x191 ? 'CGNAT (100.64/10)' : 'Public')));
        const rows = [['Address', ip], ['CIDR', `${n2ip(net)}/${pre}`], ['Netmask', n2ip(mask)], ['Wildcard', n2ip(~mask >>> 0)], ['Network', n2ip(net)], ['Broadcast', n2ip(bc)], ['First host', n2ip(first)], ['Last host', n2ip(last)], ['Total addresses', total.toLocaleString()], ['Usable hosts', (pre >= 31 ? total : total - 2).toLocaleString()], ['Class', cls], ['Type', priv], ['Binary mask', mask.toString(2).padStart(32, '0').replace(/(.{8})(?!$)/g, '$1.')], ['Hex', '0x' + a.toString(16).padStart(8, '0')], ['Integer', a]];
        kv.replaceChildren(...rows.flatMap(([k, v]) => [h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), copyBtn(String(v))]));
      } catch (e) { kv.replaceChildren(h('div', { class: 'err' }, e.message)); }
    };
    ci.addEventListener('input', go);
    root.append(h('div', { class: 'panel stack' }, field('IPv4 address with prefix or mask (e.g. 10.0.0.5/255.255.0.0)', ci), kv)); go();
  }
});

Kit.add({
  id: 'chmod-calculator', cat: 'developer', icon: '🔐', name: 'chmod Calculator',
  desc: 'Unix permissions as checkboxes, octal and symbolic notation',
  render(root) {
    const who = ['Owner', 'Group', 'Others'], what = [['r', 4], ['w', 2], ['x', 1]];
    const boxes = who.map(() => what.map(() => h('input', { type: 'checkbox' })));
    const oct = input({ value: '755', style: { width: '100px', fontFamily: 'var(--mono)', fontSize: '18px' } });
    const sym = h('div', { class: 'big-code', style: { fontSize: '26px' } }), cmd = h('div', { class: 'mono' });
    const fromBoxes = () => { const o = boxes.map(r => r.reduce((s, b, i) => s + (b.checked ? what[i][1] : 0), 0)).join(''); oct.value = o; paint(o); };
    const paint = o => { sym.textContent = '-' + boxes.map(r => r.map((b, i) => b.checked ? what[i][0] : '-').join('')).join(''); cmd.textContent = `chmod ${o} filename`; };
    const fromOct = () => { const v = oct.value.replace(/\D/g, '').slice(-3).padStart(3, '0'); if (/[89]/.test(v)) return; boxes.forEach((r, i) => r.forEach((b, j) => { b.checked = !!(+v[i] & what[j][1]); })); paint(v); };
    root.append(h('div', { class: 'panel stack' },
      h('table', { class: 't', style: { maxWidth: '420px' } }, h('tr', {}, h('th', {}, ''), what.map(([w]) => h('th', {}, { r: 'Read', w: 'Write', x: 'Execute' }[w]))), who.map((n, i) => h('tr', {}, h('td', {}, n), boxes[i].map(b => h('td', {}, b))))),
      field('Octal', oct), sym, cmd,
      h('div', { class: 'row' }, ['644', '755', '600', '700', '775', '777', '400'].map(p => h('button', { class: 'btn sm', onclick: () => { oct.value = p; fromOct(); } }, p)))));
    boxes.flat().forEach(b => b.addEventListener('change', fromBoxes)); oct.addEventListener('input', fromOct); fromOct();
  }
});

Kit.add({
  id: 'cron-helper', cat: 'developer', icon: '🗓️', name: 'Cron Expression Helper',
  desc: 'Explain a cron schedule in plain words and preview the next runs',
  render(root) {
    const ex = input({ value: '*/15 9-17 * * 1-5', style: { width: '260px', fontFamily: 'var(--mono)', fontSize: '16px' } });
    const desc = h('div', { style: { fontSize: '16px', fontWeight: 600 } }), next = h('div', { class: 'mono' }), err = h('div', { class: 'err' });
    const names = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 0, jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    const parseField = (f, min, max) => {
      const set = new Set();
      for (let part of f.toLowerCase().split(',')) {
        part = part.replace(/[a-z]{3}/g, m => names[m] ?? m);
        let [range, step] = part.split('/'); step = step ? +step : 1;
        let [a, b] = range === '*' ? [min, max] : range.split('-').map(Number); if (b === undefined) b = step > 1 ? max : a;
        if ([a, b, step].some(isNaN) || a < min || b > max || step < 1) throw new Error(`Invalid field "${f}" (allowed ${min}–${max})`);
        for (let i = a; i <= b; i += step) set.add(i);
      }
      return set;
    };
    const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MON = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const words = (f, unit, nm) => {
      if (f === '*') return `every ${unit}`;
      if (/^\*\/\d+$/.test(f)) return `every ${f.slice(2)} ${unit}s`;
      const d = x => nm ? nm[x] ?? x : x;
      return `${unit} ` + f.split(',').map(p => p.includes('-') ? p.split('/')[0].split('-').map(d).join(' through ') + (p.includes('/') ? ` every ${p.split('/')[1]}` : '') : d(p)).join(', ');
    };
    const go = () => {
      err.textContent = ''; next.replaceChildren();
      const presets = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
      const f = (presets[ex.value.trim()] || ex.value.trim()).split(/\s+/);
      try {
        if (f.length !== 5) throw new Error('Use 5 fields: minute hour day-of-month month day-of-week');
        const [mi, ho, dm, mo, dw] = [parseField(f[0], 0, 59), parseField(f[1], 0, 23), parseField(f[2], 1, 31), parseField(f[3], 1, 12), parseField(f[4].replace(/7/g, '0'), 0, 6)];
        let s = f[0] !== '*' && f[1] !== '*' && /^\d+$/.test(f[0]) && /^\d+$/.test(f[1]) ? `At ${f[1].padStart(2, '0')}:${f[0].padStart(2, '0')}` : `At ${words(f[0], 'minute')}, ${words(f[1], 'hour')}`;
        if (f[2] !== '*') s += `, on ${words(f[2], 'day-of-month')}`;
        if (f[3] !== '*') s += `, in ${words(f[3], 'month', MON).replace(/^month /, '')}`;
        if (f[4] !== '*') s += `, on ${words(f[4].replace(/7/g, '0'), 'day', DOW).replace(/^day /, '')}`;
        desc.textContent = s;
        const runs = []; const d = new Date(); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
        const domStar = f[2] === '*', dowStar = f[4] === '*';
        for (let i = 0; i < 600000 && runs.length < 8; i++) {
          const dayOk = domStar && dowStar ? true : domStar ? dw.has(d.getDay()) : dowStar ? dm.has(d.getDate()) : (dm.has(d.getDate()) || dw.has(d.getDay()));
          if (mo.has(d.getMonth() + 1) && dayOk && ho.has(d.getHours()) && mi.has(d.getMinutes())) runs.push(new Date(d));
          d.setMinutes(d.getMinutes() + 1);
        }
        next.append(h('div', { class: 'out-head' }, 'Next runs (local time)'), ...runs.map(r => h('div', {}, r.toLocaleString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))));
      } catch (e) { desc.textContent = ''; err.textContent = e.message; }
    };
    ex.addEventListener('input', debounce(go, 150));
    root.append(h('div', { class: 'panel stack' }, field('Cron expression', ex), h('div', { class: 'row' }, Object.entries({ 'Every minute': '* * * * *', 'Every 5 min': '*/5 * * * *', 'Hourly': '0 * * * *', 'Daily 9:00': '0 9 * * *', 'Weekdays 8:30': '30 8 * * 1-5', 'Mondays': '0 0 * * MON', 'Monthly': '0 0 1 * *' }).map(([k, v]) => h('button', { class: 'btn sm', onclick: () => { ex.value = v; go(); } }, k))), desc, err, next,
      h('div', { class: 'muted mono' }, '┌ minute (0–59)  ┌ hour (0–23)  ┌ day of month (1–31)  ┌ month (1–12)  ┌ day of week (0–6, Sun=0)')));
    go();
  }
});

const HTTP_CODES = [[100, 'Continue', 'Server received headers; client should send the body.'], [101, 'Switching Protocols', 'Upgrading, e.g. to WebSocket.'], [103, 'Early Hints', 'Preload hints before the final response.'], [200, 'OK', 'Request succeeded.'], [201, 'Created', 'A new resource was created.'], [202, 'Accepted', 'Accepted for processing, not finished.'], [204, 'No Content', 'Success with no body.'], [206, 'Partial Content', 'Range request served.'], [301, 'Moved Permanently', 'Resource has a new permanent URL.'], [302, 'Found', 'Temporary redirect.'], [303, 'See Other', 'Redirect to another URL with GET.'], [304, 'Not Modified', 'Cached version is still valid.'], [307, 'Temporary Redirect', 'Temporary redirect, same method.'], [308, 'Permanent Redirect', 'Permanent redirect, same method.'], [400, 'Bad Request', 'Malformed request.'], [401, 'Unauthorized', 'Authentication required or failed.'], [403, 'Forbidden', 'Authenticated but not allowed.'], [404, 'Not Found', 'Resource does not exist.'], [405, 'Method Not Allowed', 'HTTP method not supported for this resource.'], [406, 'Not Acceptable', 'Cannot produce a response matching Accept headers.'], [408, 'Request Timeout', 'Client took too long.'], [409, 'Conflict', 'Conflicts with current state.'], [410, 'Gone', 'Permanently removed.'], [411, 'Length Required', 'Content-Length header needed.'], [412, 'Precondition Failed', 'If-* header condition false.'], [413, 'Content Too Large', 'Body is too big.'], [414, 'URI Too Long', 'URL is too long.'], [415, 'Unsupported Media Type', 'Body format not supported.'], [416, 'Range Not Satisfiable', 'Requested range invalid.'], [418, "I'm a teapot", 'April Fools joke from RFC 2324.'], [422, 'Unprocessable Content', 'Well-formed but semantically invalid.'], [425, 'Too Early', 'Risk of replay.'], [428, 'Precondition Required', 'Conditional request required.'], [429, 'Too Many Requests', 'Rate limited.'], [431, 'Request Header Fields Too Large', 'Headers too big.'], [451, 'Unavailable For Legal Reasons', 'Blocked for legal reasons.'], [500, 'Internal Server Error', 'Generic server failure.'], [501, 'Not Implemented', 'Server does not support the functionality.'], [502, 'Bad Gateway', 'Invalid response from upstream.'], [503, 'Service Unavailable', 'Overloaded or down for maintenance.'], [504, 'Gateway Timeout', 'Upstream did not respond in time.'], [505, 'HTTP Version Not Supported', 'HTTP version not supported.'], [507, 'Insufficient Storage', 'Server cannot store the representation.'], [511, 'Network Authentication Required', 'Captive portal login needed.']];
Kit.add({
  id: 'http-status', cat: 'developer', icon: '🚦', name: 'HTTP Status Codes',
  desc: 'Every common status code with its meaning',
  render(root) {
    const q = input({ placeholder: 'Filter: 404, redirect, auth…', style: { width: '100%' } });
    const tb = h('tbody');
    const go = () => { const s = q.value.toLowerCase(); tb.replaceChildren(...HTTP_CODES.filter(c => c.join(' ').toLowerCase().includes(s)).map(([c, n, d]) => h('tr', {}, h('td', {}, h('b', { style: { color: c < 300 ? 'var(--ok)' : c < 400 ? 'var(--accent)' : c < 500 ? 'var(--warn)' : 'var(--bad)' } }, c)), h('td', {}, n), h('td', { class: 'muted' }, d)))); };
    q.addEventListener('input', go);
    root.append(h('div', { class: 'panel stack' }, q, h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, 'Code'), h('th', {}, 'Name'), h('th', {}, 'Meaning'))), tb))); go();
  }
});

Kit.add({
  id: 'code-minifier', cat: 'developer', icon: '🗜️', name: 'HTML / CSS Formatter & Minifier',
  desc: 'Beautify or minify CSS and HTML',
  render(root) {
    const lang = select([['css', 'CSS'], ['html', 'HTML']], 'css'), mode = select([['min', 'Minify'], ['fmt', 'Beautify']], 'min');
    const cssMin = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>~+])\s*/g, '$1').replace(/;}/g, '}').trim();
    const cssFmt = s => { let ind = 0; return cssMin(s).replace(/([{};])/g, '$1\n').split('\n').map(l => l.trim()).filter(Boolean).map(l => { if (l.startsWith('}')) ind--; const r = '  '.repeat(Math.max(ind, 0)) + l.replace(/:(?!\/\/)/, ': ').replace(/\{$/, ' {'); if (l.endsWith('{')) ind++; return r.endsWith('{') || r.endsWith('}') ? r : r.endsWith(';') ? r : r + ';'; }).join('\n'); };
    const htmlMin = s => s.replace(/<!--(?!\[if)[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
    const htmlFmt = s => { let ind = 0; const voids = /^<(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|!doctype)/i; return htmlMin(s).replace(/></g, '>\n<').split('\n').map(l => { if (/^<\//.test(l)) ind--; const r = '  '.repeat(Math.max(ind, 0)) + l; if (/^<[^/!]/.test(l) && !voids.test(l) && !/<\/[^>]+>$/.test(l) && !/\/>$/.test(l)) ind++; return r; }).join('\n'); };
    textTool(root, { sample: '/* card */\n.card {  color : red ;  margin: 0 auto; }\n@media (max-width: 600px) { .card { padding: 4px } }', controls: [field('Language', lang), field('Mode', mode)],
      run(s) { const f = { css: { min: cssMin, fmt: cssFmt }, html: { min: htmlMin, fmt: htmlFmt } }[lang.value][mode.value]; const out = f(s); return { out, info: `${fmtBytes(enc.encode(s).length)} → ${fmtBytes(enc.encode(out).length)}` }; } });
  }
});

Kit.add({
  id: 'code-playground', cat: 'developer', icon: '▶️', name: 'HTML / CSS / JS Playground',
  desc: 'Write code and see it run in a sandboxed frame',
  render(root) {
    const st = JSON.parse(localStorage.getItem('pk-play') || 'null') || { html: '<h1>Hello!</h1>\n<button id="b">Click me</button>', css: 'body { font-family: sans-serif; padding: 20px }\nh1 { color: #5b4bdb }', js: "document.getElementById('b').onclick = () => console.log('clicked at', new Date().toLocaleTimeString());" };
    const [hh, cc, jj] = ['html', 'css', 'js'].map(k => textarea({ value: st[k], style: { minHeight: '150px' } }));
    const frame = h('iframe', { sandbox: 'allow-scripts', style: { width: '100%', height: '320px', border: '1px solid var(--line)', borderRadius: '8px', background: '#fff' } });
    const con = h('div', { class: 'matchbox', style: { minHeight: '40px' } });
    window.addEventListener('message', e => { if (e.source === frame.contentWindow && e.data?.pk) con.append(h('div', { class: e.data.level === 'error' ? 'err' : '' }, e.data.msg)); });
    const run = () => {
      localStorage.setItem('pk-play', JSON.stringify({ html: hh.value, css: cc.value, js: jj.value })); con.replaceChildren();
      const shim = `<script>['log','warn','error','info'].forEach(l=>{const o=console[l];console[l]=(...a)=>{parent.postMessage({pk:1,level:l,msg:a.map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(' ')},'*');o.apply(console,a)}});window.onerror=(m,s,l)=>parent.postMessage({pk:1,level:'error',msg:m+' (line '+l+')'},'*');<\/script>`;
      const page = `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:">${shim}<style>${cc.value}</style></head><body>${hh.value}<script>${jj.value.replace(/<\/script/gi, '<\\/script')}<\/script></body></html>`;
      /* The local copy has a strict policy that frames inherit: see PLAY_BOOT in csp.js. */
      frame.srcdoc = window.STRICT_CSP ? `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src blob: '${PLAY_HASH}'; img-src data: blob:"></head><body><script type="application/json" id="pk">${JSON.stringify({ html: hh.value, css: cc.value, js: jj.value }).replace(/</g, '\\u003c')}<\/script><script>${PLAY_BOOT}<\/script></body></html>` : page;
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'cols3' }, field('HTML', hh), field('CSS', cc), field('JavaScript', jj)), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: run }, '▶ Run'), h('span', { class: 'muted' }, 'Sandboxed: no network access, no access to this page.')), frame, h('div', {}, h('div', { class: 'out-head' }, 'Console'), con)));
    root.addEventListener('input', debounce(run, 600)); run();
  }
});

Kit.add({
  id: 'gitignore', cat: 'developer', icon: '🙈', name: 'Gitignore Generator',
  desc: 'Combine templates for Node, Python, Go, Rust, IDEs and OSes',
  render(root) {
    const T = {
      Node: 'node_modules/\nnpm-debug.log*\nyarn-error.log\n.pnpm-store/\ndist/\nbuild/\n.env\n.env.*\n!.env.example\ncoverage/\n.cache/',
      Python: '__pycache__/\n*.py[cod]\n*.egg-info/\n.venv/\nvenv/\n.env\n.pytest_cache/\n.mypy_cache/\ndist/\nbuild/\n.ipynb_checkpoints/',
      Go: '/bin/\n*.exe\n*.test\n*.out\nvendor/\ngo.work',
      Rust: '/target/\n**/*.rs.bk\nCargo.lock # remove this line for binaries',
      Java: '*.class\n*.jar\n/target/\n/build/\n.gradle/\nout/',
      'Next.js': '.next/\nout/\nnext-env.d.ts\n.vercel',
      Swift: '.build/\nDerivedData/\n*.xcuserstate\nxcuserdata/\nPods/',
      Terraform: '.terraform/\n*.tfstate\n*.tfstate.*\ncrash.log\n*.tfvars',
      macOS: '.DS_Store\n.AppleDouble\n.LSOverride\n._*',
      Windows: 'Thumbs.db\nehthumbs.db\nDesktop.ini\n$RECYCLE.BIN/',
      Linux: '*~\n.directory\n.Trash-*',
      VSCode: '.vscode/*\n!.vscode/settings.json\n!.vscode/extensions.json',
      JetBrains: '.idea/\n*.iml',
      Vim: '*.swp\n*.swo\nSession.vim',
    };
    const boxes = Object.keys(T).map(k => check(k, ['Node', 'macOS', 'VSCode'].includes(k)));
    const out = outputBox('.gitignore', 320);
    const go = () => { out.value = boxes.filter(b => b.checked).map(b => `# ${b.textContent}\n${T[b.textContent]}`).join('\n\n') + '\n'; };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, boxes), out, h('button', { class: 'btn primary', style: { alignSelf: 'flex-start' }, onclick: () => download(out.value, '.gitignore', 'text/plain') }, 'Download .gitignore')));
    root.addEventListener('change', go); go();
  }
});
