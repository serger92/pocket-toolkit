/* More tools: utilities, design, social, security, files, media, developer. */

/* ---------- Scientific calculator (own parser, no eval) ---------- */
function evalExpr(src, deg) {
  const toks = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|\*\*|[-+*/^%!(),]/gi);
  if (!toks || toks.join('') !== src.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi')) throw new Error('Unexpected character');
  let i = 0; const peek = () => toks[i], next = () => toks[i++];
  const ang = x => deg ? x * Math.PI / 180 : x, inv = x => deg ? x * 180 / Math.PI : x;
  const fact = n => { if (n < 0 || !Number.isInteger(n)) throw new Error('Factorial needs a whole number ≥ 0'); let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
  const F = { sin: x => Math.sin(ang(x)), cos: x => Math.cos(ang(x)), tan: x => Math.tan(ang(x)), asin: x => inv(Math.asin(x)), acos: x => inv(Math.acos(x)), atan: x => inv(Math.atan(x)), sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, ln: Math.log, log: Math.log10, log2: Math.log2, abs: Math.abs, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round };
  const C = { pi: Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2, tau: 2 * Math.PI };
  const prim = () => {
    const t = next();
    if (t === undefined) throw new Error('Incomplete expression');
    if (t === '(') { const v = expr(); if (next() !== ')') throw new Error('Missing )'); return v; }
    if (t === '-') return -unary();
    if (t === '+') return unary();
    if (/^\d|^\./.test(t)) return parseFloat(t);
    const k = t.toLowerCase();
    if (k in C) return C[k];
    if (k === 'ans') return evalExpr.ans ?? 0;
    if (k in F) { const v = peek() === '(' ? prim() : unary(); return F[k](v); }
    if (k === 'ncr' || k === 'npr' || k === 'pow' || k === 'max' || k === 'min') { if (next() !== '(') throw new Error(k + ' needs (a, b)'); const a = expr(); if (next() !== ',') throw new Error(k + ' needs two values'); const b = expr(); if (next() !== ')') throw new Error('Missing )'); return k === 'pow' ? a ** b : k === 'max' ? Math.max(a, b) : k === 'min' ? Math.min(a, b) : k === 'npr' ? fact(a) / fact(a - b) : fact(a) / (fact(b) * fact(a - b)); }
    throw new Error(`Unknown "${t}"`);
  };
  const post = () => { let v = prim(); while (peek() === '!' || peek() === '%') v = next() === '!' ? fact(v) : v / 100; return v; };
  const unary = () => { if (peek() === '-') { next(); return -unary(); } if (peek() === '+') { next(); return unary(); } return pow(); };
  const pow = () => { const b = post(); if (peek() === '^' || peek() === '**') { next(); return b ** unary(); } return b; };
  const term = () => { let v = unary(); while (peek() === '*' || peek() === '/' || (peek() && /^[\d.(a-z]/i.test(peek()))) { const op = /^[*/]$/.test(peek()) ? next() : '*'; const r = unary(); v = op === '*' ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (peek() === '+' || peek() === '-') v = next() === '+' ? v + term() : v - term(); return v; };
  const v = expr(); if (i < toks.length) throw new Error(`Unexpected "${toks[i]}"`); return v;
}
Kit.add({
  id: 'scientific-calculator', cat: 'utilities', icon: '🧮', name: 'Scientific Calculator',
  desc: 'Trig, logs, powers, roots, factorials, nCr, memory and history',
  render(root) {
    const disp = input({ value: '', placeholder: 'e.g. sin(30) + 2^10 / 3!', style: { width: '100%', fontSize: '20px', fontFamily: 'var(--mono)', textAlign: 'right' } });
    const res = h('div', { class: 'big-code', style: { textAlign: 'right', fontSize: '30px', minHeight: '44px' } }), hist = h('div', { class: 'list-items' });
    const mode = select([['deg', 'DEG'], ['rad', 'RAD']], 'deg'); let mem = 0;
    const live = () => { try { const v = evalExpr(disp.value, mode.value === 'deg'); res.textContent = disp.value.trim() ? '= ' + +v.toPrecision(14) : ''; res.style.color = ''; } catch { res.style.color = 'var(--muted)'; } };
    const eq = () => { try { const v = +evalExpr(disp.value, mode.value === 'deg').toPrecision(14); evalExpr.ans = v; hist.prepend(h('div', {}, h('span', { class: 'mono' }, disp.value + ' = ' + v), h('button', { class: 'btn sm', onclick: () => { disp.value = String(v); live(); } }, 'Use'))); disp.value = String(v); live(); } catch (e) { res.textContent = e.message; res.style.color = 'var(--bad)'; } };
    const ins = s => { const p = disp.selectionStart ?? disp.value.length; disp.value = disp.value.slice(0, p) + s + disp.value.slice(disp.selectionEnd ?? p); disp.focus(); disp.selectionStart = disp.selectionEnd = p + s.length; live(); };
    const keys = ['sin(', 'cos(', 'tan(', 'ln(', 'log(', '(', ')', 'C', 'asin(', 'acos(', 'atan(', 'sqrt(', '^', '!', '%', '⌫', '7', '8', '9', '÷', 'π', 'e', 'nCr(', 'MC', '4', '5', '6', '×', 'x²', '1/x', 'abs(', 'MR', '1', '2', '3', '−', 'EXP', 'ans', ',', 'M+', '0', '.', '=', '+'];
    const pad = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: '6px' } }, keys.map(k => h('button', { class: 'btn' + (k === '=' ? ' primary' : ''), style: { padding: '10px 0', ...(k === '=' ? { gridColumn: 'span 2' } : {}) }, onclick: () => {
      if (k === '=') eq(); else if (k === 'C') { disp.value = ''; live(); } else if (k === '⌫') { disp.value = disp.value.slice(0, -1); live(); }
      else if (k === 'x²') ins('^2'); else if (k === '1/x') { disp.value = `1/(${disp.value})`; live(); } else if (k === 'EXP') ins('*10^');
      else if (k === 'MC') { mem = 0; toast('Memory cleared'); } else if (k === 'MR') ins(String(mem)); else if (k === 'M+') { try { mem += evalExpr(disp.value, mode.value === 'deg'); toast('M = ' + mem); } catch { } }
      else ins(k === 'nCr(' ? 'ncr(' : k);
    } }, k)));
    disp.addEventListener('input', live); disp.addEventListener('keydown', e => { if (e.key === 'Enter') eq(); }); mode.addEventListener('change', live);
    root.append(h('div', { class: 'cols' }, h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Angle', mode), h('span', { class: 'muted' }, 'Type freely or use the keys. Enter = evaluate. Supports ans, pi, e, nCr(n,r), nPr, pow, min, max.')), disp, res, pad),
      h('div', { class: 'panel stack' }, h('b', {}, 'History'), hist)));
    disp.focus();
  }
});

/* ---------- Time zones ---------- */
const ZONES = ['UTC', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'America/Sao_Paulo', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Moscow', 'Africa/Lagos', 'Africa/Johannesburg', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland'];
function zoneOffsetMin(tz, d) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map(x => [x.type, x.value])); return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - d.getTime()) / 60000; }
Kit.add({
  id: 'time-zone-converter', cat: 'utilities', icon: '🌍', name: 'Time Zone Converter & World Clock',
  desc: 'Compare a moment across cities and time zones',
  render(root) {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone, all = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ZONES;
    const now = new Date(); const dt = input({ type: 'datetime-local', value: new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) });
    const from = select(all, all.includes(local) ? local : 'UTC'), live = check('Live (now)', true), add = select([['', '+ Add a zone…'], ...all], ''), tbl = h('div');
    let zones = (() => { try { return JSON.parse(localStorage.getItem('pk-zones')) || ZONES.slice(0, 9); } catch { return ZONES.slice(0, 9); } })();
    const go = () => {
      let t; if (live.checked) t = new Date(); else { const [d, tm] = dt.value.split('T'); const naive = new Date(d + 'T' + tm + 'Z'); t = new Date(naive - zoneOffsetMin(from.value, naive) * 6e4); }
      tbl.replaceChildren(h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Zone'), h('th', {}, 'Time'), h('th', {}, 'Date'), h('th', {}, 'UTC offset'), h('th', {}, '')), zones.map((z, i) => { const off = zoneOffsetMin(z, t), hr = +new Intl.DateTimeFormat('en-US', { timeZone: z, hour: 'numeric', hourCycle: 'h23' }).format(t);
        return h('tr', {}, h('td', {}, z.replace(/_/g, ' ')), h('td', { class: 'mono', style: { fontSize: '16px', fontWeight: 700, color: hr >= 8 && hr < 18 ? 'var(--ok)' : hr >= 22 || hr < 6 ? 'var(--muted)' : 'var(--text)' } }, t.toLocaleTimeString([], { timeZone: z, hour: '2-digit', minute: '2-digit' })), h('td', {}, t.toLocaleDateString([], { timeZone: z, weekday: 'short', month: 'short', day: 'numeric' })), h('td', { class: 'mono' }, 'UTC' + (off >= 0 ? '+' : '−') + String(Math.floor(Math.abs(off) / 60)).padStart(2, '0') + ':' + String(Math.abs(off) % 60).padStart(2, '0')), h('td', {}, h('button', { class: 'btn sm', onclick: () => { zones.splice(i, 1); save(); go(); } }, '✕'))); })),
        h('div', { class: 'muted' }, 'Green = working hours (8–18), grey = night.'));
    };
    const save = () => { try { localStorage.setItem('pk-zones', JSON.stringify(zones)); } catch { } };
    add.addEventListener('change', () => { if (add.value && !zones.includes(add.value)) { zones.push(add.value); save(); } add.value = ''; go(); });
    const iv = setInterval(() => { if (!tbl.isConnected) return clearInterval(iv); if (live.checked) go(); }, 15000);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, live, field('Date & time', dt), field('In zone', from), field('Compare', add)), tbl));
    root.addEventListener('input', go); root.addEventListener('change', e => { if (e.target !== add) { if (e.target === dt || e.target === from) live.checked = false; go(); } }); go();
  }
});

Kit.add({
  id: 'countdown', cat: 'utilities', icon: '⌛', name: 'Countdown to a Date',
  desc: 'Live countdown to (or time since) any date',
  render(root) {
    const ny = new Date(new Date().getFullYear() + 1, 0, 1);
    const when = input({ type: 'datetime-local', value: new Date(ny - ny.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) }), label = input({ value: 'New Year', style: { width: '200px' } });
    const big = h('div', { class: 'stats' }), title = h('div', { style: { fontSize: '20px', fontWeight: 700 } });
    const tick = () => { if (!big.isConnected) return clearInterval(iv); const d = new Date(when.value) - Date.now(), a = Math.abs(d) / 1000; title.textContent = `${d >= 0 ? 'Until' : 'Since'} ${label.value}`; big.replaceChildren(...[['Days', Math.floor(a / 86400)], ['Hours', Math.floor(a / 3600) % 24], ['Minutes', Math.floor(a / 60) % 60], ['Seconds', Math.floor(a) % 60]].map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v', style: { fontSize: '34px' } }, v), h('div', { class: 'k' }, k)))); };
    const iv = setInterval(tick, 1000);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Event', label), field('Date & time', when)), title, big)); root.addEventListener('input', tick); tick();
  }
});

Kit.add({
  id: 'pomodoro', cat: 'utilities', icon: '🍅', name: 'Pomodoro Timer',
  desc: 'Focus and break rounds (25/5/15) with a sound',
  render(root) {
    const focus = num(25, { width: '70px' }), brk = num(5, { width: '70px' }), longB = num(15, { width: '70px' });
    let phase = 'Focus', left = 25 * 60, running = false, round = 1, iv;
    const disp = h('div', { class: 'big-code', style: { fontSize: '64px' } }), ph = h('div', { style: { fontSize: '18px', fontWeight: 700 } }), btn = h('button', { class: 'btn primary' }, 'Start');
    const beep = () => { try { const a = new AudioContext(); [0, .3].forEach(d => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 660; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.25, a.currentTime + d); o.start(a.currentTime + d); o.stop(a.currentTime + d + .2); }); } catch { } };
    const show = () => { disp.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; ph.textContent = `${phase} · round ${round}`; ph.style.color = phase === 'Focus' ? 'var(--bad)' : 'var(--ok)'; };
    const nextPhase = () => { beep(); if (phase === 'Focus') { phase = round % 4 === 0 ? 'Long break' : 'Break'; left = (phase === 'Break' ? +brk.value : +longB.value) * 60; } else { phase = 'Focus'; round++; left = +focus.value * 60; } toast(phase + '!'); };
    btn.onclick = () => { running = !running; btn.textContent = running ? 'Pause' : 'Start'; clearInterval(iv); if (running) iv = setInterval(() => { if (!disp.isConnected) return clearInterval(iv); left--; if (left <= 0) nextPhase(); show(); }, 1000); };
    root.append(h('div', { class: 'panel stack', style: { alignItems: 'center', textAlign: 'center' } }, ph, disp, h('div', { class: 'row' }, btn, h('button', { class: 'btn', onclick: () => { left = 1; } }, 'Skip'), h('button', { class: 'btn', onclick: () => { clearInterval(iv); running = false; btn.textContent = 'Start'; phase = 'Focus'; round = 1; left = +focus.value * 60; show(); } }, 'Reset')),
      h('div', { class: 'row' }, field('Focus (min)', focus), field('Break', brk), field('Long break', longB))));
    show();
  }
});

/* ---------- Barcodes ---------- */
const EAN = { L: ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], G: ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'], R: ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'], P: ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'] };
const eanCheck = (digits, firstWeight) => { let s = 0; [...digits].reverse().forEach((d, i) => s += +d * (i % 2 === 0 ? 3 : 1)); return (10 - s % 10) % 10; };
function eanBits(code, type) {
  if (type === 'upc') code = '0' + code;
  const n = type === 'ean8' ? 7 : 12; code = code.replace(/\D/g, '');
  if (code.length === n) code += eanCheck(code); else if (code.length === n + 1) { if (eanCheck(code.slice(0, n)) !== +code[n]) throw new Error(`Wrong check digit; it should be ${eanCheck(code.slice(0, n))}`); } else throw new Error(`Enter ${type === 'upc' ? '11 or 12' : n + ' or ' + (n + 1)} digits`);
  let bits = '101';
  if (type === 'ean8') { bits += [...code.slice(0, 4)].map(d => EAN.L[d]).join('') + '01010' + [...code.slice(4)].map(d => EAN.R[d]).join(''); }
  else { const par = EAN.P[code[0]]; bits += [...code.slice(1, 7)].map((d, i) => EAN[par[i]][d]).join('') + '01010' + [...code.slice(7)].map(d => EAN.R[d]).join(''); }
  return { bits: bits + '101', code };
}
Kit.add({
  id: 'barcode-generator', cat: 'utilities', icon: '▮▯', name: 'Barcode Generator (EAN-13, UPC-A, EAN-8)',
  desc: 'Retail barcodes with automatic check digit, as PNG or SVG',
  render(root) {
    const type = select([['ean13', 'EAN-13'], ['upc', 'UPC-A'], ['ean8', 'EAN-8']], 'ean13'), code = input({ value: '400638133393', style: { width: '200px', fontFamily: 'var(--mono)' } }), scale = num(3, { min: 1, max: 10, width: '70px' });
    const cv = h('canvas', { class: 'preview-img', style: { background: '#fff' } }), err = h('div', { class: 'err' }), full = h('div', { class: 'mono' });
    let last = null;
    const draw = () => {
      err.textContent = '';
      try {
        const { bits, code: c } = eanBits(code.value, type.value); last = { bits, c }; const s = +scale.value || 3, q = 11, H = 70;
        cv.width = (bits.length + 2 * q) * s; cv.height = (H + 14) * s; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#000';
        const guard = i => i < 3 || i >= bits.length - 3 || (i >= bits.length / 2 - 2.5 && i < bits.length / 2 + 2.5);
        [...bits].forEach((b, i) => { if (b === '1') x.fillRect((q + i) * s, 4 * s, s, (guard(i) ? H + 6 : H) * s); });
        x.font = `${10 * s}px monospace`; x.textAlign = 'center'; const shown = type.value === 'upc' ? c.slice(1) : c; x.fillText(shown, cv.width / 2, (H + 13) * s);
        full.textContent = 'Full code: ' + shown;
      } catch (e) { err.textContent = e.message; }
    };
    const svg = () => last ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${last.bits.length + 22} 84"><rect width="100%" height="100%" fill="#fff"/>${[...last.bits].map((b, i) => b === '1' ? `<rect x="${11 + i}" y="4" width="1" height="70"/>` : '').join('')}<text x="50%" y="83" font-family="monospace" font-size="10" text-anchor="middle">${type.value === 'upc' ? last.c.slice(1) : last.c}</text></svg>` : '';
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Type', type), field('Digits (check digit optional)', code), field('Bar width (px)', scale)), err, cv, full,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: async () => download(await canvasBlob(cv), `barcode-${last?.c}.png`) }, '⬇ PNG'), h('button', { class: 'btn', onclick: () => download(svg(), `barcode-${last?.c}.svg`, 'image/svg+xml') }, '⬇ SVG'), copyBtn(svg, 'Copy SVG'))));
    root.addEventListener('input', debounce(draw, 80)); root.addEventListener('change', draw); draw();
  }
});

/* ---------- Random ---------- */
Kit.add({
  id: 'random-color', cat: 'design', icon: '🎲', name: 'Random Color Generator',
  desc: 'Random colors and palettes with HEX, RGB and HSL',
  render(root) {
    const n = num(12, { min: 1, max: 60, width: '70px' }), mood = select([['any', 'Any'], ['pastel', 'Pastel'], ['vivid', 'Vivid'], ['dark', 'Dark'], ['muted', 'Muted']], 'any'), out = h('div', { class: 'swatches' });
    const go = () => { const r = { any: [0, 100, 20, 80], pastel: [50, 80, 80, 90], vivid: [75, 100, 45, 60], dark: [30, 80, 15, 32], muted: [10, 35, 40, 70] }[mood.value]; out.replaceChildren(...Array.from({ length: +n.value || 12 }, () => { const hx = Color.fromHsl(randInt(360), r[0] + randInt(r[1] - r[0] + 1), r[2] + randInt(r[3] - r[2] + 1)), c = Color.parse(hx); return swatch(hx, `rgb ${c.r},${c.g},${c.b}`); })); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('How many', n), field('Style', mood), h('button', { class: 'btn primary', onclick: go }, '🎲 Generate')), out, h('div', { class: 'muted' }, 'Click a swatch to copy its HEX.')));
    root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'random-name', cat: 'utilities', icon: '👤', name: 'Random Name & Username Generator',
  desc: 'Made-up names, usernames and emails for testing',
  render(root) {
    const n = num(15, { min: 1, max: 200, width: '70px' }), out = outputBox('Names', 300), fmt = select([['full', 'Full name'], ['user', 'Username'], ['email', 'Email'], ['all', 'All three (CSV)']], 'full');
    const adj = 'swift quiet brave lucky cosmic sunny clever fuzzy silent wild golden misty rapid gentle bold'.split(' '), noun = 'otter falcon maple comet river panda tiger cedar pixel ember lynx harbor willow nova raven'.split(' ');
    const go = () => { const rows = Array.from({ length: +n.value || 1 }, () => { const f = pick(MOCK.first), l = pick(MOCK.last), u = `${pick(adj)}_${pick(noun)}${randInt(100)}`, e = `${f}.${l}@example.com`.toLowerCase(); return fmt.value === 'full' ? `${f} ${l}` : fmt.value === 'user' ? u : fmt.value === 'email' ? e : [`${f} ${l}`, u, e].join(','); }); out.value = (fmt.value === 'all' ? 'name,username,email\n' : '') + rows.join('\n'); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('How many', n), field('Format', fmt), h('button', { class: 'btn primary', onclick: go }, '🎲 Generate')), out, h('div', { class: 'muted' }, 'Emails use example.com so they never reach a real inbox.')));
    root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'pin-generator', cat: 'security', icon: '🔢', name: 'PIN Generator',
  desc: 'Random numeric PINs, avoiding weak patterns',
  render(root) {
    const len = num(6, { min: 3, max: 12, width: '70px' }), cnt = num(8, { min: 1, max: 50, width: '70px' }), strong = check('Avoid repeats & sequences (1111, 1234)', true), out = h('div', { class: 'list-items' });
    const weak = p => /(\d)\1{2,}/.test(p) || '0123456789012'.includes(p) || '9876543210987'.includes(p) || /^(19|20)\d\d$/.test(p);
    const go = () => { const r = []; while (r.length < +cnt.value) { const p = Array.from({ length: +len.value }, () => randInt(10)).join(''); if (strong.checked && weak(p)) continue; r.push(p); } out.replaceChildren(...r.map(p => h('div', {}, h('span', { class: 'mono', style: { fontSize: '20px', letterSpacing: '.15em' } }, p), copyBtn(p)))); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Digits', len), field('How many', cnt), strong, h('button', { class: 'btn primary', onclick: go }, '↻ Generate')), out));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

/* ---------- Design: CSS generators ---------- */
function cssGen(root, controls, build, previewStyle = {}) {
  const prev = h('div', { style: { padding: '50px 20px', borderRadius: '12px', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '240px', ...previewStyle } }), out = outputBox('CSS', 120);
  const go = () => { const r = build(prev); out.value = r; };
  root.append(h('div', { class: 'panel stack' }, h('div', { class: 'cols' }, prev, h('div', { class: 'stack' }, controls)), out));
  root.addEventListener('input', go); root.addEventListener('change', go); go();
}
const rng = (min, max, val, step = 1) => input({ type: 'range', min, max, value: val, step });

Kit.add({
  id: 'type-scale', cat: 'design', icon: '🔠', name: 'Type Scale Generator',
  desc: 'Modular typographic scale as CSS variables',
  render(root) {
    const base = num(16, { width: '80px' }), ratio = select([['1.067', 'Minor second 1.067'], ['1.125', 'Major second 1.125'], ['1.2', 'Minor third 1.2'], ['1.25', 'Major third 1.25'], ['1.333', 'Perfect fourth 1.333'], ['1.414', 'Augmented fourth 1.414'], ['1.5', 'Perfect fifth 1.5'], ['1.618', 'Golden 1.618']], '1.25'), font = select(['system-ui', 'Georgia, serif', 'Inter, sans-serif', 'ui-monospace, monospace'], 'system-ui'), sample = input({ value: 'The quick brown fox', style: { width: '220px' } });
    const list = h('div', { class: 'stack' }), out = outputBox('CSS', 200);
    const names = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl'];
    const go = () => { const sizes = names.map((n, i) => [n, +base.value * Math.pow(+ratio.value, i - 2)]); list.replaceChildren(...sizes.slice().reverse().map(([n, s]) => h('div', { style: { display: 'flex', gap: '14px', alignItems: 'baseline', overflow: 'hidden', whiteSpace: 'nowrap' } }, h('span', { class: 'muted mono', style: { width: '120px', flex: 'none' } }, `${n} · ${s.toFixed(1)}px`), h('span', { style: { fontSize: s + 'px', fontFamily: font.value, lineHeight: 1.2 } }, sample.value)))); out.value = ':root {\n' + sizes.map(([n, s]) => `  --text-${n}: ${+(s / 16).toFixed(4)}rem; /* ${s.toFixed(2)}px */`).join('\n') + '\n}'; };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Base size (px)', base), field('Ratio', ratio), field('Font', font), field('Sample', sample)), list, out));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'text-shadow', cat: 'design', icon: '🅃', name: 'Text Shadow Generator',
  desc: 'Soft, glow, 3D, long and neo-brutal text shadows',
  render(root) {
    const style = select(['soft', 'glow', '3D', 'long', 'outline', 'neo-brutal'], '3D'), color = input({ type: 'color', value: '#ff6b6b' }), txtc = input({ type: 'color', value: '#ffffff' }), bg = input({ type: 'color', value: '#2b2d42' }), depth = rng(1, 30, 6), text = input({ value: 'Shadow', style: { width: '160px' } });
    const t = h('div', { style: { fontSize: '64px', fontWeight: 900, fontFamily: 'system-ui' } });
    cssGen(root, [field('Style', style), field('Text', text), field('Shadow color', color), field('Text color', txtc), field('Background', bg), field('Size / depth', depth)], prev => {
      const d = +depth.value, c = color.value; let s;
      if (style.value === 'soft') s = `0 ${d / 2}px ${d * 2}px ${c}99`;
      else if (style.value === 'glow') s = [1, 2, 4].map(m => `0 0 ${d * m}px ${c}`).join(', ');
      else if (style.value === '3D') s = Array.from({ length: d }, (_, i) => `${i + 1}px ${i + 1}px 0 ${c}`).join(', ');
      else if (style.value === 'long') s = Array.from({ length: d * 4 }, (_, i) => `${i + 1}px ${i + 1}px 0 ${c}${Math.round(255 * (1 - i / (d * 4))).toString(16).padStart(2, '0')}`).join(', ');
      else if (style.value === 'outline') s = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, y]) => `${x * d / 3}px ${y * d / 3}px 0 ${c}`).join(', ');
      else s = `${d}px ${d}px 0 #000`;
      t.textContent = text.value; t.style.textShadow = s; t.style.color = txtc.value; prev.style.background = bg.value; if (!t.isConnected) prev.append(t);
      return `color: ${txtc.value};\ntext-shadow: ${s};`;
    });
  }
});

Kit.add({
  id: 'glassmorphism', cat: 'design', icon: '🧊', name: 'Glassmorphism Generator',
  desc: 'Frosted-glass cards with backdrop blur',
  render(root) {
    const blur = rng(0, 40, 14), op = rng(0, 100, 22), sat = rng(100, 200, 160), border = rng(0, 100, 35), tint = input({ type: 'color', value: '#ffffff' }), rad = rng(0, 40, 18);
    const card = h('div', { style: { width: '240px', height: '150px', padding: '20px', color: '#fff', fontWeight: 600 } }, 'Frosted glass');
    cssGen(root, [field('Blur', blur), field('Opacity', op), field('Saturation %', sat), field('Border opacity', border), field('Tint', tint), field('Radius', rad)], prev => {
      const c = Color.parse(tint.value), css = `background: rgba(${c.r}, ${c.g}, ${c.b}, ${op.value / 100});\nbackdrop-filter: blur(${blur.value}px) saturate(${sat.value}%);\n-webkit-backdrop-filter: blur(${blur.value}px) saturate(${sat.value}%);\nborder: 1px solid rgba(${c.r}, ${c.g}, ${c.b}, ${border.value / 100});\nborder-radius: ${rad.value}px;\nbox-shadow: 0 8px 32px rgba(0, 0, 0, .18);`;
      card.style.cssText = card.style.cssText.split(';').filter(x => /width|height|padding|color|font-weight/.test(x)).join(';') + ';' + css.replace(/\n/g, ' ');
      prev.style.background = 'radial-gradient(circle at 25% 30%, #ff7a59 0 70px, transparent 72px), radial-gradient(circle at 75% 70%, #7c4dff 0 90px, transparent 92px), linear-gradient(135deg, #1e3c72, #2a5298)'; if (!card.isConnected) prev.append(card);
      return css;
    });
  }
});

Kit.add({
  id: 'neumorphism', cat: 'design', icon: '⚪', name: 'Neumorphism Generator',
  desc: 'Soft UI surfaces: flat, concave, convex and pressed',
  render(root) {
    const base = input({ type: 'color', value: '#e0e5ec' }), dist = rng(2, 40, 14), blur = rng(4, 80, 28), inten = rng(5, 50, 18), rad = rng(0, 80, 30), shape = select(['flat', 'concave', 'convex', 'pressed'], 'flat');
    const el = h('div', { style: { width: '170px', height: '170px' } });
    cssGen(root, [field('Base color', base), field('Shape', shape), field('Distance', dist), field('Blur', blur), field('Intensity', inten), field('Radius', rad)], prev => {
      const c = Color.parse(base.value), hsl = Color.rgbToHsl(c), k = +inten.value, d = dist.value, b = blur.value;
      const dark = Color.fromHsl(hsl.h, hsl.s, hsl.l - k), light = Color.fromHsl(hsl.h, hsl.s, Math.min(100, hsl.l + k));
      const shadow = shape.value === 'pressed' ? `inset ${d}px ${d}px ${b}px ${dark}, inset -${d}px -${d}px ${b}px ${light}` : `${d}px ${d}px ${b}px ${dark}, -${d}px -${d}px ${b}px ${light}`;
      const bgc = shape.value === 'concave' ? `linear-gradient(145deg, ${Color.fromHsl(hsl.h, hsl.s, hsl.l - 4)}, ${Color.fromHsl(hsl.h, hsl.s, hsl.l + 4)})` : shape.value === 'convex' ? `linear-gradient(145deg, ${Color.fromHsl(hsl.h, hsl.s, hsl.l + 4)}, ${Color.fromHsl(hsl.h, hsl.s, hsl.l - 4)})` : base.value;
      Object.assign(el.style, { background: bgc, boxShadow: shadow, borderRadius: rad.value + 'px' }); prev.style.background = base.value; if (!el.isConnected) prev.append(el);
      return `border-radius: ${rad.value}px;\nbackground: ${bgc};\nbox-shadow: ${shadow};`;
    });
  }
});

Kit.add({
  id: 'css-button', cat: 'design', icon: '🔘', name: 'CSS Button Generator',
  desc: 'Solid, outline, soft, pill and neo-brutal buttons with hover states',
  render(root) {
    const style = select(['solid', 'outline', 'soft', 'gradient', 'neo-brutal'], 'solid'), color = input({ type: 'color', value: '#5b4bdb' }), rad = rng(0, 40, 10), padY = rng(4, 30, 12), padX = rng(8, 60, 24), fs = rng(11, 28, 16), label = input({ value: 'Get started', style: { width: '160px' } });
    const styleEl = h('style'), btn = h('button', { class: 'pk-btn' });
    cssGen(root, [field('Style', style), field('Label', label), field('Color', color), field('Radius', rad), field('Padding Y', padY), field('Padding X', padX), field('Font size', fs)], prev => {
      const c = color.value, hsl = Color.rgbToHsl(Color.parse(c)), dark = Color.fromHsl(hsl.h, hsl.s, hsl.l - 10), soft = Color.fromHsl(hsl.h, Math.min(100, hsl.s), 92);
      const common = `  font: 600 ${fs.value}px/1 system-ui, sans-serif;\n  padding: ${padY.value}px ${padX.value}px;\n  border-radius: ${rad.value}px;\n  cursor: pointer;\n  transition: transform .15s, background .15s, box-shadow .15s;`;
      const v = { solid: [`  background: ${c};\n  color: #fff;\n  border: 0;`, `  background: ${dark};`], outline: [`  background: transparent;\n  color: ${c};\n  border: 2px solid ${c};`, `  background: ${c};\n  color: #fff;`], soft: [`  background: ${soft};\n  color: ${dark};\n  border: 0;`, `  background: ${Color.fromHsl(hsl.h, hsl.s, 86)};`], gradient: [`  background: linear-gradient(135deg, ${c}, ${Color.fromHsl(hsl.h + 40, hsl.s, hsl.l + 5)});\n  color: #fff;\n  border: 0;\n  box-shadow: 0 6px 20px ${c}55;`, `  transform: translateY(-2px);\n  box-shadow: 0 10px 26px ${c}77;`], 'neo-brutal': [`  background: ${c};\n  color: #fff;\n  border: 3px solid #000;\n  box-shadow: 5px 5px 0 #000;`, `  transform: translate(2px, 2px);\n  box-shadow: 3px 3px 0 #000;`] }[style.value];
      const css = `.btn {\n${common}\n${v[0]}\n}\n.btn:hover {\n${v[1]}\n}\n.btn:active { transform: scale(.97); }\n.btn:focus-visible { outline: 3px solid ${c}66; outline-offset: 2px; }`;
      styleEl.textContent = css.replace(/\.btn/g, '.pk-btn'); btn.textContent = label.value; prev.style.background = '#f7f7f9'; if (!btn.isConnected) prev.append(styleEl, btn);
      return css;
    });
  }
});

Kit.add({
  id: 'css-pattern', cat: 'design', icon: '▦', name: 'CSS Pattern Generator',
  desc: 'Dots, grids, stripes, checks, zigzags and waves as pure CSS backgrounds',
  render(root) {
    const kind = select(['dots', 'grid', 'stripes', 'diagonal', 'checks', 'zigzag', 'cross', 'polka'], 'dots'), fg = input({ type: 'color', value: '#5b4bdb' }), bg = input({ type: 'color', value: '#f1efff' }), size = rng(6, 80, 24);
    cssGen(root, [field('Pattern', kind), field('Foreground', fg), field('Background', bg), field('Size', size)], prev => {
      const s = +size.value, a = fg.value, b = bg.value;
      const P = {
        dots: `background-color: ${b};\nbackground-image: radial-gradient(${a} ${s / 8}px, transparent ${s / 8 + .5}px);\nbackground-size: ${s}px ${s}px;`,
        grid: `background-color: ${b};\nbackground-image: linear-gradient(${a} 1px, transparent 1px), linear-gradient(90deg, ${a} 1px, transparent 1px);\nbackground-size: ${s}px ${s}px;`,
        stripes: `background: repeating-linear-gradient(90deg, ${a} 0 ${s / 2}px, ${b} ${s / 2}px ${s}px);`,
        diagonal: `background: repeating-linear-gradient(45deg, ${a} 0 ${s / 4}px, ${b} ${s / 4}px ${s / 2}px);`,
        checks: `background-color: ${b};\nbackground-image: conic-gradient(${a} 25%, transparent 0 50%, ${a} 0 75%, transparent 0);\nbackground-size: ${s}px ${s}px;`,
        zigzag: `background-color: ${b};\nbackground-image: linear-gradient(135deg, ${a} 25%, transparent 25%), linear-gradient(225deg, ${a} 25%, transparent 25%), linear-gradient(45deg, ${a} 25%, transparent 25%), linear-gradient(315deg, ${a} 25%, ${b} 25%);\nbackground-position: ${s / 2}px 0, ${s / 2}px 0, 0 0, 0 0;\nbackground-size: ${s}px ${s}px;`,
        cross: `background-color: ${b};\nbackground-image: linear-gradient(${a} 2px, transparent 2px), linear-gradient(90deg, ${a} 2px, transparent 2px), linear-gradient(${a}55 1px, transparent 1px), linear-gradient(90deg, ${a}55 1px, ${b} 1px);\nbackground-size: ${s * 4}px ${s * 4}px, ${s * 4}px ${s * 4}px, ${s}px ${s}px, ${s}px ${s}px;`,
        polka: `background-color: ${b};\nbackground-image: radial-gradient(${a} ${s / 6}px, transparent ${s / 6 + .5}px), radial-gradient(${a} ${s / 6}px, ${b} ${s / 6 + .5}px);\nbackground-size: ${s}px ${s}px;\nbackground-position: 0 0, ${s / 2}px ${s / 2}px;`,
      }[kind.value];
      prev.style.cssText = prev.style.cssText.split(';').filter(x => /padding|border-radius|display|justify|align|min-height/.test(x)).join(';') + ';' + P.replace(/\n/g, ' ');
      return P;
    });
  }
});

Kit.add({
  id: 'background-generator', cat: 'design', icon: '🌌', name: 'Mesh Gradient & Background Generator',
  desc: 'Soft mesh gradients and grainy wallpapers as PNG at any size',
  render(root) {
    const w = num(1920, { width: '90px' }), hh = num(1080, { width: '90px' }), blobs = num(5, { min: 2, max: 10, width: '70px' }), grain = rng(0, 60, 12), cols = [0, 1, 2, 3].map(i => input({ type: 'color', value: ['#ff9a8b', '#7c4dff', '#4facfe', '#ffd86b'][i] }));
    let seed = Math.random() * 1e9;
    const cv = h('canvas', { class: 'preview-img' }), exp = exportBar(() => cv, () => `background-${w.value}x${hh.value}`);
    const draw = () => {
      cv.width = Math.min(6000, +w.value || 1); cv.height = Math.min(6000, +hh.value || 1); const x = cv.getContext('2d'), W = cv.width, H = cv.height; let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      x.fillStyle = cols[0].value; x.fillRect(0, 0, W, H);
      for (let i = 0; i < +blobs.value; i++) { const cx = rnd() * W, cy = rnd() * H, r = (0.35 + rnd() * 0.5) * Math.max(W, H), g = x.createRadialGradient(cx, cy, 0, cx, cy, r), c = cols[1 + i % 3].value; g.addColorStop(0, c + 'ee'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
      if (+grain.value) { const id = x.getImageData(0, 0, W, H), d = id.data, k = +grain.value; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * k; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(id, 0, 0); }
      exp.measure();
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Width', w), field('Height', hh), field('Blobs', blobs), field('Grain', grain), ...cols.map((c, i) => field(i ? `Color ${i + 1}` : 'Base', c)), h('button', { class: 'btn', onclick: () => { seed = Math.random() * 1e9; draw(); } }, '🎲 Shuffle'),
      h('div', { class: 'row' }, [[1920, 1080, 'Desktop'], [2560, 1440, '1440p'], [1170, 2532, 'Phone'], [1200, 630, 'OG']].map(([a, b, n]) => h('button', { class: 'btn sm', onclick: () => { w.value = a; hh.value = b; draw(); } }, n)))), cv, exp));
    root.addEventListener('input', debounce(draw, 120)); draw();
  }
});

Kit.add({
  id: 'svg-tools', cat: 'design', icon: '✒️', name: 'SVG Optimizer, Viewer & to PNG',
  desc: 'Minify SVG, strip editor metadata, preview safely and export PNG at any size',
  render(root) {
    const ta = textarea({ value: '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generator: Some Editor 1.0 -->\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="120" height="120" viewBox="0 0 120 120">\n  <metadata>editor junk</metadata>\n  <circle cx="60.000000" cy="60.000000" r="50.0000" fill="#5b4bdb"/>\n  <path d="M 40.00 62.00 L 54.00 76.00 L 82.00 46.00" fill="none" stroke="#ffffff" stroke-width="10.000" stroke-linecap="round"/>\n</svg>', style: { minHeight: '180px' } });
    const prec = num(2, { min: 0, max: 6, width: '70px' }), out = outputBox('Optimized SVG', 140), info = h('div', { class: 'muted' }), prevBox = h('div', { class: 'preview-img', style: { padding: '16px', display: 'flex', justifyContent: 'center' } }), scale = num(4, { width: '70px' }), err = h('div', { class: 'err' });
    const clean = s => {
      const doc = new DOMParser().parseFromString(s, 'image/svg+xml'); if (doc.querySelector('parsererror')) throw new Error('Not valid SVG/XML');
      const svg = doc.documentElement; svg.querySelectorAll('script, foreignObject, metadata, title, desc, sodipodi\\:namedview').forEach(n => n.remove());
      const walk = el => { for (const a of [...el.attributes]) { if (/^on/i.test(a.name) || /^(inkscape|sodipodi|sketch|xmlns:(inkscape|sodipodi|sketch|xlink|dc|cc|rdf))/.test(a.name) || (/href$/.test(a.name) && /^\s*javascript:/i.test(a.value)) || a.name === 'data-name') el.removeAttribute(a.name); else el.setAttribute(a.name, a.value.replace(/-?\d*\.\d+/g, n => String(+(+n).toFixed(+prec.value))).replace(/\s+/g, ' ').trim()); } [...el.children].forEach(walk); };
      walk(svg);
      return new XMLSerializer().serializeToString(svg).replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
    };
    const go = () => { err.textContent = ''; try { const o = clean(ta.value); out.value = o; info.textContent = `${fmtBytes(enc.encode(ta.value).length)} → ${fmtBytes(enc.encode(o).length)} (${Math.round((1 - o.length / ta.value.length) * 100)}% smaller). Scripts and event handlers removed for safe preview.`; prevBox.replaceChildren(h('img', { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o), style: { maxWidth: '100%', maxHeight: '300px' } })); } catch (e) { err.textContent = e.message; } };
    const toPng = async () => { const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out.value)); const s = +scale.value || 1, W = (img.naturalWidth || 300) * s, H = (img.naturalHeight || 150) * s, c = canvasOf(W, H); c.getContext('2d').drawImage(img, 0, 0, W, H); download(await canvasBlob(c), `image-${W}x${H}.png`); };
    root.append(h('div', { class: 'panel stack' }, dropZone(async ([f]) => { ta.value = await readText(f); go(); }, { accept: '.svg,image/svg+xml', label: 'Drop an .svg file, or paste the code below' }), ta, h('div', { class: 'row' }, field('Decimal places', prec), field('PNG scale ×', scale), h('button', { class: 'btn primary', onclick: toPng }, '⬇ Export PNG'), h('button', { class: 'btn', onclick: () => download(out.value, 'optimized.svg', 'image/svg+xml') }, '⬇ SVG')), err, info, prevBox, out));
    root.addEventListener('input', debounce(go, 150)); go();
  }
});

const CB = { Protanopia: [.567, .433, 0, .558, .442, 0, 0, .242, .758], Deuteranopia: [.625, .375, 0, .7, .3, 0, 0, .3, .7], Tritanopia: [.95, .05, 0, 0, .433, .567, 0, .475, .525], Achromatopsia: [.299, .587, .114, .299, .587, .114, .299, .587, .114] };
Kit.add({
  id: 'color-blindness', cat: 'design', icon: '👁️', name: 'Color Blindness Simulator',
  desc: 'Preview an image or palette as people with color vision deficiencies see it',
  render(root) {
    const grid = h('div', { class: 'cols' }), pal = input({ value: '#e63946, #2a9d8f, #f4a261, #457b9d, #8ac926', style: { width: '100%' } }), palOut = h('div', { class: 'stack' });
    const sim = (r, g, b, m) => [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b];
    const drawPal = () => palOut.replaceChildren(...['Normal', ...Object.keys(CB)].map(n => h('div', {}, h('div', { class: 'out-head' }, n), h('div', { class: 'swatches' }, pal.value.split(/[\s,]+/).map(Color.parse).filter(Boolean).map(c => { const [r, g, b] = n === 'Normal' ? [c.r, c.g, c.b] : sim(c.r, c.g, c.b, CB[n]); return swatch(Color.hex({ r, g, b })); })))));
    pal.addEventListener('input', drawPal);
    root.append(h('div', { class: 'panel stack' }, h('b', {}, 'Image'), dropZone(async ([f]) => {
      const img = await loadImage(f), [w, hh] = fitSize(img.naturalWidth, img.naturalHeight, 700, 700);
      grid.replaceChildren(...['Normal', ...Object.keys(CB)].map(n => { const c = canvasOf(w, hh), x = c.getContext('2d'); x.drawImage(img, 0, 0, w, hh); if (n !== 'Normal') { const id = x.getImageData(0, 0, w, hh), d = id.data; for (let i = 0; i < d.length; i += 4) { const r = sim(d[i], d[i + 1], d[i + 2], CB[n]); d[i] = r[0]; d[i + 1] = r[1]; d[i + 2] = r[2]; } x.putImageData(id, 0, 0); } c.className = 'preview-img'; return h('div', {}, h('div', { class: 'out-head' }, n), c); }));
    }, { accept: 'image/*' }), grid), h('div', { class: 'panel stack', style: { marginTop: '14px' } }, field('Palette (comma-separated colors)', pal), palOut));
    drawPal();
  }
});

/* ---------- Social ---------- */
Kit.add({
  id: 'thread-splitter', cat: 'social', icon: '🧵', name: 'Thread Splitter',
  desc: 'Split long text into numbered posts for X, Threads, Bluesky or Mastodon',
  render(root) {
    const lim = select([['280', 'X (280)'], ['300', 'Bluesky (300)'], ['500', 'Threads / Mastodon (500)']], '280'), numb = select([['end', 'Number at end (1/5)'], ['start', 'Number at start'], ['none', 'No numbers']], 'end');
    const ta = textarea({ class: 'prose', value: LOREM.join(' ').repeat(3) + '. ' + SAMPLE_TEXT, style: { minHeight: '160px' } }), list = h('div', { class: 'stack' });
    const go = () => {
      const L = +lim.value, words = ta.value.replace(/\s+/g, ' ').trim().split(' '); let posts = [], cur = '';
      const reserve = numb.value === 'none' ? 0 : 8;
      for (const w of words) { if ((cur + ' ' + w).trim().length > L - reserve) { if (cur) posts.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
      if (cur) posts.push(cur); const n = posts.length;
      posts = posts.map((p, i) => numb.value === 'none' ? p : numb.value === 'end' ? `${p} ${i + 1}/${n}` : `${i + 1}/${n} ${p}`);
      list.replaceChildren(h('div', { class: 'muted' }, `${n} posts`), ...posts.map((p, i) => h('div', { class: 'panel', style: { padding: '10px 14px' } }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', { class: 'muted' }, `Post ${i + 1} · ${p.length}/${L}`), copyBtn(p)), h('div', {}, p))));
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Platform', lim), field('Numbering', numb)), ta, list));
    root.addEventListener('input', debounce(go, 100)); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'hashtag-formatter', cat: 'social', icon: '#', name: 'Hashtag Formatter',
  desc: 'Turn words into clean, unique #CamelCase hashtags',
  render(root) {
    const style = select([['camel', '#CamelCase'], ['lower', '#lowercase'], ['keep', '#AsTyped']], 'camel'), max = num(30, { width: '70px' }), sep = select([[' ', 'Space'], ['\n', 'New line']], ' ');
    textTool(root, { sample: 'travel photography, sunset beach\nweekend vibes, Travel Photography', controls: [field('Style', style), field('Max tags', max), field('Separator', sep)],
      run(s) { const seen = new Set(), out = []; for (const p of s.split(/[,\n;]+|#/).map(x => x.trim()).filter(Boolean)) { const w = p.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean); let t = style.value === 'camel' ? w.map(x => x[0].toUpperCase() + x.slice(1).toLowerCase()).join('') : style.value === 'lower' ? w.join('').toLowerCase() : w.join(''); if (!t || seen.has(t.toLowerCase())) continue; seen.add(t.toLowerCase()); out.push('#' + t); } return { out: out.slice(0, +max.value || 30).join(sep.value), info: `${Math.min(out.length, +max.value || 30)} hashtags` }; } });
  }
});

Kit.add({
  id: 'caption-formatter', cat: 'social', icon: '📝', name: 'Caption & Line Break Formatter',
  desc: 'Keep blank lines in Instagram and LinkedIn posts, tidy spacing and hashtags',
  render(root) {
    const method = select([['\u2800', 'Invisible Braille blank (⠀)'], ['\u200B', 'Zero-width space'], ['.', 'Single dot']], '\u2800'), tagsEnd = check('Move hashtags to the end', true);
    textTool(root, { sample: 'New post! ✨\n\n\nSo happy with how this turned out #art\n\n   Link in bio 👆   #design #creative', controls: [field('Blank line filler', method), tagsEnd],
      run(s) { let tags = []; if (tagsEnd.checked) s = s.replace(/#[\p{L}\p{N}_]+/gu, m => { tags.push(m); return ''; }); let lines = s.split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()); lines = lines.filter((l, i) => l || (lines[i - 1] ?? '') !== ''); while (lines.length && !lines.at(-1)) lines.pop(); let out = lines.map(l => l || method.value).join('\n'); if (tags.length) out += `\n${method.value}\n` + [...new Set(tags)].join(' '); return out; } });
  }
});

const SOCIAL_SIZES = [['Instagram post', 1080, 1080], ['Instagram portrait', 1080, 1350], ['Instagram / TikTok story', 1080, 1920], ['X post', 1600, 900], ['X header', 1500, 500], ['LinkedIn post', 1200, 627], ['LinkedIn banner', 1584, 396], ['YouTube thumbnail', 1280, 720], ['YouTube banner', 2560, 1440], ['Facebook cover', 1640, 624], ['Open Graph', 1200, 630], ['Pinterest pin', 1000, 1500]];
Kit.add({
  id: 'social-image-resizer', cat: 'social', icon: '📐', name: 'Social Image Resizer',
  desc: 'Fit a photo to any platform size: crop to fill or fit on a blurred background',
  render(root) {
    const size = select(SOCIAL_SIZES.map(([n, w, hh], i) => [String(i), `${n} (${w}×${hh})`]), '0'), mode = select([['fill', 'Crop to fill'], ['blur', 'Fit on blurred background'], ['color', 'Fit on color']], 'blur'), bg = input({ type: 'color', value: '#111111' }), posX = rng(0, 100, 50), posY = rng(0, 100, 50), safe = check('Show safe area guide');
    imageTool(root, {
      controls: [field('Size', size), field('Mode', mode), field('Background color', bg), field('Focus X', posX), field('Focus Y', posY), safe], suffix: 'social', format: 'image/jpeg',
      draw(img, c) {
        const [, W, H] = SOCIAL_SIZES[+size.value]; c.width = W; c.height = H; const x = c.getContext('2d'), iw = img.naturalWidth, ih = img.naturalHeight;
        const cover = Math.max(W / iw, H / ih), fit = Math.min(W / iw, H / ih);
        const drawAt = s => { const dw = iw * s, dh = ih * s; x.drawImage(img, (W - dw) * posX.value / 100, (H - dh) * posY.value / 100, dw, dh); };
        if (mode.value === 'fill') drawAt(cover);
        else { if (mode.value === 'blur') { const sm = canvasOf(Math.max(1, Math.round(W / 24)), Math.max(1, Math.round(H / 24))); const sx = sm.getContext('2d'); sx.drawImage(img, (sm.width - iw * cover / 24) / 2, (sm.height - ih * cover / 24) / 2, iw * cover / 24, ih * cover / 24); x.imageSmoothingQuality = 'high'; x.drawImage(sm, 0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, W, H); } else { x.fillStyle = bg.value; x.fillRect(0, 0, W, H); } drawAt(fit); }
        if (safe.checked) { x.strokeStyle = '#00e5ff'; x.lineWidth = Math.max(2, W / 400); x.setLineDash([12, 8]); x.strokeRect(W * .1, H * .1, W * .8, H * .8); }
      }
    });
  }
});

/* ---------- Security / files ---------- */
Kit.add({
  id: 'encrypt-file', cat: 'security', icon: '🗄️', name: 'Encrypt / Decrypt File',
  desc: 'Lock any file with a password (AES-256-GCM); open .enc files again',
  render(root) {
    const pass = input({ type: 'password', placeholder: 'Password', style: { width: '260px' }, onkeydown: e => { if (e.key === 'Enter' && held) run([held]); } }), status = h('div', { class: 'ok' }), err = h('div', { class: 'err' });
    const hide = check('Hide the file name', true), picked = h('div', { class: 'muted no-tr' });
    let held = null; // kept so the password can be typed after the file arrives
    const run = async ([f]) => {
      held = f; picked.textContent = `${f.name} · ${fmtBytes(f.size)}`;
      err.textContent = ''; status.textContent = 'Working…';
      try {
        if (!pass.value) throw new Error('Enter a password first');
        const buf = new Uint8Array(await readBuf(f));
        const tag = dec.decode(buf.slice(0, 6)), wrong = () => { throw new Error('Wrong password or damaged file'); };
        if (tag === 'PKENC2') { // header (checked by GCM), then encrypted: name length, name, data
          const key = await aesKey(pass.value, buf.slice(6, 22)), pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(22, 34), additionalData: buf.slice(0, 34) }, key, buf.subarray(34)).catch(wrong)), nl = new DataView(pt.buffer).getUint16(0), name = dec.decode(pt.subarray(2, 2 + nl));
          download(new Blob([pt.subarray(2 + nl)]), name || 'file'); status.textContent = `✓ Decrypted ${name}`;
        } else if (tag === 'PKENC1') { // files made before version 2
          const nl = new DataView(buf.buffer).getUint16(34), name = dec.decode(buf.slice(36, 36 + nl));
          const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(22, 34) }, await aesKey(pass.value, buf.slice(6, 22), KDF_V1), buf.slice(36 + nl)).catch(wrong);
          download(new Blob([pt]), name || baseName(f.name)); status.textContent = `✓ Decrypted ${name}`;
        } else {
          const nm = enc.encode(f.name.slice(0, 300)), head = new Uint8Array(34), plain = new Uint8Array(2 + nm.length + buf.length);
          head.set(enc.encode('PKENC2')); crypto.getRandomValues(head.subarray(6)); new DataView(plain.buffer).setUint16(0, nm.length); plain.set(nm, 2); plain.set(buf, 2 + nm.length);
          const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: head.slice(22, 34), additionalData: head }, await aesKey(pass.value, head.slice(6, 22)), plain);
          const to = (hide.checked ? 'locked-' + toHex(crypto.getRandomValues(new Uint8Array(4))) : f.name) + '.enc';
          download(new Blob([head, ct]), to); status.textContent = `✓ Encrypted ${f.name} → ${to} (${fmtBytes(34 + ct.byteLength)})`;
        }
      } catch (e) { status.textContent = ''; err.textContent = e.message; }
    };
    root.append(h('div', { class: 'panel stack' }, field('Password', pass), dropZone(run, { label: 'Drop a file to encrypt, or a .enc file to decrypt' }), picked, hide,
      h('button', { class: 'btn primary dl', style: { alignSelf: 'flex-start' }, onclick: () => held ? run([held]) : toast('Add a file first') }, 'Encrypt or decrypt'), status, err,
      h('div', { class: 'muted' }, 'Encrypted locally with AES-256-GCM and a PBKDF2 key (600,000 iterations). Without the password the file cannot be recovered.')));
  }
});

/* Minimal EXIF reader for JPEG */
function readExif(buf) {
  const v = new DataView(buf); if (v.getUint16(0) !== 0xFFD8) return null;
  let o = 2; while (o < v.byteLength - 4) { const m = v.getUint16(o), len = v.getUint16(o + 2); if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return parseTiff(v, o + 10); if ((m & 0xFF00) !== 0xFF00) break; o += 2 + len; }
  return null;
}
const EXIF_TAGS = { 0x010F: 'Make', 0x0110: 'Model', 0x0112: 'Orientation', 0x0131: 'Software', 0x0132: 'Date modified', 0x013B: 'Artist', 0x8298: 'Copyright', 0x829A: 'Exposure time', 0x829D: 'F-number', 0x8827: 'ISO', 0x9003: 'Date taken', 0x9209: 'Flash', 0x920A: 'Focal length', 0xA002: 'Width (px)', 0xA003: 'Height (px)', 0xA405: 'Focal length (35mm)', 0xA434: 'Lens', 0xA433: 'Lens make', 0xA420: 'Image ID', 0xA431: 'Camera serial', 0x8769: '_exif', 0x8825: '_gps' };
const GPS_TAGS = { 1: 'LatRef', 2: 'Lat', 3: 'LonRef', 4: 'Lon', 5: 'AltRef', 6: 'Altitude', 29: 'GPS date' };
function parseTiff(v, start) {
  const le = v.getUint16(start) === 0x4949, u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le), out = {}, gps = {};
  const val = (type, cnt, off) => {
    const size = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }[type] || 1, p = size * cnt > 4 ? start + u32(off) : off, arr = [];
    if (type === 2) { let s = ''; for (let i = 0; i < cnt - 1; i++) s += String.fromCharCode(v.getUint8(p + i)); return s.trim(); }
    for (let i = 0; i < Math.min(cnt, 8); i++) { if (type === 3) arr.push(u16(p + 2 * i)); else if (type === 4 || type === 9) arr.push(u32(p + 4 * i)); else if (type === 5 || type === 10) arr.push(u32(p + 8 * i) / (u32(p + 8 * i + 4) || 1)); else arr.push(v.getUint8(p + i)); }
    return arr.length === 1 ? arr[0] : arr;
  };
  const ifd = (o, map, target) => { const n = u16(o); for (let i = 0; i < n; i++) { const e = o + 2 + 12 * i, tag = u16(e); const name = map[tag]; if (!name) continue; const x = val(u16(e + 2), u32(e + 4), e + 8); if (name === '_exif') ifd(start + x, EXIF_TAGS, out); else if (name === '_gps') ifd(start + x, GPS_TAGS, gps); else target[name] = x; } };
  ifd(start + u32(start + 4), EXIF_TAGS, out);
  if (gps.Lat && gps.Lon) { const dd = a => Array.isArray(a) ? a[0] + a[1] / 60 + a[2] / 3600 : a; out['GPS latitude'] = +(dd(gps.Lat) * (gps.LatRef === 'S' ? -1 : 1)).toFixed(6); out['GPS longitude'] = +(dd(gps.Lon) * (gps.LonRef === 'W' ? -1 : 1)).toFixed(6); if (gps.Altitude != null) out['GPS altitude'] = Math.round(gps.Altitude) + ' m'; }
  if (out['Exposure time']) out['Exposure time'] = out['Exposure time'] < 1 ? '1/' + Math.round(1 / out['Exposure time']) + ' s' : out['Exposure time'] + ' s';
  if (out['F-number']) out['F-number'] = 'f/' + (+out['F-number']).toFixed(1);
  if (out['Focal length']) out['Focal length'] = (+out['Focal length']).toFixed(1) + ' mm';
  return out;
}
Kit.add({
  id: 'exif-viewer', cat: 'security', icon: '📸', name: 'EXIF Viewer & Remover',
  desc: 'See what your photos reveal (camera, date, GPS) and save a clean copy',
  render(root) {
    const out = h('div', { class: 'stack' });
    root.append(h('div', { class: 'panel stack' }, dropZone(async ([f]) => {
      const buf = await readBuf(f), ex = readExif(buf) || {}, keys = Object.keys(ex), img = await loadImage(f);
      const c = canvasOf(img.naturalWidth, img.naturalHeight); c.getContext('2d').drawImage(img, 0, 0); const type = ['image/jpeg', 'image/webp'].includes(f.type) ? f.type : 'image/png';
      out.replaceChildren(
        keys.some(k => k.startsWith('GPS')) ? h('div', { class: 'err', style: { fontWeight: 700 } }, `⚠ This photo contains GPS location: ${ex['GPS latitude']}, ${ex['GPS longitude']}`) : null,
        keys.length ? h('table', { class: 't' }, keys.map(k => h('tr', {}, h('th', { style: { width: '200px' } }, k), h('td', { class: 'mono' }, Array.isArray(ex[k]) ? ex[k].join(', ') : ex[k])))) : h('div', { class: 'ok' }, f.type === 'image/jpeg' ? 'No EXIF metadata found.' : 'EXIF reading supports JPEG; this file type has no readable EXIF here.'),
        ex['GPS latitude'] ? h('a', { href: `https://www.openstreetmap.org/?mlat=${ex['GPS latitude']}&mlon=${ex['GPS longitude']}#map=15/${ex['GPS latitude']}/${ex['GPS longitude']}`, target: '_blank', rel: 'noopener' }, 'Show location on OpenStreetMap ↗') : null,
        h('button', { class: 'btn primary', style: { alignSelf: 'flex-start' }, onclick: async () => download(await canvasBlob(c, type, .95), `${baseName(f.name)}-no-exif.${extFor(type)}`) }, 'Download copy without metadata'));
    }, { accept: 'image/*' }), out));
  }
});

/* ZIP writer (stored, no compression) */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function makeZip(entries) {
  const parts = [], central = []; let off = 0; const now = new Date(), time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const { name, data } of entries) {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(await (data instanceof Blob ? data.arrayBuffer() : new Blob([data]).arrayBuffer())), nm = enc.encode(name), crc = crc32(bytes);
    const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, bytes.length, true); lh.setUint32(22, bytes.length, true); lh.setUint16(26, nm.length, true);
    const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, bytes.length, true); ch.setUint32(24, bytes.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    parts.push(lh, nm, bytes); central.push(ch, nm); off += 30 + nm.length + bytes.length;
  }
  const cdSize = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}
Kit.add({
  id: 'zip-creator', cat: 'files', icon: '🗜️', name: 'ZIP Creator',
  desc: 'Bundle several files into one ZIP archive',
  render(root) {
    let files = []; const list = h('div', { class: 'list-items' }), name = input({ value: 'archive', style: { width: '160px' } });
    const draw = () => list.replaceChildren(...files.map((f, i) => h('div', {}, h('span', {}, `${f.webkitRelativePath || f.name} · ${fmtBytes(f.size)}`), h('button', { class: 'btn sm', onclick: () => { files.splice(i, 1); draw(); } }, '✕'))), files.length ? h('div', { class: 'muted' }, `${files.length} files · ${fmtBytes(files.reduce((s, f) => s + f.size, 0))}`) : null);
    root.append(h('div', { class: 'panel stack' }, dropZone(fs => { files.push(...fs); draw(); }, { multiple: true, label: 'Drop files to add (click to choose)' }), list,
      h('div', { class: 'row' }, field('ZIP name', name), h('button', { class: 'btn primary', onclick: async () => { if (!files.length) return toast('Add files first'); const used = {}; download(await makeZip(files.map(f => { let n = f.webkitRelativePath || f.name; if (used[n]) n = baseName(n) + `-${used[n]}` + (n.match(/\.[^.]+$/) || [''])[0]; used[f.webkitRelativePath || f.name] = (used[f.webkitRelativePath || f.name] || 0) + 1; return { name: n, data: f }; })), `${name.value || 'archive'}.zip`); } }, '⬇ Create ZIP')),
      h('div', { class: 'muted' }, 'Files are stored without compression, which is fast and fine for photos, videos and PDFs (already compressed).')));
  }
});

Kit.add({
  id: 'batch-rename', cat: 'files', icon: '🏷️', name: 'Batch Rename Files',
  desc: 'Rename many files with a pattern, then download them as a ZIP',
  render(root) {
    let files = [];
    const pat = input({ value: 'photo-{n}', style: { width: '220px', fontFamily: 'var(--mono)' } }), start = num(1, { width: '70px' }), pad = num(3, { width: '70px' }), find = input({ placeholder: 'find', style: { width: '120px' } }), rep = input({ placeholder: 'replace', style: { width: '120px' } }), caseSel = select([['keep', 'Keep case'], ['lower', 'lowercase'], ['upper', 'UPPERCASE'], ['slug', 'slug-case']], 'keep'), sort = select([['name', 'Sort by name'], ['date', 'Sort by date'], ['size', 'Sort by size'], ['added', 'Order added']], 'name');
    const tbl = h('div', { class: 'scroll', style: { maxHeight: '360px' } });
    const names = () => {
      let fs = [...files]; if (sort.value === 'name') fs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); else if (sort.value === 'date') fs.sort((a, b) => a.lastModified - b.lastModified); else if (sort.value === 'size') fs.sort((a, b) => a.size - b.size);
      return fs.map((f, i) => { const ext = (f.name.match(/\.[^.]+$/) || [''])[0], base = baseName(f.name), d = new Date(f.lastModified); let n = pat.value.replace(/\{n\}/g, String(+start.value + i).padStart(+pad.value || 0, '0')).replace(/\{name\}/g, base).replace(/\{date\}/g, d.toLocaleDateString('en-CA')).replace(/\{ext\}/g, ext.slice(1));
        if (find.value) n = n.split(find.value).join(rep.value); if (caseSel.value === 'lower') n = n.toLowerCase(); else if (caseSel.value === 'upper') n = n.toUpperCase(); else if (caseSel.value === 'slug') n = n.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return [f, n + ext.toLowerCase()]; });
    };
    const draw = () => tbl.replaceChildren(h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Before'), h('th', {}, 'After')), names().map(([f, n]) => h('tr', {}, h('td', { class: 'muted' }, f.name), h('td', { class: 'mono' }, n)))));
    root.append(h('div', { class: 'panel stack' }, dropZone(fs => { files.push(...fs); draw(); }, { multiple: true }),
      h('div', { class: 'row' }, field('Pattern ({n} {name} {date} {ext})', pat), field('Start', start), field('Zero-pad', pad), field('Find', find), field('Replace', rep), field('Case', caseSel), field('Order', sort)),
      tbl, h('button', { class: 'btn primary', style: { alignSelf: 'flex-start' }, onclick: async () => files.length ? download(await makeZip(names().map(([f, n]) => ({ name: n, data: f }))), 'renamed.zip') : toast('Add files first') }, '⬇ Download renamed files (ZIP)')));
    root.addEventListener('input', () => files.length && draw()); root.addEventListener('change', e => { if (e.target.type !== 'file' && files.length) draw(); });
  }
});

Kit.add({
  id: 'duplicate-files', cat: 'files', icon: '👯', name: 'Duplicate File Finder & Folder Overview',
  desc: 'Find identical files by content hash and see what types take up space',
  render(root) {
    const out = h('div', { class: 'stack' }), status = h('div', { class: 'muted' });
    root.append(h('div', { class: 'panel stack' }, dropZone(async fs => {
      status.textContent = `Hashing ${fs.length} files…`; const groups = {}, types = {};
      for (const [i, f] of fs.entries()) { const hsh = toHex(await crypto.subtle.digest('SHA-256', await readBuf(f))); (groups[hsh] ||= []).push(f); const ext = ((f.name.match(/\.([^.]+)$/) || [])[1] || '(none)').toLowerCase(); types[ext] = types[ext] || { n: 0, s: 0 }; types[ext].n++; types[ext].s += f.size; if (i % 20 === 0) status.textContent = `Hashing ${i + 1}/${fs.length}…`; }
      const dups = Object.values(groups).filter(g => g.length > 1), waste = dups.reduce((s, g) => s + g[0].size * (g.length - 1), 0), total = fs.reduce((s, f) => s + f.size, 0);
      status.textContent = `${fs.length} files · ${fmtBytes(total)} · ${dups.length} duplicate groups · ${fmtBytes(waste)} could be freed`;
      const maxS = Math.max(...Object.values(types).map(t => t.s));
      out.replaceChildren(h('b', {}, 'By type'), ...Object.entries(types).sort((a, b) => b[1].s - a[1].s).map(([e, t]) => h('div', {}, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', {}, `.${e} · ${t.n} files`), h('span', { class: 'mono' }, fmtBytes(t.s))), h('div', { class: 'meter' }, h('div', { style: { width: (t.s / maxS * 100) + '%', background: 'var(--accent)' } })))),
        h('b', { style: { marginTop: '10px' } }, dups.length ? 'Duplicates' : 'No duplicates found ✓'), ...dups.map(g => h('div', { class: 'panel', style: { padding: '10px' } }, h('div', { class: 'muted' }, `${g.length} copies · ${fmtBytes(g[0].size)} each`), ...g.map(f => h('div', { class: 'mono' }, f.webkitRelativePath || f.name)))));
    }, { multiple: true, label: 'Drop many files (they are hashed locally)' }), status, out));
  }
});

Kit.add({
  id: 'hex-viewer', cat: 'files', icon: '🔬', name: 'Hex Viewer',
  desc: 'Raw bytes of any file in hex and ASCII, with search and paging',
  render(root) {
    let buf = null, page = 0; const per = 1024, q = input({ placeholder: 'Find text or hex (e.g. 504B or PNG)', style: { width: '260px' } }), pre = h('pre', { class: 'matchbox', style: { fontSize: '12px', maxHeight: '520px' } }), info = h('div', { class: 'muted' }), pg = h('span', { class: 'muted' });
    const draw = (hl = -1, hlLen = 0) => { if (!buf) return; const lines = []; const end = Math.min(buf.length, (page + 1) * per); for (let o = page * per; o < end; o += 16) { const ch = buf.subarray(o, Math.min(o + 16, end)); lines.push(o.toString(16).padStart(8, '0') + '  ' + [...ch].map((b, i) => { const s = b.toString(16).padStart(2, '0'); return o + i >= hl && o + i < hl + hlLen ? `<mark class="hl">${s}</mark>` : s; }).join(' ').padEnd(48) + '  ' + esc([...ch].map(b => b >= 32 && b < 127 ? String.fromCharCode(b) : '.').join(''))); } pre.innerHTML = lines.join('\n'); pg.textContent = `Page ${page + 1} of ${Math.ceil(buf.length / per)}`; };
    const search = () => { if (!buf || !q.value) return; const t = q.value.trim(); const needle = /^([0-9a-f]{2}\s?)+$/i.test(t) && t.replace(/\s/g, '').length % 2 === 0 && t.length >= 2 && !/[g-z]/i.test(t) ? Uint8Array.from(t.replace(/\s/g, '').match(/../g), x => parseInt(x, 16)) : enc.encode(t); const from = page * per + 1; for (let i = from; i <= buf.length - needle.length; i++) { let ok = true; for (let j = 0; j < needle.length; j++) if (buf[i + j] !== needle[j]) { ok = false; break; } if (ok) { page = Math.floor(i / per); draw(i, needle.length); info.textContent = `Found at offset 0x${i.toString(16)} (${i})`; return; } } info.textContent = 'Not found after this page'; };
    root.append(h('div', { class: 'panel stack' }, dropZone(async ([f]) => { buf = new Uint8Array(await readBuf(f)); page = 0; info.textContent = `${f.name} · ${buf.length.toLocaleString()} bytes`; draw(); }),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { if (page > 0) { page--; draw(); } } }, '◀ Prev'), pg, h('button', { class: 'btn sm', onclick: () => { if (buf && (page + 1) * per < buf.length) { page++; draw(); } } }, 'Next ▶'), q, h('button', { class: 'btn sm', onclick: search }, 'Find next')), info, pre));
    q.addEventListener('keydown', e => { if (e.key === 'Enter') search(); });
  }
});

/* ---------- Media ---------- */
Kit.add({
  id: 'audio-effects', cat: 'media', icon: '🎚️', name: 'Audio Volume, Speed & Effects',
  desc: 'Change volume, normalize, reverse, speed up or slow down, mix to mono, add fades',
  render(root) {
    let buf = null, name = 'audio';
    const gain = rng(0, 400, 100), norm = check('Normalize peak to −1 dB'), rev = check('Reverse'), speed = rng(25, 300, 100), mono = check('Mix to mono'), fin = num(0, { width: '70px' }), fout = num(0, { width: '70px' });
    const info = h('div', { class: 'muted' }), player = h('audio', { controls: true, style: { width: '100%' } }), status = h('div', { class: 'muted' });
    const render = async () => {
      const sp = speed.value / 100, ch = mono.checked ? 1 : buf.numberOfChannels, len = Math.ceil(buf.length / sp), ctx = new OfflineAudioContext(ch, len, buf.sampleRate);
      let src = buf;
      if (rev.checked) { src = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate); for (let c = 0; c < buf.numberOfChannels; c++) src.copyToChannel(buf.getChannelData(c).slice().reverse(), c); }
      const s = ctx.createBufferSource(); s.buffer = src; s.playbackRate.value = sp; const g = ctx.createGain(); g.gain.value = gain.value / 100;
      const dur = len / buf.sampleRate; if (+fin.value) { g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(gain.value / 100, Math.min(dur, +fin.value)); } if (+fout.value) { g.gain.setValueAtTime(gain.value / 100, Math.max(0, dur - +fout.value)); g.gain.linearRampToValueAtTime(0, dur); }
      s.connect(g); g.connect(ctx.destination); s.start();
      const out = await ctx.startRendering();
      if (norm.checked) { let pk = 0; for (let c = 0; c < out.numberOfChannels; c++) for (const v of out.getChannelData(c)) pk = Math.max(pk, Math.abs(v)); const k = pk ? 0.891 / pk : 1; for (let c = 0; c < out.numberOfChannels; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k; } }
      return out;
    };
    const go = async (save) => { if (!buf) return; status.textContent = 'Rendering…'; const out = await render(); const wav = encodeWav(out, 0, out.duration); status.textContent = `Result: ${out.duration.toFixed(2)} s · ${fmtBytes(wav.size)}`; if (save) download(wav, `${name}-edited.wav`); else { player.src = URL.createObjectURL(wav); player.play(); } };
    const work = h('div', { class: 'stack', hidden: true }, h('div', { class: 'row' }, field('Volume %', gain), field('Speed % (pitch follows)', speed), field('Fade in (s)', fin), field('Fade out (s)', fout), norm, rev, mono),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => go(false) }, '▶ Preview'), h('button', { class: 'btn primary', onclick: () => go(true) }, '⬇ Export WAV')), status, player);
    root.append(h('div', { class: 'panel stack' }, dropZone(async ([f]) => { try { name = baseName(f.name); buf = await new AudioContext().decodeAudioData(await readBuf(f)); info.textContent = `${f.name} · ${buf.duration.toFixed(2)} s · ${buf.sampleRate} Hz · ${buf.numberOfChannels} ch`; work.hidden = false; } catch { info.textContent = 'This browser cannot decode that file.'; } }, { accept: 'audio/*,video/*', label: 'Drop an audio file (or a video to use its sound)' }), info, work));
  }
});

Kit.add({
  id: 'tone-generator', cat: 'media', icon: '🔊', name: 'Tone & Noise Generator',
  desc: 'Sine, square, saw and triangle tones, sweeps, and white / pink / brown noise',
  render(root) {
    let ctx, node, gainN;
    const kind = select([['sine', 'Sine'], ['square', 'Square'], ['sawtooth', 'Sawtooth'], ['triangle', 'Triangle'], ['white', 'White noise'], ['pink', 'Pink noise'], ['brown', 'Brown noise'], ['sweep', 'Sweep 20 Hz → 20 kHz (10 s)']], 'sine');
    const freq = rng(20, 2000, 440), fv = num(440, { width: '90px' }), vol = rng(0, 100, 30), btn = h('button', { class: 'btn primary' }, '▶ Play');
    const notes = { A4: 440, C4: 261.63, E4: 329.63, G4: 392, C5: 523.25, '1 kHz': 1000 };
    const stop = () => { try { node?.stop(); } catch { } node = null; btn.textContent = '▶ Play'; };
    const play = () => {
      ctx ||= new AudioContext(); stop(); gainN = ctx.createGain(); gainN.gain.value = vol.value / 100 * .5; gainN.connect(ctx.destination);
      if (/noise|white|pink|brown/.test(kind.value)) { const len = ctx.sampleRate * 4, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0); let l = 0, p = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (kind.value === 'white') d[i] = w; else if (kind.value === 'brown') { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else { p[0] = .99886 * p[0] + w * .0555179; p[1] = .99332 * p[1] + w * .0750759; p[2] = .969 * p[2] + w * .153852; p[3] = .8665 * p[3] + w * .3104856; p[4] = .55 * p[4] + w * .5329522; p[5] = -.7616 * p[5] - w * .016898; d[i] = (p[0] + p[1] + p[2] + p[3] + p[4] + p[5] + p[6] + w * .5362) * .11; p[6] = w * .115926; } } node = ctx.createBufferSource(); node.buffer = b; node.loop = true; }
      else { node = ctx.createOscillator(); node.type = kind.value === 'sweep' ? 'sine' : kind.value; if (kind.value === 'sweep') { node.frequency.setValueAtTime(20, ctx.currentTime); node.frequency.exponentialRampToValueAtTime(20000, ctx.currentTime + 10); node.stop(ctx.currentTime + 10); node.onended = () => { btn.textContent = '▶ Play'; }; } else node.frequency.value = +fv.value; }
      node.connect(gainN); node.start(); btn.textContent = '■ Stop';
    };
    btn.onclick = () => node ? stop() : play();
    freq.addEventListener('input', () => { fv.value = freq.value; if (node?.frequency) node.frequency.value = +freq.value; });
    fv.addEventListener('input', () => { freq.value = fv.value; if (node?.frequency && kind.value !== 'sweep') node.frequency.value = +fv.value; });
    vol.addEventListener('input', () => { if (gainN) gainN.gain.value = vol.value / 100 * .5; });
    kind.addEventListener('change', () => { if (node) play(); });
    const obs = new MutationObserver(() => { if (!btn.isConnected) { stop(); obs.disconnect(); } }); obs.observe(document.body, { childList: true, subtree: true });
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Sound', kind), field('Frequency (Hz)', h('div', { class: 'row' }, freq, fv)), field('Volume', vol), btn), h('div', { class: 'row' }, Object.entries(notes).map(([n, f]) => h('button', { class: 'btn sm', onclick: () => { fv.value = f; fv.dispatchEvent(new Event('input')); } }, n))),
      h('div', { class: 'muted' }, 'Start quietly, especially with headphones.')));
  }
});

Kit.add({
  id: 'metronome', cat: 'media', icon: '🥁', name: 'Metronome',
  desc: 'Accurate clicks with accents, 30–260 BPM, with tap tempo',
  render(root) {
    let ctx, timer, nextT = 0, beat = 0, taps = [];
    const bpm = rng(30, 260, 100), bv = h('div', { class: 'big-code' }, '100'), beats = select(['2', '3', '4', '5', '6', '7'], '4'), dots = h('div', { class: 'row' }), btn = h('button', { class: 'btn primary' }, '▶ Start');
    const drawDots = b => dots.replaceChildren(...Array.from({ length: +beats.value }, (_, i) => h('div', { style: { width: '22px', height: '22px', borderRadius: '50%', background: i === b ? (i ? 'var(--accent)' : 'var(--bad)') : 'var(--panel2)' } })));
    const sched = () => { while (nextT < ctx.currentTime + .1) { const o = ctx.createOscillator(), g = ctx.createGain(), b = beat % +beats.value; o.frequency.value = b ? 1000 : 1600; g.gain.setValueAtTime(.4, nextT); g.gain.exponentialRampToValueAtTime(.001, nextT + .05); o.connect(g); g.connect(ctx.destination); o.start(nextT); o.stop(nextT + .06); setTimeout(() => drawDots(b), Math.max(0, (nextT - ctx.currentTime) * 1000)); nextT += 60 / bpm.value; beat++; } };
    btn.onclick = () => { ctx ||= new AudioContext(); if (timer) { clearInterval(timer); timer = null; btn.textContent = '▶ Start'; return; } beat = 0; nextT = ctx.currentTime + .05; timer = setInterval(() => { if (!btn.isConnected) return clearInterval(timer); sched(); }, 25); btn.textContent = '■ Stop'; };
    bpm.addEventListener('input', () => bv.textContent = bpm.value); beats.addEventListener('change', () => drawDots(-1));
    root.append(h('div', { class: 'panel stack', style: { alignItems: 'center' } }, bv, h('div', { class: 'muted' }, 'BPM'), bpm, dots, h('div', { class: 'row' }, field('Beats per bar', beats), btn,
      h('button', { class: 'btn', onclick: () => { const t = performance.now(); taps = [...taps.filter(x => t - x < 3000), t]; if (taps.length > 1) { const avg = (taps.at(-1) - taps[0]) / (taps.length - 1); bpm.value = Math.round(60000 / avg); bv.textContent = bpm.value; } } }, 'Tap tempo'), h('button', { class: 'btn sm', onclick: () => { bpm.value = +bpm.value - 1; bv.textContent = bpm.value; } }, '−1'), h('button', { class: 'btn sm', onclick: () => { bpm.value = +bpm.value + 1; bv.textContent = bpm.value; } }, '+1'))));
    drawDots(-1);
  }
});

Kit.add({
  id: 'video-thumbnails', cat: 'media', icon: '🎬', name: 'Video Thumbnails Grid',
  desc: 'A contact sheet of evenly spaced frames from a video',
  render(root) {
    const cols = num(4, { min: 1, max: 10, width: '70px' }), rows = num(4, { min: 1, max: 10, width: '70px' }), stamp = check('Timestamps', true), info = h('div', { class: 'muted' }), cv = h('canvas', { class: 'preview-img' }), exp = exportBar(() => cv, () => 'thumbnails', 'image/jpeg');
    let video = null;
    const build = async () => {
      if (!video) return; const C = +cols.value, R = +rows.value, n = C * R, tw = 320, th = Math.round(tw * video.videoHeight / video.videoWidth), g = 6, head = 40;
      cv.width = C * tw + (C + 1) * g; cv.height = R * th + (R + 1) * g + head; const x = cv.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#eee'; x.font = '16px sans-serif'; x.fillText(`${info.dataset.name} · ${video.videoWidth}×${video.videoHeight} · ${paceFmt(video.duration)}`, g + 4, 26);
      for (let i = 0; i < n; i++) { const t = video.duration * (i + .5) / n; await new Promise(r => { video.onseeked = r; video.currentTime = t; }); const px = g + (i % C) * (tw + g), py = head + g + Math.floor(i / C) * (th + g); x.drawImage(video, px, py, tw, th); if (stamp.checked) { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(px + tw - 62, py + th - 22, 58, 18); x.fillStyle = '#fff'; x.font = '12px monospace'; x.fillText(paceFmt(t), px + tw - 56, py + th - 8); } info.textContent = `Capturing ${i + 1}/${n}…`; }
      info.textContent = 'Done.'; exp.measure();
    };
    root.append(h('div', { class: 'panel stack' }, dropZone(([f]) => { video = h('video', { muted: true, preload: 'auto', src: URL.createObjectURL(f) }); info.dataset.name = f.name; video.onloadeddata = build; video.onerror = () => info.textContent = 'This browser cannot play that video.'; }, { accept: 'video/*' }),
      h('div', { class: 'row' }, field('Columns', cols), field('Rows', rows), stamp, h('button', { class: 'btn', onclick: build }, 'Rebuild')), info, cv, exp));
  }
});

Kit.add({
  id: 'voice-recorder', cat: 'media', icon: '🎙️', name: 'Voice Recorder',
  desc: 'Record audio from your microphone and save it',
  render(root) {
    let rec, chunks = [], stream, t0, iv; const btn = h('button', { class: 'btn primary' }, '● Record'), time = h('div', { class: 'big-code', style: { fontSize: '30px' } }, '0:00'), list = h('div', { class: 'stack' }), err = h('div', { class: 'err' });
    btn.onclick = async () => {
      if (rec?.state === 'recording') { rec.stop(); stream.getTracks().forEach(t => t.stop()); clearInterval(iv); btn.textContent = '● Record'; return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { err.textContent = 'Microphone unavailable: ' + e.message; return; }
      chunks = []; rec = new MediaRecorder(stream); rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => { const type = rec.mimeType || 'audio/webm', b = new Blob(chunks, { type }), ext = type.includes('mp4') ? 'm4a' : 'webm', url = URL.createObjectURL(b), n = `recording-${new Date().toLocaleTimeString().replace(/\W/g, '')}.${ext}`; list.prepend(h('div', { class: 'row', style: { alignItems: 'center' } }, h('audio', { controls: true, src: url }), h('button', { class: 'btn sm', onclick: () => download(b, n) }, 'Download'), h('span', { class: 'muted' }, fmtBytes(b.size)))); };
      rec.start(); t0 = Date.now(); btn.textContent = '■ Stop'; iv = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 250);
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row', style: { alignItems: 'center' } }, btn, time), err, list, h('div', { class: 'muted' }, 'Recordings stay in this page until you download them.')));
  }
});

/* ---------- Developer ---------- */
function parseCurl(cmd) {
  const toks = []; let cur = '', q = null; cmd = cmd.replace(/\\\r?\n/g, ' ');
  for (let i = 0; i < cmd.length; i++) { const c = cmd[i]; if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < cmd.length) cur += cmd[++i]; else cur += c; } else if (c === '"' || c === "'") q = c; else if (/\s/.test(c)) { if (cur) toks.push(cur), cur = ''; } else if (c === '\\' && i + 1 < cmd.length) cur += cmd[++i]; else cur += c; }
  if (cur) toks.push(cur); if (toks[0] !== 'curl') throw new Error('Command must start with curl');
  const r = { method: null, url: '', headers: {}, data: null };
  for (let i = 1; i < toks.length; i++) { const t = toks[i];
    if (t === '-X' || t === '--request') r.method = toks[++i]; else if (t === '-H' || t === '--header') { const hv = toks[++i], k = hv.indexOf(':'); r.headers[hv.slice(0, k).trim()] = hv.slice(k + 1).trim(); }
    else if (/^(-d|--data|--data-raw|--data-binary|--data-urlencode)$/.test(t)) r.data = (r.data ? r.data + '&' : '') + toks[++i]; else if (t === '-u' || t === '--user') r.headers.Authorization = 'Basic ' + btoa(toks[++i]); else if (t === '-A' || t === '--user-agent') r.headers['User-Agent'] = toks[++i]; else if (t === '-b' || t === '--cookie') r.headers.Cookie = toks[++i]; else if (t === '--json') { r.data = toks[++i]; r.headers['Content-Type'] = 'application/json'; }
    else if (!t.startsWith('-')) r.url = t; }
  r.method ||= r.data ? 'POST' : 'GET'; return r;
}
Kit.add({
  id: 'curl-converter', cat: 'developer', icon: '🌀', name: 'cURL Converter',
  desc: 'Turn a cURL command into fetch, Axios, Python requests or HTTPie',
  render(root) {
    const lang = select([['fetch', 'JavaScript fetch'], ['axios', 'Axios'], ['python', 'Python requests'], ['httpie', 'HTTPie'], ['go', 'Go net/http']], 'fetch');
    textTool(root, { sample: `curl -X POST 'https://api.example.com/v1/items' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer TOKEN' \\\n  -d '{"name":"Widget","qty":3}'`, controls: [field('Output', lang)],
      run(s) {
        const r = parseCurl(s.trim()), J = JSON.stringify, hs = Object.entries(r.headers);
        if (lang.value === 'fetch') return `const res = await fetch(${J(r.url)}, {\n  method: ${J(r.method)},\n  headers: {\n${hs.map(([k, v]) => `    ${J(k)}: ${J(v)},`).join('\n')}\n  },${r.data ? `\n  body: ${J(r.data)},` : ''}\n});\nconst data = await res.json();`;
        if (lang.value === 'axios') return `const { data } = await axios({\n  method: ${J(r.method.toLowerCase())},\n  url: ${J(r.url)},\n  headers: {\n${hs.map(([k, v]) => `    ${J(k)}: ${J(v)},`).join('\n')}\n  },${r.data ? `\n  data: ${(() => { try { return JSON.stringify(JSON.parse(r.data), null, 2).replace(/\n/g, '\n  '); } catch { return J(r.data); } })()},` : ''}\n});`;
        if (lang.value === 'python') return `import requests\n\nresponse = requests.${r.method.toLowerCase()}(\n    ${J(r.url)},\n    headers={\n${hs.map(([k, v]) => `        ${J(k)}: ${J(v)},`).join('\n')}\n    },${r.data ? (() => { try { JSON.parse(r.data); return `\n    json=${JSON.stringify(JSON.parse(r.data)).replace(/true/g, 'True').replace(/false/g, 'False').replace(/null/g, 'None')},`; } catch { return `\n    data=${J(r.data)},`; } })() : ''}\n)\nprint(response.json())`;
        if (lang.value === 'httpie') return `http ${r.method} ${J(r.url)} \\\n${hs.map(([k, v]) => `  ${J(k + ':' + v)}`).join(' \\\n')}${r.data ? ` \\\n  --raw ${J(r.data)}` : ''}`;
        return `req, _ := http.NewRequest(${J(r.method)}, ${J(r.url)}, ${r.data ? `strings.NewReader(${J(r.data)})` : 'nil'})\n${hs.map(([k, v]) => `req.Header.Set(${J(k)}, ${J(v)})`).join('\n')}\nresp, err := http.DefaultClient.Do(req)\nif err != nil { log.Fatal(err) }\ndefer resp.Body.Close()`;
      } });
  }
});

Kit.add({
  id: 'jwt-generator', cat: 'developer', icon: '✍️', name: 'JWT Generator / Signer',
  desc: 'Sign JWTs with HS256, HS384 or HS512 for testing',
  render(root) {
    const alg = select(['HS256', 'HS384', 'HS512'], 'HS256'), secret = input({ value: 'your-256-bit-secret', style: { width: '260px' } }), exp = num(3600, { width: '100px' });
    const payload = textarea({ value: JSON.stringify({ sub: '1234567890', name: 'Test User', role: 'admin' }, null, 2), style: { minHeight: '140px' } }), out = outputBox('Token', 100), err = h('div', { class: 'err' });
    const b64u = b => bytesToB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const go = async () => { err.textContent = ''; try { const p = JSON.parse(payload.value), now = Math.floor(Date.now() / 1000); p.iat ??= now; if (+exp.value) p.exp = now + +exp.value; const H = b64u(enc.encode(JSON.stringify({ alg: alg.value, typ: 'JWT' }))), P = b64u(enc.encode(JSON.stringify(p))); const k = await crypto.subtle.importKey('raw', enc.encode(secret.value), { name: 'HMAC', hash: 'SHA-' + alg.value.slice(2) }, false, ['sign']); out.value = `${H}.${P}.${b64u(await crypto.subtle.sign('HMAC', k, enc.encode(H + '.' + P)))}`; } catch (e) { err.textContent = e.message; } };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Algorithm', alg), field('Secret', secret), field('Expires in (s, 0 = none)', exp)), field('Payload (JSON)', payload), err, out, h('div', { class: 'muted' }, 'For testing only: never paste production secrets into web tools.')));
    root.addEventListener('input', debounce(go, 150)); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'git-helpers', cat: 'developer', icon: '🌿', name: 'Conventional Commit & Branch Name Builder',
  desc: 'Well-formed commit messages and clean branch names from a ticket',
  render(root) {
    const type = select(['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'], 'feat'), scope = input({ value: 'auth', style: { width: '120px' } }), subj = input({ value: 'Add password reset via email', style: { width: '320px' } }), body = textarea({ class: 'prose', value: '', placeholder: 'Optional body: what and why', style: { minHeight: '70px' } }), breaking = check('Breaking change'), ticket = input({ value: 'PROJ-142', style: { width: '120px' } });
    const commit = h('pre', { class: 'matchbox' }), branch = h('pre', { class: 'matchbox' }), warn = h('div', { class: 'muted' });
    const go = () => { const s = subj.value.trim().replace(/\.$/, ''), first = s ? s[0].toLowerCase() + s.slice(1) : ''; const head = `${type.value}${scope.value ? `(${scope.value})` : ''}${breaking.checked ? '!' : ''}: ${first}`; commit.textContent = head + (body.value.trim() ? '\n\n' + body.value.trim() : '') + (breaking.checked ? '\n\nBREAKING CHANGE: describe what breaks' : '') + (ticket.value ? `\n\nRefs: ${ticket.value}` : ''); warn.textContent = head.length > 72 ? `⚠ Header is ${head.length} chars; keep it under 72.` : `Header: ${head.length}/72 chars`; branch.textContent = `${type.value === 'feat' ? 'feature' : type.value}/${ticket.value ? ticket.value.toLowerCase() + '-' : ''}${s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 6).join('-')}`; };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Type', type), field('Scope', scope), field('Ticket', ticket), breaking), field('Summary', subj), field('Body', body), h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, 'Commit message'), copyBtn(() => commit.textContent)), commit, warn, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, 'Branch name'), copyBtn(() => branch.textContent)), branch));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'semver', cat: 'developer', icon: '🔖', name: 'SemVer Calculator',
  desc: 'Parse, compare and bump versions; check simple npm ranges',
  render(root) {
    const a = input({ value: '1.4.2-beta.3+build.7', style: { width: '200px', fontFamily: 'var(--mono)' } }), b = input({ value: '1.5.0', style: { width: '200px', fontFamily: 'var(--mono)' } }), range = input({ value: '^1.4.0', style: { width: '140px', fontFamily: 'var(--mono)' } }), out = h('div', { class: 'stack' });
    const P = s => { const m = s.trim().replace(/^v/, '').match(/^(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+([\w.-]+))?$/); if (!m) throw new Error(`"${s}" is not valid SemVer`); return { maj: +m[1], min: +m[2], pat: +m[3], pre: m[4] ? m[4].split('.') : [], build: m[5] || '' }; };
    const cmp = (x, y) => { for (const k of ['maj', 'min', 'pat']) if (x[k] !== y[k]) return Math.sign(x[k] - y[k]); if (!x.pre.length || !y.pre.length) return x.pre.length ? -1 : y.pre.length ? 1 : 0; for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) { const p = x.pre[i], q = y.pre[i]; if (p === undefined) return -1; if (q === undefined) return 1; if (p === q) continue; const np = /^\d+$/.test(p), nq = /^\d+$/.test(q); return np && nq ? Math.sign(+p - +q) : np ? -1 : nq ? 1 : p < q ? -1 : 1; } return 0; };
    const str = v => `${v.maj}.${v.min}.${v.pat}`;
    const inRange = (v, r) => { r = r.trim(); const op = r.match(/^(\^|~|>=|<=|>|<|=)?\s*(.+)$/), base = P(op[2].replace(/\.x|\.\*/g, '.0')), c = cmp(v, base); switch (op[1]) { case '^': return c >= 0 && (base.maj ? v.maj === base.maj : base.min ? v.maj === 0 && v.min === base.min : str(v) === str(base)); case '~': return c >= 0 && v.maj === base.maj && v.min === base.min; case '>=': return c >= 0; case '<=': return c <= 0; case '>': return c > 0; case '<': return c < 0; default: return c === 0; } };
    const go = () => { try { const x = P(a.value), y = P(b.value), c = cmp(x, y); out.replaceChildren(h('table', { class: 't' }, [['Major', x.maj], ['Minor', x.min], ['Patch', x.pat], ['Pre-release', x.pre.join('.') || '—'], ['Build', x.build || '—']].map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', { class: 'mono' }, v)))),
      h('div', { style: { fontSize: '16px' } }, h('b', { class: 'mono' }, a.value), c < 0 ? ' < ' : c > 0 ? ' > ' : ' = ', h('b', { class: 'mono' }, b.value)),
      h('div', { class: 'row' }, ['major', 'minor', 'patch'].map(k => { const v = k === 'major' ? `${x.maj + 1}.0.0` : k === 'minor' ? `${x.maj}.${x.min + 1}.0` : x.pre.length ? str(x) : `${x.maj}.${x.min}.${x.pat + 1}`; return h('span', { class: 'pill', style: { background: 'var(--panel2)' } }, `next ${k}: ${v}`); })),
      h('div', {}, `${a.value} ${inRange(x, range.value) ? 'satisfies' : 'does not satisfy'} `, h('b', { class: 'mono' }, range.value), ` · ${b.value} ${inRange(y, range.value) ? 'satisfies' : 'does not satisfy'} it`)); } catch (e) { out.replaceChildren(h('div', { class: 'err' }, e.message)); } };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Version A', a), field('Version B', b), field('Range (^ ~ >= < =)', range)), out));
    root.addEventListener('input', go); go();
  }
});

Kit.add({
  id: 'user-agent', cat: 'developer', icon: '🧭', name: 'User-Agent & Browser Info',
  desc: 'Parse a UA string and see this browser’s screen and capabilities',
  render(root) {
    const ua = input({ value: navigator.userAgent, style: { width: '100%', fontFamily: 'var(--mono)', fontSize: '12px' } }), out = h('div');
    const parse = s => { const B = [['Edge', /Edg\/([\d.]+)/], ['Opera', /OPR\/([\d.]+)/], ['Samsung Internet', /SamsungBrowser\/([\d.]+)/], ['Firefox', /Firefox\/([\d.]+)/], ['Chrome', /Chrome\/([\d.]+)/], ['Safari', /Version\/([\d.]+).*Safari/]].find(([, r]) => r.test(s)); const O = [['iOS', /iPhone OS ([\d_]+)|iPad.*OS ([\d_]+)/], ['Android', /Android ([\d.]+)/], ['Windows', /Windows NT ([\d.]+)/], ['macOS', /Mac OS X ([\d_.]+)/], ['ChromeOS', /CrOS/], ['Linux', /Linux/]].find(([, r]) => r.test(s)); const ov = O && (s.match(O[1]) || []).slice(1).find(Boolean);
      return [['Browser', B ? `${B[0]} ${s.match(B[1])[1]}` : 'Unknown'], ['Engine', /Gecko\/\d/.test(s) && /Firefox/.test(s) ? 'Gecko' : /AppleWebKit/.test(s) ? (/Chrome|Edg|OPR/.test(s) ? 'Blink' : 'WebKit') : 'Unknown'], ['OS', O ? `${O[0]} ${(ov || '').replace(/_/g, '.')}`.trim() : 'Unknown'], ['Device', /iPad|Tablet/.test(s) ? 'Tablet' : /Mobi|iPhone|Android.*Mobile/.test(s) ? 'Mobile' : 'Desktop'], ['Bot', /bot|crawler|spider|slurp/i.test(s) ? 'Yes' : 'No']]; };
    const env = () => [['Screen', `${screen.width}×${screen.height} @${devicePixelRatio}x`], ['Viewport', `${innerWidth}×${innerHeight}`], ['Language', navigator.languages?.join(', ')], ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone], ['CPU cores', navigator.hardwareConcurrency || '?'], ['Color scheme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'], ['Touch', navigator.maxTouchPoints > 0 ? `yes (${navigator.maxTouchPoints} points)` : 'no'], ['Cookies', navigator.cookieEnabled ? 'enabled' : 'disabled'], ['WebGL', (() => { try { return canvasOf(1, 1).getContext('webgl') ? 'yes' : 'no'; } catch { return 'no'; } })()], ['WebP / AVIF encode', `${canvasOf(1, 1).toDataURL('image/webp').startsWith('data:image/webp') ? 'yes' : 'no'} / ${canvasOf(1, 1).toDataURL('image/avif').startsWith('data:image/avif') ? 'yes' : 'no'}`]];
    const go = () => out.replaceChildren(h('table', { class: 't' }, parse(ua.value).map(([k, v]) => h('tr', {}, h('th', { style: { width: '200px' } }, k), h('td', {}, v)))), h('div', { class: 'out-head', style: { marginTop: '14px' } }, 'This browser'), h('table', { class: 't' }, env().map(([k, v]) => h('tr', {}, h('th', { style: { width: '200px' } }, k), h('td', {}, v)))));
    root.append(h('div', { class: 'panel stack' }, field('User-Agent string', ua), out)); ua.addEventListener('input', go); go();
  }
});

Kit.add({
  id: 'unicode-inspector', cat: 'developer', icon: '🔡', name: 'Unicode Character Inspector',
  desc: 'Code point, UTF-8 / UTF-16 bytes and category of every character',
  render(root) {
    const inp = input({ value: 'Café 👋🏽 ‎x', style: { width: '100%', fontSize: '18px' } }), tbl = h('div', { class: 'scroll' });
    const cat = c => /\p{Lu}/u.test(c) ? 'Uppercase letter' : /\p{Ll}/u.test(c) ? 'Lowercase letter' : /\p{L}/u.test(c) ? 'Letter' : /\p{Nd}/u.test(c) ? 'Digit' : /\p{Zs}/u.test(c) ? 'Space' : /\p{P}/u.test(c) ? 'Punctuation' : /\p{Extended_Pictographic}/u.test(c) ? 'Emoji' : /\p{M}/u.test(c) ? 'Combining mark' : /\p{Cf}/u.test(c) ? 'Format (invisible!)' : /\p{Sk}|\p{So}|\p{Sm}|\p{Sc}/u.test(c) ? 'Symbol' : /\p{Cc}/u.test(c) ? 'Control' : 'Other';
    const go = () => tbl.replaceChildren(h('table', { class: 't' }, h('tr', {}, ['Char', 'Code point', 'UTF-8', 'UTF-16', 'HTML', 'Type'].map(x => h('th', {}, x))), [...inp.value].map(c => { const cp = c.codePointAt(0), k = cat(c); return h('tr', { style: /invisible|Control/.test(k) ? { background: 'rgba(196,59,59,.08)' } : null }, h('td', { style: { fontSize: '20px' } }, /\s|\p{Cf}/u.test(c) ? '␣' : c), h('td', { class: 'mono' }, 'U+' + cp.toString(16).toUpperCase().padStart(4, '0')), h('td', { class: 'mono' }, [...enc.encode(c)].map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')), h('td', { class: 'mono' }, [...c].length && c.length === 2 ? [c.charCodeAt(0), c.charCodeAt(1)].map(x => x.toString(16).toUpperCase()).join(' ') : c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')), h('td', { class: 'mono' }, `&#x${cp.toString(16).toUpperCase()};`), h('td', {}, k)); })),
      h('div', { class: 'muted', style: { padding: '8px' } }, `${[...inp.value].length} code points · ${inp.value.length} UTF-16 units · ${enc.encode(inp.value).length} UTF-8 bytes`));
    root.append(h('div', { class: 'panel stack' }, inp, tbl)); inp.addEventListener('input', go); go();
  }
});

Kit.add({
  id: 'json-diff', cat: 'data', icon: '🔀', name: 'JSON Diff',
  desc: 'Compare two JSON documents, ignoring key order',
  render(root) {
    const a = textarea({ value: '{"name":"Ada","age":36,"tags":["math","code"],"address":{"city":"London"}}' }), b = textarea({ value: '{"age":37,"name":"Ada","tags":["math","poetry"],"address":{"city":"London","zip":"N1"},"active":true}' }), out = h('div', { class: 'diff scroll' }), info = h('div', { class: 'muted' }), err = h('div', { class: 'err' });
    const diff = (x, y, p, res) => { const t = v => Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v; if (t(x) !== t(y) || (typeof x !== 'object' || x === null) && x !== y) { if (x === undefined) res.push(['+', p, y]); else if (y === undefined) res.push(['-', p, x]); else res.push(['~', p, x, y]); return; } if (typeof x === 'object' && x) { const keys = Array.isArray(x) ? Array.from({ length: Math.max(x.length, y.length) }, (_, i) => i) : [...new Set([...Object.keys(x), ...Object.keys(y)])].sort(); for (const k of keys) diff(x[k], y[k], Array.isArray(x) ? `${p}[${k}]` : `${p}.${k}`, res); } };
    const go = () => { err.textContent = ''; try { const res = []; diff(JSON.parse(a.value), JSON.parse(b.value), '$', res); const S = v => JSON.stringify(v); info.textContent = res.length ? `${res.filter(r => r[0] === '+').length} added · ${res.filter(r => r[0] === '-').length} removed · ${res.filter(r => r[0] === '~').length} changed` : '✓ Documents are equivalent'; out.replaceChildren(...res.map(([k, p, x, y]) => h('div', { class: k === '+' ? 'add' : k === '-' ? 'del' : '' }, k === '~' ? `~ ${p}: ${S(x)} → ${S(y)}` : `${k} ${p}: ${S(x)}`))); } catch (e) { err.textContent = e.message; } };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'cols' }, field('Original JSON', a), field('Changed JSON', b)), err, info, out));
    root.addEventListener('input', debounce(go, 150)); go();
  }
});

Kit.add({
  id: 'jsonpath', cat: 'data', icon: '🧭', name: 'JSONPath Tester',
  desc: 'Query JSON with $.store.book[*].title, recursive .. and filters',
  render(root) {
    const path = input({ value: '$.store.book[?(@.price < 10)].title', style: { width: '100%', fontFamily: 'var(--mono)' } });
    const doc = textarea({ value: JSON.stringify({ store: { book: [{ title: 'Sayings', author: 'Rees', price: 8.95 }, { title: 'Sword', author: 'Waugh', price: 12.99 }, { title: 'Moby Dick', author: 'Melville', price: 8.99, isbn: '0-553-21311-3' }], bicycle: { color: 'red', price: 19.95 } } }, null, 2), style: { minHeight: '240px' } }), out = outputBox('Result', 200), err = h('div', { class: 'err' });
    const query = (data, p) => {
      if (!p.startsWith('$')) throw new Error('Path must start with $');
      const toks = []; let s = p.slice(1), m;
      while (s.length) {
        if ((m = s.match(/^\.\.([\w$*-]+)?/))) { toks.push({ deep: true, key: m[1] || '*' }); s = s.slice(m[0].length); }
        else if ((m = s.match(/^\.([\w$-]+|\*)/))) { toks.push({ key: m[1] }); s = s.slice(m[0].length); }
        else if ((m = s.match(/^\[\?\((.+?)\)\]/))) { toks.push({ filter: m[1] }); s = s.slice(m[0].length); }
        else if ((m = s.match(/^\[(-?\d*):(-?\d*)\]/))) { toks.push({ slice: [m[1], m[2]] }); s = s.slice(m[0].length); }
        else if ((m = s.match(/^\[((?:'[^']*'|"[^"]*"|-?\d+|\*)(?:\s*,\s*(?:'[^']*'|"[^"]*"|-?\d+))*)\]/))) { toks.push({ keys: m[1].split(/\s*,\s*/).map(x => /^['"]/.test(x) ? x.slice(1, -1) : x === '*' ? '*' : +x) }); s = s.slice(m[0].length); }
        else throw new Error(`Can't parse at "${s}"`);
      }
      const kids = v => v && typeof v === 'object' ? Object.values(v) : [];
      const all = v => [v, ...kids(v).flatMap(all)];
      const testF = (item, f) => { const mm = f.match(/^@\.([\w.]+)\s*(==|!=|<=|>=|<|>)\s*(.+)$/); if (!mm) { const ex = f.match(/^@\.([\w.]+)$/); if (ex) return ex[1].split('.').reduce((o, k) => o?.[k], item) !== undefined; throw new Error('Filter supports @.key op value'); } const l = mm[1].split('.').reduce((o, k) => o?.[k], item), r = JSON.parse(mm[3].replace(/^'(.*)'$/, '"$1"')); return { '==': l === r, '!=': l !== r, '<': l < r, '>': l > r, '<=': l <= r, '>=': l >= r }[mm[2]]; };
      let cur = [data];
      for (const t of toks) cur = cur.flatMap(v => {
        if (t.deep) return all(v).flatMap(x => t.key === '*' ? kids(x) : x && typeof x === 'object' && t.key in x ? [x[t.key]] : []);
        if (t.key) return t.key === '*' ? kids(v) : v && typeof v === 'object' && t.key in v ? [v[t.key]] : [];
        if (t.filter) return kids(v).filter(x => testF(x, t.filter));
        if (t.slice) { if (!Array.isArray(v)) return []; return v.slice(t.slice[0] === '' ? 0 : +t.slice[0], t.slice[1] === '' ? undefined : +t.slice[1]); }
        return t.keys.flatMap(k => k === '*' ? kids(v) : Array.isArray(v) && typeof k === 'number' ? (v.at(k) !== undefined ? [v.at(k)] : []) : v && typeof v === 'object' && k in v ? [v[k]] : []);
      });
      return cur;
    };
    const go = () => { err.textContent = ''; try { const r = query(JSON.parse(doc.value), path.value.trim()); out.value = JSON.stringify(r, null, 2); } catch (e) { err.textContent = e.message; out.value = ''; } };
    root.append(h('div', { class: 'panel stack' }, field('JSONPath', path), h('div', { class: 'row' }, ['$..author', '$.store.book[0,2].title', '$.store.book[-1:]', '$.store.*.price', '$..book[?(@.isbn)]'].map(p => h('button', { class: 'btn sm mono', onclick: () => { path.value = p; go(); } }, p))), err, h('div', { class: 'cols' }, field('JSON', doc), out)));
    root.addEventListener('input', debounce(go, 120)); go();
  }
});

/* Invoice-style documents: reuse the invoice generator with another title */
Kit.add({
  id: 'business-documents', cat: 'business', icon: '📑', name: 'Receipt, Quote, Credit Note & PO',
  desc: 'Receipts, quotes/estimates, proforma invoices, credit notes and purchase orders',
  render(root) {
    const kind = select(['RECEIPT', 'QUOTE', 'ESTIMATE', 'PROFORMA INVOICE', 'CREDIT NOTE', 'PURCHASE ORDER', 'PACKING SLIP', 'BILL'], 'RECEIPT'), box = h('div');
    const draw = () => { box.replaceChildren(); Kit.get('invoice-generator').render(box); const pv = box.querySelector('.invoice'); const re = () => { const t = pv.querySelector('div[style*="font-size:26px"]'); if (t) t.textContent = kind.value; }; new MutationObserver(re).observe(pv, { childList: true }); re(); };
    kind.addEventListener('change', draw);
    root.append(h('div', { class: 'panel row', style: { marginBottom: '14px' } }, field('Document type', kind), h('span', { class: 'muted' }, 'Shares its saved details with the Invoice Generator.')), box); draw();
  }
});
