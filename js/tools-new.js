/* Productivity, utilities, media and text tools (batch 3). */

const saved = (key, def) => { let v; try { v = JSON.parse(localStorage.getItem(key)); } catch { } return { v: v ?? def, save(x = this.v) { this.v = x; try { localStorage.setItem(key, JSON.stringify(x)); } catch { } } }; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ymd = d => d.toLocaleDateString('en-CA');
const alive = el => el.isConnected;

/* ---------- Productivity ---------- */
Kit.add({
  id: 'notes', cat: 'productivity', icon: '🗒️', name: 'Notes',
  desc: 'Markdown notes saved in this browser, with search, preview and export',
  render(root) {
    const st = saved('pk-notes', [{ id: uid(), body: '# Welcome to Notes\n\nNotes are saved **in this browser only**.\n\n- Use Markdown for *formatting*\n- Search across all notes\n- Export one note as .md or all of them as .json', updated: Date.now() }]);
    let cur = st.v[0]?.id;
    const q = input({ placeholder: '⌕ Search notes', style: { width: '100%' } }), list = h('div', { class: 'side-list' });
    const ed = textarea({ class: 'prose', style: { minHeight: '420px' } }), pv = h('div', { class: 'md-preview', hidden: true }), info = h('span', { class: 'muted' });
    const mode = h('div', { class: 'seg' }); let preview = false;
    const title = n => (n.body.split('\n').find(l => l.trim()) || 'Untitled').replace(/^#+\s*/, '').slice(0, 60);
    const note = () => st.v.find(n => n.id === cur);
    const drawList = () => { const s = q.value.toLowerCase(); list.replaceChildren(...st.v.filter(n => n.body.toLowerCase().includes(s)).sort((a, b) => b.updated - a.updated).map(n => h('div', { class: 'it' + (n.id === cur ? ' on' : ''), onclick: () => { cur = n.id; load(); } }, h('b', {}, title(n)), h('small', {}, new Date(n.updated).toLocaleString()))), st.v.length ? null : h('div', { class: 'muted' }, 'No notes yet.')); };
    const drawMode = () => mode.replaceChildren(...[['Write', false], ['Preview', true]].map(([l, v]) => h('button', { class: preview === v ? 'on' : '', onclick: () => { preview = v; drawMode(); load(); } }, l)));
    const load = () => { const n = note(); ed.hidden = preview || !n; pv.hidden = !preview || !n; if (n) { ed.value = n.body; pv.innerHTML = mdPreview(n.body); info.textContent = `${n.body.trim().split(/\s+/).filter(Boolean).length} words · saved`; } drawList(); };
    ed.addEventListener('input', debounce(() => { const n = note(); if (!n) return; n.body = ed.value; n.updated = Date.now(); st.save(); info.textContent = `${n.body.trim().split(/\s+/).filter(Boolean).length} words · saved`; drawList(); }, 250));
    q.addEventListener('input', drawList);
    const add = () => { const n = { id: uid(), body: '', updated: Date.now() }; st.v.unshift(n); st.save(); cur = n.id; preview = false; drawMode(); load(); ed.focus(); };
    root.append(h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(200px, 260px) 1fr', gap: '14px' }, class: 'notes-wrap' },
      h('div', { class: 'panel stack' }, h('button', { class: 'btn primary', onclick: add }, '+ New note'), q, list),
      h('div', { class: 'panel stack' }, h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } }, mode, info,
        h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { const n = note(); if (n) download(n.body, title(n).replace(/[^\w-]+/g, '-').toLowerCase() + '.md', 'text/markdown'); } }, '⬇ .md'), h('button', { class: 'btn sm', onclick: () => download(JSON.stringify(st.v, null, 2), 'notes.json', 'application/json') }, '⬇ All (.json)'),
          h('button', { class: 'btn sm', onclick: () => { if (!note()) return; st.v = st.v.filter(n => n.id !== cur); st.save(); cur = st.v[0]?.id; load(); } }, '🗑 Delete'))), ed, pv)));
    if (matchMedia('(max-width: 900px)').matches) root.firstChild.style.gridTemplateColumns = '1fr';
    drawMode(); load();
  }
});

Kit.add({
  id: 'todo-list', cat: 'productivity', icon: '☑️', name: 'To-Do List',
  desc: 'Tasks with priorities and due dates, saved in this browser',
  render(root) {
    const st = saved('pk-todos', []); let filter = 'all';
    const txt = input({ placeholder: 'What needs doing?', style: { flex: '1', minWidth: '200px' } }), prio = select([['2', '🔴 High'], ['1', '🟡 Medium'], ['0', '⚪ Low']], '1'), due = input({ type: 'date' });
    const list = h('div', { class: 'stack', style: { gap: '8px' } }), seg = h('div', { class: 'seg' }), bar = h('div', { class: 'meter' }, h('div', { style: { background: 'var(--accent)', width: '0' } })), counts = h('span', { class: 'muted' });
    const PC = ['#9ca3af', '#eab308', '#ef4444'], today = ymd(new Date());
    const draw = () => {
      const items = st.v.filter(x => filter === 'all' || (filter === 'done') === x.done).sort((a, b) => a.done - b.done || b.prio - a.prio || (a.due || '9').localeCompare(b.due || '9'));
      list.replaceChildren(...items.map(x => h('div', { class: 'todo-item' + (x.done ? ' done' : '') },
        h('input', { type: 'checkbox', checked: x.done, onchange: () => { x.done = !x.done; st.save(); draw(); } }), h('span', { class: 'prio', style: { background: PC[x.prio] } }),
        h('span', { class: 'tt' }, x.text), x.due ? h('span', { class: 'pill', style: { background: x.due < today && !x.done ? 'color-mix(in srgb, var(--bad) 15%, transparent)' : 'var(--panel2)', color: x.due < today && !x.done ? 'var(--bad)' : 'var(--muted)' } }, x.due === today ? 'Today' : new Date(x.due + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })) : null,
        h('button', { class: 'x', title: 'Delete', onclick: () => { st.save(st.v.filter(y => y !== x)); draw(); } }, '✕'))), items.length ? null : h('div', { class: 'empty' }, filter === 'done' ? 'Nothing completed yet.' : 'All clear! Add a task above.'));
      const done = st.v.filter(x => x.done).length; counts.textContent = `${done} of ${st.v.length} done`; bar.firstChild.style.width = (st.v.length ? done / st.v.length * 100 : 0) + '%';
      seg.replaceChildren(...[['all', 'All'], ['active', 'Active'], ['done', 'Done']].map(([k, l]) => h('button', { class: filter === k ? 'on' : '', onclick: () => { filter = k; draw(); } }, l)));
    };
    const add = () => { if (!txt.value.trim()) return; st.v.push({ id: uid(), text: txt.value.trim(), prio: +prio.value, due: due.value, done: false }); st.save(); txt.value = ''; due.value = ''; draw(); txt.focus(); };
    txt.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, txt, prio, due, h('button', { class: 'btn primary', onclick: add }, '+ Add')),
      h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } }, seg, counts, h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { st.save(st.v.filter(x => !x.done)); draw(); } }, 'Clear completed'), h('button', { class: 'btn sm', onclick: () => download(toCSV([['task', 'priority', 'due', 'done'], ...st.v.map(x => [x.text, ['low', 'medium', 'high'][x.prio], x.due, x.done])]), 'todos.csv', 'text/csv') }, '⬇ CSV'))), bar, list));
    draw(); txt.focus();
  }
});

Kit.add({
  id: 'kanban-board', cat: 'productivity', icon: '🗂️', name: 'Kanban Board',
  desc: 'Drag cards between columns; edit in place; saved in this browser',
  render(root) {
    const def = { cols: [{ name: 'To do', cards: [{ id: uid(), text: 'Drag me to “Doing”' }, { id: uid(), text: 'Double-click a card to edit it' }] }, { name: 'Doing', cards: [] }, { name: 'Done', cards: [{ id: uid(), text: 'Set up the board ✓' }] }] };
    const st = saved('pk-kanban', def), board = h('div', { class: 'kanban' }); let drag = null;
    const draw = () => board.replaceChildren(...st.v.cols.map((col, ci) => {
      const addIn = input({ placeholder: '+ Add a card', style: { width: '100%' } });
      addIn.addEventListener('keydown', e => { if (e.key === 'Enter' && addIn.value.trim()) { col.cards.push({ id: uid(), text: addIn.value.trim() }); st.save(); draw(); board.querySelectorAll('.kcol')[ci].querySelector('input').focus(); } });
      const name = h('span', { contenteditable: 'true', spellcheck: 'false', onblur: e => { col.name = e.target.textContent.trim() || col.name; st.save(); } }, col.name);
      const el = h('div', { class: 'kcol' }, h('h4', {}, name, h('span', { class: 'row', style: { gap: '4px', alignItems: 'center' } }, h('span', { class: 'pill', style: { background: 'var(--panel)' } }, col.cards.length), h('button', { class: 'btn sm', title: 'Remove column', onclick: () => { if (st.v.cols.length > 1) { st.v.cols.splice(ci, 1); st.save(); draw(); } } }, '✕'))),
        ...col.cards.map(c => { const sp = h('span', {}, c.text), k = h('div', { class: 'kcard', draggable: 'true' }, sp, h('button', { title: 'Delete', onclick: () => { col.cards = col.cards.filter(x => x !== c); st.save(); draw(); } }, '✕'));
          sp.addEventListener('dblclick', () => { sp.contentEditable = 'true'; sp.focus(); document.getSelection().selectAllChildren(sp); });
          sp.addEventListener('blur', () => { if (sp.isContentEditable) { sp.contentEditable = 'false'; c.text = sp.textContent.trim() || c.text; st.save(); } });
          sp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sp.blur(); } });
          k.addEventListener('dragstart', e => { drag = { c, from: col }; k.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.text); });
          k.addEventListener('dragend', () => k.classList.remove('dragging'));
          return k; }), addIn);
      el.addEventListener('dragover', e => { if (!drag) return; e.preventDefault(); el.classList.add('over'); });
      el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
      el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('over'); if (!drag) return; drag.from.cards = drag.from.cards.filter(x => x !== drag.c);
        const cards = [...el.querySelectorAll('.kcard')].filter(x => !x.classList.contains('dragging')); let idx = cards.findIndex(x => e.clientY < x.getBoundingClientRect().top + x.offsetHeight / 2); if (idx < 0) idx = col.cards.length;
        col.cards.splice(Math.min(idx, col.cards.length), 0, drag.c); drag = null; st.save(); draw(); });
      return el;
    }));
    root.append(h('div', { class: 'stack' }, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { st.v.cols.push({ name: 'New column', cards: [] }); st.save(); draw(); } }, '+ Column'), h('button', { class: 'btn', onclick: () => download(JSON.stringify(st.v, null, 2), 'board.json', 'application/json') }, '⬇ Export JSON'),
      h('button', { class: 'btn', onclick: () => { st.save(JSON.parse(JSON.stringify(def))); draw(); } }, 'Reset board'), h('span', { class: 'muted' }, 'Tip: double-click a card or a column title to rename it.')), board));
    draw();
  }
});

Kit.add({
  id: 'habit-tracker', cat: 'productivity', icon: '📅', name: 'Habit Tracker',
  desc: 'Tick off daily habits and watch your streaks grow',
  render(root) {
    const st = saved('pk-habits', [{ id: uid(), name: 'Drink water', days: {} }, { id: uid(), name: 'Read 20 min', days: {} }, { id: uid(), name: 'Walk', days: {} }]);
    const span = num(14, { min: 7, max: 60, width: '80px' }), name = input({ placeholder: 'New habit', style: { width: '200px' } }), wrap = h('div', { style: { overflowX: 'auto' } });
    const days = () => Array.from({ length: +span.value || 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (+span.value - 1 - i)); return d; });
    const streak = hb => { let n = 0; const d = new Date(); if (!hb.days[ymd(d)]) d.setDate(d.getDate() - 1); while (hb.days[ymd(d)]) { n++; d.setDate(d.getDate() - 1); } return n; };
    const draw = () => { const ds = days();
      wrap.replaceChildren(h('table', { class: 'habit-grid' }, h('tr', {}, h('th', {}), ds.map(d => h('th', { style: { color: ymd(d) === ymd(new Date()) ? 'var(--accent)' : '' } }, d.toLocaleDateString(undefined, { weekday: 'narrow' }), h('br'), d.getDate())), h('th', {}, '🔥'), h('th', {}, '30d'), h('th', {})),
        st.v.map(hb => h('tr', {}, h('td', { class: 'name' }, hb.name), ds.map(d => { const k = ymd(d); return h('td', {}, h('button', { class: 'hcell' + (hb.days[k] ? ' on' : ''), title: d.toDateString(), onclick: () => { hb.days[k] ? delete hb.days[k] : hb.days[k] = 1; st.save(); draw(); } })); }),
          h('td', { style: { fontWeight: 700, color: 'var(--text)' } }, streak(hb)), h('td', {}, Math.round(Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return hb.days[ymd(d)] ? 1 : 0; }).reduce((a, b) => a + b) / 30 * 100) + '%'),
          h('td', {}, h('button', { class: 'btn sm', onclick: () => { st.save(st.v.filter(x => x !== hb)); draw(); } }, '✕'))))));
    };
    const add = () => { if (!name.value.trim()) return; st.v.push({ id: uid(), name: name.value.trim(), days: {} }); st.save(); name.value = ''; draw(); };
    name.addEventListener('keydown', e => { if (e.key === 'Enter') add(); }); span.addEventListener('input', draw);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, name, h('button', { class: 'btn primary', onclick: add }, '+ Add habit'), field('Days shown', span)), wrap));
    draw();
  }
});

Kit.add({
  id: 'flashcards', cat: 'productivity', icon: '🃏', name: 'Flashcards',
  desc: 'Make a deck from “term | definition” lines and study with flip cards',
  render(root) {
    const st = saved('pk-flash', 'bonjour | hello\nmerci | thank you\nau revoir | goodbye\ns’il vous plaît | please\nchat | cat\nchien | dog');
    const ta = textarea({ value: st.v, style: { minHeight: '200px' } }), swap = check('Show definition first'), cardEl = h('div', { class: 'flash' }), prog = h('div', { class: 'muted' }), bar = h('div', { class: 'meter' }, h('div', { style: { background: 'var(--ok)', width: '0' } }));
    let deck = [], queue = [], known = 0;
    const parse = () => ta.value.split('\n').map(l => l.split(/\s*(?:\||\t|::|\s—\s|\s-\s)\s*/)).filter(p => p.length >= 2 && p[0].trim()).map(([a, ...b]) => [a.trim(), b.join(' — ').trim()]);
    const start = shuffle => { deck = parse(); queue = deck.map((_, i) => i); if (shuffle) for (let i = queue.length - 1; i > 0; i--) { const j = randInt(i + 1); [queue[i], queue[j]] = [queue[j], queue[i]]; } known = 0; show(); };
    const show = () => {
      cardEl.classList.remove('flip');
      if (!queue.length) { cardEl.replaceChildren(h('div', { class: 'flash-in' }, h('div', { class: 'flash-face' }, deck.length ? '🎉 Deck complete!' : 'Add some cards below'))); }
      else { const [a, b] = deck[queue[0]], [f, bk] = swap.checked ? [b, a] : [a, b]; cardEl.replaceChildren(h('div', { class: 'flash-in' }, h('div', { class: 'flash-face' }, f), h('div', { class: 'flash-face back' }, bk))); }
      prog.textContent = `${known} learned · ${queue.length} left · ${deck.length} cards`; bar.firstChild.style.width = (deck.length ? known / deck.length * 100 : 0) + '%';
    };
    const flip = () => cardEl.classList.toggle('flip');
    const got = () => { if (!queue.length) return; queue.shift(); known++; show(); };
    const again = () => { if (!queue.length) return; queue.push(queue.shift()); show(); };
    cardEl.onclick = flip;
    const key = e => { if (!alive(cardEl)) return document.removeEventListener('keydown', key); if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; if (e.key === ' ') { e.preventDefault(); flip(); } else if (e.key === 'ArrowRight') got(); else if (e.key === 'ArrowLeft') again(); };
    document.addEventListener('keydown', key);
    ta.addEventListener('input', debounce(() => { st.save(ta.value); start(false); }, 400)); swap.input.addEventListener('change', show);
    root.append(h('div', { class: 'cols' }, h('div', { class: 'panel stack' }, cardEl, bar, prog, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: again }, '↺ Again (←)'), h('button', { class: 'btn', onclick: flip }, 'Flip (space)'), h('button', { class: 'btn primary', onclick: got }, '✓ Got it (→)')),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => start(true) }, '🔀 Shuffle & restart'), swap)),
      h('div', { class: 'panel stack' }, field('Deck: one card per line, “front | back” (tab or " - " also work)', ta), h('button', { class: 'btn sm', style: { alignSelf: 'flex-start' }, onclick: () => download(ta.value, 'flashcards.txt', 'text/plain') }, '⬇ Save deck'))));
    start(false);
  }
});

const PASSAGES = ['The best way to get started is to quit talking and begin doing. Small steps every day add up to big results over time.', 'A quiet morning, a warm cup of coffee and a clear plan for the day can make even the busiest schedule feel manageable.', 'Typing quickly is useful, but typing accurately is what really saves time. Focus on rhythm first and speed will follow naturally.', 'The river wound through the valley, catching the last light of the afternoon as birds settled into the tall reeds along its banks.', 'Good software is written for people to read and only incidentally for machines to execute. Clear names matter more than clever tricks.', 'Every map is a simplification of the territory. The art lies in deciding which details to keep and which ones to leave out.', 'She packed a notebook, two pencils and an apple, then walked to the station just as the first train of the day pulled in.'];
Kit.add({
  id: 'typing-test', cat: 'productivity', icon: '⌨️', name: 'Typing Speed Test',
  desc: 'Measure words per minute and accuracy',
  render(root) {
    const dur = select([['30', '30 s'], ['60', '60 s'], ['120', '2 min']], '60'), best = saved('pk-typing-best', 0);
    const txtEl = h('div', { class: 'typing' }), inp = textarea({ class: 'prose', placeholder: 'Start typing here to begin the test…', style: { minHeight: '90px' }, autocomplete: 'off' }), stats = h('div', { class: 'stats' });
    let target = '', t0 = 0, iv, done = false;
    const gen = () => { let s = ''; while (s.length < 600) s += PASSAGES[randInt(PASSAGES.length)] + ' '; return s.trim(); };
    const calc = () => { const typed = inp.value, el = t0 ? Math.min((Date.now() - t0) / 1000, +dur.value) : 0; let ok = 0; for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) ok++; const wpm = el ? ok / 5 / (el / 60) : 0; return { el, ok, wpm, acc: typed.length ? ok / typed.length * 100 : 100, typed }; };
    const render = () => { const { el, wpm, acc, typed } = calc(); const n = typed.length, end = Math.min(target.length, n + 160), start = Math.max(0, n - 120);
      txtEl.replaceChildren(...[...target.slice(start, end)].map((c, j) => { const i = start + j; return h('span', { class: i < n ? (typed[i] === c ? 'ok' : 'bad') : i === n ? 'cur' : '' }, c); }));
      stats.replaceChildren(...[['WPM', Math.round(wpm)], ['Accuracy', Math.round(acc) + '%'], ['Time left', Math.max(0, Math.ceil(+dur.value - el)) + ' s'], ['Best', Math.round(best.v) + ' wpm']].map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k)))); };
    const finish = () => { done = true; clearInterval(iv); inp.readOnly = true; const { wpm } = calc(); if (wpm > best.v) { best.save(wpm); toast('New best: ' + Math.round(wpm) + ' wpm 🎉'); } render(); };
    const reset = () => { clearInterval(iv); target = gen(); t0 = 0; done = false; inp.readOnly = false; inp.value = ''; render(); inp.focus(); };
    inp.addEventListener('input', () => { if (done) return; if (!t0) { t0 = Date.now(); iv = setInterval(() => { if (!alive(inp)) return clearInterval(iv); if ((Date.now() - t0) / 1000 >= +dur.value) finish(); else render(); }, 250); } render(); });
    inp.addEventListener('paste', e => e.preventDefault());
    dur.addEventListener('change', reset);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Duration', dur), h('button', { class: 'btn primary', onclick: reset }, '↻ Restart')), stats, txtEl, inp));
    reset();
  }
});

Kit.add({
  id: 'expense-splitter', cat: 'productivity', icon: '🧾', name: 'Expense Splitter',
  desc: 'Split shared costs between friends and see who owes whom',
  render(root) {
    const st = saved('pk-split', { people: ['Alex', 'Sam', 'Jo'], items: [{ id: uid(), what: 'Groceries', payer: 'Alex', amount: 84, for: ['Alex', 'Sam', 'Jo'] }, { id: uid(), what: 'Taxi', payer: 'Sam', amount: 30, for: ['Sam', 'Jo'] }] });
    const ppl = input({ value: st.v.people.join(', '), style: { width: '100%' } }), cur = input({ value: '€', style: { width: '60px' } }), rows = h('div', { class: 'stack' }), out = h('div', { class: 'stack' });
    const m = v => cur.value + fmtNum(v, 2);
    const draw = () => {
      const P = st.v.people;
      rows.replaceChildren(h('table', { class: 't' }, h('tr', {}, ['What', 'Paid by', 'Amount', 'Split between', ''].map(x => h('th', {}, x))), st.v.items.map(it => h('tr', {},
        h('td', {}, h('input', { value: it.what, style: { width: '100%' }, oninput: e => { it.what = e.target.value; st.save(); } })),
        h('td', {}, (() => { const s = select(P, it.payer); s.onchange = () => { it.payer = s.value; st.save(); calc(); }; return s; })()),
        h('td', {}, h('input', { type: 'number', value: it.amount, step: 'any', style: { width: '100px' }, oninput: e => { it.amount = +e.target.value; st.save(); calc(); } })),
        h('td', {}, h('div', { class: 'row', style: { gap: '4px 10px' } }, P.map(p => { const c = check(p, it.for.includes(p)); c.input.onchange = () => { it.for = c.checked ? [...new Set([...it.for, p])] : it.for.filter(x => x !== p); st.save(); calc(); }; return c; }))),
        h('td', {}, h('button', { class: 'btn sm', onclick: () => { st.v.items = st.v.items.filter(x => x !== it); st.save(); draw(); } }, '✕'))))),
        h('button', { class: 'btn', style: { alignSelf: 'flex-start' }, onclick: () => { st.v.items.push({ id: uid(), what: '', payer: P[0], amount: 0, for: [...P] }); st.save(); draw(); } }, '+ Add expense'));
      calc();
    };
    const calc = () => {
      const P = st.v.people, bal = Object.fromEntries(P.map(p => [p, 0])); let total = 0;
      for (const it of st.v.items) { const f = it.for.filter(p => P.includes(p)); if (!f.length || !P.includes(it.payer)) continue; total += it.amount; bal[it.payer] += it.amount; f.forEach(p => bal[p] -= it.amount / f.length); }
      const cred = P.filter(p => bal[p] > 0.005).map(p => [p, bal[p]]).sort((a, b) => b[1] - a[1]), debt = P.filter(p => bal[p] < -0.005).map(p => [p, -bal[p]]).sort((a, b) => b[1] - a[1]), tx = [];
      let i = 0, j = 0; while (i < debt.length && j < cred.length) { const x = Math.min(debt[i][1], cred[j][1]); tx.push([debt[i][0], cred[j][0], x]); debt[i][1] -= x; cred[j][1] -= x; if (debt[i][1] < .005) i++; if (cred[j][1] < .005) j++; }
      out.replaceChildren(h('div', { class: 'stats' }, h('div', { class: 'stat' }, h('div', { class: 'v' }, m(total)), h('div', { class: 'k' }, 'Total spent')), ...P.map(p => h('div', { class: 'stat' }, h('div', { class: 'v', style: { color: bal[p] > .005 ? 'var(--ok)' : bal[p] < -.005 ? 'var(--bad)' : '' } }, (bal[p] > 0 ? '+' : '') + m(bal[p])), h('div', { class: 'k' }, p)))),
        h('b', {}, tx.length ? 'To settle up' : 'Everyone is square ✓'), h('div', { class: 'list-items' }, tx.map(([a, b, x]) => h('div', {}, h('span', {}, h('b', {}, a), ' pays ', h('b', {}, b)), h('span', { class: 'mono', style: { fontSize: '16px', fontWeight: 700 } }, m(x))))),
        tx.length ? copyBtn(() => tx.map(([a, b, x]) => `${a} → ${b}: ${m(x)}`).join('\n'), 'Copy summary') : null);
    };
    ppl.addEventListener('input', debounce(() => { const P = [...new Set(ppl.value.split(',').map(s => s.trim()).filter(Boolean))]; st.v.people = P; st.v.items.forEach(it => { if (!P.includes(it.payer)) it.payer = P[0]; }); st.save(); draw(); }, 400));
    cur.addEventListener('input', calc);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, h('label', { class: 'f', style: { flex: 1, minWidth: '240px' } }, 'People (comma-separated)', ppl), field('Currency', cur)), h('div', { class: 'scroll', style: { maxHeight: 'none', border: 0 } }, rows), out));
    draw();
  }
});

for (const id of ['pomodoro', 'stopwatch-timer', 'countdown']) { const x = Kit.get(id); if (x) x.cat = 'productivity'; }

/* ---------- Utilities ---------- */
Kit.add({
  id: 'printable-calendar', cat: 'utilities', icon: '🗓️', name: 'Printable Calendar',
  desc: 'Month or year calendars as PNG, in your language, Monday or Sunday first',
  render(root) {
    const now = new Date(), yr = num(now.getFullYear(), { width: '90px' }), mo = select([['all', 'Whole year'], ...Array.from({ length: 12 }, (_, i) => [String(i), new Date(2000, i, 1).toLocaleDateString(Lang.code, { month: 'long' })])], String(now.getMonth()));
    const first = select([['1', 'Monday'], ['0', 'Sunday']], '1'), col = input({ type: 'color', value: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().slice(0, 7) || '#5b4bdb' }), wk = check('Week numbers', false), cv = h('canvas', { class: 'preview-img', style: { background: '#fff' } });
    const isoWeek = d => { const t = new Date(d); t.setDate(t.getDate() + 3 - (t.getDay() + 6) % 7); const w1 = new Date(t.getFullYear(), 0, 4); return 1 + Math.round(((t - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); };
    const month = (x, X, Y, W, H, y, m, big) => {
      const fs = first.value === '1' ? 1 : 0, name = new Date(y, m, 1).toLocaleDateString(Lang.code, { month: 'long', ...(big ? { year: 'numeric' } : {}) });
      x.fillStyle = col.value; x.font = `700 ${big ? 46 : 22}px system-ui, sans-serif`; x.textAlign = 'left'; x.fillText(name[0].toUpperCase() + name.slice(1), X + (wk.checked ? W / 8 : 0), Y + (big ? 50 : 24));
      const top = Y + (big ? 90 : 40), cols = wk.checked ? 8 : 7, cw = W / cols, rh = (H - (top - Y) - (big ? 34 : 16)) / 6, off = wk.checked ? cw : 0;
      x.font = `600 ${big ? 18 : 11}px system-ui, sans-serif`; x.textAlign = 'center';
      for (let i = 0; i < 7; i++) { const dn = new Date(2024, 0, 1 + ((i + fs + 6) % 7)).toLocaleDateString(Lang.code, { weekday: big ? 'short' : 'narrow' }); x.fillStyle = '#888'; x.fillText(dn, X + off + cw * i + cw / 2, top + (big ? 18 : 11)); }
      const d1 = new Date(y, m, 1), startCol = (d1.getDay() - fs + 7) % 7, n = new Date(y, m + 1, 0).getDate(), today = ymd(new Date());
      for (let d = 1; d <= n; d++) {
        const idx = startCol + d - 1, r = Math.floor(idx / 7), c = idx % 7, cx = X + off + cw * c, cy = top + (big ? 30 : 16) + rh * r, dt = new Date(y, m, d), we = dt.getDay() === 0 || dt.getDay() === 6;
        if (big) { x.strokeStyle = '#e5e5e5'; x.strokeRect(cx + 2, cy, cw - 4, rh - 4); }
        if (ymd(dt) === today) { x.fillStyle = col.value + '33'; big ? x.fillRect(cx + 2, cy, cw - 4, rh - 4) : (x.beginPath(), x.arc(cx + cw / 2, cy + rh / 2 - 1, Math.min(cw, rh) / 2.3, 0, 7), x.fill()); }
        x.fillStyle = we ? col.value : '#222'; x.font = `${big ? 600 : 500} ${big ? 20 : 12}px system-ui, sans-serif`; x.textAlign = big ? 'left' : 'center';
        x.fillText(d, big ? cx + 10 : cx + cw / 2, big ? cy + 26 : cy + rh / 2 + 4);
        if (wk.checked && (c === 0 || d === 1)) { x.fillStyle = '#aaa'; x.textAlign = 'center'; x.font = `${big ? 14 : 9}px system-ui`; x.fillText(isoWeek(dt), X + cw / 2, big ? cy + 26 : cy + rh / 2 + 3); }
      }
    };
    const draw = () => { const y = +yr.value; const x = cv.getContext('2d');
      if (mo.value === 'all') { cv.width = 1700; cv.height = 2200; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#111'; x.font = '800 80px system-ui'; x.textAlign = 'center'; x.fillText(y, cv.width / 2, 110); for (let m = 0; m < 12; m++) month(x, 70 + (m % 3) * 530, 170 + Math.floor(m / 3) * 500, 480, 460, y, m, false); }
      else { cv.width = 1650; cv.height = 1275; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); month(x, 50, 30, 1550, 1215, y, +mo.value, true); } };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Year', yr), field('Month', mo), field('Week starts', first), field('Color', col), wk, h('button', { class: 'btn primary', onclick: async () => download(await canvasBlob(cv), `calendar-${yr.value}${mo.value === 'all' ? '' : '-' + String(+mo.value + 1).padStart(2, '0')}.png`) }, '⬇ PNG')), cv, h('div', { class: 'muted' }, 'Month and day names follow the interface language. Landscape US Letter / A4 proportions at 150 dpi.')));
    root.addEventListener('input', debounce(draw, 100)); root.addEventListener('change', draw); draw();
  }
});

Kit.add({
  id: 'dice-roller', cat: 'utilities', icon: '🎲', name: 'Dice Roller & Coin Flip',
  desc: 'Roll any dice like 2d6+3 or 4d6kh3, flip coins, keep a history',
  render(root) {
    const expr = input({ value: '2d6+3', style: { width: '200px', fontFamily: 'var(--mono)' } }), big = h('div', { class: 'big-code', style: { fontSize: '64px', textAlign: 'center' } }, '–'), detail = h('div', { class: 'muted', style: { textAlign: 'center' } }), hist = h('div', { class: 'list-items' }), err = h('div', { class: 'err' });
    const roll = () => {
      err.textContent = '';
      try {
        const s = expr.value.replace(/\s+/g, '').toLowerCase(); if (!/^[+-]?(\d*d\d+(k[hl]\d+)?|\d+)([+-](\d*d\d+(k[hl]\d+)?|\d+))*$/.test(s)) throw new Error('Use notation like 3d6, 1d20+5, 4d6kh3 (keep highest 3) or 2d20kl1');
        let total = 0; const parts = [];
        for (const m of s.matchAll(/([+-]?)(?:(\d*)d(\d+)(?:k([hl])(\d+))?|(\d+))/g)) {
          const sign = m[1] === '-' ? -1 : 1;
          if (m[6]) { total += sign * +m[6]; parts.push((sign < 0 ? '−' : '+') + m[6]); continue; }
          const n = +(m[2] || 1), sides = +m[3]; if (n > 500 || sides < 2) throw new Error('Up to 500 dice with at least 2 sides');
          let r = Array.from({ length: n }, () => 1 + randInt(sides)), kept = r;
          if (m[4]) { const k = Math.min(n, +m[5]), sorted = [...r].sort((a, b) => m[4] === 'h' ? b - a : a - b); kept = sorted.slice(0, k); }
          total += sign * kept.reduce((a, b) => a + b, 0); parts.push(`${sign < 0 ? '−' : ''}${n}d${sides}[${r.join(', ')}]${m[4] ? ` keep ${kept.join(',')}` : ''}`);
        }
        big.textContent = total; detail.textContent = parts.join('  '); hist.prepend(h('div', {}, h('span', { class: 'mono' }, expr.value), h('b', {}, total)));
      } catch (e) { err.textContent = e.message; }
    };
    const coin = () => { const r = randInt(2) ? 'Heads' : 'Tails'; big.textContent = r === 'Heads' ? '🪙 Heads' : '🪙 Tails'; detail.textContent = ''; hist.prepend(h('div', {}, h('span', {}, 'Coin'), h('b', {}, r))); };
    expr.addEventListener('keydown', e => { if (e.key === 'Enter') roll(); });
    root.append(h('div', { class: 'cols' }, h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Dice', expr), h('button', { class: 'btn primary', onclick: roll }, '🎲 Roll'), h('button', { class: 'btn', onclick: coin }, '🪙 Flip a coin')),
      h('div', { class: 'row' }, ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', '4d6kh3', '2d20kh1'].map(d => h('button', { class: 'btn sm mono', onclick: () => { expr.value = d.startsWith('d') ? '1' + d : d; roll(); } }, d))), err, big, detail),
      h('div', { class: 'panel stack' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, 'History'), h('button', { class: 'btn sm', onclick: () => hist.replaceChildren() }, 'Clear')), hist)));
  }
});

Kit.add({
  id: 'screen-test', cat: 'utilities', icon: '🖥️', name: 'Screen Test (Dead Pixels)',
  desc: 'Full-screen solid colors and gradients to spot dead or stuck pixels and banding',
  render(root) {
    const fills = ['#000', '#fff', '#f00', '#0f0', '#00f', '#ff0', '#0ff', '#f0f', '#808080', 'linear-gradient(90deg,#000,#fff)', 'linear-gradient(90deg,#f00,#0f0,#00f)', 'repeating-conic-gradient(#000 0 25%, #fff 0 50%) 0 0/2px 2px'];
    let i = 0; const stage = h('div', { tabindex: '0', style: { height: '340px', borderRadius: '14px', cursor: 'pointer', border: '1px solid var(--line)', display: 'grid', placeItems: 'center', color: '#888', fontWeight: 600 } }, 'Click to cycle colors · press F for full screen');
    const paint = () => { stage.style.background = fills[i]; };
    stage.onclick = () => { i = (i + 1) % fills.length; paint(); };
    stage.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); stage.onclick(); } else if (e.key === 'ArrowLeft') { i = (i + fills.length - 1) % fills.length; paint(); } else if (e.key.toLowerCase() === 'f') fs(); });
    const fs = () => (stage.requestFullscreen?.() || Promise.reject()).catch(() => toast('Full screen is blocked here; maximize the window instead'));
    root.append(h('div', { class: 'panel stack' }, stage, h('div', { class: 'row' }, fills.map((f, j) => h('button', { class: 'accent-dot', style: { background: f }, onclick: () => { i = j; paint(); } })), h('button', { class: 'btn', onclick: fs }, '⛶ Full screen')),
      h('div', { class: 'muted' }, `Screen ${screen.width}×${screen.height} @${devicePixelRatio}x · window ${innerWidth}×${innerHeight}. In full screen: click or → for next color, Esc to exit.`)));
    paint();
  }
});

/* ---------- Media ---------- */
Kit.add({
  id: 'text-to-speech', cat: 'media', icon: '🗣️', name: 'Text to Speech',
  desc: 'Read text aloud with your device’s voices; adjust speed and pitch',
  render(root) {
    const ta = textarea({ class: 'prose', value: 'Hello! This text is read aloud by your browser, using the voices installed on your device. Nothing is sent anywhere.', style: { minHeight: '160px' } });
    const voice = select([['', 'Loading voices…']], ''), rate = input({ type: 'range', min: .5, max: 2, step: .05, value: 1 }), pitch = input({ type: 'range', min: 0, max: 2, step: .05, value: 1 }), vol = input({ type: 'range', min: 0, max: 1, step: .05, value: 1 }), lang = select([['', 'All languages']], ''), status = h('div', { class: 'muted' }), word = h('div', { class: 'matchbox', style: { minHeight: '0', fontSize: '15px' } });
    const ss = window.speechSynthesis;
    if (!ss) { root.append(h('div', { class: 'panel err' }, 'This browser has no speech synthesis.')); return; }
    const fill = () => { const vs = ss.getVoices(); if (!vs.length) return; const langs = [...new Set(vs.map(v => v.lang.slice(0, 2)))].sort(); if (lang.options.length <= 1) langs.forEach(l => lang.append(h('option', { value: l }, (() => { try { return new Intl.DisplayNames([Lang.code], { type: 'language' }).of(l); } catch { return l; } })()))); if (!lang.value && langs.includes(Lang.code)) lang.value = Lang.code;
      const list = vs.filter(v => !lang.value || v.lang.startsWith(lang.value)); voice.replaceChildren(...list.map(v => h('option', { value: v.name }, `${v.name} (${v.lang})${v.localService ? '' : ' · online'}`))); };
    fill(); ss.onvoiceschanged = fill; lang.onchange = fill;
    const speak = () => { ss.cancel(); const u = new SpeechSynthesisUtterance(ta.value); const v = ss.getVoices().find(x => x.name === voice.value); if (v) { u.voice = v; u.lang = v.lang; } u.rate = +rate.value; u.pitch = +pitch.value; u.volume = +vol.value;
      u.onboundary = e => { if (e.name === 'word' || e.charLength) { const s = ta.value, a = e.charIndex, b = a + (e.charLength || (s.slice(a).match(/^\S+/) || [''])[0].length); word.innerHTML = esc(s.slice(Math.max(0, a - 60), a)) + '<mark class="hl">' + esc(s.slice(a, b)) + '</mark>' + esc(s.slice(b, b + 60)); } };
      u.onend = () => status.textContent = 'Finished.'; u.onstart = () => status.textContent = 'Speaking…'; ss.speak(u); };
    root.append(h('div', { class: 'panel stack' }, ta, h('div', { class: 'row' }, field('Language', lang), field('Voice', voice), field('Speed', rate), field('Pitch', pitch), field('Volume', vol)),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: speak }, '▶ Speak'), h('button', { class: 'btn', onclick: () => ss.pause() }, '⏸ Pause'), h('button', { class: 'btn', onclick: () => ss.resume() }, '⏯ Resume'), h('button', { class: 'btn', onclick: () => { ss.cancel(); status.textContent = 'Stopped.'; } }, '■ Stop')), status, word,
      h('div', { class: 'muted' }, 'Voices marked “online” are provided by your browser vendor and may send text to their servers.')));
    const obs = setInterval(() => { if (!alive(ta)) { ss.cancel(); clearInterval(obs); } }, 1000);
  }
});

Kit.add({
  id: 'sound-meter', cat: 'media', icon: '📈', name: 'Sound Level Meter',
  desc: 'Live microphone level (dBFS), peak and a scrolling history graph',
  render(root) {
    let stream, ctx, an, raf; const btn = h('button', { class: 'btn primary' }, '🎙 Start'), big = h('div', { class: 'big-code', style: { fontSize: '56px' } }, '— dB'), cv = h('canvas', { width: 900, height: 220, style: { width: '100%', height: '220px', background: 'var(--panel2)', borderRadius: '12px' } }), stats = h('div', { class: 'stats' }), err = h('div', { class: 'err' });
    let hist = [], peak = -Infinity, sum = 0, n = 0, mn = Infinity;
    const stop = () => { cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); ctx?.close(); stream = null; btn.textContent = '🎙 Start'; };
    const loop = () => {
      if (!alive(cv)) return stop();
      const buf = new Float32Array(an.fftSize); an.getFloatTimeDomainData(buf); let s = 0, pk = 0; for (const v of buf) { s += v * v; pk = Math.max(pk, Math.abs(v)); }
      const db = Math.max(-100, 20 * Math.log10(Math.sqrt(s / buf.length) || 1e-6)); peak = Math.max(peak, 20 * Math.log10(pk || 1e-6)); mn = Math.min(mn, db); sum += db; n++;
      hist.push(db); if (hist.length > 300) hist.shift(); big.textContent = db.toFixed(1) + ' dB';
      const x = cv.getContext('2d'), W = cv.width, H = cv.height, ac = getComputedStyle(document.documentElement).getPropertyValue('--accent');
      x.clearRect(0, 0, W, H); x.strokeStyle = 'rgba(128,128,128,.25)'; x.fillStyle = 'rgba(128,128,128,.7)'; x.font = '11px sans-serif';
      for (let d = 0; d >= -100; d -= 20) { const y = H * (-d / 100); x.beginPath(); x.moveTo(30, y); x.lineTo(W, y); x.stroke(); x.fillText(d, 2, Math.max(10, y - 2)); }
      x.beginPath(); x.strokeStyle = ac; x.lineWidth = 2; hist.forEach((v, i) => { const px = 30 + (W - 30) * i / 299, py = H * (-v / 100); i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke();
      if (n % 10 === 0) stats.replaceChildren(...[['Peak', peak.toFixed(1) + ' dBFS'], ['Average', (sum / n).toFixed(1) + ' dB'], ['Minimum', mn.toFixed(1) + ' dB']].map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k))));
      raf = requestAnimationFrame(loop);
    };
    btn.onclick = async () => { if (stream) return stop(); err.textContent = '';
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (e) { err.textContent = 'Microphone unavailable: ' + e.message; return; }
      ctx = new AudioContext(); an = ctx.createAnalyser(); an.fftSize = 2048; ctx.createMediaStreamSource(stream).connect(an); hist = []; peak = -Infinity; sum = 0; n = 0; mn = Infinity; btn.textContent = '■ Stop'; loop(); };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row', style: { alignItems: 'center' } }, btn, big), err, cv, stats, h('div', { class: 'muted' }, 'dBFS is relative to the loudest sound your microphone can record (0 dB). It is not a calibrated SPL meter.')));
  }
});

/* ---------- Text ---------- */
const syllables = w => { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); return Math.max(1, (w.match(/[aeiouy]{1,2}/g) || []).length); };
const STOP = new Set('a an the and or but if of to in on at by for with from as is are was were be been being it its this that these those i you he she we they me him her us them my your his our their not no so do does did have has had will would can could should may might must there here what which who whom when where why how all any each few more most other some such only own same than too very just also into over under again then once about after before between through during out up down off above below s t don now le la les de des du un une et en est pour que qui dans par sur au aux ce il elle ne pas plus el los las y del se por con para es una lo der die das und ist nicht zu den mit von'.split(' '));
Kit.add({
  id: 'readability', cat: 'text', icon: '📚', name: 'Readability & Keyword Density',
  desc: 'Flesch, grade level, Gunning Fog, SMOG and the most-used words and phrases',
  render(root) {
    const ng = select([['1', 'Single words'], ['2', '2-word phrases'], ['3', '3-word phrases']], '1'), ta = textarea({ class: 'prose', value: SAMPLE_TEXT + '\n\n' + 'Readable writing uses short sentences and familiar words. Long sentences with many complicated, multisyllabic constructions make readers work harder than necessary. Keep paragraphs focused, and readers will follow along easily.', style: { minHeight: '220px' } });
    const stats = h('div', { class: 'stats' }), kw = h('div');
    const go = () => {
      const s = ta.value, words = s.match(/[\p{L}\p{N}'’-]+/gu) || [], W = words.length || 1, sents = Math.max(1, (s.match(/[.!?…]+(\s|$)/g) || []).length), syl = words.reduce((a, w) => a + syllables(w), 0), poly = words.filter(w => syllables(w) >= 3).length, chars = words.join('').length;
      const fre = 206.835 - 1.015 * (W / sents) - 84.6 * (syl / W), fk = .39 * (W / sents) + 11.8 * (syl / W) - 15.59, fog = .4 * ((W / sents) + 100 * (poly / W)), smog = 1.043 * Math.sqrt(poly * (30 / sents)) + 3.1291, cli = .0588 * (chars / W * 100) - .296 * (sents / W * 100) - 15.8, ari = 4.71 * (chars / W) + .5 * (W / sents) - 21.43;
      const level = fre >= 80 ? 'Very easy' : fre >= 70 ? 'Easy' : fre >= 60 ? 'Plain English' : fre >= 50 ? 'Fairly difficult' : fre >= 30 ? 'Difficult' : 'Very difficult';
      stats.replaceChildren(...[['Flesch reading ease', fre.toFixed(1), level], ['Flesch–Kincaid grade', fk.toFixed(1)], ['Gunning Fog', fog.toFixed(1)], ['SMOG', smog.toFixed(1)], ['Coleman–Liau', cli.toFixed(1)], ['ARI', ari.toFixed(1)], ['Words / sentence', (W / sents).toFixed(1)], ['Complex words', (poly / W * 100).toFixed(1) + '%'], ['Reading time', Math.max(1, Math.round(W / 230)) + ' min'], ['Speaking time', Math.max(1, Math.round(W / 140)) + ' min']].map(([k, v, x]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k), x ? h('div', { class: 'muted' }, x) : null)));
      const n = +ng.value, low = words.map(w => w.toLowerCase()), counts = new Map();
      for (let i = 0; i + n <= low.length; i++) { const g = low.slice(i, i + n); if (n === 1 ? STOP.has(g[0]) || /^\d+$/.test(g[0]) : STOP.has(g[0]) || STOP.has(g[n - 1])) continue; const k = g.join(' '); counts.set(k, (counts.get(k) || 0) + 1); }
      const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 25), max = top[0]?.[1] || 1;
      kw.replaceChildren(h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Keyword'), h('th', {}, 'Count'), h('th', {}, 'Density'), h('th', { style: { width: '40%' } }, '')), top.map(([k, c]) => h('tr', {}, h('td', {}, k), h('td', { class: 'mono' }, c), h('td', { class: 'mono' }, (c * n / W * 100).toFixed(2) + '%'), h('td', {}, h('div', { class: 'meter' }, h('div', { style: { width: c / max * 100 + '%', background: 'var(--accent)' } })))))));
    };
    root.append(h('div', { class: 'panel stack' }, ta, stats, h('div', { class: 'row' }, field('Keywords', ng)), kw, h('div', { class: 'muted' }, 'Readability formulas are designed for English text. Common stop words are ignored in keyword counts.')));
    root.addEventListener('input', debounce(go, 150)); root.addEventListener('change', go); go();
  }
});
