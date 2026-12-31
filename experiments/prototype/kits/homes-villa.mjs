// Detached houses for people with money, about 1840 to 1904: the doctor, the mill owner, the agent, the offices of the
// Administration. Garden in front, drive to one side, coach house and kitchen garden behind.
// The style sets materials and which plans it may use; plan, roof, tower, bays, porch and garden are rolled apart.
import * as P from './homes-parts.mjs';
import * as Y from './homes-yard.mjs';
import { paved, cope, quoins, spire, piers } from './homes-more.mjs';
import { note, drop } from './years.mjs';
const { HEX, clamp, flat, ledge } = P;
// plans: 'double' the same both sides of the door, 'cross' one wing brought forward with its own gable, 'tower' the
// same with a tower in the angle, 'turret' a round corner.
export const VILLAS = {
  square: {
    odds: 2.4,
    built: [1842, 1900],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: HEX.slate,
    plans: ['double'],
    tops: ['hip', 'x', 'hip'],
    pitch: [0.55, 0.7],
    glaze: ['six', 'two', 'one'],
    head: ['flat', 'hood'],
    headHex: [0xd6ceb8, 0xcfc6b2],
    bays: 0.55,
    quoin: 0.4,
    porch: ['flat', 'post', 'flat'],
    bound: ['iron', 'brick', 'hedge'],
    tough: 1.1,
    care: 0.85,
  },
  italian: {
    odds: 1.5,
    built: [1845, 1884],
    wall: 'plain',
    hex: [...HEX.render, 0xc8b48c],
    roof: HEX.slate,
    plans: ['tower', 'cross', 'tower'],
    tops: ['hip'],
    pitch: [0.42, 0.52],
    glaze: ['two', 'one'],
    head: ['hood'],
    wing: 'hip',
    bays: 0.7,
    corn: 1,
    plinth: 'stone',
    porch: ['flat'],
    bound: ['iron', 'brick'],
    tough: 1,
    care: 0.85,
  },
  gothic: {
    odds: 1.4,
    built: [1846, 1886],
    wall: 'brick',
    hex: [...HEX.brick, ...HEX.buff],
    roof: [...HEX.slate, ...HEX.tile],
    plans: ['cross', 'cross', 'tower'],
    tops: ['x'],
    pitch: [1, 1.2],
    glaze: ['case', 'lat', 'two'],
    head: ['arch', 'flat'],
    headHex: [0xd6ceb8, 0xcfc6b2],
    barge: 0.24,
    band: 0.7,
    bays: 0.6,
    porch: ['box', 'post'],
    bound: ['hedge', 'brick', 'iron'],
    tough: 1.05,
    care: 0.8,
  },
  stone: {
    odds: 1.3,
    built: [1820, 1896],
    wall: 'stone',
    hex: HEX.stone,
    roof: [...HEX.slate, ...HEX.flag],
    plans: ['cross', 'double', 'cross'],
    tops: ['x'],
    pitch: [0.85, 1.05],
    glaze: ['case', 'six', 'two'],
    head: ['flat', 'hood'],
    headHex: [0xb8ae98, 0xc4bca8],
    cope: 1,
    stack: 'stone',
    plinth: 'stone',
    bays: 0.45,
    porch: ['box', 'flat'],
    bound: ['stone', 'stone', 'hedge'],
    tough: 1.35,
    care: 0.8,
  },
  timber: {
    odds: 1.6,
    built: [1848, 1904],
    wall: 'clap',
    hex: [...HEX.paint, 0xe2ddd0, 0x8c5a48],
    roof: [...HEX.slate, ...HEX.shingle],
    plans: ['cross', 'cross', 'double'],
    tops: ['x', 'x', 'hip'],
    pitch: [0.8, 1],
    glaze: ['two', 'six', 'one'],
    frame: 1,
    corner: 1,
    veranda: 0.85,
    barge: 0.14,
    shut: 0.35,
    bays: 0.3,
    porch: ['post'],
    bound: ['pale', 'pale', 'hedge'],
    tough: 0.7,
    care: 0.75,
  },
  queen: {
    odds: 1.5,
    min: 14.5,
    built: [1876, 1904],
    wall: 'brick',
    hex: [0x9a5040, 0x8e5240, 0xa05a44],
    roof: HEX.tile,
    plans: ['turret', 'cross', 'turret'],
    tops: ['x', 'hip'],
    pitch: [0.9, 1.05],
    glaze: ['lat', 'one', 'six'],
    head: ['flat'],
    headHex: [0xe0dac8],
    upper: ['shingle', 'plain'],
    upHex: { shingle: HEX.tile, plain: [0xe2dccb, 0xd9cdb0] },
    barge: 0.2,
    bays: 0.5,
    porch: ['post', 'flat'],
    veranda: 0.3,
    bound: ['hedge', 'brick'],
    tough: 1,
    care: 0.9,
  },
  halftimber: {
    odds: 0.9,
    built: [1884, 1904],
    wall: 'brick',
    hex: HEX.brick,
    roof: [...HEX.tile, HEX.shingle[1]],
    plans: ['cross', 'double'],
    tops: ['x'],
    pitch: [0.95, 1.1],
    glaze: ['lat', 'case'],
    head: ['flat'],
    headHex: [0xcfc6b2],
    upper: ['plain'],
    upHex: { plain: [0xe2dccb, 0xe6e2d6] },
    studs: 1,
    twin: 1,
    barge: 0.22,
    bays: 0.4,
    porch: ['post', 'box'],
    bound: ['hedge', 'pale'],
    tough: 0.95,
    care: 0.85,
  },
};
// Gate and coach house come with the house; what is planted takes thirty or forty years to look as it was meant to.
const WHEN = {
    front: [0.05, 0.6],
    side: [0.2, 1.6],
    hedge: [0.15, 1],
    rough: [0.02, 0.2],
    shed: [1, 8],
    beds: [0.4, 3],
    flowers: [0.5, 4],
    bush: [0.4, 4],
    tree: [0.5, 4],
    conifer: [0.5, 5],
    washing: [0.05, 0.5],
    butt: [0.2, 2],
  },
  SPAN = { hedge: 15, bush: 11, tree: 30, conifer: 36 };
export function villa(s, r, W, D, st) {
  const name = P.pick(r, VILLAS, st, W),
    S = VILLAS[name];
  P.settle(st, S.tough, S.care);
  if (s.info) s.info.name = name;
  const plan = r.pick(S.plans);
  const m = P.paints(s, r, st, {
      wall: S.wall,
      hex: r.pick(S.hex),
      roof: r.pick(S.roof),
      plinth: S.plinth,
      plinthHex: S.plinth === 'stone' ? 0x9c9484 : undefined,
    }),
    y = Y.yard(s, r, st, { when: WHEN, span: SPAN }),
    G = r.fork(),
    flip = r.chance(0.5),
    upK = S.upper && r.pick(S.upper),
    up = upK ? m.M(upK, r.pick(S.upHex[upK])) : m.wall;
  if (S.stack) m.stack = m.M('stone', 0x8c8474);
  m.beam = m.M('plain', 0x3a2e26);
  // Size and place. flip: the wing, tower or drive on the other hand.
  const drive = W > 15.5 ? 2.9 : 0,
    w = Math.min(W - drive - 1.9, plan === 'double' ? r.range(10, 12.6) : r.range(10.4, 13.2)),
    d = Math.min(D * 0.29, r.range(7, 8.8)),
    g = r.pick([0.45, 0.6, 0.75]),
    fh = r.range(2.9, 3.25),
    z1 = g + 2 * fh + 0.1,
    room = D < 25 ? 2.4 : D < 29 ? 3.6 : 4.8,
    fwd = plan === 'double' ? 0 : r.range(1.1, 1.8),
    y0 = Math.min(room + r.range(0, 1), D * 0.2) + fwd + 1,
    y1 = y0 + d,
    off = drive ? 0.75 + drive : (W - w) / 2,
    x0 = flip ? off : W - off - w,
    x1 = x0 + w,
    B = [[x0, y0, x1, y1]],
    mx = u => (flip ? w - u : u),
    top = r.pick(S.tops),
    ax = top === 'hip' ? Math.min(w, d) / 2 : d / 2,
    rise = ax * r.range(...S.pitch);
  const ww = r.range(1.05, 1.3),
    wh = 1.75,
    sill = 0.8,
    head = S.head && r.pick(S.head),
    band = r.chance(S.band ?? 0.3) && !upK,
    o = {
      glaze: r.pick(S.glaze),
      frame: S.frame,
      head,
      headM: S.headHex && m.M('plain', r.pick(S.headHex)),
      rev: S.wall === 'clap' ? m.trim : m.wall,
      t: S.frame ? 0.06 : 0.16,
      sillM: S.wall === 'stone' ? m.stone : undefined,
    },
    sh = r.chance(S.shut || 0) ? m.M('plain', r.pick(HEX.dark)) : 0,
    up2 = { ...o, rev: upK ? m.trim : o.rev, head: upK ? 0 : head, shut: 0 },
    W2 = (u, k, x = {}) => ({
      u0: u - ww / 2,
      u1: u + ww / 2,
      v0: g + k * fh + sill,
      v1: g + k * fh + sill + (k ? wh * 0.88 : wh),
      o: { ...(k ? up2 : o), shut: sh, ...x },
    }),
    doorAt = (u, x) => ({ u0: u - 0.55, u1: u + 0.55, v0: g, v1: g + 2.65, door: 1, o: { fan: 1, ...x } });
  // A storey-by-storey block: the upper floor may be another material.
  const body = (q, holes, x = {}) => {
      const { x0: a, y0: b, x1: c, y1: e, z = z1 } = q,
        one = up === m.wall,
        F = P.block(s, m, r, st, {
          x0: a,
          y0: b,
          x1: c,
          y1: e,
          z1: one ? z : g + fh,
          g,
          holes: one ? holes : holes.map(L => L.filter(h => h.v0 < g + fh - 0.3)),
          skip: x.skip,
          o,
          d: { frame: S.frame, steps: 1, head: S.frame ? 0 : head === 'hood' ? 'flat' : head },
          corner: S.corner ? m.trim : 0,
          band: band ? [g + fh - 0.1] : undefined,
        });
      if (!one) {
        P.block(s, m, r, st, {
          x0: a,
          y0: b,
          x1: c,
          y1: e,
          z0: g + fh,
          z1: z,
          g,
          wall: up,
          holes: holes.map(L => L.filter(h => h.v0 >= g + fh - 0.3)),
          skip: x.skip,
          o: up2,
        });
        F.forEach((f, i) => {
          if (x.skip?.includes(i)) return;
          ledge(f, 0, f.W, g + fh - 0.1, g + fh + 0.1, 0.09, S.studs ? m.beam : m.trim);
          if (S.studs) studs(f, g + fh + 0.1, z, holes[i], m.beam);
        });
      }
      if (S.corn)
        F.forEach((f, i) => {
          if (x.skip?.includes(i)) return;
          ledge(f, 0, f.W, z - 0.38, z - 0.05, 0.14, m.trim);
          const n = Math.round(f.W / 1.1);
          if (i < 2 || i === 3)
            for (let j = 0; j <= n; j++) {
              const u = ((f.W - 0.16) * j) / n;
              ledge(f, u, u + 0.16, z - 0.32, z - 0.02, 0.34, m.trim);
            }
        });
      if (quoin) for (const i of [0, 1, 2, 3]) if (!x.skip?.includes(i)) quoins(F[i], g, z, m.trim);
      return F;
    },
    quoin = r.chance(S.quoin || 0);
  const roof = (a, b, c, e, z, h, how, x = {}) => {
    if (how === 'hip') {
      P.hip(s, m, a, b, c, e, z, h, {
        eave: S.corn ? 0.55 : 0.4,
        top: Math.min(c - a, e - b) > 6 && r.chance(0.25) ? 1 : 0,
      });
      return;
    }
    const axis = how === 'y' ? 'y' : 'x',
      co = S.cope;
    P.gable(s, m, a, b, c, e, z, h, axis, {
      eave: 0.32,
      ends: co ? [0, 0] : [0.38, 0.38],
      wall: up,
      barge: S.barge,
      edge: S.studs ? m.beam : m.trim,
      ...x,
    });
    if (co && !x.bare) for (const X of [a + 0.16, c - 0.16]) cope(s, X, b, e, z, h, m.stone, m.wall);
  };
  const sideW = L =>
      [0.27, 0.7].flatMap(t =>
        r.chance(0.7) ? [W2(L * t, 0, { shut: 0 }), W2(L * t, 1, { shut: 0 })] : [W2(L * t, 1, { shut: 0 })],
      ),
    backW = L => [
      W2(L * 0.2, 0, { shut: 0 }),
      W2(L * 0.2, 1, { shut: 0 }),
      W2(L * 0.5, 1, { shut: 0 }),
      W2(L * 0.8, 1, { shut: 0 }),
    ],
    serv = { w: Math.min(w * 0.5, r.range(4, 5)), l: Math.min(D * 0.13, r.range(3, 4.6)) };
  let dx = 0,
    dy = y0,
    zt = z1 + rise;
  const front = [];
  if (plan === 'double') {
    const five = w > 11.4 && !r.chance(S.bays),
      bays = !five && r.chance(S.bays * 1.3),
      us = five ? [0.1, 0.3, 0.7, 0.9] : [0.2, 0.8];
    dx = x0 + w / 2;
    front.push(doorAt(w / 2), W2(w / 2, 1));
    const tall = bays && r.chance(0.45);
    for (const t of us) {
      if (!bays) front.push(W2(w * t, 0));
      if (!tall) front.push(W2(w * t, 1));
    }
    body({ x0, y0, x1, y1 }, [front, sideW(d), backW(w), sideW(d)]);
    if (bays)
      for (const t of us)
        P.bay(
          s,
          m,
          r,
          st,
          x0 + w * t,
          y0,
          2.6,
          g,
          tall ? z1 - 0.35 : g + fh - 0.1,
          tall
            ? [
                [g + 0.75, 1.75],
                [g + fh + 0.75, 1.5],
              ]
            : [[g + 0.75, 1.75]],
          {
            d: 0.85,
            k: 0.55,
            glaze: 'two',
            rise: 0.5,
            flat: r.chance(0.3),
            band: tall ? [g + fh - 0.1] : [],
            sash: m.trim,
          },
        );
    roof(x0, y0, x1, y1, z1, rise, top);
    if (S.twin || (top === 'x' && r.chance(0.4)))
      for (const t of us.length > 2 ? [0.2, 0.8] : us) {
        const cw = Math.min(3.3, w * 0.3),
          cr = Math.min((cw / 2) * 1.1, rise * 0.9),
          c = x0 + w * t;
        P.gable(s, m, c - cw / 2, y0 - 0.02, c + cw / 2, y0 + d * 0.5, z1, cr, 'y', {
          ends: [0.32, 0],
          eave: 0.2,
          gables: [1, 0],
          barge: S.barge,
          bare: [1],
          wall: up,
          edge: S.studs ? m.beam : m.trim,
        });
        P.attic(
          P.faces(s, c - cw / 2, y0 - 0.02, c + cw / 2, y1)[0],
          m,
          r,
          cw / 2,
          z1 + 0.15,
          0.7,
          Math.min(0.9, cr * 0.42),
        );
      }
    else if (r.chance(0.4))
      for (const t of [0.25, 0.75])
        P.dormer(
          s,
          m,
          r,
          st,
          x0 + w * t,
          y0 + 0.9,
          z1 + rise * (top === 'hip' ? 0.32 : 0.25),
          1.3,
          1.1,
          Math.min(2, d * 0.3),
          0,
          { kind: 'gable', o: { glaze: o.glaze, frame: 0, head: 0 }, wall: m.trim },
        );
  } else {
    // The wing takes a bit under half of the front; the door is beside it.
    const cw = w * r.range(0.4, 0.46),
      a = flip ? x1 - cw : x0,
      c = a + cw,
      e0 = y0 - fwd,
      turret = plan === 'turret',
      tower = plan === 'tower',
      u1 = cw + 1.25;
    dx = x0 + mx(u1);
    front.push(...(tower ? [] : [doorAt(mx(u1)), W2(mx(u1), 1)]));
    for (const t of w - cw > 5.4 ? [cw + 3.05, w - 1.15] : [w - 1.5]) {
      front.push(W2(mx(t), 0));
      if (!turret || t < w - 2.6) front.push(W2(mx(t), 1));
    }
    body({ x0, y0, x1, y1 }, [front, sideW(d), backW(w), sideW(d)]);
    roof(x0, y0, x1, y1, z1, rise, top);
    const wf = r.chance(S.bays) ? r.pick(['bay', 'bay2']) : 'win',
      holes =
        wf === 'bay'
          ? [W2(cw / 2, 1)]
          : wf === 'bay2'
            ? []
            : cw > 4.6
              ? [W2(cw * 0.3, 0), W2(cw * 0.7, 0), W2(cw * 0.3, 1), W2(cw * 0.7, 1)]
              : [W2(cw / 2, 0), W2(cw / 2, 1)];
    body({ x0: a, y0: e0, x1: c, y1: y0 + 0.4 }, [holes, [], [], []], { skip: [2] });
    B.push([a, e0, c, y0]);
    if (wf !== 'win')
      P.bay(
        s,
        m,
        r,
        st,
        a + cw / 2,
        e0,
        Math.min(3, cw - 0.9),
        g,
        wf === 'bay' ? g + fh - 0.1 : z1 - 0.3,
        wf === 'bay'
          ? [[g + 0.75, 1.75]]
          : [
              [g + 0.75, 1.75],
              [g + fh + 0.75, 1.5],
            ],
        {
          d: 0.85,
          k: 0.55,
          glaze: 'two',
          flat: S.corn && r.chance(0.6),
          rise: 0.5,
          band: wf === 'bay2' ? [g + fh - 0.1] : [],
          sash: m.trim,
        },
      );
    const cr = Math.min(
      top === 'hip' ? rise * Math.min(1, cw / Math.min(w, d)) * 0.97 : 99,
      (cw / 2) * (S.wing === 'hip' ? S.pitch[1] : S.pitch[1] * 1.02),
      rise * 0.98,
    );
    if (S.wing === 'hip') P.hip(s, m, a, e0, c, y0 + d * 0.6, z1 + 0.01, cr, { eave: 0.55 });
    else {
      P.gable(s, m, a, e0, c, y0 + d * 0.5, z1, cr, 'y', {
        ends: [S.cope ? 0 : 0.4, 0],
        eave: 0.3,
        gables: [1, 0],
        barge: S.barge,
        bare: [1],
        wall: up,
        edge: S.studs ? m.beam : m.trim,
      });
      const wf0 = P.faces(s, a, e0, c, y0)[0];
      if (cr > 1.6) P.attic(wf0, m, r, cw / 2, z1 + 0.2, 0.75, Math.min(1.1, cr * 0.4));
      if (S.studs)
        for (const t of [0.2, 0.35, 0.65, 0.8])
          flat(wf0, cw * t - 0.08, cw * t + 0.08, z1, z1 + cr * (1 - Math.abs(t - 0.5) * 2) - 0.05, 0.03, m.beam);
      if (S.cope) {
        s.push((a + c) / 2, e0 + 0.16, 0, 1);
        const h = cw / 2;
        for (const k of [-1, 1])
          (s.quad(
            [-0.16, k * (h + 0.1), z1 + 0.2],
            [0.16, k * (h + 0.1), z1 + 0.2],
            [0.16, 0, z1 + cr + 0.34],
            [-0.16, 0, z1 + cr + 0.34],
            m.stone,
          ),
            s.quad(
              [-0.17, k * (h + 0.1), z1 - 0.05],
              [-0.17, k * (h + 0.1), z1 + 0.2],
              [-0.17, 0, z1 + cr + 0.34],
              [-0.17, 0, z1 + cr - 0.05],
              m.stone,
            ));
        s.pop();
      }
    }
    if (tower) {
      const q = 2.9,
        tx = flip ? a - q + 0.02 : c - 0.02,
        ty = y0 - Math.min(fwd, 1) - 0.1,
        zz = z1 + r.range(2.3, 3.2),
        t0 = zz - 1.75;
      dy = ty;
      P.block(s, m, r, st, {
        x0: tx,
        y0: ty,
        x1: tx + q,
        y1: ty + q,
        z1: zz,
        g,
        holes: [
          [doorAt(q / 2), { u0: q / 2 - 0.45, u1: q / 2 + 0.45, v0: g + fh + 0.8, v1: g + fh + 2.3 }],
          [],
          [],
          [],
        ],
        o,
        d: { steps: 1 },
      });
      P.faces(s, tx, ty, tx + q, ty + q).forEach(f => {
        ledge(f, 0, q, z1 + 0.1, z1 + 0.28, 0.08, m.trim);
        for (const u of [q * 0.3, q * 0.7]) {
          flat(f, u - 0.38, u + 0.38, t0 + 0.1, t0 + 1.3, 0.03, m.trim);
          flat(f, u - 0.27, u + 0.27, t0 + 0.2, t0 + 1.2, 0.045, m.glass, r());
        }
      });
      if (S.wing === 'hip') P.hip(s, m, tx, ty, tx + q, ty + q, zz, 0.95, { eave: 0.5 });
      else
        spire(s, tx + q / 2, ty + q / 2, zz, q / 2, r.range(2.6, 3.8), m.roof, {
          sides: 4,
          eave: 0.25,
          under: m.trim,
          top: m.iron,
          top2: 0,
        });
      zt = Math.max(zt, zz + 1);
    }
    if (turret) {
      const R = 1.75,
        cx = flip ? x0 + 0.55 : x1 - 0.55,
        cy = y0 + 0.35;
      round(
        s,
        m,
        r,
        st,
        cx,
        cy,
        R,
        g,
        z1 + 0.5,
        [
          [g + 0.8, 1.7],
          [g + fh + 0.8, 1.5],
        ],
        { up, split: g + fh, trim: m.trim, glaze: 'one' },
      );
      cone(s, cx, cy, z1 + 0.5, R + 0.3, r.range(2.8, 3.6), m);
      B.push([cx - R, cy - R, cx + R, cy + R]);
    }
  }
  // Behind: the kitchen wing, lower.
  {
    const q = serv.w,
      l = serv.l,
      a = flip ? x0 : x1 - q,
      zz = g + fh + r.pick([0, 0.1, fh * 0.75]),
      H = i =>
        i === 2
          ? [W2(q / 2, 0, { shut: 0, head: 0 })]
          : [
              {
                u0: l * 0.3 - 0.45,
                u1: l * 0.3 + 0.45,
                v0: g,
                v1: g + 2.1,
                door: 1,
                o: { k: 2, door: (m.back ||= m.M('plain', 0x54483a)) },
              },
              ...(l > 3 ? [{ u0: l * 0.3 + 1, u1: l * 0.3 + 1.9, v0: g + 1, v1: g + 2.1 }] : []),
            ];
    P.block(s, m, r, st, {
      x0: a,
      y0: y1 - 0.2,
      x1: a + q,
      y1: y1 + l,
      z1: zz,
      g,
      skip: [0],
      holes: [[], flip ? H(1) : [], H(2), flip ? [] : H(3)],
      o: { ...o, shut: 0, head: S.frame ? 0 : o.head },
      corner: S.corner ? m.trim : 0,
      d: { frame: S.frame, head: 0 },
    });
    if (top === 'hip' || S.wing === 'hip') P.hip(s, m, a, y1 - 0.6, a + q, y1 + l, zz, (q / 2) * 0.6, { eave: 0.3 });
    else
      P.gable(s, m, a, y1 - 0.1, a + q, y1 + l, zz, (q / 2) * 0.85, 'y', {
        ends: [0, 0.25],
        eave: 0.25,
        gables: [0, 1],
        bare: [0],
        barge: S.barge ? 0.1 : 0,
      });
    P.chimney(s, m, r, a + q / 2, y1 + l - 0.4, zz, zz + q * 0.42 + 0.9, 2, 'x');
    B.push([a, y1, a + q, y1 + l]);
  }
  const tallS = name === 'queen' || name === 'gothic' ? 1.5 : 1,
    zc = z1 + rise + r.range(0.7, 1.1) * tallS;
  for (const [t, along] of top === 'hip'
    ? [
        [0.26, 'y'],
        [0.74, 'y'],
      ]
    : r.chance(0.5)
      ? [
          [0, 'y'],
          [1, 'y'],
        ]
      : [
          [0.3, 'y'],
          [1, 'y'],
        ])
    P.chimney(
      s,
      m,
      r,
      clamp(x0 + w * mx1(t, flip), x0 + 0.4, x1 - 0.4),
      (y0 + y1) / 2 + (top === 'hip' ? 0.3 : 0.5),
      z1,
      zc,
      r.int(3, 4),
      along,
      { pot: 0.5 },
    );
  // Door, porch, veranda.
  const ver = r.chance(S.veranda || 0),
    pk = plan === 'tower' ? 'none' : r.pick(S.porch),
    vr = r.chance(0.5) ? m.roof : m.M('corr', r.pick([0x6c6e6c, 0x7a4a40, 0x5c6a5c]));
  let vd = 0;
  if (ver) {
    vd = Math.min(1.9, y0 - 1.2);
    const cw = B[1] && plan !== 'double' ? B[1] : null,
      a = cw && !flip ? cw[2] : x0,
      c = cw && flip ? cw[0] : x1;
    P.porch(s, m, r, st, 'veranda', 0, y0, g, {
      x0: a,
      x1: plan === 'turret' ? c - (flip ? 0 : 2.4) : c,
      d: vd,
      gate: dx,
      rail: 1,
      lace: r.chance(0.7),
      roof: vr,
    });
    s.box(dx - 0.75, y0 - vd - 0.55, 0, dx + 0.75, y0 - vd, g * 0.5, m.step);
    if (plan !== 'turret' && drive && r.chance(0.5)) {
      const L = d * 0.7;
      if (flip) {
        s.push(x0, y0 + L, 0, 3);
      } else s.push(x1, y0, 0, 1);
      P.porch(s, m, r, st, 'veranda', 0, 0, g, { x0: 0, x1: L, d: Math.min(1.5, 1.5), rail: 1, roof: vr });
      s.pop();
    }
  } else if (pk !== 'none') {
    if (pk === 'flat') {
      const zp = g + 2.95,
        pw = 1.15;
      for (const u of [-pw, pw - 0.22]) s.box(dx + u, dy - 1.15, 0, dx + u + 0.22, dy - 0.93, zp, m.trim);
      s.box(dx - pw - 0.15, dy - 1.3, zp, dx + pw + 0.15, dy, zp + 0.34, m.trim, 0, (m.lead ||= m.M('tar', 0x6c6e70)));
      s.box(dx - pw, dy - 1.2, 0, dx + pw, dy, g - 0.02, m.step);
      if (r.chance(0.4))
        for (const [p, q] of [
          [
            [-pw, -1.2],
            [pw, -1.2],
          ],
          [
            [-pw, -1.2],
            [-pw, 0],
          ],
          [
            [pw, -1.2],
            [pw, 0],
          ],
        ])
          s.quad(
            [dx + p[0], dy + p[1], zp + 0.95],
            [dx + q[0], dy + q[1], zp + 0.95],
            [dx + q[0], dy + q[1], zp + 1.07],
            [dx + p[0], dy + p[1], zp + 1.07],
            m.iron,
          );
    } else
      P.porch(s, m, r, st, pk, dx, dy, g + 0.3, {
        w: 2.3,
        d: 1.35,
        pitch: S.pitch[1] * 0.5,
        wall: m.wall,
        door: { frame: 0, k: 1, steps: 1 },
      });
  }
  s.lamp(dx, dy - 1, g + 2.4, 2, [1, 0.7, 0.38], 7);
  garden(s, m, y, G, st, {
    W,
    D,
    S,
    x0,
    x1,
    y0,
    y1,
    dx,
    dy: dy - (ver ? vd : pk === 'none' ? 0.3 : 1.3),
    flip,
    drive,
    B,
    ver,
  });
  st.walls = B.filter((b, i) => !i || (b[1] < y0 && b[3] <= y0 + 0.01 && plan !== 'double')).map((b, i) => ({
    box: b,
    z: z1,
    axis: i ? 'y' : 'x',
    rise: i ? (S.wing === 'hip' ? 0 : ((b[2] - b[0]) / 2) * S.pitch[1]) : top === 'hip' ? 0 : rise,
    wall: S.wall,
    mat: m.wall,
    kit: 'villa',
    key: i,
    sides: i ? [0, 1, 3] : undefined,
    much: i ? 0.5 : 1.1,
    till: 7,
    mend: upK ? 0 : 1,
  }));
  Y.bare(s, y, W, D);
  Y.leavings(
    s,
    y,
    W,
    D,
    (x, v, R) =>
      Math.abs(x - dx) > 1.5 + R && !B.some(b => x > b[0] - R && x < b[2] + R && v > b[1] - R && v < b[3] + R),
    { brick: S.wall === 'brick' ? S.hex[0] : undefined },
  );
  Y.neglect(s, y, W, D, B);
  return Math.max(zc, zt);
}
const mx1 = (t, f) => (f ? 1 - t : t);
// Black posts and braces on plaster, kept clear of the windows.
function studs(f, z0, z1, holes, mat) {
  const n = Math.round(f.W / 0.85),
    clear = u => !holes.some(h => h.v1 > z0 + 0.3 && u > h.u0 - 0.28 && u < h.u1 + 0.28);
  for (let i = 0; i <= n; i++) {
    const u = clamp((f.W * i) / n, 0.09, f.W - 0.09);
    if (clear(u)) flat(f, u - 0.08, u + 0.08, z0, z1, 0.03, mat);
  }
  const zm = z0 + 0.7;
  for (let i = 0, a = 0; i <= holes.length; i++) {
    const L = holes.filter(h => h.v1 > z0 + 0.3).sort((p, q) => p.u0 - q.u0),
      b = L[i] ? L[i].u0 : f.W;
    if (b - a > 0.4) flat(f, a, b, zm, zm + 0.14, 0.035, mat);
    if (!L[i]) break;
    a = L[i].u1;
  }
}
// A round corner with windows on the sides you can see, drawn with eight flat sides.
export function round(s, m, r, st, cx, cy, R, g, z1, floors, o = {}) {
  s.mass(cx - R * 0.8, cy - R * 0.8, 0, cx + R * 0.8, cy + R * 0.8, z1);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const p = ((i - 0.5) / n) * 6.2832,
      q = ((i + 0.5) / n) * 6.2832,
      a = [cx + Math.cos(p) * R, cy + Math.sin(p) * R],
      b = [cx + Math.cos(q) * R, cy + Math.sin(q) * R],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / L,
      uy = (b[1] - a[1]) / L,
      at = (u, v, e) => [a[0] + ux * u + uy * e, a[1] + uy * u - ux * e, v],
      f = {
        W: L,
        at,
        quad: (A, B, C, E, mt, sd) => s.quad(at(...A), at(...B), at(...C), at(...E), mt, sd),
        tri: (A, B, C, mt, sd) => s.tri(at(...A), at(...B), at(...C), mt, sd),
      },
      see = i !== 2 && i !== 3 && i !== 1,
      H = see ? floors.map(([v, h]) => ({ u0: L * 0.18, u1: L * 0.82, v0: v, v1: v + h })) : [];
    if (o.split) {
      P.skin(f, 0, o.split, m.wall, H);
      P.skin(f, o.split, z1, o.up ?? m.wall, H);
      ledge(f, 0, L, o.split - 0.1, o.split + 0.08, 0.08, m.trim);
    } else P.skin(f, 0, z1, m.wall, H);
    ledge(f, 0, L, z1 - 0.2, z1, 0.12, m.trim);
    for (const h of H) P.light(f, m, r, st, h, { t: 0.07, glaze: o.glaze ?? 'one' });
  }
}
export function cone(s, cx, cy, z, R, h, m) {
  const n = 8;
  for (let i = 0; i < n; i++) {
    const p = ((i - 0.5) / n) * 6.2832,
      q = ((i + 0.5) / n) * 6.2832,
      A = [cx + Math.cos(p) * R, cy + Math.sin(p) * R, z],
      B = [cx + Math.cos(q) * R, cy + Math.sin(q) * R, z];
    s.tri(A, B, [cx, cy, z + h], m.roof);
    s.quad([A[0], A[1], z - 0.12], [B[0], B[1], z - 0.12], B, A, m.trim);
  }
  s.box(cx - 0.035, cy - 0.035, z + h - 0.2, cx + 0.035, cy + 0.035, z + h + 0.8, m.iron);
}
// White-barred glasshouse on a low brick wall.
export function glasshouse(s, m, r, x0, y0, x1, y1) {
  const F = P.faces(s, x0, y0, x1, y1),
    z = 1.75,
    up = z + (x1 - x0) * 0.32,
    c = (x0 + x1) / 2,
    G = (m.pane ||= m.M('glass', 0x6c8078, { refl: 0.14, occ: 0 })),
    w = m.trim;
  for (const f of F) {
    flat(f, 0, f.W, 0, 0.6, 0, m.plinth);
    flat(f, 0, f.W, 0.6, z, 0, G, r());
    const n = Math.max(2, Math.round(f.W / 0.9));
    for (let i = 0; i <= n; i++) {
      const u = clamp((f.W * i) / n, 0.04, f.W - 0.04);
      flat(f, u - 0.04, u + 0.04, 0.6, z, 0.02, w);
    }
    flat(f, 0, f.W, z - 0.06, z + 0.04, 0.03, w);
  }
  for (const [a, k] of [
    [x0, 1],
    [x1, -1],
  ]) {
    s.quad(
      [a, k > 0 ? y1 : y0, z],
      [a, k > 0 ? y0 : y1, z],
      [c, k > 0 ? y0 : y1, up],
      [c, k > 0 ? y1 : y0, up],
      G,
      0.5,
    );
    const n = Math.max(2, Math.round((y1 - y0) / 0.9));
    for (let i = 0; i <= n; i++) {
      const v = y0 + ((y1 - y0 - 0.08) * i) / n;
      s.quad([a, v, z + 0.03], [a, v + 0.08, z + 0.03], [c, v + 0.08, up + 0.03], [c, v, up + 0.03], w);
    }
  }
  for (const v of [y0, y1]) s.tri([x0, v, z], [x1, v, z], [c, v, up], G, 0.4);
  s.box(c - 0.06, y0, up, c + 0.06, y1, up + 0.1, w);
}
function garden(s, m, y, r, st, k) {
  const { W, D, S, x0, x1, y0, y1, dx, dy, flip, drive, B } = k,
    kind = r.pick(S.bound),
    side = kind === 'iron' ? 'brick' : kind === 'pale' ? 'board' : kind,
    t = { hedge: 0.75, stone: 0.37, brick: 0.24, board: 0.16 }[side],
    gm = paved(s, r.pick(['gravel', 'gravel', 'earth']), {
      c: P.srgb(r.pick([0x9c8c6c, 0xa89878, 0x8c8068])),
      age: 0.15,
    });
  Y.sheet(s, 0, 0, W, D, 0.02, y.grass);
  const h = { hedge: 1.3, brick: 1.1, stone: 1.1, pale: 1.05, iron: 1.25 }[kind];
  // The way in: up the drive and round to the door, or straight from a gate.
  const cx = flip ? drive / 2 + 0.55 : W - drive / 2 - 0.55,
    gx = drive ? cx : clamp(dx, 1.4, W - 1.4),
    gw = drive ? 1.35 : 0.7;
  if (drive) {
    const w = { when: [0.02, 0.5], span: 0.9 };
    Y.trod(s, y, cx - 1.25, 0, cx + 1.25, D - 5.6, 0.035, gm, w);
    Y.trod(s, y, Math.min(cx, dx - 1.2), Math.max(1.6, dy - 1.9), Math.max(cx, dx + 1.2), dy + 0.15, 0.037, gm, w);
    if (r.chance(0.5)) Y.trod(s, y, dx - 0.6, 0, dx + 0.6, dy, 0.036, gm, w);
  } else Y.trod(s, y, gx - 0.65, 0, gx + 0.65, dy + 0.2, 0.035, gm, { when: [0.02, 0.5], span: 0.9, plank: 1 });
  const pierM = kind === 'stone' ? (y.stoneW ||= m.M('stone', 0x9c9484)) : m.wall;
  if (kind === 'iron') {
    Y.fence(s, y, 'brick', [0, 0.04], [W, 0.04], { h: 0.45, gap: [gx - gw, gx + gw], gate: 0 });
    s.push(0, 0, 0.5);
    Y.fence(s, y, 'iron', [0, 0.1], [W, 0.1], { h: 0.8, gap: [gx - gw, gx + gw], gate: 0 });
    s.pop();
  } else Y.fence(s, y, kind, [0, 0.03], [W, 0.03], { h, gap: [gx - gw, gx + gw], gate: 0 });
  if (kind !== 'pale')
    piers(s, m, [gx - gw - 0.22, gx + gw + 0.22], 0.02, 1.6, 0.44, kind === 'hedge' ? m.wall : pierM);
  const leaf = m.M('plain', r.pick([0xe0dac8, 0x2c3c34, 0x24282a]));
  const ajar = r.chance(0.5);
  if (ajar && !st.empty)
    for (const e of [-1, 1])
      for (const v of [0.2, 0.6, 1])
        s.quad(
          [gx + e * gw, 0.3, v],
          [gx + e * gw, 0.3 + gw * 0.95, v],
          [gx + e * gw, 0.3 + gw * 0.95, v + 0.1],
          [gx + e * gw, 0.3, v + 0.1],
          leaf,
        );
  else
    for (let u = gx - gw + 0.08; u < gx + gw - 0.05; u += 0.2)
      s.quad([u, 0.16, 0.1], [u + 0.08, 0.16, 0.1], [u + 0.08, 0.16, 1.2], [u, 0.16, 1.2], leaf);
  Y.fence(s, y, side, [0.02, 0.5], [0.1, D - 0.1], { h: side === 'hedge' ? 1.5 : 1.5 });
  Y.fence(s, y, side, [W - t - 0.02, 0.5], [W - 0.1, D - 0.1], { h: 1.5 });
  Y.fence(s, y, side === 'hedge' ? 'board' : side, [t, D - (side === 'stone' ? 0.4 : 0.26)], [W - t, D - 0.1], {
    h: 1.6,
  });
  // In front: beds under the windows, shrubs along the wall, a round bed or a specimen tree.
  const fy = y0 - 1.9,
    lawn = drive ? (flip ? [cx + 1.5, W - t - 0.3] : [t + 0.3, cx - 1.5]) : [t + 0.3, W - t - 0.3],
    lm = (lawn[0] + lawn[1]) / 2;
  if (!k.ver) {
    Y.flowers(s, y, x0 + 0.1, y0 - 0.65, dx - 1.4, y0 - 0.08, 0.7);
    Y.flowers(s, y, dx + 1.4, y0 - 0.65, x1 - 0.1, y0 - 0.08, 0.7);
  }
  for (let i = 0, n = r.int(3, 6); i < n; i++) {
    const x = r.range(lawn[0] + 0.6, lawn[1] - 0.6);
    if (Math.abs(x - gx) > gw + 0.8 && Math.abs(x - dx) > 1.3) Y.bush(s, y, x, r.range(1, 1.5), r.range(0.8, 1.3));
  }
  const centre = r.pick(['bed', 'tree', 'conifer', 'none', 'tree']),
    X = Math.abs(lm - dx) < 1.6 ? clamp(dx + (dx < W / 2 ? 3.2 : -3.2), lawn[0] + 1.3, lawn[1] - 1.3) : lm;
  if (fy > 3.6 && !B.some(b => X > b[0] - 1 && X < b[2] + 1 && b[1] < 3.8)) {
    if (centre === 'bed' && !st.wild) {
      const n = note(s);
      s.cyl(X, 2.6, 0.02, 1.15, 0.1, 1.05, 10, y.soil);
      for (let i = 0; i < 5; i++)
        Y.bush(
          s,
          y,
          X + Math.cos(i * 1.26) * 0.55,
          2.6 + Math.sin(i * 1.26) * 0.55,
          0.4,
          i % 2
            ? undefined
            : (y.bloom ||= [0xc05a5a, 0xd8b04c, 0xd8d0c4, 0x8a6aa0].map(q =>
                s.material({ type: 'leaf', c: P.srgb(q), age: 0 }),
              ))[r.int(0, 3)],
          { when: [0, 0] },
        );
      if (y.T.soft < y.T.when([0.8, 7], 'round bed')) drop(s, n);
    } else if (centre === 'tree') Y.tree(s, y, X, 2.4, r.range(4, 5.5), { wide: 0.3 });
    else if (centre === 'conifer') Y.conifer(s, y, X, 2.4, r.range(5, 8));
  }
  // Behind: stable yard and coach house at the end of the drive, glasshouse and beds, big trees along the back.
  const yb = Math.max(...B.map(b => b[3])),
    L = D - yb;
  let left = t + 0.4,
    right = W - t - 0.4;
  if (drive && L > 6.5) {
    const q = r.range(4.6, 5.8),
      l = 4,
      a = flip ? t + 0.15 : W - t - 0.15 - q,
      ya = D - 0.3 - l,
      wl = r.chance(0.75) ? m.wall : m.M('wood', 0x6e6152),
      zz = 2.7,
      dr = m.M('plain', r.pick([0x3c5040, 0x5a4030, 0x3a3430])),
      loft = r.chance(0.5);
    Y.sheet(s, a, ya - 2.6, a + q, ya + 0.2, 0.04, paved(s, r.pick(['setts', 'cobbles', 'brick'])));
    P.block(s, m, r, st, {
      x0: a,
      y0: ya,
      x1: a + q,
      y1: ya + l,
      z1: zz,
      g: 0.1,
      wall: wl,
      holes: [
        [
          { u0: 0.5, u1: 3, v0: 0.1, v1: 2.35, door: 1, o: { door: dr, k: 2, steps: 0, t: 0.1 } },
          { u0: q - 1.3, u1: q - 0.4, v0: 0.1, v1: 2.1, door: 1, o: { door: dr, k: 2, steps: 0 } },
        ],
        [],
        [],
        [],
      ],
      o: { head: 0 },
    });
    P.gable(s, m, a, ya, a + q, ya + l, zz, (l / 2) * 0.95, 'x', { ends: [0.15, 0.15], eave: 0.2, wall: wl });
    if (loft)
      P.dormer(s, m, r, st, a + q / 2, ya + 0.2, zz + 0.1, 1.3, 1.1, 1.2, 0, {
        kind: 'gable',
        wall: wl,
        o: { glaze: 'case', head: 0, frame: 0 },
      });
    B.push([a, ya, a + q, ya + l]);
    if (flip) left = a + q + 0.5;
    else right = a - 0.5;
  }
  const mid = yb + Math.min(3, L * 0.35),
    wide = right - left;
  if (L > 6 && wide > 3.4) {
    const what = r.pick(['beds', 'beds', 'lawn', 'glass']);
    if (what === 'glass' || r.chance(0.25)) {
      const gxx = flip ? right - 2.6 : left,
        gl = Math.min(4.4, D - mid - 1.2);
      if (gl > 2.4) {
        const n = note(s);
        glasshouse(s, m, r, gxx, mid, gxx + 2.5, mid + gl);
        if (y.T.y < y.T.when([2, 15], 'glass')) drop(s, n);
        B.push([gxx, mid, gxx + 2.5, mid + gl]);
        if (flip) right = gxx - 0.4;
        else left = gxx + 2.9;
      }
    }
    if (what !== 'lawn' && right - left > 2) {
      const e = Math.min(D - 0.9, mid + 5);
      Y.beds(s, y, left + 0.1, mid, right - 0.1, e);
      if (D - e > 2.6) Y.tree(s, y, (left + right) / 2, D - 1.7, r.range(4, 5.5), {});
    } else if (right - left > 3) {
      const N = wide > 7 ? 2 : 1;
      for (let i = 0; i < N; i++) {
        const X = left + ((right - left) * (i + 0.5)) / N,
          hh = r.range(5.5, 8),
          old = y.T.odds('old tree', i),
          room = D - 2.6 - yb;
        if (old < 0.7 && room > 3) {
          r.chance(0.3);
          /* an old one: as wide as the plot will bear, and not over the neighbours' */ const at =
              D - Math.min(4.2, 1.6 + room * 0.5),
            tall = 10 + 6.5 * y.T.odds('how big', i),
            wide = Math.min(tall * 0.4, X + 0.5, W - X + 0.5, D - at + 0.2, at - yb + 1.4),
            h = Math.min(tall, wide * 3.2);
          Y.tree(s, y, X, at, h, { wide: (wide * 0.93) / h, base: 0.3, span: 42, when: [1, 5] });
        } else if (r.chance(0.3)) Y.conifer(s, y, X, D - 2.3, hh);
        else Y.tree(s, y, X, D - 2.6, Math.min(hh, Math.min(X, W - X) * 3), { wide: 0.32 });
      }
    }
  }
  Y.toLet(s, y, clamp(gx + (gx > W / 2 ? -gw - 1.4 : gw + 1.4), 1.2, W - 1.2), 0.95, 0.2, { w: 0.85, h: 0.95 });
  if (L > 5 && r.chance(0.6)) Y.washing(s, y, left + 0.4, yb + 1.1, Math.min(right, left + 7), yb + 1.1);
  if (r.chance(0.6)) Y.butt(s, y, flip ? x1 - 0.5 : x0 + 0.5, y1 + 0.45);
}
