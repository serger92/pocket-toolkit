/* Utilities, Business, Social, Security, Files, Media */

/* ---------- Utilities ---------- */
Kit.add({
  id: 'qr-generator', cat: 'utilities', icon: '▦', name: 'QR Code Generator',
  desc: 'QR codes for links, text, Wi-Fi, email or contacts, as PNG or SVG',
  render(root) {
    const type = select([['text', 'URL / text'], ['wifi', 'Wi-Fi'], ['email', 'Email'], ['sms', 'SMS'], ['vcard', 'Contact (vCard)']], 'text');
    const f = { text: input({ value: 'https://example.com', style: { width: '320px' } }), ssid: input({ placeholder: 'Network name' }), pass: input({ placeholder: 'Password' }), sec: select(['WPA', 'WEP', 'nopass'], 'WPA'), to: input({ placeholder: 'to@example.com' }), subj: input({ placeholder: 'Subject' }), phone: input({ placeholder: '+1 555 0100' }), name: input({ placeholder: 'Full name' }), org: input({ placeholder: 'Company' }) };
    const ecl = select([['L', 'Low (7%)'], ['M', 'Medium (15%)'], ['Q', 'Quartile (25%)'], ['H', 'High (30%)']], 'M'), fg = input({ type: 'color', value: '#111111' }), bg = input({ type: 'color', value: '#ffffff' }), scale = num(10, { min: 2, max: 40, width: '70px' });
    const fieldsBox = h('div', { class: 'row' }), cv = h('canvas', { class: 'preview-img', style: { maxWidth: '320px', background: 'none' } }), err = h('div', { class: 'err' });
    let qr = null;
    const payload = () => {
      const e = s => s.replace(/([\\;,:"])/g, '\\$1');
      switch (type.value) {
        case 'wifi': return `WIFI:T:${f.sec.value};S:${e(f.ssid.value)};P:${e(f.pass.value)};;`;
        case 'email': return `mailto:${f.to.value}?subject=${encodeURIComponent(f.subj.value)}&body=${encodeURIComponent(f.text.value)}`;
        case 'sms': return `SMSTO:${f.phone.value}:${f.text.value}`;
        case 'vcard': return `BEGIN:VCARD\nVERSION:3.0\nFN:${f.name.value}\nORG:${f.org.value}\nTEL:${f.phone.value}\nEMAIL:${f.to.value}\nURL:${f.text.value}\nEND:VCARD`;
        default: return f.text.value;
      }
    };
    const layout = () => {
      const m = { text: [['URL or text', f.text]], wifi: [['SSID', f.ssid], ['Password', f.pass], ['Security', f.sec]], email: [['To', f.to], ['Subject', f.subj], ['Body', f.text]], sms: [['Phone', f.phone], ['Message', f.text]], vcard: [['Name', f.name], ['Company', f.org], ['Phone', f.phone], ['Email', f.to], ['Website', f.text]] }[type.value];
      fieldsBox.replaceChildren(...m.map(([l, el]) => field(l, el)));
    };
    const draw = async () => {
      err.textContent = '';
      try {
        const lib = await loadScript(LIB + 'qrcode.js', 'qrcode');
        qr = lib(0, ecl.value); qr.addData(unescape(encodeURIComponent(payload()))); qr.make();
        const n = qr.getModuleCount(), s = +scale.value || 10, q = 4; cv.width = cv.height = (n + 2 * q) * s; const x = cv.getContext('2d');
        x.fillStyle = bg.value; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = fg.value;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) x.fillRect((c + q) * s, (r + q) * s, s, s);
      } catch (e) { err.textContent = e.message; }
    };
    const svg = () => { if (!qr) return ''; const n = qr.getModuleCount(), q = 4; let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${bg.value}"/><path d="${d}" fill="${fg.value}"/></svg>`; };
    type.addEventListener('change', layout);
    root.append(h('div', { class: 'panel stack' }, field('Type', type), fieldsBox, h('div', { class: 'row' }, field('Error correction', ecl), field('Color', fg), field('Background', bg), field('Module size (px)', scale)), err, cv,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: async () => download(await canvasBlob(cv), 'qr-code.png') }, '⬇ PNG'), h('button', { class: 'btn', onclick: () => download(svg(), 'qr-code.svg', 'image/svg+xml') }, '⬇ SVG'), copyBtn(svg, 'Copy SVG')),
      h('div', { class: 'muted' }, 'Your content is encoded on this device.')));
    root.addEventListener('input', debounce(draw, 150)); root.addEventListener('change', draw); layout(); draw();
  }
});

const UNITS = {
  Length: { m: 1, km: 1000, cm: .01, mm: .001, 'µm': 1e-6, mi: 1609.344, yd: .9144, ft: .3048, in: .0254, 'nautical mi': 1852 },
  Mass: { kg: 1, g: .001, mg: 1e-6, t: 1000, lb: .45359237, oz: .028349523125, st: 6.35029318 },
  Area: { 'm²': 1, 'km²': 1e6, 'cm²': 1e-4, ha: 1e4, acre: 4046.8564224, 'ft²': .09290304, 'in²': .00064516, 'mi²': 2589988.110336 },
  Volume: { L: 1, mL: .001, 'm³': 1000, 'cm³': .001, 'gal (US)': 3.785411784, 'qt (US)': .946352946, 'cup (US)': .2365882365, 'fl oz (US)': .0295735295625, 'gal (UK)': 4.54609, tbsp: .01478676478125, tsp: .00492892159375 },
  Speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: .44704, knot: 1852 / 3600, 'ft/s': .3048 },
  Time: { s: 1, ms: .001, min: 60, h: 3600, day: 86400, week: 604800, month: 2629746, year: 31556952 },
  Data: { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776, bit: .125 },
  Pressure: { Pa: 1, kPa: 1000, bar: 1e5, atm: 101325, psi: 6894.757293168, mmHg: 133.322387415 },
  Energy: { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6, BTU: 1055.05585262 },
  Temperature: { '°C': 'C', '°F': 'F', K: 'K' },
};
Kit.add({
  id: 'unit-converter', cat: 'utilities', icon: '📐', name: 'Unit Converter',
  desc: 'Length, mass, area, volume, speed, time, data, pressure, energy, temperature',
  render(root) {
    const cat = select(Object.keys(UNITS), 'Length'), val = num(1, { width: '150px' }), from = h('select'), tbl = h('div');
    const fill = () => { from.replaceChildren(...Object.keys(UNITS[cat.value]).map(u => h('option', {}, u))); go(); };
    const toK = (v, u) => u === '°C' ? v + 273.15 : u === '°F' ? (v - 32) * 5 / 9 + 273.15 : v, fromK = (k, u) => u === '°C' ? k - 273.15 : u === '°F' ? (k - 273.15) * 9 / 5 + 32 : k;
    const go = () => {
      const U = UNITS[cat.value], v = +val.value;
      tbl.replaceChildren(h('table', { class: 't' }, Object.keys(U).map(u => { const r = cat.value === 'Temperature' ? fromK(toK(v, from.value), u) : v * U[from.value] / U[u]; const s = Math.abs(r) >= 1e-4 && Math.abs(r) < 1e12 || r === 0 ? (+r.toPrecision(10)).toLocaleString(undefined, { maximumFractionDigits: 10 }) : r.toExponential(6); return h('tr', { style: u === from.value ? { fontWeight: 700 } : null }, h('td', { style: { width: '160px' } }, u), h('td', { class: 'mono' }, s), h('td', {}, copyBtn(String(+r.toPrecision(12))))); })));
    };
    cat.addEventListener('change', fill); val.addEventListener('input', go); from.addEventListener('change', go);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Category', cat), field('Value', val), field('From', from)), tbl)); fill();
  }
});

Kit.add({
  id: 'percentage-calculator', cat: 'utilities', icon: '%', name: 'Percentage Calculator',
  desc: 'X% of Y, X is what % of Y, percentage change and increase/decrease',
  render(root) {
    const rows = [
      ['What is', '% of', (a, b) => a / 100 * b], ['', 'is what % of', (a, b) => a / b * 100 + '%'], ['% change from', 'to', (a, b) => ((b - a) / Math.abs(a) * 100).toFixed(4) + '%'],
      ['Increase', 'by %', (a, b) => a * (1 + b / 100)], ['Decrease', 'by %', (a, b) => a * (1 - b / 100)], ['', 'is % of what?', (a, b) => a / b * 100],
    ];
    root.append(h('div', { class: 'panel stack' }, rows.map(([l1, l2, fn], i) => {
      const a = num([10, 25, 80, 200, 200, 30][i]), b = num([250, 200, 100, 15, 15, 20][i]), out = h('b', { class: 'mono', style: { fontSize: '16px' } });
      const go = () => { const r = fn(+a.value, +b.value); out.textContent = typeof r === 'number' ? fmtNum(r, 6) : r.replace(/^(-?[\d.]+)/, m => fmtNum(+m, 4)); };
      a.addEventListener('input', go); b.addEventListener('input', go); go();
      return h('div', { class: 'row', style: { alignItems: 'center', borderBottom: '1px solid var(--line)', paddingBottom: '10px' } }, l1 ? h('span', {}, l1) : null, a, h('span', {}, l2), b, h('span', {}, '='), out);
    })));
  }
});

function svgChart(series, labels) {
  const W = 700, H = 220, P = 30, max = Math.max(...series.flatMap(s => s.data)) || 1, n = labels.length;
  const x = i => P + (W - 2 * P) * (n > 1 ? i / (n - 1) : 0), y = v => H - P - (H - 2 * P) * v / max;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${[0, .25, .5, .75, 1].map(t => `<line x1="${P}" x2="${W - P}" y1="${y(max * t)}" y2="${y(max * t)}" stroke="var(--line)"/><text x="${P - 4}" y="${y(max * t) + 4}" font-size="10" fill="var(--muted)" text-anchor="end">${fmtNum(max * t / 1000, 0)}k</text>`).join('')}
    ${series.map(s => `<path d="${s.data.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')} L${x(n - 1)},${y(0)} L${x(0)},${y(0)}Z" fill="${s.color}" opacity=".18"/><path d="${s.data.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')}" fill="none" stroke="${s.color}" stroke-width="2.5"/>`).join('')}
    ${labels.map((l, i) => i % Math.ceil(n / 10) === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 10}" font-size="10" fill="var(--muted)" text-anchor="middle">${l}</text>` : '').join('')}</svg>`;
}
Kit.add({
  id: 'compound-interest', cat: 'utilities', icon: '📈', name: 'Compound Interest Calculator',
  desc: 'Growth with regular contributions, year by year',
  render(root) {
    const P = num(10000), r = num(7), yrs = num(20, { width: '80px' }), pm = num(200), comp = select([['1', 'Yearly'], ['4', 'Quarterly'], ['12', 'Monthly'], ['365', 'Daily']], '12'), cur = input({ value: '$', style: { width: '50px' } });
    const stats = h('div', { class: 'stats' }), chart = h('div'), tbl = h('div', { class: 'scroll', style: { maxHeight: '300px' } });
    const go = () => {
      const n = +comp.value, rate = +r.value / 100, Y = Math.min(100, Math.max(1, +yrs.value)); let bal = +P.value, contrib = +P.value; const bals = [bal], cons = [contrib], rows = [];
      for (let y = 1; y <= Y; y++) { const start = bal; for (let m = 0; m < 12; m++) { bal *= Math.pow(1 + rate / n, n / 12); bal += +pm.value; contrib += +pm.value; } bals.push(bal); cons.push(contrib); rows.push([y, start, contrib, bal - contrib, bal]); }
      const c = v => cur.value + fmtNum(v, 2);
      stats.replaceChildren(...[['Final balance', c(bal)], ['Total contributed', c(contrib)], ['Interest earned', c(bal - contrib)], ['Growth multiple', (bal / Math.max(1, contrib)).toFixed(2) + '×']].map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k))));
      chart.innerHTML = svgChart([{ data: bals, color: 'var(--accent)' }, { data: cons, color: 'var(--ok)' }], bals.map((_, i) => 'Y' + i)) + '<div class="muted"><span style="color:var(--accent)">■</span> Balance &nbsp; <span style="color:var(--ok)">■</span> Contributions</div>';
      tbl.replaceChildren(h('table', { class: 't' }, h('tr', {}, ['Year', 'Start', 'Contributed', 'Interest', 'Balance'].map(t => h('th', {}, t))), rows.map(rw => h('tr', {}, h('td', {}, rw[0]), rw.slice(1).map(v => h('td', {}, c(v)))))));
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Initial amount', P), field('Annual rate %', r), field('Years', yrs), field('Monthly contribution', pm), field('Compounding', comp), field('Currency', cur)), stats, chart, tbl));
    root.addEventListener('input', debounce(go, 80)); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'loan-calculator', cat: 'utilities', icon: '🏦', name: 'Loan & Mortgage Calculator',
  desc: 'Monthly payment, total interest and amortization schedule',
  render(root) {
    const amt = num(250000), rate = num(4.5), yrs = num(25, { width: '80px' }), extra = num(0), stats = h('div', { class: 'stats' }), tbl = h('div', { class: 'scroll', style: { maxHeight: '340px' } });
    const go = () => {
      const P = +amt.value, i = +rate.value / 1200, n = Math.round(+yrs.value * 12), pay = i ? P * i / (1 - Math.pow(1 + i, -n)) : P / n;
      let bal = P, tot = 0, months = 0; const rows = [];
      while (bal > 0.005 && months < 1200) { const int = bal * i; let pr = Math.min(bal, pay - int + +extra.value); bal -= pr; tot += int; months++; if (months % 12 === 0 || bal <= 0.005) rows.push([Math.ceil(months / 12), int, pr, tot, Math.max(0, bal)]); }
      stats.replaceChildren(...[['Monthly payment', fmtNum(pay + +extra.value)], ['Total interest', fmtNum(tot)], ['Total paid', fmtNum(P + tot)], ['Paid off in', `${Math.floor(months / 12)}y ${months % 12}m`]].map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k))));
      tbl.replaceChildren(h('table', { class: 't' }, h('tr', {}, ['Year', 'Interest (last month)', 'Principal (last month)', 'Interest to date', 'Balance'].map(t => h('th', {}, t))), rows.map(r => h('tr', {}, h('td', {}, r[0]), r.slice(1).map(v => h('td', {}, fmtNum(v)))))));
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Loan amount', amt), field('Interest rate % / year', rate), field('Term (years)', yrs), field('Extra monthly payment', extra)), stats, tbl));
    root.addEventListener('input', debounce(go, 80)); go();
  }
});

Kit.add({
  id: 'date-calculator', cat: 'utilities', icon: '📅', name: 'Date & Age Calculator',
  desc: 'Days between dates, add or subtract days, exact age, business days',
  render(root) {
    const today = new Date().toISOString().slice(0, 10);
    const a = input({ type: 'date', value: '2000-01-01' }), b = input({ type: 'date', value: today }), res = h('div', { class: 'stats' });
    const base = input({ type: 'date', value: today }), add = num(30, { width: '90px' }), unit = select(['days', 'weeks', 'months', 'years', 'business days'], 'days'), res2 = h('div', { style: { fontSize: '18px', fontWeight: 700 } });
    const go = () => {
      const d1 = new Date(a.value + 'T00:00'), d2 = new Date(b.value + 'T00:00'); if (isNaN(d1) || isNaN(d2)) return;
      const [s, e] = d1 <= d2 ? [d1, d2] : [d2, d1]; let y = e.getFullYear() - s.getFullYear(), m = e.getMonth() - s.getMonth(), d = e.getDate() - s.getDate();
      if (d < 0) { m--; d += new Date(e.getFullYear(), e.getMonth(), 0).getDate(); } if (m < 0) { y--; m += 12; }
      const days = Math.round((e - s) / 864e5); let bd = 0; for (let t = new Date(s); t < e; t.setDate(t.getDate() + 1)) if (t.getDay() % 6) bd++;
      res.replaceChildren(...[['Difference', `${y}y ${m}m ${d}d`], ['Total days', days.toLocaleString()], ['Weeks', fmtNum(days / 7, 1)], ['Business days', bd.toLocaleString()], ['Hours', (days * 24).toLocaleString()], ['Months (approx.)', fmtNum(days / 30.4369, 1)]].map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k))));
      const r = new Date(base.value + 'T00:00'), n = +add.value;
      if (unit.value === 'days') r.setDate(r.getDate() + n); else if (unit.value === 'weeks') r.setDate(r.getDate() + 7 * n); else if (unit.value === 'months') r.setMonth(r.getMonth() + n); else if (unit.value === 'years') r.setFullYear(r.getFullYear() + n);
      else { let k = Math.abs(n); const st = Math.sign(n) || 1; while (k > 0) { r.setDate(r.getDate() + st); if (r.getDay() % 6) k--; } }
      res2.textContent = isNaN(r) ? '' : r.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    };
    root.append(h('div', { class: 'panel stack' }, h('b', {}, 'Between two dates / age'), h('div', { class: 'row' }, field('From (e.g. birth date)', a), field('To', b)), res,
      h('b', { style: { marginTop: '10px' } }, 'Add or subtract'), h('div', { class: 'row' }, field('Start', base), field('Amount (negative to subtract)', add), field('Unit', unit)), res2));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'bmi-calculator', cat: 'utilities', icon: '⚖️', name: 'BMI Calculator',
  desc: 'Body mass index in metric or imperial units',
  render(root) {
    const sys = select([['m', 'Metric (kg, cm)'], ['i', 'Imperial (lb, in)']], 'm'), w = num(70), hh = num(175), out = h('div', { class: 'stats' }), bar = h('div', { class: 'meter', style: { height: '14px' } });
    const go = () => {
      const kg = sys.value === 'm' ? +w.value : w.value * .45359237, m = (sys.value === 'm' ? +hh.value : hh.value * 2.54) / 100, bmi = kg / (m * m);
      const cat = bmi < 18.5 ? ['Underweight', 'var(--warn)'] : bmi < 25 ? ['Healthy weight', 'var(--ok)'] : bmi < 30 ? ['Overweight', 'var(--warn)'] : ['Obesity', 'var(--bad)'];
      out.replaceChildren(h('div', { class: 'stat' }, h('div', { class: 'v', style: { color: cat[1] } }, isFinite(bmi) ? bmi.toFixed(1) : '—'), h('div', { class: 'k' }, cat[0])), h('div', { class: 'stat' }, h('div', { class: 'v' }, `${fmtNum(18.5 * m * m * (sys.value === 'm' ? 1 : 2.20462), 1)}–${fmtNum(24.9 * m * m * (sys.value === 'm' ? 1 : 2.20462), 1)}`), h('div', { class: 'k' }, 'Healthy range (' + (sys.value === 'm' ? 'kg' : 'lb') + ')')));
      bar.replaceChildren(h('div', { style: { width: Math.min(100, Math.max(0, (bmi - 12) / 28 * 100)) + '%', background: cat[1] } }));
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Units', sys), field('Weight', w), field('Height', hh)), out, bar, h('div', { class: 'muted' }, 'BMI is a rough screening measure, not a diagnosis.')));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'random-picker', cat: 'utilities', icon: '🎲', name: 'Random Number & Picker',
  desc: 'Random numbers, dice, coin flips, or pick winners from a list',
  render(root) {
    const min = num(1), max = num(100), cnt = num(1, { width: '70px' }), uniq = check('No repeats', true), out = h('div', { class: 'big-code', style: { fontSize: '32px', wordBreak: 'break-all' } });
    const list = textarea({ class: 'prose', value: 'Alice\nBob\nCarol\nDave\nEve', style: { minHeight: '120px' } }), picks = num(1, { width: '70px' }), out2 = h('div', { style: { fontSize: '20px', fontWeight: 700 } });
    const gen = () => { const a = Math.ceil(+min.value), b = Math.floor(+max.value), n = Math.max(1, +cnt.value); if (b < a) return; const range = b - a + 1; if (uniq.checked && n > range) { out.textContent = 'Range too small'; return; } const s = new Set(), r = []; while (r.length < n) { const v = a + randInt(range); if (uniq.checked && s.has(v)) continue; s.add(v); r.push(v); } out.textContent = r.join(', '); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Min', min), field('Max', max), field('How many', cnt), uniq, h('button', { class: 'btn primary', onclick: gen }, 'Generate'),
      h('button', { class: 'btn', onclick: () => { out.textContent = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][randInt(6)]; } }, '🎲 Roll die'), h('button', { class: 'btn', onclick: () => { out.textContent = randInt(2) ? 'Heads' : 'Tails'; } }, '🪙 Flip coin')), out),
      h('div', { class: 'panel stack', style: { marginTop: '14px' } }, field('List (one per line)', list), h('div', { class: 'row' }, field('Pick', picks), h('button', { class: 'btn primary', onclick: () => { const items = list.value.split('\n').map(s => s.trim()).filter(Boolean); for (let i = items.length - 1; i > 0; i--) { const j = randInt(i + 1); [items[i], items[j]] = [items[j], items[i]]; } out2.textContent = items.slice(0, Math.max(1, +picks.value)).join(', ') || '—'; } }, 'Pick winner(s)')), out2));
    gen();
  }
});

Kit.add({
  id: 'stopwatch-timer', cat: 'utilities', icon: '⏲️', name: 'Stopwatch & Countdown',
  desc: 'Stopwatch with laps and a countdown timer with alarm',
  render(root) {
    const disp = h('div', { class: 'big-code' }, '00:00.00'), laps = h('div', { class: 'mono' }); let t0 = 0, acc = 0, run = false, raf;
    const fmt = ms => { const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, c = Math.floor(ms / 10) % 100; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`; };
    const tick = () => { if (!disp.isConnected) return; disp.textContent = fmt(acc + (run ? performance.now() - t0 : 0)); raf = requestAnimationFrame(tick); };
    const ss = h('button', { class: 'btn primary', onclick: () => { if (run) { acc += performance.now() - t0; run = false; ss.textContent = 'Start'; } else { t0 = performance.now(); run = true; ss.textContent = 'Stop'; } } }, 'Start');
    const cd = h('div', { class: 'big-code' }, '05:00'), mins = num(5, { width: '70px' }), secs = num(0, { width: '70px' }); let end = 0, cdTimer, left = 300000;
    const beep = () => { try { const a = new AudioContext(); [0, .4, .8].forEach(d => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.3, a.currentTime + d); o.start(a.currentTime + d); o.stop(a.currentTime + d + .25); }); } catch { } };
    const cdShow = ms => { const s = Math.ceil(ms / 1000); cd.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    const cdBtn = h('button', { class: 'btn primary', onclick: () => { if (cdTimer) { clearInterval(cdTimer); cdTimer = null; left = end - Date.now(); cdBtn.textContent = 'Resume'; return; } end = Date.now() + left; cdBtn.textContent = 'Pause'; cdTimer = setInterval(() => { if (!cd.isConnected) return clearInterval(cdTimer); const l = end - Date.now(); if (l <= 0) { clearInterval(cdTimer); cdTimer = null; cd.textContent = '00:00'; cdBtn.textContent = 'Start'; left = (+mins.value * 60 + +secs.value) * 1000; beep(); toast('⏰ Time is up!'); return; } cdShow(l); }, 200); } }, 'Start');
    const setCd = () => { clearInterval(cdTimer); cdTimer = null; cdBtn.textContent = 'Start'; left = (+mins.value * 60 + +secs.value) * 1000; cdShow(left); };
    mins.addEventListener('input', setCd); secs.addEventListener('input', setCd);
    root.append(h('div', { class: 'cols' },
      h('div', { class: 'panel stack' }, h('b', {}, 'Stopwatch'), disp, h('div', { class: 'row' }, ss, h('button', { class: 'btn', onclick: () => { const v = acc + (run ? performance.now() - t0 : 0); laps.prepend(h('div', {}, `Lap ${laps.children.length + 1}: ${fmt(v)}`)); } }, 'Lap'), h('button', { class: 'btn', onclick: () => { run = false; acc = 0; ss.textContent = 'Start'; laps.replaceChildren(); } }, 'Reset')), laps),
      h('div', { class: 'panel stack' }, h('b', {}, 'Countdown'), cd, h('div', { class: 'row' }, field('Minutes', mins), field('Seconds', secs), cdBtn, h('button', { class: 'btn', onclick: setCd }, 'Reset')),
        h('div', { class: 'row' }, [1, 5, 10, 25].map(m => h('button', { class: 'btn sm', onclick: () => { mins.value = m; secs.value = 0; setCd(); } }, m + ' min'))))));
    tick();
  }
});

/* ---------- Business ---------- */
Kit.add({
  id: 'invoice-generator', cat: 'business', icon: '🧾', name: 'Invoice Generator',
  desc: 'Create, save and print/PDF professional invoices',
  render(root) {
    const st = JSON.parse(localStorage.getItem('pk-invoice') || 'null') || { num: 'INV-0001', date: new Date().toISOString().slice(0, 10), due: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), from: 'Your Company\n123 Street\nCity, Country\nyou@company.com', to: 'Client Name\n456 Avenue\nCity, Country', cur: '€', tax: 20, disc: 0, notes: 'Thank you for your business! Payment by bank transfer within 30 days.', items: [{ d: 'Website design', q: 1, p: 1200 }, { d: 'Hosting (12 months)', q: 12, p: 15 }] };
    /* Stored data may come from an imported file: numbers must be numbers. */
    const n0 = v => Number.isFinite(+v) ? +v : 0; st.tax = n0(st.tax); st.disc = n0(st.disc); st.items = (Array.isArray(st.items) ? st.items : []).map(i => ({ d: String(i?.d ?? ''), q: n0(i?.q), p: n0(i?.p) })); for (const k of ['num', 'date', 'due', 'from', 'to', 'cur', 'notes']) st[k] = String(st[k] ?? '');
    const save = () => localStorage.setItem('pk-invoice', JSON.stringify(st));
    const ed = h('div', { class: 'stack' }), pv = h('div', { class: 'invoice print-area' });
    const bind = (k, el) => { el.value = st[k]; el.addEventListener('input', () => { st[k] = el.type === 'number' ? +el.value : el.value; save(); draw(); }); return el; };
    const money = v => esc(st.cur) + ' ' + Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const draw = () => {
      const sub = st.items.reduce((s, i) => s + i.q * i.p, 0), disc = sub * st.disc / 100, tax = (sub - disc) * st.tax / 100, total = sub - disc + tax;
      pv.innerHTML = `<div style="display:flex;justify-content:space-between;gap:20px"><div style="white-space:pre-line"><div style="font-size:26px;font-weight:800;margin-bottom:8px">INVOICE</div>${esc(st.from)}</div>
        <div style="text-align:right"><div><b>No.</b> ${esc(st.num)}</div><div><b>Date</b> ${esc(st.date)}</div><div><b>Due</b> ${esc(st.due)}</div></div></div>
        <div style="margin-top:22px;white-space:pre-line"><b>Bill to</b><br>${esc(st.to)}</div>
        <table><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr>${st.items.map(i => `<tr><td>${esc(i.d)}</td><td class="r">${esc(i.q)}</td><td class="r">${money(i.p)}</td><td class="r">${money(i.q * i.p)}</td></tr>`).join('')}</table>
        <div style="margin-left:auto;width:260px"><div style="display:flex;justify-content:space-between"><span>Subtotal</span><span>${money(sub)}</span></div>${st.disc ? `<div style="display:flex;justify-content:space-between"><span>Discount (${esc(st.disc)}%)</span><span>−${money(disc)}</span></div>` : ''}<div style="display:flex;justify-content:space-between"><span>Tax (${esc(st.tax)}%)</span><span>${money(tax)}</span></div><div style="display:flex;justify-content:space-between;font-weight:800;font-size:18px;border-top:2px solid #111;margin-top:6px;padding-top:6px"><span>Total</span><span>${money(total)}</span></div></div>
        <div style="margin-top:30px;color:#555;white-space:pre-line">${esc(st.notes)}</div>`;
    };
    const items = h('div', { class: 'stack items-ed' });
    const drawItems = () => { items.replaceChildren(...st.items.map((it, i) => h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
      h('input', { value: it.d, style: { flex: 3 }, oninput: e => { it.d = e.target.value; save(); draw(); } }), h('input', { type: 'number', value: it.q, style: { width: '70px' }, oninput: e => { it.q = +e.target.value; save(); draw(); } }),
      h('input', { type: 'number', value: it.p, step: 'any', style: { width: '100px' }, oninput: e => { it.p = +e.target.value; save(); draw(); } }), h('button', { class: 'btn sm', onclick: () => { st.items.splice(i, 1); save(); drawItems(); draw(); } }, '✕'))),
      h('button', { class: 'btn sm', style: { alignSelf: 'flex-start' }, onclick: () => { st.items.push({ d: 'New item', q: 1, p: 0 }); save(); drawItems(); draw(); } }, '+ Add line')); };
    ed.append(h('div', { class: 'row' }, field('Invoice #', bind('num', input({ style: { width: '120px' } }))), field('Date', bind('date', input({ type: 'date' }))), field('Due', bind('due', input({ type: 'date' }))), field('Currency', bind('cur', input({ style: { width: '60px' } })))),
      h('div', { class: 'cols' }, field('From', bind('from', textarea({ class: 'prose', style: { minHeight: '100px' } }))), field('Bill to', bind('to', textarea({ class: 'prose', style: { minHeight: '100px' } })))),
      h('div', { class: 'out-head' }, 'Line items — description · qty · unit price'), items,
      h('div', { class: 'row' }, field('Tax %', bind('tax', num(0, { width: '80px' }))), field('Discount %', bind('disc', num(0, { width: '80px' })))), field('Notes / payment terms', bind('notes', textarea({ class: 'prose', style: { minHeight: '60px' } }))),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => print() }, '🖨 Print / Save as PDF'), h('button', { class: 'btn', onclick: () => { st.num = st.num.replace(/(\d+)(?!.*\d)/, m => String(+m + 1).padStart(m.length, '0')); save(); root.replaceChildren(); Kit.get('invoice-generator').render(root); } }, 'Next invoice number'), h('span', { class: 'muted' }, 'Saved automatically in this browser.')));
    root.append(h('div', { class: 'cols' }, h('div', { class: 'panel' }, ed), pv)); drawItems(); draw();
  }
});

Kit.add({
  id: 'vat-calculator', cat: 'business', icon: '🧮', name: 'VAT / Sales Tax Calculator',
  desc: 'Add or remove tax from a price',
  render(root) {
    const amt = num(100), rate = num(20, { width: '80px' }), mode = select([['add', 'Add tax (price is net)'], ['remove', 'Remove tax (price is gross)']], 'add'), out = h('div', { class: 'stats' });
    const go = () => { const a = +amt.value, r = +rate.value / 100; const [net, gross] = mode.value === 'add' ? [a, a * (1 + r)] : [a / (1 + r), a]; out.replaceChildren(...[['Net', net], ['Tax', gross - net], ['Gross', gross]].map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, fmtNum(v)), h('div', { class: 'k' }, k)))); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Amount', amt), field('Tax rate %', rate), field('Mode', mode), h('div', { class: 'row' }, [5, 7, 10, 19, 20, 21].map(v => h('button', { class: 'btn sm', onclick: () => { rate.value = v; go(); } }, v + '%')))), out));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'margin-calculator', cat: 'business', icon: '💹', name: 'Profit Margin & Markup',
  desc: 'Margin, markup and profit from cost and price, or price from target margin',
  render(root) {
    const cost = num(60), price = num(100), target = num(40, { width: '80px' }), out = h('div', { class: 'stats' }), out2 = h('div', { style: { fontSize: '18px', fontWeight: 700 } });
    const go = () => { const c = +cost.value, p = +price.value; out.replaceChildren(...[['Profit', fmtNum(p - c)], ['Margin', fmtNum((p - c) / p * 100) + '%'], ['Markup', fmtNum((p - c) / c * 100) + '%']].map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k)))); out2.textContent = `Price for a ${target.value}% margin: ${fmtNum(c / (1 - target.value / 100))}`; };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Cost', cost), field('Selling price', price)), out, field('Target margin %', target), out2));
    root.addEventListener('input', go); go();
  }
});

/* ---------- Social ---------- */
const LIMITS = [['X / Twitter post', 280], ['Bluesky post', 300], ['Threads post', 500], ['Mastodon post', 500], ['Instagram caption', 2200], ['TikTok caption', 4000], ['LinkedIn post', 3000], ['Facebook post', 63206], ['YouTube title', 100], ['YouTube description', 5000], ['Pinterest description', 500], ['Meta description (SEO)', 160], ['Page title (SEO)', 60], ['SMS (GSM-7)', 160]];
Kit.add({
  id: 'character-limits', cat: 'social', icon: '📏', name: 'Social Character Counter',
  desc: 'Check a post against every platform’s character limit',
  render(root) {
    const ta = textarea({ class: 'prose', value: 'Just shipped a toolkit where every tool runs in your browser. No uploads, no accounts. 🚀 #privacy #webdev', style: { minHeight: '140px' } });
    const list = h('div', { class: 'stack' }), meta = h('div', { class: 'muted' });
    const go = () => {
      const s = ta.value, g = window.Intl?.Segmenter ? [...new Intl.Segmenter().segment(s)].length : [...s].length;
      const xLen = [...s.replace(/https?:\/\/\S+/g, 'x'.repeat(23))].reduce((n, c) => n + (/[\u1100-\uFFFF]/.test(c) && !/[\u2000-\u2BFF]/.test(c) ? 2 : 1), 0);
      meta.textContent = `${g} characters · ${(s.match(/\S+/g) || []).length} words · ${(s.match(/#[\p{L}\p{N}_]+/gu) || []).length} hashtags · ${(s.match(/@\w+/g) || []).length} mentions`;
      list.replaceChildren(...LIMITS.map(([n, lim]) => { const len = n.startsWith('X') ? xLen : g, pct = len / lim; return h('div', {}, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', {}, n), h('span', { class: 'mono', style: { color: pct > 1 ? 'var(--bad)' : pct > .9 ? 'var(--warn)' : 'var(--muted)' } }, `${len} / ${lim}${pct > 1 ? ` (−${len - lim})` : ''}`)), h('div', { class: 'meter' }, h('div', { style: { width: Math.min(100, pct * 100) + '%', background: pct > 1 ? 'var(--bad)' : pct > .9 ? 'var(--warn)' : 'var(--ok)' } }))); }));
    };
    ta.addEventListener('input', go);
    root.append(h('div', { class: 'panel stack' }, ta, meta, list)); go();
  }
});

Kit.add({
  id: 'utm-builder', cat: 'social', icon: '🏷️', name: 'UTM Link Builder',
  desc: 'Campaign URLs with utm_source, medium, campaign, term and content',
  render(root) {
    const f = { url: input({ value: 'https://example.com/landing', style: { width: '320px' } }), source: input({ value: 'newsletter' }), medium: input({ value: 'email' }), campaign: input({ value: 'winter_sale' }), term: input(), content: input() };
    const out = h('div', { class: 'matchbox' }), lower = check('Force lowercase', true);
    const go = () => { try { const u = new URL(f.url.value); for (const k of ['source', 'medium', 'campaign', 'term', 'content']) { let v = f[k].value.trim().replace(/\s+/g, '_'); if (lower.checked) v = v.toLowerCase(); if (v) u.searchParams.set('utm_' + k, v); else u.searchParams.delete('utm_' + k); } out.textContent = u.toString(); } catch { out.textContent = 'Enter a full URL starting with https://'; } };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, Object.entries(f).map(([k, el]) => field(k === 'url' ? 'Website URL' : 'utm_' + k + (['source', 'medium', 'campaign'].includes(k) ? ' *' : ''), el)), lower), out, h('div', { class: 'row' }, copyBtn(() => out.textContent, 'Copy link'))));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

/* ---------- Security ---------- */
const WORDS = 'able acid aged also area army away baby back ball band bank base bath bear beat bell belt best bird blow blue boat body bold bone book boot born boss both bowl bulk burn bush busy cake calm came camp card care cart case cash cast cell chat chip city clay club coal coat code cold come cook cool cope copy core corn cost crew crop dark data date dawn deal dear deep deer desk dial diet dirt dish disk dock done door dose down draw drop drum dual duck dust duty each earn ease east easy edge else epic even ever exit face fact fair fall farm fast fear feed feel fern file film find fine fire firm fish five flag flat flow folk food foot fork form fort four free frog fuel full fund gain game gate gave gear gift girl give glad glow goal goat gold golf good gray grew grid grow gulf hair half hall hand hang hard harm hawk head heat held hero high hill hint hold hole holy home hood hook hope horn host hour huge hunt idea inch iron item jazz join joke jump jury just keen keep kept kick kind king kite knee knot know lace lack lady lake lamp land lane last late lawn lead leaf lean left lens less life lift like lime line link lion list live load loan lock loft long look loop lord lose loud love luck lung made mail main make mall many mark mask mass meal mean meat meet melt menu mild milk mill mind mine mint miss mode mood moon more moss most move much must nail name navy near neck need nest news next nice nine node none noon norm nose note oath odds okay once only open oval oven over pace pack page paid pain pair palm park part pass past path peak pear peel pick pier pile pine pink pipe plan play plot plug plus poem poet pole pond pony pool poor port pose post pour pull pump pure push quiz race rail rain ramp rank rare rate read real rely rent rest rice rich ride ring rise risk road rock role roof room root rope rose ruby rule rush safe sage sail salt same sand save scan seal seat seed seek self sell send ship shoe shop shot show sign silk sing sink site size skin slim slow snow soap sock soft soil sold sole solo song soon sort soul soup spot star stay stem step stir stop suit sunny surf swan tail take tale talk tall tank tape task taxi team tell tent term test text then tide tile time tiny tone tool toss tour town tree trim trip true tube tune turn twin type unit upon used user vase vast verb very vest view vine visa void vote wage wait wake walk wall want warm wave weak wear week well west what wheel wide wife wild will wind wine wing wire wise wish wolf wood wool word work yard yarn year yoga zero zinc zone'.split(' ');
Kit.add({
  id: 'password-generator', cat: 'security', icon: '🔑', name: 'Password & Passphrase Generator',
  desc: 'Strong random passwords or memorable passphrases, with entropy',
  render(root) {
    const mode = select([['pw', 'Password'], ['pp', 'Passphrase']], 'pw'), len = input({ type: 'range', min: 6, max: 64, value: 20 }), lenV = h('b', {}, '20');
    const sets = { lower: check('a–z', true), upper: check('A–Z', true), digits: check('0–9', true), symbols: check('!@#…', true) }, noAmb = check('Avoid look-alikes (Il1O0)'), words = num(5, { min: 3, max: 12, width: '70px' }), sep = input({ value: '-', style: { width: '50px' } }), capW = check('Capitalize', true), addNum = check('Add a number', true);
    const count = num(5, { min: 1, max: 50, width: '70px' }), out = h('div', { class: 'list-items' }), ent = h('div', { class: 'muted' });
    const go = () => {
      lenV.textContent = len.value; const res = []; let bits;
      if (mode.value === 'pw') {
        const pools = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.?/~' };
        let active = Object.keys(sets).filter(k => sets[k].checked).map(k => noAmb.checked ? pools[k].replace(/[Il1O0o]/g, '') : pools[k]); if (!active.length) active = [pools.lower];
        const all = active.join(''), L = +len.value; bits = L * Math.log2(all.length);
        for (let n = 0; n < +count.value; n++) { let p; do { p = Array.from({ length: L }, () => all[randInt(all.length)]); } while (L >= active.length && !active.every(s => p.some(c => s.includes(c)))); res.push(p.join('')); }
      } else {
        const W = +words.value; bits = W * Math.log2(WORDS.length) + (addNum.checked ? Math.log2(100) : 0);
        for (let n = 0; n < +count.value; n++) { const w = Array.from({ length: W }, () => { const x = WORDS[randInt(WORDS.length)]; return capW.checked ? x[0].toUpperCase() + x.slice(1) : x; }); if (addNum.checked) w[randInt(W)] += randInt(100); res.push(w.join(sep.value)); }
      }
      const strength = bits < 40 ? ['Weak', 'var(--bad)'] : bits < 60 ? ['Fair', 'var(--warn)'] : bits < 90 ? ['Strong', 'var(--ok)'] : ['Very strong', 'var(--ok)'];
      ent.innerHTML = `Entropy ≈ <b>${Math.round(bits)} bits</b> · <b style="color:${strength[1]}">${strength[0]}</b> · generated with crypto.getRandomValues`;
      out.replaceChildren(...res.map(p => h('div', {}, h('span', { class: 'mono', style: { fontSize: '15px', wordBreak: 'break-all' } }, p), copyBtn(p))));
    };
    const pwBox = h('div', { class: 'row' }, field('Length', h('div', { class: 'row' }, len, lenV)), ...Object.values(sets), noAmb), ppBox = h('div', { class: 'row' }, field('Words', words), field('Separator', sep), capW, addNum);
    const sw = () => { pwBox.hidden = mode.value !== 'pw'; ppBox.hidden = mode.value === 'pw'; };
    mode.addEventListener('change', sw);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Type', mode), field('How many', count), h('button', { class: 'btn primary', onclick: go }, '↻ Generate')), pwBox, ppBox, ent, out));
    root.addEventListener('input', go); root.addEventListener('change', go); sw(); go();
  }
});

Kit.add({
  id: 'password-strength', cat: 'security', icon: '🛡️', name: 'Password Strength Checker',
  desc: 'Estimate entropy and crack time, spot common weaknesses (stays on your device)',
  render(root) {
    const pw = input({ type: 'password', placeholder: 'Type a password', style: { width: '320px', fontSize: '16px' } }), show = check('Show'), meter = h('div', { class: 'meter', style: { height: '12px' } }), out = h('div', { class: 'stack' });
    const common = ['password', '123456', 'qwerty', 'letmein', 'admin', 'welcome', 'monkey', 'dragon', 'iloveyou', 'abc123', 'football', 'baseball', 'master', 'sunshine', 'princess', 'login', 'passw0rd', 'starwars', 'shadow', 'trustno1'];
    show.input.addEventListener('change', () => pw.type = show.checked ? 'text' : 'password');
    pw.addEventListener('input', () => {
      const p = pw.value; if (!p) { out.replaceChildren(); meter.replaceChildren(); return; }
      let pool = 0; if (/[a-z]/.test(p)) pool += 26; if (/[A-Z]/.test(p)) pool += 26; if (/\d/.test(p)) pool += 10; if (/[^A-Za-z0-9]/.test(p)) pool += 33;
      let bits = [...p].length * Math.log2(pool || 1); const issues = [];
      if (common.some(c => p.toLowerCase().replace(/[@4]/g, 'a').replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').includes(c))) { issues.push('Contains a very common password'); bits = Math.min(bits, 12); }
      if (/(.)\1{2,}/.test(p)) { issues.push('Repeated characters (aaa)'); bits *= .8; }
      if (/(abc|bcd|cde|123|234|345|456|567|678|789|qwe|wer|asd|zxc)/i.test(p)) { issues.push('Sequential characters (abc, 123, qwe)'); bits *= .8; }
      if (/^(19|20)\d{2}$|\b(19|20)\d{2}\b/.test(p)) issues.push('Looks like it contains a year');
      if (p.length < 12) issues.push('Shorter than 12 characters');
      if (pool <= 26) issues.push('Uses only one type of character');
      const secs = Math.pow(2, bits) / 2 / 1e10, t = secs < 1 ? 'instantly' : secs < 3600 ? Math.round(secs / 60) + ' minutes' : secs < 86400 * 365 ? Math.round(secs / 86400) + ' days' : secs < 3.15e7 * 1e6 ? fmtNum(secs / 3.15e7, 0) + ' years' : 'millions of years +';
      const lvl = bits < 35 ? ['Very weak', 'var(--bad)', 15] : bits < 50 ? ['Weak', 'var(--bad)', 35] : bits < 65 ? ['Fair', 'var(--warn)', 55] : bits < 85 ? ['Strong', 'var(--ok)', 78] : ['Very strong', 'var(--ok)', 100];
      meter.replaceChildren(h('div', { style: { width: lvl[2] + '%', background: lvl[1] } }));
      out.replaceChildren(h('div', { style: { fontSize: '18px', fontWeight: 700, color: lvl[1] } }, lvl[0]), h('div', {}, `≈ ${Math.round(bits)} bits of entropy · offline brute force at 10 billion guesses/s: `, h('b', {}, t)), issues.length ? h('ul', {}, issues.map(i => h('li', {}, i))) : h('div', { class: 'ok' }, 'No obvious weaknesses found.'));
    });
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, pw, show), meter, out, h('div', { class: 'muted' }, 'Nothing you type here is stored or sent anywhere.')));
  }
});

Kit.add({
  id: 'encrypt-text', cat: 'security', icon: '🔏', name: 'Encrypt / Decrypt Text',
  desc: 'AES-256-GCM with a password (PBKDF2, 600k iterations)',
  render(root) {
    const pass = input({ type: 'password', placeholder: 'Password', style: { width: '240px' } }), inp = textarea({ class: 'prose', placeholder: 'Message to encrypt, or ciphertext to decrypt', value: 'Meet at the usual place at 7.' }), out = outputBox('Result', 140), err = h('div', { class: 'err' });
    const doEnc = async () => { err.textContent = ''; if (!pass.value) return err.textContent = 'Enter a password'; out.value = await sealText(inp.value, pass.value); };
    const doDec = async () => { err.textContent = ''; try { out.value = await openText(inp.value, pass.value); } catch { err.textContent = 'Could not decrypt: wrong password or damaged text.'; } };
    root.append(h('div', { class: 'panel stack' }, field('Input', inp), h('div', { class: 'row' }, field('Password', pass), h('button', { class: 'btn primary', onclick: doEnc }, '🔒 Encrypt'), h('button', { class: 'btn', onclick: doDec }, '🔓 Decrypt')), err, out,
      h('div', { class: 'muted' }, 'Share the ciphertext and the password through different channels. Lose the password and the text cannot be recovered.')));
  }
});

async function totp(secret, step = 30, digits = 6, algo = 'SHA-1', t = Date.now()) {
  const counter = Math.floor(t / 1000 / step), buf = new ArrayBuffer(8), dv = new DataView(buf); dv.setUint32(0, Math.floor(counter / 2 ** 32)); dv.setUint32(4, counter >>> 0);
  const key = await crypto.subtle.importKey('raw', base32Decode(secret), { name: 'HMAC', hash: algo }, false, ['sign']);
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf)), o = s[s.length - 1] & 15;
  return String((((s[o] & 127) << 24) | (s[o + 1] << 16) | (s[o + 2] << 8) | s[o + 3]) % 10 ** digits).padStart(digits, '0');
}
Kit.add({
  id: 'totp', cat: 'security', icon: '🔢', name: '2FA Code Generator (TOTP)',
  desc: 'Generate authenticator codes from a Base32 secret, or create a new secret',
  render(root) {
    const sec = input({ value: 'JBSWY3DPEHPK3PXP', style: { width: '300px', fontFamily: 'var(--mono)' } }), digits = select(['6', '8'], '6'), algo = select(['SHA-1', 'SHA-256', 'SHA-512'], 'SHA-1'), period = num(30, { width: '70px' });
    const code = h('div', { class: 'big-code' }), nextC = h('div', { class: 'muted' }), bar = h('div', { class: 'meter' }), err = h('div', { class: 'err' }), uri = h('div', { class: 'matchbox' });
    const tick = async () => {
      if (!code.isConnected) return clearInterval(iv);
      try { err.textContent = ''; const p = +period.value || 30, now = Date.now(); code.textContent = await totp(sec.value, p, +digits.value, algo.value, now); nextC.textContent = 'Next: ' + await totp(sec.value, p, +digits.value, algo.value, now + p * 1000); const left = p - (now / 1000) % p; bar.replaceChildren(h('div', { style: { width: (left / p * 100) + '%', background: left < 5 ? 'var(--bad)' : 'var(--accent)' } })); uri.textContent = `otpauth://totp/Example:me?secret=${sec.value.replace(/\s/g, '').toUpperCase()}&issuer=Example&algorithm=${algo.value.replace('-', '')}&digits=${digits.value}&period=${p}`; }
      catch (e) { err.textContent = e.message; code.textContent = '——'; }
    };
    const iv = setInterval(tick, 500);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Base32 secret', sec), h('button', { class: 'btn', onclick: () => { sec.value = base32Encode(crypto.getRandomValues(new Uint8Array(20))).replace(/=+$/, ''); tick(); } }, 'New secret'), field('Digits', digits), field('Algorithm', algo), field('Period (s)', period)),
      err, h('div', { class: 'row', style: { alignItems: 'center' } }, code, copyBtn(() => code.textContent)), bar, nextC, h('div', { class: 'out-head' }, 'otpauth URI (paste into the QR Code Generator to enrol an app)'), uri));
    tick();
  }
});

Kit.add({
  id: 'secret-generator', cat: 'security', icon: '🗝️', name: 'Secret Key & Random String',
  desc: 'Random API keys and secrets as hex, Base64, Base64URL or alphanumeric',
  render(root) {
    const bytes = num(32, { min: 4, max: 512, width: '80px' }), fmt = select([['hex', 'Hex'], ['b64', 'Base64'], ['b64url', 'Base64URL'], ['alnum', 'Alphanumeric']], 'hex'), prefix = input({ placeholder: 'e.g. sk_live_', style: { width: '120px' } }), count = num(5, { min: 1, max: 50, width: '70px' }), out = h('div', { class: 'list-items' });
    const go = () => { const r = []; for (let i = 0; i < +count.value; i++) { const n = Math.max(4, +bytes.value), b = crypto.getRandomValues(new Uint8Array(n)); let s = fmt.value === 'hex' ? toHex(b) : fmt.value === 'b64' ? bytesToB64(b) : fmt.value === 'b64url' ? bytesToB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : (() => { const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; return Array.from({ length: Math.ceil(n * 8 / Math.log2(62)) }, () => a[randInt(62)]).join(''); })(); r.push(prefix.value + s); } out.replaceChildren(...r.map(s => h('div', {}, h('span', { class: 'mono', style: { wordBreak: 'break-all' } }, s), copyBtn(s)))); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Bytes of randomness', bytes), field('Encoding', fmt), field('Prefix', prefix), field('How many', count), h('button', { class: 'btn primary', onclick: go }, '↻ Generate')), out));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'text-redactor', cat: 'security', icon: '⬛', name: 'Text Redactor',
  desc: 'Mask emails, phone numbers, card numbers, IPs and custom words before sharing',
  render(root) {
    const o = { email: check('Emails', true), phone: check('Phone numbers', true), card: check('Card numbers', true), ip: check('IP addresses', true), url: check('URLs'), iban: check('IBANs', true) };
    const custom = input({ placeholder: 'Extra words, comma-separated', style: { width: '260px' } }), style = select([['block', '█████'], ['tag', '[REDACTED]'], ['star', '*****']], 'block');
    textTool(root, {
      sample: 'Hi, I am Jane (jane.doe@mail.com, +33 6 12 34 56 78).\nCard 4111 1111 1111 1111, server 192.168.0.12, IBAN FR76 3000 6000 0112 3456 7890 189.\nSee https://intranet.example.com/x', controls: [...Object.values(o), field('Custom', custom), field('Style', style)],
      run(s) {
        const R = { email: /[\w.+-]+@[\w-]+(\.[\w-]+)+/g, card: /\b(?:\d[ -]?){13,19}\b/g, iban: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?\b/g, ip: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, phone: /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{1,4}\)?[\s.-]?){2,5}\d{2,4}\b/g, url: /https?:\/\/\S+/g };
        let n = 0; const rep = m => { n++; return style.value === 'tag' ? '[REDACTED]' : (style.value === 'star' ? '*' : '█').repeat(Math.min(m.length, 12)); };
        for (const k of ['email', 'url', 'iban', 'card', 'ip', 'phone']) if (o[k].checked) s = s.replace(R[k], m => k === 'phone' && m.replace(/\D/g, '').length < 7 ? m : rep(m));
        for (const w of custom.value.split(',').map(x => x.trim()).filter(Boolean)) s = s.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), rep);
        return { out: s, info: `${n} item(s) redacted` };
      }
    });
  }
});

/* ---------- Files ---------- */
const SIGS = [['89504E47', 'PNG image'], ['FFD8FF', 'JPEG image'], ['47494638', 'GIF image'], ['52494646????????57454250', 'WebP image'], ['25504446', 'PDF document'], ['504B0304', 'ZIP archive (also DOCX/XLSX/PPTX/EPUB/JAR)'], ['1F8B', 'GZIP archive'], ['377ABCAF', '7-Zip archive'], ['526172211A07', 'RAR archive'], ['7F454C46', 'ELF executable'], ['4D5A', 'Windows executable (EXE/DLL)'], ['CAFEBABE', 'Java class / Mach-O fat binary'], ['CFFAEDFE', 'Mach-O 64-bit binary'], ['494433', 'MP3 audio (ID3)'], ['FFFB', 'MP3 audio'], ['664C6143', 'FLAC audio'], ['4F676753', 'OGG media'], ['52494646????????57415645', 'WAV audio'], ['????????66747970', 'MP4 / MOV / HEIC (ISO media)'], ['1A45DFA3', 'Matroska / WebM video'], ['3C3F786D6C', 'XML document'], ['3C21444F43', 'HTML document'], ['7B', 'JSON / text (starts with {)'], ['D0CF11E0', 'Legacy MS Office (DOC/XLS/PPT)'], ['53514C69746520666F726D6174', 'SQLite database'], ['774F4646', 'WOFF font'], ['774F4632', 'WOFF2 font'], ['00010000', 'TrueType font'], ['4F54544F', 'OpenType font'], ['424D', 'BMP image'], ['49492A00', 'TIFF image'], ['4D4D002A', 'TIFF image'], ['00000100', 'ICO icon']];
Kit.add({
  id: 'file-inspector', cat: 'files', icon: '🔎', name: 'File Inspector',
  desc: 'Real file type from magic bytes, size, SHA-256 and a hex preview',
  render(root) {
    const out = h('div', { class: 'stack' });
    root.append(h('div', { class: 'panel stack' }, dropZone(async ([f]) => {
      const buf = new Uint8Array(await readBuf(f)), hex = toHex(buf.subarray(0, 32)).toUpperCase();
      const sig = SIGS.find(([s]) => s.length <= hex.length && [...s].every((c, i) => c === '?' || c === hex[i]));
      const ext = (f.name.match(/\.([^.]+)$/) || [])[1] || '—', sha = toHex(await crypto.subtle.digest('SHA-256', buf));
      let ascii = 0; const sample = buf.subarray(0, 4096); sample.forEach(b => { if (b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127)) ascii++; });
      const rows = [['Name', f.name], ['Extension', ext], ['Declared MIME type', f.type || 'unknown'], ['Detected type', sig ? sig[1] : ascii / Math.max(1, sample.length) > .95 ? 'Plain text' : 'Unknown binary'], ['Size', `${fmtBytes(f.size)} (${f.size.toLocaleString()} bytes)`], ['Last modified', new Date(f.lastModified).toLocaleString()], ['SHA-256', sha], ['Magic bytes', hex.match(/../g).slice(0, 16).join(' ')]];
      const lines = []; for (let o = 0; o < Math.min(buf.length, 512); o += 16) { const ch = buf.subarray(o, o + 16); lines.push(o.toString(16).padStart(8, '0') + '  ' + [...ch].map(b => b.toString(16).padStart(2, '0')).join(' ').padEnd(48) + '  ' + [...ch].map(b => b >= 32 && b < 127 ? String.fromCharCode(b) : '.').join('')); }
      out.replaceChildren(h('table', { class: 't' }, rows.map(([k, v]) => h('tr', {}, h('th', { style: { width: '180px' } }, k), h('td', { class: 'mono' }, v)))),
        sig && ext !== '—' && !sig[1].toLowerCase().includes(ext.toLowerCase().replace('jpg', 'jpeg')) && !(sig[1].startsWith('ZIP') && /docx|xlsx|pptx|epub|jar|apk/i.test(ext)) && !(sig[1].includes('ISO media') && /mp4|mov|m4a|heic|heif|m4v|3gp|avif/i.test(ext)) ? h('div', { class: 'err' }, `⚠ The extension ".${ext}" doesn't match the detected type.`) : null,
        h('div', { class: 'out-head' }, 'Hex view (first 512 bytes)'), h('pre', { class: 'matchbox', style: { fontSize: '12px' } }, lines.join('\n')));
    }), out, h('div', { class: 'muted' }, 'The file is read locally; nothing is uploaded.')));
  }
});

Kit.add({
  id: 'file-compare', cat: 'files', icon: '🟰', name: 'Compare Two Files',
  desc: 'Check whether two files are byte-identical via SHA-256',
  render(root) {
    const res = [null, null], out = h('div', { style: { fontSize: '18px', fontWeight: 700 } }), labels = [h('div', { class: 'muted mono' }), h('div', { class: 'muted mono' })];
    const check2 = () => { if (res[0] && res[1]) out.replaceChildren(res[0] === res[1] ? h('span', { class: 'ok' }, '✓ Files are identical') : h('span', { class: 'err' }, '✗ Files are different')); };
    const zone = i => dropZone(async ([f]) => { res[i] = toHex(await crypto.subtle.digest('SHA-256', await readBuf(f))); labels[i].textContent = `${f.name} · ${fmtBytes(f.size)} · SHA-256 ${res[i]}`; check2(); }, { label: `Drop file ${i + 1}` });
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'cols' }, h('div', { class: 'stack' }, zone(0), labels[0]), h('div', { class: 'stack' }, zone(1), labels[1])), out));
  }
});

/* ---------- Media ---------- */
function encodeWav(buffer, start, end) {
  const ch = buffer.numberOfChannels, sr = buffer.sampleRate, s0 = Math.floor(start * sr), s1 = Math.floor(end * sr), len = Math.max(0, s1 - s0);
  const out = new DataView(new ArrayBuffer(44 + len * ch * 2)), w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + len * ch * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, len * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => buffer.getChannelData(c)); let o = 44;
  for (let i = s0; i < s1; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Blob([out], { type: 'audio/wav' });
}
Kit.add({
  id: 'audio-trimmer', cat: 'media', icon: '🎵', name: 'Audio Trimmer',
  desc: 'See the waveform, cut a section and export it as WAV',
  render(root) {
    let buf = null, name = 'audio';
    const cv = h('canvas', { width: 1000, height: 140, style: { width: '100%', height: '140px', background: 'var(--panel2)', borderRadius: '8px' } });
    const s = num(0, { width: '90px' }), e = num(0, { width: '90px' }), fadeIn = check('Fade in'), fadeOut = check('Fade out'), info = h('div', { class: 'muted' }), player = h('audio', { controls: true, style: { width: '100%' } });
    const work = h('div', { class: 'stack', hidden: true }, cv, h('div', { class: 'row' }, field('Start (s)', s), field('End (s)', e), fadeIn, fadeOut,
      h('button', { class: 'btn', onclick: () => { player.src = URL.createObjectURL(makeWav()); player.play(); } }, '▶ Preview selection'), h('button', { class: 'btn primary', onclick: () => download(makeWav(), `${name}-trimmed.wav`) }, '⬇ Export WAV')), player);
    const makeWav = () => {
      const a = Math.max(0, +s.value), b = Math.min(buf.duration, +e.value || buf.duration);
      if (!fadeIn.checked && !fadeOut.checked) return encodeWav(buf, a, b);
      const ctx = new OfflineAudioContext(buf.numberOfChannels, buf.length, buf.sampleRate), copy = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
      for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c).slice(), sr = buf.sampleRate, fl = Math.min(2, (b - a) / 3) * sr; for (let i = 0; i < fl; i++) { if (fadeIn.checked) d[Math.floor(a * sr) + i] *= i / fl; if (fadeOut.checked) d[Math.floor(b * sr) - i - 1] *= i / fl; } copy.copyToChannel(d, c); }
      return encodeWav(copy, a, b);
    };
    const draw = () => {
      const x = cv.getContext('2d'), W = cv.width, H = cv.height, d = buf.getChannelData(0), step = Math.ceil(d.length / W); x.clearRect(0, 0, W, H);
      const a = +s.value / buf.duration * W, b = (+e.value || buf.duration) / buf.duration * W; x.fillStyle = 'rgba(91,75,219,.15)'; x.fillRect(a, 0, b - a, H);
      x.fillStyle = getComputedStyle(document.body).getPropertyValue('--accent');
      for (let i = 0; i < W; i++) { let mn = 1, mx = -1; for (let j = 0; j < step; j++) { const v = d[i * step + j] || 0; if (v < mn) mn = v; if (v > mx) mx = v; } x.fillRect(i, (1 + mn) * H / 2, 1, Math.max(1, (mx - mn) * H / 2)); }
    };
    cv.addEventListener('click', ev => { if (!buf) return; const b = cv.getBoundingClientRect(), t = +((ev.clientX - b.left) / b.width * buf.duration).toFixed(2); if (Math.abs(t - s.value) < Math.abs(t - e.value)) s.value = t; else e.value = t; draw(); });
    root.append(h('div', { class: 'panel stack' }, dropZone(async ([f]) => {
      try { name = baseName(f.name); buf = await new AudioContext().decodeAudioData(await readBuf(f)); s.value = 0; e.value = +buf.duration.toFixed(2); info.textContent = `${f.name} · ${buf.duration.toFixed(2)} s · ${buf.sampleRate} Hz · ${buf.numberOfChannels} channel(s)`; work.hidden = false; draw(); }
      catch { info.textContent = 'This browser cannot decode that audio file.'; }
    }, { accept: 'audio/*,video/*', label: 'Drop an audio file (MP3, WAV, M4A, OGG…) — or a video to extract its audio' }), info, h('div', { class: 'muted' }, 'Click the waveform to move the nearest start/end marker.'), work));
    root.addEventListener('input', () => buf && draw());
  }
});

Kit.add({
  id: 'video-frames', cat: 'media', icon: '🎞️', name: 'Video Frame Extractor',
  desc: 'Grab still frames from a video as PNG or JPEG',
  render(root) {
    const video = h('video', { controls: true, style: { width: '100%', maxHeight: '420px', borderRadius: '8px', background: '#000' } }), thumbs = h('div', { class: 'thumbs' }), info = h('div', { class: 'muted' });
    const every = num(5, { width: '70px' }); let name = 'video';
    const grab = () => { const c = canvasOf(video.videoWidth, video.videoHeight); c.getContext('2d').drawImage(video, 0, 0); const t = video.currentTime.toFixed(2); thumbs.append(h('div', { class: 'thumb' }, h('img', { src: c.toDataURL('image/jpeg', .7), style: { cursor: 'pointer' }, title: 'Download', onclick: async () => download(await canvasBlob(c), `${name}-${t}s.png`) }), t + 's')); };
    const seek = t => new Promise(r => { video.onseeked = () => r(); video.currentTime = t; });
    const work = h('div', { class: 'stack', hidden: true }, video, h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: grab }, '📸 Capture current frame'), field('Every N seconds', every),
      h('button', { class: 'btn', onclick: async () => { video.pause(); const n = Math.max(.5, +every.value); for (let t = 0; t < video.duration && thumbs.children.length < 200; t += n) { await seek(t); grab(); } } }, 'Capture series'), h('button', { class: 'btn', onclick: () => thumbs.replaceChildren() }, 'Clear')), h('div', { class: 'muted' }, 'Click a thumbnail to download it as PNG.'), thumbs);
    root.append(h('div', { class: 'panel stack' }, dropZone(([f]) => { name = baseName(f.name); video.src = URL.createObjectURL(f); video.onloadedmetadata = () => { info.textContent = `${f.name} · ${video.videoWidth}×${video.videoHeight} · ${video.duration.toFixed(1)} s`; work.hidden = false; }; video.onerror = () => info.textContent = 'This browser cannot play that video format.'; }, { accept: 'video/*' }), info, work));
  }
});

Kit.add({
  id: 'webcam-photo', cat: 'media', icon: '📷', name: 'Webcam Photo',
  desc: 'Take a photo with your camera, mirrored or not, and save it',
  render(root) {
    const video = h('video', { autoplay: true, playsinline: true, muted: true, style: { width: '100%', maxWidth: '640px', borderRadius: '8px', background: '#000', transform: 'scaleX(-1)' } }), mirror = check('Mirror', true), shots = h('div', { class: 'thumbs' }), err = h('div', { class: 'err' });
    let stream = null;
    mirror.input.addEventListener('change', () => video.style.transform = mirror.checked ? 'scaleX(-1)' : 'none');
    const stop = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
    const obs = new MutationObserver(() => { if (!video.isConnected) { stop(); obs.disconnect(); } }); obs.observe(document.body, { childList: true, subtree: true });
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: async () => { try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280 } }); video.srcObject = stream; } catch (e) { err.textContent = 'Camera unavailable: ' + e.message; } } }, 'Start camera'),
      h('button', { class: 'btn', onclick: () => { if (!stream) return; const c = canvasOf(video.videoWidth, video.videoHeight), x = c.getContext('2d'); if (mirror.checked) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(video, 0, 0); shots.prepend(h('div', { class: 'thumb' }, h('img', { src: c.toDataURL('image/jpeg', .8), style: { cursor: 'pointer' }, onclick: async () => download(await canvasBlob(c, 'image/jpeg', .92), `photo-${Date.now()}.jpg`) }), 'download')); } }, '📸 Snap'),
      h('button', { class: 'btn', onclick: stop }, 'Stop'), mirror), err, video, shots));
  }
});
