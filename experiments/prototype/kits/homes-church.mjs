// Churches and chapels, medieval to 1904, with their yards. lie 'in': the length runs back from the street. 'along': it
// runs beside the street, the churchyard in front.
import * as P from './homes-parts.mjs';
import * as Y from './homes-yard.mjs';
import {
  paved,
  cope,
  quoins,
  lancet,
  louvres,
  spire,
  piers,
  disc,
  clock,
  buttress,
  battlements,
} from './homes-more.mjs';
import { note, drop } from './years.mjs';
import { hypot } from '../core/sums.mjs';
const { HEX, clamp, flat, ledge, faces } = P;
// top: what stands over the tower or the front. win: window heads. aisle: chance of low aisles beside the nave.
export const CHURCHES = {
  old: {
    odds: 2.4,
    built: [1180, 1790],
    wall: 'stone',
    hex: HEX.stone,
    roof: [...HEX.flag, ...HEX.slate, HEX.tile[2]],
    lie: ['along', 'along', 'in'],
    tops: ['battle', 'battle', 'cap'],
    pitch: [0.75, 1],
    win: 'point',
    aisle: 0.55,
    chancel: 1,
    porch: 1,
    butt: 1,
    tall: 0.85,
    tough: 1.8,
    care: 0.5,
    graves: 1.3,
  },
  gothic: {
    odds: 2.2,
    built: [1832, 1904],
    wall: 'stone',
    hex: HEX.stone,
    roof: HEX.slate,
    lie: ['in', 'along', 'in'],
    tops: ['spire', 'spire', 'pyramid'],
    pitch: [1.05, 1.25],
    win: 'point',
    aisle: 0.65,
    chancel: 1,
    porch: 0.6,
    butt: 1,
    tall: 1.1,
    cope: 1,
    tough: 1.6,
    care: 0.8,
    graves: 1,
  },
  brick: {
    odds: 1.3,
    built: [1858, 1904],
    wall: 'brick',
    hex: HEX.brick,
    roof: [...HEX.slate, HEX.tile[1]],
    lie: ['in', 'along'],
    tops: ['cote', 'spire', 'pyramid', 'cote'],
    pitch: [1.1, 1.3],
    win: 'point',
    aisle: 0.4,
    chancel: 1,
    porch: 0.7,
    butt: 1,
    bands: 1,
    tall: 1,
    cope: 1,
    tough: 1.2,
    care: 0.7,
    graves: 0.5,
  },
  chapel: {
    odds: 1.5,
    built: [1800, 1904],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: HEX.slate,
    lie: ['in'],
    tops: ['front'],
    pitch: [0.6, 0.8],
    win: 'round',
    pilaster: 1,
    hall: 1,
    tall: 1,
    tough: 1.1,
    care: 0.75,
    graves: 0.25,
  },
  timber: {
    odds: 1.6,
    built: [1790, 1900],
    wall: 'clap',
    hex: [0xe6e2d6, 0xe2ddd0, 0xe6e2d6, 0xd8cca8],
    roof: [...HEX.shingle, ...HEX.slate],
    lie: ['in'],
    tops: ['steeple'],
    pitch: [0.75, 0.95],
    win: 'square',
    winB: ['square', 'point'],
    corner: 1,
    frame: 1,
    plinth: 'stone',
    tall: 0.95,
    tough: 0.75,
    care: 0.7,
    graves: 0.9,
  },
};
// The church is finished on the first day and the churchyard is a field. The wall follows, then yews that will outlive
// everybody, and a grave or two a year, from the gate back.
const WHEN = {
    front: [0.1, 1.6],
    side: [0.4, 4],
    hedge: [0.3, 2],
    rough: [0.05, 0.4],
    tree: [0.4, 6],
    conifer: [0.3, 5],
    flowers: [1, 6],
  },
  SPAN = { hedge: 14, tree: 32, conifer: 40 };
export function church(s, r, W, D, st) {
  const name = P.pick(r, CHURCHES, st, W),
    S = CHURCHES[name],
    given = st.built;
  P.settle(st, S.tough, S.care);
  if (s.info) s.info.name = name;
  const m = P.paints(s, r, st, {
      wall: S.wall,
      hex: r.pick(S.hex),
      roof: r.pick(S.roof),
      plinth: S.plinth ?? S.wall,
      plinthHex: S.wall === 'stone' ? 0x8c8474 : S.plinth === 'stone' ? 0x9c9484 : undefined,
    }),
    y = Y.yard(s, r, st, { lawn: 0x50683a, when: WHEN, span: SPAN }),
    G = r.fork(),
    flip = r.chance(0.5),
    lie = r.pick(S.lie),
    top = r.pick(S.tops),
    kind = S.winB ? r.pick(S.winB) : S.win,
    stone = S.wall === 'clap' ? m.trim : S.wall === 'stone' ? m.M('stone', 0xc0b6a0) : m.M('plain', 0xcfc6b2);
  void given;
  m.stain = m.M('glass', r.pick([0x34405c, 0x3c4a4a, 0x40384c]), { refl: 0.08, occ: st.occ ?? 1 });
  const band = S.bands && r.chance(0.75) ? m.M('brick', r.pick([0xc4b48c, 0x4c4648])) : 0;
  // The whole building is laid out along u, from the west front (u = 0) to the chancel, v across; `at` turns that into
  // the plot.
  const L0 = lie === 'in' ? D : W,
    nw = clamp(r.range(7.2, 9.2) * (S.tall > 1 ? 1.05 : 1), 6.5, (lie === 'in' ? W : D) * 0.32),
    tw = top === 'spire' || top === 'battle' || top === 'cap' || top === 'pyramid' ? r.range(4.2, 5.2) : 0,
    ch = S.chancel ? (r.range(5, 6.6) * L0) / (lie === 'in' ? 46 : 32) : 0,
    front = lie === 'in' ? Math.min(D * 0.2, r.range(6, 9)) : 2.4,
    back = lie === 'in' ? Math.max(5, D * 0.16) : 2.4,
    side = tw && r.chance(0.35) && W > 27 && lie === 'in',
    nl = Math.min(L0 - front - back - (side ? 0 : tw) - ch, lie === 'in' ? (S.hall ? 17 : 20) : 18),
    g = 0.3,
    h = r.range(5, 6) * S.tall,
    rise = (nw / 2) * r.range(...S.pitch),
    aisle = r.chance(S.aisle || 0) && (lie === 'in' ? W : D) > nw + 12 ? r.range(2.6, 3.2) : 0,
    B = [];
  const u0 = front,
    cross =
      lie === 'in'
        ? W / 2 + (W > 26 ? (flip ? 1 : -1) * Math.min(3, (W - nw - 2 * aisle) / 2 - 3) * r.range(0.3, 1) : 0)
        : clamp(D * r.range(0.5, 0.6), nw / 2 + aisle + 8, D - nw / 2 - aisle - 4),
    rot = lie === 'in' ? 0 : flip ? 3 : 1;
  const box = (a, b, c, d) =>
    lie === 'in'
      ? [cross + c, a, cross + d, b]
      : flip
        ? [a, cross + c, b, cross + d]
        : [W - b, cross + c, W - a, cross + d]; // u from a to b, v from c to d
  // Face numbers of a box: west end, south side, east end, north side.
  const N4 = lie === 'in' ? [0, 1, 2, 3] : flip ? [3, 0, 1, 2] : [1, 0, 3, 2],
    axis = lie === 'in' ? 'y' : 'x';
  void rot;
  const vessel = (a, b, hw, z, up, x = {}) => {
    const [x0, y0, x1, y1] = box(a, b, -hw, hw),
      F = P.block(s, m, r, st, {
        x0,
        y0,
        x1,
        y1,
        z1: z,
        g,
        skip: (x.skip || []).map(i => N4[i]),
        corner: S.corner ? m.trim : 0,
      });
    if (up) {
      const west = axis === 'y' ? 0 : flip ? 0 : 1,
        bare = x.bare ? [west] : [],
        c = S.cope && !x.plain;
      P.gable(s, m, x0, y0, x1, y1, z, up, axis, {
        eave: 0.25,
        ends: c ? [0, 0] : S.corner ? [0.25, 0.25] : [0.12, 0.12],
        edge: S.corner ? m.trim : m.wood,
        barge: S.corner ? 0.12 : 0,
        bare,
        gables: x.bare ? (west ? [1, 0] : [0, 1]) : undefined,
        sag: name === 'old' && r.chance(0.3) ? 0.15 : 0,
      });
      if (c)
        for (const e of x.bare ? [b - 0.17] : [a + 0.17, b - 0.17])
          if (axis === 'y') {
            s.push((x0 + x1) / 2, e, 0, 1);
            cope(s, 0, -hw, hw, z, up, stone, m.wall);
            s.pop();
          } else cope(s, flip ? e : W - e, y0, y1, z, up, stone, m.wall);
    }
    B.push([x0, y0, x1, y1]);
    return N4.map(i => F[i]);
  };
  const nz = g + h,
    n0 = u0 + (side ? 0 : tw),
    n1 = n0 + nl,
    bays = Math.max(3, Math.round(nl / r.range(3.3, 4))),
    wo = { kind, frame: S.wall === 'clap' ? m.trim : stone, glass: m.stain, bar: S.wall === 'clap' ? m.trim : stone },
    cotta = top === 'cote' || top === 'steeple' || top === 'front',
    nave = vessel(n0, n1, nw / 2, nz, rise, { skip: tw && !side ? [] : [] });
  // Aisles are lean-tos; the nave keeps a row of small windows above them.
  const sides = [1, 3],
    bw = nl / bays,
    high = aisle ? 1 : 0,
    wz = aisle ? nz - 1.7 : g + 1.6,
    wh = aisle ? 1.1 : h - 2.5,
    ww = S.pilaster || S.corner ? 1.15 : r.range(0.9, 1.5),
    pl = side ? (flip ? 1 : 3) : 0,
    southOnly =
      S.porch && r.chance(S.porch) && !(lie === 'in' && !side && !tw) ? (lie === 'in' ? (flip ? 3 : 1) : 1) : 0,
    pAt = 1;
  void high;
  for (const i of sides) {
    const f = nave[i],
      tow = side && i === pl;
    for (let k = 0; k < bays; k++) {
      const u = bw * (k + 0.5),
        far = (i === 1) === (lie === 'in' ? true : flip) ? k : bays - 1 - k;
      if (tow && far * bw < tw + 0.6) continue;
      if (southOnly === i && far === pAt && !aisle) continue;
      if (aisle) disc3(f, m, u, wz + 0.4, 0.42, wo);
      else
        lancet(f, m, u, wz, ww, wh, {
          ...wo,
          bars: ww > 1.2 ? 2 : S.corner ? 2 : 1,
          cross: S.corner || S.pilaster ? 3 : 0,
          seed: r(),
        });
    }
    if (!aisle && S.butt)
      for (let k = 0; k <= bays; k++) {
        const u = clamp(bw * k, 0.3, f.W - 0.3);
        buttress(f, u, nz - 1.2, 0.65, m.wall);
      }
    if (S.pilaster)
      for (let k = 0; k <= bays; k++) {
        const u = clamp(bw * k, 0.28, f.W - 0.28);
        ledge(f, u - 0.28, u + 0.28, 0, nz - 0.3, 0.12, m.wall);
      }
    if (band && !aisle) for (const v of [g + 1.2, wz + wh * 0.55]) flat(f, 0, f.W, v, v + 0.22, 0.015, band);
  }
  if (aisle)
    for (const i of sides) {
      if (side && i === pl) continue;
      const [x0, y0, x1, y1] =
          i === 1 ? box(n0, n1, nw / 2 - 0.02, nw / 2 + aisle) : box(n0, n1, -nw / 2 - aisle, -nw / 2 + 0.02),
        q =
          lie === 'in'
            ? i === 1
              ? [cross + nw / 2, n0, cross + nw / 2 + aisle, n1, 1]
              : [cross - nw / 2 - aisle, n0, cross - nw / 2, n1, 3]
            : i === 1
              ? [x0, cross - nw / 2 - aisle, x1, cross - nw / 2, 0]
              : [x0, cross + nw / 2, x1, cross + nw / 2 + aisle, 2],
        az = nz - 3.1,
        F = P.lean(s, m, r, st, q[0], q[1], q[2], q[3], az, 1.15, q[4], { g });
      void y0;
      void y1;
      B.push(q.slice(0, 4));
      const f = F[q[4]];
      for (let k = 0; k < bays; k++) {
        const u = bw * (k + 0.5),
          door = southOnly === i && k === (f.W > 0 ? pAt : 0);
        if (door) continue;
        lancet(f, m, u, g + 1, ww, az - 1.5, { ...wo, bars: ww > 1.2 ? 2 : 1, seed: r() });
      }
      for (let k = 0; k <= bays; k++) buttress(f, clamp(bw * k, 0.3, f.W - 0.3), az - 0.5, 0.55, m.wall);
      if (band) flat(f, 0, f.W, g + 0.7, g + 0.92, 0.015, band);
    }
  if (ch) {
    const cz = nz - r.range(1, 1.8),
      cw = nw / 2 - r.range(0.6, 1),
      F = vessel(n1 - 0.1, n1 + ch, cw, cz, Math.min(rise * 0.85, cw * S.pitch[1]), { skip: [0] });
    for (const i of sides)
      for (const t of ch > 5.4 ? [0.3, 0.72] : [0.5])
        lancet(F[i], m, F[i].W * t, g + 1.5, 0.85, cz - g - 2.4, { ...wo, seed: r() });
    lancet(F[2], m, cw, g + 1.8, Math.min(2.6, cw), cz - g - 0.9, { ...wo, bars: 3, seed: r() });
    if (S.butt) for (const i of [1, 2, 3]) for (const u of [0.3, F[i].W - 0.3]) buttress(F[i], u, cz - 1, 0.6, m.wall);
  } else {
    lancet(nave[2], m, nw / 2, g + 2.2, 1.2, h - 2.6, { ...wo, bars: 2, seed: r() });
  }
  // West front, tower, bells.
  const west = nave[0],
    doorway = (f, u, w, dh, o = {}) => {
      const k = kind === 'square' ? 'square' : kind;
      lancet(f, m, u, 0, w, dh, { kind: k, frame: wo.frame, edge: 0.28, glass: m.door, seed: 0.2 });
      flat(f, u - 0.04, u + 0.04, 0.1, dh * 0.8, 0.075, m.dark);
      for (const v of [0.6, 1.7]) flat(f, u - w * 0.42, u + w * 0.42, v, v + 0.1, 0.075, m.iron);
      for (let i = 0; i < 2; i++)
        ledge(f, u - w / 2 - 0.4, u + w / 2 + 0.4, 0, g - (i * g) / 2, 0.35 + i * 0.35, m.stone);
      if (o.lamp !== 0) {
        const p = f.at(u, 2.8, 1.2);
        s.lamp(p[0], p[1], p[2], 2.4, [1, 0.7, 0.4], 8);
      }
    };
  let zt = nz + rise + 0.5;
  if (tw) {
    const hw = tw / 2,
      th = nz + rise * r.range(0.85, 1.05) + (top === 'battle' || top === 'cap' ? 1.6 : 1.2),
      [x0, y0, x1, y1] = side
        ? flip
          ? box(n0 - 0.3, n0 - 0.3 + tw, nw / 2 - 0.1, nw / 2 - 0.1 + tw)
          : box(n0 - 0.3, n0 - 0.3 + tw, -nw / 2 + 0.1 - tw, -nw / 2 + 0.1)
        : box(u0, u0 + tw + 0.1, -hw, hw),
      F0 = P.block(s, m, r, st, { x0, y0, x1, y1, z1: th, g }),
      F = N4.map(i => F0[i]),
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2;
    B.push([x0, y0, x1, y1]);
    if (side) {
      doorway(west, nw / 2, 1.7, 3);
      lancet(west, m, nw / 2, g + 3.7, Math.min(2.6, nw * 0.3), h - 2.4 + rise * 0.3, { ...wo, bars: 3, seed: r() });
    } else doorway(F[0], F[0].W / 2, 1.6, 3);
    F.forEach((f, i) => {
      const c = f.W / 2,
        bz = th - 3;
      for (const e of tw > 4.6 ? [-0.75, 0.75] : [0]) {
        lancet(f, m, c + e, bz, tw > 4.6 ? 0.8 : 1.1, 2, { ...wo, glass: m.dark });
        for (let j = 0; j < 4; j++)
          f.quad(
            [c + e - 0.4, bz + 0.1 + j * 0.38, 0.12],
            [c + e + 0.4, bz + 0.1 + j * 0.38, 0.12],
            [c + e + 0.4, bz + 0.34 + j * 0.38, 0.06],
            [c + e - 0.4, bz + 0.34 + j * 0.38, 0.06],
            m.wood,
          );
      }
      if (i === 0 || (i === 1 && side)) lancet(f, m, c, g + 4.2, 0.9, 2, { ...wo, seed: 0.3 });
      ledge(f, 0, f.W, bz - 0.7, bz - 0.5, 0.1, stone);
      ledge(f, 0, f.W, g + 3.8, g + 3.95, 0.08, stone);
      if (band) for (const v of [2, 5.5]) flat(f, 0, f.W, v, v + 0.25, 0.015, band);
      if (!(i === 2 && !side)) for (const u of [0.32, f.W - 0.32]) buttress(f, u, bz - 0.8, 0.75, m.wall, 0.6);
    });
    if (r.chance(0.6)) clock(faces(s, x0, y0, x1, y1)[0], m, (x1 - x0) / 2, th - 4.5 + 0.1, 0.62);
    const half = tw / 2;
    if (top === 'battle' || top === 'cap') {
      battlements(s, x0 - 0.06, y0 - 0.06, x1 + 0.06, y1 + 0.06, th, m.wall, (m.lead ||= m.M('tar', 0x6c6e70)));
      if (top === 'cap')
        spire(s, cx, cy, th + 0.1, half - 0.5, r.range(1.8, 3), m.roof, { sides: 4, eave: 0, top: m.iron, top2: 0 });
      else {
        s.box(cx - 0.04, cy - 0.04, th, cx + 0.04, cy + 0.04, th + 3.4, m.trim);
      }
      zt = Math.max(zt, th + 1.4);
    } else if (top === 'spire') {
      const sh = r.range(8.5, 12.5),
        sm = S.wall === 'stone' && r.chance(0.6) ? m.wall : m.roof;
      ledgeAll(s, x0, y0, x1, y1, th - 0.22, th, 0.2, stone);
      spire(s, cx, cy, th, half, sh, sm, { eave: 0.12, skirt: 0.1, top: m.iron });
      zt = th + sh;
    } else {
      const sh = r.range(3, 4.4);
      spire(s, cx, cy, th, half, sh, m.roof, { sides: 4, eave: 0.35, under: stone, top: m.iron });
      zt = th + sh;
    }
  } else {
    const f = west,
      c = nw / 2;
    if (top === 'cote') {
      doorway(f, c, 1.7, 3);
      for (const e of [-1.5, 1.5]) lancet(f, m, c + e * 0.62, g + 3.6, 0.85, h - 2.2, { ...wo, seed: r() });
      disc3(f, m, c, nz + rise * 0.32, 0.75, wo);
      if (band) for (const v of [1.4, 3.2, 5]) flat(f, 0, f.W, v, v + 0.22, 0.015, band);
      const z = nz + rise + 0.1,
        k = m.wall,
        P1 = (u, v, zz) => {
          const [a, b, cc, d] = box(n0 + u - 0.28, n0 + u + 0.28, v[0], v[1]);
          return [a, b, zz[0], cc, d, zz[1]];
        };
      for (const v of [
        [-0.95, -0.5],
        [0.5, 0.95],
      ])
        s.box(...P1(0.35, v, [z - 1, z + 1.6]), k);
      s.box(...P1(0.35, [-0.95, 0.95], [z - 1.4, z - 0.1]), k);
      s.box(...P1(0.35, [-1.05, 1.05], [z + 1.6, z + 1.8]), stone);
      const [a, b, cc, d] = box(n0 + 0.05, n0 + 0.65, -1.1, 1.1);
      P.gable(s, m, a, b, cc, d, z + 1.8, 0.95, lie === 'in' ? 'y' : 'x', { eave: 0.05, ends: [0.05, 0.05] });
      const [e, q] = box(n0 + 0.35, n0 + 0.35, 0, 0);
      s.cyl(e, q, z + 0.3, 0.36, z + 1, 0.16, 8, (m.bell ||= m.M('plain', 0x6c5a34, { old: 0 })));
      zt = z + 2.8;
    } else if (top === 'front') {
      const n = nw > 8 ? 2 : 1;
      doorway(f, c, 1.8, 3.1);
      for (let i = 1; i <= n; i++)
        for (const e of [-1, 1]) {
          const u = c + e * nw * (n === 2 ? 0.19 + 0.17 * (i - 1) : 0.31);
          if (n === 2 && i === 1) {
            lancet(f, m, u, g + 4, 1, h - 3.6, { ...wo, cross: 2, seed: r() });
            continue;
          }
          lancet(f, m, u, g + 1.1, 1, 2.1, { ...wo, cross: 2, seed: r() });
          lancet(f, m, u, g + 4, 1, h - 3.6, { ...wo, cross: 2, seed: r() });
        }
      lancet(f, m, c, g + 4, 1.3, h - 3.3, { ...wo, bars: 2, cross: 2, seed: r() });
      for (const u of [0.3, nw - 0.3]) ledge(f, u - 0.3, u + 0.3, 0, nz + 0.2, 0.14, stone);
      ledge(f, 0, nw, nz - 0.1, nz + 0.22, 0.26, stone, 1);
      disc3(f, m, c, nz + rise * 0.42, 0.55, { ...wo, kind: 'round' });
      flat(f, c - 1.5, c + 1.5, nz - 0.75, nz - 0.3, 0.05, P.signM(m, s, 0x5c5648, nz - 0.75, nz - 0.3), 0.3);
      const [a, b, cc, d] = box(n0 - 0.02, n0 + 0.3, -nw / 2 - 0.1, nw / 2 + 0.1);
      void a;
      void b;
      void cc;
      void d;
      zt = nz + rise + 0.6;
    } else {
      doorway(f, c, 1.7, 2.9);
      for (const e of [-1, 1])
        lancet(f, m, c + e * nw * 0.3, g + 1.4, 1.05, 2.7, { ...wo, bars: 2, cross: 3, seed: r() });
      const q = 1.35,
        a0 = n0 + 0.1,
        zb = nz + rise * 0.45,
        z1 = nz + rise + r.range(1, 1.8),
        [x0, y0, x1, y1] = box(a0, a0 + q * 2, -q, q),
        F = faces(s, x0, y0, x1, y1);
      s.box(x0, y0, zb - 1.2, x1, y1, z1, m.wall);
      s.mass(x0, y0, 0, x1, y1, z1);
      ledgeAll(s, x0, y0, x1, y1, z1 - 0.1, z1 + 0.12, 0.2, m.trim);
      const p = q - 0.28,
        b1 = z1 + 1.9;
      s.box(x0 + 0.28, y0 + 0.28, z1, x1 - 0.28, y1 - 0.28, b1, m.wall);
      for (const f2 of faces(s, x0 + 0.28, y0 + 0.28, x1 - 0.28, y1 - 0.28)) {
        s.push(0, 0, 0);
        louvres(f2, m, p, z1 + 0.35, 1.1, 1.15, m.wood);
        s.pop();
        flat(f2, 0, 0.14, z1, b1, 0.03, m.trim);
        flat(f2, 2 * p - 0.14, 2 * p, z1, b1, 0.03, m.trim);
      }
      void F;
      const sh = r.range(4.5, 8);
      spire(s, (x0 + x1) / 2, (y0 + y1) / 2, b1, p, sh, m.roof, {
        eave: 0.28,
        sides: r.chance(0.6) ? 8 : 4,
        skirt: 0.12,
        under: m.trim,
        top: m.iron,
        top2: 0,
      });
      zt = b1 + sh;
    }
  }
  // South porch, vestry, chapel schoolroom.
  let door = lie === 'in' ? [cross + (side ? 0 : 0), u0] : [W / 2, cross - nw / 2 - aisle];
  if (southOnly) {
    const u = bw * (pAt + 0.5),
      hw = 1.5,
      pd = 2.6,
      out = nw / 2 + (aisle && !(side && southOnly === pl) ? aisle : 0);
    let bx, sd;
    if (lie === 'in') {
      sd = southOnly;
      bx = southOnly === 1 ? [cross + out, n0 + u] : [cross - out, n0 + u];
    } else {
      sd = 0;
      bx = [flip ? n0 + u : W - n0 - u, cross - out];
    }
    s.push(bx[0], bx[1], 0, sd);
    P.block(s, m, r, st, {
      x0: -hw,
      y0: -pd,
      x1: hw,
      y1: 0.1,
      z1: 2.7,
      g: 0.2,
      skip: [2],
      corner: S.corner ? m.trim : 0,
    });
    P.gable(s, m, -hw, -pd, hw, 0, 2.7, hw * S.pitch[1], 'y', {
      ends: [0.2, 0],
      eave: 0.18,
      gables: [1, 0],
      bare: [1],
    });
    lancet(faces(s, -hw, -pd, hw, 0)[0], m, hw, 0, 1.4, 2.6, { kind, frame: stone, glass: m.dark });
    s.pop();
    if (lie !== 'in') {
      door = [bx[0], bx[1] - pd];
      B.push([bx[0] - hw, bx[1] - pd, bx[0] + hw, bx[1]]);
    } else B.push(sd === 1 ? [bx[0], bx[1] - hw, bx[0] + pd, bx[1] + hw] : [bx[0] - pd, bx[1] - hw, bx[0], bx[1] + hw]);
  } else if (lie !== 'in') {
    const f = nave[1];
    if (!aisle) doorway(f, bw * 1.5, 1.4, 2.6);
    door = [B[0][0] + bw * 1.5, cross - nw / 2 - aisle];
  }
  if (S.hall && D - n1 > 8) {
    const hz = 3.4,
      hw = Math.min(nw / 2 + 1.5, W / 2 - 1.5),
      e = Math.min(6, D - n1 - 1.6),
      c2 = clamp(cross, hw + 0.8, W - hw - 0.8);
    const F = P.block(s, m, r, st, { x0: c2 - hw, y0: n1 - 0.05, x1: c2 + hw, y1: n1 + e, z1: hz, g });
    P.gable(s, m, c2 - hw, n1 - 0.05, c2 + hw, n1 + e, hz, (e / 2) * 0.75, 'x', { eave: 0.25, ends: [0.12, 0.12] });
    for (const i of [1, 3]) lancet(F[i], m, e / 2, g + 0.9, 1.1, 1.9, { ...wo, cross: 2 });
    for (let k = 0; k < 3; k++) lancet(F[2], m, (hw * 2 * (k + 0.5)) / 3, g + 0.9, 1.1, 1.9, { ...wo, cross: 2 });
    P.chimney(s, m, r, c2 + hw - 0.5, n1 + e / 2, hz, hz + e * 0.38 + 0.8, 2, 'y');
    B.push([c2 - hw, n1, c2 + hw, n1 + e]);
  }
  {
    const nb = B[0],
      big = { wall: S.wall, kit: 'church', kinds: ['ivy'], till: 16 };
    st.walls = [{ ...big, box: nb, z: nz, axis, rise, mat: m.wall, much: 0.8 }];
    if (tw) {
      const t = B.find(b => Math.abs(b[2] - b[0] - tw) < 0.3 && Math.abs(b[3] - b[1] - tw) < 0.3);
      if (t) st.walls.push({ ...big, box: t, z: nz + rise * 0.8, key: 1, much: 1.1, mend: 0 });
    }
  }
  yard(s, m, y, G, st, { W, D, S, B, door, lie, wall: S.wall, name, cross, stone });
  Y.bare(s, y, W, D);
  Y.leavings(s, y, W, D, (x, v, R) => !B.some(b => x > b[0] - R && x < b[2] + R && v > b[1] - R && v < b[3] + R), {
    from: 2.4,
  });
  Y.neglect(s, y, W, D, B);
  return zt;
}
// A round window with a pale rim.
function disc3(f, m, u, v, R, o) {
  disc(f, u, v, R + 0.16, 0.03, o.frame, 10);
  disc(f, u, v, R, 0.05, o.glass, 10);
  if (R > 0.5) {
    flat(f, u - 0.05, u + 0.05, v - R * 0.9, v + R * 0.9, 0.065, o.frame);
    flat(f, u - R * 0.9, u + R * 0.9, v - 0.05, v + 0.05, 0.065, o.frame);
  }
}
const ledgeAll = (s, x0, y0, x1, y1, a, b, d, mat) => s.box(x0 - d, y0 - d, a, x1 + d, y1 + d, b, mat);
// The churchyard: wall, gate, paths, rows of stones that lean with the years, a few railed tombs, yews.
function yard(s, m, y, r, st, k) {
  const { W, D, S, B, door, stone } = k,
    kind =
      k.wall === 'clap'
        ? r.pick(['pale', 'pale', 'rail', 'stone'])
        : k.wall === 'brick'
          ? r.pick(['iron', 'brick', 'brick'])
          : r.pick(['stone', 'stone', 'hedge']),
    hedgeW = kind === 'hedge' ? 0.72 : kind === 'stone' ? 0.38 : 0.24,
    side = kind === 'iron' ? 'brick' : kind,
    h = { stone: 1.05, brick: 1.05, pale: 1, rail: 1.05, hedge: 1.3, iron: 1.2 },
    gx = clamp(k.lie === 'in' ? k.cross : door[0], 2.5, W - 2.5),
    path = paved(s, r.pick(['gravel', 'flags', 'gravel']), { age: 0.3 });
  Y.sheet(s, 0, 0, W, D, 0.02, y.grass);
  if (kind === 'iron') {
    Y.fence(s, y, 'brick', [0, 0.04], [W, 0.04], { h: 0.45, gap: [gx - 1.1, gx + 1.1], gate: 0 });
    s.push(0, 0, 0.5);
    Y.fence(s, y, 'iron', [0, 0.12], [W, 0.12], { h: 0.75, gap: [gx - 1.1, gx + 1.1], gate: 0 });
    s.pop();
  } else
    Y.fence(s, y, kind, [0, 0.03], [W, 0.03], {
      h: h[kind],
      gap: [gx - 1.1, gx + 1.1],
      gate: kind === 'pale' || kind === 'rail' ? 1 : 0,
    });
  Y.fence(s, y, side, [0.02, 0.4], [0.1, D - 0.1], { h: h[side] });
  Y.fence(s, y, side, [W - hedgeW - 0.02, 0.4], [W - 0.1, D - 0.1], { h: h[side] });
  Y.fence(s, y, side, [hedgeW, D - hedgeW - 0.06], [W - hedgeW, D - 0.1], { h: h[side] });
  const lych = k.name !== 'chapel' && k.wall !== 'clap' && r.chance(0.55);
  if (lych) {
    const n = note(s);
    for (const e of [-1.35, 1.1])
      for (const v of [0.15, 1.75]) s.box(gx + e, v, 0, gx + e + 0.25, v + 0.2, 2.2, m.wood);
    for (const e of [-1.4, 1.1]) s.box(gx + e, 0.15, 0, gx + e + 0.3, 1.95, 0.7, stone);
    P.gable(s, m, gx - 1.5, 0.2, gx + 1.5, 1.95, 2.2, 1.35, 'x', { eave: 0.12, ends: [0.2, 0.2], wall: m.wood });
    if (y.T.y < y.T.when([0.8, 12], 'lych')) drop(s, n);
  } else if (k.wall !== 'clap')
    piers(s, m, [gx - 1.32, gx + 1.32], 0.02, 1.75, 0.46, k.wall === 'brick' ? m.wall : stone);
  {
    const w = { when: [0.02, 0.5], span: 1.4, plank: 1 },
      e = k.lie === 'in' ? 0.95 : 0.9;
    Y.trod(s, y, gx - e, 0, gx + e, door[1] + 0.2, 0.035, path, w);
  }
  // Stones in rows, facing the same way, thinner toward the back where the ground is newer.
  const mats = [0x9a958a, 0x8c8a80, 0xa8a090, 0x7a7a72].map(c => m.M('stone', c, { plant: 0 })),
    free = (x, v, e = 1) =>
      x > 1.2 &&
      x < W - 1.2 &&
      v > 1.3 &&
      v < D - 1.3 &&
      Math.abs(x - gx) > (v < door[1] ? 1.7 : 0) &&
      !B.some(b => x > b[0] - e && x < b[2] + e && v > b[1] - e && v < b[3] + e),
    full = S.graves,
    thick = r.range(0.35, 0.7) * full;
  let left = Math.round(78 * full);
  const trees = [],
    nt = r.int(2, 5);
  for (let i = 0, t = 0; i < nt && t < 40; t++) {
    const x = r.pick([r.range(2, 5), W - r.range(2, 5), r.range(3, W - 3)]),
      v = r.range(3, D - 3);
    if (!free(x, v, 2.2) || trees.some(q => hypot(q[0] - x, q[1] - v) < 4.5)) continue;
    const hh = Math.min(r.range(5.5, 9), 2.6 * Math.min(x, W - x, D - v) + 0.6);
    if (r.chance(0.5)) Y.conifer(s, y, x, v, hh * 0.8, { slim: r.chance(0.5) });
    else Y.tree(s, y, x, v, Math.min(hh * 1.6, 2.6 * Math.min(x, W - x, D - v) + 0.6), { wide: 0.34, span: 60 });
    /* churchyard trees go on growing */ trees.push([x, v]);
    i++;
  }
  for (let v = 2.6; v < D - 1.4 && left > 0; v += 2.1)
    for (let x = 1.7; x < W - 1.3 && left > 0; x += 1.35) {
      const a = r(),
        hh = r.range(0.65, 1.2),
        kindG = r(),
        dx = r.range(-0.2, 0.2),
        dy = r.range(-0.15, 0.15),
        w = r.range(0.28, 0.4),
        lean = (st.roll() - 0.5) * 0.3 * (0.4 + st.age),
        mt = r.pick(mats),
        X = x + dx,
        V = v + dy;
      if (a > thick * (free(X, V) ? 1 : 0) || trees.some(q => hypot(q[0] - X, q[1] - V) < 1.1)) continue;
      left--;
      const at = note(s),
        dug = 0.3 + 32 * ((0.5 * v) / D + 0.5 * y.T.odds('grave', x, v));
      if (kindG < 0.07) {
        s.box(X - 0.45, V - 0.1, 0, X + 0.45, V + 1.5, 0.7, mt);
        s.box(X - 0.55, V - 0.2, 0.7, X + 0.55, V + 1.6, 0.82, mt);
      } else if (kindG < 0.2) {
        s.box(X - 0.28, V - 0.2, 0, X + 0.28, V + 0.2, 0.3, mt);
        s.box(X - 0.08, V - 0.07, 0.3, X + 0.08, V + 0.07, hh + 0.6, mt);
        s.box(X - 0.3, V - 0.06, hh + 0.1, X + 0.3, V + 0.06, hh + 0.27, mt);
      } else {
        const t = 0.07,
          p = (e, z, q) => [X + e, V + q + lean * z, z];
        s.quad(p(-w, 0, -t), p(w, 0, -t), p(w, hh * 0.8, -t), p(-w, hh * 0.8, -t), mt);
        s.quad(p(-w, hh * 0.8, -t), p(w, hh * 0.8, -t), p(w * 0.5, hh, -t), p(-w * 0.5, hh, -t), mt);
        s.quad(p(w, 0, t), p(-w, 0, t), p(-w, hh * 0.8, t), p(w, hh * 0.8, t), mt);
        s.quad(p(w, hh * 0.8, t), p(-w, hh * 0.8, t), p(-w * 0.5, hh, t), p(w * 0.5, hh, t), mt);
        s.quad(p(-w * 0.5, hh, -t), p(w * 0.5, hh, -t), p(w * 0.5, hh, t), p(-w * 0.5, hh, t), mt);
        s.quad(p(w, 0, -t), p(w, 0, t), p(w, hh * 0.8, t), p(w, hh * 0.8, -t), mt);
        s.quad(p(-w, 0, t), p(-w, 0, -t), p(-w, hh * 0.8, -t), p(-w, hh * 0.8, t), mt);
      }
      if (y.T.y < dug) drop(s, at);
      else if (y.T.y < dug + 1.2)
        Y.sheet(
          s,
          X - 0.38,
          V - 1.95 < 0.2 ? V + 0.12 : V - 1.95,
          X + 0.38,
          V - 1.95 < 0.2 ? V + 1.9 : V - 0.12,
          0.045,
          y.soil,
        );
    }
  if (!st.wild && !(st.empty > 0) && full > 0.4)
    for (let i = 0; i < 2; i++) {
      const x = r.range(3, W - 3),
        v = r.range(3, D - 3);
      if (free(x, v, 1.4)) {
        if (y.T.y > 8) Y.sheet(s, x - 0.45, v, x + 0.45, v + 1.9, 0.05, y.soil);
        Y.flowers(s, y, x - 0.3, v + 0.2, x + 0.3, v + 1.2, 0.8, { when: [7, 12] });
      }
    }
}
