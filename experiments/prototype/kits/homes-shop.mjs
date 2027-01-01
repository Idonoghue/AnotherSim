// Shops about 1800 to 1904, with the shopkeeper living over or behind. The style sets the building, the trade sets the
// colours, the window and what stands outside; the two are rolled apart.
// The front stands back from the street by the depth of the blind, so goods, blinds and signs all stay on the plot.
import { rng } from '../../buildings/core.mjs';
import * as P from './homes-parts.mjs';
import * as Y from './homes-yard.mjs';
import { paved, cope, quoins } from './homes-more.mjs';
import { note, drop, staged } from './years.mjs';
import { setPane, knows } from './panes.mjs';
import { cos, pow, sin } from '../core/sums.mjs';
const { HEX, flat, ledge, clamp } = P;
// roof: 'x' ridge along the street, 'para' the same behind a parapet, 'gable' gable to the street, 'step' and 'curve' a
// raised brick gable, 'false' a square timber front. party: walls on both plot edges.
export const SHOPS = {
  parade: {
    odds: 3,
    built: [1855, 1904],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: HEX.slate,
    floors: [2, 2, 3],
    tops: ['x', 'para', 'para'],
    pitch: [0.6, 0.75],
    glaze: ['two', 'one', 'six'],
    head: ['flat', 'arch', 'hood'],
    headHex: [0xcfc6b2, 0xd6ceb8, 0xb08a68],
    party: 1,
    tough: 1,
    care: 0.65,
  },
  stucco: {
    odds: 1.8,
    built: [1800, 1868],
    wall: 'plain',
    hex: HEX.render,
    roof: [...HEX.slate, HEX.tile[0]],
    floors: [2, 2, 3],
    tops: ['x', 'x', 'para'],
    pitch: [0.65, 0.85],
    glaze: ['six'],
    head: ['none', 'hood'],
    party: 1,
    old: 1,
    plinth: 'plain',
    plinthHex: 0x4c4a46,
    tough: 0.9,
    care: 0.65,
  },
  stone: {
    odds: 1.2,
    built: [1790, 1890],
    wall: 'stone',
    hex: HEX.stone,
    roof: [...HEX.slate, ...HEX.flag],
    floors: [2, 2, 1.5],
    tops: ['x', 'x', 'gable'],
    pitch: [0.8, 0.95],
    glaze: ['six', 'two'],
    head: ['flat'],
    headHex: [0xb8ae98, 0xa49c88],
    party: 1,
    plinth: 'stone',
    stack: 'stone',
    tough: 1.25,
    care: 0.55,
  },
  gable: {
    odds: 1.4,
    built: [1866, 1904],
    wall: 'brick',
    hex: [...HEX.brick, 0xa05a44],
    roof: [...HEX.tile, ...HEX.slate],
    floors: [2, 2, 3],
    tops: ['step', 'curve', 'gable'],
    pitch: [0.95, 1.1],
    glaze: ['two', 'lat', 'one'],
    head: ['flat'],
    headHex: [0xd6ceb8, 0xcfc6b2],
    party: 1,
    tough: 1,
    care: 0.7,
  },
  timber: {
    odds: 2,
    built: [1838, 1902],
    wall: 'clap',
    hex: HEX.paint,
    roof: [...HEX.slate, ...HEX.shingle],
    floors: [2, 1.5],
    tops: ['gable', 'gable', 'x'],
    pitch: [0.8, 0.95],
    glaze: ['six', 'two'],
    frame: 1,
    corner: 1,
    porch: 0.55,
    tough: 0.65,
    care: 0.5,
  },
  square: {
    odds: 1.1,
    built: [1862, 1904],
    wall: 'clap',
    hex: [...HEX.paint, 0x8c5a48, 0x6e7a5c],
    roof: [0x6a6e6c, 0x7a5244, ...HEX.shingle],
    floors: [1.5, 2],
    tops: ['false'],
    pitch: [0.6, 0.75],
    glaze: ['two', 'one'],
    frame: 1,
    corner: 1,
    porch: 0.5,
    tough: 0.6,
    care: 0.45,
  },
  house: {
    odds: 1.4,
    built: [1790, 1885],
    wall: 'brick',
    hex: HEX.brick,
    roof: [...HEX.tile, ...HEX.slate, HEX.shingle[1]],
    floors: [1.5, 1.5, 1],
    tops: ['x'],
    pitch: [0.9, 1.05],
    glaze: ['six', 'case'],
    head: ['arch', 'flat'],
    headHex: [0xb08a68, 0x9c6a50],
    old: 1,
    lime: 0.5,
    tough: 0.85,
    care: 0.5,
  },
  emporium: {
    odds: 0.6,
    min: 9,
    built: [1884, 1904],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: HEX.slate,
    floors: [2, 3],
    tops: ['para'],
    pitch: [0.55, 0.65],
    glaze: ['one'],
    head: ['flat'],
    headHex: [0xd6ceb8],
    party: 1,
    show: 1,
    tough: 1.1,
    care: 0.85,
  },
};
const PAINT = [0x2c4434, 0x5c2420, 0x28344c, 0x4a3424, 0x24282a, 0x6c5a38, 0x46545c, 0x7a3c2c],
  WHITE = 0xddd4bc;
// paint: the front; blind: stripe colours, or none; dev: the hanging sign; stock: colours behind the glass; out: what
// stands outside.
const TRADES = {
  grocer: {
    odds: 2.4,
    paint: [0x2c4434, 0x4a3424, 0x28344c],
    blind: [
      [0x4c6a50, WHITE],
      [0x9a8c6c, WHITE],
    ],
    stock: [0xb8763c, 0x8c3c30, 0xc8a850, 0x5c7844, 0xd8ccb0],
    out: ['crates', 'crates', 'sacks', 'barrels'],
    bay: 0.1,
  },
  butcher: {
    odds: 1.4,
    paint: [0x7a2c26, 0x5c2420, 0x28344c],
    blind: [[0x9c3a30, WHITE]],
    stock: [0xa8584c, 0xc08070, 0xe0d4c4],
    out: ['meat'],
    tile: 0x9cb0b4,
  },
  baker: {
    odds: 1.2,
    paint: [0x6c5a38, 0xbcae8c, 0x46545c],
    blind: [
      [0xb08c54, WHITE],
      [0xc8bea4, 0xc8bea4],
    ],
    stock: [0xb88448, 0xa06c38, 0xd0a868],
    out: ['sacks', 'barrow'],
  },
  draper: {
    odds: 1.3,
    paint: [0x24282a, 0x28344c, 0x46303c],
    blind: [
      [0x34405c, 0x34405c],
      [0x5c3438, WHITE],
    ],
    stock: [0x9c4c44, 0x4c6484, 0xc8b078, 0x6c7c5c, 0xdcd4c4, 0x7c5470],
    tall: 1,
    out: ['rolls'],
  },
  ironmonger: {
    odds: 1.2,
    paint: [0x4a3424, 0x2c4434, 0x24282a],
    blind: [[0x8c7c60, 0x8c7c60]],
    stock: [0x8c8e8c, 0x54504c, 0xa87c48],
    out: ['tins', 'tins', 'ladders'],
    dev: 0xb8a060,
  },
  chemist: {
    odds: 0.8,
    paint: [0x24282a, 0x2c4434],
    stock: [0xb83c34, 0x3c8460, 0x3c5c94, 0xc89c3c],
    out: [],
    tall: 1,
    dev: 0xc8a048,
  },
  boots: {
    odds: 0.9,
    paint: [0x5c3a28, 0x5c2420],
    stock: [0x3c2c24, 0x6c4830, 0x8c6440],
    out: ['rolls'],
    dev: 0x6c4830,
  },
  saddler: {
    odds: 0.7,
    paint: [0x4a3424, 0x6c5a38],
    stock: [0x6c4028, 0x8c5c38, 0x3c2c24],
    out: ['barrels'],
    dev: 0x8c5c38,
  },
  general: {
    odds: 2,
    paint: PAINT,
    blind: [
      [0x8c4c3c, WHITE],
      [0x4c5c6c, WHITE],
      [0xb0a488, 0xb0a488],
    ],
    stock: [0xb8763c, 0x4c6484, 0xc8a850, 0x8c8e8c, 0x9c4c44],
    out: ['crates', 'tins', 'barrels', 'sacks'],
  },
};
const roll = (r, T) => {
  let t = r() * Object.values(T).reduce((a, q) => a + q.odds, 0);
  for (const k in T) if ((t -= T[k].odds) <= 0) return k;
  return 'general';
};
// How often a shop is one of these: for its card. Which one this is, kindOf() in core/looks.mjs says by the trade of
// whoever works in it, or by the second throw of the building's dice, after the style, and shop() below throws the
// same.
export const KINDS = Object.fromEntries(Object.entries(TRADES).map(([k, q]) => [k, q.odds]));
// The shop opens with a counter and a painted board. Blinds, hanging signs, a wall round the yard, a store and the
// clutter come as trade allows.
const WHEN = {
  front: [0.4, 3],
  side: [0.8, 6],
  hedge: [1, 4],
  rough: [0.1, 0.7],
  shed: [2, 9],
  washing: [0.1, 1],
  barrel: [0.2, 2.5],
  butt: [0.3, 3],
};
export function shop(s, r, W, D, st) {
  const name = P.pick(r, SHOPS, st),
    S = SHOPS[name];
  P.settle(st, S.tough, S.care);
  const rolled = roll(r, TRADES), // thrown in any case, so that all that comes after falls as it always has
    follows = st.made?.front?.look,
    trade = TRADES[follows] ? follows : rolled,
    T = TRADES[trade],
    shut = st.empty > 0 || st.ruin > 0;
  if (s.info) {
    s.info.name = name;
    s.info.trade = trade;
  }
  const lime = r.chance(S.lime || 0),
    m = P.paints(s, r, st, {
      wall: lime ? 'plain' : S.wall,
      hex: lime ? r.pick(HEX.render) : r.pick(S.hex),
      roof: r.pick(S.roof),
      plinth: S.plinth,
      plinthHex: S.plinthHex ?? (S.plinth === 'stone' ? 0x8c8474 : undefined),
    }),
    y = Y.yard(s, r, st, { when: WHEN }),
    G = r.fork(),
    Z = r.fork();
  if (S.stack) m.stack = m.M('stone', 0x8c8474);
  if (name === 'square' && r.chance(0.6)) m.roof = m.M('corr', r.pick([0x6a6e6c, 0x7a5244]));
  m.side = S.wall === 'brick' && !lime ? m.M('brick', r.pick([0x7e5444, 0x84604c, 0x744a3c])) : m.wall;
  if (shut) m.glass = m.M('plain', 0x9a9688); // windows whitened over: nobody is in
  // Where it stands. Wide plots keep a way through to the yard, beside the shop or under it.
  const fl = r.pick(S.floors),
    full = Math.floor(fl),
    top = r.pick(S.tops),
    gy = ['gable', 'step', 'curve', 'false'].includes(top),
    porch = r.chance(S.porch || 0),
    y0 = porch ? 2.05 : 1.2,
    flip = r.chance(0.5),
    way = W > 9.6 && r.chance(S.party ? 0.5 : 0.75) ? 2.5 : 0,
    slim = S.party ? 0 : 0.28,
    x0 = flip ? way || slim : slim,
    x1 = W - (flip ? slim : way || slim),
    w = x1 - x0,
    arch = !way && S.party && w > 9 && r.chance(0.45),
    d = Math.min(D * 0.46, r.range(7.5, 10.5)),
    y1 = y0 + d,
    hs = fl < 2 ? 2.75 : S.show ? 3.45 : r.range(2.95, 3.25),
    fh = r.range(2.65, 3),
    z1 = full === 1 ? hs + (fl === 1.5 ? r.range(0.35, 0.7) : 0.15) : hs + (full - 1) * fh + 0.12,
    span = gy ? w : d,
    rise = Math.min((span / 2) * r.range(...S.pitch), 4.4),
    B = [[x0, y0, x1, y1]];
  // The street wall: shopfront, the house's own door if there is room, the arch.
  const F = P.faces(s, x0, y0, x1, y1),
    f = F[0],
    head = S.head && r.pick(S.head),
    o = {
      glaze: r.pick(S.glaze),
      frame: S.frame,
      head: head === 'none' ? 0 : head,
      headM: S.headHex && m.M('plain', r.pick(S.headHex)),
      rev: S.wall === 'clap' ? m.trim : m.wall,
      t: S.frame ? 0.06 : 0.15,
      sillM: S.wall === 'stone' ? m.stone : undefined,
    },
    door = (w - (arch ? 2.6 : 0) > 6.6 && (r.chance(0.7) || S.show)) || name === 'house',
    low = name === 'house' && w > 6.4,
    e = 0.18;
  let a = e,
    b = w - e;
  const cut = [],
    houseDoor = (u, x = {}) => {
      cut.push({
        u0: u - 0.45,
        u1: u + 0.45,
        v0: 0.2,
        v1: full > 1 ? 2.6 : 2.2,
        door: 1,
        o: { fan: full > 1, head: 0, ...x },
      });
    };
  if (arch) {
    const q = 2.3,
      u = flip ? w - e - q : e;
    cut.push({ u0: u, u1: u + q, v0: 0, v1: 2.85, arch: 1 });
    if (flip) b -= q + 0.35;
    else a += q + 0.35;
  }
  if (low) {
    const hw = 1.05,
      ww = Math.min(3.4, w * 0.44);
    houseDoor(flip ? a + ww + 0.95 : b - ww - 0.95, { fan: 0 });
    const u = flip ? (a + ww + 1.6 + b) / 2 : (a + b - ww - 1.6) / 2;
    if (w - ww > 4) cut.push({ u0: u - hw / 2, u1: u + hw / 2, v0: 0.95, v1: 2.25 });
    if (flip) b = a + ww;
    else a = b - ww;
  } else if (door) {
    houseDoor(flip ? a + 0.55 : b - 0.55);
    if (flip) a += 1.35;
    else b -= 1.35;
  }
  const open = { u0: a, u1: b, v0: 0, v1: hs, shop: 1 },
    up = [],
    n = Math.max(2, Math.round(w / r.range(2.1, 2.9))),
    ww = S.show ? w / n - 0.7 : r.range(0.95, 1.2),
    wh = Math.min(1.6, fh - 1),
    oriel = full > 1 && !S.show && !S.frame && r.chance(0.22) ? r.range(2.1, 2.6) : 0;
  for (let k = 1; k < full; k++)
    for (const h of P.row(
      w,
      n,
      ww,
      hs + (k - 1) * fh + (S.show ? 0.55 : 0.85),
      S.show ? fh - 1 : k === 2 ? wh * 0.85 : wh,
      { edge: 0.15 },
    )) {
      if (oriel && k === 1 && Math.abs((h.u0 + h.u1) / 2 - w / 2) < oriel / 2 + 0.6) continue;
      up.push({ ...h, o: S.show ? { glaze: 'shop' } : undefined });
    }
  const wayside = way ? (flip ? 3 : 1) : -1,
    sideH = i =>
      i !== wayside
        ? []
        : Array.from({ length: full }, (_, k) =>
            [0.3, 0.68].map(t => ({
              u0: d * t - 0.45,
              u1: d * t + 0.45,
              v0: k ? hs + (k - 1) * fh + 0.85 : 1.1,
              v1: k ? hs + (k - 1) * fh + 2.05 : 2.3,
            })),
          ).flat(),
    wing = r.pick(['wing', 'wing', 'lean', 'none']),
    bk = Array.from({ length: full }, (_, k) =>
      k
        ? [w * 0.28, w * 0.72].map(u => ({
            u0: u - 0.45,
            u1: u + 0.45,
            v0: hs + (k - 1) * fh + 0.85,
            v1: hs + (k - 1) * fh + 2.05,
          }))
        : wing === 'none'
          ? [
              {
                u0: w * 0.3 - 0.45,
                u1: w * 0.3 + 0.45,
                v0: 0.2,
                v1: 2.2,
                door: 1,
                o: { door: (m.back ||= m.M('plain', 0x5a4a3c)) },
              },
              { u0: w * 0.7 - 0.5, u1: w * 0.7 + 0.5, v0: 1.05, v1: 2.2 },
            ]
          : [],
    ).flat();
  P.block(s, m, r, st, {
    x0,
    y0,
    x1,
    y1,
    z1,
    g: 0.2,
    skip: [0],
    wall: m.side,
    holes: [[], sideH(1), bk, sideH(3)],
    o: { ...o, shut: 0 },
    d: { frame: S.frame, steps: 1 },
    corner: S.corner ? m.trim : 0,
  });
  P.skin(f, 0, z1, m.wall, [open, ...cut, ...up]);
  for (const h of [...up, ...cut])
    if (h.arch) {
      flat(f, h.u0, h.u1, 0, h.v1, -1.6, m.dark);
      f.quad([h.u0, 0, -1.6], [h.u0, 0, 0], [h.u0, h.v1, 0], [h.u0, h.v1, -1.6], m.side);
      f.quad([h.u1, 0, 0], [h.u1, 0, -1.6], [h.u1, h.v1, -1.6], [h.u1, h.v1, 0], m.side);
      flat(f, h.u0 - 0.1, h.u1 + 0.1, h.v1, h.v1 + 0.25, 0.03, o.headM ?? m.trim);
      const leaf = m.M('wood', 0x5c4c3c);
      if (shut || Z.chance(0.4)) flat(f, h.u0, h.u1, 0.08, h.v1 - 0.1, -0.3, leaf, 0.3);
      else
        f.quad(
          [h.u0 + 0.04, 0.08, -0.05],
          [h.u0 + 0.04, 0.08, -1.2],
          [h.u0 + 0.04, 2.7, -1.2],
          [h.u0 + 0.04, 2.7, -0.05],
          leaf,
          0.3,
        );
    } else if (h.door) P.door(f, m, r, st, h, { ...o, ...h.o });
    else P.light(f, m, r, st, h, { ...o, ...h.o });
  if (S.corner)
    for (const [p, q] of [
      [0, 0.15],
      [w - 0.15, w],
    ])
      flat(f, p, q, 0, z1, 0.03, m.trim);
  if (!S.frame && r.chance(name === 'house' ? 0.1 : 0.4) && !arch) quoins(f, hs, z1, m.trim);
  if (oriel) {
    s.push(0, 0, hs + 0.25);
    P.bay(s, m, r, st, x0 + w / 2, y0, oriel, 0, fh - 0.35, [[0.5, fh - 1.15]], {
      d: 0.6,
      k: 0.42,
      glaze: 'two',
      wall: m.trim,
      rise: 0.4,
    });
    s.pop();
  }
  // Roof.
  const roofEdge = S.frame ? m.trim : m.wood;
  let zt = z1 + rise;
  if (top === 'para') {
    const h = r.range(0.7, 1.15),
      t = z1 + h;
    s.box(x0, y0, z1 - 0.05, x1, y0 + 0.28, t, m.wall);
    ledge(f, 0, w, z1 - 0.3, z1 + 0.02, 0.24, m.trim, 1);
    s.box(x0, y0 - 0.06, t, x1, y0 + 0.34, t + 0.13, m.trim);
    if (r.chance(0.4)) {
      const k = Math.min(1.3, w * 0.14),
        c = w / 2;
      f.quad(
        [c - k * 1.5, t + 0.13, 0],
        [c + k * 1.5, t + 0.13, 0],
        [c + k * 0.8, t + 0.75, 0],
        [c - k * 0.8, t + 0.75, 0],
        m.trim,
      );
      f.quad(
        [c + k * 1.5, t + 0.13, -0.25],
        [c - k * 1.5, t + 0.13, -0.25],
        [c - k * 0.8, t + 0.75, -0.25],
        [c + k * 0.8, t + 0.75, -0.25],
        m.trim,
      );
    }
    P.gable(s, m, x0, y0 + 0.3, x1, y1, z1, rise, 'x', { eave: 0.05, ends: [0, 0], wall: m.side, edge: roofEdge });
  } else if (top === 'x') {
    P.gable(s, m, x0, y0, x1, y1, z1, rise, 'x', {
      eave: 0.2,
      ends: S.party ? [0, 0] : [0.12, 0.12],
      wall: m.side,
      edge: roofEdge,
      sag: S.old && r.chance(0.4) ? 0.12 : 0,
    });
    if (S.party && r.chance(0.5)) for (const x of [x0 + 0.17, x1 - 0.17]) cope(s, x, y0, y1, z1, rise, m.stone, m.side);
    if (full > 1 && r.chance(0.45)) ledge(f, 0, w, z1 - 0.3, z1 - 0.05, 0.16, m.trim, 1);
  } else {
    const flush = top === 'gable';
    P.gable(s, m, x0, y0 + (flush ? 0 : 0.3), x1, y1, z1, rise, 'y', {
      eave: S.party ? 0.06 : 0.2,
      ends: [flush ? (S.party ? 0.12 : 0.3) : 0, 0.12],
      wall: m.side,
      walls: [m.wall, m.side],
      edge: roofEdge,
      barge: flush && !S.party ? 0.12 : 0,
      bare: flush ? [] : [0],
      gables: [flush, 1],
    });
    if (top === 'false') {
      const t = z1 + rise * r.range(0.75, 1.05) + 0.35;
      s.box(x0 - 0.1, y0 - 0.02, z1 - 0.05, x1 + 0.1, y0 + 0.16, t, m.wall);
      ledge(f, -0.12, w + 0.12, t - 0.28, t, 0.26, m.trim, 1);
      if (r.chance(0.4)) s.box(x0 + w * 0.3, y0, t, x1 - w * 0.3, y0 + 0.14, t + 0.55, m.trim);
      zt = Math.max(zt, t);
    } else if (!flush) {
      raised(f, w, z1, rise, top, m, r.int(3, 5));
      zt += 0.5;
    }
    if (top !== 'false' && rise > 1.9) {
      if (rise > 2.9 && !S.frame) for (const u of [-0.75, 0.75]) P.attic(f, m, r, w / 2 + u, z1 + 0.35, 0.8, 1.25);
      else P.attic(f, m, r, w / 2, z1 + 0.3, 0.95, Math.min(1.25, rise * 0.42));
    }
  }
  if (fl === 1.5 && top === 'x') {
    const k = r.int(1, 2),
      dh = Math.min(1.2, rise * 0.55);
    for (let i = 0; i < k; i++)
      P.dormer(
        s,
        m,
        r,
        st,
        x0 + (w * (i + 0.5)) / k,
        y0 + 0.3,
        z1 + 0.16,
        1.25,
        dh,
        Math.min(d * 0.42, (dh + 0.4) / (rise / (d / 2))),
        0,
        { kind: r.pick(['gable', 'shed']), o: { glaze: o.glaze, head: 0, frame: 0 } },
      );
  }
  const nc = r.int(1, 2),
    zc = zt + r.range(0.5, 0.9);
  for (let i = 0; i < nc; i++) {
    const left = (i ? 1 : 0) ^ (flip ? 1 : 0),
      x = gy ? (left ? x0 + 0.4 : x1 - 0.4) : left ? x0 + 0.4 : x1 - 0.4;
    P.chimney(
      s,
      m,
      r,
      x,
      gy ? y0 + d * (0.45 + 0.3 * i) : y0 + d / 2 + (i ? 0.4 : 0),
      z1,
      gy ? Math.max(zc - rise * 0.35, z1 + 1.6) : zc,
      r.int(2, 3),
      'y',
    );
  }
  if (wayside < 0 ? r.chance(0.3) : r.chance(0.22)) {
    const q = F[wayside < 0 ? (flip ? 1 : 3) : wayside],
      c = d * 0.5;
    if (full > 1 && wayside < 0)
      P.board(s, m, q, c - 2, c + 2, z1 - 2, z1 - 0.5, r.pick([0x5c6c74, 0x7c5c3c, 0x8c8468]), 0.4, 0.02);
  }
  front(s, f, m, r.fork(), Z, st, { S, T, a, b, hs, shut, y0, w, porch, x0, x1, W, trade, full, z1 });
  if (porch)
    P.porch(s, m, r, st, 'veranda', 0, y0, 0.2, {
      x0: x0 + 0.02,
      x1: x1 - 0.02,
      d: 1.7,
      roof: r.chance(0.5) ? m.M('corr', r.pick([0x7a4a40, 0x6c6e6c])) : m.roof,
      lace: r.chance(0.4),
    });
  s.lamp(x0 + (a + b) / 2, y0 - 0.7, 2.4, 2.2, [1, 0.74, 0.42], 7);
  behind(s, m, y, G, st, { W, D, S, x0, x1, y0, y1, w, d, flip, way, arch, hs, z1, wing, B, shut, o, trade, top });
  Y.bare(s, y, W, D, { from: y1, paved: 1 });
  Y.leavings(s, y, W, D, (x, v, R) => !B.some(b => x > b[0] - R && x < b[2] + R && v > b[1] - R && v < b[3] + R), {
    from: y1 + 1.6,
    brick: S.wall === 'brick' ? S.hex[0] : undefined,
  });
  Y.neglect(s, y, W, D, B);
  st.marked = [{ box: [x0, y0, x1, y1], z: z1, axis: gy ? 'y' : 'x', rise, wall: S.wall, kit: 'shop', trade }];
  /* no creepers on a shop, and its roof stays as it is; but its walls are marked by the years like others: blank.mjs */
  return zc;
}
// Brick gable standing above the roof, stepped or curved.
function raised(f, w, z, rise, kind, m, n) {
  const t = 0.3,
    pts = [];
  if (kind === 'step') {
    const step = i => z + rise * Math.min(1, (i + 1) / (n + 0.35)) + (i === n ? 0.72 : 0.3);
    /* each step stands clear of the slates behind it, also at its inner corner: lower, and one looks into the roof */
    for (let i = 0; i <= n; i++) {
      const u = (w / 2) * (1 - i / (n + 0.35));
      pts.push([u, i ? step(i - 1) : z], [u, step(i)]);
    }
  } else
    for (const [k, h] of [
      [1, 0],
      [1, 0.16],
      [0.9, 0.3],
      [0.72, 0.4],
      [0.66, 0.55],
      [0.62, 0.66],
      [0.42, 0.74],
      [0.32, 0.9],
      [0.18, 0.98],
      [0, 1.02],
    ])
      pts.push([(w / 2) * k, z + (rise + 0.45) * h]);
  const c = w / 2;
  for (let i = 1; i < pts.length; i++) {
    const [p, a] = pts[i - 1],
      [q, b] = pts[i];
    if (b - a > 0.01)
      for (const d of [0.01, -t]) {
        const L = [
          [c - p, a, d],
          [c + p, a, d],
          [c + q, b, d],
          [c - q, b, d],
        ];
        f.quad(...(d > 0 ? L : [L[1], L[0], L[3], L[2]]), m.wall);
      }
    for (const k of [-1, 1])
      f.quad(
        [c + k * p, a, 0.08],
        [c + k * p, a, -t - 0.05],
        [c + k * q, b + 0.02, -t - 0.05],
        [c + k * q, b + 0.02, 0.08],
        m.stone,
      );
  }
  const [u, h] = pts.at(-1);
  if (u) f.quad([c - u, h, 0.08], [c + u, h, 0.08], [c + u, h, -t - 0.05], [c - u, h, -t - 0.05], m.stone);
}
// The shopfront: timber posts, a painted board over it, glass above a low panel, the door set back. Shut for good, it
// is boards, a painted-out sign and a letting board.
function front(s, f, m, r, Z, st, k) {
  const { S, T, a, b, hs, shut, y0, porch, x0, trade } = k,
    L = b - a,
    hue = r.pick(T.paint),
    wood = m.M('plain', shut ? P.srgb && mixHex(hue, 0x8a857a, 0.55) : hue, shut ? { age: Math.max(0.6, st.age) } : {}),
    t = 0.32,
    fb = hs - r.range(0.62, 0.8),
    sill = r.pick([0.45, 0.6, 0.75]),
    back = shut ? m.dark : m.glass,
    mid = L > 3.4 && r.chance(0.6),
    dw = 0.98,
    c = mid ? (a + b) / 2 : r.chance(0.5) ? a + 0.3 + dw / 2 : b - 0.3 - dw / 2,
    panel = T.tile && r.chance(0.6) ? m.M('plain', T.tile) : wood,
    old = S.old && r.chance(0.7),
    F2 = [
      [a + 0.26, c - dw / 2 - 0.06],
      [c + dw / 2 + 0.06, b - 0.26],
    ].filter(q => q[1] - q[0] > 0.45);
  for (const u of [a, b - 0.26]) ledge(f, u, u + 0.26, 0, fb, 0.1, wood);
  ledge(f, a - 0.06, b + 0.06, fb, hs - 0.06, 0.16, wood);
  ledge(f, a - 0.12, b + 0.12, hs - 0.1, hs + 0.05, 0.3, wood, 1);
  const sign = r.pick([hue, hue, 0x24282a, 0x3c2a20, 0x2c3c34]);
  if (shut)
    flat(f, a + 0.1, b - 0.1, fb + 0.07, hs - 0.15, 0.175, m.M('plain', mixHex(sign, 0xa8a294, 0.6), { age: 0.7 }));
  else flat(f, a + 0.1, b - 0.1, fb + 0.07, hs - 0.15, 0.175, P.signM(m, s, sign, fb + 0.07, hs - 0.15), r());
  // Door, set back in a dark lobby.
  flat(f, c - dw / 2 - 0.06, c + dw / 2 + 0.06, 0, fb, -t - 0.5, m.dark);
  flat(f, c - dw / 2, c + dw / 2, 0.1, 2.15, -t - 0.3, wood);
  flat(f, c - 0.3, c + 0.3, 1, 1.95, -t - 0.28, back, r());
  for (const u of [c - dw / 2 - 0.06, c + dw / 2 + 0.06])
    f.quad([u, 0, -t - 0.5], [u, 0, 0], [u, fb, 0], [u, fb, -t - 0.5], wood);
  f.quad(
    [c - dw / 2, 0.1, -t - 0.5],
    [c + dw / 2, 0.1, -t - 0.5],
    [c + dw / 2, 0.1, 0.05],
    [c - dw / 2, 0.1, 0.05],
    m.stone,
  );
  if (shut)
    for (const v of [0.5, 1.15, 1.75]) flat(f, c - dw / 2 - 0.1, c + dw / 2 + 0.1, v, v + 0.2, 0.03, m.board, v);
  const goods = T.stock.map(h => m.M('plain', h, { old: 0, age: 0.1 }));
  m.fresh = [
    goods,
    T.stock.map((h, i) =>
      m.M('heap', h, {
        old: 0,
        age: 0.2,
        c2: P.srgb(mixHex(h, T.stock[(i + 1) % T.stock.length], 0.35)),
        size: 0.085,
        leafy: i % 3 ? 0 : 0.3,
      }),
    ),
    T.stock.map(h => m.M('cloth', h, { old: 0, age: 0.15, fold: 0.11 })),
  ];
  for (const [p, q] of F2) {
    const l = q - p,
      bow = old && l > 1.3 ? 0.42 : 0,
      e = bow ? bow : -0.04;
    flat(f, p, q, 0, sill, e, panel);
    if (bow) {
      ledge(f, p, q, 0, sill, bow, panel);
      ledge(f, p, q, fb - 0.14, fb, bow + 0.06, wood);
      f.quad([p, sill, 0], [p, sill, bow], [p, fb - 0.14, bow], [p, fb - 0.14, 0], back, 0.3);
      f.quad([q, sill, bow], [q, sill, 0], [q, fb - 0.14, 0], [q, fb - 0.14, bow], back, 0.3);
    }
    if (shut) {
      // shutters up, bills pasted over them
      const nb = Math.max(2, Math.round(l / 0.55));
      flat(f, p, q, sill, fb, e - 0.02, m.dark);
      for (let i = 0; i < nb; i++) {
        const g = Z();
        if (g < (st.age - 0.75) * 0.8) continue;
        flat(
          f,
          p + (l * i) / nb + 0.02,
          p + (l * (i + 1)) / nb - 0.02,
          sill + 0.03,
          fb - 0.05,
          e + 0.05,
          (m.shutters ||= m.M('wood', mixHex(hue, 0x9a8a70, 0.75), { age: Math.max(0.45, st.age) })),
          g,
        );
      }
      flat(f, p, q, sill + (fb - sill) * 0.5 - 0.07, sill + (fb - sill) * 0.5 + 0.07, e + 0.1, m.iron);
      const bill = [0xd8cfb8, 0xcabf9c, 0xc8a89c].map(h => m.M('plain', h, { old: 0, age: 0.4 })),
        nq = 1 + Math.floor(Z() * 3);
      for (let i = 0; i < nq; i++) {
        const u = p + 0.15 + Z() * Math.max(0.05, l - 0.75),
          v = sill + 0.15 + Z() * 0.7,
          w = 0.35 + 0.2 * Z(),
          h = w * 1.4,
          x = (Z() - 0.5) * 0.12;
        f.quad(
          [u, v, e + 0.07],
          [u + w, v + x, e + 0.07],
          [u + w, v + h + x, e + 0.07],
          [u, v + h, e + 0.07],
          Z.pick(bill),
        );
      }
    } else if (knows(s, m.glass)) {
      // glass, bars and all that stands behind them are the shader's; the same dice are thrown as ever
      setPane(s, f, m.glass, p, q, sill, fb, e, r() * 0.7, {
        glaze: old ? 'six' : 'shop',
        kind: 'shop',
        deep: 0.1,
        sash: wood,
        trade: Object.keys(TRADES).indexOf(trade),
      });
      const ng = Math.max(2, Math.round(l / (T.tall ? 0.38 : 0.5)));
      for (let i = 0; i < ng; i++)
        if (r.chance(0.88)) {
          r();
          r();
          r();
          if (!T.tall && r.chance(0.6)) r();
        }
    } else {
      flat(f, p, q, sill, fb, e, m.glass, r() * 0.7);
      const e2 = e + 0.03;
      flat(f, p, q, sill, sill + 0.09, e2, wood);
      const nx = old ? Math.round(l / 0.42) : Math.max(1, Math.round(l / 1.25)),
        ny = old ? 3 : 1;
      for (let i = 0; i <= nx; i++) {
        const u = p + (l * i) / nx,
          g = old ? 0.025 : 0.04;
        flat(f, Math.max(p, u - g), Math.min(q, u + g), sill, fb, e2, old ? m.trim : wood);
      }
      for (let i = 1; i <= ny; i++) {
        const v = old ? sill + ((fb - sill) * i) / (ny + 1) : fb - 0.5;
        flat(f, p, q, v - 0.03, v + 0.03, e2, old ? m.trim : wood);
      }
      const ng = Math.max(2, Math.round(l / (T.tall ? 0.38 : 0.5)));
      for (let i = 0; i < ng; i++)
        if (r.chance(0.88)) {
          const u = p + (l * (i + 0.5)) / ng,
            h = T.tall ? r.range(0.5, 1.1) : r.range(0.2, 0.5),
            g = (l / ng) * r.range(0.28, 0.42);
          flat(f, u - g, u + g, sill + 0.1, sill + 0.1 + h, e + 0.015, r.pick(goods));
          if (!T.tall && r.chance(0.6))
            flat(f, u - g * 0.8, u + g * 0.8, sill + 0.75, sill + 0.75 + h * 0.6, e + 0.015, r.pick(goods));
        }
    }
  }
  if (shut) {
    // the letting board, big and pale, is what tells you from above
    const u = clamp((a + b) / 2, 1.3, k.w - 1.3),
      v = hs + (porch ? 0.75 : 0.3),
      X = Math.min(1.4, k.w / 2 - 0.4),
      H = 1.3,
      wB = m.M('plain', 0xf4eedc, { old: 0, age: 0 }),
      red = m.M('plain', 0x9c3426, { old: 0, age: 0 }),
      at = (x, h, z = 0) => [u + X * x, v + H * h, 0.55 - 0.43 * h + z],
      P4 = (a, b, c, d, z) => [at(a, c, z), at(b, c, z), at(b, d, z), at(a, d, z)];
    f.quad(...P4(-1, 1, 0, 1, 0.04), wB);
    f.quad(...P4(-1, 1, 0, 1, 0).reverse(), m.wood);
    f.quad(...P4(-0.8, 0.8, 0.6, 0.82, 0.07), red);
    f.quad(...P4(-0.62, 0.62, 0.24, 0.38, 0.07), m.dark);
    for (const x of [-0.9, 0.86])
      f.quad(at(x, 0), at(x + 0.04, 0), [u + X * (x + 0.04), v, 0], [u + X * x, v, 0], m.wood);
    return;
  }
  const age = st.years,
    blindAt = note(s),
    deep = y0 - 0.12,
    blind = T.blind && !porch && r.chance(0.8) ? r.pick(T.blind) : 0;
  if (blind) awning(s, f, m, a, b, fb + 0.02, r.range(0.45, 0.7), deep, blind, age);
  if (age.y < age.when([0.15, 2.6], 'blind')) drop(s, blindAt);
  const hungAt = note(s);
  if (!porch && k.full > 1 && (T.dev || r.chance(0.25)))
    P.hanging(
      s,
      m,
      r,
      x0 + clamp(r.chance(0.5) ? a - 0.1 : b + 0.1, 0.3, k.w - 0.3),
      y0,
      hs + 0.95,
      r.pick([0x24282a, 0x2c4434, 0x5c2420]),
      T.dev ?? 0xc8a048,
      { d: Math.min(1, y0 - 0.12) },
    );
  else if (r.chance(0.35) && k.full > 1) {
    const u = x0 + a + 0.3;
    s.box(u - 0.03, y0 - 0.75, hs + 0.3, u + 0.03, y0, hs + 0.36, m.iron);
    s.box(u - 0.14, y0 - 0.85, hs - 0.1, u + 0.14, y0 - 0.57, hs + 0.3, (m.lit ||= m.M('plain', 0xd8c890, { old: 0 })));
  }
  if (age.y < age.when([0.4, 5], 'hanging')) drop(s, hungAt);
  const outAt = note(s);
  if (T.out.length && r.chance(0.85))
    for (const [p, q] of F2)
      if (q - p > 0.9)
        outside(s, m, r, r.pick(T.out), goods, x0 + p, x0 + q, y0 - (old ? 0.46 : 0.06), porch ? 0.2 : 0.02, k);
  if (age.soft < age.when([0.04, 0.6], 'outside')) drop(s, outAt);
  void trade;
}
// The blind over a shop window: canvas on two iron arms, sagging between them, its hem uneven, sun and rain in it.
// Striped in the trade's own colours or plain and dark; some are rolled up for the day.
// It throws dice of its own. u along the front, v up, the third number out from the wall.
const PLAIN = [0x3a4a3c, 0x564433, 0x3b4250, 0xb8ac90, 0x8e8468, 0x6a3830, 0x9c8a66];
function awning(s, f, m, a, b, top, dr, deep, pair, T) {
  const q = T.dice('awning'),
    striped = pair[0] !== pair[1] && q.chance(0.52),
    old = q.range(0.35, 0.95),
    fade = x => mixHex(x, 0xb4ab96, 0.1 + 0.32 * old * q()),
    one = fade(striped ? pair[0] : q.chance(0.3) ? pair[0] : q.pick(PLAIN)),
    M = m.M('canvas', one, {
      old: 0,
      age: old,
      dir: 0,
      stripe: striped ? q.pick([0.17, 0.22, 0.3]) : 0,
      c2: P.srgb(fade(striped ? pair[1] : one)),
    }),
    L = b - a,
    from = s.n,
    sag = q.range(0.05, 0.13),
    k = q.range(-0.05, 0.05),
    in0 = q.range(0.02, 0.07),
    bow = u => sin(u * 3.1416);
  if (q.chance(0.17)) {
    const R = q.range(0.075, 0.1),
      n = 6,
      at = (u, i) => {
        const t = (i / n) * 6.2832;
        return [a + L * u, top - 0.06 - 0.03 * bow(u) + sin(t) * R, 0.2 + cos(t) * R];
      };
    for (const [u, w] of [
      [0, 0.5],
      [0.5, 1],
    ])
      for (let i = 0; i < n; i++) f.quad(at(u, i), at(w, i), at(w, i + 1), at(u, i + 1), M, 0.3);
    s.smooth(from, 80);
    for (const u of [0.02, 0.5, 0.97])
      f.quad(
        [a + L * u - 0.02, top - 0.2, 0.31],
        [a + L * u + 0.02, top - 0.2, 0.31],
        [a + L * u + 0.02, top + 0.05, 0.31],
        [a + L * u - 0.02, top + 0.05, 0.31],
        m.iron,
      );
    return;
  }
  const nu = Math.max(3, Math.min(5, Math.round(L / 0.8))),
    nv = 2,
    at = (u, v) => [
      a + in0 * v + (L - 2 * in0 * v) * u,
      top -
        dr * pow(v, 1.12) +
        k * (u - 0.5) * v -
        sag * bow(u) * (0.35 + 0.65 * v) * (0.7 + 0.3 * sin(u * 9 + k * 60)) -
        0.03 * bow(v),
      0.17 + (deep - 0.17) * v,
    ];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++)
      f.quad(
        at(i / nu, (j + 1) / nv),
        at((i + 1) / nu, (j + 1) / nv),
        at((i + 1) / nu, j / nv),
        at(i / nu, j / nv),
        M,
        0.1 + 0.3 * ((i + j) % 3),
      );
  s.smooth(from, 80);
  const n = Math.max(3, Math.min(6, Math.round(L / 0.6))),
    hem = q.range(0.14, 0.22),
    torn = q.chance(0.25),
    D = Array.from(
      { length: n * 2 + 1 },
      (_, i) => hem * (i % 2 ? 1 : 0.62) * (torn ? q.range(0.5, 1.25) : q.range(0.93, 1.08)),
    ),
    out = q.range(-0.02, 0.03);
  for (let i = 0; i < n * 2; i++) {
    const p = at(i / n / 2, 1),
      e = at((i + 1) / n / 2, 1);
    f.quad([p[0], p[1] - D[i], p[2] - out], [e[0], e[1] - D[i + 1], e[2] - out], e, p, M, 0.5);
  } // scallops, each cut by hand
  if (old > 0.6 && q.chance(0.4)) {
    const u = q.range(0.1, 0.7),
      w = q.range(0.1, 0.16),
      up = (x, y) => {
        const p = at(x, y);
        return [p[0], p[1] + 0.02, p[2] + 0.02];
      };
    f.quad(
      up(u, 0.75),
      up(u + w, 0.72),
      up(u + w, 0.4),
      up(u - 0.01, 0.42),
      m.M('canvas', q.pick([0x8c7c5c, 0x6c6656, 0xb0a07c]), { old: 0, age: 0.9 }),
      0.6,
    );
  }
  for (const u of [0, 1]) {
    const p = at(u, 0.96),
      x = p[0];
    f.quad(
      [x - 0.015, p[1] - 0.03, p[2]],
      [x + 0.015, p[1] - 0.03, p[2]],
      [x + 0.015, top - 0.42, 0.08],
      [x - 0.015, top - 0.42, 0.08],
      m.iron,
    );
  }
}
const mixHex = (a, b, t) =>
  [16, 8, 0].reduce((o, k) => o | (Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t) << k), 0);
function outside(s, m, r, kind, goods, a, b, y, z, k) {
  const L = b - a,
    box = (m.crate ||= m.M('rough', 0x9c8460, { old: 0, age: 0.4, board: 0.13, dir: 0 })),
    as = (k, g) => m.fresh[k][goods.indexOf(g)] ?? g;
  if (kind === 'crates') {
    const n = Math.max(1, Math.floor(L / 0.62));
    for (let i = 0; i < n; i++) {
      const x = a + (L * (i + 0.5)) / n,
        h = 0.4;
      s.box(x - 0.27, y - 0.5, z, x + 0.27, y - 0.04, z + h, box, 0.3);
      s.quad(
        [x - 0.24, y - 0.48, z + h + 0.02],
        [x + 0.24, y - 0.48, z + h + 0.02],
        [x + 0.24, y - 0.06, z + h + 0.14],
        [x - 0.24, y - 0.06, z + h + 0.14],
        as(1, r.pick(goods)),
      );
    }
  } else if (kind === 'sacks') {
    const c = (m.sack ||= m.M('canvas', 0xb0a07c, { old: 0, age: 0.4, round: 80 }));
    for (let x = a + 0.3; x < b - 0.25; x += 0.62)
      if (r.chance(0.8)) s.cyl(x, y - 0.3, z, 0.26, z + r.range(0.5, 0.7), 0.19, 6, c);
  } else if (kind === 'barrels') {
    for (let x = a + 0.35; x < b - 0.3; x += 0.75)
      if (r.chance(0.75)) {
        const M = (m.stave ||= m.M('rough', 0x75604a, { age: 0.45, board: 0.11, axis: [0, 0, 1], round: 55 }));
        s.cyl(x, y - 0.34, z, 0.25, z + 0.42, 0.3, 8, M, 0.2);
        s.cyl(x, y - 0.34, z + 0.42, 0.3, z + 0.84, 0.25, 8, M, 0.2, as(1, r.pick(goods)));
      }
  } else if (kind === 'meat') {
    const v = k.hs - 1.05;
    s.box(a, y - 0.28, v + 0.62, b, y - 0.24, v + 0.67, m.iron);
    for (let x = a + 0.2; x < b - 0.1; x += 0.34)
      if (r.chance(0.8)) s.box(x - 0.09, y - 0.33, v - r.range(0.1, 0.5), x + 0.09, y - 0.19, v + 0.6, r.pick(goods));
  } else if (kind === 'tins') {
    const t = (m.zinc ||= m.M('plain', 0x9a9c9a, { old: 0 }));
    for (let x = a + 0.28; x < b - 0.2; x += 0.55) {
      const u = r();
      if (u < 0.5) s.cyl(x, y - 0.28, z, 0.15, z + 0.32, 0.2, 7, t, 0, m.dark);
      else if (u < 0.8) s.box(x - 0.24, y - 0.45, z, x + 0.24, y - 0.1, z + 0.34, t, 0, m.dark);
      else s.box(x - 0.05, y - 0.12, z, x + 0.02, y - 0.05, z + 1.5, box);
    }
  } else if (kind === 'rolls') {
    const v = k.hs - 1;
    s.box(a, y - 0.2, v + 0.5, b, y - 0.16, v + 0.55, m.iron);
    for (let x = a + 0.15; x < b - 0.3; x += 0.42)
      if (r.chance(0.75))
        s.quad(
          [x, y - 0.2, v - 0.2],
          [x + 0.34, y - 0.2, v - 0.2],
          [x + 0.34, y - 0.2, v + 0.5],
          [x, y - 0.2, v + 0.5],
          as(2, r.pick(goods)),
        );
  } else if (kind === 'ladders') {
    const x = a + 0.3;
    for (const e of [0, 0.4])
      s.quad(
        [x + e, y - 0.6, z],
        [x + e + 0.06, y - 0.6, z],
        [x + e + 0.06, y - 0.02, z + 2.5],
        [x + e, y - 0.02, z + 2.5],
        box,
      );
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      s.quad(
        [x, y - 0.6 + 0.58 * t, z + 2.5 * t],
        [x + 0.46, y - 0.6 + 0.58 * t, z + 2.5 * t],
        [x + 0.46, y - 0.58 + 0.58 * t, z + 2.5 * t + 0.06],
        [x, y - 0.58 + 0.58 * t, z + 2.5 * t + 0.06],
        box,
      );
    }
  } else if (kind === 'barrow') {
    const x = a + 0.6;
    s.box(x - 0.45, y - 0.85, z + 0.35, x + 0.45, y - 0.2, z + 0.75, box, 0.2, as(1, r.pick(goods)));
    for (const e of [-0.4, 0.4])
      s.quad([x + e, y - 0.8, z], [x + e, y - 0.3, z], [x + e, y - 0.3, z + 0.5], [x + e, y - 0.8, z + 0.5], m.iron);
  }
}
// The yard: kitchen wing, store or stable, a way out, and the trade's empties.
function behind(s, m, y, r, st, k) {
  const { W, D, S, x0, x1, y0, y1, w, d, flip, way, hs, z1, wing, B, shut, o } = k,
    floor = paved(s, r.pick(['setts', 'cobbles', 'brick', 'cinder', 'earth']), { age: Math.max(0.3, st.age) }),
    wk = S.wall === 'clap' ? 'board' : S.wall === 'stone' ? 'stone' : r.pick(['brick', 'brick', 'board']),
    ow = { stone: 0.37, brick: 0.24, board: 0.16 }[wk],
    hh = { stone: 1.6, brick: 1.8, board: 1.6 }[wk];
  Y.sheet(s, 0, y0 - 0.02, W, D, 0.02, floor);
  Y.sheet(s, 0, 0, W, y0, 0.025, paved(s, r.pick(['flags', 'flags', 'setts', 'brick']), { age: st.age }));
  const shutGate = r.chance(0.45);
  if (way) {
    const a = flip ? 0 : x1,
      b = flip ? x0 : W,
      leaf = m.M('wood', 0x5c4c3c, { age: st.age });
    if (shut || shutGate) Y.fence(s, y, 'board', [a + 0.02, y0 + 0.3], [b - 0.02, y0 + 0.4], { h: 2, mat: leaf });
    else for (const x of [a + 0.08, b - 0.12]) s.box(x, y0 + 0.25, 0, x + 0.06, y0 + 1.4, 1.9, leaf, 0.3);
    Y.fence(s, y, wk, [flip ? 0.02 : W - ow, y0 + 0.4], [flip ? 0.1 : W - 0.02, y1], { h: hh });
  }
  let yb = y1,
    back = (m.back ||= m.M('plain', 0x5a4a3c));
  const o2 = { ...o, head: 0, shut: 0 };
  if (wing === 'wing') {
    const q = Math.min(w * 0.5, r.range(3, 4)),
      l = Math.min(D - y1 - 5, r.range(3, 5)),
      a = flip ? x0 : x1 - q,
      up = z1 > hs + 2 && r.chance(0.4),
      zz = up ? hs + 1.9 : 2.5;
    if (l > 1.6) {
      const side = [
          { u0: l * 0.5 - 0.42, u1: l * 0.5 + 0.42, v0: 0.2, v1: 2.15, door: 1, o: { door: back, k: 2 } },
          ...(l > 3 ? [{ u0: l * 0.5 + (flip ? 0.8 : -1.7), u1: l * 0.5 + (flip ? 1.7 : -0.8), v0: 1, v1: 2 }] : []),
        ].filter(h => h.u0 > 0.15 && h.u1 < l - 0.1),
        e = [{ u0: q / 2 - 0.45, u1: q / 2 + 0.45, v0: zz - 1.45, v1: zz - 0.5 }];
      P.block(s, { ...m, wall: m.side }, r, st, {
        x0: a,
        y0: y1 - 0.2,
        x1: a + q,
        y1: y1 + l,
        z1: zz,
        g: 0.2,
        wall: m.side,
        skip: [0],
        holes: [[], flip ? side.map(h => h) : [], e, flip ? [] : side],
        o: o2,
        corner: S.corner ? m.trim : 0,
        d: { frame: 0, steps: 1 },
      });
      P.gable(s, m, a, y1 - (up && z1 > zz + 0.5 ? 0 : 0.2), a + q, y1 + l, zz, (q / 2) * 0.75, 'y', {
        ends: [0, 0.14],
        eave: S.party ? 0.06 : 0.16,
        gables: [0, 1],
        bare: [0],
        wall: m.side,
        edge: m.wood,
      });
      if (r.chance(0.5)) P.chimney(s, m, r, a + q / 2, y1 + l - 0.36, zz, zz + q * 0.38 + 0.75, 1, 'x');
      yb = y1 + l;
      B.push([a, y1, a + q, yb]);
    }
  } else if (wing === 'lean') {
    const l = Math.min(3, D * 0.13),
      c = w;
    P.lean(s, { ...m, wall: m.side }, r, st, x0, y1 - 0.02, x1, y1 + l, 2.1, 0.85, 2, {
      g: 0.2,
      wall: m.side,
      roof: r.chance(0.35) ? m.M('corr', 0x6c6a66) : m.roof,
      holes: [
        [],
        [],
        [
          { u0: c * 0.3 - 0.42, u1: c * 0.3 + 0.42, v0: 0.2, v1: 1.95, door: 1, o: { door: back, k: 2 } },
          { u0: c * 0.7 - 0.5, u1: c * 0.7 + 0.5, v0: 1, v1: 1.75 },
        ],
        [],
      ],
      o: o2,
      d: { frame: 0 },
    });
    yb = y1 + l;
    B.push([x0, y1, x1, yb]);
  }
  Y.fence(s, y, wk, [0.02, y1 + 0.05], [0.1, D - 0.1], { h: hh });
  Y.fence(s, y, wk, [W - ow, y1 + 0.05], [W - 0.1, D - 0.1], { h: hh });
  const store = D - yb > 5.5 ? r.pick(['store', 'store', 'stable', 'none']) : 'none',
    sd = Math.min(3.6, (D - yb) * 0.4),
    gap = W * (flip ? 0.72 : 0.28);
  let bt = D - ow - 0.1;
  const T0 = y.T,
    ts = T0.odds('store at once') < 0.25 ? -1 : T0.when([1.2, 8], 'store');
  if (store !== 'none') {
    const q = Math.min(W - 3.4, r.range(4, 6)),
      a = flip ? W - q - ow : ow,
      zz = store === 'stable' ? 2.9 : 2.4,
      wl = S.wall === 'clap' || r.chance(0.4) ? m.M('wood', r.pick([0x6e6152, 0x5c4f42, 0x3a3531])) : m.side,
      dr = m.M('wood', 0x5c4a38),
      bays = store === 'stable' ? 2 : 1;
    const ya = D - 0.15 - sd,
      n = note(s);
    P.block(s, { ...m, wall: wl }, r, st, {
      x0: a,
      y0: ya,
      x1: a + q,
      y1: D - 0.15,
      z1: zz,
      g: 0.1,
      wall: wl,
      holes: [
        Array.from({ length: bays }, (_, i) => ({
          u0: (q * (i + 0.5)) / bays - (bays > 1 ? 0.6 : 1.1),
          u1: (q * (i + 0.5)) / bays + (bays > 1 ? 0.6 : 1.1),
          v0: 0.1,
          v1: 2.1,
          door: 1,
          o: { door: dr, k: 2, steps: 0 },
        })),
        [],
        [],
        [],
      ],
      o: o2,
    });
    P.gable(s, m, a, ya, a + q, D - 0.15, zz, (sd / 2) * 0.8, 'x', {
      eave: 0.12,
      ends: [0.08, 0.08],
      wall: wl,
      edge: m.wood,
      roof: r.chance(0.4) ? m.M('corr', r.pick([0x7c7a76, 0x6e5c50])) : m.roof,
    });
    if (staged(s, T0, ts, n, 0.9, zz - 0.1) < 1) {
      Y.fence(s, y, wk, [a, D - ow - 0.06], [a + q, D - 0.02], { h: hh, extra: 1 });
    }
    B.push([a, ya, a + q, D]);
    bt = ya;
    if (flip)
      Y.fence(s, y, wk, [ow, D - ow - 0.06], [a, D - 0.02], {
        h: hh,
        gap: a - ow > 2.6 ? [0.3, Math.min(2.3, a - ow - 0.2)] : undefined,
      });
    else
      Y.fence(s, y, wk, [a + q, D - ow - 0.06], [W - ow, D - 0.02], {
        h: hh,
        gap: W - ow - a - q > 2.6 ? [0.3, Math.min(2.3, W - ow - a - q - 0.2)] : undefined,
      });
  } else Y.fence(s, y, wk, [ow, D - ow - 0.06], [W - ow, D - 0.02], { h: hh, gap: [gap - 1.1 - ow, gap + 1.1 - ow] });
  const hx = flip ? ow + 0.15 : W - ow - 1.35,
    hy = Math.min(bt - 1.7, yb + 1.2);
  if (bt - yb > 3.4) {
    const px = store === 'none' ? hx : flip ? W - ow - 1.35 : ow + 0.15;
    Y.hut(s, y, px, bt - 1.55, px + 1.2, bt - 0.15, 2.15, 0, { door: flip ? 3 : 1 });
    B.push([px, bt - 1.55, px + 1.2, bt - 0.15]);
  }
  if (store === 'none' && bt - yb > 5 && T0.odds('yard tree') < 0.55) {
    const keep = y.r;
    y.r = T0.dice('yard tree');
    const h = 6 + 3 * T0.odds('how tall'),
      X = flip ? W - ow - 2 : ow + 2;
    Y.tree(s, y, X, bt - 2.7, h, { wide: Math.min(0.4, 2.7 / h), base: 0.38, when: [3, 12], span: 26 });
    y.r = keep;
  }
  void hy;
  if (st.wild) return;
  const cx = W / 2,
    cy = (yb + bt) / 2,
    crate = (m.crate ||= m.M('rough', 0x9c8460, { old: 0, age: 0.4, board: 0.13, dir: 0 }));
  if (yb < bt - 2.4) Y.coal(s, y, flip ? W - ow - 0.9 : ow + 0.9, yb + 0.7, { when: [0.2, 3] });
  Y.patched(
    s,
    y,
    ow + 0.3,
    yb + 0.6,
    W - ow - 0.3,
    bt - 0.2,
    0.0236,
    [paved(s, 'brick'), paved(s, 'cinder'), paved(s, 'earth')],
    { when: [2, 13] },
  );
  if (!shut && bt - yb > 2) {
    const at = note(s),
      n = r.int(2, 6),
      a = flip ? ow + 0.5 : W - ow - 1.2,
      px = wing === 'wing' ? a : clamp(cx + r.range(-2, 2), 1, W - 2);
    for (let i = 0; i < n; i++) {
      const X = clamp(px + (i % 3) * 0.72 * (flip ? 1 : -1), 0.5, W - 1.2),
        z = i > 2 ? 0.5 : 0;
      s.box(X, yb + 0.3 + (i > 2 ? 0.1 : 0), z + 0.03, X + 0.62, yb + 0.85, z + 0.5, crate, r());
      if (T0.soft < T0.when([0.03, 1.6], 'crate', i)) drop(s, at);
      else [at[0], at[1], at[2]] = note(s);
    }
    for (let i = 0, k2 = r.int(0, 3); i < k2; i++)
      Y.barrel(s, y, clamp(cx + i * 0.7 - 0.6, 0.6, W - 0.6), Math.min(bt - 0.5, cy + 0.6));
    if (r.chance(0.35) && bt - yb > 4) Y.washing(s, y, 1, cy, W - 1, cy);
    else if (r.chance(0.5) && bt - yb > 4.4 && W > 8) {
      const n = note(s);
      cart(s, m, cx, cy);
      if (T0.soft < T0.when([0.4, 5], 'cart')) drop(s, n);
    }
  }
}
// A two-wheeled hand or pony cart, shafts down.
export function cart(s, m, x, y, k = 1) {
  const c = (m.cart ||= m.M('rough', 0x6c4a34, { old: 0, age: 0.5, board: 0.16, dir: 0 })),
    h = s.hold(x, y);
  s.box(x - 1 * k, y - 0.55 * k, 0.7 * k, x + 0.9 * k, y + 0.55 * k, 0.8 * k, c);
  for (const e of [-0.55, 0.5]) s.box(x - 1 * k, y + e * k, 0.8 * k, x + 0.9 * k, y + (e + 0.05) * k, 1.15 * k, c);
  for (const e of [-0.66, 0.66]) {
    const n = 8,
      R = 0.62 * k;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832;
      s.quad(
        [x + cos(a) * R, y + e * k, R + sin(a) * R],
        [x + cos(b) * R, y + e * k, R + sin(b) * R],
        [x + cos(b) * R * 0.8, y + e * k, R + sin(b) * R * 0.8],
        [x + cos(a) * R * 0.8, y + e * k, R + sin(a) * R * 0.8],
        m.iron,
      );
      if (i % 2)
        s.tri(
          [x, y + e * k, R],
          [x + cos(a) * R, y + e * k, R + sin(a) * R],
          [x + cos(a + 0.1) * R, y + e * k, R + sin(a + 0.1) * R],
          c,
        );
    }
  }
  for (const e of [-0.45, 0.4])
    s.quad(
      [x + 0.9 * k, y + e * k, 0.75 * k],
      [x + 2.2 * k, y + e * k, 0.1],
      [x + 2.2 * k, y + (e + 0.06) * k, 0.16],
      [x + 0.9 * k, y + (e + 0.06) * k, 0.82 * k],
      c,
    );
  s.release(h);
}
