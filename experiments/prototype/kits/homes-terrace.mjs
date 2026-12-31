// Rows of houses about 1840 to 1904, two to six to a plot. The style fixes the building line and the depth, so two
// plots of one style make one unbroken row; everything else is rolled.
import * as P from './homes-parts.mjs';
import * as Y from './homes-yard.mjs';
import { paved, cope } from './homes-more.mjs';
import { note, drop } from './years.mjs';
const { HEX } = P;
// set: distance from the street. deep: front to back. mix: chance that the row was built in two goes. colour: one wall
// for all, each its own, or some painted over. back: what stands behind.
export const TERRACES = {
  plain: {
    odds: 3,
    built: [1848, 1903],
    wall: 'brick',
    hex: HEX.brick,
    roof: HEX.slate,
    floors: [2, 2, 2, 3],
    set: 0.95,
    deep: 8,
    pitch: [0.6, 0.75],
    glaze: ['two', 'six', 'one'],
    head: ['arch', 'flat', 'flat'],
    headHex: [0xb08a68, 0xcfc6b2, 0x9c6a50, 0xbcae94],
    colour: 'some',
    passage: 0.5,
    cope: 0.3,
    back: ['pairs', 'lean', 'lean'],
    hood: 0.3,
    tough: 1,
    care: 0.45,
  },
  company: {
    odds: 2.2,
    built: [1850, 1900],
    wall: 'brick',
    hex: [0x7d4a3c, 0x744438, 0x86503f, 0x6e4a3e],
    roof: HEX.slate,
    floors: [2, 2, 1.5],
    set: 0.95,
    deep: 7.4,
    pitch: [0.62, 0.7],
    glaze: ['two', 'one'],
    head: ['flat'],
    headHex: [0xb09468, 0xbcae94],
    colour: 'one',
    passage: 0.3,
    cope: 0,
    back: ['lean', 'none'],
    court: 0.75,
    tough: 1,
    care: 0.3,
  },
  bay: {
    odds: 2.2,
    built: [1880, 1904],
    wall: 'brick',
    hex: [...HEX.brick, 0xa05a44, ...HEX.buff],
    roof: HEX.slate,
    floors: [2, 2, 2.5],
    set: 3.3,
    deep: 8.4,
    pitch: [0.7, 0.85],
    glaze: ['one', 'two'],
    head: ['flat', 'arch'],
    headHex: [0xd6ceb8, 0xcfc6b2],
    colour: 'one',
    bay: 1,
    band: 1,
    cope: 0.5,
    back: ['pairs'],
    porch: 0.5,
    tough: 1,
    care: 0.75,
  },
  timber: {
    odds: 1.6,
    built: [1840, 1896],
    wall: 'clap',
    hex: HEX.paint,
    roof: [...HEX.slate, ...HEX.shingle],
    floors: [2, 1.5, 2, 2.5],
    set: 1.25,
    deep: 7.6,
    pitch: [0.75, 0.95],
    glaze: ['six', 'two'],
    frame: 1,
    colour: 'each',
    mix: 0.5,
    back: ['lean', 'pairs'],
    hood: 0.75,
    shut: 0.35,
    corner: 1,
    tough: 0.65,
    care: 0.5,
  },
  stone: {
    odds: 1.4,
    built: [1815, 1885],
    wall: 'stone',
    hex: HEX.stone,
    roof: [...HEX.flag, ...HEX.slate],
    floors: [2, 1.5, 2],
    set: 0.95,
    deep: 7.4,
    pitch: [0.75, 0.95],
    glaze: ['six', 'case', 'two'],
    head: ['flat'],
    headHex: [0xb8ae98, 0xa49c88],
    stack: 'stone',
    plinth: 'stone',
    colour: 'one',
    mix: 0.4,
    cope: 0.4,
    back: ['lean', 'none'],
    hood: 0.15,
    passage: 0.3,
    tough: 1.25,
    care: 0.45,
  },
  stucco: {
    odds: 1.2,
    built: [1822, 1876],
    wall: 'plain',
    hex: HEX.render,
    roof: HEX.slate,
    floors: [2, 3, 3],
    set: 1.45,
    deep: 8.4,
    pitch: [0.55, 0.65],
    glaze: ['six', 'six', 'two'],
    head: ['hood', 'none'],
    colour: 'each',
    plinth: 'plain',
    plinthHex: 0x4c4a46,
    corn: 1,
    fan: 1,
    cope: 0.5,
    back: ['pairs', 'lean'],
    shut: 0.15,
    tough: 0.9,
    care: 0.7,
  },
  gabled: {
    odds: 1.2,
    built: [1864, 1904],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: [...HEX.tile, ...HEX.slate],
    floors: [2],
    set: 2.9,
    deep: 8,
    pitch: [0.85, 1.05],
    glaze: ['lat', 'case', 'two'],
    head: ['flat'],
    headHex: [0xcfc6b2, 0xd6ceb8],
    gables: 1,
    colour: 'one',
    mirror: 1,
    back: ['pairs', 'lean'],
    hood: 0.6,
    tough: 1,
    care: 0.75,
  },
  veranda: {
    odds: 0.8,
    built: [1868, 1904],
    wall: 'clap',
    hex: [...HEX.paint, 0x8c5a48],
    roof: [0x6a6e6c, 0x7a5244, ...HEX.shingle],
    floors: [2],
    set: 2.5,
    deep: 7.4,
    pitch: [0.7, 0.85],
    glaze: ['two', 'six'],
    frame: 1,
    colour: 'each',
    veranda: 1,
    corner: 1,
    back: ['lean'],
    tough: 0.6,
    care: 0.5,
  },
};
// The builder leaves walls, paths, privies and a floor to the yard. The rest is up to whoever moves in, house by house.
const WHEN = {
  front: [0, 0],
  side: [0, 0],
  hedge: [0.1, 0.8],
  shed: [3, 13],
  beds: [0.3, 3.5],
  flowers: [0.6, 5],
  bush: [1, 7],
  tree: [1.5, 9],
  washing: [0.05, 0.6],
  butt: [0.4, 5],
  logs: [0.3, 4],
  barrel: [0.5, 6],
  hens: [1, 6],
};
export const inRow = W => Math.max(2, Math.round(W / 4.9)); // the same count raise.mjs and the record use
export function terrace(s, r, W, D, st) {
  const name = P.pick(r, TERRACES, st, W),
    S = TERRACES[name];
  P.settle(st, S.tough, S.care);
  if (s.info) s.info.name = name;
  const m = P.paints(s, r, st, {
      wall: S.wall,
      hex: r.pick(S.hex),
      roof: r.pick(S.roof),
      plinth: S.plinth,
      plinthHex: S.plinthHex ?? (S.plinth === 'stone' ? 0x8c8474 : undefined),
    }),
    y = Y.yard(s, r, st, {
      when: S.wall === 'clap' ? { ...WHEN, side: [0.3, 3.5], rough: [0.05, 0.4] } : WHEN,
      span: { hedge: 9, tree: 12 },
    }),
    n = inRow(W),
    w = W / n,
    G = r.fork(),
    E = r.fork(),
    gone = st.empty > 0;
  if (S.stack) m.stack = m.M('stone', 0x8c8474);
  m.side =
    S.wall === 'clap' ? m.wall : S.wall === 'stone' ? m.wall : m.M('brick', r.pick([0x7e5444, 0x84604c, 0x744a3c]));
  // Decided once for the row.
  const fl = r.pick(S.floors),
    fh = r.range(2.6, 2.85),
    g = r.pick([0.2, 0.35, 0.35]),
    full = Math.floor(fl),
    half = fl % 1 > 0 && full === 1,
    attic = fl === 2.5,
    y0 = S.set,
    d = Math.min(S.deep, D * 0.36),
    y1 = y0 + d,
    tall = half ? g + 3.45 : g + full * fh + 0.1,
    rise = (d / 2) * r.range(...S.pitch),
    pairs = S.mirror || r.chance(0.6),
    turned = r.chance(0.5) ? 1 : 0,
    flip = i => (pairs ? (i + turned) % 2 : turned);
  const ww = r.range(0.95, 1.2),
    wh = Math.min(1.55, fh - 1.05),
    sill = 0.85,
    triple = w > 5.2 && !S.bay && r.chance(0.4),
    head = S.head && r.pick(S.head),
    headM = S.headHex && m.M('plain', r.pick(S.headHex)),
    o = {
      glaze: r.pick(S.glaze),
      frame: S.frame,
      head: head === 'none' ? 0 : head,
      headM,
      rev: S.wall === 'clap' ? m.trim : m.wall,
      t: S.frame ? 0.06 : 0.15,
      sillM: S.wall === 'stone' ? m.stone : undefined,
    };
  const hood = r.chance(S.hood || 0),
    porch = r.chance(S.porch || 0),
    shut = r.chance(S.shut || 0),
    tunnel = n > 3 && r.chance(S.passage || 0) ? r.int(1, n - 2) : -1,
    tunnel2 = tunnel >= 0 && n > 5 ? 0 : -1,
    bay2 = S.bay && !attic && r.chance(0.45),
    back = r.pick(S.back),
    court = r.chance(S.court || 0),
    coped = r.chance(S.cope || 0),
    B = [[0, y0, W, y1]];
  // Runs of houses under one roof. A row built in two goes changes height, roof and sometimes wall part of the way
  // along; now and then one house has been roofed again.
  const L = Array.from({ length: n }, () => ({ z: tall, roof: m.roof, wall: m.wall })),
    cut = r.chance(S.mix || 0) ? r.int(1, n - 1) : 0,
    low = r.pick([-0.45, 0.4, -0.3]),
    roof2 = m.M('shingle', r.pick(S.roof), { dry: Math.min(1, st.ruin || 0) }),
    wall2 = m.M(S.wall, r.pick(S.hex));
  if (cut) for (let i = 0; i < cut; i++) Object.assign(L[i], { z: tall + low, roof: roof2, wall: wall2 });
  const again = r.chance(0.2) ? r.int(0, n - 1) : -1;
  if (again >= 0)
    L[again].roof = m.M('shingle', r.pick([...HEX.slate, ...HEX.tile]), { dry: Math.min(1, st.ruin || 0) });
  const some = r.pick([0xd8d0bc, 0xcbb898, 0xb8a894, 0xd6c3a2]);
  for (let i = 0; i < n; i++) {
    const a = r(),
      hex = r.pick(S.hex);
    if (S.colour === 'each') L[i].wall = m.M(S.wall, hex);
    else if (S.colour === 'some' && a < 0.16) L[i].wall = m.M('brick', some);
  }
  if (S.veranda && r.chance(0.6)) {
    const t = m.M('corr', r.pick([0x6a6e6c, 0x7a5244]));
    for (const q of L) q.roof = t;
  }
  const runs = [];
  for (let i = 0; i < n; i++) {
    const p = runs.at(-1);
    if (p && L[p.a].z === L[i].z && L[p.a].roof === L[i].roof) p.b = i + 1;
    else runs.push({ a: i, b: i + 1 });
  }
  const doors = [];
  let top = 0;
  for (let i = 0; i < n; i++) {
    const { z, wall } = L[i],
      x0 = i * w,
      x1 = x0 + w,
      f = flip(i),
      fx = u => (f ? w - u : u),
      du = fx(0.98),
      dx = x0 + du,
      own = {
        ...m,
        wall,
        door: m.M('plain', S.colour === 'one' && !S.bay && i ? E.pick(HEX.door) : r.pick(HEX.door)),
        trim: S.colour === 'each' && r.chance(0.4) ? m.M('plain', r.pick(HEX.trim)) : m.trim,
      };
    own.sash = own.trim;
    doors.push(dx);
    const wide = S.bay ? 2.3 : ww,
      mid = S.bay ? w - 0.3 - wide / 2 : (1.55 + w - 0.25) / 2 + (i === tunnel || i === tunnel2 ? -0.42 : 0),
      Ho = [],
      hole = (u, hw, v0, h, x) => Ho.push({ u0: fx(u) - hw / 2, u1: fx(u) + hw / 2, v0, v1: v0 + h, o: x }),
      sh = shut ? { shut: (m.shutM ||= m.M('plain', r.pick(HEX.dark))) } : undefined;
    Ho.push({
      u0: du - 0.46,
      u1: du + 0.46,
      v0: g,
      v1: g + (S.fan || S.bay ? 2.42 : 2.08),
      door: 1,
      o: { fan: S.fan || S.bay },
    });
    if (i === tunnel || i === tunnel2) {
      const c = fx(w - 0.75);
      Ho.push({ u0: c - 0.52, u1: c + 0.52, v0: g, v1: g + 2.2, door: 1, o: { door: m.dark, k: 0, steps: 0, t: 0.3 } });
    }
    if (!S.bay) hole(mid, w < 4.7 && i === tunnel ? 0.9 : Math.min(ww * 1.12, 1.35), g + sill, wh, sh);
    const ups = triple ? [0.98, w / 2 + 0.08, w - 0.82] : S.bay ? [0.98, w - 0.3 - wide / 2] : [0.98, mid];
    for (let k = 1; k < full; k++)
      for (const u of ups) {
        if (bay2 && u > 1) continue;
        const h = k === full - 1 && full === 3 ? wh * 0.8 : wh;
        hole(u, u < 1 ? ww * 0.9 : ww, g + k * fh + sill - 0.05, h, sh);
      }
    // half-storey windows right under the eaves
    if (half) hole(mid, ww * 0.95, g + 2.55, Math.min(0.8, z - g - 2.65), { head: 0 });
    const Bk = [],
      wbk = 0.9;
    if (back !== 'lean') {
      if (back === 'none')
        Bk.push({
          u0: w - du - 0.45,
          u1: w - du + 0.45,
          v0: g,
          v1: g + 2,
          door: 1,
          o: { door: (m.back ||= m.M('plain', 0x5a4a3c)) },
        });
      const u = w - fx(back === 'none' ? w - 1.5 : w - 1.2);
      if (back === 'none' || back === 'pairs') Bk.push({ u0: u - 0.5, u1: u + 0.5, v0: g + sill, v1: g + sill + 1.1 });
    }
    for (let k = 1; k < full; k++)
      for (const u of back === 'pairs' ? [w - 1.2] : [1.2, w - 1.2]) {
        const c = w - fx(u);
        Bk.push({ u0: c - wbk / 2, u1: c + wbk / 2, v0: g + k * fh + sill, v1: g + k * fh + sill + 1.1 });
      }
    // End walls get windows only where they are known to be open to the air.
    const end = (i === 0 && st.first === true && !st.mid) || (i === n - 1 && st.mid === false && st.first === false),
      eu = i ? d * 0.3 : d * 0.7,
      side = end
        ? Array.from({ length: full }, (_, k) => ({
            u0: eu - 0.42,
            u1: eu + 0.42,
            v0: g + k * fh + sill,
            v1: g + k * fh + sill + 1.1,
          }))
        : [],
      skip = [];
    if (i < n - 1 && L[i + 1].z >= z) skip.push(1);
    if (i > 0 && L[i - 1].z >= z) skip.push(3);
    const F = P.block(s, own, r, st, {
      x0,
      y0,
      x1,
      y1,
      z1: z,
      g,
      wall,
      walls: [
        wall,
        m.side === m.wall ? wall : m.side,
        m.side === m.wall ? wall : m.side,
        m.side === m.wall ? wall : m.side,
      ],
      skip,
      holes: [Ho, i ? side : [], Bk, i ? [] : side],
      o,
      d: { frame: S.frame, steps: 1 },
    });
    if (S.corner && (S.colour === 'each' || i === 0)) P.flat(F[0], 0, 0.13, g, z, 0.03, own.trim);
    if (S.corner && i === n - 1) P.flat(F[0], w - 0.13, w, g, z, 0.03, own.trim);
    if (S.band) for (let k = 1; k < full; k++) P.ledge(F[0], 0, w, g + k * fh - 0.12, g + k * fh + 0.06, 0.05, m.trim);
    if (S.corn) {
      P.ledge(F[0], 0, w, z - 0.42, z - 0.1, 0.2, own.trim, 1);
      P.ledge(F[0], 0, w, g + fh - 0.1, g + fh + 0.06, 0.06, own.trim);
    }
    if (S.bay) {
      const f1 = [g + 0.7, 1.75],
        floors = [f1],
        zt = bay2 ? z - 0.35 : g + fh - 0.05;
      if (bay2) floors.push([g + fh + 0.8, 1.5]);
      P.bay(s, own, r, st, x0 + fx(mid), y0, wide, g, zt, floors, {
        d: 0.8,
        k: 0.5,
        glaze: 'two',
        wall: wall,
        band: bay2 ? [g + fh - 0.1] : [],
        rise: bay2 ? 0.35 : 0.65,
      });
    }
    if (attic) {
      const kind = i % 2 && !pairs ? 'gable' : (m.dk ||= r.pick(['gable', 'shed', 'gable'])),
        sl = rise / (d / 2);
      P.dormer(
        s,
        own,
        r,
        st,
        x0 + w / 2,
        y0 + 1,
        z + sl * 0.75,
        1.35,
        1.2,
        Math.min(d / 2 - 1.05, m.dk === 'gable' ? 2 / sl : 1.35 / sl),
        0,
        { kind: m.dk, o: { glaze: o.glaze, frame: 0, head: 0 }, wall: m.trim, cheek: own.roof ?? m.roof },
      );
      void kind;
    }
    if (S.gables && (n % 2 ? true : i % 2 === 0)) {
      const one = n % 2 || w > 5.4,
        cw = one ? w * 0.56 : w * 1.02,
        cx = one ? x0 + fx(w - 0.25 - w * 0.28) : x0 + w,
        cr = Math.min((cw / 2) * 1.05, rise * 0.97),
        list = one ? (n % 2 ? [cx] : [cx, x1 + w - (cx - x0)]) : [cx];
      for (const c of list) {
        P.gable(s, m, c - cw / 2, y0 - 0.02, c + cw / 2, y0 + d * 0.5, z, cr, 'y', {
          ends: [0.32, 0],
          eave: 0.2,
          gables: [1, 0],
          barge: 0.2,
          bare: [1],
          wall,
        });
        P.attic(
          P.faces(s, c - cw / 2, y0 - 0.02, c + cw / 2, y1)[0],
          m,
          r,
          cw / 2,
          z + 0.15,
          0.8,
          Math.min(1, cr * 0.42),
        );
      }
    }
    s.lamp(dx, y0 - 0.5, g + 2, 1.1, [1, 0.66, 0.34], 6);
  }
  // Roofs, party walls and stacks. Rows built in mirrored pairs share a stack at every other wall.
  for (const { a, b } of runs) {
    const { z, roof } = L[a];
    P.gable(s, m, a * w, y0, b * w, y1, z, rise, 'x', {
      eave: S.wall === 'clap' ? 0.3 : 0.2,
      ends: [0, 0],
      roof,
      wall: m.side,
      walls: S.wall === 'clap' ? [L[a].wall, L[b - 1].wall] : 0,
      edge: S.frame ? m.trim : m.wood,
      barge: 0,
    });
    if (coped) for (const i of [a, b]) cope(s, P.clamp(i * w, 0.17, W - 0.17), y0, y1, z, rise, m.stone, m.side);
    top = Math.max(top, z + rise);
  }
  const zc = top + r.range(0.65, 1),
    shared = pairs,
    big = r.int(2, 3);
  for (let i = 0; i <= n; i++) {
    const wantL = i < n && (shared ? flip(i) === 1 && (i === 0 || flip(i - 1) === 0) : turned === 1),
      wantR = i > 0 && (shared ? flip(i - 1) === 0 && !wantL : turned === 0);
    if (!wantL && !wantR) continue;
    const x = P.clamp(i * w, 0.36, W - 0.36),
      zb = Math.min(L[Math.min(i, n - 1)].z, L[Math.max(0, i - 1)].z);
    P.chimney(
      s,
      m,
      r,
      x,
      (y0 + y1) / 2 + (shared ? 0 : -0.6),
      zb + rise * 0.5,
      zc,
      shared && i > 0 && i < n ? big + 1 : big,
      'y',
      {},
    );
  }
  // Over the doors.
  if (S.veranda)
    for (const { a, b } of runs)
      P.porch(s, m, r, st, 'veranda', 0, y0, g, {
        x0: a * w + 0.05,
        x1: b * w - 0.05,
        d: 1.6,
        roof: L[a].roof,
        lace: r.chance(0.5),
      });
  else if (hood || porch)
    for (let i = 0; i < n; i++) {
      const beside = pairs && i < n - 1 && flip(i) === 1 && flip(i + 1) === 0;
      if (beside) {
        P.porch(s, m, r, st, 'flat', (i + 1) * w, y0, g + (S.bay || S.fan ? 0.35 : 0), { w: 3.1 });
        i++;
      } else
        P.porch(s, m, r, st, 'flat', P.clamp(doors[i], 0.85, W - 0.85), y0, g + (S.bay || S.fan ? 0.35 : 0), {
          w: 1.5,
        });
    }
  front(s, m, y, G.fork(), st, { W, S, n, w, y0, doors, g });
  behind(s, m, y, G.fork(), st, { W, D, S, n, w, y0, y1, g, flip, pairs, back, court, tunnel, B, o, tall, gone });
  for (let i = 0; i < n; i += 2)
    Y.toLet(
      s,
      y,
      i * w + w / 2,
      S.veranda ? 0.5 : S.bay || S.gables ? 1.1 : y0 - 0.06,
      S.veranda || S.bay || S.gables ? 0 : g + 2.55,
      { wall: !(S.veranda || S.bay || S.gables), w: 0.65, h: 0.7 },
    );
  st.walls = runs.map(({ a, b }, i) => ({
    box: [a * w, y0, b * w, y1],
    z: L[a].z,
    axis: 'x',
    rise,
    wall: S.wall,
    mat: L[a].wall,
    kit: 'terrace',
    key: i,
    much: 0.5,
    slim: 0.5,
    /* the end wall stands on the edge of the plot */ sides: [
      ...(y0 >= 2 && !S.veranda ? [0] : []),
      ...(b === n && st.mid === false && st.first === false ? [1] : []),
      2,
      ...(!a && st.first === true && !st.mid ? [3] : []),
    ],
  }));
  Y.bare(s, y, W, D, { from: y0 < 2 ? y1 : 0 });
  Y.leavings(
    s,
    y,
    W,
    D,
    (x, v, R) => {
      const u = x - Math.floor(x / w) * w;
      return (
        u > R + 0.15 && u < w - R - 0.15 && !B.some(b => x > b[0] - R && x < b[2] + R && v > b[1] - R && v < b[3] + R)
      );
    },
    {
      from: Math.max(...B.filter(b => b[2] - b[0] > 1.8 && b[1] < D * 0.6).map(b => b[3])) + 0.9,
      brick: S.wall === 'brick' ? S.hex[0] : undefined,
    },
  );
  Y.neglect(s, y, W, D, B);
  return zc;
}
// Between the door and the street: flags, or a strip of garden with a low wall.
function front(s, m, y, r, st, k) {
  const { W, S, n, w, y0, doors } = k;
  if (y0 < 2) {
    Y.sheet(
      s,
      0,
      0,
      W,
      y0 + 0.1,
      0.02,
      paved(s, r.pick(S.wall === 'clap' ? ['planks', 'gravel', 'brick'] : ['flags', 'flags', 'brick', 'setts']), {
        age: st.age,
      }),
    );
    if (r.chance(0.4) && !st.wild)
      for (let i = 0; i < n; i++)
        if (r.chance(0.35)) {
          const x = doors[i] + (doors[i] - i * w > w / 2 ? -1 : 1) * 0.85,
            q = note(s);
          s.box(x - 0.22, y0 - 0.34, 0.02, x + 0.22, y0 - 0.02, 0.4, m.pot);
          Y.bush(s, y, x, y0 - 0.22, 0.35, undefined, { when: [0, 0] });
          if (y.T.y < y.T.when([0.6, 7], 'pot', i)) drop(s, q);
        }
    return;
  }
  Y.sheet(s, 0, 0, W, y0 + 0.1, 0.02, y.grass);
  const kind = r.pick(S.veranda ? ['pale', 'pale', 'none'] : ['brick', 'iron', 'brick', 'hedge']),
    h = { brick: 0.75, iron: 1, pale: 0.9, hedge: 0.9 }[kind],
    path = r.chance(0.5) ? paved(s, 'brick') : paved(s, 'flags'),
    edge = S.veranda ? y0 - 1.6 : y0;
  for (let i = 0; i < n; i++) {
    const x0 = i * w,
      x1 = x0 + w,
      x = doors[i];
    Y.sheet(s, x - 0.5, 0, x + 0.5, edge, 0.04, path);
    if (kind !== 'none') Y.fence(s, y, kind, [x0, 0.05], [x1, 0.05], { h, gap: [x - x0 - 0.48, x - x0 + 0.48] });
    if (i && !S.veranda)
      Y.fence(
        s,
        y,
        kind === 'none' ? 'pale' : kind === 'hedge' ? 'hedge' : kind === 'brick' ? 'brick' : kind,
        [kind === 'hedge' ? x0 - 0.35 : x0 - 0.1, 0.4],
        [x0, y0 - 0.05],
        { h: h * 0.9 },
      );
    const l = x - x0 > w / 2,
      a = l ? x0 + 0.4 : x + 0.7,
      b = l ? x - 0.7 : x1 - 0.4,
      what = r.pick(['flowers', 'flowers', 'bush', 'none']);
    if (S.veranda) continue;
    if (what === 'flowers') Y.flowers(s, y, a, 0.5, b, 1.3, 0.7);
    else if (what === 'bush') {
      Y.bush(s, y, a + 0.6, 1, 0.9);
      Y.bush(s, y, b - 0.6, 1.1, 0.8);
    }
  }
}
// Behind: sculleries, then either a yard to each house with its own privy, or one shared court.
function behind(s, m, y, r, st, k) {
  const { W, D, S, n, w, y1, g, flip, pairs, back, court, B, o, gone } = k,
    ground = r.pick(court ? ['cinder', 'cinder', 'earth'] : ['brick', 'flags', 'cinder', 'earth']),
    floor = paved(s, ground, { age: Math.max(0.3, st.age) }),
    scull = { ...o, shut: 0, head: 0, glaze: 'case' },
    bdoor = (m.back ||= m.M('plain', 0x5a4a3c)),
    extra = r.pick([0, 0.4, 0.8]);
  let yb = y1,
    ey = 0;
  if (back === 'lean') {
    ey = Math.min(2.6, D * 0.1);
    const H = [];
    for (let i = 0; i < n; i++) {
      const c = W - i * w - w,
        f = flip(i),
        u = f ? 1 : w - 1,
        q = f ? w - 1.2 : 1.2;
      H.push(
        { u0: c + u - 0.42, u1: c + u + 0.42, v0: g, v1: g + 1.88, door: 1, o: { door: bdoor, k: 2, steps: 1 } },
        { u0: c + q - 0.45, u1: c + q + 0.45, v0: g + 0.85, v1: g + 1.65 },
      );
    }
    P.lean(s, { ...m, wall: m.side }, r, st, 0, y1 - 0.02, W, y1 + ey, g + 2.05, 0.85, 2, {
      g,
      wall: m.side,
      roof: S.wall === 'clap' && r.chance(0.5) ? m.M('corr', 0x6c6a66) : m.roof,
      holes: [[], [], H, []],
      o: scull,
      d: { frame: 0 },
    });
    yb = y1 + ey;
    B.push([0, y1, W, yb]);
  }
  if (back === 'pairs') {
    ey = Math.min(3.6, D * 0.14) + extra * 0.5;
    const ew = 1.95,
      zz = g + 2.35 + (k.tall > g + 5 && r.chance(0.5) ? 1.9 : 0);
    for (let i = 0; i < n; i++) {
      const right = flip(i) === 0;
      let a = right ? i * w + w - ew : i * w,
        b = a + ew,
        two = 0;
      if (pairs && right && i < n - 1) {
        b += ew;
        two = 1;
      }
      const q = [
          { u0: ey * 0.3, u1: ey * 0.3 + 0.84, v0: g, v1: g + 1.95, door: 1, o: { door: bdoor, k: 2 } },
          { u0: ey * 0.3 + 1.4, u1: Math.min(ey - 0.25, ey * 0.3 + 2.2), v0: g + 0.9, v1: g + 1.8 },
        ],
        p = q.map(h => ({ ...h, u0: ey - h.u1, u1: ey - h.u0 })),
        bw = b - a,
        bk = Array.from({ length: two + 1 }, (_, j) => (bw * (j + 0.5)) / (two + 1)).map(u => ({
          u0: u - 0.4,
          u1: u + 0.4,
          v0: zz - 1.35,
          v1: zz - 0.45,
        }));
      P.block(s, { ...m, wall: m.side }, r, st, {
        x0: a,
        y0: y1 - 0.2,
        x1: b,
        y1: y1 + ey,
        z1: zz,
        g,
        wall: m.side,
        skip: [0],
        holes: [[], two || !right ? q : [], bk, two || right ? p : []],
        o: scull,
        d: { frame: 0, steps: 1 },
      });
      P.gable(s, m, a, y1 - (zz > g + 3 ? 0.6 : 0), b, y1 + ey, zz, (bw / 2) * (two ? 0.55 : 0.8), 'y', {
        ends: [0, 0.12],
        eave: 0.12,
        gables: [0, 1],
        bare: [0],
        wall: m.side,
        edge: m.wood,
      });
      if (two || r.chance(0.4))
        P.chimney(s, m, r, (a + b) / 2, y1 + ey - 0.34, zz, zz + (bw / 2) * (two ? 0.55 : 0.8) + 0.7, two + 1, 'x', {
          pot: 0.3,
        });
      B.push([a, y1, b, y1 + ey]);
      if (two) i++;
    }
    yb = y1 + ey;
  }
  const mend = [paved(s, 'brick', { age: 0.3 }), paved(s, 'cinder')],
    L = D - yb,
    div =
      S.wall === 'clap'
        ? r.pick(['board', 'board', 'pale'])
        : S.wall === 'stone'
          ? 'stone'
          : r.pick(['brick', 'brick', 'board']),
    dh = { board: 1.5, pale: 1, brick: 1.55, stone: 1.35 }[div],
    outer = div === 'stone' ? 0.37 : 0.24,
    hw = s.material({
      type: S.wall === 'clap' ? 'wood' : 'brick',
      c: P.srgb(S.wall === 'clap' ? 0x6e6152 : 0x7a5244),
      age: st.age,
      old: st.old,
    }),
    slate = s.material({ type: 'shingle', c: P.srgb(0x565a60), age: st.age });
  Y.sheet(s, 0, y1, W, D, 0.02, y.grass);
  Y.fence(s, y, div, [0.02, y1 + 0.1], [0.02, D - 0.1], { h: dh });
  Y.fence(s, y, div, [W - outer, y1 + 0.1], [W, D - 0.1], { h: dh });
  if (court) {
    Y.sheet(s, 0.2, y1, W - 0.2, D - 0.2, 0.03, floor);
    const gate = W * r.range(0.3, 0.7);
    Y.fence(s, y, div, [0.1, D - outer - 0.06], [W - 0.1, D], { h: dh, gap: [gate - 1.2, gate + 1.2], gate: 0 });
    const N = Math.ceil(n * 0.75),
      pw = 1.15,
      x = r.chance(0.5) ? 0.4 : W - 0.4 - pw * N,
      py = D - outer - 1.75;
    for (let i = 0; i < N; i++)
      if (Math.abs(x + pw * (i + 0.5) - gate) > 1.9)
        Y.hut(s, y, x + i * pw, py, x + (i + 1) * pw, py + 1.4, 2.2, 2, { wall: hw, roof: slate, door: 0 });
    B.push([x, py, x + N * pw, py + 1.4]);
    const ax = x < 1 ? W - 3 : 0.5;
    if (Math.abs(ax + 1.2 - gate) > 2.4) {
      Y.fence(s, y, 'brick', [ax, py - 0.2], [ax + 2.4, py + 0.03], { h: 0.9 });
      Y.sheet(s, ax, py, ax + 2.4, D - outer - 0.1, 0.4, m.dark);
    }
    const pu = W * r.range(0.35, 0.65),
      pv = yb + L * 0.3;
    s.box(pu - 0.13, pv - 0.13, 0, pu + 0.13, pv + 0.13, 1.4, y.wood);
    s.quad(
      [pu - 0.03, pv + 0.1, 1.2],
      [pu + 0.03, pv + 0.1, 1.2],
      [pu + 0.03, pv + 0.6, 0.7],
      [pu - 0.03, pv + 0.6, 0.7],
      y.iron,
    );
    s.box(pu - 0.4, pv - 0.85, 0, pu + 0.4, pv - 0.2, 0.4, m.stone, 0, m.dark);
    const ly = yb + L * 0.52;
    for (let j = 0; j < 2; j++)
      if (!gone) Y.washing(s, y, 1 + (j * W) / 2, ly + j * 0.9, W / 2 - 0.6 + (j * W) / 2, ly + j * 0.9);
    for (let i = 0; i < n; i++) {
      if (r.chance(0.4)) Y.butt(s, y, P.clamp(i * w + w / 2, 0.6, W - 0.6), yb + 0.42);
      if (r.chance(0.25)) Y.logs(s, y, i * w + 0.5, yb + 0.1, i * w + 1.7, yb + 0.55, 0.7);
      if (y.T.odds('coal', i) < 0.4) Y.coal(s, y, i * w + w * 0.5 + 1.15, yb + 0.5);
    }
    Y.patched(s, y, 1, yb + 1.2, W - 1, D - 3, 0.0304, [paved(s, 'brick'), paved(s, 'cinder')], { when: [3, 14] });
    return;
  }
  const paveTo = L > 8 ? yb + r.range(3, 4.4) : D - 0.2,
    grow = r.pick(['beds', 'beds', 'lawn']);
  Y.sheet(s, 0.2, y1, W - 0.2, paveTo, 0.03, floor);
  const py = D - outer - 1.62;
  for (let i = 0; i < n; i++) {
    const x0 = i * w,
      x1 = x0 + w,
      f = flip(i),
      pr = f ? x0 + 0.3 : x1 - 1.4,
      gx = f ? w - 0.85 : 0.85,
      a = x0 + 0.35,
      b = x1 - 0.3;
    if (i)
      Y.fence(s, y, div, [x0 - (div === 'stone' ? 0.18 : 0.1), yb + 0.02], [x0, D - outer - 0.1], { h: dh * 0.94 });
    Y.fence(s, y, div, [x0 + 0.05, D - outer - 0.06], [x1 - 0.05, D], { h: dh, gap: [gx - 0.42, gx + 0.42] });
    Y.hut(s, y, pr, py, pr + 1.1, py + 1.45, 2.15, 2, { wall: hw, roof: slate, door: 0 });
    B.push([pr, py, pr + 1.1, py + 1.45]);
    if (paveTo < D - 1) {
      const px = f ? x1 - 1.3 : x0 + 0.4;
      Y.sheet(s, px, paveTo - 0.1, px + 0.85, D - outer, 0.035, y.path);
      const what = st.wild ? 'none' : r.chance(0.75) ? grow : r.pick(['beds', 'lawn', 'tree', 'hens']),
        bx0 = f ? a : px + 1,
        bx1 = f ? px - 0.15 : b;
      if (what === 'beds') Y.beds(s, y, bx0, paveTo + 0.2, bx1, py - 0.3);
      else if (what === 'tree') Y.tree(s, y, (a + b) / 2, (paveTo + py) / 2, r.range(3, 3.8), { n: 5 });
      else if (what === 'hens' && !gone) Y.hens(s, y, (a + b) / 2, (paveTo + py) / 2, 4);
    }
    const t = r();
    if (t < 0.4 && !gone) Y.washing(s, y, (a + b) / 2, yb + 0.9, (a + b) / 2, Math.min(py - 0.3, yb + 5.5));
    if (r.chance(0.35)) Y.butt(s, y, f ? x1 - 0.6 : x0 + 0.6, yb + (back === 'pairs' ? -ey + 0.45 : 0.45));
    if (r.chance(0.25)) Y.logs(s, y, a + 0.1, paveTo - 0.8, a + 1.3, paveTo - 0.3, 0.7);
    if (r.chance(0.2)) Y.barrel(s, y, f ? x1 - 1.4 : x0 + 1.4, paveTo - 0.7);
    if (py - paveTo > 2.6 && y.T.odds('yard tree', i) < 0.13) {
      const keep = y.r;
      y.r = y.T.dice('yard tree', i);
      const h = 5 + 2.4 * y.T.odds('how tall', i);
      Y.tree(s, y, (a + b) / 2, py - 1.3, h, {
        wide: Math.min(0.4, (w / 2 + 0.1) / h),
        base: 0.38,
        when: [3, 14],
        span: 24,
      });
      y.r = keep;
    } // one yard in eight or so has a tree
    if (y.T.odds('coal', i) < 0.55) Y.coal(s, y, f ? x0 + 0.85 : x1 - 0.85, Math.min(paveTo - 0.5, yb + 1.9));
    Y.patched(s, y, a, yb + 0.2, b, paveTo - 0.1, 0.0304, mend);
    if (w > 4.4 && D - paveTo > 3 && y.T.odds('hut', i) < 0.34) {
      const q = f ? pr + 1.25 : pr - 1.6;
      Y.hut(s, y, q, py + 0.1, q + 1.45, py + 1.45, 1.85, 2, { extra: 1, heart: 0, dw: 0.33, dh: 1.4 });
      B.push([q, py, q + 1.45, py + 1.45]);
    }
  }
}
