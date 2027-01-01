// Ink that belongs to its paper. The page says where every word and rule falls; here they are written into the sheet:
// shapes that never repeat, edges broken by the grain, ink that pools and starves, lines that follow the lie of the
// paper.
// Runs in the worker (or in the page, where there is none). Works at two dots a pixel whatever the screen, so a stroke
// has something to feather with, and is brought down to the screen's own dots at the end.
//   inking({ w, h, d, seed, runs, turn, folds: { h, v } in px, sun, worn, m }) -> canvas, m px of room all round
// run: { s, x, y, w, h: its box on the sheet, font, size, ls: letter spacing, how: 'pen' | 'print' | 'type' | 'pencil',
// dye, full: 0..1 how much ink the pen still holds, wear, flat }
//   or { at: [[char, x, y, angle], ...], font, size, ... } for lettering along a curve, or { rule: [x, y, X, Y], wide,
//   dots } for a line
import { dice, canvas, soft, tiles, hidden, M } from './stock.mjs';
const S = 2,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

// Each ink as it looks thin and as it looks where it has pooled
export const DYE = {
  blueblack: [
    [92, 88, 98],
    [28, 30, 50],
  ],
  iron: [
    [126, 90, 56],
    [42, 31, 22],
  ],
  violet: [
    [122, 94, 158],
    [60, 40, 98],
  ],
  brown: [
    [128, 88, 52],
    [62, 40, 23],
  ],
  black: [
    [86, 78, 72],
    [30, 27, 25],
  ],
  clerk: [
    [70, 64, 68],
    [30, 27, 32],
  ],
  soot: [
    [84, 70, 56],
    [30, 25, 20],
  ],
  faint: [
    [116, 100, 78],
    [74, 60, 42],
  ],
  red: [
    [176, 62, 44],
    [132, 30, 20],
  ],
  engraved: [
    [74, 50, 24],
    [24, 14, 6],
  ],
  worn: [
    [112, 90, 64],
    [56, 42, 29],
  ],
  paint: [
    [196, 176, 134],
    [226, 208, 168],
  ],
  green: [
    [74, 108, 84],
    [22, 58, 42],
  ],
  lead: [
    [78, 78, 84],
    [38, 38, 44],
  ],
  office: [
    [88, 120, 176],
    [40, 74, 138],
  ],
  blue: [
    [80, 120, 160],
    [30, 74, 122],
  ],
  pale: [
    [255, 246, 222],
    [250, 236, 206],
  ],
  ribbon: [
    [92, 84, 112],
    [38, 34, 56],
  ],
  grey: [
    [150, 136, 112],
    [112, 98, 76],
  ],
};
// warp: how far shapes stray, in ems. rough: how much the grain breaks an edge. thin: what a hairline keeps of the ink.
// pool, starve: more at the rim, less inside. skip: what the tooth of the paper leaves bare. bite: how deep type sinks
// in
const HOW = {
  pen: {
    warp: 0.056,
    wander: 0.085,
    rough: 0.26,
    gain: 1.26,
    thin: 0.56,
    pool: 0.24,
    speed: 0.42,
    starve: 0,
    skip: 0.3,
    bite: 0,
    top: 0.97,
    edge: 2.3,
    swell: 0.06,
  }, // as the user approved it (ink-pair-2.png): no stroke may break so that a letter is in doubt
  print: {
    warp: 0.008,
    wander: 0.008,
    rough: 0.28,
    gain: 1.22,
    thin: 0.8,
    pool: 0.16,
    starve: 0.2,
    skip: 0.26,
    speed: 0.34,
    bite: 0.27,
    top: 0.95,
  },
  cut: {
    warp: 0.012,
    wander: 0.016,
    rough: 0.52,
    gain: 1.24,
    thin: 0.6,
    pool: 0.2,
    starve: 0,
    skip: 0.8,
    speed: 0.75,
    bite: 0.95,
    top: 0.95,
    edge: 1.75,
  }, // cut with a graver and filled with black wax, some of it gone: a hair of light on the lower lip
  painted: {
    warp: 0.014,
    wander: 0.014,
    rough: 0.55,
    gain: 1.24,
    thin: 0.74,
    pool: 0,
    starve: 0.1,
    skip: 0.85,
    speed: 0.55,
    bite: 0,
    top: 0.9,
    edge: 1.7,
  },
  type: {
    speed: 0.3,
    warp: 0.012,
    wander: 0.012,
    rough: 0.28,
    gain: 1.35,
    thin: 0.84,
    pool: 0.05,
    starve: 0.1,
    skip: 0.34,
    bite: 0,
    top: 0.93,
  },
  pencil: {
    speed: 0.2,
    warp: 0.034,
    wander: 0.04,
    rough: 0.32,
    gain: 1.27,
    thin: 0.8,
    pool: 0,
    starve: 0,
    skip: 0.4,
    bite: 0,
    top: 0.92,
    edge: 2.2,
    swell: 0.02,
  },
};
// On a screen with few dots (under two to a pixel) a hairline is lost twice: the paper's edge cuts it off, and scaling
// down pales what is left. There the pen presses harder: every letter gets a fine outline (fat, in page pixels),
// hairlines keep their ink, and the grain takes less.
// At two dots nothing here applies, and the ink is what it always was.
const FAT = { print: 0.25, pen: 0.24, pencil: 0.32, type: 0.1, cut: 0.16, painted: 0.16 },
  toward = (a, b, t) => a + (b - a) * t;
const firmer = few =>
  Object.fromEntries(
    Object.entries(HOW).map(([n, k]) => [
      n,
      {
        ...k,
        fat: FAT[n] * few,
        thin: toward(k.thin, 0.98, 0.85 * few),
        rough: k.rough * (1 - 0.25 * few),
        skip: k.skip * (1 - 0.65 * few),
        speed: k.speed * (1 - 0.55 * few),
        starve: k.starve * (1 - 0.6 * few),
        top: toward(k.top, 1, few),
      },
    ]),
  );
// Each writer's manner: climb, how far lines rise (degrees); line, how far they stray from their places, and gap, how
// much the spaces between words vary (ems); crowd, how much words are squeezed towards the right-hand edge; press, how
// heavy the hand is, and uneven, how much that changes from word to word
const MANNER = {
  firm: { climb: 0.12, line: 0.05, gap: 0.1, crowd: 0.25, press: 0.02, uneven: 0.25 },
  climbing: { climb: 0.85, line: 0.13, gap: 0.24, crowd: 1, press: -0.03, uneven: 0.5 },
  heavy: { climb: -0.3, line: 0.16, gap: 0.26, crowd: 0.4, press: 0.09, uneven: 1 },
  fine: { climb: 0.3, line: 0.06, gap: 0.14, crowd: 0.1, press: -0.04, uneven: 0.2 },
  easy: { climb: 0.5, line: 0.12, gap: 0.26, crowd: 0.3, press: 0.02, uneven: 0.4 },
  exact: { climb: 0, line: 0.03, gap: 0.06, crowd: 0, press: -0.02, uneven: 0.15 },
  old: { climb: -0.35, line: 0.1, gap: 0.18, crowd: 0.2, press: -0.05, uneven: 0.5, shake: 0.5 },
  shaky: { climb: 0.5, line: 0.15, gap: 0.26, crowd: 0.7, press: -0.02, uneven: 0.7, shake: 1 },
  unused: { climb: -0.5, line: 0.2, gap: 0.34, crowd: 0.9, press: 0.06, uneven: 0.9, shake: 0.45 },
  clerk: { climb: 0.22, line: 0.05, gap: 0.12, crowd: 0.2, press: 0, uneven: 0.25 },
};
// Hands whose 1 is a bare stroke borrow one with a flag (paper.css does the same for the page's own text)
const ONE = { Meddon: 0.97, Cedarville: 0.94, 'Belle Aurore': 0.8, Dawning: 0.74, 'Loved King': 0.82 };

let F = null;
function fields() {
  // the paper's grain as numbers, and fibres for ink to run along
  if (F) return F;
  const t = tiles(),
    n = 512,
    c = canvas(n, n),
    x = soft(c),
    r = dice('fibres');
  x.fillStyle = '#000';
  x.fillRect(0, 0, n, n);
  x.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const a = r() * n,
      b = r() * n,
      l = 3 + r() * 11,
      q = r() * 6.283;
    x.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`;
    x.lineWidth = 0.7 + r() * 0.9;
    x.beginPath();
    x.moveTo(a, b);
    x.quadraticCurveTo(
      a + Math.cos(q) * l * 0.5 + r() * 2,
      b + Math.sin(q) * l * 0.5 - r() * 2,
      a + Math.cos(q) * l,
      b + Math.sin(q) * l,
    );
    x.stroke();
  }
  const p = x.getImageData(0, 0, n, n).data,
    fibre = new Float32Array(n * n),
    grain = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    fibre[i] = p[i * 4] / 255;
    grain[i] = 0.62 * t.grain.a[i] + 0.38 * t.grain.g[i];
  }
  let lo = 1,
    hi = 0;
  for (const v of grain) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  for (let i = 0; i < n * n; i++) grain[i] = clamp(((grain[i] - lo) / (hi - lo)) * 1.5 - 0.25);
  return (F = { n, fibre, grain, slow: t.patch.d, slower: t.patch.c, quick: t.patch.e });
}

export function inking({ w, h, d = 1, seed, runs, turn = 0, folds = {}, sun = null, worn = 0.4, dog = [], m = M }) {
  const W = Math.ceil((w + 2 * m) * S),
    H = Math.ceil((h + 2 * m) * S),
    f = fields(),
    n = f.n,
    r = dice('hand' + seed),
    c = canvas(W, H),
    x = soft(c),
    out = canvas((w + 2 * m) * d, (h + 2 * m) * d);
  if (!runs.length) return out;
  const few = clamp((S - d) * 2),
    hows = few ? firmer(few) : HOW;
  const C = 4,
    cw = (W >> C) + 2,
    ch = (H >> C) + 2,
    who = new Uint16Array(cw * ch),
    rows = new Uint8Array(H),
    X0 = new Int32Array(H).fill(W),
    X1 = new Int32Array(H);
  x.fillStyle = x.strokeStyle = '#000';
  x.textBaseline = 'alphabetic';
  x.lineCap = 'butt';
  const C2 = 1 << C,
    late = [],
    lines = new Map(),
    claim = (i, a, b, A, B, pad, rough) => {
      a = Math.max(0, Math.floor((a + m) * S - pad));
      b = Math.max(0, Math.floor((b + m) * S - pad));
      A = Math.min(W - 1, Math.ceil((A + m) * S + pad));
      B = Math.min(H - 1, Math.ceil((B + m) * S + pad));
      for (let y = b; y <= B; y++) {
        rows[y] = 1;
        if (a < X0[y]) X0[y] = a;
        if (A > X1[y]) X1[y] = A;
      }
      if (!rough)
        for (let y = b >> C; y <= B >> C; y++)
          for (let q = a >> C; q <= A >> C; q++) if (!who[y * cw + q] || pad < 9) who[y * cw + q] = i + 1;
    };
  // ---- Every word in its place, each by itself, on a plain ground ----
  let font = '',
    up = 0;
  const face = (g, size) => {
    if (g !== font) {
      font = x.font = g;
      const b = x.measureText('x');
      up = b.fontBoundingBoxAscent;
    }
  };
  runs.forEach((q, i) => {
    x.fillStyle = x.strokeStyle = `rgb(${(i % 30) * 8 + 4},${(Math.floor(i / 30) % 30) * 8 + 4},0)`;
    const k = hows[q.how] || hows.print,
      em = q.size;
    if (q.rule) {
      const [a, b, A, B] = q.rule,
        lie = q.wide || 1;
      late.push(() => claim(i, a, b, A, B, 4));
      x.setTransform(S, 0, 0, S, m * S, m * S);
      x.lineWidth = lie;
      if (q.dots) {
        const L = Math.hypot(A - a, B - b);
        for (let t = 0; t < L; t += 3.1) {
          x.globalAlpha = 0.7 + r() * 0.3;
          x.beginPath();
          x.arc(a + ((A - a) * t) / L + (r() - 0.5) * 0.4, b + ((B - b) * t) / L + (r() - 0.5) * 0.3, lie * 0.62, 0, 7);
          x.fill();
        }
        x.globalAlpha = 1;
      } else {
        const L = Math.hypot(A - a, B - b),
          N = Math.max(1, Math.round(L / 26));
        let p = [a, b];
        for (let j = 1; j <= N; j++) {
          const t = j / N,
            z = [a + (A - a) * t, b + (B - b) * t + (j < N ? (r() - 0.5) * 0.35 : 0)];
          x.lineWidth = lie * (0.82 + r() * 0.36);
          x.beginPath();
          x.moveTo(...p);
          x.lineTo(...z);
          x.stroke();
          p = z;
        }
      }
      return;
    }
    if (q.how === 'wash') return;
    if (q.path) {
      const b = q.box || [q.x, q.y, q.x + q.w, q.y + q.h];
      claim(i, ...b, 6, true);
      late.push(() => {
        const o = canvas(cw, ch),
          z = soft(o);
        z.setTransform((S * q.k) / C2, 0, 0, (S * q.k) / C2, ((q.x + m) * S) / C2, ((q.y + m) * S) / C2);
        const p = new Path2D(q.path);
        z.lineWidth = (5 * C2) / S / q.k;
        z.stroke(p);
        if (q.fill) z.fill(p);
        const a = z.getImageData(0, 0, cw, ch).data;
        for (let j = 0; j < cw * ch; j++) if (a[j * 4 + 3] > 20) who[j] = i + 1;
      });
      x.setTransform(S * q.k, 0, 0, S * q.k, (q.x + m) * S, (q.y + m) * S);
      const p = new Path2D(q.path);
      if (q.fill) x.fill(p);
      if (!q.fill || q.how !== 'wash') {
        x.lineWidth = Math.max(0.9, q.wide || 1) / (q.fill ? 3 : 1);
        x.lineJoin = 'round';
        if (q.dash) x.setLineDash([4, 3.4]);
        x.stroke(p);
        x.setLineDash([]);
      }
      return;
    }
    face(q.font, em);
    x.letterSpacing = (q.ls || 0) + 'px';
    if (q.at) {
      let a = 1e9,
        b = 1e9,
        A = -1e9,
        B = -1e9;
      for (const [s, u, v, t] of q.at) {
        x.setTransform(S, 0, 0, S, (u + m) * S, (v + m) * S);
        x.rotate(t + (r() - 0.5) * 0.02);
        const off = (r() - 0.5) * 0.02 * em;
        x.fillText(s, 0, off);
        if (k.fat) {
          x.lineWidth = k.fat;
          x.strokeText(s, 0, off);
        }
        a = Math.min(a, u);
        A = Math.max(A, u + em * 0.7);
        b = Math.min(b, v - em);
        B = Math.max(B, v + em * 0.35);
      }
      claim(i, a, b, A, B, 6);
      return;
    }
    const pen = q.how === 'pen' || q.how === 'pencil',
      way = MANNER[q.manner] || MANNER.clerk;
    if (pen && q.li != null) {
      let l = lines.get(q.li);
      if (!l)
        lines.set(
          q.li,
          (l = { rise: way.climb * (0.55 + r() * 0.9) + (r() - 0.5) * 0.25, off: (r() - 0.5) * 2 * way.line * em }),
        );
      const far = q.lw > em * 9 ? clamp((q.u + q.w - q.lw * 0.7) / (q.lw * 0.3)) : 0;
      q.x += (q.u ? (r() - 0.42) * way.gap * em * 0.55 : r() * way.gap * em * 0.5) - far * way.crowd * em * 0.12;
      q.w *= 1 - far * way.crowd * 0.05 - r() * 0.02;
      q.y += l.off - q.u * Math.tan((l.rise * Math.PI) / 180);
      q.press = way.press + (r() - 0.5) * 0.12 * way.uneven;
    }
    const one = pen && /1/.test(q.s) && Object.entries(ONE).find(([k]) => q.font.includes(k)),
      tilt = pen
        ? (r() - 0.5) * 0.022
        : q.tilt
          ? ((r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.6) * q.tilt * Math.PI) / 180
          : 0,
      drop = pen ? (r() - 0.5) * 0.11 * em : q.tilt ? (r() - 0.5) * 0.07 * em : 0,
      slant = pen ? (r() - 0.5) * 0.1 : -(q.lean || 0),
      tall = pen ? 1 + (r() - 0.5) * 0.09 : 1,
      near = q.last && pen && r() < 0.3 ? 0.94 : 1;
    claim(i, q.x, q.y, q.x + q.w, q.y + q.h, em * 0.22 * S);
    const base = q.y + up;
    x.setTransform(S, 0, 0, S, (q.x + m) * S, (base + drop + m) * S);
    x.transform(1, tilt, -slant, tall, 0, 0);
    if (q.how === 'type') {
      const step = q.w / q.s.length;
      for (let j = 0; j < q.s.length; j++) {
        const hit = r(),
          u = j * step + (r() - 0.5) * 0.5,
          v = (r() - 0.5) * 0.9 + (hit > 0.9 ? 0.5 : 0);
        x.globalAlpha = 0.84 + 0.16 * hit;
        x.fillText(q.s[j], u, v);
        x.lineWidth = 0.34 + 0.3 * hit;
        x.strokeText(q.s[j], u, v);
      }
      x.globalAlpha = 1;
    } else if (q.how === 'cut' || q.how === 'painted') {
      const fit = q.w / (x.measureText(q.s).width || 1);
      x.scale(fit, 1);
      [...q.s].forEach((ch, j) => {
        x.save();
        x.translate(x.measureText(q.s.slice(0, j)).width + (r() - 0.5) * 0.035 * em, (r() - 0.5) * 0.04 * em);
        x.rotate((r() - 0.5) * 0.035);
        x.globalAlpha = 0.82 + r() * 0.18;
        x.fillText(ch, 0, 0);
        if (r() < 0.5) {
          x.lineWidth = em * 0.018;
          x.strokeText(ch, 0, 0);
        }
        x.restore();
      });
      x.globalAlpha = 1;
    } else if (one) {
      let u = 0;
      const adj = one[1],
        other = `${em * adj}px "Petit Formal"`;
      let L = 0;
      const parts = [...q.s].map(s => {
        x.font = s === '1' ? other : q.font;
        const a = x.measureText(s).width;
        L += a;
        return [s, a];
      });
      const fit = (q.w / L) * near;
      for (const [s, a] of parts) {
        x.font = s === '1' ? other : q.font;
        x.save();
        x.scale(fit, 1);
        x.fillText(s, u, 0);
        if (k.fat) {
          x.lineWidth = k.fat;
          x.strokeText(s, u, 0);
        }
        x.restore();
        u += a;
      }
      font = '';
    } else {
      const L = x.measureText(q.s).width || 1;
      x.scale((q.w / L) * near, 1);
      x.fillText(q.s, 0, 0);
      if (k.fat) {
        x.lineWidth = k.fat;
        x.lineJoin = 'round';
        x.strokeText(q.s, 0, 0);
      }
      if (pen)
        for (const m of q.s.matchAll(/['’.,]/g)) {
          x.lineWidth = em * 0.05;
          x.strokeText(m[0], x.measureText(q.s.slice(0, m.index)).width, 0);
        }
    }
    if (q.struck) {
      x.setTransform(S, 0, 0, S, (q.x + m) * S, (base + m) * S);
      x.lineWidth = em * 0.07;
      for (const o of [0, 0.1]) {
        x.beginPath();
        x.moveTo(-em * 0.1, -em * (0.2 + o));
        x.bezierCurveTo(q.w * 0.3, -em * (0.3 + o), q.w * 0.6, -em * (0.12 + o), q.w + em * 0.15, -em * (0.28 + o));
        x.stroke();
      }
    }
  });
  for (const f of late) f();
  if (String(seed).startsWith('letter:') && runs.some(q => q.how === 'pen') && r() < 0.16) {
    const q = runs.filter(q => q.how === 'pen' && !q.rule).at(Math.floor(r() * -4) - 1);
    if (q) {
      const i = runs.indexOf(q),
        a = q.x + q.w + 4 + r() * 12,
        b = q.y + q.h * (0.5 + r() * 0.5),
        R = 1.6 + r() * 2.2;
      claim(i, a - 6, b - 6, a + 6, b + 6, 4);
      x.setTransform(S, 0, 0, S, m * S, m * S);
      x.beginPath();
      for (let t = 0; t < 6.3; t += 0.3)
        x.lineTo(a + Math.cos(t) * R * (0.85 + r() * 0.3), b + Math.sin(t) * R * (0.85 + r() * 0.3));
      x.fill();
    }
  }
  // ---- Laid over the lie of the sheet: turned with it, wandering, bent where it is creased ----
  const src = x.getImageData(0, 0, W, H).data,
    A = new Uint8Array(W * H),
    own = new Uint16Array(W * H),
    th = (turn * Math.PI) / 180,
    cx = (w / 2 + m) * S,
    cy = (h / 2 + m) * S,
    G = C,
    gw = (W >> G) + 2,
    gh = (H >> G) + 2,
    DX = new Float32Array(gw * gh),
    DY = new Float32Array(gw * gh),
    EX = new Float32Array(gw * gh),
    EY = new Float32Array(gw * gh),
    ox = (r() * n) | 0,
    oy = (r() * n) | 0,
    at = (T, a, b) => T[(((b % n) + n) % n) * n + (((a % n) + n) % n)] - 0.5;
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      let run = null;
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const k =
          who[
            Math.min(ch - 1, Math.max(0, (j << (G - C)) + a)) * cw + Math.min(cw - 1, Math.max(0, (i << (G - C)) + b))
          ];
        if (k) {
          run = runs[k - 1];
          break;
        }
      }
      const k = run ? hows[run.how] || hows.print : hows.print,
        em = (run?.size || 14) * S,
        u = i << G,
        v = j << G;
      let dx = 0,
        dy = 0;
      const shake = run && MANNER[run.manner]?.shake;
      if (shake) {
        dx += at(f.quick, u * 3 + ox, v * 3 + oy) * shake * 0.055 * em;
        dy += at(f.quick, u * 3 + oy + 61, v * 3 + ox) * shake * 0.07 * em;
      } // an old hand trembles
      // Two sizes of straying: a slow one that carries whole words, a quick one that alters each letter
      dx += at(f.slow, Math.round((u * 7) / em) + ox, Math.round((v * 11) / em) + oy) * k.warp * 2.2 * em;
      dy += at(f.slow, Math.round((u * 7) / em) + oy, Math.round((v * 11) / em) + ox + 97) * k.warp * 2 * em;
      dy += at(f.slower, Math.round(((u * 1.5) / em) * 6) + ox, Math.round(v * 3.4) + 31) * k.wander * 3.4 * em;
      EX[j * gw + i] = dx;
      EY[j * gw + i] = dy;
      dx += th * (v - cy);
      dy -= th * (u - cx);
      for (const p of folds.h || []) {
        const e = v / S - m - p - (u / S - m - w / 2) * th;
        dy += Math.sign(e) * 0.8 * S * Math.exp(-Math.abs(e) / 9);
      }
      for (const p of folds.v || []) {
        const e = u / S - m - p + (v / S - m - h / 2) * th;
        dx += Math.sign(e) * 0.7 * S * Math.exp(-Math.abs(e) / 9);
      }
      DX[j * gw + i] = dx;
      DY[j * gw + i] = dy;
    }
  const reach = Math.ceil((Math.abs(th) * Math.max(W, H)) / 2 + 8),
    lo = new Int32Array(H).fill(W),
    hi = new Int32Array(H).fill(-1);
  for (let y = 0; y < H; y++)
    if (rows[y])
      for (let q = Math.max(0, y - reach); q <= Math.min(H - 1, y + reach); q++) {
        if (X0[y] < lo[q]) lo[q] = X0[y];
        if (X1[y] > hi[q]) hi[q] = X1[y];
      }
  for (let y = 0; y < H; y++)
    if (hi[y] >= 0) {
      lo[y] = Math.max(2, lo[y] - 10);
      hi[y] = Math.min(W - 3, hi[y] + 10);
    }
  // A button lies level on the sheet, so its words don't turn with the paper
  const FX = DX,
    FY = DY,
    g1 = (1 << G) - 1,
    inv = 1 / (1 << G);
  for (let y = 0; y < H; y++) {
    if (hi[y] < 0) continue;
    const j = y >> G,
      b = (y & g1) * inv,
      R0 = j * gw,
      R1 = R0 + gw;
    for (let i = lo[y] >> G; i <= hi[y] >> G; i++) {
      const box = who[j * cw + i],
        level = box && runs[box - 1].flat,
        DX = level ? EX : FX,
        DY = level ? EY : FY,
        x0 = Math.max(lo[y], i << G),
        x1 = Math.min(hi[y], (i << G) + g1),
        a0 = DX[R0 + i] + (DX[R1 + i] - DX[R0 + i]) * b,
        a1 = DX[R0 + i + 1] + (DX[R1 + i + 1] - DX[R0 + i + 1]) * b,
        b0 = DY[R0 + i] + (DY[R1 + i] - DY[R0 + i]) * b,
        b1 = DY[R0 + i + 1] + (DY[R1 + i + 1] - DY[R0 + i + 1]) * b,
        da = (a1 - a0) * inv,
        db = (b1 - b0) * inv;
      let sx = x0 + a0 + da * (x0 - (i << G)),
        sy = y + b0 + db * (x0 - (i << G));
      for (let q = x0; q <= x1; q++, sx += 1 + da, sy += db) {
        const u = sx | 0,
          v = sy | 0;
        if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) continue;
        const p = (v * W + u) * 4 + 3,
          A0 = src[p],
          A1 = src[p + 4],
          B0 = src[p + W * 4],
          B1 = src[p + W * 4 + 4];
        if (!(A0 | A1 | B0 | B1)) continue;
        const s = sx - u,
          t = sy - v,
          k =
            A0 >= A1
              ? A0 >= B0
                ? A0 >= B1
                  ? p
                  : p + W * 4 + 4
                : B0 >= B1
                  ? p + W * 4
                  : p + W * 4 + 4
              : A1 >= B0
                ? A1 >= B1
                  ? p + 4
                  : p + W * 4 + 4
                : B0 >= B1
                  ? p + W * 4
                  : p + W * 4 + 4;
        if (src[k] > 90) own[y * W + q] = (src[k - 3] >> 3) + (src[k - 2] >> 3) * 30 + 1;
        A[y * W + q] = (A0 + (A1 - A0) * s) * (1 - t) + (B0 + (B1 - B0) * s) * t;
      }
    }
  }
  // ---- How thick the stroke is hereabouts: ink pools in the broad places and starves in hairlines ----
  const thick = new Uint8Array(W * H),
    R = 3,
    sum = new Uint16Array(W);
  let first = 0;
  while (first < H && hi[first] < 0) first++;
  for (let y = Math.max(0, first - R); y < H; y++) {
    const add = y + R,
      del = y - R - 1;
    if (add < H && hi[add] >= 0) for (let q = lo[add]; q <= hi[add]; q++) sum[q] += A[add * W + q];
    if (del >= 0 && hi[del] >= 0) for (let q = lo[del]; q <= hi[del]; q++) sum[q] -= A[del * W + q];
    if (hi[y] < 0) continue;
    let s = 0;
    for (let q = lo[y] - R; q < lo[y] + R; q++) s += q >= 0 ? sum[q] : 0;
    for (let q = lo[y]; q <= hi[y]; q++) {
      s += q + R < W ? sum[q + R] : 0;
      thick[y * W + q] = s / 49;
      s -= q - R >= 0 ? sum[q - R] : 0;
    }
  }
  const pens = runs.some(q => q.how === 'pen' || q.how === 'pencil'),
    W2 = W >> 1,
    H2 = H >> 1,
    along = pens ? new Uint8Array(W2 * H2) : null;
  if (pens) {
    const N = [0.93, 0.37],
      a = new Float32Array(W2 * H2),
      b = new Float32Array(W2 * H2),
      blur = z => {
        const o = new Float32Array(z.length),
          R = 2;
        for (const [I, J, p, q] of [
          [W2, H2, 1, W2],
          [H2, W2, W2, 1],
        ]) {
          for (let j = 0; j < J; j++) {
            if (p === 1 && hi[Math.min(H - 1, j * 2)] < 0) {
              for (let i = 0; i < I; i++) o[j * q + i * p] = 0;
              continue;
            }
            let t = 0;
            for (let i = 0; i < R; i++) t += z[j * q + i * p];
            for (let i = 0; i < I; i++) {
              if (i + R < I) t += z[j * q + (i + R) * p];
              o[j * q + i * p] = t;
              if (i - R >= 0) t -= z[j * q + (i - R) * p];
            }
          }
          z.set(o);
        }
      };
    for (let y = 1; y < H2 - 1; y++) {
      if (hi[y * 2] < 0) continue;
      const l = Math.max(1, lo[y * 2] >> 1),
        k = Math.min(W2 - 2, hi[y * 2] >> 1),
        p = y * 2 * W;
      for (let q = l; q <= k; q++) {
        const o = p + q * 2,
          gx = A[o + 2] - A[o - 2],
          gy = A[o + W * 2] - A[o - W * 2];
        if (!gx && !gy) continue;
        const e = y * W2 + q,
          n = gx * N[0] + gy * N[1];
        a[e] = n * n;
        b[e] = gx * gx + gy * gy;
      }
    }
    blur(a);
    blur(b);
    for (let i = 0; i < a.length; i++) if (b[i] > 40) along[i] = clamp((a[i] / b[i] - 0.22) / 0.62) * 255;
  }
  // ---- Ink meets paper ----
  const D = x.createImageData(W, H),
    P = new Uint32Array(D.data.buffer),
    gx = (r() * n) | 0,
    gy = (r() * n) | 0,
    sunny = sun ? [Math.cos(sun.a), Math.sin(sun.a), sun.at, Math.min(sun.k, 0.18)] : null,
    creased = [...(folds.h || []).map(p => [0, p]), ...(folds.v || []).map(p => [1, p])];
  // full: a pen goes paler as it writes, but never so dry, nor so bleached by the sun, that a line is hard to read
  for (let y = 2; y < H - 2; y++) {
    if (hi[y] < 0) continue;
    const Y0 = y / S - m,
      folded = dog.filter(g => Math.abs(Y0 - g.c[1]) < 96);
    const row = y * W,
      ty = ((y + gy) & 511) * n,
      tl = (((y >> 1) + gy) & 511) * n,
      ry = (y >> C) * cw;
    let i0 = -1,
      q = null,
      k = null,
      dye = null,
      full = 1,
      wear = 1,
      gain = 1,
      soft1 = 1;
    for (let u = lo[y]; u <= hi[y]; u++) {
      const o = row + u,
        a4 = A[o];
      const bitten = A[o - W * 2 - 1],
        t4 = thick[o];
      if (!a4 && !bitten && t4 < 5) continue;
      let idx =
        own[o] ||
        own[o - 1] ||
        own[o + 1] ||
        own[o - W] ||
        own[o + W] ||
        own[o - W - 1] ||
        own[o + W + 1] ||
        own[o - W * 2 - 1] ||
        who[ry + (u >> C)] ||
        (i0 > 0 ? i0 : 0);
      if (!idx || idx > runs.length) continue;
      if (idx !== i0) {
        i0 = idx;
        q = runs[idx - 1];
        k = hows[q.how] || hows.print;
        dye = DYE[q.dye] || DYE.soot;
        full = q.full ?? 1;
        if (full < 0.7) full = 0.7 - (0.7 - full) * 0.3;
        wear = (q.wear ?? 1) * (q.rule ? 1.2 : clamp(q.size / 19, 0.55, 1.15));
        gain = k.gain * (q.size < 14 ? 0.94 + 0.06 * few : 1);
        soft1 = toward(q.soft || 1, 1, 0.7 * few);
      }
      if (folded.length && !q.at && !q.over) {
        const X = (u + th * (y - cy)) / S - m,
          Z = (y - th * (u - cx)) / S - m;
        if (folded.some(g => Math.abs(X - g.c[0]) < 96 && hidden(g, X, Z, w, h))) continue;
      }
      const e =
          (4 * a4 +
            2 * (A[o - 1] + A[o + 1] + A[o - W] + A[o + W]) +
            A[o - W - 1] +
            A[o - W + 1] +
            A[o + W - 1] +
            A[o + W + 1]) /
          4080,
        gr = f.grain[ty + ((u + gx) & 511)],
        fi = f.fibre[ty + ((u + gx) & 511)],
        sl = f.slow[tl + (((u >> 1) + gx) & 511)],
        T = t4 / 255;
      const run = q.path ? 0.66 : along && k.swell ? along[(y >> 1) * W2 + (u >> 1)] / 255 : 1,
        swell = k.swell ? (run - 0.55) * k.swell + (q.press || 0) : 0;
      // The edge: where the softened stroke crosses a line that the grain moves about, and that a fibre lowers so the
      // ink creeps along it
      let v =
        (e * gain - 0.36 - (gr - 0.5) * k.rough * wear + fi * 0.1 * (k.warp > 0.02 ? 1 : 0.6) * wear + swell) *
        (k.edge || 2.35) *
        soft1;
      v = v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
      let al = 0,
        deep = 0;
      if (v > 0) {
        const broad = clamp((T - 0.1) * 2.6),
          rim = clamp(1 - Math.abs(e - 0.62) * 4.5);
        deep =
          k.thin +
          (1 - k.thin) * broad +
          k.pool * rim -
          k.starve * clamp((e - 0.8) * 5) * (0.4 + sl) +
          (sl - 0.5) * k.speed * wear;
        if (k.swell) deep *= 0.9 + 0.1 * run;
        const dry = 1 - full;
        if (gr > 0.74 - dry * 0.35) deep -= k.skip * (0.35 + dry * 1.4) * (gr - 0.74 + dry * 0.35) * 4 * wear;
        if (q.how === 'type' && ((u ^ y) & 3) === 0) deep -= 0.1;
        deep = clamp(deep * (0.79 + 0.21 * full), 0.2);
        al = v * deep * k.top;
      }
      if (sunny && al) {
        const s = (u / S - m) * sunny[0] + (y / S - m) * sunny[1] - sunny[2];
        if (s > -60) al *= 1 - sunny[3] * clamp((s + 60) / 120);
      }
      if (creased.length && al)
        for (const [z, p] of creased) {
          const s = z ? u / S - m - p + (y / S - m - h / 2) * th : y / S - m - p - (u / S - m - w / 2) * th;
          if (s < 1.6 && s > -1.6) al *= 1 - worn * (0.75 - 0.4 * few) * (1 - Math.abs(s) / 1.6) * (0.4 + gr);
        }
      let lite = 0;
      if (k.bite && al < 0.8)
        lite =
          clamp((bitten / 255 - e) * k.bite) * (1 - al) * clamp((f.slower[tl + (((u >> 1) + gx) & 511)] - 0.42) * 4.5);
      if (al < 0.012 && lite < 0.012) continue;
      const z = clamp((deep - 0.36) * 1.5),
        fresh = 1,
        all = al + lite,
        mix = al / all,
        c0 = dye[0],
        c1 = dye[1];
      P[o] =
        ((Math.round(clamp(all) * 255) << 24) |
          (Math.round((c0[2] + (c1[2] * fresh - c0[2]) * z) * mix + 240 * (1 - mix)) << 16) |
          (Math.round((c0[1] + (c1[1] * fresh - c0[1]) * z) * mix + 252 * (1 - mix)) << 8) |
          Math.round((c0[0] + (c1[0] * fresh - c0[0]) * z) * mix + 255 * (1 - mix))) >>>
        0;
    }
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, W, H);
  const washes = runs.filter(q => q.how === 'wash');
  x.putImageData(D, 0, 0);
  if (washes.length) {
    x.globalCompositeOperation = 'destination-over';
    for (const q of washes) {
      x.setTransform(S * q.k, 0, 0, S * q.k, (q.x + m) * S, (q.y + m) * S);
      if (turn) {
        const a = w / 2 - q.x,
          b = h / 2 - q.y;
        x.translate(a / q.k, b / q.k);
        x.rotate(th);
        x.translate(-a / q.k, -b / q.k);
      }
      const p = new Path2D(q.path),
        [a, b] = DYE[q.dye] || DYE.blue;
      x.save();
      x.clip(p);
      for (const [l, al] of [
        [7, 0.1],
        [2.4, 0.22],
      ]) {
        x.lineWidth = l;
        x.strokeStyle = `rgba(${b},${al})`;
        x.stroke(p);
      }
      x.fillStyle = `rgba(${a},.3)`;
      x.fill(p);
      x.restore();
    }
    x.globalCompositeOperation = 'source-over';
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (d === S && out.width === W && out.height === H) return c;
  const y = soft(out);
  y.imageSmoothingQuality = 'high';
  y.drawImage(c, 0, 0, out.width, out.height);
  return out;
}
