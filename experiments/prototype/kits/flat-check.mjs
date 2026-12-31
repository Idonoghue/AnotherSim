// Looks for the causes of a low-poly look in the finished models, without a browser. The skill
// .claude/skills/not-low-poly says what to do about them.
//   node kits/flat-check.mjs [kit] [--all]      every building of the region as it is raised close to, or one kit;
//   --all splits the lines by colour
// It draws each model small from four sides, as the game's camera sees it, and counts only what is seen: ceilings and
// floors indoors don't matter.
// It finds causes, not ugliness: a model without a line here can still look like a toy. Look at the close-ups as well.
import { load, make } from '../world/make.mjs';
import { raise } from '../raise.mjs';
import { line } from './land-lines.mjs';
import { SOLID } from '../../buildings/leaf.mjs';

// one colour and nothing else, unless a `skin` says it is render, paint, cut stone or iron, which the shader draws
// (kits/panes.mjs)
const BARE = new Set(['plain']);
// their courses are laid out from the way a face looks: made for flat faces
const SHEETS = new Set(['corr', 'shingle', 'clap', 'brick', 'stone']);
const hex = c =>
    '#' +
    c
      .map(v =>
        Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2))
          .toString(16)
          .padStart(2, '0'),
      )
      .join(''),
  PX = 0.12,
  TILT = (50 * Math.PI) / 180; // metres a pixel; how far the camera looks down

function cause(s, i) {
  const P = s.pos,
    m = s.mats[s.mat[i]],
    o = i * 9,
    e = [0, 1, 2].map(k => {
      const a = o + k * 3,
        b = o + ((k + 1) % 3) * 3;
      return Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]);
    }),
    long = Math.max(...e),
    h = (e[0] + e[1] + e[2]) / 2,
    wide = (2 * Math.sqrt(Math.max(0, h * (h - e[0]) * (h - e[1]) * (h - e[2])))) / (long || 1);
  if (BARE.has(m.type) && !m.skin && wide > 0.25) return 'one flat colour'; // wider than 25 cm
  if (SHEETS.has(m.type) && m.round && !m.bend && long > 3) return 'flat-face material on a curve';
  if (m.type === 'leaf' && s.seed[i] <= -SOLID && wide > 0.3 && long > 1.5) return 'leaves painted on a solid';
  return null;
}
// s: a Scene. Returns { seen: m2 in the pictures, list: [{ why, type, colour, m2, share }] }, the worst first; m2 is
// the area in the picture, on average over the four sides.
export function flat(s) {
  const found = new Map(),
    P = s.pos,
    why = Array.from({ length: s.n }, (_, i) => cause(s, i));
  let seen = 0;
  for (let side = 0; side < 4; side++) {
    const a = Math.PI / 4 + (side * Math.PI) / 2,
      c = Math.cos(a),
      n = Math.sin(a),
      st = Math.sin(TILT),
      ct = Math.cos(TILT),
      V = new Float32Array(s.n * 9);
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (let i = 0; i < s.n * 9; i += 3) {
      const X = P[i] * c + P[i + 1] * n,
        Y = P[i + 1] * c - P[i] * n,
        u = X / PX,
        v = (Y * st + P[i + 2] * ct) / PX;
      V[i] = u;
      V[i + 1] = v;
      V[i + 2] = P[i + 2] * st - Y * ct;
      if (u < x0) x0 = u;
      if (u > x1) x1 = u;
      if (v < y0) y0 = v;
      if (v > y1) y1 = v;
    }
    const W = Math.ceil(x1 - x0) + 2,
      H = Math.ceil(y1 - y0) + 2,
      Z = new Float32Array(W * H).fill(-1e9),
      who = new Int32Array(W * H).fill(-1);
    for (let i = 0; i < s.n; i++) {
      const o = i * 9,
        ax = V[o] - x0,
        ay = V[o + 1] - y0,
        bx = V[o + 3] - x0,
        by = V[o + 4] - y0,
        dx = V[o + 6] - x0,
        dy = V[o + 7] - y0,
        D = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay);
      if (Math.abs(D) < 1e-6 || s.mats[s.mat[i]].type === 'none') continue;
      for (let y = Math.max(0, Math.ceil(Math.min(ay, by, dy))); y <= Math.max(ay, by, dy); y++)
        for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, dx))); x <= Math.max(ax, bx, dx); x++) {
          const f = ((x - ax) * (dy - ay) - (dx - ax) * (y - ay)) / D,
            g = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D;
          if (f < 0 || g < 0 || f + g > 1) continue;
          const z = V[o + 2] + f * (V[o + 5] - V[o + 2]) + g * (V[o + 8] - V[o + 2]),
            k = y * W + x;
          if (z > Z[k]) {
            Z[k] = z;
            who[k] = i;
          }
        }
    }
    for (const i of who) {
      if (i < 0) continue;
      seen++;
      if (!why[i]) continue;
      const m = s.mats[s.mat[i]],
        key = why[i] + m.type + hex(m.c),
        q = found.get(key) || { why: why[i], type: m.type, colour: hex(m.c), m2: 0 };
      q.m2++;
      found.set(key, q);
    }
  }
  const k = (PX * PX) / 4,
    list = [...found.values()].map(q => ({ ...q, m2: q.m2 * k, share: q.m2 / seen })).sort((a, b) => b.m2 - a.m2);
  return { seen: seen * k, list };
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const only = process.argv.slice(2).find(a => !a.startsWith('-')),
    all = process.argv.includes('--all'),
    w = process.env.OVERLAY ? make(1) : await load(1),
    T = new Map(),
    kits = new Map();
  let n = 0;
  const count = (kit, id, s) => {
    n++;
    const { seen, list } = flat(s),
      mine = new Map();
    kits.set(kit, (kits.get(kit) || 0) + seen);
    for (const q of list) {
      const what = all ? q.type + ' ' + q.colour : q.type,
        key = [kit, q.why, what].join('|'),
        v = mine.get(key) || { kit, why: q.why, material: what, share: 0, m2: 0 };
      v.share += q.share;
      v.m2 += q.m2;
      mine.set(key, v);
    }
    for (const [key, v] of mine) {
      const t = T.get(key) || { kit, why: v.why, material: v.material, models: 0, m2: 0, worst: 0, where: '' };
      t.models++;
      t.m2 += v.m2;
      if (v.share > t.worst) {
        t.worst = v.share;
        t.where = id;
      }
      T.set(key, t);
    }
  };
  for (const b of Object.values(w.buildings))
    if (b.gone == null && (!only || b.kit === only)) count(b.kit, b.id, raise(w, b.id).s);
  if (!only)
    for (const kind of ['hedge', 'stone', 'brick', 'rails', 'pales'])
      for (const lod of [0, 1])
        count(
          `${kind}, ${lod ? 'far' : 'near'} version`,
          'line',
          line(
            null,
            kind,
            [
              [0, 0],
              [30, 4],
              [60, 0],
            ],
            { seed: 3, lod },
          ).s,
        );
  const pc = v => (100 * v).toFixed(1) + '%',
    rows = [...T.values()]
      .map(t => ({ ...t, m2: Math.round(t.m2), ofAll: t.m2 / kits.get(t.kit) }))
      .sort((a, b) => b.ofAll - a.ofAll)
      .filter(t => t.worst > 0.01)
      .map(({ kit, why, material, models, m2, ofAll, worst, where }) => ({
        kit,
        why,
        material,
        models,
        m2,
        'of what is seen': pc(ofAll),
        'worst model': pc(worst),
        where,
      }));
  console.table(rows);
  console.log(`${n} models, ${rows.length} lines.`);
}
