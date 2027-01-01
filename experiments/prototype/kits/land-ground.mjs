// What the ground is made of in 1904: streets, footways, yards and fields. The formulas are in buildings/shade.mjs
// (slow tracer) and glsl.mjs + ground-gl.mjs (live). Here: names, seasons, and dress(), which writes them into a
// place's ground.
// Browser-safe. dress(ground, { street, month, fields }) changes ground in place; README.md says how the bake uses it.
import { STREET, STREETS, RANK, KERBS, FIELD, pave as lay, srgb } from '../../buildings/shade.mjs';
import { CLIMATES } from '../../buildings/biome.mjs';
import { cos, hypot, sin } from '../core/sums.mjs';
const Y = (type, hex, what, x) => ({ type, c: srgb(hex), age: 0.35, yard: true, what, ...x }),
  S = (name, what) => ({ ...STREET[name], street: true, what });
export const SURFACES = {
  dirt: S('dirt', 'bare road: two wheel ruts each way, puddles, a hoof-worn middle, grass creeping in from the sides'),
  gravel: {
    ...S('gravel', 'broken stone rolled in, macadam: pale wheel lines, loose stones, potholes with wear'),
    yard: true,
  },
  setts: { ...S('setts', 'squared granite blocks in rows across the street, polished by wheels'), yard: true },
  cobbles: { ...S('cobbles', 'rounded river stones set in earth'), yard: true },
  brick: { ...S('brick', 'hard blue-red paving bricks'), yard: true },
  flags: { ...S('flags', 'large sawn stone slabs, mostly for footways'), yard: true },
  planks: { ...S('planks', 'boards laid across the way'), yard: true },
  cinder: { ...S('cinder', 'ash and clinker from boilers, rolled flat'), yard: true },
  earth: { ...S('earth', 'trodden earth, dry and hard'), yard: true },
  track: S('track', 'cart track: two ruts with grass between and beside them'),
  verge: S('verge', 'plain grass, as a footway'),
  mud: Y('mud', 0x625443, 'churned wet earth, for cattle yards and pit heads'),
  soil: Y('soil', 0x584838, 'dug garden soil'),
  bleach: Y('bleach', 0x5e693e, 'bleaching green: mown grass with linen pegged out in long strips'),
};
// The surfaces that are played with, as the registry has them: the base game's eleven, and a mod's after them. Their
// numbers are their places in that list. What doesn't fit any more is drawn as gravel
const OURS = Object.keys(STREET).map((id, i) => ({ id, rank: RANK[i], ...STREET[id] })),
  ASKED = { ...SURFACES };
export function paveWith({ surfaces, changed }) {
  const row = (id, { look: { pattern, colour, ruts, rank } }) => ({
      id,
      rank,
      type: pattern,
      c: srgb(parseInt(colour.slice(1), 16)),
      age: OURS[0].age,
      ...(ruts ? { rut: ruts } : {}),
    }),
    mine = Object.entries(surfaces).filter(([id]) => id.includes(':')),
    other = new Set(Object.keys(changed).map(k => k.match(/^surfaces\/([^.:]+)\.look/)?.[1]));
  const rows = [
    ...OURS.map(q => (other.has(q.id) ? row(q.id, surfaces[q.id]) : q)),
    ...mine.map(([id, e]) => row(id, e)),
  ];
  lay(rows);
  for (const k in SURFACES) if (!(k in ASKED)) delete SURFACES[k];
  Object.assign(SURFACES, ASKED);
  for (const { id, rank: _, ...m } of rows.slice(0, STREETS.length))
    if (id.includes(':')) SURFACES[id] = { ...m, street: true };
    else if (other.has(id)) SURFACES[id] = { ...SURFACES[id], ...m };
}
// A yard as an ordinary material: s.material(yard('cinder')). In a town the same thing goes in the ground's palette.
export const yard = (name, x = {}) => {
  const m = SURFACES[name];
  if (!m?.yard) throw Error(`no yard called ${name}`);
  return { type: m.type, c: m.c, age: 0.35, ...x };
};
// The usual look of each class of street in a small town of 1904. e: see README.md. A bigger place paves more.
const WAYS = {
  road: { wear: 0.35, pave: 'gravel', kerb: 'none' },
  main: { wear: 0.3, pave: 'flags', kerb: 'stone' },
  street: { wear: 0.4, pave: 'brick', kerb: 'stone' },
  lane: { wear: 0.45, pave: 'verge', kerb: 'none' },
  steps: { wear: 0.3 },
  path: { wear: 0.3 },
};
// What a road, a street and each kind of way in a town is laid with. The rest are for yards and for whoever asks for
// them by name
const FOR = {
  gravel: ['road', 'street'],
  setts: ['hard road', 'main'],
  dirt: ['lane'],
  flags: ['steps'],
  earth: ['path'],
};
export const LAID = Object.fromEntries(
  Object.keys(STREET).map(k => [k, { for: FOR[k] ?? [], ...(k === 'setts' ? { wears: 0.4 } : {}) }]),
);
// Where nobody says what a street is laid with: a sheet to look at. In the record every street and road says it
export const usual = e => WAYS[e.cls] && { surface: STREETS.find(k => LAID[k].for.includes(e.cls)), ...WAYS[e.cls] };
export function code({ surface = 'dirt', wear = 0.3, pave, kerb = 'none' }) {
  const s = STREETS.indexOf(surface),
    p = pave ? STREETS.indexOf(pave) + 1 : 0,
    k = KERBS.indexOf(kerb);
  if (s < 0 || (pave && !p) || k < 0 || !(wear >= 0 && wear <= 1))
    throw Error(`no such street: ${JSON.stringify({ surface, wear, pave, kerb })}`);
  return 16 + s + 16 * p + 256 * k + 1024 * Math.round(wear * 31);
}

// ---- Fields. rows: spacing in metres and share covered by the crop; ridge: how strongly rows show in bare soil; tall:
// metres; thin: bald patches; land: width of one ploughed strip; edge: unsown margin; head: width ploughed along the
// hedge.
export const CROPS = ['plough', 'stubble', 'grain', 'hay', 'pasture', 'roots', 'fallow'];
const F = (soil, plant, o) => ({
    rows: 0.6,
    share: 0,
    ridge: 0,
    tall: 0,
    thin: 0,
    land: 0,
    edge: 0.5,
    head: 0,
    spot: 0x8a8a52,
    spots: 0,
    soil,
    plant,
    ...o,
  }),
  EARTH = 0x6b5038,
  DRYEARTH = 0x84694a;
const LOOK = {
  bare: F(EARTH, 0x5c4630, { rows: 0.62, ridge: 0.75, land: 11, head: 5, tall: 0.03 }),
  drilled: F(DRYEARTH, 0x5c4630, { rows: 0.5, ridge: 0.28, land: 11, head: 4, tall: 0.02 }),
  rows: F(0x76603f, 0x5e8034, { rows: 0.5, share: 0.3, ridge: 0.2, thin: 0.5, land: 11, head: 4, tall: 0.05 }),
  young: F(0x6d5a3b, 0x5b8233, { rows: 0.5, share: 0.62, thin: 0.4, land: 11, head: 4, tall: 0.2 }),
  green: F(0x5a5a30, 0x587a38, { rows: 0.5, share: 0.95, thin: 0.15, land: 11, head: 4, tall: 0.55 }),
  ear: F(0x6a6a3a, 0x7f8a4a, {
    rows: 0.5,
    share: 0.97,
    thin: 0.1,
    land: 11,
    head: 4,
    tall: 0.85,
    spot: 0xb04a30,
    spots: 0.02,
  }),
  turning: F(0x8a7a44, 0xa89a50, {
    rows: 0.5,
    share: 0.97,
    thin: 0.1,
    land: 11,
    head: 4,
    tall: 0.9,
    spot: 0xb04a30,
    spots: 0.025,
  }),
  gold: F(0xa08648, 0xc4a350, { rows: 0.5, share: 0.97, thin: 0.12, land: 11, head: 4, tall: 0.85 }),
  stubble: F(0x8e7850, 0xc0a767, {
    rows: 0.55,
    share: 0.55,
    ridge: 0.15,
    thin: 0.25,
    land: 11,
    head: 4,
    tall: 0.1,
    spot: 0x6f7c3e,
    spots: 0.12,
  }),
  weedy: F(0x7b6a48, 0xa08f58, {
    rows: 0.55,
    share: 0.55,
    thin: 0.5,
    land: 11,
    head: 4,
    tall: 0.1,
    spot: 0x5f7436,
    spots: 0.4,
  }),
  sward: F(0x5c6434, 0x647a38, { share: 1, tall: 0.14, thin: 0.3 }),
  hayUp: F(0x5c6434, 0x6f8240, { share: 1, tall: 0.5, thin: 0.2, spot: 0xd8d2b0, spots: 0.1 }),
  hayRipe: F(0x6c6a38, 0x8c8c4c, { share: 1, tall: 0.7, thin: 0.2, spot: 0xa8604a, spots: 0.08 }),
  mown: F(0x858a4c, 0xb0a262, { rows: 2.6, share: 0.42, ridge: 0, tall: 0.1, head: 5 }),
  after: F(0x5c6838, 0x647a3a, { share: 1, tall: 0.1, thin: 0.15 }),
  grazed: F(0x66713a, 0x5f7a37, { share: 1, tall: 0.1, thin: 0.3, spot: 0x4c5a2a, spots: 0.16 }),
  grazedDry: F(0x7c7444, 0x7f8044, { share: 1, tall: 0.1, thin: 0.6, spot: 0x55602e, spots: 0.16 }),
  grazedWet: F(0x5d5434, 0x5a6a36, { share: 1, tall: 0.08, thin: 0.8, spot: 0x46522a, spots: 0.14 }),
  seedling: F(0x6f583c, 0x557a34, { rows: 0.8, share: 0.26, ridge: 0.5, thin: 0.4, head: 5, tall: 0.06 }),
  leafy: F(0x5e4a32, 0x44702f, { rows: 0.8, share: 0.68, ridge: 0.4, thin: 0.2, head: 5, tall: 0.35 }),
  leaf: F(0x55442f, 0x3f6a34, { rows: 0.8, share: 0.86, ridge: 0.3, thin: 0.15, head: 5, tall: 0.45 }),
  lifted: F(0x5e4a34, 0x4e6434, { rows: 0.8, share: 0.3, ridge: 0.4, thin: 1, head: 5, tall: 0.12 }),
  rest: F(0x7d6a48, 0x74743f, { share: 1, tall: 0.25, thin: 1, spot: 0x9a9458, spots: 0.3 }),
  restGreen: F(0x7a6844, 0x667636, { share: 1, tall: 0.3, thin: 0.9, spot: 0xc8b84c, spots: 0.12 }),
};
// One look a month, January first.
const YEAR = {
  plough: 'bare bare bare bare bare bare bare bare bare bare bare bare',
  stubble: 'weedy weedy weedy weedy weedy weedy weedy stubble stubble stubble stubble weedy',
  grain: 'rows rows young young green ear turning gold stubble drilled rows rows',
  spring: 'bare bare drilled rows young green ear gold stubble stubble bare bare',
  hay: 'grazedWet sward sward sward hayUp hayRipe mown after after sward grazedWet grazedWet',
  pasture: 'grazedWet grazedWet grazedWet grazed grazed grazed grazedDry grazedDry grazed grazed grazedWet grazedWet',
  roots: 'lifted lifted bare bare drilled seedling leafy leaf leaf leaf lifted lifted',
  fallow: 'rest rest rest restGreen restGreen restGreen restGreen rest bare bare rest rest',
};
for (const k in YEAR)
  YEAR[k] = YEAR[k].split(' ').map(n => {
    if (!LOOK[n]) throw Error(n);
    return n;
  });
// Half the grain is sown in autumn and half in spring, by the field's seed, so a March farm shows both green drills and
// bare soil.
export const lookOf = (crop, month, seed = 0) => {
  const y = YEAR[crop === 'grain' && seed % 2 ? 'spring' : crop];
  if (!y) throw Error(`no crop called ${crop}`);
  return y[((month % 12) + 12) % 12];
};
export function fieldData(f, month, corners) {
  const q = LOOK[lookOf(f.crop, month, f.seed)],
    a = f.dir || 0,
    seed = (f.seed || 0) % 97,
    v = 0.86 + (0.26 * ((seed * 37) % 17)) / 17,
    warm = (((seed * 53) % 19) / 18 - 0.5) * 0.13,
    c = h => {
      const q = srgb(h),
        l = 0.3 * q[0] + 0.59 * q[1] + 0.11 * q[2];
      return q.map((x, i) => (x * 0.65 + l * [0.38, 0.36, 0.17][i]) * v * 0.95 * [1 + warm, 1, 1 - warm * 1.4][i]);
    }; // crops are duller seen from above than close to, and no two fields quite alike
  return [
    cos(a),
    sin(a),
    q.rows,
    q.share,
    q.ridge,
    q.tall,
    q.thin,
    q.land,
    ...c(q.soil),
    ...c(q.plant),
    corners,
    f.poly.length,
    seed,
    q.head,
    q.edge,
    ...srgb(q.spot).map(x => x * 0.75),
    q.spots,
    f.crop === 'grain' && f.seed % 2 ? 7 : CROPS.indexOf(f.crop),
    0,
    0,
    0,
    0,
  ];
}
// The colour of a crop in a month seen from far off: soil and plant together. crop: one of CROPS, or 'spring' for grain
// sown in spring.
export function meanOf(crop, month) {
  const D = fieldData(
      { crop: crop === 'spring' ? 'grain' : crop, seed: crop === 'spring' ? 1 : 0, poly: { length: 4 } },
      month,
      0,
    ),
    on = Math.min(1, D[3]) * (1 - 0.45 * D[6]);
  return [0, 1, 2].map(i => D[8 + i] * 0.9 * (1 - on) + D[11 + i] * 0.84 * on);
}

// Open grass through the year, January first: what it leans towards, how far, and how much of the flowers shows.
const PALE = 0x716a49,
  FRESH = 0x5f7234,
  BURNT = 0x857a4e,
  GRASS = [
    [PALE, 0.42, 0],
    [PALE, 0.42, 0],
    [PALE, 0.28, 0.2],
    [FRESH, 0.1, 0.6],
    [FRESH, 0.3, 1],
    [FRESH, 0.25, 1],
    [BURNT, 0.15, 0.9],
    [BURNT, 0.38, 0.5],
    [BURNT, 0.22, 0.25],
    [PALE, 0.15, 0.08],
    [PALE, 0.3, 0],
    [PALE, 0.4, 0],
  ];
// The grass of a mild, wet country, brighter than the towns' planner has it.
const COUNTRY = { lush: 0x44592c, meadow: 0x5f6739, dry: 0x837b4d, scrub: 0x555a30 };
export function season(soil, month) {
  soil = { ...soil, ...Object.fromEntries(Object.entries(COUNTRY).map(([k, v]) => [k, srgb(v)])) };
  const [hex, t, bloom] = GRASS[((month % 12) + 12) % 12],
    to = srgb(hex),
    mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
    o = { ...soil };
  for (const [k, w] of [
    ['lush', 0.6],
    ['meadow', 1],
    ['dry', 0.5],
    ['scrub', 0.7],
  ])
    o[k] = mix(
      soil[k],
      to.map(v => v * (k === 'lush' ? 0.7 : 1)),
      t * w,
    );
  o.flower = soil.flower.map(c => mix(o.meadow, c, bloom));
  return o;
}

const CLASS = ['road', 'main', 'street', 'lane', 'steps', 'path'],
  N = 14,
  share = (T, a) => {
    const s = new T(
      typeof SharedArrayBuffer === 'undefined'
        ? new ArrayBuffer(Math.max(16, a.length * T.BYTES_PER_ELEMENT))
        : new SharedArrayBuffer(Math.max(16, a.length * T.BYTES_PER_ELEMENT)),
    );
    s.set(a);
    return s;
  };
export function dress(g, { street, month = 2, fields = [] } = {}) {
  const { seg, grid } = g,
    E = [];
  for (let s = 0; s + N <= seg.length; s += N) {
    const a = [seg[s], seg[s + 1]],
      b = [seg[s + 2], seg[s + 3]],
      last = E.at(-1);
    if (seg[s + 7] === 0 || !last)
      E.push({
        n: E.length,
        cls: CLASS[seg[s + 6]],
        w: seg[s + 4] * 2,
        walk: seg[s + 5],
        len: seg[s + 8],
        pts: [a, b],
        turn: seg[s + 8] < 0.2,
        segs: [s],
      });
    else {
      last.pts.push(b);
      last.segs.push(s);
    }
  }
  const real = E.filter(e => !e.turn);
  for (const e of real) e.look = { ...usual(e), ...street?.(e) }; // what the caller leaves out stays usual
  for (const e of E)
    if (e.turn) {
      const d = q => Math.min(...q.pts.map(p => hypot(p[0] - e.pts[0][0], p[1] - e.pts[0][1]))),
        near = real.filter(q => q.cls !== 'path' && q.cls !== 'steps').sort((a, b) => d(a) - d(b))[0];
      e.look = near?.look || usual(e);
    }
  // Ruts run on where one piece of a road follows another of the same surface.
  const ends = real.flatMap(e =>
    [0, 1].map(k => {
      const p = k ? e.pts.at(-1) : e.pts[0],
        q = k ? e.pts.at(-2) : e.pts[1],
        l = hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return { e, k, p, d: [(q[0] - p[0]) / l, (q[1] - p[1]) / l] };
    }),
  );
  for (const a of ends)
    if (
      ends.some(
        b =>
          b.e !== a.e &&
          b.e.look.surface === a.e.look.surface &&
          b.e.cls === a.e.cls &&
          hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) < 0.6 &&
          b.d[0] * a.d[0] + b.d[1] * a.d[1] < -0.85,
      )
    )
      a.e.on = (a.e.on || 0) | (1 << a.k);
  for (const e of E) for (const s of e.segs) seg[s + 11] = code(e.look) + 32768 * (e.on || 0);
  g.soil = season(CLIMATES[g.bio?.climate || 'temperate'].soil, month);
  g.turf = g.soil.meadow;
  delete g.farm;
  const F = fields.filter(f => f.poly.length > 2);
  if (F.length) {
    const cells = Array.from({ length: grid.nx * grid.ny }, () => []),
      head = [],
      pts = [];
    F.forEach((f, i) => {
      head.push(...fieldData(f, month, F.length * FIELD + pts.length));
      pts.push(...f.poly.flatMap(p => [p[0], p[1]]));
      const X = f.poly.map(p => p[0]),
        Yy = f.poly.map(p => p[1]),
        at = (v, o, n) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / grid.c)));
      for (let y = at(Math.min(...Yy), grid.y0, grid.ny); y <= at(Math.max(...Yy), grid.y0, grid.ny); y++)
        for (let x = at(Math.min(...X), grid.x0, grid.nx); x <= at(Math.max(...X), grid.x0, grid.nx); x++)
          cells[y * grid.nx + x].push(i);
    });
    const start = [0],
      items = [];
    for (const c of cells) {
      items.push(...c);
      start.push(items.length);
    }
    g.farm = {
      n: F.length,
      list: F.map((f, i) => ({
        crop: f.crop,
        seed: f.seed,
        dir: f.dir,
        m: f.poly.length,
        c: head[i * FIELD + 14],
        box: [
          Math.min(...f.poly.map(p => p[0])),
          Math.min(...f.poly.map(p => p[1])),
          Math.max(...f.poly.map(p => p[0])),
          Math.max(...f.poly.map(p => p[1])),
        ].map(Math.round),
      })),
      data: share(Float32Array, [...head, ...pts]),
      start: share(Uint32Array, start),
      items: share(Uint32Array, items),
    };
  }
  return E.map(({ segs, on, ...e }) => e);
}

// Lay a yard surface on the ground that is already there: a polygon, or a line of the given width. Grass doesn't grow
// through it, so this goes under railway track, in gateways and round troughs. Metres in the place's frame; only works
// inside the place.
export function pave(g, name, pts, width = 0) {
  const { uses: U, pal } = g.bio,
    m = SURFACES[name];
  if (!m?.yard) throw Error(`no yard called ${name}`);
  let v = pal.findIndex(p => p.type === m.type && p.c.every((c, i) => Math.abs(c - m.c[i]) < 1e-6));
  if (v < 0) {
    if (pal.length > 230) return;
    v = pal.push({ type: m.type, c: m.c }) - 1;
  }
  const X = pts.map(p => p[0]),
    Yy = pts.map(p => p[1]),
    h = width / 2,
    at = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v * U.q))),
    hit = (x, y) => {
      if (width) {
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay] = pts[i - 1],
            dx = pts[i][0] - ax,
            dy = pts[i][1] - ay,
            t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          if (hypot(x - ax - dx * t, y - ay - dy * t) < h) return true;
        }
        return false;
      }
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
        if (Yy[i] > y !== Yy[j] > y && x < ((X[j] - X[i]) * (y - Yy[i])) / (Yy[j] - Yy[i]) + X[i]) c = !c;
      return c;
    };
  if (width && pts.length > 2 && pts.length < 4000) {
    for (let i = 1; i < pts.length; i++) pave(g, name, [pts[i - 1], pts[i]], width);
    return;
  } // piece by piece, so a long line doesn't search the whole place
  if (
    Math.max(...X) + h < 0 ||
    Math.max(...Yy) + h < 0 ||
    Math.min(...X) - h > U.nx / U.q ||
    Math.min(...Yy) - h > U.ny / U.q
  )
    return;
  for (let j = at(Math.min(...Yy) - h, U.ny); j <= at(Math.max(...Yy) + h, U.ny); j++)
    for (let i = at(Math.min(...X) - h, U.nx); i <= at(Math.max(...X) + h, U.nx); i++)
      if (hit((i + 0.5) / U.q, (j + 0.5) / U.q)) U.a[j * U.nx + i] = 20 + v;
}
