// A country railway station about 1850 to 1904. Street side: forecourt and booking hall. Behind it the platform, one
// running line and a siding, straight through the plot from edge to edge, so the line can be carried on from either
// side.
// The rails lie at y = station.rail(D) for anyone who has to meet them, and the line's middle is flat.
import * as P from './homes-parts.mjs';
import * as Y from './homes-yard.mjs';
import { note, drop } from './years.mjs';
import { paved, cope, quoins, lancet, clock } from './homes-more.mjs';
import { cart } from './homes-shop.mjs';
import { cos, sin } from '../core/sums.mjs';
const { HEX, clamp, flat, ledge, faces } = P;
export const STATIONS = {
  brick: {
    odds: 2.4,
    built: [1850, 1904],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: HEX.slate,
    pitch: [0.65, 0.85],
    glaze: ['two', 'six'],
    head: ['flat', 'arch'],
    headHex: [0xd6ceb8, 0xcfc6b2],
    quoin: 0.4,
    tough: 1.1,
    care: 0.8,
  },
  stone: {
    odds: 1.4,
    built: [1846, 1890],
    wall: 'stone',
    hex: HEX.stone,
    roof: HEX.slate,
    pitch: [0.9, 1.1],
    glaze: ['case', 'two'],
    head: ['flat', 'hood'],
    headHex: [0xc0b6a0, 0xb8ae98],
    cope: 1,
    plinth: 'stone',
    tough: 1.35,
    care: 0.8,
  },
  timber: {
    odds: 1.8,
    built: [1852, 1904],
    wall: 'clap',
    hex: [0xd8cca8, 0xbd9f6a, 0xa3ad94, 0x8c5a48],
    roof: [...HEX.slate, ...HEX.shingle],
    pitch: [0.6, 0.8],
    glaze: ['two', 'six'],
    frame: 1,
    corner: 1,
    deep: 1,
    tough: 0.75,
    care: 0.75,
  },
};
export const railY = D => [D - 5.9, D - 2.3]; // middle of the running line, then of the siding
const FL = 0.92,
  GAUGE = 0.72;
export function station(s, r, W, D, st) {
  const name = P.pick(r, STATIONS, st, W),
    S = STATIONS[name];
  s.room = { kind: 'works', trade: 4 };
  P.settle(st, S.tough, S.care);
  if (s.info) s.info.name = name;
  const shut = st.empty > 0 || st.ruin > 0,
    m = P.paints(s, r, st, {
      wall: S.wall,
      hex: r.pick(S.hex),
      roof: r.pick(S.roof),
      plinth: S.plinth,
      plinthHex: S.plinth ? 0x8c8474 : undefined,
    }),
    y = Y.yard(s, r, st, { when: { front: [0.05, 1], side: [0.2, 3], rough: [0.02, 0.3], flowers: [0.5, 4] } }),
    flip = r.chance(0.5),
    mx = x => (flip ? W - x : x),
    house = m.M('plain', r.pick([0x4c5c48, 0x6c3c30, 0x3c4a5c, 0x7c6a44]));
  const [ry, sy] = railY(D),
    pe = ry - 1.62,
    b1 = pe - r.range(2.7, 3.1),
    d = clamp(b1 - 3.4, 4.6, 5.8),
    y0 = b1 - d,
    w = W * r.range(0.34, 0.42),
    x0 = W * 0.5 - w * 0.5 + r.range(-3, 3),
    x1 = x0 + w,
    g = 0.3,
    h = r.range(3.95, 4.3),
    z1 = g + h,
    rise = (d / 2) * r.range(...S.pitch),
    B = [[x0, y0, x1, b1]];
  // Ground: cinders everywhere, setts where the carts turn, ballast and grass beyond.
  Y.sheet(s, 0, 0, W, D, 0.02, paved(s, 'cinder'));
  Y.sheet(s, W * 0.12, 0, W * 0.88, y0, 0.03, paved(s, r.pick(['setts', 'gravel', 'gravel']), { age: st.age }));
  const flags = paved(s, 'flags', { age: st.age }),
    wallM = S.wall === 'clap' ? m.M('wood', 0x5c4e40) : m.M('brick', 0x74503f),
    p0 = W * 0.06,
    p1 = W * 0.94,
    slope = 3.2;
  s.box(p0 + slope, b1 - 0.3, 0, p1 - slope, pe, FL, wallM, 0, flags);
  for (const [a, b] of [
    [p0, p0 + slope],
    [p1, p1 - slope],
  ]) {
    const q = [
      [a, b1 - 0.3, 0.03],
      [b, b1 - 0.3, FL],
      [b, pe, FL],
      [a, pe, 0.03],
    ];
    s.quad(...(a < b ? [q[0], q[1], q[2], q[3]] : [q[1], q[0], q[3], q[2]]), flags);
    s.tri([a, pe, 0], [b, pe, 0], [b, pe, FL], wallM);
  }
  s.quad(
    [p0 + slope, pe - 0.32, FL + 0.015],
    [p1 - slope, pe - 0.32, FL + 0.015],
    [p1 - slope, pe - 0.02, FL + 0.015],
    [p0 + slope, pe - 0.02, FL + 0.015],
    m.M('plain', 0xd0c8b4, { age: 0.4 }),
  );
  track(s, m, 0, W, ry);
  track(s, m, 0, W, sy, 1);
  // Booking hall between two gabled ends, one storey; the master's rooms are upstairs over one of them.
  const o = {
      glaze: r.pick(S.glaze),
      frame: S.frame,
      head: S.head && r.pick(S.head),
      headM: S.headHex && m.M('plain', r.pick(S.headHex)),
      rev: S.wall === 'clap' ? m.trim : m.wall,
      t: S.frame ? 0.06 : 0.16,
    },
    ew = Math.min(5.6, w * 0.27),
    tall = r.chance(0.65),
    ends = r.chance(0.8) || tall,
    n = Math.max(3, Math.round((w - 2 * ew) / 2.3)),
    front = [],
    plat = [],
    bay = u => ({ u0: u - 0.55, u1: u + 0.55, v0: g + 0.95, v1: g + 2.75 }),
    dk = Math.floor(n / 2),
    gone = m.M('plain', 0x4c4034);
  for (let i = 0; i < n; i++) {
    const u = ew + ((w - 2 * ew) * (i + 0.5)) / n;
    front.push(i === dk ? { u0: u - 0.75, u1: u + 0.75, v0: g, v1: g + 2.8, door: 1, o: { fan: 1 } } : bay(u));
    plat.push(
      i % 2 === dk % 2
        ? { u0: w - u - 0.6, u1: w - u + 0.6, v0: FL, v1: FL + 2.2, door: 1, o: { steps: 0, door: house } }
        : { ...bay(w - u), v0: FL + 0.8, v1: FL + 2.2 },
    );
  }
  if (!ends)
    for (const u of [ew * 0.5, w - ew * 0.5])
      (front.push(bay(u)), plat.push({ ...bay(u), v0: FL + 0.8, v1: FL + 2.2 }));
  const F = P.block(s, m, r, st, {
    x0,
    y0,
    x1,
    y1: b1,
    z1,
    g,
    holes: [front, ends ? [] : [bay(d / 2)], plat, ends ? [] : [bay(d / 2)]],
    o,
    corner: S.corner ? m.trim : 0,
    d: { frame: S.frame, steps: 1 },
  });
  P.gable(s, m, x0, y0, x1, b1, z1, rise, 'x', { eave: 0.35, ends: [0.2, 0.2], edge: S.corner ? m.trim : m.wood });
  void gone;
  let zt = z1 + rise;
  if (ends)
    for (const [i, a] of [x0, x1 - ew].entries()) {
      const up = tall && (i === 1) !== flip,
        z = up ? z1 + 2.7 : z1 + 0.25,
        e0 = y0 - 0.9,
        cr = (ew / 2) * S.pitch[1],
        c = ew / 2,
        H = [{ u0: c - 0.8, u1: c + 0.8, v0: g + 0.9, v1: g + 2.8 }],
        Q = P.block(s, m, r, st, {
          x0: a,
          y0: e0,
          x1: a + ew,
          y1: b1 + 0.12,
          z1: z,
          g,
          holes: [
            [...H, ...(up ? [{ u0: c - 0.6, u1: c + 0.6, v0: z1 + 0.5, v1: z1 + 2 }] : [])],
            i === 1 ? [bay(d / 2)] : [],
            [
              { u0: c - 0.6, u1: c + 0.6, v0: FL + 0.8, v1: FL + 2.3 },
              ...(up ? [{ u0: c - 0.6, u1: c + 0.6, v0: z1 + 0.5, v1: z1 + 2 }] : []),
            ],
            i === 0 ? [bay(d / 2)] : [],
          ],
          o,
          corner: S.corner ? m.trim : 0,
        });
      P.gable(s, m, a, e0, a + ew, b1 + 0.12, z, cr, 'y', {
        ends: S.cope ? [0, 0] : [0.35, 0.35],
        eave: 0.28,
        barge: S.cope ? 0 : 0.2,
      });
      if (S.cope)
        for (const v of [e0 + 0.17, b1 - 0.05]) {
          s.push(a + c, v, 0, 1);
          cope(s, 0, -c, c, z, cr, o.headM, m.wall);
          s.pop();
        }
      P.attic(Q[0], m, r, c, z + 0.2, 0.6, Math.min(0.9, cr * 0.4));
      if (r.chance(S.quoin || 0)) quoins(Q[0], g, z, m.trim);
      B.push([a, e0, a + ew, b1]);
      zt = Math.max(zt, z + cr);
    }
  for (const t of [0.16, 0.84, 0.5])
    if (t !== 0.5 || r.chance(0.5))
      P.chimney(
        s,
        m,
        r,
        x0 + w * t,
        (y0 + b1) / 2 + 0.6,
        z1,
        (tall && t !== 0.5 ? zt : z1 + rise) + 0.9,
        r.int(2, 3),
        'y',
      );
  clock(F[2], m, w / 2 + ((w - 2 * ew) / n) * 0.5, z1 - 0.55, 0.38);
  // Canopy over the platform on iron posts, with a cut-out edge; a small one over the street door.
  const cx = x0 + ew + ((w - 2 * ew) * (dk + 0.5)) / n,
    zc = Math.min(FL + 3.1, z1 - 0.62),
    ca = x0 + (ends ? 0.3 : 0),
    cb = x1 - (ends ? 0.3 : 0),
    cp = pe - 0.75,
    tin = r.chance(0.5) ? m.M('corr', 0x7c8084) : m.roof;
  P.slab(s, [ca, cp, zc - 0.1], [cb, cp, zc - 0.1], [cb, b1, zc + 0.45], [ca, b1, zc + 0.45], tin, m.trim, 0.07);
  {
    const e = 0.42,
      k = Math.round((cb - ca) / 0.6);
    for (let i = 0; i < k; i++) {
      const a = ca + ((cb - ca) * i) / k,
        b = ca + ((cb - ca) * (i + 1)) / k;
      s.quad(
        [b, cp + 0.02, zc - 0.1],
        [a, cp + 0.02, zc - 0.1],
        [a, cp + 0.02, zc - 0.1 - e * 0.55],
        [b, cp + 0.02, zc - 0.1 - e * 0.55],
        m.trim,
      );
      s.tri(
        [b, cp + 0.02, zc - 0.1 - e * 0.55],
        [a, cp + 0.02, zc - 0.1 - e * 0.55],
        [(a + b) / 2, cp + 0.02, zc - 0.1 - e],
        m.trim,
      );
    }
    const np = Math.max(3, Math.round((cb - ca) / 4.4));
    for (let i = 0; i <= np; i++) {
      const x = ca + 0.3 + ((cb - ca - 0.6) * i) / np;
      s.cyl(x, cp - 0.35, FL, 0.1, zc, 0.07, 6, house);
      for (const k2 of [-1, 1])
        s.tri([x, cp - 0.35, zc - 0.8], [x + k2 * 0.75, cp - 0.35, zc - 0.06], [x, cp - 0.35, zc - 0.06], house);
    }
  }
  s.box(cx - 1.6, y0 - 1.3, g + 3.05, cx + 1.6, y0, g + 3.2, m.trim, 0, (m.lead ||= m.M('tar', 0x6c6e70)));
  for (const e of [-1.45, 1.3])
    s.quad(
      [cx + e, y0, g + 2.4],
      [cx + e, y0 - 1.1, g + 3.05],
      [cx + e + 0.12, y0 - 1.1, g + 3.05],
      [cx + e + 0.12, y0, g + 2.4],
      house,
    );
  // Down the line: goods shed at one end, signal box and water tank at the other.
  const gs = W * 0.19,
    ga = mx(1.2),
    gb = mx(1.2 + gs),
    gx0 = Math.min(ga, gb),
    gx1 = Math.max(ga, gb),
    gy = Math.max(1.4, b1 - 7),
    gz = 4.3,
    wd = m.M('wood', r.pick([0x5c4a3a, 0x6c5a46, 0x4a4038]));
  if (x0 - 3 > gs || W - x1 - 3 > gs) {
    const wl = S.wall === 'clap' || r.chance(0.4) ? wd : m.wall,
      Q = P.block(s, m, r, st, {
        x0: gx0,
        y0: gy,
        x1: gx1,
        y1: b1 - 0.5,
        z1: gz,
        g: 0.3,
        wall: wl,
        holes: [
          [{ u0: gs / 2 - 1.5, u1: gs / 2 + 1.5, v0: 0.3, v1: 3.3, door: 1, o: { door: house, k: 2, steps: 0 } }],
          [],
          [{ u0: gs / 2 - 1.4, u1: gs / 2 + 1.4, v0: FL, v1: 3.6, door: 1, o: { door: house, k: 2, steps: 0 } }],
          [],
        ],
        o: { head: 0 },
      });
    P.gable(s, m, gx0, gy, gx1, b1 - 0.5, gz, ((gx1 - gx0) / 2) * 0.55, gx1 - gx0 < b1 - 0.5 - gy ? 'y' : 'x', {
      eave: 0.4,
      ends: [0.3, 0.3],
      wall: wl,
      roof: r.chance(0.4) ? m.M('corr', 0x7c7a76) : m.roof,
    });
    void Q;
    B.push([gx0, gy, gx1, b1]);
    s.box(gx0 + 0.3, b1 - 0.5, 0, gx1 - 0.3, b1 - 0.25, FL, wallM);
  }
  const bx = mx(W - 5),
    by = b1 - 1.9;
  s.box(bx - 1.8, by - 1.5, 0, bx + 1.8, by + 1.3, 2, S.wall === 'clap' ? wd : m.wall);
  s.box(bx - 1.75, by - 1.45, 2, bx + 1.75, by + 1.25, 4, m.trim);
  s.mass(bx - 1.8, by - 1.5, 0, bx + 1.8, by + 1.3, 4);
  for (const f of faces(s, bx - 1.8, by - 1.5, bx + 1.8, by + 1.3)) {
    flat(f, 0.1, f.W - 0.1, 2.55, 3.85, 0.03, shut ? m.board : m.glass, r());
    const k = Math.round(f.W / 0.7);
    for (let i = 0; i <= k; i++) {
      const u = clamp((f.W * i) / k, 0.08, f.W - 0.08);
      flat(f, u - 0.05, u + 0.05, 2.5, 3.9, 0.06, m.trim);
    }
    flat(f, 0.1, f.W - 0.1, 3.18, 3.26, 0.06, m.trim);
  }
  P.gable(s, m, bx - 1.8, by - 1.5, bx + 1.8, by + 1.3, 4, 1.1, 'x', {
    eave: 0.35,
    ends: [0.35, 0.35],
    wall: m.trim,
    barge: 0.12,
  });
  const sd = flip ? 1 : -1;
  for (let i = 0; i < 6; i++)
    s.box(bx + sd * (1.8 + i * 0.28), by - 1.4, 0, bx + sd * (2.08 + i * 0.28), by - 0.6, 2 - i * 0.33, wd);
  B.push([bx - 1.8, by - 1.5, bx + 1.8, by + 1.3]);
  const tx = mx(W * 0.8),
    ty = Math.max(2.4, b1 - 4.4);
  if (Math.abs(tx - bx) > 4 && (tx > x1 + 2.2 || tx < x0 - 2.2)) {
    const n = note(s),
      q = 1.25;
    s.box(tx - q, ty - q, 0, tx + q, ty + q, 3.1, m.wall === wd ? wd : wallM);
    s.box(
      tx - q - 0.35,
      ty - q - 0.35,
      3.1,
      tx + q + 0.35,
      ty + q + 0.35,
      4.7,
      y.iron,
      0,
      (m.water ||= m.M('glass', 0x2c3438, { refl: 0.08, occ: 0 })),
    );
    for (const v of [3.4, 4, 4.5])
      for (const f of faces(s, tx - q - 0.35, ty - q - 0.35, tx + q + 0.35, ty + q + 0.35))
        flat(f, 0, f.W, v, v + 0.08, 0.04, house);
    if (y.T.y < y.T.when([0.4, 5], 'tank')) drop(s, n);
    B.push([tx - 1.6, ty - 1.6, tx + 1.6, ty + 1.6]);
  }
  // On the platform and in the forecourt.
  const G = r.fork(),
    Z = r.fork();
  for (const e of [0.13, 0.87]) {
    const x = W * e,
      v = b1 + 0.3,
      hue = 0x28344c;
    for (const k of [-1.3, 1.2]) s.box(x + k, v, FL, x + k + 0.1, v + 0.1, FL + 2.1, m.trim);
    const q = P.signM(m, s, hue, FL + 1.3, FL + 1.95);
    s.box(x - 1.3, v + 0.02, FL + 1.25, x + 1.3, v + 0.1, FL + 2, m.trim);
    s.quad(
      [x + 1.2, v + 0.12, FL + 1.3],
      [x - 1.2, v + 0.12, FL + 1.3],
      [x - 1.2, v + 0.12, FL + 1.95],
      [x + 1.2, v + 0.12, FL + 1.95],
      q,
      0.37,
    );
  }
  for (const x of [p0 + slope + 1.5, x0 - 1.6, x1 + 1.6, p1 - slope - 1.5]) {
    s.cyl(x, b1 + 0.5, FL, 0.07, FL + 2.9, 0.05, 6, house);
    s.box(x - 0.16, b1 + 0.34, FL + 2.9, x + 0.16, b1 + 0.66, FL + 3.3, (m.lit ||= m.M('plain', 0xd8c890, { old: 0 })));
    s.lamp(x, b1 + 0.5, FL + 3, 3, [1, 0.74, 0.42], 9);
  }
  for (const t of [0.3, 0.7]) {
    const x = x0 + w * t;
    s.box(x - 0.9, b1 + 0.15, FL + 0.42, x + 0.9, b1 + 0.55, FL + 0.5, m.wood);
    s.box(x - 0.9, b1 + 0.15, FL + 0.5, x + 0.9, b1 + 0.2, FL + 1, m.wood);
  }
  const T0 = st.years,
    busy = (k, from, to) => T0.soft >= T0.when([from, to], k);
  if (!shut) {
    const can = m.M('plain', 0x9a9c9a, { old: 0 }),
      n = note(s);
    for (let i = 0, N = G.int(4, 9), X = mx(W * 0.3); i < N; i++)
      s.cyl(X + (i % 5) * 0.42, b1 + 0.7 + Math.floor(i / 5) * 0.42, FL, 0.17, FL + 0.62, 0.1, 7, can);
    if (!busy('churns', 0.05, 0.8)) drop(s, n);
    const tb = mx(W * 0.7);
    s.box(tb - 0.9, b1 + 0.6, FL + 0.4, tb + 0.9, b1 + 1.4, FL + 0.5, wd);
    for (let i = 0; i < 4; i++) {
      const a = tb - 0.8 + (i % 3) * 0.55,
        z = FL + (i === 3 ? 0.95 : 0.5);
      s.box(a, b1 + 0.7, z, a + 0.48, b1 + 1.2, z + 0.42, G.pick([m.wood, m.board, house]));
    }
    for (const e of [-0.7, 0.6]) s.box(tb + e, b1 + 0.7, FL, tb + e + 0.1, b1 + 1.3, FL + 0.4, y.iron);
    cart(s, m, clamp(cx + (flip ? -5 : 5), 3, W - 4), Math.max(1.4, y0 - 2), 1.2);
    if (Z.chance(0.85))
      for (let i = 0, N = Z.int(2, 4), X = W * 0.5 - N * 2.9 + Z.range(-6, 6); i < N; i++)
        wagon(s, m, y, Z, X + i * 5.7, sy);
  }
  Y.fence(s, y, 'pale', [0.02, 0.05], [W * 0.3, 0.05], { h: 1.1 });
  Y.fence(s, y, 'pale', [W * 0.7, 0.05], [W - 0.02, 0.05], { h: 1.1 });
  Y.fence(s, y, 'pale', [0.02, 0.3], [0.1, pe - 0.3], { h: 1.1 });
  Y.fence(s, y, 'pale', [W - 0.14, 0.3], [W - 0.02, pe - 0.3], { h: 1.1 });
  if (D - sy > 1.9) Y.fence(s, y, 'rail', [0.1, D - 0.16], [W - 0.1, D - 0.1]);
  if (!st.wild)
    for (const a of [x0 - 4.4, x1 + 1.4])
      if (!B.some(b => a < b[2] && a + 3 > b[0] && b1 - 1.4 < b[3] && b1 > b[1] && b !== B[0]))
        Y.flowers(s, y, a, b1 - 1.3, a + 3, b1 - 0.5, 0.8);
  Y.toLet(s, y, cx + 3.4, y0 - (ends ? 1.2 : 0.1), g + 2.9, { wall: 1, w: 1.2, h: 1 });
  s.lamp(cx, y0 - 1.4, g + 2.8, 2.4, [1, 0.74, 0.42], 8);
  Y.bare(s, y, W, y0, { paved: 1 });
  Y.leavings(s, y, W, b1 - 1, (x, v, R) => !B.some(b => x > b[0] - R && x < b[2] + R && v > b[1] - R && v < b[3] + R));
  Y.neglect(s, y, W, D, [...B, [0, b1 - 0.3, W, D]]);
  if (st.wild)
    for (let i = 0; i < W * 0.35; i++)
      Y.bush(
        s,
        y,
        st.roll.range(0.8, W - 0.8),
        st.roll.pick([ry, sy, (ry + sy) / 2]) + st.roll.range(-0.6, 0.6),
        st.roll.range(0.3, 0.7),
        undefined,
        { when: [0, 0] },
      );
  return zt + 1;
}
// Two rails on sleepers in a bed of stones. The rails run right to both edges.
export function track(s, m, a, b, y, poor = 0) {
  const bed = (m.bed ||= [paved(s, 'gravel', { c: P.srgb(0x857a68), age: 0.3 }), paved(s, 'cinder')]),
    tie = (m.tie ||= m.M('wood', 0x40362c)),
    rail = (m.railM ||= m.M('plain', 0x6c625a, { old: 0, age: 0.2 })),
    z = poor ? 0.06 : 0.12;
  Y.sheet(s, a, y - 1.45, b, y + 1.45, z, bed[poor]);
  s.quad([a, y - 1.6, 0.02], [b, y - 1.6, 0.02], [b, y - 1.45, z], [a, y - 1.45, z], bed[poor]);
  const n = Math.round((b - a) / 0.82);
  for (let i = 0; i < n; i++) {
    const x = a + ((b - a) * (i + 0.5)) / n;
    s.quad2(
      [x - 0.13, y - 1.22, z + 0.04],
      [x + 0.13, y - 1.22, z + 0.04],
      [x + 0.13, y + 1.22, z + 0.04],
      [x - 0.13, y + 1.22, z + 0.04],
      tie,
      ((i * 7) % 10) / 10,
    );
  }
  for (const e of [-GAUGE, GAUGE]) {
    s.quad2(
      [a, y + e - 0.045, z + 0.17],
      [b, y + e - 0.045, z + 0.17],
      [b, y + e + 0.045, z + 0.17],
      [a, y + e + 0.045, z + 0.17],
      rail,
    );
    s.quad2(
      [a, y + e - 0.045, z + 0.04],
      [b, y + e - 0.045, z + 0.04],
      [b, y + e - 0.045, z + 0.17],
      [a, y + e - 0.045, z + 0.17],
      rail,
    );
    s.quad2(
      [b, y + e + 0.045, z + 0.04],
      [a, y + e + 0.045, z + 0.04],
      [a, y + e + 0.045, z + 0.17],
      [b, y + e + 0.045, z + 0.17],
      rail,
    );
  }
}
// Four-wheeled goods wagon: open with coal, open and empty, or a covered van.
export function wagon(s, m, y, r, x, v) {
  const kind = r.pick(['coal', 'coal', 'open', 'van']),
    c = m.M('wood', r.pick([0x6c3c30, 0x5c5a54, 0x4c4a44, 0x74644c]), { old: 0 }),
    L = 2.45,
    z = 1.15;
  if (x - L < 0.4) return;
  const k = s.hold(x, v);
  s.box(x - L, v - 1.05, z - 0.22, x + L, v + 1.05, z, y.iron);
  if (kind === 'van') {
    s.box(x - L, v - 1.1, z, x + L, v + 1.1, z + 1.95, c);
    P.gable(s, m, x - L, v - 1.1, x + L, v + 1.1, z + 1.95, 0.28, 'x', {
      eave: 0.06,
      ends: [0.06, 0.06],
      roof: (m.vanRoof ||= m.M('tar', 0x9a968c)),
      wall: c,
      ridge: 0,
    });
    for (const e of [-1.12, 1.12])
      for (const u of [-0.75, 0, 0.7])
        s.quad(
          [x + u, v + e, z + 0.1],
          [x + u + 0.07, v + e, z + 0.1],
          [x + u + 0.07, v + e, z + 1.85],
          [x + u, v + e, z + 1.85],
          y.iron,
        );
  } else {
    s.box(x - L, v - 1.1, z, x + L, v - 1, z + 0.95, c);
    s.box(x - L, v + 1, z, x + L, v + 1.1, z + 0.95, c);
    s.box(x - L, v - 1, z, x - L + 0.1, v + 1, z + 0.95, c);
    s.box(x + L - 0.1, v - 1, z, x + L, v + 1, z + 0.95, c);
    const f = kind === 'coal' ? (m.coal ||= s.material({ type: 'dirt', c: P.srgb(0x1e1d1e), age: 0.2 })) : m.wood,
      hh = kind === 'coal' ? 0.75 : 0.06;
    Y.sheet(s, x - L + 0.1, v - 1, x + L - 0.1, v + 1, z + hh, f);
    if (kind === 'coal') {
      const t = [x, v, z + 1.3];
      for (const [a, b] of [
        [
          [-2.2, -0.95],
          [2.2, -0.95],
        ],
        [
          [2.2, -0.95],
          [2.2, 0.95],
        ],
        [
          [2.2, 0.95],
          [-2.2, 0.95],
        ],
        [
          [-2.2, 0.95],
          [-2.2, -0.95],
        ],
      ])
        s.tri([x + a[0], v + a[1], z + hh], [x + b[0], v + b[1], z + hh], t, f);
    }
  }
  for (const e of [-1.5, 1.5])
    for (const q of [-0.8, 0.72]) {
      const n = 8,
        R = 0.46;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          b = ((i + 1) / n) * 6.2832;
        s.tri(
          [x + e, v + q, 0.75],
          [x + e + cos(a) * R, v + q, 0.75 + sin(a) * R],
          [x + e + cos(b) * R, v + q, 0.75 + sin(b) * R],
          y.iron,
        );
      }
    }
  for (const e of [-1, 1])
    for (const q of [-0.6, 0.6]) s.box(x + e * L, v + q - 0.1, z - 0.2, x + e * (L + 0.3), v + q + 0.1, z, y.iron);
  s.release(k);
}
