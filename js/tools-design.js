/* Design tools + color math */
const Color = {
  parse(s) {
    s = s.trim().toLowerCase();
    let m;
    if ((m = s.match(/^#?([0-9a-f]{3,8})$/))) {
      let x = m[1]; if (x.length <= 4) x = [...x].map(c => c + c).join('');
      if (x.length !== 6 && x.length !== 8) return null;
      return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16), a: x.length === 8 ? parseInt(x.slice(6), 16) / 255 : 1 };
    }
    if ((m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/))) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] ? (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]) : 1 };
    if ((m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/))) return { ...Color.hslToRgb(+m[1], +m[2], +m[3]), a: m[4] ? (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]) : 1 };
    const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#010203'; c.fillStyle = s;
    if (c.fillStyle !== '#010203' || s === '#010203') return Color.parse(c.fillStyle);
    return null;
  },
  hex: ({ r, g, b }) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''),
  rgbToHsl({ r, g, b }) {
    r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let hh = 0, s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; }
    return { h: hh, s: s * 100, l: l * 100 };
  },
  hslToRgb(hh, s, l) {
    s /= 100; l /= 100; const k = n => (n + hh / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
  },
  rgbToHsv({ r, g, b }) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); const hh = d === 0 ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: hh * 60, s: mx ? d / mx * 100 : 0, v: mx * 100 }; },
  lum({ r, g, b }) { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); },
  contrast(a, b) { const [x, y] = [Color.lum(a), Color.lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); },
  mix(a, b, t) { return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t }; },
  fromHsl: (hh, s, l) => Color.hex(Color.hslToRgb(((hh % 360) + 360) % 360, Math.max(0, Math.min(100, s)), Math.max(0, Math.min(100, l)))),
};
function swatch(hex, label) {
  return h('div', { class: 'swatch', title: 'Click to copy', onclick: () => copyText(hex) }, h('div', { style: { background: hex } }), h('span', {}, label ? h('div', { class: 'muted' }, label) : null, hex));
}

Kit.add({
  id: 'color-picker', cat: 'design', icon: '🎯', name: 'Color Picker & Converter',
  desc: 'Pick a color and convert between HEX, RGB, HSL, HSV and CMYK',
  render(root) {
    const pick = input({ type: 'color', value: '#5b4bdb', style: { width: '80px', height: '60px' } });
    const txt = input({ value: '#5b4bdb', style: { width: '260px', fontFamily: 'var(--mono)', fontSize: '15px' } });
    const big = h('div', { style: { height: '90px', borderRadius: '10px', border: '1px solid var(--line)' } });
    const kv = h('div', { class: 'kv' }), sh = h('div', { class: 'swatches' }), err = h('div', { class: 'err' });
    const show = c => {
      const hex = Color.hex(c), hsl = Color.rgbToHsl(c), hsv = Color.rgbToHsv(c), k = 1 - Math.max(c.r, c.g, c.b) / 255;
      const cmyk = k === 1 ? [0, 0, 0, 100] : [(1 - c.r / 255 - k) / (1 - k), (1 - c.g / 255 - k) / (1 - k), (1 - c.b / 255 - k) / (1 - k), k].map(v => Math.round(v * 100));
      big.style.background = hex; pick.value = hex;
      const rows = [['HEX', hex.toUpperCase()], ['RGB', `rgb(${c.r}, ${c.g}, ${c.b})`], ['HSL', `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`], ['HSV', `hsv(${Math.round(hsv.h)}, ${Math.round(hsv.s)}%, ${Math.round(hsv.v)}%)`], ['CMYK', `cmyk(${cmyk.join('%, ')}%)`], ['Integer', (c.r << 16 | c.g << 8 | c.b).toString()], ['Contrast on white', Color.contrast(c, { r: 255, g: 255, b: 255 }).toFixed(2) + ':1'], ['Contrast on black', Color.contrast(c, { r: 0, g: 0, b: 0 }).toFixed(2) + ':1']];
      kv.replaceChildren(...rows.flatMap(([k, v]) => [h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), copyBtn(v)]));
      sh.replaceChildren(...[95, 85, 75, 65, 55, 45, 35, 25, 15, 8].map((l, i) => swatch(Color.fromHsl(hsl.h, hsl.s, l), String(i ? i * 100 : 50))));
    };
    pick.addEventListener('input', () => { txt.value = pick.value; err.textContent = ''; show(Color.parse(pick.value)); });
    txt.addEventListener('input', () => { const c = Color.parse(txt.value); err.textContent = c ? '' : 'Unrecognized color (try #hex, rgb(), hsl() or a CSS name)'; if (c) show(c); });
    const eye = window.EyeDropper ? h('button', { class: 'btn', onclick: async () => { try { const r = await new EyeDropper().open(); txt.value = r.sRGBHex; txt.dispatchEvent(new Event('input')); } catch { } } }, '💧 Pick from screen') : null;
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, pick, field('Any CSS color', txt), eye), err, big, kv, h('div', { class: 'out-head' }, 'Shades (click to copy)'), sh));
    show(Color.parse('#5b4bdb'));
  }
});

Kit.add({
  id: 'palette-generator', cat: 'design', icon: '🎨', name: 'Palette Generator',
  desc: 'Color harmonies, tints, shades and a full 50–950 scale',
  render(root) {
    const base = input({ type: 'color', value: '#e0644b' });
    const out = h('div', { class: 'stack' }), css = outputBox('CSS variables', 160);
    const go = () => {
      const c = Color.parse(base.value), { h: hh, s, l } = Color.rgbToHsl(c);
      const H = {
        Complementary: [0, 180], Analogous: [-30, 0, 30], Triadic: [0, 120, 240], 'Split complementary': [0, 150, 210], Tetradic: [0, 90, 180, 270],
      };
      const scale = [[50, 97], [100, 93], [200, 85], [300, 74], [400, 62], [500, l], [600, l * .82], [700, l * .66], [800, l * .5], [900, l * .36], [950, l * .22]];
      out.replaceChildren(
        ...Object.entries(H).map(([n, offs]) => h('div', {}, h('div', { class: 'out-head' }, n), h('div', { class: 'swatches' }, offs.map(o => swatch(Color.fromHsl(hh + o, s, l)))))),
        h('div', {}, h('div', { class: 'out-head' }, 'Monochrome'), h('div', { class: 'swatches' }, [-30, -15, 0, 15, 30].map(d => swatch(Color.fromHsl(hh, s, l + d))))),
        h('div', {}, h('div', { class: 'out-head' }, 'Scale'), h('div', { class: 'swatches' }, scale.map(([k, L]) => swatch(Color.fromHsl(hh, s * (k < 500 ? .9 : 1), L), k)))));
      css.value = ':root {\n' + scale.map(([k, L]) => `  --color-${k}: ${Color.fromHsl(hh, s * (k < 500 ? .9 : 1), L)};`).join('\n') + '\n}';
    };
    base.addEventListener('input', go);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Base color', base), h('button', { class: 'btn', onclick: () => { base.value = Color.fromHsl(randInt(360), 50 + randInt(40), 40 + randInt(25)); go(); } }, '🎲 Random')), out, css)); go();
  }
});

Kit.add({
  id: 'contrast-checker', cat: 'design', icon: '◑', name: 'Contrast Checker',
  desc: 'WCAG 2 contrast ratio for text and UI elements',
  render(root) {
    const fg = input({ type: 'color', value: '#2b2b2b' }), bg = input({ type: 'color', value: '#f4d35e' });
    const fgT = input({ value: '#2b2b2b', style: { width: '110px', fontFamily: 'var(--mono)' } }), bgT = input({ value: '#f4d35e', style: { width: '110px', fontFamily: 'var(--mono)' } });
    const ratio = h('div', { class: 'big-code' }), res = h('div', { class: 'stack' }), prev = h('div', { style: { padding: '24px', borderRadius: '10px' } });
    const go = () => {
      const a = Color.parse(fgT.value), b = Color.parse(bgT.value); if (!a || !b) return;
      const r = Color.contrast(a, b); ratio.textContent = r.toFixed(2) + ':1';
      prev.style.color = Color.hex(a); prev.style.background = Color.hex(b);
      prev.replaceChildren(h('div', { style: { fontSize: '28px', fontWeight: 700 } }, 'Large heading text'), h('div', { style: { fontSize: '15px' } }, 'Normal body text should be easy to read for everyone.'), h('button', { style: { marginTop: '10px', border: '2px solid ' + Color.hex(a), background: 'transparent', color: Color.hex(a), padding: '6px 14px', borderRadius: '6px' } }, 'Button'));
      const t = [['Normal text AA', 4.5], ['Normal text AAA', 7], ['Large text AA', 3], ['Large text AAA', 4.5], ['UI components AA', 3]];
      res.replaceChildren(h('div', { class: 'row' }, t.map(([n, m]) => h('span', { class: 'pill ' + (r >= m ? 'pass' : 'fail') }, `${r >= m ? '✓' : '✗'} ${n} (${m}:1)`))));
    };
    const bind = (p, t) => { p.addEventListener('input', () => { t.value = p.value; go(); }); t.addEventListener('input', () => { const c = Color.parse(t.value); if (c) p.value = Color.hex(c); go(); }); };
    bind(fg, fgT); bind(bg, bgT);
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'row' }, field('Text', h('div', { class: 'row' }, fg, fgT)), field('Background', h('div', { class: 'row' }, bg, bgT)),
      h('button', { class: 'btn', onclick: () => { [fgT.value, bgT.value] = [bgT.value, fgT.value]; fg.value = fgT.value; bg.value = bgT.value; go(); } }, '⇄ Swap')), ratio, res, prev)); go();
  }
});

Kit.add({
  id: 'gradient-generator', cat: 'design', icon: '🌈', name: 'Gradient Generator',
  desc: 'Linear, radial and conic CSS gradients with editable stops',
  render(root) {
    const type = select(['linear', 'radial', 'conic'], 'linear'), angle = input({ type: 'range', min: 0, max: 360, value: 135 });
    let stops = [['#ff7a59', 0], ['#7c4dff', 100]];
    const stopsBox = h('div', { class: 'stack' }), prev = h('div', { style: { height: '220px', borderRadius: '12px', border: '1px solid var(--line)' } }), css = outputBox('CSS', 70);
    const go = () => {
      const st = [...stops].sort((a, b) => a[1] - b[1]).map(([c, p]) => `${c} ${p}%`).join(', ');
      const g = type.value === 'linear' ? `linear-gradient(${angle.value}deg, ${st})` : type.value === 'radial' ? `radial-gradient(circle at center, ${st})` : `conic-gradient(from ${angle.value}deg at center, ${st})`;
      prev.style.background = g; css.value = `background: ${g};`;
    };
    const drawStops = () => {
      stopsBox.replaceChildren(...stops.map((s, i) => h('div', { class: 'row', style: { alignItems: 'center' } },
        h('input', { type: 'color', value: s[0], oninput: e => { s[0] = e.target.value; go(); } }),
        h('input', { type: 'range', min: 0, max: 100, value: s[1], style: { flex: 1 }, oninput: e => { s[1] = +e.target.value; go(); } }),
        stops.length > 2 ? h('button', { class: 'btn sm', onclick: () => { stops.splice(i, 1); drawStops(); } }, '✕') : null)),
        h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { stops.push([Color.fromHsl(randInt(360), 70, 60), 50]); drawStops(); } }, '+ Add stop'),
          h('button', { class: 'btn sm', onclick: () => { stops = stops.map(([c, p]) => [Color.fromHsl(randInt(360), 60 + randInt(30), 50 + randInt(20)), p]); drawStops(); } }, '🎲 Random colors')));
      go();
    };
    type.addEventListener('change', go); angle.addEventListener('input', go);
    root.append(h('div', { class: 'panel stack' }, prev, h('div', { class: 'row' }, field('Type', type), field('Angle', angle)), stopsBox, css)); drawStops();
  }
});

Kit.add({
  id: 'shadow-generator', cat: 'design', icon: '🌫️', name: 'Box Shadow Generator',
  desc: 'Layered CSS box-shadows with live preview',
  render(root) {
    const P = { x: [0, -50, 50], y: [12, -50, 50], blur: [32, 0, 100], spread: [-6, -50, 50], opacity: [22, 0, 100], radius: [14, 0, 80] };
    const ctl = {}; for (const [k, [v, mn, mx]] of Object.entries(P)) ctl[k] = input({ type: 'range', min: mn, max: mx, value: v });
    const color = input({ type: 'color', value: '#1a1a40' }), inset = check('Inset'), layered = check('Smooth layered shadow', true);
    const box = h('div', { style: { width: '200px', height: '140px', background: '#fff', margin: '40px auto' } });
    const stage = h('div', { style: { background: '#eef0f4', borderRadius: '12px', padding: '30px' } }, box), css = outputBox('CSS', 90);
    const go = () => {
      const c = Color.parse(color.value), v = k => +ctl[k].value, a = v('opacity') / 100, rgba = al => `rgba(${c.r}, ${c.g}, ${c.b}, ${al.toFixed(3)})`, ins = inset.checked ? 'inset ' : '';
      const sh = layered.checked ? [1, 2, 4, 8, 16].map((m, i, arr) => `${ins}${(v('x') * m / 16).toFixed(1)}px ${(v('y') * m / 16).toFixed(1)}px ${(v('blur') * m / 16).toFixed(1)}px ${(v('spread') * m / 16).toFixed(1)}px ${rgba(a / arr.length * 1.6)}`).join(',\n    ')
        : `${ins}${v('x')}px ${v('y')}px ${v('blur')}px ${v('spread')}px ${rgba(a)}`;
      box.style.boxShadow = sh; box.style.borderRadius = v('radius') + 'px';
      css.value = `box-shadow: ${sh};\nborder-radius: ${v('radius')}px;`;
    };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'cols' }, stage, h('div', { class: 'stack' }, Object.keys(P).map(k => field(k[0].toUpperCase() + k.slice(1), ctl[k])), h('div', { class: 'row' }, field('Color', color), inset, layered))), css));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'border-radius', cat: 'design', icon: '▢', name: 'Border Radius Generator',
  desc: 'Per-corner border-radius CSS, including organic blob shapes',
  render(root) {
    const corners = ['Top left', 'Top right', 'Bottom right', 'Bottom left'].map((n, i) => [n, input({ type: 'range', min: 0, max: 100, value: [30, 70, 30, 70][i] })]);
    const unit = select([['%', '%'], ['px', 'px']], '%');
    const box = h('div', { style: { width: '220px', height: '220px', margin: '20px auto', background: 'linear-gradient(135deg,#ff7a59,#7c4dff)' } }), css = outputBox('CSS', 60);
    const go = () => { const v = corners.map(([, el]) => el.value + unit.value).join(' '); box.style.borderRadius = v; css.value = `border-radius: ${v};`; };
    root.append(h('div', { class: 'panel stack' }, h('div', { class: 'cols' }, box, h('div', { class: 'stack' }, corners.map(([n, el]) => field(n, el)), field('Unit', unit),
      h('button', { class: 'btn', onclick: () => { corners.forEach(([, el]) => el.value = 20 + randInt(70)); go(); } }, '🎲 Random blob'))), css));
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
});

Kit.add({
  id: 'css-units', cat: 'design', icon: '📏', name: 'px ⇄ rem / em & clamp()',
  desc: 'Convert pixel values to rem and build fluid clamp() sizes',
  render(root) {
    const basePx = num(16, { width: '80px' }), px = num(24), rem = num(1.5);
    const minS = num(16), maxS = num(32), minV = num(375), maxV = num(1440), out = outputBox('clamp()', 60);
    px.addEventListener('input', () => { rem.value = +(px.value / basePx.value).toFixed(4); });
    rem.addEventListener('input', () => { px.value = +(rem.value * basePx.value).toFixed(2); });
    basePx.addEventListener('input', () => px.dispatchEvent(new Event('input')));
    const go = () => {
      const b = +basePx.value, slope = (maxS.value - minS.value) / (maxV.value - minV.value), inter = minS.value - slope * minV.value;
      out.value = `font-size: clamp(${+(minS.value / b).toFixed(4)}rem, ${+(inter / b).toFixed(4)}rem + ${+(slope * 100).toFixed(4)}vw, ${+(maxS.value / b).toFixed(4)}rem);`;
    };
    [minS, maxS, minV, maxV, basePx].forEach(e => e.addEventListener('input', go));
    root.append(h('div', { class: 'panel stack' }, h('b', {}, 'px ⇄ rem'), h('div', { class: 'row' }, field('Root font size (px)', basePx), field('Pixels', px), field('rem / em', rem)),
      h('b', {}, 'Fluid clamp()'), h('div', { class: 'row' }, field('Min size (px)', minS), field('Max size (px)', maxS), field('Min viewport (px)', minV), field('Max viewport (px)', maxV)), out)); go();
  }
});
