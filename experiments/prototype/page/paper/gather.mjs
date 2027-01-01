// What is written on a sheet, and where: the browser lays the words out, this reads off every word, rule and stroke for
// the inkwell.
// What it is written with comes from the style sheet: --how (pen, print, type, pencil, none), --dye (an ink of
// inkwell.mjs), --rule-dye for borders, --wear (0 to 1), --lines (heights of extra rules across a cell).
import { dice, hash } from './stock.mjs';
// Sizes for screens with few dots and for low windows, laid over paper.css before anything is measured
try {
  const r = await fetch(new URL('./legible.css', import.meta.url));
  if (!r.ok) throw Error(r.status);
  const s = new CSSStyleSheet();
  s.replaceSync(await r.text());
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
} catch (e) {
  console.warn('legible.css is missing: ' + e.message);
}
const OURS = '.stock, .gloss, .ink, div.chart',
  px = s => parseFloat(s) || 0,
  r1 = v => Math.round(v * 10) / 10;

export function gather(el) {
  const home = el.getBoundingClientRect(),
    runs = [],
    ox = home.left,
    oy = home.top,
    styles = new Map(),
    range = document.createRange(),
    r = dice('pen' + el.dataset.paper);
  const style = e => {
    let s = styles.get(e);
    if (s) return s;
    const c = getComputedStyle(e),
      v = k => c.getPropertyValue(k).trim();
    s = {
      c,
      how: v('--how') || 'print',
      dye: v('--dye') || 'soot',
      rule: v('--rule-dye') || 'grey',
      manner: v('--manner'),
      wear: v('--wear') === '' ? 1 : +v('--wear'),
      lines: v('--lines'),
      lean: +v('--lean') || 0,
      soft: +v('--soft') || 0,
      tilt: +v('--tilt') || 0,
      size: px(c.fontSize),
      font: `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`,
      ls: px(c.letterSpacing),
      caps: c.textTransform === 'uppercase',
      flat: !!e.closest('.slip, .go'),
      seen: c.display !== 'none',
    };
    styles.set(e, s);
    return s;
  };
  const word = (s, b, q, more) => {
    if (b.width > 0.5)
      runs.push({
        s: q.caps ? s.toUpperCase() : s,
        x: r1(b.left - ox),
        y: r1(b.top - oy),
        w: r1(b.width),
        h: r1(b.height),
        font: q.font,
        size: q.size,
        ls: q.ls,
        how: q.how,
        dye: q.dye,
        wear: q.wear,
        ...(q.manner && (q.how === 'pen' || q.how === 'pencil') ? { manner: q.manner } : {}),
        ...(q.flat ? { flat: 1 } : {}),
        ...(q.lean ? { lean: q.lean } : {}),
        ...(q.soft ? { soft: q.soft } : {}),
        ...(q.tilt ? { tilt: q.tilt } : {}),
        ...more,
      });
  };
  const under = [],
    walk = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        if (n.nodeType === 3)
          return n.parentElement.closest('svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        if (n.tagName !== 'svg' && n.closest('svg')) return NodeFilter.FILTER_REJECT;
        if (n.matches(OURS) || n.hasAttribute('data-paper') || n.hidden || n.tagName === 'STYLE')
          return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
  // The pen's ink runs from word to word: dark from the well, paler as it goes, dipped again at the end of a sentence
  // or a clause, or when it is dry
  let ink = 0,
    holds = 62 + r() * 24,
    was = '';
  const dip = s => {
    const ends = /[.;:?!]$/.test(was),
      pause = /,$/.test(was),
      u = ink / holds;
    if (u > 1 || (ends && u > 0.45) || (pause && u > 0.7)) {
      ink = 0;
      holds = 62 + r() * 24;
    }
    was = s;
    if (/[\d£]/.test(s) && u > 0.4) ink = holds * 0.22;
    const full = 1 - Math.min(1, (ink + s.length / 2) / holds) ** 1.3;
    ink += s.length + 0.6;
    return Math.round(full * 100) / 100;
  };
  let block = null;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.nodeType === 3) {
      if (!/\S/.test(n.data)) continue;
      const e = n.parentElement,
        q = style(e);
      if (q.how === 'none' || !q.seen) continue;
      const b0 = e.closest('p, td, h1, h2, h3, li, dt, dd, div');
      if (b0 !== block) {
        block = b0;
        was = '.';
      }
      const re = /\S+/g;
      let m;
      const mine = [];
      while ((m = re.exec(n.data))) {
        range.setStart(n, m.index);
        range.setEnd(n, m.index + m[0].length);
        const L = range.getClientRects();
        if (!L.length) continue;
        const at = runs.length;
        word(m[0], L[0], q, q.how === 'pen' ? { full: dip(m[0]) } : {});
        if (runs.length > at) {
          mine.push(runs[at]);
          if (q.how === 'pen' || q.how === 'pencil') runs[at].block = block;
        }
      }
      const mt = e.closest('.meant');
      if (mt) for (const q of mine) under.push(q);
      const turned = e.classList.contains('turnback');
      if (turned || e.classList.contains('corner')) {
        const q = mine[0];
        if (q) {
          runs.length -= mine.length;
          const x = document.createElement('canvas').getContext('2d');
          x.font = q.font;
          const W = x.measureText(q.s).width,
            b = e.getBoundingClientRect(),
            cx = b.left - ox + b.width * 0.335,
            cy = b.top - oy + b.height * (turned ? 0.335 : 0.665),
            c = Math.SQRT1_2,
            v = turned ? -1 : 1;
          let u = -W / 2;
          runs.push({
            ...q,
            at: [...q.s].map(ch => {
              const p = [ch, r1(cx + u * c + (turned ? 3 : -3)), r1(cy + v * u * c + 3), (v * Math.PI) / 4];
              u += x.measureText(ch).width;
              return p;
            }),
          });
        }
      }
      for (let i = 0; i < mine.length - 1; i++) if (mine[i + 1].y > mine[i].y + 4) mine[i].last = 1;
      if (e.classList.contains('slipped')) for (const q of mine) q.struck = 1;
      if (e.closest('.sign b')) for (const q of mine) q.full = 0.95;
      continue;
    }
    if (n.tagName === 'svg') {
      drawing(n);
      continue;
    }
    const q = style(n),
      c = q.c;
    if (!q.seen || c.visibility === 'collapse') continue;
    if (n.tagName === 'SELECT') {
      const b = n.getBoundingClientRect(),
        t = n.selectedOptions[0]?.text || '';
      if (b.width) {
        const lh = q.size * 1.25,
          top = b.top + (b.height - lh) / 2 - 0.5,
          x = document.createElement('canvas').getContext('2d');
        x.font = q.font;
        let u = b.left + px(c.paddingLeft) + px(c.borderLeftWidth),
          room = b.right - 18;
        for (const s of t.split(/\s+/)) {
          const w = x.measureText(s).width;
          if (u + w > room) break;
          word(s, { left: u, top, width: w, height: lh }, { ...q, flat: false });
          u += w + x.measureText(' ').width;
        }
        runs.push({
          path: 'M0 .6Q2.6 3 4.4 5.6Q6.4 2.6 9.4 0',
          fill: 0,
          wide: 1.3,
          x: r1(b.right - 13 - ox),
          y: r1(b.top + b.height / 2 - 3 - oy),
          w: 9,
          h: 6,
          k: 1,
          size: 12,
          how: 'pencil',
          dye: 'lead',
          box: [b.right - 14 - ox, b.top + b.height / 2 - 4 - oy, b.right - 2 - ox, b.top + b.height / 2 + 4 - oy].map(
            r1,
          ),
        });
      }
    }
    if (n.matches('.do, .card .go:not(.first)')) {
      const b = n.getBoundingClientRect();
      if (b.width) {
        const fs = q.size;
        runs.push({
          path: 'M0 4.2H3.4V11.4H0ZM4.4 4.6C6 3.6 7.4 2.6 8.6 1 10 .4 10.8 1.6 10.2 2.8L9.4 4.2H17.4C19 4.2 19 6.6 17.4 6.6H11.6C13 6.8 13 8.4 11.8 8.6 12.6 9 12.4 10.2 11.2 10.4 11.6 11 11.2 11.8 10.2 11.8H6.4L4.4 11Z',
          fill: 0,
          wide: 0.9,
          x: r1(b.left - ox - 24),
          y: r1(b.top - oy + fs * 0.22),
          w: 19,
          h: 13,
          k: Math.round((fs / 17) * 100) / 100,
          size: fs,
          how: 'print',
          dye: n.disabled ? 'grey' : 'soot',
          box: [b.left - ox - 24, b.top - oy, b.left - ox - 3, b.top - oy + fs * 1.2].map(r1),
        });
      }
    }
    // What the pencil has done to a printed form: a line through a term, a ring round a number, a tick in a box
    // Struck through, by them in ink or by us in pencil: a line along every line of the words
    if (n.dataset.strike) {
      const us = n.dataset.strike === 'us',
        q0 = style(n),
        rows = [];
      const R = document.createRange(),
        texts = document.createTreeWalker(
          n.classList.contains('clause') ? n.querySelector('.says') : n,
          NodeFilter.SHOW_TEXT,
        ),
        all = [];
      for (let t = texts.nextNode(); t; t = texts.nextNode())
        if (!n.classList.contains('clause') || !t.parentElement.closest('.over')) {
          R.selectNodeContents(t);
          all.push(...R.getClientRects());
        }
      for (const b of all) {
        if (b.width < 2) continue;
        const l = rows.find(l => Math.abs(l.y - (b.top + b.height / 2)) < 9);
        if (l) {
          l.x = Math.min(l.x, b.left);
          l.X = Math.max(l.X, b.right);
        } else rows.push({ x: b.left, X: b.right, y: b.top + b.height / 2 });
      }
      for (const l of rows) {
        const x = r1(l.x - ox - 3),
          X = r1(l.X - ox + 3),
          y = l.y - oy + 1 + (n.classList.contains('our') ? 2.6 : 0);
        runs.push({
          path: `M${x} ${r1(y + r() * 1.6)}Q${r1((x + X) / 2)} ${r1(y - 1.6 + r() * 3)} ${X} ${r1(y - r() * 1.8)}`,
          x: 0,
          y: 0,
          k: 1,
          fill: 0,
          wide: n.closest('.past') ? 0.95 : us ? 1.9 : 1.4,
          size: 15,
          how: us ? 'pencil' : 'pen',
          dye: us ? 'office' : getComputedStyle(n).getPropertyValue('--dye0').trim() || 'blueblack',
          box: [x, y - 5, X, y + 5].map(r1),
          over: 1,
        });
      }
    }
    if (n.classList.contains('caret')) {
      const b = n.getBoundingClientRect(),
        x = b.left - ox,
        y = b.top - oy;
      runs.push({
        path: `M${r1(x)} ${r1(y + 13)}L${r1(x + 6)} ${r1(y + 2)}L${r1(x + 11)} ${r1(y + 14)}`,
        x: 0,
        y: 0,
        k: 1,
        fill: 0,
        wide: 1.8,
        size: 15,
        how: 'pencil',
        dye: 'office',
        box: [x - 2, y, x + 13, y + 16].map(r1),
      });
    }
    if (n.matches('.struck .back, .choice.on, .unused .on, .adds.on')) {
      const b = n.getBoundingClientRect();
      if (b.width) {
        const x = b.left - ox,
          y = b.top - oy,
          W = b.width,
          H = b.height,
          how = n.matches('.back')
            ? [
                `M${r1(x - 4)} ${r1(y + H * 0.56 + r() * 2)}C${r1(x + W * 0.3)} ${r1(y + H * 0.4)} ${r1(x + W * 0.6)} ${r1(y + H * 0.68)} ${r1(x + W + 4)} ${r1(y + H * 0.46)}`,
                [x - 4, y + H * 0.3, x + W + 4, y + H * 0.8],
                1.7,
              ]
            : n.matches('.choice')
              ? [
                  `M${r1(x + W * 0.72)} ${r1(y - 2)}C${r1(x - W * 0.1)} ${r1(y - 5)} ${r1(x - W * 0.22)} ${r1(y + H + 3)} ${r1(x + W * 0.46)} ${r1(y + H + 2)}C${r1(x + W * 1.2)} ${r1(y + H + 1)} ${r1(x + W * 1.18)} ${r1(y - 1)} ${r1(x + W * 0.52)} ${r1(y - 3.4)}`,
                  [x - 5, y - 6, x + W + 6, y + H + 5],
                  1.5,
                ]
              : [
                  `M${r1(x + 1)} ${r1(y + 8)}L${r1(x + 5)} ${r1(y + 13)}L${r1(x + 14)} ${r1(y - 1)}`,
                  [x - 1, y - 3, x + 16, y + 15],
                  1.8,
                ];
        runs.push({
          path: how[0],
          x: 0,
          y: 0,
          k: 1,
          fill: 0,
          wide: how[2],
          size: 15,
          how: 'pencil',
          dye: 'lead',
          box: how[1].map(r1),
          late: 1,
        });
      }
    }
    if (n.matches('.pick.on, .tabs .on')) {
      const b = n.getBoundingClientRect();
      if (b.width) {
        const x = b.left - ox,
          y = b.top - oy,
          W = b.width,
          H = b.height;
        runs.push(
          n.matches('.pick')
            ? {
                path: `M${r1(x - 15)} ${r1(y + 13)}L${r1(x - 10)} ${r1(y + 19)}L${r1(x + 1)} ${r1(y + 3)}`,
                x: 0,
                y: 0,
                k: 1,
                fill: 0,
                wide: 1.9,
                size: 15,
                how: 'pencil',
                dye: 'office',
                box: [x - 17, y, x + 3, y + 22].map(r1),
              }
            : {
                path: `M${r1(x + 2)} ${r1(y + H - 3)}Q${r1(x + W / 2)} ${r1(y + H - 0.5)} ${r1(x + W - 2)} ${r1(y + H - 3.6)}M${r1(x + 5)} ${r1(y + H)}Q${r1(x + W / 2)} ${r1(y + H + 2.4)} ${r1(x + W - 6)} ${r1(y + H - 0.4)}`,
                x: 0,
                y: 0,
                k: 1,
                fill: 0,
                wide: 1.6,
                size: 15,
                how: 'pencil',
                dye: 'office',
                box: [x, y + H - 6, x + W, y + H + 4].map(r1),
              },
        );
      }
    }
    if (c.borderImageSource !== 'none') continue;
    const b = n.getBoundingClientRect();
    if (!b.width) continue;
    const x = b.left - ox,
      y = b.top - oy,
      line = (side, L) => {
        const w = px(c[`border${side}Width`]),
          st = c[`border${side}Style`];
        if (w && st !== 'none' && st !== 'hidden')
          runs.push({
            rule: L.map(r1),
            wide: Math.max(0.7, w),
            dots: st === 'dotted' ? 1 : 0,
            size: 14,
            how: 'print',
            dye: q.rule,
          });
      };
    line('Top', [x, y + 0.5, x + b.width, y + 0.5]);
    line('Bottom', [x, y + b.height - 0.5, x + b.width, y + b.height - 0.5]);
    line('Left', [x + 0.5, y, x + 0.5, y + b.height]);
    line('Right', [x + b.width - 0.5, y, x + b.width - 0.5, y + b.height]);
    if (q.lines)
      for (const v of q.lines.split(/\s+/))
        runs.push({ rule: [x, y + +v, x + b.width, y + +v].map(r1), wide: 1, size: 14, how: 'print', dye: 'soot' });
  }
  if (under.length) {
    const L = [];
    for (const q of under) {
      const l = L.at(-1);
      if (l && Math.abs(l.y - q.y) < q.size * 0.6) {
        l.X = Math.max(l.X, q.x + q.w);
        l.x = Math.min(l.x, q.x);
      } else L.push({ x: q.x, X: q.x + q.w, y: q.y, b: q.y + q.h * 0.86, h: q.h });
    }
    const p = { size: 15, how: 'pencil', dye: 'office', k: 1, x: 0, y: 0, fill: 0, wide: 1.5 };
    if (L.length < 3)
      for (const l of L)
        runs.push({
          ...p,
          path: `M${r1(l.x)} ${r1(l.b + r())}Q${r1((l.x + l.X) / 2)} ${r1(l.b + 1.6 + r() * 1.6)} ${r1(l.X)} ${r1(l.b - 0.6 + r())}`,
          box: [l.x, l.b - 4, l.X, l.b + 6].map(r1),
        });
    const x = Math.min(...L.map(l => l.x), 60) - 11,
      a = L[0].y + 3,
      b = L.at(-1).b;
    runs.push({
      ...p,
      wide: 1.7,
      path: `M${r1(x + 1)} ${r1(a)}Q${r1(x - 2.4)} ${r1((a + b) / 2)} ${r1(x + 0.6)} ${r1(b)}`,
      box: [x - 6, a, x + 6, b].map(r1),
    });
  }
  // Which line of its passage each written word is on, and how far along: a hand strays by the line
  {
    let li = 0,
      b = null,
      y = 0,
      x0 = 0;
    const width = new Map();
    for (const q of runs) {
      if (!q.s || !q.block) continue;
      const c = q.y + q.h / 2;
      if (q.block !== b || Math.abs(c - y) > q.size * 0.7) {
        li++;
        b = q.block;
        y = c;
        x0 = q.x;
      }
      q.li = li;
      q.u = r1(q.x - x0);
      const e = b.getBoundingClientRect();
      width.set(li, r1(e.right - ox - x0));
      q.lw = width.get(li);
    }
    for (const q of runs) delete q.block;
  }
  // Rows of a table with one rule between them say it twice; keep one
  const said = new Set(),
    all = runs.filter(q => {
      if (!q.rule) return true;
      const k = q.rule.map(v => Math.round(v / 1.6)).join();
      return said.has(k) ? false : said.add(k);
    });
  return { runs: all, key: hash(JSON.stringify(all)) };
  function drawing(svg) {
    // a flourish or a small chart: strokes, washes and lettering
    const q0 = style(svg);
    if (q0.how === 'none' || !q0.seen) return;
    for (const s of svg.querySelectorAll('path, line, polyline, polygon, circle, text')) {
      const q = style(s),
        m = s.getScreenCTM();
      if (!m || q.c.display === 'none' || q.how === 'none') continue;
      const b = s.getBoundingClientRect();
      if (s.tagName === 'text') {
        for (const t of [...s.childNodes].filter(n => n.nodeType === 3))
          for (const w of t.data.matchAll(/\S+/g)) {
            range.setStart(t, w.index);
            range.setEnd(t, w.index + w[0].length);
            const L = range.getClientRects()[0];
            if (L) word(w[0], L, { ...q, size: q.size * m.a, font: q.font.replace(/[\d.]+px/, q.size * m.a + 'px') });
          }
        continue;
      }
      const g = k => s.getAttribute(k),
        d =
          s.tagName === 'path'
            ? g('d')
            : s.tagName === 'line'
              ? `M${g('x1')} ${g('y1')}L${g('x2')} ${g('y2')}`
              : s.tagName === 'circle'
                ? `M${+g('cx') - +g('r')} ${g('cy')}a${g('r')} ${g('r')} 0 1 0 ${2 * g('r')} 0a${g('r')} ${g('r')} 0 1 0 ${-2 * g('r')} 0`
                : 'M' + g('points').trim().replace(/\s+/g, 'L') + (s.tagName === 'polygon' ? 'Z' : ''),
        fill = q.c.fill !== 'none' && s.tagName !== 'path' && s.tagName !== 'polyline' && s.tagName !== 'line';
      runs.push({
        path: d,
        fill: fill ? 1 : 0,
        x: r1(m.e - ox),
        y: r1(m.f - oy),
        k: Math.round(m.a * 1000) / 1000,
        box: [b.left - ox, b.top - oy, b.right - ox, b.bottom - oy].map(r1),
        wide: px(q.c.strokeWidth) || 1,
        dash: q.c.strokeDasharray === 'none' ? 0 : 1,
        size: q0.size,
        how: s.tagName === 'polygon' ? 'wash' : q.how,
        dye: q.dye,
        ...(q.how === 'pen' ? { full: 0.8 } : {}),
      });
    }
  }
}
