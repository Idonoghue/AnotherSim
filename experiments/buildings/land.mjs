// Buildings on real ground. Streets are graded by the planner's own code; each building then picks a floor level from
// the pavement at its door,
// the ground meets its walls, and whatever hangs over lower ground gets a stone foundation. Yards, fences and trees
// follow the slope.
import fs from 'node:fs';
import { Scene, rng } from './core.mjs';
import { build, turn, lotFrom } from './lots.mjs';
import { cut, area, inPoly, mean, mixp, dist, zoneFor, sub, unit, left, add } from './parcels.mjs';
import { srgb } from './shade.mjs';
import { habitat, plantBook, plantOut, YARD, CLIMATES, cl, sm, h2 } from './biome.mjs';
import * as K from './parts.mjs';
import { corners } from './round.mjs';
const share = a => {
    const s = new a.constructor(new SharedArrayBuffer(a.byteLength || 16));
    s.set(a);
    return s;
  },
  once = (t, a, n = 1) => {
    if (t.split(a).length !== n + 1) throw Error('the planning experiment has changed; not found: ' + a.slice(0, 90));
  };
let kept;
export const planner = () =>
  (kept ||= (async () => {
    // the planning experiment stays as it is: patched copies go to out/
    const dir = new URL('../planning/', import.meta.url),
      here = new URL('./', import.meta.url),
      read = f => fs.readFileSync(new URL(f, dir), 'utf8'),
      fix = t => t.replaceAll("'./", `'${dir}`).replaceAll("'../buildings/", `'${here}`),
      save = (f, t) => {
        const u = new URL('out/' + f, here);
        if (!fs.existsSync(u) || fs.readFileSync(u, 'utf8') !== t) {
          const w = new URL(`out/${process.pid}-${f}`, here);
          fs.writeFileSync(w, t);
          fs.renameSync(w, u);
        }
        return u;
      }; // whole or not at all: several runs may start together
    let w = read('world.mjs');
    {
      const a = 'r = e.w / 2 + e.walk + .5; seg.push(';
      once(w, a);
      w = w.replace(a, 'r = e.w / 2 + e.walk + 3; seg.push(');
    }
    for (const f of ['const church = ', 'const station = ', 'const fountain = ', 'function groundData(']) {
      once(w, '\n' + f);
      w = w.replace('\n' + f, '\nexport ' + f);
    }
    const W = save('world-copy.mjs', fix(w) + '\nexport { section, laid, school };\n');
    let c = read('cover.mjs');
    const from = '    const steep = n[2]; if (inA && steep < .8',
      to = '\n  }; return g.ghost';
    once(c, from);
    once(c, to);
    once(c, 'export function cover(g) {');
    c = c.slice(0, c.indexOf(from)) + '    wilds(x, y, pz, n, bd, O, A);' + c.slice(c.indexOf(to));
    c = c.replace('export function cover(g) {', 'export function cover(g) { const wilds = natural(g);');
    // Edges: grass creeps over the rim of pavements and paths, and the painter is told how far away the nearest edge
    // is.
    const swap = (a, b) => {
      once(c, a);
      c = c.replace(a, () => b);
    };
    swap(
      'if (d - seg[s + 4] < P) { P = d - seg[s + 4]; pi = s;',
      'if (d - seg[s + 4] < P) { P = d - seg[s + 4]; pi = s;',
    );
    swap(
      'wt = seg[s + 7] + t * L; wl = d * side; }',
      'wt = seg[s + 7] + t * L; wl = d * side; wx = ex / (d || 1); wy = ey / (d || 1); }',
    );
    swap('wt = 0, pt = 0, pl = 0;', 'wt = 0, pt = 0, pl = 0, wx = 0, wy = 0;');
    swap(
      '    if (C < 0) { const surf',
      '    const fine = h2(Math.floor(x * 9), Math.floor(y * 9), 61) - .5, rag = fine * .5 + (noise(x * .8, y * .8, 62) - .5) * .9; if (C >= 0 && W < 0 && W > -.6 && W + rag * .55 > 0 && soft(x + wx * (.7 - W), y + wy * (.7 - W))) W = .01;\n    if (C < 0) { const surf',
    );
    swap(
      'if (P < 0) { if (seg[pi + 6] === 4)',
      'if (P + rag * (seg[pi + 6] === 4 ? .3 : 1) < 0) { if (seg[pi + 6] === 4)',
    );
    swap('(noise(x * .35, y * .35, 5) - .5) * 1.6;', '(noise(x * .35, y * .35, 5) - .5) * 1.6 + fine * .5;');
    swap(
      'put(G.yard); const s = tmp; s.set(A); put(G.gravel); mix(A, s, cl((C + .7) / .7 + (noise(x * 1.3, y * 1.3, 1) - .5) * 1.4)); }',
      'if (cl((C + .7) / .7 + (noise(x * 1.3, y * 1.3, 1) - .5) * 1.4) > fine + .5) put(G.yard); }',
    );
    c = c
      .replace('wilds(x, y, pz, n, bd, O, A);', 'wilds(x, y, pz, n, bd, Math.min(C, W, P), O, A);')
      .replace('const wilds = natural(g);', 'const wilds = natural(g), soft = wilds.soft;')
      .replace('import { natural }', 'import { natural, h2 }');
    save('cover-copy.mjs', (c = `import { natural, h2 } from '${here}biome.mjs';\n` + fix(c)));
    const t = read('cast.mjs');
    once(t, "'./cover.mjs'");
    const C = save('cast-copy.mjs', fix(t.replace("'./cover.mjs'", "'@@'")).replace("'@@'", "'./cover-copy.mjs'"));
    const [a, b, d, e, g] = await Promise.all([
      import(new URL('ground.mjs', dir)),
      import(new URL('plan.mjs', dir)),
      import(W),
      import(C),
      import(new URL('geo.mjs', dir)),
    ]);
    return { ...a, ...b, ...d, pack: e.pack, render: e.render, geo: g };
  })());
const EDGE = [-320, -300, 1080, 940];
// How far a point is from some outlines, 0 inside. The answer is toSeg()'s to the last bit: squares pick the edge, and
// Math.hypot, which is slow and rounds in a way of its own, is asked only about those that could be nearest.
// far: more than this need not be known exactly, only that it is more.
// nearTo(outlines) gets them ready for many questions; they must not change meanwhile.
const nearTo = Q => {
  const all = Q.map(p => {
    const b = [p, 1e9, 1e9, -1e9, -1e9];
    for (const [x, y] of p) {
      if (x < b[1]) b[1] = x;
      if (y < b[2]) b[2] = y;
      if (x > b[3]) b[3] = x;
      if (y > b[4]) b[4] = y;
    }
    return b;
  });
  return (x, y, far = 1e9) => {
    let best = far * far,
      d = 1e9;
    for (const [p, x0, y0, x1, y1] of all) {
      const u = x < x0 ? x0 - x : x > x1 ? x - x1 : 0,
        v = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
      if ((u * u + v * v) * 0.999999 > best) continue;
      let odd = false;
      const n = p.length;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const a = p[i],
          c = p[j];
        if (a[1] > y !== c[1] > y && x < ((c[0] - a[0]) * (y - a[1])) / (c[1] - a[1]) + a[0]) odd = !odd;
      }
      if (odd) return 0;
      for (let i = 0; i < n; i++) {
        const a = p[i],
          c = p[i + 1 === n ? 0 : i + 1],
          X = c[0] - a[0],
          Y = c[1] - a[1],
          t = Math.max(0, Math.min(1, ((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y || 1))),
          e = x - (a[0] + X * t),
          f = y - (a[1] + Y * t),
          q = e * e + f * f;
        if (q * 0.999999 > best) continue;
        const h = Math.hypot(e, f);
        if (h < d) d = h;
        if (q < best) best = q;
      }
    }
    return d;
  };
};
const near = (Q, x, y) => nearTo(Q)(x, y);
const hull = P => {
  const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    half = L => {
      const o = [];
      for (const q of L) {
        while (
          o.length > 1 &&
          (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <=
            1e-6
        )
          o.pop();
        o.push(q);
      }
      o.pop();
      return o;
    };
  return [...half(p), ...half(p.reverse())];
};
// Porches and decks stand on foundations too, though they aren't part of the main block.
function footing(s) {
  const F = (s.foot || []).filter(q => Math.abs(area(q)) > 0.5);
  if (!F.length) {
    let a = [1e9, 1e9],
      b = [-1e9, -1e9];
    for (let i = 0; i < s.n * 3; i++)
      if (s.pos[i * 3 + 2] > 3)
        for (const k of [0, 1]) {
          a[k] = Math.min(a[k], s.pos[i * 3 + k]);
          b[k] = Math.max(b[k], s.pos[i * 3 + k]);
        }
    F.push([a, [b[0], a[1]], b, [a[0], b[1]]]);
  }
  const main = F.slice(),
    off = nearTo(main),
    up = [],
    find = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    named = corners(s.n * 3),
    of = []; // rear wings and lean-tos: any low block joined to the house that reaches the ground
  for (let k = 0; k < s.n; k++) {
    const o = k * 9,
      p = s.pos,
      y = s.mats[s.mat[k]];
    if (s.piv?.[k] || y.type === 'leaf' || y.plant || Math.max(p[o + 2], p[o + 5], p[o + 8]) > 6.5) continue;
    const v0 = named(p[o], p[o + 1], p[o + 2]);
    if (v0 === up.length) up.push(v0);
    const v1 = named(p[o + 3], p[o + 4], p[o + 5]);
    if (v1 === up.length) up.push(v1);
    const v2 = named(p[o + 6], p[o + 7], p[o + 8]);
    if (v2 === up.length) up.push(v2);
    up[find(v1)] = find(v0);
    up[find(v2)] = find(v0);
    of.push(k, v0);
  }
  const G = new Map();
  for (let i = 0; i < of.length; i += 2) {
    const k = of[i],
      c = find(of[i + 1]),
      g = G.get(c) || { lo: 9, hi: 0, p: [] };
    for (let q = 0; q < 9; q += 3) {
      const z = s.pos[k * 9 + q + 2];
      g.lo = Math.min(g.lo, z);
      g.hi = Math.max(g.hi, z);
      g.p.push([s.pos[k * 9 + q], s.pos[k * 9 + q + 1]]);
    }
    G.set(c, g);
  }
  for (const g of G.values()) {
    if (g.lo > 0.3 || g.hi < 1.9) continue;
    const h = hull(g.p);
    if (
      h.length < 3 ||
      Math.abs(area(h)) < 2.4 ||
      Math.abs(area(h)) > 90 ||
      h.every(q => off(...q, 1) < 0.1) ||
      !h.some(q => off(...q, 1) < 0.45)
    )
      continue;
    F.push(h);
  }
  for (let k = 0; k < s.n; k++) {
    const o = k * 9,
      p = s.pos,
      z = p[o + 2];
    if (z < 0.22 || z > 1.3 || Math.abs(p[o + 5] - z) > 0.01 || Math.abs(p[o + 8] - z) > 0.01 || s.piv?.[k]) continue;
    const y = s.mats[s.mat[k]];
    if (y.type === 'leaf' || y.plant || y.type === 'metal') continue;
    const q = [
      [p[o], p[o + 1]],
      [p[o + 3], p[o + 4]],
      [p[o + 6], p[o + 7]],
    ];
    if (Math.abs(area(q)) < 1.2) continue;
    const d = off(...mean(q), 2.7);
    if (d > 2.6 || d < 0.05) continue;
    F.push(q);
  }
  return F;
}
// Which side of a triangle, seen from above, is the longest, if that is longer than G: 0 from a to b, 1, 2, or -1. As
// Math.hypot would have it, which is only asked when it is close.
const longest = (a, b, c, G) => {
  const u = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2,
    v = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2,
    w = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2,
    m = Math.max(u, v, w),
    g = G * G;
  if (m < g * 0.999999) return -1;
  const i = u === m ? 0 : v === m ? 1 : 2,
    n = i === 0 ? Math.max(v, w) : i === 1 ? Math.max(u, w) : Math.max(u, v);
  if (m > g * 1.000001 && n < m * 0.999999) return i;
  const l = [
      Math.hypot(a[0] - b[0], a[1] - b[1]),
      Math.hypot(b[0] - c[0], b[1] - c[1]),
      Math.hypot(c[0] - a[0], c[1] - a[1]),
    ],
    k = Math.max(...l);
  return k > G ? l.indexOf(k) : -1;
};
const yes = (p, [x, y]) => p.some(q => inPoly(q, [x, y]));

// Fit one finished building to the ground. F: its floor level. H(x, y): the ground. Heights stay relative to the floor.
export function settle(s, F, H, seed = 1, hidden = () => false) {
  const S = 0.25,
    seen = new Map(),
    off = nearTo(s.foot),
    D = (x, y) => {
      const i = Math.round(x / S),
        j = Math.round(y / S),
        k = i * 1e5 + j;
      let d = seen.get(k);
      if (d === undefined) seen.set(k, (d = off(i * S, j * S, 2.7 /* beyond 2.6 m it is all the same */)));
      return d;
    },
    dz = (x, y) => H(x, y) - F,
    np = s.pins?.length || 0,
    low = new Float32Array(np).fill(1e9),
    move = new Float32Array(np),
    n = s.n,
    pos = s.pos.slice(0, n * 9),
    mat = s.mat.slice(0, n),
    sd = s.seed.slice(0, n),
    piv = s.piv?.slice(0, n);
  if (piv) {
    for (let k = 0; k < n; k++)
      if (piv[k]) low[piv[k]] = Math.min(low[piv[k]], pos[k * 9 + 2], pos[k * 9 + 5], pos[k * 9 + 8]);
    const base = [];
    for (let k = 1; k < np; k++) {
      const [x, y] = s.pins[k],
        d = D(x, y);
      if (d < 0.3) continue;
      if (low[k] < 0.6 || d > 2.6) {
        move[k] = dz(x, y) * (low[k] < 0.6 ? sm((d - 0.2) / 1.3) : 1);
        base.push(k);
      }
    }
    for (let k = 1; k < np; k++)
      if (!move[k] && low[k] < 1e8 && low[k] >= 0.6) {
        const [x, y] = s.pins[k];
        if (D(x, y) < 0.3) continue;
        const b = base.find(b => Math.hypot(s.pins[b][0] - x, s.pins[b][1] - y) < 0.8);
        if (b) move[k] = move[b];
      }
  }
  // Windows, doors and marks that know their own corner (m.spot): it goes along with the glass. reach(): from what
  // height to what height each stands.
  const reach = (P, M, n) => {
      const o = new Map();
      for (let k = 0; k < n; k++)
        if (s.mats[M[k]].spot) {
          const z = [P[k * 9 + 2], P[k * 9 + 5], P[k * 9 + 8]],
            q = o.get(M[k]) || [1e9, -1e9];
          o.set(M[k], [Math.min(q[0], ...z), Math.max(q[1], ...z)]);
        }
      return o;
    },
    stood = reach(pos, mat, n);
  s.n = 0;
  const pin = s.pin;
  s.pin = 0;
  const G = 1.3,
    vert = (x, y, z) => {
      const d = D(x, y);
      if (d < 0.25) return z;
      const w = z < 2.4 ? sm((d - 0.2) / 1.3) : d > 2.6 ? 1 : 0;
      return z + w * dz(x, y) + (z < 0.12 ? 0.035 * w : 0);
    },
    put = (a, b, c, k, deep) => {
      const i = longest(a, b, c, G);
      if (i >= 0 && deep < 14) {
        const [p, q, o] = i === 0 ? [a, b, c] : i === 1 ? [b, c, a] : [c, a, b],
          h = p.map((v, j) => (v + q[j]) / 2);
        put(p, h, o, k, deep + 1);
        put(h, q, o, k, deep + 1);
        return;
      }
      s.tri([a[0], a[1], vert(...a)], [b[0], b[1], vert(...b)], [c[0], c[1], vert(...c)], mat[k], sd[k]);
    };
  // Sheds, benches and other small things keep their shape: every group of joined faces standing clear of the walls
  // moves up or down as one.
  const whole = new Float32Array(n).fill(NaN),
    up = [],
    find = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    named = corners(n * 3),
    of = new Int32Array(n).fill(-1);
  for (let k = 0; k < n; k++) {
    if (piv?.[k]) continue;
    const o = k * 9,
      hi = Math.max(pos[o + 2], pos[o + 5], pos[o + 8]);
    if (hi < 0.12 || hi > 4.8 || D(pos[o], pos[o + 1]) < 0.25 || D(pos[o + 3], pos[o + 4]) < 0.25) continue;
    const v0 = named(pos[o], pos[o + 1], pos[o + 2]);
    if (v0 === up.length) up.push(v0);
    const v1 = named(pos[o + 3], pos[o + 4], pos[o + 5]);
    if (v1 === up.length) up.push(v1);
    const v2 = named(pos[o + 6], pos[o + 7], pos[o + 8]);
    if (v2 === up.length) up.push(v2);
    up[find(v1)] = find(v0);
    up[find(v2)] = find(v0);
    of[k] = v0;
  }
  const box = new Map();
  for (let k = 0; k < n; k++)
    if (of[k] >= 0) {
      const c = find(of[k]),
        b = box.get(c) || [1e9, 1e9, -1e9, -1e9, 9];
      for (let q = 0; q < 9; q += 3) {
        const x = pos[k * 9 + q],
          y = pos[k * 9 + q + 1];
        b[0] = Math.min(b[0], x);
        b[1] = Math.min(b[1], y);
        b[2] = Math.max(b[2], x);
        b[3] = Math.max(b[3], y);
        b[4] = Math.min(b[4], D(x, y));
      }
      box.set(c, b);
    }
  for (let k = 0; k < n; k++)
    if (of[k] >= 0) {
      const b = box.get(find(of[k]));
      if (b[4] > 0.25 && Math.max(b[2] - b[0], b[3] - b[1]) < 8) {
        b[5] ??= dz((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) - 0.12;
        whole[k] = b[5];
      }
    }
  for (let k = 0; k < n; k++) {
    const o = k * 9,
      a = [pos[o], pos[o + 1], pos[o + 2]],
      b = [pos[o + 3], pos[o + 4], pos[o + 5]],
      c = [pos[o + 6], pos[o + 7], pos[o + 8]],
      q = piv?.[k] || 0;
    if (q) {
      const m = move[q];
      a[2] += m;
      b[2] += m;
      c[2] += m;
      s.tri(a, b, c, mat[k], sd[k]);
      continue;
    }
    if (whole[k] === whole[k]) {
      const m = whole[k];
      a[2] += m;
      b[2] += m;
      c[2] += m;
      s.tri(a, b, c, mat[k], sd[k]);
      continue;
    }
    const lo = Math.min(a[2], b[2], c[2]),
      hi = Math.max(a[2], b[2], c[2]);
    if (hi < 0.1 && s.mats[mat[k]].type === 'grass') continue;
    const da = D(a[0], a[1]),
      db = D(b[0], b[1]),
      dc = D(c[0], c[1]);
    if (
      (lo > 2.4 && Math.max(da, db, dc) < 2.6) ||
      (hi < 2.4 && hi - lo > 0.3 && Math.max(da, db, dc) < 0.25) ||
      (lo > 0.12 && Math.max(da, db, dc) < 0.25)
    ) {
      s.tri(a, b, c, mat[k], sd[k]);
      continue;
    }
    if (hi < 0.12) {
      const m = s.mats[mat[k]];
      (s.slabs ||= []).push({
        p: [
          [a[0], a[1]],
          [b[0], b[1]],
          [c[0], c[1]],
        ],
        z: hi,
        type: m.type,
        c: m.c,
      });
    } else if (hi < 2.4) put(a, b, c, k, 0);
    else s.tri([a[0], a[1], vert(...a)], [b[0], b[1], vert(...b)], [c[0], c[1], vert(...c)], mat[k], sd[k]);
  }
  if (stood.size)
    for (const [k, [a, b]] of reach(s.pos, s.mat, s.n)) {
      const [p, q] = stood.get(k),
        m = s.mats[k];
      if (Math.abs(a - p) + Math.abs(b - q) > 0.004) {
        m.spot = [m.spot[0], m.spot[1], m.spot[2] + a - p];
        if (q > p) m.high *= (b - a) / (q - p);
      }
    }
  // Foundations: stone from the floor down to the ground, wherever the ground falls away.
  const r = rng(seed * 71 + 3),
    base = s.material(
      r() < 0.6
        ? { type: 'stone', c: srgb(r.pick([0x8a8074, 0x7c766c, 0x968a78])), age: 0.5 }
        : { type: 'brick', c: srgb(r.pick([0x7a4a38, 0x6c4a3c])), age: 0.5 },
    );
  const glass = s.material({ type: 'glass', c: srgb(0x2c3238), age: 0.3 }),
    trim = s.material({ type: 'plain', c: srgb(0xb8ac98), age: 0.4 }),
    wood = r() < 0.5;
  let hung = 0;
  for (const f of s.foot) {
    const sgn = area(f) > 0 ? 1 : -1;
    for (let i = 0; i < f.length; i++) {
      const a = f[i],
        b = f[(i + 1) % f.length],
        L = dist(a, b);
      if (L < 0.15) continue;
      const m = Math.max(1, Math.ceil(L / 2)),
        u = unit(sub(b, a)),
        nn = [u[1] * sgn, -u[0] * sgn];
      for (let j = 0; j < m; j++) {
        const p = mixp(a, b, j / m),
          q = mixp(a, b, (j + 1) / m),
          e = mixp(p, q, 0.5);
        if (yes(s.foot, add(e, nn, 0.12))) continue;
        const zp = dz(...add(p, nn, 0.3)),
          zq = dz(...add(q, nn, 0.3));
        if (Math.min(zp, zq) > -0.03 || (hidden(...add(e, nn, 0.3)) && hidden(...add(e, nn, 1)))) continue;
        hung = Math.max(hung, -zp, -zq);
        const P = add(p, nn, 0.07),
          Q = add(q, nn, 0.07);
        s.quad([...P, Math.min(0, zp) - 0.5], [...Q, Math.min(0, zq) - 0.5], [...Q, 0.06], [...P, 0.06], base);
        s.quad([...P, 0.06], [...Q, 0.06], [...q, 0.06], [...p, 0.06], base);
        if (Math.max(zp, zq) < -1.75 && L > 2.6 && dist(p, q) > 1.3) {
          const at = (t, d, z) => [...add(mixp(p, q, t), nn, d), z],
            pane = (t, w, z0, z1, m, d) => {
              const k = w / dist(p, q) / 2;
              s.quad(at(t - k, d, z0), at(t + k, d, z0), at(t + k, d, z1), at(t - k, d, z1), m);
            };
          for (let z = -0.45; z - 1.15 > Math.max(zp, zq) + 0.25; z -= 2.9) {
            pane(0.5, 1.12, z - 1.2, z + 0.1, trim, 0.09);
            pane(0.5, 0.86, z - 1.06, z, glass, 0.11);
          }
        }
      }
    }
  }
  s.pin = pin;
  return hung;
}
const PICK = {
    office: [
      ['paved', 4],
      ['asphalt', 4],
      ['setts', 2],
    ],
    deco: [
      ['paved', 5],
      ['asphalt', 3],
    ],
    modern: [
      ['paved', 3],
      ['asphalt', 4],
      ['lawn', 2],
    ],
    shops: [
      ['asphalt', 3],
      ['gravel', 3],
      ['earth', 2],
      ['setts', 2],
    ],
    walkup: [
      ['paved', 2],
      ['earth', 2],
      ['lawn', 3],
      ['rough', 1.5],
      ['gravel', 1],
    ],
    rowhouses: [
      ['lawn', 4],
      ['beds', 3],
      ['rough', 1.4],
      ['paved', 1],
    ],
    house: [
      ['lawn', 5],
      ['beds', 2],
      ['rough', 2],
    ],
    factory: [
      ['asphalt', 3],
      ['gravel', 3],
      ['earth', 3],
    ],
  },
  INNER = {
    town: [
      ['asphalt', 5],
      ['paved', 2],
      ['gravel', 2],
      ['setts', 1],
    ],
    home: [
      ['lawn', 3],
      ['allotment', 3],
      ['rough', 2.4],
      ['planting', 1.6],
    ],
  };
const pick = (L, t) => {
  let k = t * L.reduce((s, q) => s + q[1], 0);
  for (const [n, w] of L) if ((k -= w) <= 0) return n;
  return L[0][0];
};
export const ALT = ['walkup', 'shops', 'house'],
  era = i => Math.round(1884 + ((i * 37) % 61));
export const tryLot = (l, st, lod) => {
  for (const k of new Set([l.use, ...ALT])) {
    const b = build(k, l.id, l, st, lod);
    if (b) {
      b.kit = k;
      return b;
    }
  }
  return null;
};

// Streets are built up or cut into the hill. Carry that change of level smoothly into the blocks beside them, fading
// out over some 30 m, instead of ending it in a cliff.
function spread(g, P, G, Raster) {
  const { nx, ny } = G,
    n = nx * ny,
    o = new Float32Array(n),
    fixed = new Uint8Array(n);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i,
        x = i * 2,
        y = j * 2;
      if (P.R.get(x, y) === 1) {
        fixed[k] = 1;
        o[k] = G.a[k] - g.h.a[k];
      } else if (!P.culvert && g.brookDist.at(x, y) < 3.5) fixed[k] = 1;
      else if (!i || !j || i === nx - 1 || j === ny - 1) fixed[k] = 1;
    }
  for (let p = 0; p < 70; p++)
    for (let q = 0; q < n; q++) {
      const k = p & 1 ? n - 1 - q : q;
      if (!fixed[k]) o[k] = (o[k - 1] + o[k + 1] + o[k - nx] + o[k + nx]) * 0.249;
    }
  for (let k = 0; k < n; k++)
    if (!(fixed[k] && P.R.get((k % nx) * 2, Math.floor(k / nx) * 2) === 1)) G.a[k] = g.h.a[k] + o[k];
}

export async function town(g, P, o = {}) {
  const W = await planner(),
    { Raster, nearest, resample } = W.geo,
    t0 = performance.now(),
    { Z: G2 } = W.grade(g, { ...P, lots: [] }),
    Z = new Raster(g.W, g.D, 1).fill((x, y) => G2.at(x, y)),
    coarse = new Raster(EDGE[2] - EDGE[0], EDGE[3] - EDGE[1], 10).fill((x, y) => g.z(x + EDGE[0], y + EDGE[1])),
    h = (x, y) => (x > 0 && y > 0 && x < g.W && y < g.D ? Z.at(x, y) : coarse.at(x - EDGE[0], y - EDGE[1])),
    tally = {},
    stats = { hung: 0, worst: 0 },
    nx = Z.nx,
    ny = Z.ny,
    at = (x, y) => Math.round(y) * nx + Math.round(x),
    inside = (x, y) => x >= 0 && y >= 0 && x <= g.W && y <= g.D,
    street = new Uint8Array(nx * ny);
  spread(g, P, G2, Raster);
  Z.fill((x, y) => G2.at(x, y));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) street[j * nx + i] = P.R.get(i, j) === 1 ? 1 : 0;
  const view = o.area || EDGE,
    seen = (p, m = 45) => p[0] > view[0] - m && p[0] < view[2] + m && p[1] > view[1] - m && p[1] < view[3] + m,
    C = cut(P, { centre: o.centre || [380, 300], height: (x, y) => Z.at(x, y) }),
    models = [null],
    copies = [[0, 0, 0, 0, 0]],
    put = f => (models.push(f), models.length - 1),
    rn = rng(911),
    climate = o.climate || 'temperate',
    book = plantBook(climate, o.lod),
    hide = new Set(o.hide || []),
    B0 = [];
  // 1. Buildings and their floors.
  const floorOf = pts => {
    const z = pts.map(p => Z.at(...p)),
      mid = z.reduce((a, b) => a + b, 0) / z.length;
    return Math.max(mid, Math.max(...z) - 0.45);
  };
  for (const l of C.lots) {
    if (!seen(mean(l.poly))) continue;
    const b = tryLot(l, { year: 1962, age: 0.22, built: era(l.id), ...o.state }, o.lod);
    if (!b) {
      l.empty = 1;
      tally.none = (tally.none || 0) + 1;
      continue;
    }
    const k = b.kit + ' ' + b.way;
    tally[k] = (tally[k] || 0) + 1;
    const s = b.s;
    s.foot = footing(s);
    const pts = [];
    l.poly.forEach((a, i) => {
      if (l.street[i]) for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) pts.push(mixp(a, l.poly[(i + 1) % l.poly.length], t));
    });
    const front = b.q
      ? [0.1, 0.5, 0.9].map(t => mixp(b.q.Q[0], b.q.Q[1], t))
      : b.way === 'L' || !pts.length
        ? pts
        : b.c.F;
    B0.push({ s, F: floorOf(front.length ? front : [mean(l.poly)]), seed: l.id, lot: l, kit: b.kit });
  }
  const model = f => {
      const s = new Scene();
      f(s, rng(7));
      return s;
    },
    civic = (src, x, y, a, l) => {
      if (!seen([x, y])) return;
      const s = new Scene();
      for (const k of ['pos', 'mat', 'seed']) s[k] = src[k].slice(0);
      s.cap = src.cap;
      s.n = src.n;
      s.mats = src.mats;
      s.masses = src.masses.map(q => q.slice());
      turn(s, [x, y], a);
      s.foot = footing(s);
      const pts = s.foot.flat();
      B0.push({
        s,
        F: l
          ? floorOf(
              [
                [0.2, 0],
                [0.5, 0],
                [0.8, 0],
              ].map(([u]) => [l.x + Math.cos(l.a) * l.W * u, l.y + Math.sin(l.a) * l.W * u]),
            )
          : pts.reduce((q, p) => q + h(...p) / pts.length, 0) + 0.3,
        seed: 9,
      });
    };
  for (const l of P.lots) if (l.kit === 'school') civic(W.school(), l.x, l.y, l.a, l);
  const rd = nearest(g.road, ...g.anchor),
    ra = Math.atan2(rd.ty, rd.tx);
  civic(
    W.church(),
    ...g.landmark,
    P.hand === 'kettering' ? Math.atan2(g.landmark[1] - g.anchor[1], g.landmark[0] - g.anchor[0]) - Math.PI / 2 : 0,
  );
  civic(W.station(), g.anchor[0] + Math.sin(ra) * 17, g.anchor[1] - Math.cos(ra) * 17, ra);
  // 2. Ground meets walls: a gentle terrace round each building, never steeper than a bank, never above the floor at
  // the wall.
  const nd = new Float32Array(nx * ny).fill(1e9),
    nf = new Float32Array(nx * ny);
  for (const b of B0) {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const f of b.s.foot)
      for (const [x, y] of f) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    for (let j = Math.max(0, Math.floor(y0 - 14)); j <= Math.min(ny - 1, y1 + 14); j++)
      for (let i = Math.max(0, Math.floor(x0 - 14)); i <= Math.min(nx - 1, x1 + 14); i++) {
        const k = j * nx + i,
          d = near(b.s.foot, i, j);
        if (d < nd[k]) {
          nd[k] = d;
          nf[k] = b.F;
        }
      }
  }
  const lim = k => {
    const d = nd[k],
      F = nf[k];
    if (d > 13) return;
    if (d < 0.01) {
      Z.a[k] = Math.min(Z.a[k], F - 0.08);
      return;
    }
    Z.a[k] = Math.max(F - 2.2 - 0.5 * d, Math.min(F - 0.04 + 0.5 * Math.max(0, d - 0.7), Z.a[k]));
  };
  for (let k = 0; k < nd.length; k++)
    if (!street[k]) {
      if (nd[k] < 13 && nd[k] > 0.01) Z.a[k] += (nf[k] - Z.a[k]) * 0.55 * Math.exp(-nd[k] / 5);
      lim(k);
    }
  for (let q = 0; q < 3; q++) {
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i;
        if (street[k] || nd[k] > 13 || nd[k] < 0.01) continue;
        Z.a[k] = Z.a[k] * 0.5 + (Z.a[k - 1] + Z.a[k + 1] + Z.a[k - nx] + Z.a[k + nx]) / 8;
      }
    for (let k = 0; k < nd.length; k++) if (!street[k]) lim(k);
  }
  {
    const src = Z.a.slice(),
      near8 = [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1];
    for (let pass = 0; pass < 2; pass++) {
      const from = pass ? Z.a.slice() : src;
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const k = j * nx + i;
          if (street[k] || nd[k] > 0.01) continue;
          let s = 0,
            n = 0;
          for (const q of near8)
            if (nd[k + q] > 0.01) {
              s += from[k + q];
              n++;
            }
          if (n) Z.a[k] = Math.min(nf[k] - 0.08, s / n);
        }
    }
  } // under the walls the ground carries on level, so its line along the wall is smooth
  const under = (x, y) =>
    inside(x, y) &&
    [0, 1, 2, 3].every(
      q => nd[Math.min(ny - 1, Math.floor(y) + (q >> 1)) * nx + Math.min(nx - 1, Math.floor(x) + (q & 1))] < 0.01,
    );
  const events = [];
  for (const b of B0) {
    const v = settle(b.s, b.F, h, b.seed, under);
    if (v > 0.05) stats.hung++;
    if (v > 2.6)
      (stats.tall ||= []).push(
        [b.kit, b.lot?.kind, b.lot ? mean(b.lot.poly).map(Math.round).join() : '', +v.toFixed(1)].join(' '),
      );
    stats.worst = Math.max(stats.worst, v);
    copies.push([(b.model = put(b.s)), 0, 0, b.F, 0]);
  }
  // The same building in other conditions, on the same spot: what a fire or a collapse swaps in. event: { at: [x, y],
  // states: [...] }
  if (o.event) {
    const distance = b => dist(mean(b.lot.poly), o.event.at);
    const lots = B0.filter(b => b.lot).sort((a, b) => distance(a) - distance(b));
    for (const b of lots.slice(0, o.event.count || 1)) {
      const S = o.event.states.map(st => {
        const { s } = tryLot(b.lot, { year: 1962, age: 0.22, built: era(b.lot.id), ...o.state, ...st }, o.lod);
        s.foot = b.s.foot;
        settle(s, b.F, h, b.seed, under);
        return s;
      });
      events.push({ b, S });
    }
  }
  // 3. What the ground is used for.
  const codes = new Uint8Array(nx * ny),
    block = new Uint16Array(nx * ny),
    turnOf = [0],
    fillPoly = (p, f) => {
      const X = p.map(q => q[0]),
        Y = p.map(q => q[1]);
      for (let j = Math.max(0, Math.floor(Math.min(...Y))); j <= Math.min(ny - 1, Math.max(...Y) + 1); j++)
        for (let i = Math.max(0, Math.floor(Math.min(...X))); i <= Math.min(nx - 1, Math.max(...X) + 1); i++)
          if (inPoly(p, [i, j])) f(j * nx + i, i, j);
    },
    inner = [],
    ctr = o.centre || [380, 300];
  C.blocks.forEach((b, i) => {
    const L = C.lots.filter(l => l.block === i + 1),
      busy = L.length ? L.filter(l => ['office', 'deco', 'modern', 'shops'].includes(l.use)).length / L.length : 0,
      spare = Math.abs(area(b.poly)) - L.reduce((s, l) => s + Math.abs(area(l.poly)), 0),
      k = L.length && spare < 4200 ? pick(busy > 0.45 ? INNER.town : INNER.home, h2(i, 5)) : null;
    let bd = 0,
      a = 0;
    b.poly.forEach((p, q) => {
      const e = b.poly[(q + 1) % b.poly.length],
        d = dist(p, e);
      if (d > bd) {
        bd = d;
        a = Math.atan2(e[1] - p[1], e[0] - p[0]);
      }
    });
    turnOf.push(a);
    fillPoly(b.poly, (q, x, y) => {
      if (b.holes.some(H => inPoly(H, [x, y]))) return;
      block[q] = i + 1;
      if (k) codes[q] = YARD[k];
    });
    inner.push({ kind: k, a, b, id: i + 1 });
  });
  C.lots.forEach(l =>
    fillPoly(l.poly, q => (codes[q] = l.code = l.empty ? YARD.rough : YARD[pick(PICK[l.use], h2(l.id, 3))])),
  );
  C.greens.forEach((q, i) =>
    fillPoly(q.poly, k => (codes[k] = YARD[h2(i, 9) < 0.5 ? 'planting' : h2(i, 9) < 0.8 ? 'lawn' : 'paved'])),
  );
  for (const l of P.lots)
    if (l.kit === 'school') {
      const c = Math.cos(l.a),
        s = Math.sin(l.a);
      fillPoly(
        [
          [0, 0],
          [l.W, 0],
          [l.W, l.D],
          [0, l.D],
        ].map(([u, v]) => [l.x + c * u - s * v, l.y + s * u + c * v]),
        k => {
          codes[k] = YARD.lawn;
          block[k] ||= 1;
        },
      );
    }
  // The same at 25 cm, with every path, drive and paved yard that comes with a building. Uses run on a little under the
  // pavement, so grass can creep over it.
  const Q = 4,
    fx = (nx - 1) * Q,
    fy = (ny - 1) * Q,
    uses = new Uint8Array(fx * fy),
    pal = [],
    palId = new Map(),
    fineFill = (p, v) => {
      const X = p.map(q => q[0]),
        Y = p.map(q => q[1]);
      for (let j = Math.max(0, Math.floor(Math.min(...Y) * Q)); j <= Math.min(fy - 1, Math.max(...Y) * Q); j++)
        for (let i = Math.max(0, Math.floor(Math.min(...X) * Q)); i <= Math.min(fx - 1, Math.max(...X) * Q); i++)
          if (inPoly(p, [(i + 0.5) / Q, (j + 0.5) / Q])) uses[j * fx + i] = v;
    };
  for (let j = 0; j < fy; j++)
    for (let i = 0; i < fx; i++) uses[j * fx + i] = codes[Math.round((j + 0.5) / Q) * nx + Math.round((i + 0.5) / Q)];
  C.lots.forEach(l => {
    const c = codes[at(...l.poly.reduce((a, p) => [a[0] + p[0] / l.poly.length, a[1] + p[1] / l.poly.length], [0, 0]))];
    if (c) fineFill(l.poly, l.code ?? c);
  });
  const slabs = B0.flatMap(b => b.s.slabs || []).sort((a, b) => a.z - b.z);
  for (const q of slabs) {
    const k = q.type + q.c.map(v => Math.round(v * 40));
    let v = palId.get(k);
    if (v === undefined) {
      v = pal.length < 200 ? pal.push({ type: q.type, c: q.c }) - 1 : 0;
      palId.set(k, v);
    }
    fineFill(q.p, 20 + v);
  }
  for (let q = 0; q < 7; q++) {
    const src = uses.slice();
    for (let j = 1; j < fy - 1; j++)
      for (let i = 1; i < fx - 1; i++) {
        const k = j * fx + i;
        if (!src[k] && street[Math.round((j + 0.5) / Q) * nx + Math.round((i + 0.5) / Q)])
          uses[k] = src[k - 1] || src[k + 1] || src[k - fx] || src[k + fx];
      }
  }
  const walls = new Float32Array(nd.length).map((_, k) => Math.min(14, nd[k]));
  // 4. Wet, wooded, worn: slow-changing maps that the habitat rules read.
  const ras = (r, x0, y0) => ({ x0, y0, c: r.c, nx: r.nx, ny: r.ny, a: share(r.a) }),
    big = c => new Raster(EDGE[2] - EDGE[0], EDGE[3] - EDGE[1], c),
    brook = (x, y) => nearest(g.brook, x, y),
    wide = coarse.blur(60),
    wet = big(6).fill((X, Y) => {
      const x = X + EDGE[0],
        y = Y + EDGE[1],
        b = brook(x, y),
        rise = h(x, y) - h(b.x, b.y);
      return cl(
        1.05 * Math.exp(-b.d / 42) * Math.exp(-Math.max(0, rise - 0.8) / 3.2) +
          cl((wide.at(X, Y) - h(x, y)) * 0.3) * 0.7,
      );
    }),
    wood = big(10).fill((x, y) => g.woods(x + EDGE[0], y + EDGE[1])),
    town = big(5).fill(() => 1e3);
  {
    const q = [];
    for (let j = 0; j < town.ny; j++)
      for (let i = 0; i < town.nx; i++) {
        const x = i * 5 + EDGE[0],
          y = j * 5 + EDGE[1];
        if (inside(x, y) && (street[at(x, y)] || nd[at(x, y)] < 3)) town.a[j * town.nx + i] = 0;
      }
    for (let p = 0; p < 2; p++)
      for (let u = 0; u < town.a.length; u++) {
        const k = p ? town.a.length - 1 - u : u,
          i = k % town.nx,
          sg = p ? 1 : -1;
        for (const [d, w] of [
          [sg, 5],
          [sg * town.nx, 5],
          [sg * (town.nx + 1), 7.07],
          [sg * (town.nx - 1), 7.07],
        ]) {
          const v = town.a[k + d];
          if (v !== undefined && v + w < town.a[k]) town.a[k] = v + w;
        }
      }
  }
  const bio = {
    climate,
    wet: ras(wet, EDGE[0], EDGE[1]),
    wood: ras(wood, EDGE[0], EDGE[1]),
    town: ras(town, EDGE[0], EDGE[1]),
    uses: { nx: fx, ny: fy, q: Q, a: share(uses) },
    pal,
    foot: { x0: 0, y0: 0, c: 1, nx, ny, a: share(walls) },
    nx,
    ny,
    block: share(block),
    turn: turnOf,
  };
  // 5. The ground sheet, plants, and what stands in the streets.
  const land = new Scene();
  land.material({ type: 'ground', c: [1, 1, 1] });
  const sheet = (R, x0, y0, skip, sink) => {
    for (let j = 0; j < R.ny - 1; j++)
      for (let i = 0; i < R.nx - 1; i++) {
        const x = x0 + i * R.c,
          y = y0 + j * R.c;
        if (skip && skip(x, y, R.c)) continue;
        const v = (a, b) => [x + a * R.c, y + b * R.c, R.a[(j + b) * R.nx + i + a] - sink];
        land.quad(v(0, 0), v(1, 0), v(1, 1), v(0, 1), 0);
      }
  };
  sheet(Z, 0, 0, (x, y) => !seen([x, y], 60), 0);
  sheet(coarse, EDGE[0], EDGE[1], (x, y, c) => x > 4 && y > 4 && x + c < g.W - 4 && y + c < g.D - 4, 0.35);
  models[0] = land;
  const ids = {},
    plant = (k, x, y, t = rn(), a = rn() * 6.283) => {
      if (hide.has(k)) return;
      const L = book[k];
      let i = Math.floor(t * L.length);
      if (L.share) {
        let q = t * L.share.reduce((s, v) => s + v, 0);
        i = L.share.findIndex(v => (q -= v) <= 0);
        if (i < 0) i = 0;
      }
      const key = k + i;
      ids[key] ??= put(L[i]);
      copies.push([ids[key], x, y, h(x, y) - 0.06, a]);
    },
    thing = (k, f) => (ids[k] ??= put(model(f))),
    code = (x, y) => (inside(x, y) ? P.R.get(x, y) : 5),
    room = (x, y, r) => {
      if (!inside(x, y)) return true;
      if (nd[at(x, y)] < r + 0.8) return false;
      for (let i = 0; i < 6; i++) {
        const X = x + Math.cos(i * 1.047) * r,
          Y = y + Math.sin(i * 1.047) * r;
        if (inside(X, Y) && street[at(X, Y)]) return false;
      }
      return true;
    };
  const area_ = [
      Math.max(EDGE[0] + 8, view[0] - 30),
      Math.max(EDGE[1] + 8, view[1] - 30),
      Math.min(EDGE[2] - 8, view[2] + 30),
      Math.min(EDGE[3] - 8, view[3] + 30),
    ],
    slope = (x, y) => [(h(x + 1.5, y) - h(x - 1.5, y)) / 3, (h(x, y + 1.5) - h(x, y - 1.5)) / 3];
  const far = (x, y) => dist([x, y], g.landmark) > 22 && dist([x, y], g.anchor) > 32 && nearest(g.road, x, y).d > 8;
  stats.plants = plantOut(
    bio,
    area_,
    slope,
    (x, y) => (P.culvert && inside(x, y) && code(x, y) !== 5 ? 1e9 : brook(x, y).d),
    (x, y, r) => !(inside(x, y) && (codes[at(x, y)] || code(x, y) === 4)) && far(x, y) && room(x, y, r),
    (k, x, y, t, a) => plant(k, x, y, t, a),
    o.density ?? 1,
  );
  for (let y = area_[1]; y < area_[3]; y += 3.4)
    for (let x = area_[0]; x < area_[2]; x += 3.4) {
      const X = x + rn() * 3,
        Y = y + rn() * 3,
        a = rn(),
        b = rn();
      if (!inside(X, Y)) continue;
      const c = codes[at(X, Y)],
        d = nd[at(X, Y)];
      if (!c || d < 3 || street[at(X, Y)]) continue;
      const T = {
        [YARD.lawn]: [0.035, 0.05],
        [YARD.rough]: [0.08, 0.3],
        [YARD.beds]: [0.03, 0.12],
        [YARD.allotment]: [0.012, 0.08],
        [YARD.planting]: [0.16, 0.55],
        [YARD.earth]: [0.02, 0.06],
        [YARD.gravel]: [0.01, 0.04],
        [YARD.paved]: [0.012, 0.01],
        [YARD.setts]: [0.008, 0],
        [YARD.asphalt]: [0.004, 0.01],
      }[c];
      if (a < T[0]) {
        if (d > 4.2 && room(X, Y, 2)) plant('open', X, Y);
      } else if (a < T[0] + T[1]) {
        if (room(X, Y, 0.7)) plant(b < 0.7 ? 'shrub' : 'tuft', X, Y);
      }
    }
  const soft = new Set([0, YARD.lawn, YARD.earth, YARD.beds, YARD.rough, YARD.planting, YARD.gravel]),
    useAt = (x, y) =>
      inside(x, y) ? uses[Math.min(fy - 1, Math.floor(y * Q)) * fx + Math.min(fx - 1, Math.floor(x * Q))] : 0;
  for (const b of B0)
    for (const f of b.s.foot) {
      const sg = area(f) > 0 ? 1 : -1;
      f.forEach((a, i) => {
        const e = f[(i + 1) % f.length],
          L = dist(a, e),
          u = unit(sub(e, a)),
          n = [u[1] * sg, -u[0] * sg];
        for (let d = 0.4; d < L; d += 0.9) {
          const t = h2(Math.round((a[0] + d) * 9), Math.round(a[1] * 9), 71);
          if (t > 0.42) continue;
          const p = add(add(a, u, d + t), n, 0.35 + t * 0.8);
          if (!inside(...p) || street[at(...p)] || !soft.has(useAt(...p)) || yes(b.s.foot, p)) continue;
          plant(t < 0.1 ? 'shrub' : t < 0.13 ? 'fern' : 'tuft', ...p, rn() * 0.55);
        }
      });
    }
  // Fences along back boundaries, and cars parked in rows where a block's middle is paved.
  const rail = thing('rail', s =>
      K.fence(s, 0, 0, 2, 0, s.material({ type: 'wood', c: srgb(0x8a7a64), age: 0.5 }), 1.2),
    ),
    wall = thing('wall', s =>
      s.box(0, -0.12, -0.5, 2.02, 0.12, 1.3, s.material({ type: 'brick', c: srgb(0x8a5a44), age: 0.5 })),
    ),
    car = Array.from({ length: 7 }, (_, i) => thing('car' + i, s => K.car(s, rng(i + 3), 0, 0, 0))),
    used = new Set();
  for (const l of C.lots) {
    if (!seen(mean(l.poly), 10)) continue;
    const kind = ['house', 'rowhouses', 'walkup'].includes(l.use) ? (h2(l.block, 21) < 0.5 ? rail : wall) : wall;
    if (h2(l.id, 22) < 0.15) continue;
    l.poly.forEach((a, i) => {
      if (l.street[i]) return;
      const b = l.poly[(i + 1) % l.poly.length],
        L = dist(a, b),
        n = Math.floor(L / 2),
        t = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let q = 0; q < n; q++) {
        const p = mixp(a, b, (q * 2) / L),
          m = mixp(a, b, (q * 2 + 1) / L),
          k = Math.round(m[0] / 1.4) + ',' + Math.round(m[1] / 1.4);
        if (used.has(k) || !inside(...m) || nd[at(...m)] < 1.6 || street[at(...m)]) continue;
        used.add(k);
        copies.push([kind, ...p, Math.min(h(...p), h(...m), h(...mixp(a, b, Math.min(1, (q * 2 + 2) / L)))) - 0.04, t]);
        if (rn() < 0.3 && soft.has(useAt(...m)))
          plant(rn() < 0.3 ? 'shrub' : 'tuft', m[0] + rn() * 0.7 - 0.35, m[1] + rn() * 0.7 - 0.35, rn() * 0.5);
      }
    });
  }
  for (const { kind, a, b, id } of inner) {
    if (kind !== 'asphalt') continue;
    const c = mean(b.poly),
      u = [Math.cos(a), Math.sin(a)],
      v = left(u);
    if (!seen(c, 60)) continue;
    for (let i = -40; i < 40; i++)
      for (let j = -9; j < 9; j++) {
        const p = add(add(c, u, i * 2.7), v, j * 8.5);
        if (!inside(...p)) continue;
        if (
          [
            [0, 0],
            [2.4, 0],
            [-2.4, 0],
            [0, 1],
            [0, -1],
          ].some(([e, f]) => {
            const q = add(add(p, v, e), u, f);
            return !inside(...q) || codes[at(...q)] !== YARD.asphalt || nd[at(...q)] < 1.8 || block[at(...q)] !== id;
          })
        )
          continue;
        if (rn() < 0.55)
          copies.push([car[Math.floor(rn() * 7)], ...p, h(...p) + 0.02, a + Math.PI / 2 + (rn() < 0.3 ? Math.PI : 0)]);
      }
  }
  const lamp = thing('lamp', s => K.lampPost(s, 0, 0, 0, 1));
  for (const e of P.net.edges) {
    if (e.cls === 'steps' || e.cls === 'path') continue;
    const p = resample(e.pts, 1),
      L = p.length - 1,
      on = (i, off, f) => {
        const a = p[Math.max(0, i - 1)],
          b = p[Math.min(L, i + 1)],
          l = dist(a, b) || 1,
          tx = (b[0] - a[0]) / l,
          ty = (b[1] - a[1]) / l,
          x = p[i][0] - ty * off,
          y = p[i][1] + tx * off;
        if (seen([x, y], 12)) f(x, y, Math.atan2(ty, tx));
      },
      K_ = P.hand === 'kettering',
      gap = P.hand === 'falk' ? 17 : P.hand === 'amsel' ? 23 : 0,
      c = e.w / 2,
      strips = W.laid(W.section(P.hand, e.cls) || { strips: [] });
    if (gap && e.cls !== 'road')
      for (let i = 10; i < L - 9; i += gap)
        on(i, (((i / gap) | 0) % 2 ? 1 : -1) * (c + 0.7), (x, y) => {
          if (code(x, y) === 1 && nd[inside(x, y) ? at(x, y) : 0] > 1.6) plant('open', x, y, rn() * 0.35);
        });
    for (const [k, a, b] of strips)
      if (k === 'trees' || k === 'green')
        for (let i = 13; i < L - 12; i += 14) on(i, (a + b) / 2, (x, y) => plant('open', x, y, rn() * 0.5));
    for (const [k, a, b] of strips)
      if (k === 'park')
        for (let i = 14; i < L - 13; i += 6)
          if (rn() < 0.42)
            on(i, (a + b) / 2, (x, y, t) => copies.push([car[Math.floor(rn() * 7)], x, y, h(x, y) + 0.03, t]));
    if (e.walk > 1)
      for (let i = 14; i < L - 8; i += 34)
        on(i, (c + 0.5) * (((i / 34) | 0) % 2 ? 1 : -1), (x, y, a) =>
          copies.push([lamp, x, y, h(x, y), a + (((i / 34) | 0) % 2 ? Math.PI : 0)]),
        );
    for (let i = 9; i < L - 8; i += 7)
      for (const s of [1, -1])
        if (!K_ && e.w > 5.5 && rn() < (e.cls === 'road' || e.cls === 'main' ? 0.2 : 0.1))
          on(i, s * (c - 1.15), (x, y, a) => copies.push([car[Math.floor(rn() * 7)], x, y, h(x, y) + 0.03, a]));
  }
  const f = put(W.fountain());
  for (const [p, r] of P.places)
    if (r > 20) {
      copies.push([f, ...p, h(...p), 0]);
      const ax = Math.atan2(g.landmark[1] - g.anchor[1], g.landmark[0] - g.anchor[0]);
      for (let i = 0; i < 70; i++) {
        const a = rn() * 6.28,
          d = 9 + rn() * 34,
          x = p[0] + Math.cos(a) * d,
          y = p[1] + Math.sin(a) * d,
          u = (x - p[0]) * Math.cos(ax) + (y - p[1]) * Math.sin(ax),
          v = (y - p[1]) * Math.cos(ax) - (x - p[0]) * Math.sin(ax);
        if (code(x, y) === 4 && Math.abs(u) > 3.4 && Math.abs(v) > 3.4 && room(x, y, 2)) plant('open', x, y);
      }
    }
  for (const [c, r] of P.circles)
    if (dist(c, g.landmark) > 5) {
      copies.push([f, ...c, h(...c), 0]);
      for (let i = 0; i < 12; i++)
        plant('open', c[0] + Math.cos(i * 0.5236) * (r - 11), c[1] + Math.sin(i * 0.5236) * (r - 11), rn() * 0.5);
    }
  const ground = { ...W.groundData(g, P, Z, coarse, {}), bio };
  stats.buildings = B0.length;
  stats.tris = models.reduce((n, m) => n + m.n, 0);
  stats.buildMs = performance.now() - t0;
  return {
    pack: o.raw ? null : W.pack(models, copies),
    models,
    copies,
    ground,
    h,
    tally,
    stats,
    cut: C,
    B: B0,
    nd,
    street,
    events,
    event: events[0],
  };
}
// for prototype/: the outlines settle() needs in s.foot, and how far a point is from them
export { footing, near, nearTo };
