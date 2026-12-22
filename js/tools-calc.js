/* Calculators built on a small form → results helper (Utilities, Business, Design). */

/**
 * fields: [[key, label, default, extra?]] where extra may be {options:[...]} (select), {type:'text'|'date'|'time'}, {width}
 * compute(values) -> [[label, value, hint?], ...] | { stats, note, html }
 */
function calcTool(root, fields, compute, { note } = {}) {
  const els = {};
  const ctr = h('div', { class: 'row' }, fields.map(([k, label, def, x = {}]) => {
    let el;
    if (x.options) el = select(x.options, String(def));
    else if (x.type) el = input({ type: x.type, value: def, style: { width: x.width || (x.type === 'text' ? '220px' : 'auto') } });
    else el = num(def, { width: x.width || '120px' });
    els[k] = el; return field(label, el);
  }));
  const stats = h('div', { class: 'stats' }), extra = h('div'), err = h('div', { class: 'err' });
  const go = () => {
    err.textContent = '';
    const v = {}; for (const [k, , , x = {}] of fields) v[k] = x.options || x.type ? els[k].value : +els[k].value;
    try {
      let r = compute(v); if (Array.isArray(r)) r = { stats: r };
      stats.replaceChildren(...(r.stats || []).map(([k, val, hint]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, typeof val === 'number' ? fmtNum(val, 4) : val), h('div', { class: 'k' }, k), hint ? h('div', { class: 'muted' }, hint) : null)));
      extra.innerHTML = r.html || ''; if (r.note) extra.prepend(h('div', { class: 'muted' }, r.note));
    } catch (e) { err.textContent = e.message; }
  };
  root.append(h('div', { class: 'panel stack' }, ctr, err, stats, extra, note ? h('div', { class: 'muted' }, note) : null));
  root.addEventListener('input', debounce(go, 60)); root.addEventListener('change', go); go();
  return els;
}
const CALC = (id, cat, icon, name, desc, fields, compute, opts) => Kit.add({ id, cat, icon, name, desc, render: root => calcTool(root, fields, compute, opts) });
const money2 = v => fmtNum(v, 2);

/* ---------- Finance & everyday ---------- */
CALC('discount-calculator', 'utilities', '🏷️', 'Discount Calculator', 'Sale price, savings and stacked discounts',
  [['price', 'Original price', 80], ['d1', 'Discount %', 25], ['d2', 'Extra discount % (stacked)', 10], ['tax', 'Sales tax %', 0]],
  v => { const p1 = v.price * (1 - v.d1 / 100), p2 = p1 * (1 - v.d2 / 100), fin = p2 * (1 + v.tax / 100); return [['Final price', money2(fin)], ['You save', money2(v.price - p2)], ['Effective discount', fmtNum((1 - p2 / v.price) * 100, 2) + '%', 'not ' + (v.d1 + v.d2) + '%'], ['After first discount', money2(p1)]]; });

CALC('tip-split', 'utilities', '🍽️', 'Tip & Split Bill', 'Tip and split the bill between people',
  [['bill', 'Bill amount', 120], ['tip', 'Tip %', 15], ['people', 'People', 4], ['round', 'Round up each share', 'no', { options: [['no', 'No'], ['1', 'To 1'], ['5', 'To 5']] }]],
  v => { const tip = v.bill * v.tip / 100, tot = v.bill + tip; let each = tot / Math.max(1, v.people); if (v.round !== 'no') each = Math.ceil(each / +v.round) * +v.round; return [['Each person pays', money2(each)], ['Tip', money2(tip)], ['Total', money2(tot)], ['Total if rounded', money2(each * Math.max(1, v.people))]]; });

CALC('simple-interest', 'utilities', '💵', 'Simple Interest', 'Interest on a principal without compounding',
  [['p', 'Principal', 5000], ['r', 'Rate % per year', 5], ['t', 'Years', 3]],
  v => { const i = v.p * v.r / 100 * v.t; return [['Interest', money2(i)], ['Total', money2(v.p + i)], ['Per month', money2(i / (v.t * 12))]]; });

CALC('cagr', 'utilities', '📈', 'CAGR Calculator', 'Compound annual growth rate between two values',
  [['a', 'Start value', 10000], ['b', 'End value', 18000], ['y', 'Years', 5]],
  v => { const c = Math.pow(v.b / v.a, 1 / v.y) - 1; return [['CAGR', fmtNum(c * 100, 3) + '%'], ['Total growth', fmtNum((v.b / v.a - 1) * 100, 2) + '%'], ['Multiple', fmtNum(v.b / v.a, 3) + '×']]; });

CALC('rule-of-72', 'utilities', '⏳', 'Rule of 72', 'Years for an investment to double',
  [['r', 'Annual return %', 8]],
  v => [['Rule of 72', fmtNum(72 / v.r, 2) + ' years'], ['Exact', fmtNum(Math.log(2) / Math.log(1 + v.r / 100), 2) + ' years'], ['Triple (rule of 114)', fmtNum(114 / v.r, 2) + ' years']]);

CALC('inflation', 'utilities', '🎈', 'Inflation Calculator', 'Future cost and purchasing power over time',
  [['amt', 'Amount today', 1000], ['r', 'Inflation % per year', 3], ['y', 'Years', 10]],
  v => { const f = Math.pow(1 + v.r / 100, v.y); return [['Future cost of the same goods', money2(v.amt * f)], ['Future purchasing power of today’s amount', money2(v.amt / f)], ['Cumulative inflation', fmtNum((f - 1) * 100, 2) + '%']]; });

CALC('savings-goal', 'utilities', '🎯', 'Savings Goal Calculator', 'How long until you reach a savings target, or what to save per month',
  [['goal', 'Goal', 20000], ['start', 'Already saved', 2000], ['pm', 'Monthly saving', 400], ['r', 'Annual return %', 3], ['months', 'Target months (for required saving)', 36]],
  v => {
    const i = v.r / 1200; let bal = v.start, m = 0; while (bal < v.goal && m < 1200) { bal = bal * (1 + i) + v.pm; m++; }
    const f = Math.pow(1 + i, v.months), need = i ? (v.goal - v.start * f) * i / (f - 1) : (v.goal - v.start) / v.months;
    return [['Time to goal', m >= 1200 ? 'over 100 years' : `${Math.floor(m / 12)}y ${m % 12}m`], ['Months', m], [`Monthly saving needed for ${v.months} months`, money2(Math.max(0, need))]];
  });

CALC('sip-calculator', 'utilities', '🪙', 'SIP Calculator', 'Future value of a monthly investment plan',
  [['pm', 'Monthly investment', 500], ['r', 'Expected return % / year', 10], ['y', 'Years', 15]],
  v => { const i = v.r / 1200, n = v.y * 12, fv = i ? v.pm * ((Math.pow(1 + i, n) - 1) / i) * (1 + i) : v.pm * n; return [['Future value', money2(fv)], ['Invested', money2(v.pm * n)], ['Gains', money2(fv - v.pm * n)]]; });

CALC('unit-price', 'utilities', '⚖️', 'Unit Price Comparison', 'Which pack is better value per gram, ml or piece',
  [['p1', 'Pack A price', 3.49], ['q1', 'Pack A quantity', 500], ['p2', 'Pack B price', 5.99], ['q2', 'Pack B quantity', 1000]],
  v => { const a = v.p1 / v.q1, b = v.p2 / v.q2, best = a < b ? 'A' : a > b ? 'B' : 'Same'; return [['Better value', best === 'Same' ? 'Same price' : 'Pack ' + best], ['A per unit', fmtNum(a, 5)], ['B per unit', fmtNum(b, 5)], ['Saving with best', best === 'Same' ? '0%' : fmtNum(Math.abs(a - b) / Math.max(a, b) * 100, 1) + '%']]; });

CALC('fuel-cost', 'utilities', '⛽', 'Fuel Cost Calculator', 'Trip fuel cost from distance, consumption and price',
  [['d', 'Distance (km)', 450], ['c', 'Consumption (L/100 km)', 6.5], ['p', 'Fuel price per litre', 1.85], ['people', 'Split between', 1]],
  v => { const l = v.d * v.c / 100, cost = l * v.p; return [['Trip cost', money2(cost)], ['Fuel needed', fmtNum(l, 2) + ' L'], ['Per person', money2(cost / Math.max(1, v.people))], ['Round trip', money2(cost * 2)]]; },
  { note: 'For mpg: L/100 km = 235.21 ÷ mpg (US).' });

CALC('electricity-cost', 'utilities', '🔌', 'Electricity Cost Calculator', 'Running cost of a device per day, month and year',
  [['w', 'Power (watts)', 150], ['h', 'Hours per day', 5], ['p', 'Price per kWh', 0.25]],
  v => { const kwh = v.w * v.h / 1000; return [['Per day', money2(kwh * v.p)], ['Per month', money2(kwh * v.p * 30.44)], ['Per year', money2(kwh * v.p * 365)], ['kWh per year', fmtNum(kwh * 365, 1)]]; });

const paceFmt = s => { s = Math.round(s); const hh = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (hh ? hh + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };
const parseDur = s => { const p = String(s).trim().split(':').map(Number); if (p.some(isNaN)) throw new Error('Use h:mm:ss or mm:ss'); return p.reduce((a, b) => a * 60 + b, 0); };
CALC('running-pace', 'utilities', '🏃', 'Running Pace Calculator', 'Pace, speed and race-time predictions',
  [['d', 'Distance (km)', 10], ['t', 'Time (h:mm:ss)', '52:30', { type: 'text', width: '120px' }]],
  v => { const s = parseDur(v.t), pace = s / v.d, pred = D => paceFmt(s * Math.pow(D / v.d, 1.06)); return [['Pace / km', paceFmt(pace)], ['Pace / mile', paceFmt(pace * 1.609344)], ['Speed', fmtNum(v.d / (s / 3600), 2) + ' km/h'], ['5K (Riegel)', pred(5)], ['10K', pred(10)], ['Half marathon', pred(21.0975)], ['Marathon', pred(42.195)]]; });

CALC('calorie-tdee', 'utilities', '🍎', 'Calorie Calculator (TDEE)', 'Daily calories to maintain, lose or gain weight',
  [['sex', 'Sex', 'f', { options: [['f', 'Female'], ['m', 'Male']] }], ['age', 'Age', 30], ['kg', 'Weight (kg)', 65], ['cm', 'Height (cm)', 168], ['act', 'Activity', '1.375', { options: [['1.2', 'Sedentary'], ['1.375', 'Light (1–3 days/week)'], ['1.55', 'Moderate (3–5 days)'], ['1.725', 'Very active (6–7 days)'], ['1.9', 'Athlete']] }]],
  v => { const bmr = 10 * v.kg + 6.25 * v.cm - 5 * v.age + (v.sex === 'm' ? 5 : -161), t = bmr * +v.act; return [['Maintain', fmtNum(t, 0) + ' kcal'], ['Lose ~0.5 kg/week', fmtNum(t - 500, 0) + ' kcal'], ['Gain ~0.5 kg/week', fmtNum(t + 500, 0) + ' kcal'], ['BMR (Mifflin-St Jeor)', fmtNum(bmr, 0) + ' kcal']]; },
  { note: 'Estimates only, not medical advice.' });

CALC('aspect-ratio', 'design', '▭', 'Aspect Ratio Calculator', 'Simplify a ratio and scale dimensions',
  [['w', 'Width', 1920], ['h', 'Height', 1080], ['nw', 'New width', 1280]],
  v => { const g = (a, b) => b ? g(b, a % b) : a, d = g(Math.round(v.w), Math.round(v.h)) || 1; return [['Ratio', `${v.w / d}:${v.h / d}`], ['Decimal', fmtNum(v.w / v.h, 4)], [`Height for width ${v.nw}`, fmtNum(v.nw * v.h / v.w, 2)], ['Megapixels', fmtNum(v.w * v.h / 1e6, 2)]]; });

CALC('dpi-print-size', 'design', '🖨️', 'DPI & Print Size', 'Pixels, inches and DPI for printing',
  [['w', 'Width (px)', 3000], ['h', 'Height (px)', 2000], ['dpi', 'DPI', 300]],
  v => [['Print size (in)', `${fmtNum(v.w / v.dpi, 2)} × ${fmtNum(v.h / v.dpi, 2)}`], ['Print size (cm)', `${fmtNum(v.w / v.dpi * 2.54, 1)} × ${fmtNum(v.h / v.dpi * 2.54, 1)}`], ['Pixels for A4 at this DPI', `${Math.round(8.27 * v.dpi)} × ${Math.round(11.69 * v.dpi)}`], ['Quality', v.dpi >= 300 ? 'Photo quality' : v.dpi >= 150 ? 'Good for posters' : 'Low for print']]);

CALC('viewport-units', 'design', '🖥️', 'Viewport Unit Calculator', 'vw, vh, vmin and vmax to pixels and back',
  [['vw', 'Viewport width (px)', 1440], ['vh', 'Viewport height (px)', 900], ['val', 'Value', 5], ['px', 'Pixels to convert', 72]],
  v => [[`${v.val}vw`, fmtNum(v.vw * v.val / 100, 2) + 'px'], [`${v.val}vh`, fmtNum(v.vh * v.val / 100, 2) + 'px'], [`${v.val}vmin`, fmtNum(Math.min(v.vw, v.vh) * v.val / 100, 2) + 'px'], [`${v.val}vmax`, fmtNum(Math.max(v.vw, v.vh) * v.val / 100, 2) + 'px'], [`${v.px}px in vw`, fmtNum(v.px / v.vw * 100, 4) + 'vw'], [`${v.px}px in vh`, fmtNum(v.px / v.vh * 100, 4) + 'vh']]);

CALC('golden-ratio', 'design', 'φ', 'Golden Ratio & 8px Grid', 'Split a size by φ and snap values to a grid',
  [['size', 'Size (px)', 960], ['grid', 'Grid step (px)', 8]],
  v => { const phi = 1.6180339887, snap = x => Math.round(x / v.grid) * v.grid; return [['Larger part', fmtNum(v.size / phi, 2)], ['Smaller part', fmtNum(v.size - v.size / phi, 2)], ['× φ', fmtNum(v.size * phi, 2)], [`Snapped to ${v.grid}px`, snap(v.size)], ['Golden type scale', [-2, -1, 0, 1, 2, 3].map(i => fmtNum(16 * Math.pow(phi, i / 2), 1)).join(' · ')]]; });

/* ---------- Business ---------- */
CALC('break-even', 'business', '⚖️', 'Break-even Calculator', 'Units and revenue needed to cover costs',
  [['fixed', 'Fixed costs', 12000], ['price', 'Price per unit', 50], ['varc', 'Variable cost per unit', 30]],
  v => { const m = v.price - v.varc; if (m <= 0) throw new Error('Price must be above variable cost'); const u = v.fixed / m; return [['Break-even units', Math.ceil(u)], ['Break-even revenue', money2(u * v.price)], ['Contribution margin', money2(m) + ` (${fmtNum(m / v.price * 100, 1)}%)`]]; });

CALC('roi-calculator', 'business', '💰', 'ROI Calculator', 'Return on investment, with annualized return',
  [['inv', 'Amount invested', 10000], ['ret', 'Amount returned', 13500], ['y', 'Years held', 2]],
  v => { const r = (v.ret - v.inv) / v.inv; return [['ROI', fmtNum(r * 100, 2) + '%'], ['Profit', money2(v.ret - v.inv)], ['Annualized', fmtNum((Math.pow(1 + r, 1 / v.y) - 1) * 100, 2) + '%']]; });

CALC('ad-metrics', 'business', '📣', 'Ad Metrics: CTR, CPC, CPM, ROAS', 'Click-through, cost per click, cost per mille, conversion rate and ROAS',
  [['imp', 'Impressions', 50000], ['clicks', 'Clicks', 900], ['conv', 'Conversions', 45], ['spend', 'Ad spend', 600], ['rev', 'Revenue', 2400]],
  v => [['CTR', fmtNum(v.clicks / v.imp * 100, 3) + '%'], ['CPC', money2(v.spend / v.clicks)], ['CPM', money2(v.spend / v.imp * 1000)], ['Conversion rate', fmtNum(v.conv / v.clicks * 100, 2) + '%'], ['Cost per acquisition', money2(v.spend / v.conv)], ['ROAS', fmtNum(v.rev / v.spend, 2) + '×']]);

CALC('commission', 'business', '🤝', 'Commission Calculator', 'Sales commission and total earnings',
  [['sales', 'Sales', 45000], ['rate', 'Commission %', 6], ['base', 'Base pay', 2500], ['tier', 'Bonus % above threshold', 2], ['thr', 'Threshold', 30000]],
  v => { const c = v.sales * v.rate / 100 + Math.max(0, v.sales - v.thr) * v.tier / 100; return [['Commission', money2(c)], ['Total earnings', money2(c + v.base)], ['Effective rate', fmtNum(c / v.sales * 100, 2) + '%']]; });

CALC('salary-converter', 'business', '🕒', 'Hourly ↔ Annual Salary', 'Convert between hourly, daily, weekly, monthly and yearly pay',
  [['amt', 'Amount', 25], ['per', 'Per', 'hour', { options: ['hour', 'day', 'week', 'month', 'year'] }], ['hpw', 'Hours per week', 40], ['wpy', 'Paid weeks per year', 52]],
  v => { const perYear = { hour: v.hpw * v.wpy, day: v.wpy * 5, week: v.wpy, month: 12, year: 1 }, y = v.amt * perYear[v.per]; return [['Yearly', money2(y)], ['Monthly', money2(y / 12)], ['Weekly', money2(y / v.wpy)], ['Daily', money2(y / v.wpy / 5)], ['Hourly', money2(y / (v.hpw * v.wpy))]]; });

CALC('freelance-rate', 'business', '🧑‍💼', 'Freelance Rate Calculator', 'Hourly and day rate from your income goal, costs and tax',
  [['net', 'Take-home income goal / year', 60000], ['costs', 'Business costs / year', 8000], ['tax', 'Tax rate %', 30], ['weeks', 'Working weeks / year', 44], ['hours', 'Billable hours / week', 25]],
  v => { const gross = v.net / (1 - v.tax / 100) + v.costs, hr = gross / (v.weeks * v.hours); return [['Hourly rate', money2(hr)], ['Day rate (8h)', money2(hr * 8)], ['Revenue needed', money2(gross)], ['Billable hours / year', v.weeks * v.hours]]; });

CALC('markup-calculator', 'business', '➕', 'Markup Calculator', 'Selling price from cost and markup',
  [['cost', 'Cost', 40], ['mk', 'Markup %', 60]],
  v => { const p = v.cost * (1 + v.mk / 100); return [['Selling price', money2(p)], ['Profit', money2(p - v.cost)], ['Margin', fmtNum((p - v.cost) / p * 100, 2) + '%']]; });

/* ---------- Math ---------- */
function gcd(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; }
CALC('gcd-lcm', 'utilities', '➗', 'GCD & LCM Calculator', 'Greatest common divisor and least common multiple of a list',
  [['list', 'Numbers (comma-separated)', '12, 18, 30', { type: 'text' }]],
  v => { const n = v.list.split(/[\s,;]+/).filter(Boolean).map(x => BigInt(x)); if (n.length < 2) throw new Error('Enter at least two whole numbers'); const g = n.reduce(gcd), l = n.reduce((a, b) => a / gcd(a, b) * b); return [['GCD', g.toString()], ['LCM', l.toString()]]; });

function factorize(n) { const f = []; for (let p = 2n; p * p <= n; p += p === 2n ? 1n : 2n) while (n % p === 0n) { f.push(p); n /= p; } if (n > 1n) f.push(n); return f; }
CALC('prime-checker', 'utilities', '🔢', 'Prime Number Checker', 'Is it prime? Prime factorization and the next prime',
  [['n', 'Whole number', '1000003', { type: 'text', width: '200px' }]],
  v => {
    const n = BigInt(v.n.replace(/[\s,_]/g, '')); if (n < 2n) return [['Prime?', 'No (primes start at 2)']]; if (n > 10n ** 14n) throw new Error('Up to 10^14 please');
    const f = factorize(n), isP = f.length === 1; let nx = n + 1n; while (factorize(nx).length !== 1) nx++;
    const grouped = Object.entries(f.reduce((m, p) => (m[p] = (m[p] || 0) + 1, m), {})).map(([p, e]) => e > 1 ? `${p}^${e}` : p).join(' × ');
    return [['Prime?', isP ? 'Yes ✓' : 'No'], ['Factorization', grouped], ['Next prime', nx.toString()]];
  });

CALC('factorial', 'utilities', '❗', 'Factorial Calculator', 'Exact n! for large numbers, plus nPr and nCr',
  [['n', 'n', 25, { width: '90px' }], ['r', 'r (for nPr, nCr)', 3, { width: '90px' }]],
  v => { if (v.n < 0 || v.n > 5000 || !Number.isInteger(v.n)) throw new Error('n must be a whole number 0–5000'); const f = k => { let r = 1n; for (let i = 2n; i <= BigInt(k); i++) r *= i; return r; }; const F = f(v.n).toString(), r = Math.min(v.r, v.n); const npr = f(v.n) / f(v.n - r), ncr = npr / f(r); return { stats: [['Digits in n!', F.length], ['nPr', npr.toString().length > 30 ? npr.toString().slice(0, 30) + '…' : npr.toString()], ['nCr', ncr.toString().length > 30 ? ncr.toString().slice(0, 30) + '…' : ncr.toString()]], html: `<div class="out-head">${v.n}! =</div><div class="matchbox">${F}</div>` }; });

CALC('quadratic', 'utilities', '𝑥²', 'Quadratic Equation Solver', 'Real and complex roots of ax² + bx + c = 0',
  [['a', 'a', 1, { width: '90px' }], ['b', 'b', -3, { width: '90px' }], ['c', 'c', 2, { width: '90px' }]],
  v => { if (!v.a) throw new Error('a cannot be 0'); const D = v.b * v.b - 4 * v.a * v.c, re = -v.b / (2 * v.a), im = Math.sqrt(Math.abs(D)) / (2 * v.a); const r = D >= 0 ? [fmtNum(re + im, 6), fmtNum(re - im, 6)] : [`${fmtNum(re, 6)} + ${fmtNum(Math.abs(im), 6)}i`, `${fmtNum(re, 6)} − ${fmtNum(Math.abs(im), 6)}i`]; return [['x₁', r[0]], ['x₂', r[1]], ['Discriminant', D], ['Vertex', `(${fmtNum(re, 4)}, ${fmtNum(v.c - v.b * v.b / (4 * v.a), 4)})`]]; });

CALC('log-calculator', 'utilities', '㏒', 'Logarithm & Power Calculator', 'log in any base, ln, log₂, powers and nth roots',
  [['x', 'x', 1024], ['b', 'Base / exponent / root n', 2]],
  v => [[`log_${v.b}(x)`, Math.log(v.x) / Math.log(v.b)], ['ln(x)', Math.log(v.x)], ['log₁₀(x)', Math.log10(v.x)], ['log₂(x)', Math.log2(v.x)], [`x^${v.b}`, Math.pow(v.x, v.b)], [`${v.b}√x`, Math.pow(v.x, 1 / v.b)], ['x mod n', ((v.x % v.b) + v.b) % v.b]]);

const parseFrac = s => { s = s.trim(); let m; if ((m = s.match(/^(-?\d+)\s+(\d+)\/(\d+)$/))) { const w = BigInt(m[1]); return [w * BigInt(m[3]) + (w < 0n ? -1n : 1n) * BigInt(m[2]), BigInt(m[3])]; } if ((m = s.match(/^(-?\d+)\/(-?\d+)$/))) return [BigInt(m[1]), BigInt(m[2])]; if (/^-?\d+$/.test(s)) return [BigInt(s), 1n]; if (/^-?\d*\.\d+$/.test(s)) { const d = s.split('.')[1].length; return [BigInt(s.replace('.', '')), 10n ** BigInt(d)]; } throw new Error(`Can't read "${s}" (try 3/4, 1 1/2 or 0.25)`); };
const normFrac = ([n, d]) => { if (d === 0n) throw new Error('Division by zero'); if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return [n / g, d / g]; };
CALC('fraction-calculator', 'utilities', '½', 'Fraction Calculator', 'Add, subtract, multiply and divide fractions',
  [['a', 'First fraction', '1 1/2', { type: 'text', width: '120px' }], ['op', 'Operation', '+', { options: ['+', '−', '×', '÷'] }], ['b', 'Second fraction', '3/4', { type: 'text', width: '120px' }]],
  v => { const [a, b] = [parseFrac(v.a), parseFrac(v.b)]; const r = normFrac({ '+': [a[0] * b[1] + b[0] * a[1], a[1] * b[1]], '−': [a[0] * b[1] - b[0] * a[1], a[1] * b[1]], '×': [a[0] * b[0], a[1] * b[1]], '÷': [a[0] * b[1], a[1] * b[0]] }[v.op]); const w = r[0] / r[1], rem = r[0] % r[1]; return [['Result', r[1] === 1n ? r[0].toString() : `${r[0]}/${r[1]}`], ['Mixed number', rem && w ? `${w} ${rem < 0n ? -rem : rem}/${r[1]}` : (r[1] === 1n ? r[0].toString() : `${r[0]}/${r[1]}`)], ['Decimal', Number(r[0]) / Number(r[1])]]; });

CALC('ratio-proportion', 'utilities', '∶', 'Ratio & Proportion', 'Solve a : b = c : x and simplify ratios',
  [['a', 'a', 4], ['b', 'b', 6], ['c', 'c', 10]],
  v => { const g = (x, y) => y ? g(y, x % y) : x, d = Number.isInteger(v.a) && Number.isInteger(v.b) ? g(Math.abs(v.a), Math.abs(v.b)) : 1; return [['x', v.b * v.c / v.a], ['a : b simplified', `${v.a / d} : ${v.b / d}`], ['a / b', v.a / v.b]]; });

CALC('weighted-average', 'utilities', '🧮', 'Weighted Average', 'Average where each value has a weight (e.g. grades)',
  [['vals', 'Values', '85, 92, 78', { type: 'text' }], ['w', 'Weights', '30, 50, 20', { type: 'text' }]],
  v => { const a = v.vals.split(/[\s,;]+/).filter(Boolean).map(Number), w = v.w.split(/[\s,;]+/).filter(Boolean).map(Number); if (a.length !== w.length) throw new Error('Give one weight per value'); const sw = w.reduce((s, x) => s + x, 0); return [['Weighted average', a.reduce((s, x, i) => s + x * w[i], 0) / sw], ['Simple average', a.reduce((s, x) => s + x, 0) / a.length], ['Total weight', sw]]; });

/* Roman numerals, number to words */
const ROM = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
CALC('roman-numerals', 'utilities', 'Ⅻ', 'Roman Numeral Converter', 'Numbers to Roman numerals and back (1–3999)',
  [['x', 'Number or Roman numeral', 'MMXXVI', { type: 'text', width: '180px' }]],
  v => {
    const s = v.x.trim().toUpperCase();
    if (/^\d+$/.test(s)) { let n = +s; if (n < 1 || n > 3999) throw new Error('1–3999 only'); let r = ''; for (const [k, l] of ROM) while (n >= k) { r += l; n -= k; } return [['Roman', r]]; }
    if (!/^[MDCLXVI]+$/.test(s)) throw new Error('Enter digits or Roman letters');
    let n = 0, i = 0; for (const [k, l] of ROM) while (s.startsWith(l, i)) { n += k; i += l.length; }
    if (i !== s.length) throw new Error('Not a valid Roman numeral'); return [['Number', String(n)]];
  });

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' '), SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion'];
function numWords(n) {
  if (n === 0n) return 'zero'; if (n < 0n) return 'minus ' + numWords(-n);
  const chunk = x => { x = Number(x); const out = []; if (x >= 100) { out.push(ONES[Math.floor(x / 100)] + ' hundred'); x %= 100; } if (x >= 20) { out.push(TENS[Math.floor(x / 10)] + (x % 10 ? '-' + ONES[x % 10] : '')); } else if (x) out.push(ONES[x]); return out.join(' '); };
  const parts = []; let i = 0; while (n > 0n) { const c = n % 1000n; if (c) parts.unshift(chunk(c) + (SCALES[i] ? ' ' + SCALES[i] : '')); n /= 1000n; i++; if (i >= SCALES.length && n) throw new Error('Number too large'); }
  return parts.join(' ');
}
CALC('number-to-words', 'utilities', '🔤', 'Number to Words & Cheque Writer', 'Write numbers out in English, and money amounts for cheques',
  [['n', 'Number or amount', '1234567.89', { type: 'text', width: '200px' }], ['cur', 'Currency word', 'dollars', { type: 'text', width: '110px' }], ['sub', 'Cents word', 'cents', { type: 'text', width: '110px' }]],
  v => { const s = v.n.replace(/[\s,_]/g, ''); if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Error('Enter a number'); const [i, f = ''] = s.split('.'); const w = numWords(BigInt(i)), cents = (f + '00').slice(0, 2); const cap = x => x[0].toUpperCase() + x.slice(1);
    return { stats: [], html: `<div class="stack"><div><div class="out-head">In words</div><div class="matchbox">${esc(cap(w))}${f ? ' point ' + [...f].map(d => ONES[+d]).join(' ') : ''}</div></div><div><div class="out-head">Cheque / invoice</div><div class="matchbox">${esc(cap(w))} ${esc(v.cur)} and ${cents}/100${+cents ? ` (${esc(numWords(BigInt(+cents)))} ${esc(v.sub)})` : ''} only</div></div></div>` }; });

/* Dates */
CALC('week-number', 'utilities', '📆', 'Week Number & Day of Year', 'ISO week number, day of year and week date range',
  [['d', 'Date', new Date().toLocaleDateString('en-CA'), { type: 'date' }]],
  v => { const d = new Date(v.d + 'T12:00'); if (isNaN(d)) throw new Error('Pick a date'); const t = new Date(d); t.setDate(t.getDate() + 3 - (t.getDay() + 6) % 7); const y = t.getFullYear(), w1 = new Date(y, 0, 4), wk = 1 + Math.round(((t - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); const mon = new Date(d); mon.setDate(d.getDate() - (d.getDay() + 6) % 7); const sun = new Date(mon); sun.setDate(mon.getDate() + 6); const doy = Math.round((d - new Date(d.getFullYear(), 0, 1)) / 864e5) + 1, leap = new Date(d.getFullYear(), 1, 29).getDate() === 29;
    return [['ISO week', `${y}-W${String(wk).padStart(2, '0')}`], ['Week runs', `${mon.toLocaleDateString()} – ${sun.toLocaleDateString()}`], ['Day of year', `${doy} of ${leap ? 366 : 365}`], ['Quarter', 'Q' + (Math.floor(d.getMonth() / 3) + 1)], ['Weekday', d.toLocaleDateString(undefined, { weekday: 'long' })]]; });

CALC('time-calculator', 'utilities', '⏱', 'Time & Duration Calculator', 'Add or subtract durations like 1:30:00 + 2:20:00',
  [['a', 'Duration A (h:mm:ss)', '1:30:00', { type: 'text', width: '130px' }], ['op', 'Op', '+', { options: ['+', '−'] }], ['b', 'Duration B', '2:20:45', { type: 'text', width: '130px' }]],
  v => { const s = parseDur(v.a) + (v.op === '+' ? 1 : -1) * parseDur(v.b), a = Math.abs(s); const hh = Math.floor(a / 3600), m = Math.floor(a / 60) % 60, ss = a % 60; return [['Result', (s < 0 ? '−' : '') + `${hh}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`], ['Total minutes', fmtNum(s / 60, 2)], ['Decimal hours', fmtNum(s / 3600, 4)], ['ISO 8601', `PT${hh ? hh + 'H' : ''}${m ? m + 'M' : ''}${ss || !s ? ss + 'S' : ''}`]]; });
