// Schools about 1840 to 1904: one long hall or a hall with classroom wings, tall windows high in the walls, a bell,
// separate doors for boys and girls, a walled yard divided down the middle, and the privies along the back.
import * as P from './homes-parts.mjs';
import * as Y from './homes-yard.mjs';
import { paved, cope, lancet, louvres, spire, piers, disc, clock, buttress } from './homes-more.mjs';
import { note, drop } from './years.mjs';
const { HEX, clamp, flat, ledge, faces } = P;
// wings: how many gabled classrooms come forward. bell: 'turret' on the ridge, 'cote' on a gable, 'tower' over the
// door.
export const SCHOOLS = {
  board: {
    odds: 2.4,
    built: [1868, 1904],
    wall: 'brick',
    hex: [...HEX.brick, 0xa05a44],
    roof: [...HEX.slate, HEX.tile[1]],
    pitch: [0.95, 1.15],
    wings: [2, 2, 3],
    bell: ['turret', 'turret', 'tower'],
    kind: 'square',
    head: 0xd6ceb8,
    bands: 0.7,
    cope: 0.6,
    h: [4.4, 5],
    tough: 1.1,
    care: 0.75,
  },
  village: {
    odds: 2,
    built: [1838, 1892],
    wall: 'stone',
    hex: HEX.stone,
    roof: [...HEX.slate, ...HEX.flag],
    pitch: [1, 1.2],
    wings: [1, 1, 2],
    bell: ['cote', 'cote', 'turret'],
    kind: 'point',
    head: 0xc0b6a0,
    bands: 0,
    cope: 0.8,
    h: [3.7, 4.2],
    tough: 1.35,
    care: 0.65,
  },
  brickold: {
    odds: 1.3,
    built: [1845, 1885],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: [...HEX.tile, ...HEX.slate],
    pitch: [1, 1.2],
    wings: [1, 2],
    bell: ['cote', 'turret'],
    kind: 'point',
    head: 0xcfc6b2,
    bands: 0.5,
    cope: 0.3,
    h: [3.8, 4.3],
    tough: 1.05,
    care: 0.65,
  },
  timber: {
    odds: 1.4,
    built: [1846, 1902],
    wall: 'clap',
    hex: [0xe2ddd0, 0xd8cca8, 0x9a4a38, 0xa3ad94, 0xe2ddd0],
    roof: [...HEX.shingle, ...HEX.slate],
    pitch: [0.75, 0.95],
    wings: [0, 1, 1],
    bell: ['turret'],
    kind: 'square',
    frame: 1,
    corner: 1,
    h: [3.6, 4.1],
    tough: 0.7,
    care: 0.6,
  },
};
const WHEN = { front: [0.02, 0.5], side: [0.2, 2.6], rough: [0.02, 0.3], tree: [0.5, 6], flowers: [0.5, 5] },
  SPAN = { tree: 24 };
export function school(s, r, W, D, st) {
  const name = P.pick(r, SCHOOLS, st, W),
    S = SCHOOLS[name];
  P.settle(st, S.tough, S.care);
  if (s.info) s.info.name = name;
  const shut = st.empty > 0 || st.ruin > 0,
    m = P.paints(s, r, st, {
      wall: S.wall,
      hex: r.pick(S.hex),
      roof: r.pick(S.roof),
      plinth: S.wall === 'stone' ? 'stone' : 'brick',
      plinthHex: S.wall === 'stone' ? 0x8c8474 : undefined,
    }),
    y = Y.yard(s, r, st, { when: WHEN, span: SPAN }),
    G = r.fork(),
    flip = r.chance(0.5),
    head = S.head ? m.M('plain', S.head) : m.trim,
    band = r.chance(S.bands || 0) ? head : 0;
  if (S.wall === 'stone') m.stack = m.M('stone', 0x8c8474);
  const n = r.pick(S.wings),
    w = Math.min(W - 5, n === 0 ? r.range(15, 19) : n === 1 ? r.range(17, 22) : r.range(22, 28)),
    d = clamp(D * 0.2, 6.4, 8),
    y0 = Math.min(D * 0.15, r.range(4.6, 6.2)) + (n ? 1.4 : 0),
    y1 = y0 + d,
    x0 = (W - w) / 2 + r.range(-0.8, 0.8),
    x1 = x0 + w,
    g = r.pick([0.3, 0.45]),
    h = r.range(...S.h),
    z1 = g + h,
    rise = (d / 2) * r.range(...S.pitch),
    B = [[x0, y0, x1, y1]],
    mx = u => (flip ? w - u : u),
    coped = r.chance(S.cope || 0);
  const wo = { kind: S.kind, frame: S.head ? head : m.trim, bar: m.trim, edge: S.head ? 0.2 : 0.13 },
    win = (f, u, ww, v, hh, o = {}) => {
      const gone = st.roll();
      lancet(f, m, u, v, ww, hh, {
        ...wo,
        bars: Math.max(1, Math.round(ww / 0.75)),
        cross: hh > 2.4 ? 3 : 2,
        seed: r(),
        boards: gone < st.boarded ? 1 : 0,
        ...o,
      });
    };
  // The hall, its ridge along the street, and the wings across it.
  const F = P.block(s, m, r, st, { x0, y0, x1, y1, z1, g, corner: S.corner ? m.trim : 0 });
  P.gable(s, m, x0, y0, x1, y1, z1, rise, 'x', {
    eave: 0.3,
    ends: coped ? [0, 0] : [0.25, 0.25],
    barge: S.corner ? 0.1 : 0,
    edge: S.corner ? m.trim : m.wood,
  });
  if (coped) for (const x of [x0 + 0.17, x1 - 0.17]) cope(s, x, y0, y1, z1, rise, head, m.wall);
  const ww = r.range(5.4, 6.8),
    fwd = r.range(1.6, 2.4),
    at =
      n === 0
        ? []
        : n === 1
          ? [mx(r.pick([ww / 2 + 0.02, w * 0.3]))]
          : n === 2
            ? [ww / 2 + 0.02, w - ww / 2 - 0.02]
            : [ww / 2 + 0.02, w / 2, w - ww / 2 - 0.02],
    solid = at.map(u => [u - ww / 2, u + ww / 2]);
  for (const u of at) {
    const a = x0 + u - ww / 2,
      b = a + ww,
      e0 = y0 - fwd,
      cr = Math.min((ww / 2) * S.pitch[1], rise * 1.05),
      Q = P.block(s, m, r, st, { x0: a, y0: e0, x1: b, y1: y0 + 0.3, z1, g, skip: [2], corner: S.corner ? m.trim : 0 });
    P.gable(s, m, a, e0, b, y0 + d * 0.5, z1, cr, 'y', {
      ends: [coped ? 0 : 0.3, 0],
      eave: 0.28,
      gables: [1, 0],
      bare: [1],
      barge: coped ? 0 : 0.16,
    });
    if (coped) {
      s.push(a + ww / 2, e0 + 0.17, 0, 1);
      for (const k of [-1, 1]) {
        s.quad(
          [-0.17, k * (ww / 2 + 0.1), z1 + 0.2],
          [0.17, k * (ww / 2 + 0.1), z1 + 0.2],
          [0.17, 0, z1 + cr + 0.34],
          [-0.17, 0, z1 + cr + 0.34],
          head,
        );
        s.quad(
          [-0.18, k * (ww / 2 + 0.1), z1 - 0.05],
          [-0.18, k * (ww / 2 + 0.1), z1 + 0.2],
          [-0.18, 0, z1 + cr + 0.34],
          [-0.18, 0, z1 + cr - 0.05],
          head,
        );
      }
      s.pop();
    }
    const f = Q[0];
    if (ww > 6 && S.kind === 'square') {
      win(f, ww / 2, 2.4, g + 1.3, h - 0.9 + cr * 0.2);
      for (const e of [-1, 1]) win(f, ww / 2 + e * ww * 0.34, 0.95, g + 1.3, h - 1.9);
    } else win(f, ww / 2, Math.min(3, ww * 0.46), g + 1.3, h - 0.9 + cr * 0.25);
    disc(f, ww / 2, z1 + cr * 0.6, 0.34, 0.04, m.dark, 8);
    if (band) for (const v of [1.05, h * 0.72]) flat(f, 0, ww, g + v, g + v + 0.16, 0.015, band);
    B.push([a, e0, b, y0]);
  }
  // Tall windows along what is left of the front and the whole of the back; doors at the ends, one for boys and one for
  // girls.
  const gaps = [];
  let c = 0;
  for (const [a, b] of [...solid, [w, w]]) {
    if (a - c > 1.6) gaps.push([c, a]);
    c = Math.max(c, b);
  }
  const doors = [],
    entry = (u, wide) => {
      doors.push(x0 + u);
      lancet(F[0], m, u, 0, wide ? 1.7 : 1.25, 2.75, { ...wo, glass: m.door, seed: 0.2 });
      flat(F[0], u - 0.03, u + 0.03, 0.1, 2.3, 0.08, m.dark);
      ledge(F[0], u - 1, u + 1, 0, g, 0.7, m.step);
      const p = F[0].at(u, 2.7, 1);
      s.lamp(p[0], p[1], p[2], 1.6, [1, 0.74, 0.42], 7);
    };
  const tower = n !== 1 && n !== 0 && r.pick(S.bell) === 'tower' ? 1 : 0,
    bell = tower ? 'tower' : r.pick(S.bell.filter(b => b !== 'tower'));
  for (const [a, b] of gaps) {
    const L = b - a;
    if (L < 2.6) {
      entry((a + b) / 2);
      continue;
    }
    if (n === 2) {
      const k = Math.max(1, Math.floor((L - 3.4) / 2.2));
      entry(a + 0.95);
      entry(b - 0.95);
      for (let i = 0; i < k; i++)
        if (!tower || Math.abs(a + 1.8 + ((L - 3.6) * (i + 0.5)) / k - (a + b) / 2) > 1.9)
          win(F[0], a + 1.8 + ((L - 3.6) * (i + 0.5)) / k, Math.min(1.5, (L - 3.6) / k - 0.5), g + 1.3, h - 1.8);
    } else {
      const k = Math.max(2, Math.round(L / 2.5)),
        dk = doors.length ? -1 : flip ? k - 1 : 0;
      for (let i = 0; i < k; i++) {
        const u = a + (L * (i + 0.5)) / k;
        if (i === dk || (n === 0 && i === k - 1 - dk)) entry(u);
        else win(F[0], u, 1.35, g + 1.2, h - 1.7);
      }
    }
  }
  if (!doors.length) entry(w / 2);
  if (band) for (const v of [1.05, h * 0.72]) flat(F[0], 0, w, g + v, g + v + 0.16, 0.012, band);
  const nb = Math.round(w / 3.1);
  for (let i = 0; i < nb; i++) win(F[2], (w * (i + 0.5)) / nb, 1.5, g + 1.2, h - 1.7);
  for (const i of [1, 3]) {
    win(F[i], d / 2, 2, g + 1.3, h - 1.75);
  }
  if (S.wall === 'stone')
    for (const f of [F[1], F[2], F[3]]) for (const u of [0.35, f.W - 0.35]) buttress(f, u, z1 - 1, 0.5, m.wall);
  let zt = z1 + rise;
  if (bell === 'turret') {
    const cx = x0 + w * (n === 3 ? 0.34 : r.pick([0.35, 0.5, 0.65])),
      cy = (y0 + y1) / 2,
      q = 0.75,
      z = zt - 0.55,
      zb = z + 2.2;
    s.box(cx - q, cy - q, z - 0.5, cx + q, cy + q, z + 0.7, S.corner ? m.wall : (m.lead ||= m.M('tar', 0x6c6e70)));
    for (const f of faces(s, cx - q + 0.08, cy - q + 0.08, cx + q - 0.08, cy + q - 0.08))
      louvres(f, m, q - 0.08, z + 0.8, 1, 1.15, m.trim);
    s.box(cx - q + 0.08, cy - q + 0.08, z + 0.7, cx + q - 0.08, cy + q - 0.08, zb, m.trim);
    spire(s, cx, cy, zb, q, r.range(1.6, 3), m.roof, {
      sides: r.chance(0.5) ? 4 : 8,
      eave: 0.28,
      skirt: 0.15,
      under: m.trim,
      top: m.iron,
      top2: 0,
    });
    zt = zb + 2.8;
  } else if (bell === 'cote') {
    const u = at.length ? at[0] : 0,
      a = x0 + u,
      e = at.length ? y0 - fwd : y0,
      z = z1 + (at.length ? Math.min((ww / 2) * S.pitch[1], rise * 1.05) : rise) + 0.15;
    for (const k of [-0.62, 0.34]) s.box(a + k, e, z - 0.7, a + k + 0.28, e + 0.5, z + 1.2, m.wall);
    s.box(a - 0.62, e, z - 0.9, a + 0.62, e + 0.5, z - 0.05, m.wall);
    P.gable(s, m, a - 0.66, e - 0.02, a + 0.66, e + 0.52, z + 1.2, 0.75, 'y', {
      eave: 0.08,
      ends: [0.06, 0.06],
      wall: m.wall,
    });
    s.cyl(a, e + 0.25, z + 0.2, 0.26, z + 0.8, 0.1, 7, (m.bell ||= m.M('plain', 0x6c5a34, { old: 0 })));
    zt = Math.max(zt, z + 2);
  } else {
    const q = 1.6,
      a = x0 + w / 2,
      e = y0 - 0.9,
      th = zt + r.range(0.4, 1.4),
      Q = P.block(s, m, r, st, { x0: a - q, y0: e, x1: a + q, y1: e + 2 * q, z1: th, g });
    lancet(Q[0], m, q, 0, 1.5, 2.8, { ...wo, glass: m.door });
    for (const f of Q) {
      ledge(f, 0, 2 * q, z1 + 0.2, z1 + 0.4, 0.1, head);
      louvres(f, m, q, th - 1.7, 1.2, 1.3, m.trim);
    }
    clock(Q[0], m, q, z1 + (th - 1.7 - z1) * 0.1 - 0.7, 0.7);
    spire(s, a, e + q, th, q, r.range(2.6, 4.2), m.roof, { sides: 4, eave: 0.35, under: head, top: m.iron, top2: 0 });
    B.push([a - q, e, a + q, y0]);
    zt = th + 4;
  }
  for (const t of n > 1 ? [0.3, 0.7] : [0.8])
    P.chimney(s, m, r, clamp(x0 + mx(w * t), x0 + 0.5, x1 - 0.5), y1 - d * 0.28, z1, z1 + rise + 0.7, 2, 'y');
  const plate = m.M('plain', shut ? 0x9a9486 : 0xd8ceb0);
  {
    const [a, b] = gaps.reduce((p, q) => (q[1] - q[0] > p[1] - p[0] ? q : p), [0, 0]),
      u = (a + b) / 2;
    if (b - a > 4 && !tower) flat(F[0], u - 1.3, u + 1.3, z1 - 0.5, z1 - 0.1, 0.03, plate);
  }
  // A classroom built on behind when the numbers grew.
  if (r.chance(0.55) && D > 34) {
    const q = r.range(6, 7),
      l = r.range(4.4, 6),
      a = clamp(flip ? x0 + 1 : x1 - q - 1, 0.8, W - q - 0.8),
      zz = z1 - 0.4,
      Q = P.block(s, m, r, st, {
        x0: a,
        y0: y1 - 0.2,
        x1: a + q,
        y1: y1 + l,
        z1: zz,
        g,
        skip: [0],
        corner: S.corner ? m.trim : 0,
      });
    P.gable(s, m, a, y1 - d * 0.3, a + q, y1 + l, zz, Math.min((q / 2) * S.pitch[0], rise * 0.9), 'y', {
      ends: [0, 0.2],
      eave: 0.25,
      gables: [0, 1],
      bare: [0],
    });
    win(Q[2], q / 2, 2.4, g + 1.2, h - 1.4);
    for (const i of [1, 3]) win(Q[i], l / 2, 1.4, g + 1.2, h - 2);
    B.push([a, y1, a + q, y1 + l]);
  }
  st.walls = B.slice(0, 1 + at.length).map((b, i) => ({
    box: b,
    z: z1,
    axis: i ? 'y' : 'x',
    rise: i ? Math.min((ww / 2) * S.pitch[1], rise * 1.05) : rise,
    wall: S.wall,
    mat: m.wall,
    kit: 'school',
    key: i,
    sides: i ? [0, 1, 3] : undefined,
    kinds: ['creeper', 'ivy'],
    much: i ? 0.6 : 1.1,
  }));
  grounds(s, m, y, G, st, { W, D, S, B, y0: y0 - (n ? fwd : 0), y1, x0, x1, doors, shut, head, flip, name });
  Y.neglect(s, y, W, D, B);
  return zt;
}
function grounds(s, m, y, r, st, k) {
  const { W, D, S, B, y0, y1, doors, shut, head, flip } = k,
    wk = S.wall === 'clap' ? 'board' : S.wall === 'stone' ? 'stone' : 'brick',
    t = { board: 0.16, stone: 0.38, brick: 0.24 }[wk],
    hh = { board: 1.5, stone: 1.5, brick: 1.7 }[wk],
    fk = r.pick(S.wall === 'clap' ? ['pale', 'rail', 'pale'] : ['iron', wk, 'iron']),
    floor = paved(s, r.pick(S.wall === 'clap' ? ['earth', 'gravel'] : ['cinder', 'gravel', 'cinder', 'earth']), {
      age: 0.3,
    }),
    path = paved(s, r.pick(['flags', 'brick', 'gravel']));
  Y.sheet(s, 0, 0, W, D, 0.02, floor);
  if (y.T.y >= y.T.when([0.4, 1.2], 'grass')) Y.sheet(s, t, 0.3, W - t, y0 - 1, 0.03, y.grass);
  const g1 = clamp(Math.min(...doors), 2, W - 2),
    g2 = clamp(Math.max(...doors), 2, W - 2),
    gates = g2 - g1 > 4 ? [g1, g2] : [g1];
  for (const g of gates) Y.sheet(s, g - 0.75, 0, g + 0.75, k.y1, 0.035, path);
  let c = 0;
  for (const e of [...gates, 0]) {
    const last = e === 0,
      a = c,
      b = last ? W : e - 0.85;
    if (b - a > 0.6) {
      if (fk === 'iron') {
        Y.fence(s, y, 'brick', [a, 0.04], [b, 0.04], { h: 0.5 });
        s.push(0, 0, 0.55);
        Y.fence(s, y, 'iron', [a, 0.12], [b, 0.12], { h: 0.85 });
        s.pop();
      } else Y.fence(s, y, fk, [a, 0.03], [b, 0.03], { h: fk === 'pale' ? 1.1 : 1.15 });
    }
    if (!last) {
      piers(s, m, [e - 1.05, e + 1.05], 0.02, 1.75, 0.4, S.wall === 'clap' ? m.trim : m.wall, head);
      if (shut)
        for (let u = e - 0.8; u < e + 0.8; u += 0.2)
          s.quad([u, 0.2, 0.1], [u + 0.07, 0.2, 0.1], [u + 0.07, 0.2, 1.3], [u, 0.2, 1.3], y.iron);
      c = e + 0.85;
    }
  }
  Y.fence(s, y, wk, [0.02, 0.4], [0.1, D - 0.1], { h: hh });
  Y.fence(s, y, wk, [W - t - 0.02, 0.4], [W - 0.1, D - 0.1], { h: hh });
  Y.fence(s, y, wk, [t, D - t - 0.06], [W - t, D - 0.1], { h: hh });
  // The wall between the boys' side and the girls', with a row of privies against the back at each end.
  const mid = W / 2 + r.range(-1.5, 1.5),
    bk = Math.max(...B.filter(b => b[0] < mid + 0.4 && b[2] > mid - 0.4).map(b => b[3]));
  if (D - bk > 6 && r.chance(0.75))
    Y.fence(s, y, wk, [mid - t / 2, bk + 0.1], [mid + t / 2, D - t - 2.2], { h: hh * 0.92, when: [1, 7], rough: 0 });
  const hw = S.wall === 'clap' ? undefined : m.wall,
    slate = m.roof,
    n = Math.max(3, Math.round(W / 9)),
    pw = 1.2,
    py = D - t - 1.7;
  for (const a of [t + 0.5, W - t - 0.5 - n * pw]) {
    for (let i = 0; i < n; i++)
      Y.hut(s, y, a + i * pw, py, a + (i + 1) * pw, py + 1.55, 2.2, 2, {
        wall: hw,
        roof: slate,
        door: 0,
        heart: i % 2,
        when: [0, 0],
      });
    B.push([a, py, a + n * pw, py + 1.6]);
  }
  // An open shed to shelter in, a pump, a climbing pole, a few trees, and a pitch marked in the dust.
  const sl = Math.min(6.5, D - y1 - 9),
    sx = flip ? t + 0.1 : W - t - 2.7;
  if (sl > 3) {
    const n = note(s),
      a = y1 + 5.6;
    for (let i = 0; i <= 3; i++)
      s.box(
        flip ? sx + 2.4 : sx,
        a + ((sl - 0.14) * i) / 3,
        0,
        (flip ? sx + 2.4 : sx) + 0.14,
        a + ((sl - 0.14) * i) / 3 + 0.14,
        2.1,
        m.wood,
      );
    const lo = flip ? sx + 2.75 : sx - 0.25,
      hi = flip ? sx : sx + 2.6;
    P.slab(
      s,
      [lo, a - 0.2, 2.05],
      [lo, a + sl + 0.2, 2.05],
      [hi, a + sl + 0.2, 2.85],
      [hi, a - 0.2, 2.85],
      r.chance(0.5) ? m.M('corr', 0x7c7a76) : m.roof,
      m.wood,
      0.08,
    );
    s.box(flip ? sx + 0.1 : sx + 2.1, a + 0.3, 0.4, flip ? sx + 0.5 : sx + 2.5, a + sl - 0.3, 0.47, m.wood);
    if (y.T.y < y.T.when([1.2, 9], 'shelter')) drop(s, n);
    B.push([sx, a, sx + 2.6, a + sl]);
  }
  const free = (x, v, e = 1.2) => !B.some(b => x > b[0] - e && x < b[2] + e && v > b[1] - e && v < b[3] + e),
    px = clamp(mid + (flip ? 2 : -2), 2, W - 2),
    pv = (bk + D) / 2;
  if (free(px, pv, 0.5)) {
    s.box(px - 0.13, pv - 0.13, 0, px + 0.13, pv + 0.13, 1.4, y.wood);
    s.quad(
      [px - 0.03, pv - 0.1, 1.2],
      [px + 0.03, pv - 0.1, 1.2],
      [px + 0.03, pv - 0.6, 0.7],
      [px - 0.03, pv - 0.6, 0.7],
      y.iron,
    );
    s.box(px - 0.4, pv + 0.2, 0, px + 0.4, pv + 0.8, 0.4, m.stone, 0, m.dark);
  }
  const f = r.chance(0.7) ? 1 : 0;
  if (f) {
    const n = note(s),
      u = clamp(flip ? W - 3 : 3, 2, W - 2);
    s.cyl(u, 2.2, 0, 0.09, 8, 0.05, 6, m.trim);
    if (!shut) {
      const c1 = m.M('plain', r.pick([0x8c3c34, 0x34507c, 0x3c6c50]), { old: 0 }),
        c2 = m.M('plain', 0xe0dac8, { old: 0 });
      s.quad(
        [u, 2.2, 6.9],
        [u + (flip ? -1.7 : 1.7), 2.35, 6.75],
        [u + (flip ? -1.7 : 1.7), 2.35, 7.25],
        [u, 2.2, 7.4],
        c1,
      );
      s.quad(
        [u, 2.2, 7.4],
        [u + (flip ? -1.7 : 1.7), 2.35, 7.25],
        [u + (flip ? -1.7 : 1.7), 2.35, 7.65],
        [u, 2.2, 7.85],
        c2,
      );
    }
    if (y.T.y < y.T.when([0.2, 4], 'flag')) drop(s, n);
  }
  for (let i = 0, q = 0, N = r.int(2, 4); i < N && q < 30; q++) {
    const x = r.pick([r.range(2.4, 4.5), W - r.range(2.4, 4.5)]),
      v = r.pick([r.range(2, 3), r.range(y1 + 2, D - 4)]),
      hx = r.range(5, 8);
    if (!free(x, v, 2) || gates.some(g => Math.abs(g - x) < 1.8) || Math.abs(x - mid) < 2) continue;
    Y.tree(s, y, x, v, Math.min(hx, 2.7 * Math.min(x, W - x, v + 0.3)), { wide: 0.34 });
    B.push([x - 1, v - 1, x + 1, v + 1]);
    i++;
  }
  if (!shut) {
    Y.flowers(s, y, k.x0 + 0.3, y0 - 0.95, Math.min(...doors) - 1.1, y0 - 0.2, 0.6);
  }
  Y.patched(
    s,
    y,
    2,
    Math.max(bk + 0.6, y1 + 1),
    W - 2,
    D - 3,
    0.0236,
    [paved(s, 'gravel'), paved(s, 'earth'), paved(s, 'flags')],
    { when: [2, 14] },
  );
  Y.bare(s, y, W, D, { paved: 1 });
  Y.leavings(s, y, W, D, (x, v, R) => !B.some(b => x > b[0] - R && x < b[2] + R && v > b[1] - R && v < b[3] + R), {
    from: y1 + 1,
  });
}
