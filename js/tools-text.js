/* Text tools */
const SAMPLE_TEXT = `The quick brown fox jumps over the lazy dog. Visit https://example.com or write to hello@example.com.

Pack my box with five dozen liquor jugs! #typing #fonts @friend
Call +1 (555) 123-4567 before 2026-12-31.`;

function splitWords(s) {
  return s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
const cap = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
const CASES = {
  'lowercase': s => s.toLowerCase(),
  'UPPERCASE': s => s.toUpperCase(),
  'Title Case': s => s.toLowerCase().replace(/(^|[\s\-("'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()),
  'Sentence case': s => s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()),
  'camelCase': s => splitWords(s).map((w, i) => i ? cap(w) : w.toLowerCase()).join(''),
  'PascalCase': s => splitWords(s).map(cap).join(''),
  'snake_case': s => splitWords(s).map(w => w.toLowerCase()).join('_'),
  'kebab-case': s => splitWords(s).map(w => w.toLowerCase()).join('-'),
  'CONSTANT_CASE': s => splitWords(s).map(w => w.toUpperCase()).join('_'),
  'dot.case': s => splitWords(s).map(w => w.toLowerCase()).join('.'),
  'path/case': s => splitWords(s).map(w => w.toLowerCase()).join('/'),
  'aLtErNaTiNg': s => [...s].map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join(''),
  'iNVERSE': s => [...s].map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(''),
};

Kit.add({
  id: 'word-counter', cat: 'text', icon: '🔢', name: 'Word Counter & Text Analyzer',
  desc: 'Words, characters, sentences, reading time and top words',
  render(root) {
    const ta = textarea({ class: 'prose', value: SAMPLE_TEXT, style: { minHeight: '220px' } });
    const stats = h('div', { class: 'stats' });
    const top = h('div');
    const go = () => {
      const s = ta.value;
      const words = s.match(/[\p{L}\p{N}'’-]+/gu) || [];
      const sentences = (s.match(/[^.!?\n]+[.!?]+/g) || []).length || (s.trim() ? 1 : 0);
      const paras = s.split(/\n\s*\n/).filter(p => p.trim()).length;
      const graphemes = window.Intl?.Segmenter ? [...new Intl.Segmenter().segment(s)].length : [...s].length;
      const data = [
        ['Words', words.length], ['Characters', graphemes], ['No spaces', s.replace(/\s/g, '').length],
        ['Sentences', sentences], ['Paragraphs', paras], ['Lines', s ? s.split('\n').length : 0],
        ['Reading time', Math.max(0, Math.ceil(words.length / 238 * 60)) + ' s'], ['Speaking time', Math.ceil(words.length / 150 * 60) + ' s'],
        ['Bytes (UTF-8)', enc.encode(s).length], ['Avg word length', words.length ? (words.join('').length / words.length).toFixed(1) : 0],
      ];
      stats.replaceChildren(...data.map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, typeof v === 'number' ? v.toLocaleString() : v), h('div', { class: 'k' }, k))));
      const freq = {};
      const stop = new Set('the a an and or of to in is it on for with as at by be this that are was'.split(' '));
      words.forEach(w => { w = w.toLowerCase(); if (!stop.has(w) && w.length > 1) freq[w] = (freq[w] || 0) + 1; });
      const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 12);
      top.replaceChildren(h('div', { class: 'out-head' }, 'Top words (excluding common words)'),
        sorted.length ? h('div', { class: 'row' }, sorted.map(([w, n]) => h('span', { class: 'pill', style: { background: 'var(--panel2)' } }, `${w} · ${n}`))) : h('span', { class: 'muted' }, '—'));
    };
    ta.addEventListener('input', go);
    root.append(h('div', { class: 'panel stack' }, ta, stats, top));
    go();
  }
});

Kit.add({
  id: 'case-converter', cat: 'text', icon: 'Aa', name: 'Case Converter',
  desc: 'UPPER, lower, Title, Sentence, camelCase, snake_case and more',
  render(root) {
    const ta = textarea({ class: 'prose', value: 'Hello world from the pocket toolkit', style: { minHeight: '110px' } });
    const list = h('div', { class: 'list-items' });
    const go = () => list.replaceChildren(...Object.entries(CASES).map(([name, fn]) => {
      const v = fn(ta.value);
      return h('div', {}, h('div', { style: { minWidth: 0 } }, h('div', { class: 'muted' }, name), h('div', { class: 'mono', style: { wordBreak: 'break-all' } }, v || '—')), copyBtn(() => v));
    }));
    ta.addEventListener('input', go);
    root.append(h('div', { class: 'panel stack' }, field('Text', ta), list));
    go();
  }
});

Kit.add({
  id: 'text-cleaner', cat: 'text', icon: '🧹', name: 'Text Cleaner',
  desc: 'Trim, dedupe, sort, shuffle, number and tidy lines',
  render(root) {
    const o = {
      trim: check('Trim lines', true), empty: check('Remove empty lines', true), spaces: check('Collapse spaces', true),
      dedupe: check('Remove duplicate lines'), ci: check('Ignore case for duplicates'), reverse: check('Reverse order'),
      shuffle: check('Shuffle'), quotes: check('Smart quotes → straight'), html: check('Strip HTML tags'),
      addNum: check('Add line numbers'), rmNum: check('Remove line numbers'),
    };
    const sort = select([['none', 'No sorting'], ['az', 'A → Z'], ['za', 'Z → A'], ['nat', 'Natural (1, 2, 10)'], ['len', 'By length']], 'none');
    textTool(root, {
      sample: '  banana\napple\n\n<b>cherry</b>\napple   pie\n“quoted”\nbanana\n10 item\n2 item',
      controls: [...Object.values(o), field('Sort', sort)],
      run(s) {
        if (o.html.checked) s = s.replace(/<[^>]*>/g, '');
        if (o.quotes.checked) s = s.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'");
        let lines = s.split(/\r?\n/);
        if (o.rmNum.checked) lines = lines.map(l => l.replace(/^\s*\d+[.):]?\s+/, ''));
        if (o.trim.checked) lines = lines.map(l => l.trim());
        if (o.spaces.checked) lines = lines.map(l => l.replace(/[ \t]{2,}/g, ' '));
        if (o.empty.checked) lines = lines.filter(l => l.trim());
        if (o.dedupe.checked) { const seen = new Set(); lines = lines.filter(l => { const k = o.ci.checked ? l.toLowerCase() : l; if (seen.has(k)) return false; seen.add(k); return true; }); }
        const coll = new Intl.Collator(undefined, { numeric: sort.value === 'nat', sensitivity: 'base' });
        if (sort.value === 'az' || sort.value === 'nat') lines.sort(coll.compare);
        if (sort.value === 'za') lines.sort((a, b) => coll.compare(b, a));
        if (sort.value === 'len') lines.sort((a, b) => a.length - b.length);
        if (o.reverse.checked) lines.reverse();
        if (o.shuffle.checked) for (let i = lines.length - 1; i > 0; i--) { const j = randInt(i + 1); [lines[i], lines[j]] = [lines[j], lines[i]]; }
        if (o.addNum.checked) { const w = String(lines.length).length; lines = lines.map((l, i) => String(i + 1).padStart(w) + '. ' + l); }
        return { out: lines.join('\n'), info: `${lines.length} lines` };
      }
    });
  }
});

Kit.add({
  id: 'find-replace', cat: 'text', icon: '🔁', name: 'Find & Replace',
  desc: 'Replace text with plain or regex search',
  render(root) {
    const find = input({ value: 'fox', placeholder: 'Find' }), rep = input({ value: 'cat', placeholder: 'Replace with' });
    const rx = check('Regex'), cs = check('Case sensitive'), ww = check('Whole word');
    textTool(root, {
      sample: SAMPLE_TEXT,
      controls: [field('Find', find), field('Replace', rep), rx, cs, ww],
      run(s) {
        if (!find.value) return s;
        let src = rx.checked ? find.value : find.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (ww.checked) src = `\\b${src}\\b`;
        const re = new RegExp(src, 'g' + (cs.checked ? '' : 'i') + 'u');
        const n = (s.match(re) || []).length;
        return { out: s.replace(re, rx.checked ? rep.value : rep.value.replace(/\$/g, '$$$$')), info: `${n} replacement${n === 1 ? '' : 's'}` };
      }
    });
  }
});

const EXTRACTORS = {
  urls: [/https?:\/\/[^\s<>"')\]]+/gi, 'URLs'],
  emails: [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, 'Emails'],
  hashtags: [/#[\p{L}\p{N}_]+/gu, 'Hashtags'],
  mentions: [/(?<![\w])@[\w.]+/g, 'Mentions'],
  numbers: [/-?\d+(?:[.,]\d+)*/g, 'Numbers'],
  phones: [/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{2,4}[\s.-]?\d{2,4}[\s.-]?\d{2,4}/g, 'Phone numbers'],
};
Kit.add({
  id: 'extractor', cat: 'text', icon: '🔍', name: 'Extract URLs, Emails, Hashtags…',
  desc: 'Pull links, emails, hashtags, mentions, numbers or phones out of text',
  render(root) {
    const type = select(Object.entries(EXTRACTORS).map(([k, v]) => [k, v[1]]), 'urls');
    const uniq = check('Unique only', true), sortIt = check('Sort');
    textTool(root, {
      sample: SAMPLE_TEXT, controls: [field('Extract', type), uniq, sortIt],
      run(s) {
        let m = (s.match(EXTRACTORS[type.value][0]) || []).map(x => x.trim()).filter(x => type.value !== 'phones' || x.replace(/\D/g, '').length >= 7);
        if (type.value === 'emails') m = m.map(x => x.replace(/\.$/, ''));
        if (type.value === 'urls') m = m.map(x => x.replace(/[.,;:!?]+$/, ''));
        if (uniq.checked) m = [...new Set(m)];
        if (sortIt.checked) m.sort();
        return { out: m.join('\n'), info: `${m.length} found` };
      }
    });
  }
});

const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
Kit.add({
  id: 'lorem-ipsum', cat: 'text', icon: '📜', name: 'Lorem Ipsum Generator',
  desc: 'Placeholder paragraphs, sentences or words',
  render(root) {
    const n = num(3, { min: 1, max: 200 }), unit = select([['p', 'Paragraphs'], ['s', 'Sentences'], ['w', 'Words']], 'p');
    const start = check('Start with "Lorem ipsum…"', true), htmlP = check('Wrap in <p>');
    const out = outputBox('Output', 300);
    const word = () => LOREM[randInt(LOREM.length)];
    const sentence = () => { const len = 6 + randInt(10); const w = Array.from({ length: len }, word); if (len > 9) w[4 + randInt(3)] += ','; const s = w.join(' '); return s[0].toUpperCase() + s.slice(1) + '.'; };
    const para = () => Array.from({ length: 4 + randInt(4) }, sentence).join(' ');
    const go = () => {
      const c = Math.min(200, Math.max(1, +n.value || 1));
      let r;
      if (unit.value === 'w') r = Array.from({ length: c }, word).join(' ');
      else if (unit.value === 's') r = Array.from({ length: c }, sentence).join(' ');
      else r = Array.from({ length: c }, para);
      if (start.checked) {
        const lead = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';
        if (Array.isArray(r)) r[0] = lead + ' ' + r[0].split('. ').slice(1).join('. ');
        else if (unit.value === 's') r = lead + ' ' + r.split('. ').slice(1).join('. ');
        else r = 'lorem ipsum ' + r.split(' ').slice(2).join(' ');
      }
      out.value = Array.isArray(r) ? r.map(p => htmlP.checked ? `<p>${p}</p>` : p).join('\n\n') : r;
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Count', n), field('Unit', unit), start, htmlP, h('button', { class: 'btn primary', onclick: go }, 'Generate')), out));
    root.addEventListener('change', go);
    go();
  }
});

/*
 * Small Markdown renderer. Two independent protections:
 *  1. everything is escaped, and each generated tag is swapped for a token, so later rules can never
 *     match inside a tag that is already built (nesting a link in an image must not leak attributes);
 *  2. the result goes through cleanHtml(), which keeps only known tags and attributes.
 */
function mdInline(s) {
  const kept = [], keep = x => `\u0000${kept.push(x) - 1}\u0000`;
  s = esc(s.replace(/\u0000/g, ''));
  s = s.replace(/`([^`]+)`/g, (m, c) => keep(`<code>${c}</code>`))
    .replace(/!\[([^\]\u0000]*)\]\(([^)\s\u0000]+)\)/g, (m, alt, src) => /^(https?:|data:image\/)/i.test(src) ? keep(`<img alt="${alt}" src="${src}">`) : m)
    .replace(/\[([^\]]+)\]\(([^)\s\u0000]+)\)/g, (m, t, href) => /^(https?:|mailto:|#|\/)/i.test(href) ? keep(`<a href="${href}" target="_blank" rel="noopener noreferrer">`) + t + keep('</a>') : t)
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (m, a, b) => `<strong>${a || b}</strong>`)
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>').replace(/(^|\W)_([^_]+)_(?=\W|$)/g, '$1<em>$2</em>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => kept[i]);
}
const CLEAN_TAGS = { A: ['href', 'target', 'rel'], IMG: ['src', 'alt'], TABLE: ['class'], H1: ['id'], H2: ['id'], H3: ['id'], H4: ['id'], H5: ['id'], H6: ['id'], P: [], BR: [], HR: [], STRONG: [], EM: [], DEL: [], CODE: [], PRE: [], BLOCKQUOTE: [], UL: [], OL: [], LI: [], THEAD: [], TBODY: [], TR: [], TH: [], TD: [] };
/** Parses HTML in an inert document and drops every tag, attribute or address that is not on the list. */
function cleanHtml(html) {
  const doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + html, 'text/html');
  for (const el of [...doc.body.querySelectorAll('*')]) {
    const ok = CLEAN_TAGS[el.tagName]; if (!ok) { el.remove(); continue; }
    for (const a of [...el.attributes]) if (!ok.includes(a.name) || (a.name === 'href' && !/^(https?:|mailto:|#|\/)/i.test(a.value)) || (a.name === 'src' && !/^(https?:|data:image\/)/i.test(a.value))) el.removeAttribute(a.name);
  }
  return doc.body.innerHTML;
}
const markdown = src => cleanHtml(mdBlocks(src));
/** For previews: pictures from other sites become links, because loading them would reveal your IP address. */
function mdPreview(src) {
  const doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + markdown(src), 'text/html');
  for (const im of doc.querySelectorAll('img')) if (!/^data:/i.test(im.getAttribute('src') || '')) {
    const label = '🖼 ' + (im.alt || im.getAttribute('src') || ''); if (im.closest('a')) { im.replaceWith(label); continue; }
    const a = doc.createElement('a'); a.textContent = label; a.target = '_blank'; a.rel = 'noopener noreferrer'; if (im.hasAttribute('src')) a.href = im.getAttribute('src'); im.replaceWith(a);
  }
  return doc.body.innerHTML;
}
function mdBlocks(src) {
  const lines = src.replace(/\r/g, '').split('\n'); let html = '', i = 0;
  while (i < lines.length) {
    let l = lines[i];
    if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; html += `<pre><code>${esc(buf.join('\n'))}</code></pre>`; continue; }
    if (/^#{1,6}\s/.test(l)) { const n = l.match(/^#+/)[0].length; const t = l.slice(n).trim(); const id = t.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-'); html += `<h${n} id="${id}">${mdInline(t)}</h${n}>`; i++; continue; }
    if (/^(\*\s*\*\s*\*|-\s*-\s*-|_\s*_\s*_)[\s*_-]*$/.test(l)) { html += '<hr>'; i++; continue; }
    if (/^>\s?/.test(l)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, '')); html += `<blockquote>${mdBlocks(buf.join('\n'))}</blockquote>`; continue; }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      const ordered = /^\s*\d/.test(l); const buf = [];
      while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, ''));
      html += `<${ordered ? 'ol' : 'ul'}>${buf.map(b => `<li>${mdInline(b.replace(/^\[( |x)\]\s/i, (m, x) => x === ' ' ? '☐ ' : '☑ '))}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`; continue;
    }
    if (/^\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\|?\s*:?-+/.test(lines[i + 1])) {
      const row = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const head = row(l); i += 2; const body = [];
      while (i < lines.length && /^\|/.test(lines[i])) body.push(row(lines[i++]));
      html += `<table class="t"><thead><tr>${head.map(c => `<th>${mdInline(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${mdInline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; continue;
    }
    if (!l.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*([-*+]|\d+[.)])\s+|\|)/.test(lines[i])) buf.push(lines[i++]);
    if (!buf.length) buf.push(lines[i++]);
    html += `<p>${buf.map(mdInline).join('<br>')}</p>`;
  }
  return html;
}
function htmlToMarkdown(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,iframe,object').forEach(n => n.remove());
  const walk = (n, ctx = {}) => {
    if (n.nodeType === 3) return n.textContent.replace(/\s+/g, ' ');
    if (n.nodeType !== 1) return '';
    const kids = () => [...n.childNodes].map(c => walk(c, ctx)).join('');
    const t = n.tagName.toLowerCase();
    if (/^h[1-6]$/.test(t)) return '\n\n' + '#'.repeat(+t[1]) + ' ' + kids().trim() + '\n\n';
    switch (t) {
      case 'p': case 'div': case 'section': case 'article': return '\n\n' + kids().trim() + '\n\n';
      case 'br': return '  \n';
      case 'strong': case 'b': return '**' + kids() + '**';
      case 'em': case 'i': return '_' + kids() + '_';
      case 'del': case 's': return '~~' + kids() + '~~';
      case 'code': return n.parentElement?.tagName === 'PRE' ? n.textContent : '`' + n.textContent + '`';
      case 'pre': return '\n\n```\n' + n.textContent.replace(/\n$/, '') + '\n```\n\n';
      case 'a': return `[${kids()}](${n.getAttribute('href') || ''})`;
      case 'img': return `![${n.getAttribute('alt') || ''}](${n.getAttribute('src') || ''})`;
      case 'hr': return '\n\n---\n\n';
      case 'blockquote': return '\n\n' + kids().trim().split('\n').map(x => '> ' + x).join('\n') + '\n\n';
      case 'ul': case 'ol': return '\n\n' + [...n.children].map((li, i) => (t === 'ol' ? (i + 1) + '. ' : '- ') + walk(li).trim()).join('\n') + '\n\n';
      default: return kids();
    }
  };
  return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim();
}

Kit.add({
  id: 'markdown-editor', cat: 'text', icon: '📝', name: 'Markdown Editor',
  desc: 'Write Markdown with a live, sanitized preview; export HTML',
  render(root) {
    const saved = localStorage.getItem('pk-md');
    const ta = textarea({ value: saved ?? '# Hello Markdown\n\nWrite **bold**, _italic_, `code` and [links](https://example.com).\n\n- Lists\n- [x] Tasks\n\n> Quotes\n\n| Col | Value |\n|---|---|\n| a | 1 |\n\n```\ncode blocks\n```', style: { minHeight: '420px' } });
    const pv = h('div', { class: 'md-preview' });
    const go = () => { pv.innerHTML = mdPreview(ta.value); localStorage.setItem('pk-md', ta.value); };
    ta.addEventListener('input', debounce(go, 60));
    root.append(h('div', { class: 'panel stack' },
      h('div', { class: 'row' }, copyBtn(() => markdown(ta.value), 'Copy HTML'), copyBtn(() => ta.value, 'Copy Markdown'),
        h('button', { class: 'btn sm', onclick: () => download(ta.value, 'document.md', 'text/markdown') }, 'Download .md'),
        h('button', { class: 'btn sm', onclick: () => download(`<!DOCTYPE html><meta charset="utf-8"><title>Document</title><body style="font-family:sans-serif;max-width:760px;margin:40px auto;line-height:1.6">${markdown(ta.value)}</body>`, 'document.html', 'text/html') }, 'Download .html'),
        h('button', { class: 'btn sm', onclick: () => { const w = window.open('', '_blank'); w.document.write(`<!DOCTYPE html><meta charset="utf-8"><title>Print</title><body style="font-family:sans-serif;max-width:760px;margin:40px auto;line-height:1.6">${mdPreview(ta.value)}`); w.document.close(); w.focus(); w.print(); } }, 'Print / PDF')),
      h('div', { class: 'cols' }, ta, pv)));
    go();
  }
});

Kit.add({
  id: 'markdown-html', cat: 'text', icon: '⇄', name: 'Markdown ⇄ HTML',
  desc: 'Convert Markdown to clean HTML, or HTML back to Markdown',
  render(root) {
    const dir = select([['m2h', 'Markdown → HTML'], ['h2m', 'HTML → Markdown']], 'm2h');
    textTool(root, { sample: '## Title\n\nSome **bold** text and a [link](https://example.com).\n\n1. One\n2. Two', controls: [field('Direction', dir)],
      run: s => dir.value === 'm2h' ? markdown(s) : htmlToMarkdown(s) });
  }
});

/* Unicode "fancy" text */
function mathMap(upper, lower, digits, ex = {}) {
  return ch => {
    if (ex[ch]) return ex[ch];
    const c = ch.charCodeAt(0);
    if (upper && c >= 65 && c <= 90) return String.fromCodePoint(upper + c - 65);
    if (lower && c >= 97 && c <= 122) return String.fromCodePoint(lower + c - 97);
    if (digits && c >= 48 && c <= 57) return String.fromCodePoint(digits + c - 48);
    return ch;
  };
}
const SMALLCAPS = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ';
const FLIP = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', A: '∀', B: 'ᗺ', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I', J: 'ſ', K: 'ꓘ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z', '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '0': '0', '.': '˙', ',': "'", "'": ',', '"': '„', '?': '¿', '!': '¡', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', '_': '‾' };
const FANCY = {
  'Bold': mathMap(0x1D400, 0x1D41A, 0x1D7CE),
  'Italic': mathMap(0x1D434, 0x1D44E, 0, { h: 'ℎ' }),
  'Bold Italic': mathMap(0x1D468, 0x1D482),
  'Script': mathMap(0x1D49C, 0x1D4B6, 0, { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' }),
  'Bold Script': mathMap(0x1D4D0, 0x1D4EA),
  'Fraktur': mathMap(0x1D504, 0x1D51E, 0, { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' }),
  'Bold Fraktur': mathMap(0x1D56C, 0x1D586),
  'Double-struck': mathMap(0x1D538, 0x1D552, 0x1D7D8, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }),
  'Sans Bold': mathMap(0x1D5D4, 0x1D5EE, 0x1D7EC),
  'Sans Italic': mathMap(0x1D608, 0x1D622),
  'Monospace': mathMap(0x1D670, 0x1D68A, 0x1D7F6),
  'Circled': mathMap(0x24B6, 0x24D0, 0, { '0': '⓪', '1': '①', '2': '②', '3': '③', '4': '④', '5': '⑤', '6': '⑥', '7': '⑦', '8': '⑧', '9': '⑨' }),
  'Squared': mathMap(0x1F130, 0x1F130 - 32 + 32, 0),
  'Negative Circled': mathMap(0x1F150, 0, 0),
  'Fullwidth': ch => ch === ' ' ? '　' : (ch.charCodeAt(0) >= 33 && ch.charCodeAt(0) <= 126 ? String.fromCharCode(ch.charCodeAt(0) + 0xFEE0) : ch),
  'Small Caps': ch => /[a-z]/.test(ch) ? SMALLCAPS[ch.charCodeAt(0) - 97] : ch,
};
const FANCY_WHOLE = {
  'Upside Down': s => [...s].reverse().map(c => FLIP[c] || c).join(''),
  'Strikethrough': s => [...s].map(c => c + '\u0336').join(''),
  'Underline': s => [...s].map(c => c + '\u0332').join(''),
  'Slashed': s => [...s].map(c => c + '\u0338').join(''),
  'Spaced': s => [...s].join(' '),
};
Kit.add({
  id: 'fancy-text', cat: 'text', icon: '𝒜', name: 'Fancy Text Generator',
  desc: 'Bold, italic, script, bubble, upside-down Unicode text that pastes anywhere',
  render(root) {
    const ta = input({ value: 'Pocket Toolkit 2026', style: { width: '100%', fontSize: '16px' } });
    const list = h('div', { class: 'list-items' });
    const go = () => {
      const s = ta.value;
      const items = [
        ...Object.entries(FANCY).map(([n, f]) => [n, [...(n === 'Squared' || n === 'Negative Circled' ? s.toUpperCase() : s)].map(f).join('')]),
        ...Object.entries(FANCY_WHOLE).map(([n, f]) => [n, f(s)]),
      ];
      list.replaceChildren(...items.map(([n, v]) => h('div', {}, h('div', {}, h('div', { class: 'muted' }, n), h('div', { style: { fontSize: '17px', wordBreak: 'break-all' } }, v)), copyBtn(() => v))));
    };
    ta.addEventListener('input', go);
    const back = textarea({ placeholder: 'Paste 𝐟𝐚𝐧𝐜𝐲 text here to turn it back into plain letters', style: { minHeight: '70px' } });
    const plain = h('div', { class: 'mono' });
    back.addEventListener('input', () => { plain.textContent = back.value.normalize('NFKC').replace(/[\u0332\u0336\u0338]/g, ''); });
    root.append(h('div', { class: 'panel stack' }, field('Your text', ta), list),
      h('div', { class: 'panel stack', style: { marginTop: '14px' } }, h('b', {}, 'Fancy → plain text'), back, plain));
    go();
  }
});

Kit.add({
  id: 'slug-generator', cat: 'text', icon: '🔗', name: 'Slug Generator',
  desc: 'Turn titles into clean URL slugs',
  render(root) {
    const sep = select([['-', 'Hyphen -'], ['_', 'Underscore _'], ['.', 'Dot .']], '-'), lower = check('Lowercase', true), max = num(80, { min: 0 });
    textTool(root, {
      sample: 'Ça va? 10 Tips & Tricks for Écrire Better URLs!\nAnother Title — With Dashes', controls: [field('Separator', sep), lower, field('Max length (0 = none)', max)],
      run: s => s.split('\n').map(l => {
        let r = l.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^A-Za-z0-9]+/g, sep.value).replace(new RegExp(`^\\${sep.value}+|\\${sep.value}+$`, 'g'), '');
        if (lower.checked) r = r.toLowerCase();
        if (+max.value > 0) r = r.slice(0, +max.value).replace(new RegExp(`\\${sep.value}+$`), '');
        return r;
      }).join('\n')
    });
  }
});
