/*
 * Translates the English text inside tools (labels, buttons, options, hints, toasts)
 * using per-language dictionaries in I18N_UI[lang] = { "English": "Traduction" }.
 * Works on the live DOM, so tools need no changes: a MutationObserver translates
 * text as tools create or update it. User content and code areas are skipped.
 */
const I18N_UI = {};
const UITr = (() => {
  const SKIP = 'textarea,pre,code,.mono,[contenteditable],script,style,svg,.big-code,.md-preview,.no-tr';
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const dict = () => (Lang.code === 'en' ? null : I18N_UI[Lang.code]) || null;

  /* Splits "⬇ Download:" into prefix "⬇ ", core "Download", suffix ":" and looks up the core. */
  function trStr(s, d) {
    if (!s || !/[A-Za-z]{2}/.test(s)) return null;
    const m = s.match(/^([^A-Za-z]*)([\s\S]*?)([\s:.…,(]*)$/);
    const core = m[2].replace(/\s+/g, ' ');
    if (d[core] != null) return m[1] + d[core] + m[3];
    const par = core.match(/^(.*?[A-Za-z].*?)(\s*\([^()]*\)|\s+%|\s+#)$/);
    if (par && d[par[1]] != null) return m[1] + d[par[1]] + par[2] + m[3];
    const of = s.match(/^(\D*\d[\d,.\s]*) of (\d[\d,.]*)(\s[\s\S]*)?$/);
    if (of && d['of']) return of[1].trimEnd() + ' ' + d['of'] + ' ' + of[2] + (of[3] ? (trStr(of[3], d) ?? of[3]) : '');
    if (/\s·\s/.test(s)) {
      let changed = false;
      const out = s.split(/(\s·\s)/).map((p, i) => { if (i % 2) return p; const r = trStr(p, d); if (r != null) { changed = true; return r; } return p; }).join('');
      return changed ? out : null;
    }
    return null;
  }
  const skipped = el => !el || el.closest(SKIP);

  function text(n, d) {
    if (n.__tr === n.nodeValue) return;            // our own last write
    n.__en = n.nodeValue;
    if (!d || skipped(n.parentElement)) return;
    const r = trStr(n.__en, d);
    if (r != null && r !== n.nodeValue) { n.__tr = r; n.nodeValue = r; }
  }
  function attrs(el, d) {
    el.__enA = el.__enA || {}; el.__trA = el.__trA || {};
    for (const a of ATTRS) {
      const v = el.getAttribute(a); if (v == null) continue;
      if (el.__trA[a] === v) continue;
      el.__enA[a] = v;
      if (!d || el.closest(SKIP.replace('textarea,', ''))) continue;
      const r = trStr(v, d);
      if (r != null && r !== v) { el.__trA[a] = r; el.setAttribute(a, r); }
    }
  }
  function walk(root, d) {
    if (root.nodeType === 3) return text(root, d);
    if (root.nodeType !== 1) return;
    if (root.matches && root.matches('script,style')) return;
    attrs(root, d); root.querySelectorAll?.('[placeholder],[title],[aria-label]').forEach(e => attrs(e, d));
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) text(n, d);
  }
  /* Puts English back everywhere, then translates again with the current language. */
  function refresh() {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.__en != null && n.__tr === n.nodeValue) { n.nodeValue = n.__en; n.__tr = undefined; }
    document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el => { for (const a in el.__enA || {}) if (el.__trA?.[a] === el.getAttribute(a)) { el.setAttribute(a, el.__enA[a]); el.__trA[a] = undefined; } });
    walk(document.body, dict());
  }
  function start() {
    walk(document.body, dict());
    new MutationObserver(ms => {
      const d = dict(); if (!d) return;
      for (const m of ms) {
        if (m.type === 'characterData') text(m.target, d);
        else if (m.type === 'attributes') attrs(m.target, d);
        else m.addedNodes.forEach(n => walk(n, d));
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  return { start, refresh, trStr: s => { const d = dict(); return d ? trStr(s, d) ?? s : s; } };
})();
