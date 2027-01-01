// Small detached cottages about 1800 to 1915: one storey, one and a half, a few low two-storey ones. The style sets
// materials and odds; plan, roof, chimneys, porch and garden are separate choices.
import * as P from './homes-parts.mjs';
import * as Y from './homes-yard.mjs';
import { note, drop, staged } from './years.mjs';
const { HEX, row, clamp } = P;
// tough: how slowly it falls down once empty (1 is brick). care: how well its people can keep it. fronts: porch kinds.
// fence: front, sides.
export const COTTAGES = {
  weatherboard: {
    odds: 3,
    built: [1840, 1915],
    wall: 'clap',
    hex: HEX.paint,
    roof: [...HEX.slate, ...HEX.shingle, HEX.tile[0]],
    floors: [1, 1.5, 1.5],
    pitch: [0.72, 0.95],
    front: 0.35,
    glaze: ['six', 'two'],
    porch: ['post', 'hood', 'veranda', 'veranda', 'none'],
    corner: 1,
    frame: 1,
    plinth: 'brick',
    fence: ['pale', 'pale', 'rail', 'hedge'],
    tough: 0.65,
    care: 0.6,
  },
  tarred: {
    odds: 1.5,
    built: [1820, 1905],
    wall: 'clap',
    hex: HEX.tar,
    trim: [0xe0dac8, 0xd6ceb8],
    roof: [...HEX.tile, HEX.tile[1], HEX.shingle[1]],
    floors: [1, 1, 1.5],
    pitch: [0.85, 1.05],
    front: 0.15,
    glaze: ['six', 'case'],
    porch: ['none', 'box', 'none'],
    frame: 1,
    plinth: 'brick',
    fence: ['rail', 'pale', 'none'],
    tough: 0.6,
    care: 0.4,
    sag: 0.5,
  },
  shingle: {
    odds: 1,
    built: [1815, 1880],
    wall: 'wood',
    hex: HEX.bare,
    roof: HEX.shingle,
    floors: [1, 1, 1.5],
    pitch: [0.9, 1.1],
    front: 0.3,
    glaze: ['six', 'case'],
    porch: ['none', 'post', 'none'],
    corner: 0,
    frame: 1,
    plinth: 'stone',
    fence: ['rail', 'none', 'pale'],
    stack: 'stone',
    tough: 0.55,
    care: 0.25,
    sag: 0.8,
  },
  brick: {
    odds: 3,
    built: [1835, 1912],
    wall: 'brick',
    hex: HEX.brick,
    roof: [...HEX.slate, ...HEX.slate, ...HEX.tile],
    floors: [1, 1.5, 1.5, 2],
    pitch: [0.72, 0.95],
    front: 0.12,
    glaze: ['six', 'two', 'case'],
    porch: ['none', 'hood', 'post', 'flat'],
    head: ['arch', 'flat'],
    headHex: [0xb08a68, 0x9c6a50, 0xcfc6b2],
    fence: ['brick', 'pale', 'hedge', 'iron'],
    tough: 1,
    care: 0.55,
  },
  stone: {
    odds: 1.6,
    built: [1780, 1890],
    wall: 'stone',
    hex: HEX.stone,
    roof: [...HEX.slate, ...HEX.flag, ...HEX.flag],
    floors: [1, 1.5, 1.5, 2],
    pitch: [0.8, 1.05],
    front: 0.08,
    glaze: ['case', 'six', 'case'],
    porch: ['none', 'box', 'hood'],
    head: ['flat'],
    headHex: [0xb8ae98, 0xa49c88],
    stack: 'stone',
    plinth: 'stone',
    fence: ['stone', 'stone', 'hedge'],
    tough: 1.25,
    care: 0.5,
    sag: 0.25,
  },
  limewash: {
    odds: 2,
    built: [1780, 1895],
    wall: 'plain',
    hex: HEX.render,
    roof: [...HEX.tile, ...HEX.slate, HEX.shingle[1]],
    floors: [1, 1, 1.5],
    pitch: [0.9, 1.1],
    front: 0.06,
    glaze: ['case', 'six'],
    porch: ['box', 'none', 'post'],
    plinth: 'plain',
    plinthHex: 0x3c3a38,
    fence: ['hedge', 'pale', 'stone'],
    tough: 0.8,
    care: 0.5,
    sag: 0.5,
    clip: 0.4,
  },
  estate: {
    odds: 1,
    min: 9.5,
    built: [1852, 1908],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: [...HEX.tile, ...HEX.slate],
    floors: [1.5, 1.5],
    pitch: [1, 1.15],
    front: 0,
    cross: 1,
    glaze: ['lat', 'case'],
    porch: ['post', 'hood'],
    head: ['flat'],
    headHex: [0xcfc6b2, 0xb8ae98],
    fence: ['hedge', 'pale', 'pale'],
    barge: 0.22,
    pots: 0.8,
    tough: 1,
    care: 0.85,
  },
  colliery: {
    odds: 1,
    built: [1862, 1915],
    wall: 'brick',
    hex: [0x7d4a3c, 0x86503f, 0x744438],
    roof: HEX.slate,
    floors: [1, 1.5, 2],
    pitch: [0.66, 0.74],
    front: 0.1,
    glaze: ['two', 'one'],
    porch: ['none', 'none', 'flat'],
    head: ['flat'],
    headHex: [0xb09468, 0xbcae94],
    fence: ['rail', 'board', 'brick'],
    tough: 1,
    care: 0.3,
  },
  iron: {
    odds: 0.4,
    built: [1878, 1916],
    wall: 'corr',
    hex: [0x8a8f86, 0x6e7c68, 0x9a5a48, 0xb0a98c],
    roof: [0x6a6e6c, 0x7a5244],
    tin: 1,
    floors: [1],
    pitch: [0.6, 0.75],
    front: 0.3,
    glaze: ['two', 'one'],
    porch: ['veranda', 'post', 'none'],
    corner: 1,
    frame: 1,
    plinth: 'wood',
    plinthHex: 0x4a4038,
    fence: ['rail', 'none'],
    stack: 'brick',
    tough: 0.6,
    care: 0.35,
  },
};
export function cottage(s, r, W, D, st) {
  const name = P.pick(r, COTTAGES, st, W),
    S = COTTAGES[name];
  P.settle(st, S.tough, S.care);
  if (s.info) s.info.name = name;
  const m = P.paints(s, r, st, {
      wall: S.wall,
      hex: r.pick(S.hex),
      roof: r.pick(S.roof),
      trim: S.trim && r.pick(S.trim),
      plinth: S.plinth,
      plinthHex: S.plinthHex ?? (S.plinth === 'stone' ? 0x8c8474 : undefined),
      ridge: S.wall === 'corr' ? 0x5c5e5c : undefined,
    }),
    y = Y.yard(s, r, st),
    g = r.pick([0.15, 0.25, 0.35]),
    flip = r.chance(0.5),
    mx = x => (flip ? W - x : x),
    G = r.fork(),
    T = r.fork();
  if (S.tin) m.roof = m.M('corr', r.pick(S.roof));
  if (S.stack === 'stone') m.stack = m.M('stone', 0x8c8474);
  const head = S.head && r.pick(S.head),
    o = {
      glaze: r.pick(S.glaze),
      frame: S.frame,
      head,
      headM: S.headHex && m.M(S.headHex === HEX.brick ? 'brick' : 'plain', r.pick(S.headHex)),
      rev: S.wall === 'brick' || S.wall === 'stone' ? m.wall : m.trim,
      t: S.frame ? 0.06 : 0.16,
      sillM: S.wall === 'stone' ? m.stone : undefined,
    },
    corner = S.corner && r.chance(0.8) ? m.trim : 0;
  if (r.chance(name === 'weatherboard' || name === 'limewash' ? 0.3 : 0.08)) o.shut = m.M('plain', r.pick(HEX.dark));
  // Size and place. Small plots pull the house forward and use its full width.
  const fl = r.pick(S.floors),
    end = r() < S.front,
    w = Math.min(W - 1.3, end ? r.range(4.9, 6.2) : r.range(6.4, 9.4)),
    d = Math.min(D * 0.36, end ? r.range(6.6, 9) : r.range(4.7, 6.2)),
    fy = Math.min(r.pick([0.7, 1.6, 2.6, 3.6, 4.8]), D * 0.17) + (D < 20 ? 0 : 0.3),
    side = r.pick([0.65, 0.65, Math.min(3.6, W - w - 0.65), (W - w) / 2]),
    X = flip ? W - side - w : side,
    x0 = X,
    x1 = X + w,
    y0 = fy + (S.cross ? 1.2 : 0),
    y1 = y0 + d,
    z1 = g + (fl === 1 ? r.range(2.35, 2.6) : fl === 1.5 ? r.range(2.95, 3.3) : r.range(4.4, 4.75)),
    B = [];
  const axis = end ? 'y' : 'x',
    span = end ? w : d,
    rise = (span / 2) * r.range(...S.pitch),
    sag = r.chance(S.sag || 0) ? r.range(0.08, 0.2) : 0,
    clip = r() < (S.clip || 0) ? r.range(0.35, 0.55) : 0,
    zt = z1 + rise,
    ww = r.range(0.85, 1.15),
    wh = Math.min(1.25, z1 - g - 1.15),
    sill = g + 0.85,
    win = { o };
  const n = Math.max(2, Math.min(4, Math.round(w / r.range(2.1, 2.7)))),
    dk = n === 3 && r.chance(0.6) ? 1 : r.int(0, n - 1),
    jig = r.chance(S.sag || 0.1) ? Array.from({ length: n }, () => r.range(-0.22, 0.22)) : 0,
    fs = row(w, n, ww, sill, wh, { g, door: dk, at: jig, edge: 0.25 }),
    dx = x0 + (fs[dk].u0 + fs[dk].u1) / 2,
    back = r.pick(['none', 'lean', 'lean', 'wing']),
    bd = Math.min(D * 0.13, r.range(2, 3)),
    upW = ww * 0.92;
  if (fl === 2)
    for (const h of row(w, n, upW, g + 2.75, 1.1, { at: jig, edge: 0.25 })) if (n < 4 || r.chance(0.8)) fs.push(h);
  const gab = z => {
      const L = [{ u0: d * 0.5 - 0.4, u1: d * 0.5 + 0.4, v0: sill + 0.1, v1: sill + 1 }];
      if (end) {
        L.length = 0;
        for (let i = 0; i < 2; i++)
          L.push({ u0: d * (0.28 + 0.4 * i) - 0.42, u1: d * (0.28 + 0.4 * i) + 0.42, v0: sill, v1: sill + wh });
      }
      if (fl === 2) L.push({ u0: d * 0.5 - 0.4, u1: d * 0.5 + 0.4, v0: g + 2.8, v1: g + 3.8 });
      return L;
    },
    gl = r.chance(0.55),
    gr = r.chance(0.55),
    ch = r.pick(end ? ['mid', 'back'] : ['ends', 'one', 'one', 'mid']),
    ext = ch !== 'mid' && !end && r.chance(0.25);
  const bk = row(w, 2, ww * 0.9, sill, wh, { g, door: back === 'none' ? r.int(0, 1) : -1 });
  if (fl === 2) bk.push(...row(w, 2, 0.85, g + 2.8, 1));
  P.block(s, m, r, st, {
    x0,
    y0,
    x1,
    y1,
    z1,
    g,
    holes: [fs, gr ? gab() : [], bk, gl ? gab() : []],
    o,
    corner,
    d: { frame: S.frame, head: S.frame ? 0 : head, steps: 1 },
  });
  B.push([x0, y0, x1, y1]);
  const verge = S.barge || (S.wall === 'clap' || S.wall === 'corr' ? 0.1 : 0),
    over = S.barge ? 0.4 : r.pick([0.08, 0.2, 0.3]);
  P.gable(s, m, x0, y0, x1, y1, z1, rise, axis, {
    eave: r.range(0.2, 0.38),
    ends: [over, over],
    sag,
    clip,
    barge: verge,
    edge: S.frame || S.barge ? m.trim : m.wood,
  });
  // Rooms in the roof: dormers on the long side, a little window in the gable end.
  const F = P.faces(s, x0, y0, x1, y1),
    sl = rise / (span / 2);
  if (fl === 1.5 || r.chance(0.35))
    for (const i of end ? [0, 2] : [1, 3]) {
      const f = F[i];
      if (rise > 1.75 && !(ext && (i === 1 || i === 3)) && !(ch !== 'mid' && !end && i === (flip ? 3 : 1)))
        P.attic(f, m, r, f.W / 2, z1 + rise * 0.12, 0.75, Math.min(1, rise * 0.42), {});
    }
  if (fl === 1.5 && !end && !S.cross && r.chance(0.8)) {
    const k = n === 4 ? 2 : r.pick([1, 2, n]),
      kind = r.pick(['gable', 'gable', 'shed']),
      dh = Math.min(1.25, rise * 0.62),
      dp = Math.min(d * 0.46, (dh + 0.55) / sl);
    for (let i = 0; i < k; i++) {
      const x = k === 1 ? dx : x0 + (w * (i + 0.5)) / k;
      P.dormer(s, m, r, st, x, y0 + 0.3, z1 + 0.16, 1.25, dh, dp - 0.25, 0, {
        kind,
        o: { glaze: o.glaze, sash: m.trim },
        gw: S.wall === 'plain' || S.wall === 'stone' ? m.wall : undefined,
      });
    }
  }
  // A gabled bay across the front of the picturesque estate cottages.
  if (S.cross) {
    const cw = w * r.range(0.4, 0.48),
      a = flip ? x0 : x1 - cw,
      c = a + cw,
      e0 = y0 - 1.2,
      cr = Math.min((cw / 2) * 1.15, rise * 0.96);
    const u = cw / 2;
    P.block(s, m, r, st, {
      x0: a,
      y0: e0,
      x1: c,
      y1: y0 + 0.3,
      z1,
      g,
      skip: [2],
      holes: [[{ u0: u - 0.75, u1: u + 0.75, v0: sill, v1: sill + wh }], [], [], []],
      o,
    });
    P.gable(s, m, a, e0, c, y0 + d * 0.5, z1, cr, 'y', {
      ends: [0.42, 0],
      eave: 0.3,
      gables: [1, 0],
      barge: S.barge,
      bare: [1],
    });
    P.attic(P.faces(s, a, e0, c, y0)[0], m, r, u, z1 + 0.1, 0.95, Math.min(1.05, cr * 0.45));
    B.push([a, e0, c, y0]);
  }
  const zc = zt + r.range(0.7, 1.05),
    pots = () => T.int(1, S.pots ? 4 : 2),
    co = { mat: m.stack };
  if (ch === 'mid')
    P.chimney(
      s,
      m,
      r,
      end ? (x0 + x1) / 2 : x0 + w * r.pick([0.35, 0.5, 0.62]),
      end ? y0 + d * 0.45 : (y0 + y1) / 2,
      z1 + rise * 0.55,
      zc,
      pots(),
      end ? 'y' : 'x',
      co,
    );
  else if (ch === 'back') P.chimney(s, m, r, (x0 + x1) / 2, y1 - 0.4, z1, zc, pots(), 'x', co);
  else
    for (const e of ch === 'ends' ? [0, 1] : [flip ? 0 : 1]) {
      const c = (y0 + y1) / 2,
        xx = e ? x1 : x0;
      if (ext && W - x1 > 0.75 && x0 > 0.75) {
        const q = e ? 0.3 : -0.3;
        s.box(xx + q - 0.3, c - 0.65, 0, xx + q + 0.3, c + 0.65, z1 - 0.3, m.stack);
        P.chimney(s, m, r, xx + q, c, z1 - 0.3, zc, 2, 'y', co);
      } else P.chimney(s, m, r, xx + (e ? -0.32 : 0.32), c, z1 + rise * 0.3, zc, pots(), 'y', co);
    }
  // Out at the back: a lean-to scullery or a short wing.
  const T0 = st.years;
  let yb = y1;
  if (back === 'lean') {
    const n = note(s),
      a = r.chance(0.5) ? 0 : w * r.range(0.25, 0.45),
      q = flip ? [x0, x1 - a] : [x0 + a, x1],
      zz = g + 1.95,
      rr = Math.min(z1 - zz - 0.15, bd * 0.55),
      lw = q[1] - q[0];
    P.lean(s, m, r, st, q[0], y1 - 0.02, q[1], y1 + bd, Math.max(1.9, zz - 0.1), Math.max(0.4, rr), 2, {
      g,
      roof: r.chance(0.3) ? m.M('corr', 0x6c6a66) : m.roof,
      holes: [
        [],
        [],
        [
          { u0: 0.5, u1: 1.4, v0: g, v1: Math.min(g + 1.85, zz - 0.25), door: 1 },
          { u0: lw - 1.6, u1: lw - 0.8, v0: g + 0.9, v1: g + 1.6 },
        ],
        [],
      ],
      o: { ...o, shut: 0, glaze: 'case' },
      d: { frame: 0, head: 0, k: 2 },
    });
    yb = y1 + bd;
    B.push([q[0], y1, q[1], yb]);
    const k = T0.odds('scullery') < 0.45 ? staged(s, T0, T0.when([1.4, 9], 'scullery'), n, 0.9, g + 1.65) : 3;
    if (!k) {
      /* built on later: until then a back door and a step */ const f = P.faces(s, x0, y0, x1, y1)[2],
        u = w / 2,
        H = Math.min(g + 1.95, z1 - 0.15),
        dm = m.M('plain', 0x5a4a3c);
      P.flat(f, u - 0.52, u + 0.52, g, H + 0.1, 0.03, m.trim);
      P.flat(f, u - 0.42, u + 0.42, g, H, 0.045, dm);
      P.ledge(f, u - 0.6, u + 0.6, 0, g - 0.03, 0.4, m.step);
      Y.sheet(s, x0, y1, x1, yb + 0.1, 0.03, y.path);
    }
  } else if (back === 'wing') {
    const q = Math.min(3.4, w * 0.45),
      a = flip ? x0 : x1 - q,
      bw = bd + 0.6,
      zz = Math.min(z1, g + 2.2);
    P.block(s, m, r, st, {
      x0: a,
      y0: y1 - 0.3,
      x1: a + q,
      y1: y1 + bw,
      z1: zz,
      g,
      skip: [0],
      corner,
      holes: [
        [],
        flip ? [{ u0: bw * 0.4, u1: bw * 0.4 + 0.9, v0: g, v1: Math.min(g + 1.9, zz - 0.12), door: 1 }] : [],
        [{ u0: q / 2 - 0.45, u1: q / 2 + 0.45, v0: g + 0.85, v1: Math.min(g + 1.8, zz - 0.15) }],
        flip ? [] : [{ u0: bw * 0.4, u1: bw * 0.4 + 0.9, v0: g, v1: Math.min(g + 1.9, zz - 0.12), door: 1 }],
      ],
      o: { ...o, shut: 0 },
      d: { frame: S.frame, k: 2 },
    });
    P.gable(s, m, a, y1 - (zz < z1 ? 0.1 : d * 0.3), a + q, y1 + bw, zz, Math.min((q / 2) * 0.85, rise * 0.8), 'y', {
      ends: [0, 0.2],
      eave: 0.2,
      gables: [0, 1],
      bare: [0],
    });
    if (r.chance(0.5)) P.chimney(s, m, r, a + q / 2, y1 + bw - 0.35, zz, zz + q * 0.43 + 0.7, 1, 'x', co);
    yb = y1 + bw;
    B.push([a, y1, a + q, yb]);
  }
  // Porch over the front door.
  const pk = r.pick(S.porch),
    pr = y0 > 1.5 ? pk : pk === 'veranda' || pk === 'post' || pk === 'box' ? 'none' : pk,
    crossed = S.cross && dx + 0.9 > (flip ? 0 : x1 - w * 0.48) && dx - 0.9 < (flip ? x0 + w * 0.48 : W);
  if (pr !== 'none' && !crossed) {
    const n = note(s);
    if (pr === 'veranda')
      P.porch(s, m, r, st, 'veranda', 0, y0, g, {
        x0,
        x1,
        d: Math.min(1.7, y0 - 0.35),
        gate: dx,
        rail: r.chance(0.4),
        lace: r.chance(0.35),
        roof: r.chance(0.4) ? m.M('corr', r.pick([0x7a4a40, 0x6c6e6c])) : m.roof,
      });
    else
      P.porch(s, m, r, st, pr, Math.max(x0 + 0.8, Math.min(x1 - 0.8, dx)), y0, g, {
        d: Math.min(1.1, y0 - 0.3),
        corner: 0,
        door: { frame: 0, k: 2 },
      });
    if (T0.odds('porch') < 0.5) staged(s, T0, T0.when([1.6, 10], 'porch'), n, 1.1, g + 2.2);
  }
  s.lamp(dx, y0 - 0.5, g + 2, 1.2, [1, 0.66, 0.34], 6);
  st.walls = [{ box: [x0, y0, x1, y1], z: z1, axis, rise, clip, wall: S.wall, mat: m.wall, kit: 'cottage' }];
  if (S.cross) {
    const c = B.find(b => b[3] === y0);
    if (c)
      st.walls.push({
        box: [c[0], c[1], c[2], y0],
        z: z1,
        axis: 'y',
        rise: ((c[2] - c[0]) / 2) * 0.95,
        wall: S.wall,
        kit: 'cottage',
        key: 1,
        sides: [0, 1, 3],
        much: 0.5,
        mend: 0,
      });
  }
  garden(s, m, y, G, st, {
    W,
    D,
    x0,
    x1,
    y0: S.cross ? y0 - 1.2 : y0,
    yb,
    dx,
    S,
    name,
    B,
    flip,
    porch: pr === 'veranda' ? Math.min(1.7, y0 - 0.35) : 1.1,
  });
  return zc;
}
// A cottager's garden: path to the door, flowers in front, vegetables, privy and shed behind.
export function garden(s, m, y, r, st, k) {
  const { W, D, x0, x1, yb, dx, S, B, flip } = k,
    fy = k.y0,
    kind = r.pick(S.fence),
    sidek =
      kind === 'hedge'
        ? r.pick(['hedge', 'rail'])
        : kind === 'none'
          ? 'rail'
          : kind === 'brick' || kind === 'iron'
            ? 'board'
            : kind === 'stone'
              ? 'stone'
              : r.pick([kind, 'board', 'rail']),
    t = kind === 'hedge' ? 0.75 : 0.4;
  Y.sheet(s, 0, 0, W, D, 0.02, y.grass);
  const gate = Math.max(1, Math.min(W - 1, dx));
  Y.trod(s, y, gate - 0.5, 0, gate + 0.5, k.y0 + 0.2, 0.045, y.path, { plank: 1 });
  if (kind !== 'none') Y.fence(s, y, kind, [0, 0.02], [W, 0.02], { gap: [gate - 0.5, gate + 0.5] });
  Y.fence(s, y, sidek, [0.02, 0.3], [0.02, D - 0.15]);
  Y.fence(s, y, sidek, [W - (sidek === 'hedge' ? 0.72 : sidek === 'stone' ? 0.4 : 0.16), 0.3], [W - 0.1, D - 0.15]);
  Y.fence(s, y, sidek === 'hedge' ? 'rail' : sidek, [0.1, D - (sidek === 'stone' ? 0.4 : 0.16)], [W - 0.1, D - 0.1]);
  // In front.
  const e = sidek === 'hedge' ? 0.9 : 0.5;
  if (fy > 1.4) {
    const style = r.pick(['flowers', 'flowers', 'beds', 'lawn']);
    if (style === 'beds' && fy > 2.4) {
      Y.beds(s, y, e, 0.9, gate - 0.7, fy - 0.5);
      Y.beds(s, y, gate + 0.7, 0.9, W - e, fy - 0.5);
    } else if (style !== 'lawn') {
      const q = k.porch > 1.2 ? fy - k.porch : fy;
      Y.flowers(s, y, Math.max(e, x0), q - 0.65, gate - 0.75, q - 0.1);
      Y.flowers(s, y, gate + 0.75, q - 0.65, Math.min(W - e, x1), q - 0.1);
      if (r.chance(0.5)) Y.flowers(s, y, gate - 0.95, t + 0.3, gate - 0.55, fy - 0.8, 0.8);
    }
  }
  if (r.chance(0.4)) {
    const X = dx > (x0 + x1) / 2 ? x0 + 0.5 : x1 - 0.5;
    if (fy > 0.9 && Math.abs(X - dx) > 1.2) Y.bush(s, y, X, fy - 0.45, 1);
  }
  // Behind: a trodden yard by the back door, a path to the privy, beds in between.
  const yard = Math.min(D - yb - 3, r.range(2, 3.4)),
    wide = r.chance(0.5),
    px = flip ? W - 1.35 : 1.35,
    sx = W - px,
    back = D - 0.35,
    py = back - 1.45,
    poor = S.care < 0.4;
  if (yard > 0.5) Y.sheet(s, e - 0.1, yb - 0.1, W - e + 0.1, yb + yard, 0.03, y.path);
  Y.trod(s, y, px - 0.35, yb + yard - 0.1, px + 0.35, py, 0.04, y.path);
  const hw = s.material({
    type: S.wall === 'clap' ? 'wood' : 'brick',
    c: P.srgb(S.wall === 'clap' ? 0x6e6152 : 0x7e5444),
    age: st.age,
    old: st.old,
  });
  Y.hut(s, y, px - 0.62, py, px + 0.62, py + 1.4, 2.25, r.pick([2, 2, flip ? 1 : 3]), {
    wall: r.chance(0.6) ? hw : undefined,
    door: 0,
  });
  B.push([px - 0.7, py, px + 0.7, py + 1.4]);
  let bedTop = D - 0.8;
  const shed = r.pick(['shed', 'shed', 'sty', 'coop', 'none']);
  if (shed !== 'none' && D - yb > 7 && W > 7) {
    const q = shed === 'coop' ? 1.7 : r.range(2, 2.7),
      a = Math.max(0.5, Math.min(W - q - 0.5, sx - q / 2)),
      h = shed === 'shed' ? 2.2 : 1.35,
      dd = shed === 'shed' ? 1.8 : 1.4;
    Y.hut(s, y, a, back - dd, a + q, back, h, r.pick([0, 2]), { dh: h > 2 ? 1.75 : 0.8, heart: 0, dw: 0.4 });
    B.push([a, back - dd, a + q, back]);
    bedTop = back - dd - 0.5;
    const ts = y.T.when(y.when.shed, 'shed', a, back - dd),
      one = { at0: ts, rough: 0, h: 0.8 };
    if (shed === 'sty') {
      const n = note(s);
      Y.sheet(s, a, back - dd - 1.7, a + q, back - dd, 0.034, y.soil);
      Y.fence(s, y, 'rail', [a, back - dd - 1.7], [a + q, back - dd - 1.7], one);
      for (const X of [a, a + q - 0.12]) Y.fence(s, y, 'rail', [X, back - dd - 1.7], [X, back - dd], one);
      if (y.T.y < ts) drop(s, n);
      bedTop -= 1.8;
    }
    if (shed === 'coop') {
      y.from = ts;
      Y.hens(s, y, a + q / 2, back - dd - 1.4, 5);
      y.from = undefined;
    }
    {
      const [u0, u1] = px < a ? [px + 0.95, a - 0.25] : [a + q + 0.25, px - 0.95],
        ww = Math.min(1.6, u1 - u0);
      if (ww > 1.15 && y.T.odds('second') < 0.4)
        Y.hut(s, y, px < a ? u1 - ww : u0, back - 1.35, px < a ? u1 : u0 + ww, back, 1.75, 0, {
          extra: 1,
          at0: ts + y.T.when([3, 12], 'second'),
          dh: 1.3,
          heart: 0,
          dw: 0.34,
        });
    }
  } // NEW: another shed beside the first
  const bx0 = flip ? e + 0.1 : px + 0.75,
    bx1 = flip ? px - 0.75 : W - e - 0.1,
    by = yb + yard + 0.4,
    tr = r.int(1, 3);
  if (bedTop - by > 2) {
    const split = r.pick([1, 0.55, 0.7]),
      mid = by + (bedTop - by) * split;
    Y.beds(s, y, bx0, by, bx1, mid - 0.2);
    if (split < 1) {
      for (let i = 0; i < tr; i++) {
        const h = r.range(3, 4.4),
          X = bx0 + 1.2 + ((bx1 - bx0 - 2.4) * (i + 0.5)) / tr,
          q = Math.min(D - 1.6, Math.max(mid + 0.6, (mid + D) / 2 - 0.4));
        if (bx1 - bx0 > 3)
          Y.tree(s, y, X, q, Math.min(h, Math.min(X, W - X) * 2.4), {
            fruit: (y.fruit ||= m.M('plain', 0xa04834)),
            base: 0.3,
          });
      }
    }
  }
  const free = [x0 - 0.4, W - x1 - 0.4],
    big = r.chance(0.35) && Math.max(...free) > 2.2;
  if (big) {
    const l = free[0] > free[1],
      X = l ? free[0] / 2 + 0.2 : W - free[1] / 2 - 0.2,
      h = r.range(4, 6.5);
    Y.tree(s, y, X, r.range(0.45, 0.8) * (yb - fy) + fy, Math.min(h * 1.45, 3.2 * Math.min(X, W - X)), {
      wide: 0.34,
      span: 34,
    });
  }
  if (yard > 1.6 && r.chance(0.75)) {
    const Yy = yb + yard * 0.75;
    wide ? Y.washing(s, y, e + 0.5, Yy, W - e - 0.5, Yy) : Y.washing(s, y, sx, yb + 0.8, sx, Math.min(bedTop, yb + 6));
  }
  const c = flip ? x0 : x1;
  if (r.chance(0.75))
    Y.butt(
      s,
      y,
      Math.max(0.5, Math.min(W - 0.5, c + (flip ? 0.38 : -0.4))),
      Math.min(D - 3, (B[1] && B[1][3] === yb && !k.S.cross ? yb : B[0][3]) + 0.42),
    );
  if (r.chance(0.5) && yard > 1.4)
    Y.logs(
      s,
      y,
      Math.max(0.6, x0 + 0.3),
      yb + 0.1,
      Math.max(0.6, x0 + 0.3) + r.range(1.2, 2),
      yb + 0.55,
      r.range(0.6, 1.1),
    );
  if (r.chance(0.3) && shed !== 'coop') Y.hens(s, y, W / 2, yb + yard * 0.6, r.int(3, 6));
  if (r.chance(0.25)) Y.barrow(s, y, bx1 - 0.8, by - 0.9);
  if (poor && r.chance(0.6)) Y.barrel(s, y, Math.min(W - 0.6, x1 - 0.5), yb + 0.8);
  Y.toLet(s, y, clamp(gate + (gate < W / 2 ? 1.6 : -1.6), 1, W - 1), kind === 'hedge' ? 0.95 : 0.3);
  Y.bare(s, y, W, D);
  Y.leavings(
    s,
    y,
    W,
    D,
    (x, v, R) =>
      Math.abs(x - gate) > R + 0.7 && !B.some(b => x > b[0] - R && x < b[2] + R && v > b[1] - R && v < b[3] + R),
    { brick: S.wall === 'brick' ? S.hex[0] : undefined },
  );
  Y.neglect(s, y, W, D, B);
}
