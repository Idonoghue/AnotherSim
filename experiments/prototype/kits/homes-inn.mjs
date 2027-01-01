// Inns about 1700 to 1904: coaching houses with an arch to the yard, low alehouses, town hotels, galleried timber
// houses and brewers' rebuilds. Always a sign, a forecourt with benches, a yard and stables.
import * as P from './homes-parts.mjs';
import * as Y from './homes-yard.mjs';
import { paved, cope, quoins } from './homes-more.mjs';
import { cart } from './homes-shop.mjs';
import { note, drop } from './years.mjs';
import { cos, sin } from '../core/sums.mjs';
const { HEX, clamp, flat, ledge } = P;
export const INNS = {
  coaching: {
    odds: 2,
    built: [1740, 1862],
    wall: 'plain',
    hex: HEX.render,
    roof: [...HEX.tile, ...HEX.slate],
    floors: [2, 2, 3],
    tops: ['x'],
    pitch: [0.8, 0.95],
    glaze: ['six'],
    head: ['none', 'hood'],
    arch: 1,
    bays: 0.4,
    plinth: 'plain',
    plinthHex: 0x3c3a38,
    corn: 0.4,
    sag: 0.3,
    tough: 0.95,
    care: 0.6,
  },
  brick: {
    odds: 2,
    built: [1770, 1890],
    wall: 'brick',
    hex: HEX.brick,
    roof: [...HEX.slate, ...HEX.tile],
    floors: [2, 2, 3],
    tops: ['x', 'hip'],
    pitch: [0.65, 0.85],
    glaze: ['six', 'two'],
    head: ['flat', 'arch'],
    headHex: [0xcfc6b2, 0xb08a68],
    arch: 0.7,
    bays: 0.5,
    band: 0.5,
    corn: 0.4,
    tough: 1,
    care: 0.6,
  },
  alehouse: {
    odds: 1.8,
    built: [1700, 1870],
    wall: 'plain',
    hex: HEX.render,
    alt: [
      ['stone', HEX.stone],
      ['brick', HEX.brick],
    ],
    roof: [...HEX.tile, ...HEX.flag, HEX.shingle[1]],
    floors: [1.5],
    tops: ['x'],
    pitch: [0.95, 1.1],
    glaze: ['case', 'six'],
    head: ['none', 'flat'],
    headHex: [0xb8ae98, 0x9c6a50],
    arch: 0,
    sag: 0.6,
    plinth: 'plain',
    plinthHex: 0x3c3a38,
    porch: ['box', 'post', 'none'],
    tough: 0.9,
    care: 0.5,
  },
  hotel: {
    odds: 1.3,
    built: [1858, 1904],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: HEX.slate,
    floors: [3, 3, 2],
    tops: ['para', 'hip'],
    pitch: [0.5, 0.6],
    glaze: ['one', 'two'],
    head: ['hood', 'flat'],
    headHex: [0xd6ceb8, 0xcfc6b2],
    arch: 0.6,
    bays: 0.6,
    band: 1,
    corn: 1,
    balcony: 0.8,
    quoin: 0.6,
    tough: 1.1,
    care: 0.75,
  },
  timber: {
    odds: 1.6,
    built: [1838, 1902],
    wall: 'clap',
    hex: HEX.paint,
    roof: [...HEX.shingle, ...HEX.slate, 0x6a6e6c],
    floors: [2],
    tops: ['x', 'x', 'hip'],
    pitch: [0.65, 0.85],
    glaze: ['six', 'two'],
    frame: 1,
    corner: 1,
    gallery: 0.85,
    shut: 0.4,
    arch: 0,
    tough: 0.65,
    care: 0.55,
  },
  gabled: {
    odds: 1.2,
    built: [1880, 1904],
    wall: 'brick',
    hex: HEX.brick,
    roof: HEX.tile,
    floors: [2],
    tops: ['x'],
    pitch: [0.95, 1.05],
    glaze: ['lat', 'case'],
    head: ['flat'],
    headHex: [0xd6ceb8],
    upper: [0xe2dccb, 0xe6e2d6],
    arch: 0.4,
    bays: 0.8,
    gables: 1,
    tough: 1,
    care: 0.8,
  },
};
const WHEN = { front: [0.3, 2], side: [0.5, 4], rough: [0.1, 0.6], barrel: [0.05, 1.5], washing: [0.1, 1] };
export function inn(s, r, W, D, st) {
  const name = P.pick(r, INNS, st, W),
    S = INNS[name];
  P.settle(st, S.tough, S.care);
  if (s.info) s.info.name = name;
  const shut = st.empty > 0 || st.ruin > 0,
    other = S.alt && r.chance(0.6) ? r.pick(S.alt) : 0,
    wallT = other ? other[0] : S.wall;
  const m = P.paints(s, r, st, {
      wall: wallT,
      hex: r.pick(other ? other[1] : S.hex),
      roof: r.pick(S.roof),
      plinth: S.plinth,
      plinthHex: S.plinthHex,
    }),
    y = Y.yard(s, r, st, { when: WHEN }),
    G = r.fork(),
    flip = r.chance(0.5),
    fl = r.pick(S.floors),
    full = Math.floor(fl),
    up = S.upper ? m.M('plain', r.pick(S.upper)) : 0,
    gal = r.chance(S.gallery || 0),
    g = r.pick([0.2, 0.35]);
  m.beam = m.M('plain', 0x3a2e26);
  if (wallT === 'stone') m.stack = m.M('stone', 0x8c8474);
  const arch = r.chance(S.arch) || W < 14,
    way = arch ? 0 : 3,
    w = W - way - (arch ? 0.5 : 0.7),
    x0 = way ? (flip ? way : 0.7) : 0.25,
    x1 = x0 + w,
    d = Math.min(D * 0.29, r.range(6.8, 8)),
    y0 = Math.min(D * 0.15, r.range(3.2, 3.9)) + (gal ? 0.5 : 0),
    y1 = y0 + d,
    h1 = r.range(2.85, 3.1),
    fh = r.range(2.7, 3),
    z1 = fl === 1.5 ? g + h1 + r.range(0.3, 0.6) : g + h1 + (full - 1) * fh + 0.15,
    top = r.pick(S.tops),
    rise = Math.min(4.6, (d / 2) * r.range(...S.pitch)),
    B = [[x0, y0, x1, y1]],
    f0 = P.faces(s, x0, y0, x1, y1)[0];
  const head = S.head && r.pick(S.head),
    o = {
      glaze: r.pick(S.glaze),
      frame: S.frame,
      head: head === 'none' ? 0 : head,
      headM: S.headHex && m.M('plain', r.pick(S.headHex)),
      rev: wallT === 'clap' ? m.trim : m.wall,
      t: S.frame ? 0.06 : 0.16,
      sillM: wallT === 'stone' ? m.stone : undefined,
    },
    sh = r.chance(S.shut || 0) ? m.M('plain', r.pick(HEX.dark)) : 0;
  // Front: the arch at one end or near the middle, then door and windows in even bays along what is left.
  const aw = 2.9,
    au = arch ? (r.chance(0.6) ? (flip ? 0.4 : w - 0.4 - aw) : w * 0.5 - aw / 2) : 0,
    parts = !arch
      ? [[0.2, w - 0.2]]
      : [
          [0.2, au - 0.2],
          [au + aw + 0.2, w - 0.2],
        ].filter(q => q[1] - q[0] > 2),
    bw = r.range(2.3, 2.8),
    cols = parts.flatMap(([a, b]) => {
      const n = Math.max(1, Math.round((b - a) / bw));
      return Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
    }),
    big = parts.reduce((p, q) => (q[1] - q[0] > p[1] - p[0] ? q : p)),
    inBig = cols.filter(u => u > big[0] && u < big[1]),
    du = inBig[Math.floor(inBig.length / 2)] ?? cols[0],
    ww = r.range(1.05, 1.3),
    front = [{ u0: du - 0.55, u1: du + 0.55, v0: g, v1: g + 2.35, door: 1, o: { fan: 1 } }],
    bays = r.chance(S.bays || 0) && !gal,
    bayed = [];
  for (const u of cols)
    if (u !== du) {
      if (bays && Math.abs(u - du) > 2 && bayed.length < 2) {
        bayed.push(u);
        continue;
      }
      front.push({ u0: u - ww / 2, u1: u + ww / 2, v0: g + 0.85, v1: g + 2.4, o: { shut: sh } });
    }
  const ucols = arch ? [...cols, au + aw / 2] : cols;
  for (let k = 1; k < full; k++)
    for (const u of ucols)
      front.push({
        u0: u - ww / 2,
        u1: u + ww / 2,
        v0: g + h1 + (k - 1) * fh + 0.8,
        v1: g + h1 + (k - 1) * fh + (k === 2 ? 2 : 2.25),
        o: { shut: sh, ...(up ? { head: 0 } : {}) },
      });
  const upW = L =>
      Array.from({ length: full - 1 }, (_, k) =>
        [0.3, 0.7].map(t => ({
          u0: L * t - 0.48,
          u1: L * t + 0.48,
          v0: g + h1 + k * fh + 0.85,
          v1: g + h1 + k * fh + 2.1,
        })),
      ).flat(),
    side = [...upW(d), ...(arch ? [] : [{ u0: d * 0.5 - 0.5, u1: d * 0.5 + 0.5, v0: g + 0.9, v1: g + 2.2 }])],
    back = [...upW(w), { u0: w * 0.5 - 0.5, u1: w * 0.5 + 0.5, v0: g, v1: g + 2.1, door: 1, o: { k: 2, fan: 0 } }];
  if (arch) {
    const q = w - au - aw;
    for (let i = back.length; i--;)
      if (back[i].v0 < h1 && back[i].u1 > q - 0.2 && back[i].u0 < q + aw + 0.2) back.splice(i, 1);
  }
  const z2 = up ? g + h1 : z1,
    holeF = [...front.filter(h => !up || h.v0 < z2 - 0.2)];
  P.block(s, m, r, st, {
    x0,
    y0,
    x1,
    y1,
    z1: z2,
    g,
    skip: [0, 2],
    holes: [[], side.filter(h => h.v0 < z2 - 0.2), [], side.filter(h => h.v0 < z2 - 0.2)],
    o,
    corner: S.corner ? m.trim : 0,
  });
  if (up)
    P.block(s, m, r, st, {
      x0,
      y0,
      x1,
      y1,
      z0: z2,
      z1,
      g,
      wall: up,
      holes: [front, side, back, side].map(L => L.filter(h => h.v0 >= z2 - 0.2)),
      o: { ...o, head: 0, rev: m.trim },
    });
  const F = P.faces(s, x0, y0, x1, y1),
    gate = arch ? { u0: au, u1: au + aw, v0: 0, v1: 3 } : 0,
    gateB = arch ? { u0: w - au - aw, u1: w - au, v0: 0, v1: 3 } : 0;
  for (const [f, H, q] of [
    [f0, holeF, gate],
    [F[2], back.filter(h => !up || h.v0 < z2 - 0.2), gateB],
  ]) {
    P.skin(f, 0, z2, m.wall, q ? [...H, q] : H);
    for (const [a, b] of q
      ? [
          [0, q.u0],
          [q.u1, w],
        ]
      : [[0, w]]) {
      const c = H.find(h => h.door && h.u0 > a && h.u1 < b);
      for (const [p, e] of c
        ? [
            [a, c.u0],
            [c.u1, b],
          ]
        : [[a, b]])
        flat(f, p, e, 0, g, 0.04, m.plinth);
    }
    for (const h of H)
      h.door
        ? P.door(f, m, r, st, h, { ...o, frame: S.frame, steps: 1, ...h.o })
        : P.light(f, m, r, st, h, { ...o, ...h.o });
    if (q) {
      flat(f, q.u0, q.u1, 0, 3, -d / 2 + 0.1, m.dark);
      for (const [u, k] of [
        [q.u0, 1],
        [q.u1, -1],
      ])
        f.quad(
          ...(k > 0
            ? [
                [u, 0, -d / 2 + 0.1],
                [u, 0, 0],
                [u, 3, 0],
                [u, 3, -d / 2 + 0.1],
              ]
            : [
                [u, 0, 0],
                [u, 0, -d / 2 + 0.1],
                [u, 3, -d / 2 + 0.1],
                [u, 3, 0],
              ]),
          m.wall,
        );
      flat(f, q.u0 - 0.14, q.u1 + 0.14, 3, 3.26, 0.04, o.headM ?? m.trim);
      for (const u of [q.u0 + 0.02, q.u1 - 0.1]) flat(f, u, u + 0.08, 0, 3, 0.02, m.trim);
    }
  }
  if (up)
    for (let i = 0; i < 4; i++) {
      const f = F[i],
        H = (i === 0 ? front : i === 2 ? back : side).filter(h => h.v0 >= z2 - 0.2),
        n = Math.round(f.W / 0.9);
      ledge(f, 0, f.W, z2 - 0.12, z2 + 0.1, 0.1, m.beam);
      for (let j = 0; j <= n; j++) {
        const u = clamp((f.W * j) / n, 0.09, f.W - 0.09);
        if (!H.some(h => u > h.u0 - 0.25 && u < h.u1 + 0.25)) flat(f, u - 0.08, u + 0.08, z2, z1, 0.03, m.beam);
      }
    }
  if (r.chance(S.band || 0))
    for (let k = 0; k < full - 1; k++) ledge(f0, 0, w, g + h1 + k * fh, g + h1 + k * fh + 0.18, 0.06, m.trim);
  if (r.chance(S.corn || 0)) ledge(f0, 0, w, z1 - 0.35, z1 - 0.05, 0.24, m.trim, 1);
  if (r.chance(S.quoin || 0)) quoins(f0, 0.2, z1, m.trim);
  if (S.corner) for (const u of [0, w - 0.15]) flat(f0, u, u + 0.15, 0, z1, 0.03, m.trim);
  for (const u of bayed)
    P.bay(s, m, r, st, x0 + u, y0, Math.min(2.4, bw - 0.1), g, g + 2.75, [[g + 0.75, 1.65]], {
      d: 0.7,
      k: 0.45,
      glaze: o.glaze === 'lat' ? 'lat' : 'two',
      wall: m.wall,
      rise: 0.4,
      flat: S.balcony,
    });
  // Roof and stacks.
  if (top === 'hip') P.hip(s, m, x0, y0, x1, y1, z1, rise, { eave: 0.35 });
  else {
    const para = top === 'para';
    if (para) {
      s.box(x0, y0, z1 - 0.05, x1, y0 + 0.28, z1 + 0.85, m.wall);
      s.box(x0 - 0.04, y0 - 0.08, z1 + 0.85, x1 + 0.04, y0 + 0.34, z1 + 1, m.trim);
      const c = w / 2;
      f0.quad([c - 2, z1 + 1, 0], [c + 2, z1 + 1, 0], [c + 1.1, z1 + 1.9, 0], [c - 1.1, z1 + 1.9, 0], m.wall);
      f0.quad(
        [c + 2, z1 + 1, -0.28],
        [c - 2, z1 + 1, -0.28],
        [c - 1.1, z1 + 1.9, -0.28],
        [c + 1.1, z1 + 1.9, -0.28],
        m.wall,
      );
      s.box(x0 + c - 1.15, y0 - 0.05, z1 + 1.88, x0 + c + 1.15, y0 + 0.32, z1 + 2, m.trim);
    }
    P.gable(s, m, x0, y0 + (para ? 0.3 : 0), x1, y1, z1, rise, 'x', {
      eave: para ? 0.05 : 0.3,
      ends: S.frame || S.gables ? [0.22, 0.22] : [0.05, 0.05],
      wall: up || m.wall,
      barge: S.gables ? 0.18 : 0,
      edge: S.gables ? m.beam : S.frame ? m.trim : m.wood,
      sag: r.chance(S.sag || 0) ? 0.18 : 0,
    });
    if (!S.frame && !S.gables && r.chance(0.35))
      for (const x of [x0 + 0.17, x1 - 0.17]) cope(s, x, y0, y1, z1, rise, m.stone, m.wall);
  }
  if (S.gables)
    for (const t of r.chance(0.6) ? [0.2, 0.8] : [r.pick([0.24, 0.76])]) {
      const cw = Math.min(4.6, w * 0.34),
        cr = Math.min((cw / 2) * 1.08, rise * 0.95),
        c = x0 + clamp(w * t, cw / 2, w - cw / 2);
      P.gable(s, m, c - cw / 2, y0 - 0.03, c + cw / 2, y0 + d * 0.5, z1, cr, 'y', {
        ends: [0.4, 0],
        eave: 0.25,
        gables: [1, 0],
        barge: 0.2,
        bare: [1],
        wall: up,
        edge: m.beam,
      });
      const q = P.faces(s, c - cw / 2, y0 - 0.03, c + cw / 2, y1)[0];
      P.attic(q, m, r, cw / 2, z1 + 0.25, 0.9, Math.min(1.1, cr * 0.42));
      for (const u of [0.22, 0.34, 0.66, 0.78])
        flat(q, cw * u - 0.08, cw * u + 0.08, z1, z1 + cr * (1 - Math.abs(u - 0.5) * 2) - 0.08, 0.03, m.beam);
    }
  if (fl === 1.5 || (top === 'x' && !S.gables && r.chance(0.3))) {
    const n = w > 13 ? 3 : 2,
      sl = rise / (d / 2),
      dh = Math.min(1.25, rise * 0.5);
    for (let i = 0; i < n; i++)
      P.dormer(
        s,
        m,
        r,
        st,
        x0 + (w * (i + 0.5)) / n,
        y0 + (fl === 1.5 ? 0.3 : 0.9),
        z1 + (fl === 1.5 ? 0.16 : sl * 0.7),
        1.35,
        dh,
        Math.min(d * 0.42, (dh + 0.4) / sl),
        0,
        {
          kind: r.pick(['gable', 'shed']),
          o: { glaze: o.glaze, head: 0, frame: 0 },
          wall: S.frame ? m.trim : undefined,
        },
      );
  }
  const zc = z1 + rise + r.range(0.7, 1.1) + (S.gables ? 0.6 : 0);
  for (const t of r.chance(0.6) ? [0, 0.5, 1] : [0.12, 0.9])
    P.chimney(
      s,
      m,
      r,
      clamp(x0 + w * t, x0 + 0.42, x1 - 0.42),
      (y0 + y1) / 2 + (t === 0.5 ? 0.4 : 0),
      z1,
      zc,
      r.int(2, 4),
      'y',
    );
  // What makes it an inn: a gallery or balcony, the name along the front, the sign, benches.
  const dx = x0 + du,
    hue = r.pick([0x24282a, 0x2c4434, 0x5c2420, 0x28344c, 0x3c2a20]);
  if (gal) {
    const dp = 1.9,
      zf = g + h1 - 0.1,
      zt = z1 - 0.1;
    s.box(x0, y0 - dp, 0, x1, y0, g - 0.04, m.wood);
    s.box(x0, y0 - dp, zf - 0.16, x1, y0, zf, m.trim, 0, m.wood);
    const n = Math.round(w / 2.4);
    for (let i = 0; i <= n; i++) {
      const X = x0 + ((w - 0.14) * i) / n;
      s.box(X, y0 - dp, g - 0.04, X + 0.14, y0 - dp + 0.14, zt, m.trim);
      if (i < n) {
        const X2 = x0 + ((w - 0.14) * (i + 1)) / n;
        for (const v of [0.15, 0.5, 0.9])
          s.quad(
            [X + 0.1, y0 - dp + 0.07, zf + v],
            [X2, y0 - dp + 0.07, zf + v],
            [X2, y0 - dp + 0.07, zf + v + 0.08],
            [X + 0.1, y0 - dp + 0.07, zf + v + 0.08],
            m.trim,
          );
      }
    }
    P.slab(
      s,
      [x0 - 0.1, y0 - dp - 0.2, zt],
      [x1 + 0.1, y0 - dp - 0.2, zt],
      [x1 + 0.1, y0, zt + 0.5],
      [x0 - 0.1, y0, zt + 0.5],
      r.chance(0.5) ? m.M('corr', 0x6c6e6c) : m.roof,
      m.trim,
      0.08,
    );
  } else if (r.chance(S.balcony || 0)) {
    const pw = 1.5,
      dp = 1.6,
      zp = g + h1 - 0.05;
    for (const u of [-pw, pw - 0.2]) s.box(dx + u, y0 - dp, 0, dx + u + 0.2, y0 - dp + 0.2, zp, m.trim);
    s.box(dx - pw - 0.1, y0 - dp - 0.1, zp, dx + pw + 0.1, y0, zp + 0.25, m.trim, 0, m.stone);
    for (const [p, q] of [
      [
        [-pw, -dp],
        [pw, -dp],
      ],
      [
        [-pw, -dp],
        [-pw, 0],
      ],
      [
        [pw, -dp],
        [pw, 0],
      ],
    ])
      for (const v of [0.4, 0.75, 1.1])
        s.quad(
          [dx + p[0], y0 + p[1], zp + v],
          [dx + q[0], y0 + q[1], zp + v],
          [dx + q[0], y0 + q[1], zp + v + 0.07],
          [dx + p[0], y0 + p[1], zp + v + 0.07],
          m.iron,
        );
  } else if (S.porch) {
    const pk = r.pick(S.porch);
    if (pk !== 'none') P.porch(s, m, r, st, pk, dx, y0, g, { w: 2.1, d: 1.3, door: { frame: 0, k: 1, steps: 1 } });
  } else P.porch(s, m, r, st, 'flat', dx, y0, g + 0.35, { w: 1.9 });
  const bs = r(),
    vb = full > 1 && !gal ? (up ? z2 - 0.75 : g + h1 - 0.32) : g + 2.52,
    bl = Math.min(big[1] - big[0] - 0.6, 6.5),
    bc = clamp((big[0] + big[1]) / 2, bl / 2 + 0.3, w - bl / 2 - 0.3);
  if (!gal && fl > 1) {
    if (shut) flat(f0, bc - bl / 2, bc + bl / 2, vb, vb + 0.62, 0.06, m.M('plain', 0x8c877c, { age: 0.7 }));
    else P.board(s, m, f0, bc - bl / 2, bc + bl / 2, vb, vb + 0.62, hue, bs);
  }
  const sx = arch ? (flip ? 1.1 : W - 1.1) : flip ? x1 - 0.9 : x0 + 0.9,
    dev = r.pick([0xc8a048, 0xb84c3c, 0xd8d0c0, 0x4c7c5c]),
    tall = 4.3;
  s.box(sx - 0.09, 0.75, 0, sx + 0.09, 0.93, tall, m.trim);
  s.box(sx - 0.05, 0.3, tall - 0.12, sx + 0.05, 1.9, tall, m.trim);
  if (!shut) {
    const zb = tall - 1.45,
      face = m.M('plain', hue, { old: 0, age: 0.1 }),
      dv = m.M('plain', dev, { old: 0, age: 0.1 });
    s.box(sx - 0.05, 1, zb - 0.06, sx + 0.05, 2.1, tall - 0.15, m.trim);
    for (const k of [-1, 1]) {
      const X = sx + k * 0.065;
      s.quad([X, 1.08, zb], [X, 2.02, zb], [X, 2.02, tall - 0.22], [X, 1.08, tall - 0.22], face);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.2832,
          b = ((i + 1) / 8) * 6.2832;
        s.tri(
          [X + k * 0.01, 1.55, zb + 0.62],
          [X + k * 0.01, 1.55 + cos(a) * 0.32, zb + 0.62 + sin(a) * 0.4],
          [X + k * 0.01, 1.55 + cos(b) * 0.32, zb + 0.62 + sin(b) * 0.4],
          dv,
        );
      }
    }
  } else
    Y.toLet(s, y, clamp(bc + x0, 2, W - 2), y0 - 0.1, gal ? g + h1 + 0.2 : g + h1 + 0.3, { wall: 1, w: 1.3, h: 1.2 });
  Y.sheet(s, 0, 0, W, y0 + 0.1, 0.02, paved(s, r.pick(['cobbles', 'setts', 'gravel', 'earth']), { age: st.age }));
  if (arch) Y.sheet(s, x0 + au, y0, x0 + au + aw, y1, 0.03, paved(s, 'setts'));
  const free = u =>
      Math.abs(u - dx) > 1.6 && !(arch && u > x0 + au - 0.9 && u < x0 + au + aw + 0.9) && Math.abs(u - sx) > 0.9,
    by = y0 - (gal ? 2.5 : bayed.length ? 1.35 : 0.75);
  const seats = r.fork();
  if (!shut)
    for (const u of [x0 + w * 0.2, x0 + w * 0.42, x0 + w * 0.78])
      if (free(u) && seats.chance(0.75)) {
        const n = note(s);
        s.box(u - 0.8, by, 0.4, u + 0.8, by + 0.35, 0.48, m.wood);
        for (const e of [-0.65, 0.55]) s.box(u + e, by + 0.05, 0, u + e + 0.1, by + 0.3, 0.4, m.wood);
        if (seats.chance(0.5)) Y.barrel(s, y, u + 1.1, by + 0.2, 0.8);
        if (y.T.y < y.T.when([0.05, 2.5], 'bench', u)) drop(s, n);
      }
  const tx = arch ? (flip ? W * 0.62 : W * 0.38) : W / 2;
  if (free(tx)) {
    const n = note(s);
    s.box(
      tx - 0.9,
      0.5,
      0,
      tx + 0.9,
      1.1,
      0.6,
      m.stone,
      0,
      shut ? m.dark : (m.water ||= m.M('glass', 0x2c3438, { refl: 0.08, occ: 0 })),
    );
    if (y.T.y < y.T.when([0.1, 4], 'trough')) drop(s, n);
  }
  s.lamp(dx, y0 - 0.8, g + 2.6, 2.6, [1, 0.72, 0.4], 8);
  s.lamp(sx, 1.4, 2.6, 1.4, [1, 0.7, 0.4], 6);
  behind(s, m, y, G, st, { W, D, S, x0, x1, y0, y1, w, flip, arch, way, au, aw, g, B, shut, o, wallT, z1, h1 });
  st.walls = [
    {
      box: [x0, y0, x1, y1],
      z: z1,
      axis: 'x',
      rise: top === 'hip' ? 0 : rise,
      wall: wallT,
      mat: m.wall,
      kit: 'inn',
      sides: [0, 1, 2, 3],
      much: 0.95,
      mend: up ? 0 : 1,
    },
  ];
  Y.bare(s, y, W, D, { from: y1, paved: 1 });
  Y.leavings(s, y, W, D, (x, v, R) => !B.some(b => x > b[0] - R && x < b[2] + R && v > b[1] - R && v < b[3] + R), {
    from: y1 + 1.6,
    brick: S.wall === 'brick' ? S.hex[0] : undefined,
  });
  Y.neglect(s, y, W, D, B);
  return Math.max(zc, tall);
}
// The yard: a kitchen wing, stables across the back, a pump, barrels, straw, a cart.
function behind(s, m, y, r, st, k) {
  const { W, D, S, x0, x1, y0, y1, w, flip, arch, way, au, aw, g, B, shut, o, wallT, z1, h1 } = k,
    wk = wallT === 'clap' ? 'board' : wallT === 'stone' ? 'stone' : r.pick(['brick', 'brick', 'board']),
    ow = { stone: 0.37, brick: 0.24, board: 0.16 }[wk];
  Y.sheet(
    s,
    0,
    y0,
    W,
    D,
    0.02,
    paved(s, r.pick(['setts', 'cobbles', 'cobbles', 'cinder']), { age: Math.max(0.3, st.age) }),
  );
  Y.fence(s, y, wk, [0.02, way && !flip ? y1 : y0 + 0.3], [0.1, D - 0.1], { h: 1.8 });
  Y.fence(s, y, wk, [W - ow, y0 + 0.3], [W - 0.1, D - 0.1], { h: 1.8 });
  const right = arch ? au < w / 2 : flip,
    q = Math.min(4.4, w * 0.34),
    sd = Math.min(4.4, D * 0.17),
    ys = D - 0.15 - sd,
    l = Math.min(ys - y1 - 2.4, r.range(4, 6)),
    a = right ? x1 - q : x0,
    low = z1 > g + h1 + 1.5 && r.chance(0.5),
    zz = low ? g + h1 + 1.7 : g + 2.6;
  let yb = y1;
  if (l > 2) {
    const H = [
      {
        u0: l * 0.3 - 0.45,
        u1: l * 0.3 + 0.45,
        v0: g,
        v1: g + 2.05,
        door: 1,
        o: { k: 2, door: (m.back ||= m.M('plain', 0x54483a)) },
      },
      { u0: l * 0.72 - 0.5, u1: l * 0.72 + 0.5, v0: g + 0.95, v1: g + 2.1 },
    ];
    P.block(s, m, r, st, {
      x0: a,
      y0: y1 - 0.2,
      x1: a + q,
      y1: y1 + l,
      z1: zz,
      g,
      skip: [0],
      holes: [[], right ? [] : H, [{ u0: q / 2 - 0.5, u1: q / 2 + 0.5, v0: zz - 1.6, v1: zz - 0.5 }], right ? H : []],
      o: { ...o, shut: 0, head: 0 },
      corner: S.corner ? m.trim : 0,
    });
    P.gable(s, m, a, y1 - 0.1, a + q, y1 + l, zz, (q / 2) * 0.8, 'y', {
      ends: [0, 0.15],
      eave: 0.2,
      gables: [0, 1],
      bare: [0],
      edge: m.wood,
    });
    P.chimney(s, m, r, a + q / 2, y1 + l - 0.4, zz, zz + q * 0.4 + 0.9, 2, 'x');
    yb = y1 + l;
    B.push([a, y1, a + q, yb]);
  }
  // Stables: half doors in a row, a loft door over one of them.
  const gate = way || r.chance(0.4) ? 2.8 : 0,
    sa = ow,
    sw = W - 2 * ow - gate,
    sx = right ? sa + gate : sa,
    wl =
      wallT === 'clap' || r.chance(0.3)
        ? m.M('wood', r.pick([0x6e6152, 0x5c4f42, 0x3a3531]))
        : wallT === 'plain'
          ? m.wall
          : m.M(wallT, wallT === 'stone' ? 0x948a76 : 0x7e5444),
    n = Math.max(2, Math.round(sw / 2.9)),
    dr = m.M('wood', r.pick([0x4c5a4a, 0x5a4636, 0x6c3c30])),
    z = 2.7,
    T0 = y.T;
  P.block(s, m, r, st, {
    x0: sx,
    y0: ys,
    x1: sx + sw,
    y1: D - 0.15,
    z1: z,
    g: 0.1,
    wall: wl,
    skip: [],
    holes: [
      Array.from({ length: n }, (_, i) => {
        const u = (sw * (i + 0.5)) / n,
          wide = i === (right ? n - 1 : 0) && sw / n > 2.7;
        return {
          u0: u - (wide ? 1.15 : 0.6),
          u1: u + (wide ? 1.15 : 0.6),
          v0: 0.1,
          v1: 2.2,
          door: 1,
          o: { door: dr, k: 2, steps: 0, t: 0.1 },
        };
      }),
      [],
      [],
      [],
    ],
    o: { head: 0 },
  });
  P.gable(s, m, sx, ys, sx + sw, D - 0.15, z, (sd / 2) * 0.85, 'x', {
    eave: 0.13,
    ends: [0.05, 0.05],
    wall: wl,
    edge: m.wood,
    roof: r.chance(0.25) ? m.M('corr', 0x7c7a76) : m.roof,
  });
  if (r.chance(0.6))
    P.dormer(s, m, r, st, sx + sw * r.pick([0.3, 0.5, 0.7]), ys + 0.15, z + 0.1, 1.4, 1.2, 1.3, 0, {
      kind: 'gable',
      wall: wl,
      o: { glaze: 'one', head: 0, frame: 0 },
    });
  B.push([sx, ys, sx + sw, D]);
  if (gate)
    Y.fence(s, y, wk, [right ? ow : sx + sw, D - ow - 0.06], [right ? sx : W - ow, D - 0.02], {
      h: 1.8,
      gap: [0.3, 2.5],
    });
  const px = right ? x0 + 0.7 : x1 - 0.7,
    hx = right ? ow + 0.15 : W - ow - 1.4;
  if (ys - y1 > 4.5) {
    Y.hut(s, y, hx, y1 + (arch ? 1.2 : 0.6), hx + 1.2, y1 + (arch ? 2.6 : 2), 2.15, right ? 1 : 3, {
      door: right ? 1 : 3,
      heart: 1,
    });
  }
  if (st.wild) return;
  const straw = (m.straw ||= s.material({ type: 'dirt', c: P.srgb(0x8a7a52), age: 0.1 })),
    mx = (sx + sx + sw) / 2,
    my = ys - 1.1;
  for (let i = 0; i < 9; i++) {
    const X = clamp(mx + r.range(-0.42, 0.42) * sw, 1.2, W - 1.2),
      v = my + r.range(-0.7, 0.8),
      a = r() * 6.28,
      R = r.range(0.3, 0.8),
      p = t => [X + cos(a + t) * R, v + sin(a + t) * R * 0.6, 0.036 + i * 0.001];
    if (T0.soft >= T0.when([0.05, 1.5], 'straw', i)) s.quad(p(0), p(1.3), p(3), p(4.6), straw);
  }
  void px;
  const cx = right ? (ow + a) / 2 : (a + q + W - ow) / 2;
  if (ys - yb > 3) Y.coal(s, y, right ? a + q - 0.9 : a + 0.9, yb + 0.6, { when: [0.1, 2] });
  if (!shut) {
    if (ys - y1 > 6 && T0.soft >= T0.when([0.1, 2.5], 'cart'))
      cart(s, m, clamp(cx - 0.4, 1.4, W - 2.8), (y1 + ys) / 2 + 0.6, 1.15);
    for (let i = 0, N = r.int(3, 6); i < N; i++) {
      const X = right ? a - 0.4 - (i % 3) * 0.66 : a + q + 0.4 + (i % 3) * 0.66;
      Y.barrel(s, y, clamp(X, 0.6, W - 0.6), y1 + 1 + Math.floor(i / 3) * 0.66, 0.8);
    }
  }
  Y.barrel(s, y, clamp(cx, 0.6, W - 0.6), ys - 0.5);
}
