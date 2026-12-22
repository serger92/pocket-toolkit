/* Data tools */
function detectDelim(s) {
  const first = s.split('\n').slice(0, 5).join('\n');
  return [',', ';', '\t', '|'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
}
function parseCSV(s, delim) {
  delim = delim || detectDelim(s);
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === '') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.length > 1 || r[0] !== '');
}
/* Spreadsheets run cells that look like formulas (=…, +cmd|…, @SUM(…)): a leading apostrophe makes them plain text. */
const csvSafe = v => /^\s*=|^\s*[+\-@].*[(|!]/.test(v) ? "'" + v : v;
const csvCell = (v, d = ',') => { v = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : csvSafe(String(v)); return /[",\n\r]/.test(v) || v.includes(d) ? `"${v.replace(/"/g, '""')}"` : v; };
const toCSV = (rows, d = ',') => rows.map(r => r.map(c => csvCell(c, d)).join(d)).join('\n');
const SAMPLE_CSV = `name,age,city,signup,score
Ada Lovelace,36,London,2024-01-15,91.5
Alan Turing,41,Manchester,2024-02-03,88
Grace Hopper,85,New York,2024-02-28,95.2
Linus Torvalds,54,Portland,2024-03-10,
Margaret Hamilton,87,Boston,2024-03-22,97
Ada Lovelace,36,London,2024-01-15,91.5`;

Kit.add({
  id: 'csv-json', cat: 'data', icon: '⇆', name: 'CSV ⇄ JSON Converter',
  desc: 'CSV rows to a JSON array of objects, or JSON back to CSV',
  render(root) {
    const dir = select([['c2j', 'CSV → JSON'], ['j2c', 'JSON → CSV']], 'c2j');
    const delim = select([['auto', 'Auto-detect'], [',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab'], ['|', 'Pipe']], 'auto');
    const header = check('First row is header', true), types = check('Detect numbers & booleans', true);
    textTool(root, {
      sample: SAMPLE_CSV, controls: [field('Direction', dir), field('Delimiter', delim), header, types],
      run(s) {
        if (!s.trim()) return '';
        const d = delim.value === 'auto' ? null : delim.value;
        if (dir.value === 'c2j') {
          const rows = parseCSV(s, d);
          const conv = v => !types.checked ? v : v === '' ? null : /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v;
          if (!header.checked) return JSON.stringify(rows.map(r => r.map(conv)), null, 2);
          const [hd, ...body] = rows;
          return { out: JSON.stringify(body.map(r => Object.fromEntries(hd.map((k, i) => [k, conv(r[i] ?? '')]))), null, 2), info: `${body.length} rows · ${hd.length} columns` };
        }
        let data = JSON.parse(s); if (!Array.isArray(data)) data = [data];
        const flat = (o, p = '', r = {}) => { for (const [k, v] of Object.entries(o)) { const key = p ? `${p}.${k}` : k; if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, key, r); else r[key] = Array.isArray(v) ? JSON.stringify(v) : v; } return r; };
        const rows = data.map(x => x && typeof x === 'object' ? flat(x) : { value: x });
        const keys = [...new Set(rows.flatMap(Object.keys))];
        const dd = d || ',';
        return { out: toCSV([keys, ...rows.map(r => keys.map(k => r[k]))], dd), info: `${rows.length} rows · ${keys.length} columns` };
      }
    });
  }
});

function colStats(values) {
  const nonEmpty = values.filter(v => v !== '' && v != null);
  const nums = nonEmpty.map(Number).filter(v => !isNaN(v));
  const isNum = nonEmpty.length && nums.length === nonEmpty.length;
  const isDate = !isNum && nonEmpty.length && nonEmpty.every(v => /^\d{4}-\d{2}-\d{2}/.test(v) && !isNaN(Date.parse(v)));
  const r = { type: isNum ? 'number' : isDate ? 'date' : 'text', empty: values.length - nonEmpty.length, unique: new Set(nonEmpty).size };
  if (isNum) { const s = [...nums].sort((a, b) => a - b); r.min = s[0]; r.max = s.at(-1); r.mean = nums.reduce((a, b) => a + b, 0) / nums.length; r.median = quantile(s, 0.5); }
  else if (nonEmpty.length) { const f = {}; nonEmpty.forEach(v => f[v] = (f[v] || 0) + 1); r.top = Object.entries(f).sort((a, b) => b[1] - a[1])[0]; }
  return r;
}
function quantile(sorted, q) { if (!sorted.length) return NaN; const p = (sorted.length - 1) * q, b = Math.floor(p); return sorted[b + 1] !== undefined ? sorted[b] + (p - b) * (sorted[b + 1] - sorted[b]) : sorted[b]; }

Kit.add({
  id: 'csv-studio', cat: 'data', icon: '📋', name: 'CSV Studio',
  desc: 'View, sort, filter, profile, dedupe and export tabular data',
  render(root) {
    let rows = parseCSV(SAMPLE_CSV), sortCol = -1, sortDir = 1;
    const ta = textarea({ value: SAMPLE_CSV, style: { minHeight: '120px' } });
    const filter = input({ placeholder: 'Filter rows…', style: { width: '240px' } });
    const table = h('div', { class: 'scroll' }), prof = h('div'), info = h('div', { class: 'muted' });
    const load = () => { rows = parseCSV(ta.value); sortCol = -1; draw(); };
    const view = () => {
      const [hd, ...body] = rows; if (!hd) return [[], []];
      let b = body; const q = filter.value.toLowerCase();
      if (q) b = b.filter(r => r.join(' ').toLowerCase().includes(q));
      if (sortCol >= 0) { const coll = new Intl.Collator(undefined, { numeric: true }); b = [...b].sort((x, y) => sortDir * coll.compare(x[sortCol] ?? '', y[sortCol] ?? '')); }
      return [hd, b];
    };
    const draw = () => {
      const [hd, b] = view();
      if (!hd.length) { table.replaceChildren(h('div', { class: 'empty', style: { padding: '12px' } }, 'No data')); prof.replaceChildren(); return; }
      table.replaceChildren(h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), hd.map((c, i) => h('th', { style: { cursor: 'pointer' }, onclick: () => { sortDir = sortCol === i ? -sortDir : 1; sortCol = i; draw(); } }, c, sortCol === i ? (sortDir > 0 ? ' ▲' : ' ▼') : '')))),
        h('tbody', {}, b.slice(0, 1000).map((r, i) => h('tr', {}, h('td', { class: 'muted' }, i + 1), hd.map((_, j) => h('td', { style: r[j] === '' || r[j] == null ? { background: 'rgba(196,59,59,.08)' } : null }, r[j] ?? '')))))));
      info.textContent = `${b.length} of ${rows.length - 1} rows · ${hd.length} columns${b.length > 1000 ? ' · showing first 1000' : ''}`;
      const body = rows.slice(1);
      prof.replaceChildren(h('div', { class: 'out-head' }, 'Column profile'), h('div', { class: 'scroll' }, h('table', { class: 't' },
        h('tr', {}, ['Column', 'Type', 'Empty', 'Unique', 'Min', 'Max', 'Mean', 'Median / Top'].map(x => h('th', {}, x))),
        hd.map((c, i) => { const s = colStats(body.map(r => r[i] ?? '')); return h('tr', {}, h('td', {}, h('b', {}, c)), h('td', {}, s.type), h('td', { style: s.empty ? { color: 'var(--bad)' } : null }, s.empty), h('td', {}, s.unique), h('td', {}, s.min ?? ''), h('td', {}, s.max ?? ''), h('td', {}, s.mean != null ? fmtNum(s.mean) : ''), h('td', {}, s.median != null ? fmtNum(s.median) : s.top ? `${s.top[0]} (${s.top[1]}×)` : '')); }))));
    };
    const dedupe = () => { const seen = new Set(); const [hd, ...b] = rows; const before = b.length; rows = [hd, ...b.filter(r => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; })]; toast(`Removed ${before - rows.length + 1} duplicate rows`); sync(); };
    const trim = () => { rows = rows.map(r => r.map(c => c.trim())); sync(); toast('Trimmed all cells'); };
    const dropEmpty = () => { const [hd, ...b] = rows; rows = [hd, ...b.filter(r => r.some(c => c !== ''))]; sync(); };
    const sync = () => { ta.value = toCSV(rows); draw(); };
    ta.addEventListener('input', debounce(load, 200)); filter.addEventListener('input', debounce(draw, 100));
    root.append(h('div', { class: 'panel stack' },
      dropZone(async ([f]) => { ta.value = await readText(f); load(); }, { accept: '.csv,.tsv,.txt,text/csv', label: 'Drop a CSV/TSV file, or paste below' }), ta,
      h('div', { class: 'row' }, filter, h('button', { class: 'btn sm', onclick: dedupe }, 'Remove duplicate rows'), h('button', { class: 'btn sm', onclick: trim }, 'Trim cells'), h('button', { class: 'btn sm', onclick: dropEmpty }, 'Drop empty rows'),
        h('button', { class: 'btn sm', onclick: () => { const [hd, b] = view(); download(toCSV([hd, ...b]), 'data.csv', 'text/csv'); } }, 'Export CSV'),
        h('button', { class: 'btn sm', onclick: () => { const [hd, b] = view(); download(JSON.stringify(b.map(r => Object.fromEntries(hd.map((k, i) => [k, r[i]]))), null, 2), 'data.json', 'application/json'); } }, 'Export JSON')),
      info, table, prof));
    draw();
  }
});

Kit.add({
  id: 'csv-sql', cat: 'data', icon: '🛢️', name: 'CSV / JSON → SQL INSERT',
  desc: 'CREATE TABLE and INSERT statements from CSV or JSON',
  render(root) {
    const tbl = input({ value: 'people', style: { width: '160px' } });
    const dialect = select(['PostgreSQL', 'MySQL', 'SQLite', 'SQL Server'], 'PostgreSQL');
    const create = check('Include CREATE TABLE', true), batch = num(100, { min: 1, width: '80px' });
    textTool(root, {
      sample: SAMPLE_CSV, controls: [field('Table', tbl), field('Dialect', dialect), field('Rows per INSERT', batch), create],
      run(s) {
        if (!s.trim()) return '';
        let hd, body;
        if (/^\s*[[{]/.test(s)) { let d = JSON.parse(s); if (!Array.isArray(d)) d = [d]; hd = [...new Set(d.flatMap(Object.keys))]; body = d.map(o => hd.map(k => o[k] == null ? '' : typeof o[k] === 'object' ? JSON.stringify(o[k]) : String(o[k]))); }
        else [hd, ...body] = parseCSV(s);
        const q = dialect.value === 'MySQL' ? ['`', '`'] : dialect.value === 'SQL Server' ? ['[', ']'] : ['"', '"'];
        const id = n => q[0] + n.replace(/[`"\]]/g, '') + q[1];
        const types = hd.map((_, i) => { const st = colStats(body.map(r => r[i] ?? '')); return st.type === 'number' ? (body.every(r => !r[i] || /^-?\d+$/.test(r[i])) ? 'INTEGER' : 'NUMERIC') : st.type === 'date' ? 'DATE' : dialect.value === 'SQL Server' ? 'NVARCHAR(255)' : 'TEXT'; });
        const val = (v, i) => v === '' || v == null ? 'NULL' : (types[i] === 'INTEGER' || types[i] === 'NUMERIC') ? v : `'${v.replace(/'/g, "''")}'`;
        let out = create.checked ? `CREATE TABLE ${id(tbl.value)} (\n${hd.map((c, i) => `  ${id(c)} ${types[i]}`).join(',\n')}\n);\n\n` : '';
        const n = Math.max(1, +batch.value || 100);
        for (let i = 0; i < body.length; i += n) out += `INSERT INTO ${id(tbl.value)} (${hd.map(id).join(', ')}) VALUES\n${body.slice(i, i + n).map(r => `  (${hd.map((_, j) => val(r[j], j)).join(', ')})`).join(',\n')};\n`;
        return { out, info: `${body.length} rows` };
      }
    });
  }
});

Kit.add({
  id: 'statistics', cat: 'data', icon: 'σ', name: 'Statistics Calculator',
  desc: 'Mean, median, mode, standard deviation, quartiles and outliers',
  render(root) {
    const ta = textarea({ value: '12, 15, 15, 18, 21, 22, 22, 22, 25, 30, 95', style: { minHeight: '100px' } });
    const stats = h('div', { class: 'stats' }), hist = h('div');
    const go = () => {
      const x = (ta.value.match(/-?\d+(\.\d+)?(e[+-]?\d+)?/gi) || []).map(Number);
      if (!x.length) { stats.replaceChildren(h('div', { class: 'muted' }, 'Enter some numbers')); hist.replaceChildren(); return; }
      const s = [...x].sort((a, b) => a - b), n = x.length, sum = x.reduce((a, b) => a + b, 0), mean = sum / n;
      const ss = x.reduce((a, b) => a + (b - mean) ** 2, 0);
      const f = {}; x.forEach(v => f[v] = (f[v] || 0) + 1); const mx = Math.max(...Object.values(f)); const mode = mx > 1 ? Object.keys(f).filter(k => f[k] === mx).join(', ') : 'none';
      const q1 = quantile(s, .25), q3 = quantile(s, .75), iqr = q3 - q1, out = x.filter(v => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr);
      const geo = s[0] > 0 ? Math.exp(x.reduce((a, b) => a + Math.log(b), 0) / n) : NaN;
      const data = [['Count', n], ['Sum', sum], ['Mean', mean], ['Median', quantile(s, .5)], ['Mode', mode], ['Min', s[0]], ['Max', s[n - 1]], ['Range', s[n - 1] - s[0]],
        ['Std dev (sample)', n > 1 ? Math.sqrt(ss / (n - 1)) : NaN], ['Std dev (population)', Math.sqrt(ss / n)], ['Variance (sample)', n > 1 ? ss / (n - 1) : NaN], ['Variance (population)', ss / n],
        ['Q1 (25%)', q1], ['Q3 (75%)', q3], ['IQR', iqr], ['P10', quantile(s, .1)], ['P90', quantile(s, .9)], ['P99', quantile(s, .99)], ['Geometric mean', geo], ['Outliers (1.5×IQR)', out.length ? out.join(', ') : 'none']];
      stats.replaceChildren(...data.map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v', style: { fontSize: '17px' } }, typeof v === 'number' ? fmtNum(v, 4) : v), h('div', { class: 'k' }, k))));
      const bins = Math.min(20, Math.max(5, Math.ceil(Math.sqrt(n)))), w = (s[n - 1] - s[0]) / bins || 1, cnt = Array(bins).fill(0);
      x.forEach(v => cnt[Math.min(bins - 1, Math.floor((v - s[0]) / w))]++);
      const m = Math.max(...cnt);
      hist.replaceChildren(h('div', { class: 'out-head' }, 'Histogram'), h('div', { class: 'bars' }, cnt.map((c, i) => h('div', { title: `${fmtNum(s[0] + i * w)} – ${fmtNum(s[0] + (i + 1) * w)}: ${c}`, style: { height: (c / m * 100) + '%' } }))));
    };
    ta.addEventListener('input', debounce(go, 100));
    root.append(h('div', { class: 'panel stack' }, field('Numbers (any separator)', ta), stats, hist)); go();
  }
});

const MOCK = {
  first: 'James Mary John Patricia Robert Jennifer Michael Linda David Elizabeth William Barbara Richard Susan Joseph Jessica Thomas Sarah Charles Karen Amara Kenji Sofia Mateo Aisha Lucas Priya Noah Yuki Omar'.split(' '),
  last: 'Smith Johnson Williams Brown Jones Garcia Miller Davis Rodriguez Martinez Hernandez Lopez Gonzalez Wilson Anderson Thomas Taylor Moore Jackson Martin Lee Perez Thompson White Nguyen Kim Patel Okafor Rossi Dubois'.split(' '),
  city: 'New York,London,Paris,Tokyo,Berlin,Madrid,Toronto,Sydney,Lagos,São Paulo,Mumbai,Seoul,Mexico City,Amsterdam,Stockholm,Cape Town,Dubai,Singapore,Chicago,Lisbon'.split(','),
  country: 'United States,United Kingdom,France,Japan,Germany,Spain,Canada,Australia,Nigeria,Brazil,India,South Korea,Mexico,Netherlands,Sweden'.split(','),
  company: 'Acme Corp,Globex,Initech,Umbrella,Stark Industries,Wayne Enterprises,Hooli,Vandelay,Soylent,Cyberdyne,Wonka,Tyrell,Aperture,Gringotts,Oscorp'.split(','),
  product: 'Laptop,Headphones,Keyboard,Monitor,Desk Lamp,Backpack,Water Bottle,Notebook,Coffee Mug,Webcam,Phone Case,Charger,Mouse,Speaker,Tablet'.split(','),
  street: 'Main St,Oak Ave,Pine Rd,Maple Dr,Cedar Ln,Elm St,Park Ave,Lake Rd,Hill St,River Rd'.split(','),
  status: ['active', 'pending', 'inactive', 'banned'], words: LOREM,
};
const pick = a => a[randInt(a.length)];
const MOCK_FIELDS = {
  id: () => null, uuid: () => crypto.randomUUID(), firstName: () => pick(MOCK.first), lastName: () => pick(MOCK.last),
  fullName: () => `${pick(MOCK.first)} ${pick(MOCK.last)}`, email: (r) => `${(r.firstName || pick(MOCK.first)).toLowerCase()}.${(r.lastName || pick(MOCK.last)).toLowerCase()}${randInt(100)}@example.com`,
  phone: () => `+1-555-${String(randInt(1000)).padStart(3, '0')}-${String(randInt(10000)).padStart(4, '0')}`, age: () => 18 + randInt(62), city: () => pick(MOCK.city), country: () => pick(MOCK.country),
  address: () => `${1 + randInt(9999)} ${pick(MOCK.street)}`, company: () => pick(MOCK.company), product: () => pick(MOCK.product), price: () => +(randInt(100000) / 100).toFixed(2),
  quantity: () => 1 + randInt(20), date: () => new Date(Date.now() - randInt(3 * 365) * 864e5).toISOString().slice(0, 10), datetime: () => new Date(Date.now() - randInt(1e10)).toISOString(),
  boolean: () => randInt(2) === 1, status: () => pick(MOCK.status), url: () => `https://${pick(MOCK.company).toLowerCase().replace(/\s/g, '')}.example.com`, ip: () => [1 + randInt(223), randInt(256), randInt(256), 1 + randInt(254)].join('.'),
  color: () => '#' + randInt(0xffffff).toString(16).padStart(6, '0'), sentence: () => { const s = Array.from({ length: 6 + randInt(8) }, () => pick(MOCK.words)).join(' '); return s[0].toUpperCase() + s.slice(1) + '.'; },
  latitude: () => +((randInt(180000) - 90000) / 1000).toFixed(4), longitude: () => +((randInt(360000) - 180000) / 1000).toFixed(4),
};
Kit.add({
  id: 'mock-data', cat: 'data', icon: '🎲', name: 'Mock Data Generator',
  desc: 'Synthetic users, orders and more as JSON, CSV, SQL or TypeScript',
  render(root) {
    const boxes = Object.keys(MOCK_FIELDS).map(k => check(k, ['id', 'fullName', 'email', 'age', 'city', 'status', 'date'].includes(k)));
    const count = num(20, { min: 1, max: 10000 }), fmt = select(['JSON', 'CSV', 'SQL', 'TypeScript'], 'JSON');
    const out = outputBox('Data', 340);
    const go = () => {
      const fields = boxes.filter(b => b.checked).map(b => b.textContent);
      const n = Math.min(10000, Math.max(1, +count.value || 1));
      const rows = Array.from({ length: n }, (_, i) => { const r = {}; for (const f of fields) r[f] = f === 'id' ? i + 1 : MOCK_FIELDS[f](r); return r; });
      if (fmt.value === 'JSON') out.value = JSON.stringify(rows, null, 2);
      else if (fmt.value === 'CSV') out.value = toCSV([fields, ...rows.map(r => fields.map(f => r[f]))]);
      else if (fmt.value === 'SQL') out.value = `INSERT INTO records (${fields.join(', ')}) VALUES\n` + rows.map(r => `  (${fields.map(f => typeof r[f] === 'string' ? `'${r[f].replace(/'/g, "''")}'` : r[f]).join(', ')})`).join(',\n') + ';';
      else out.value = `export interface Record {\n${fields.map(f => `  ${f}: ${typeof rows[0][f]};`).join('\n')}\n}\n\nexport const records: Record[] = ${JSON.stringify(rows, null, 2)};`;
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'out-head' }, 'Fields'), h('div', { class: 'row' }, boxes),
      h('div', { class: 'row' }, field('Rows', count), field('Format', fmt), h('button', { class: 'btn primary', onclick: go }, 'Generate'),
        h('button', { class: 'btn', onclick: () => download(out.value, 'mock.' + { JSON: 'json', CSV: 'csv', SQL: 'sql', TypeScript: 'ts' }[fmt.value]) }, 'Download')), out));
    root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'yaml-json', cat: 'data', icon: '📐', name: 'YAML → JSON',
  desc: 'Convert simple YAML (maps, lists, scalars) to JSON',
  render(root) {
    const parseYAML = src => {
      const lines = src.replace(/\t/g, '  ').split('\n').map(l => l.replace(/\s+#.*$/, '').replace(/^#.*$/, '')).filter(l => l.trim() && l.trim() !== '---');
      let i = 0;
      const scalar = v => { v = v.trim(); if (/^(['"]).*\1$/.test(v)) return v[0] === '"' ? JSON.parse(v) : v.slice(1, -1).replace(/''/g, "'"); if (v === '' || v === '~' || v === 'null') return null; if (/^(true|yes|on)$/i.test(v)) return true; if (/^(false|no|off)$/i.test(v)) return false; if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(v)) return Number(v); if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(',').filter(x => x.trim()).map(scalar); if (/^\{.*\}$/.test(v)) return Object.fromEntries(v.slice(1, -1).split(',').filter(x => x.trim()).map(p => { const k = p.indexOf(':'); return [p.slice(0, k).trim(), scalar(p.slice(k + 1))]; })); return v; };
      const indent = l => l.match(/^ */)[0].length;
      const block = ind => {
        if (i >= lines.length) return null;
        if (lines[i].trim().startsWith('- ') || lines[i].trim() === '-') {
          const arr = [];
          while (i < lines.length && indent(lines[i]) === ind && /^-(\s|$)/.test(lines[i].trim())) {
            const rest = lines[i].trim().slice(1).trim();
            if (!rest) { i++; arr.push(block(indent(lines[i] || ''))); }
            else if (/^[^'"[{][^:]*:(\s|$)/.test(rest)) { lines[i] = ' '.repeat(ind + 2) + rest; arr.push(block(ind + 2)); }
            else { arr.push(scalar(rest)); i++; }
          }
          return arr;
        }
        const obj = {};
        while (i < lines.length && indent(lines[i]) === ind) {
          const t = lines[i].trim(); const k = t.indexOf(':'); if (k < 0) throw new Error(`Line ${i + 1}: expected "key: value"`);
          const key = t.slice(0, k).trim().replace(/^(['"])(.*)\1$/, '$2'), val = t.slice(k + 1).trim(); i++;
          if (val === '|' || val === '>') { const buf = []; const bi = i < lines.length ? indent(lines[i]) : 0; while (i < lines.length && indent(lines[i]) >= bi && bi > ind) buf.push(lines[i++].slice(bi)); obj[key] = buf.join(val === '|' ? '\n' : ' ') + '\n'; }
          else if (val) obj[key] = scalar(val);
          else obj[key] = i < lines.length && indent(lines[i]) > ind ? block(indent(lines[i])) : (i < lines.length && indent(lines[i]) === ind && /^-\s/.test(lines[i].trim()) ? block(ind) : null);
        }
        return obj;
      };
      return lines.length ? block(indent(lines[0])) : null;
    };
    textTool(root, { sample: 'name: Pocket Toolkit\nversion: 1.2\nprivate: true\ntags:\n  - fast\n  - local\nowner:\n  name: Ada\n  langs: [en, fr]\nservers:\n  - host: a.example.com\n    port: 443\n  - host: b.example.com\n    port: 8080', run: s => JSON.stringify(parseYAML(s), null, 2) });
  }
});
