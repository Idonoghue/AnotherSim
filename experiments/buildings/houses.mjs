// Houses about 1880 to 1975, and rowhouses. Same idea as walkup.mjs: a style sets the odds, separate choices do the
// rest, and years and neglect stay apart.
import { srgb } from './shade.mjs';
import * as P from './parts.mjs';
import { grown, creeper, hedge } from './plants.mjs';
import {
  face,
  wall,
  columns,
  mold,
  bay,
  turret,
  balcony,
  crest,
  steps,
  entrance,
  roofLife,
  pickStyle,
  yearsOf,
  gaps,
} from './walkup.mjs';
import { cos, pow, sin } from '../prototype/core/sums.mjs';
const { ground, gable, hip, chimney, curb, clutter } = P;

const PAINT = [0xe4dcc8, 0xd8c8a0, 0xa8b8b0, 0xc8a890, 0xd8d4cc, 0x98a888, 0x8898a8, 0xb89870],
  RICH = [0x744a40, 0x5c6c50, 0x8c7848, 0x6c5870, 0x4c6470, 0xa8704c, 0x9c8c5c],
  BRICK = [0x8c4636, 0x9c5a3e, 0x7a4438, 0xa07050],
  WHITE = [0xe4e0d4, 0xdcd4c0, 0xd8d4c8],
  SLATE = [0x5c5450, 0x4a4e52, 0x6a5040, 0x4c5a50, 0x5a4a44];
export const HOUSES = {
  farm: {
    w: 2.5,
    built: [1880, 1920],
    wall: 'clap',
    hex: [...PAINT, 0xe8e4d8],
    trim: WHITE,
    slate: SLATE,
    trees: ['round', 'vase'],
    vine: 0.25,
  },
  queenanne: {
    w: 2.5,
    min: 11,
    built: [1885, 1908],
    wall: 'clap',
    hex: [...PAINT, ...RICH],
    trim: [...WHITE, 0xc8b088],
    slate: [...SLATE, 0x6c4438],
    trees: ['round', 'vase'],
    vine: 0.4,
  },
  empire: {
    w: 1,
    min: 10,
    built: [1875, 1892],
    wall: 'clap',
    hex: [...PAINT, 0x9c7c64],
    trim: WHITE,
    slate: [0x4a4e52, 0x5a4a44, 0x4c5a50],
    trees: ['vase', 'round'],
    vine: 0.3,
  },
  foursquare: {
    w: 3,
    built: [1902, 1928],
    wall: 'clap',
    hex: [...PAINT, 0xa88c64, 0x7c8468],
    trim: WHITE,
    slate: [...SLATE, 0x7a4a3c],
    trees: ['round', 'vase'],
    vine: 0.3,
  },
  bungalow: {
    w: 3,
    built: [1908, 1932],
    wall: 'clap',
    hex: [0x8c7850, 0x6c7454, 0x94694c, 0xa89c80, 0x7c5c44, 0xb8a888],
    trim: [0xd8ccb0, 0xc8bc9c, 0x5c4a38],
    slate: [0x6a5040, 0x4c5a50, 0x5c5450],
    trees: ['round', 'conifer'],
    vine: 0.35,
  },
  tudor: {
    w: 1.5,
    min: 10.5,
    built: [1922, 1940],
    wall: 'brick',
    hex: [0x7a4438, 0x94604a, 0xa07c5c, 0x6c4238],
    trim: [0xb8aa94, 0xa89c88],
    slate: [0x5c5450, 0x6a5040, 0x4a4e52, 0x7a4a3c],
    trees: ['conifer', 'round'],
    vine: 0.75,
  },
  colonial: {
    w: 2,
    min: 11,
    built: [1920, 1955],
    wall: 'clap',
    hex: [0xe4e0d4, 0xe0d4b4, 0xa8b0a8, 0x98a4b0, 0xe8e4dc],
    trim: WHITE,
    slate: SLATE,
    trees: ['round', 'vase'],
    vine: 0.35,
    shut: 0.85,
  },
  spanish: {
    w: 1.3,
    min: 11.5,
    built: [1920, 1936],
    wall: 'plain',
    hex: [0xd8c4a0, 0xd4a888, 0xe0d8c4, 0xd8b870],
    trim: [0xa07858, 0x8c5c44],
    slate: [0xa05c40, 0x984e38, 0xac6c48],
    trees: ['palm', 'palm', 'column'],
    vine: 0.6,
  },
  cape: {
    w: 2,
    built: [1936, 1956],
    wall: 'clap',
    hex: [0xe4e0d4, 0xa0a49c, 0x8c9ca8, 0xc8b890, 0xb0785c],
    trim: WHITE,
    slate: SLATE,
    trees: ['round', 'conifer'],
    vine: 0.25,
    shut: 0.8,
  },
  ranch: {
    w: 2,
    min: 12.5,
    built: [1950, 1975],
    wall: 'brick',
    hex: [0xa86a50, 0xc8b494, 0xb08c78, 0xc0a890, 0x9c7460],
    trim: [0xd0ccc0, 0xc0b8a8, 0x7c6450],
    slate: [0x6a625c, 0x7c7468, 0x5c5450, 0x7a5c4c],
    trees: ['conifer', 'round'],
    vine: 0.1,
  },
  modern: {
    w: 1,
    min: 12.5,
    built: [1954, 1974],
    wall: 'clap',
    hex: [0x7c5c40, 0x8c6c4c, 0x6c7464, 0xa8a090],
    trim: [0x4c4038, 0xc8c4b8],
    slate: [0x6a625c, 0x5c5450],
    trees: ['conifer', 'round'],
    vine: 0.15,
  },
};
const setup = (s, r, st, Y, hex) => {
  const m = P.mats(s, r, st, {
    wall: Y.wall,
    hex: hex ?? r.pick(Y.hex),
    trim: r.pick(Y.trim),
    roof: r.pick(Y.slate ?? SLATE),
  });
  m.infill = m.wall;
  m.newframe = m.M('plain', 0xd8dad8, { old: 0, age: 0.1 });
  m.leaf = s.material({ type: 'leaf', c: srgb(0x50703a), age: 0 });
  return m;
};

// Two-slope barn roof, for Dutch colonials.
function gambrel(s, x0, y0, x1, y1, z, rise, axis, roof, wallM, over = 0.35) {
  const Q = axis === 'x' ? (a, b, c) => [a, b, c] : (a, b, c) => [b, a, c],
    [a0, a1, b0, b1] = axis === 'x' ? [x0, x1, y0, y1] : [y0, y1, x0, x1],
    w = b1 - b0,
    p = [
      [b0 - 0.45, z - 0.35],
      [b0 + w * 0.16, z + rise * 0.66],
      [(b0 + b1) / 2, z + rise],
      [b1 - w * 0.16, z + rise * 0.66],
      [b1 + 0.45, z - 0.35],
    ];
  for (let i = 0; i < 4; i++) {
    const [b, c] = p[i],
      [d, e] = p[i + 1];
    s.quad(
      Q(a0 - over, b, c + 0.16),
      Q(a1 + over, b, c + 0.16),
      Q(a1 + over, d, e + 0.16),
      Q(a0 - over, d, e + 0.16),
      roof,
    );
    s.quad(Q(a0 - over, b, c), Q(a1 + over, b, c), Q(a1 + over, d, e), Q(a0 - over, d, e), wallM);
    for (const a of [a0 - over, a1 + over]) s.quad(Q(a, b, c), Q(a, d, e), Q(a, d, e + 0.16), Q(a, b, c + 0.16), wallM);
  }
  for (const a of [a0, a1]) {
    const q = [[b0, z], ...p.slice(1, 4), [b1, z]];
    for (let i = 1; i < 4; i++) s.tri(Q(a, ...q[0]), Q(a, ...q[i]), Q(a, ...q[i + 1]), wallM);
  }
}
// Single slope from the front (y0) up to the back, or the other way round.
function shedRoof(s, x0, y0, x1, y1, za, zb, roof, wallM, over = 0.45) {
  const k = (zb - za) / (y1 - y0),
    A = [x0 - over, y0 - over, za - k * over],
    B = [x1 + over, y0 - over, za - k * over],
    C = [x1 + over, y1 + over, zb + k * over],
    D = [x0 - over, y1 + over, zb + k * over],
    up = p => [p[0], p[1], p[2] + 0.24];
  s.quad(up(A), up(B), up(C), up(D), roof);
  s.quad(A, B, C, D, wallM);
  for (const [p, q] of [
    [A, B],
    [B, C],
    [C, D],
    [D, A],
  ])
    s.quad(p, q, up(q), up(p), wallM);
  const lo = Math.min(za, zb);
  for (const x of [x0, x1]) s.tri([x, y0, lo], [x, y1, lo], za < zb ? [x, y1, zb] : [x, y0, za], wallM);
  const y = za < zb ? y1 : y0;
  s.quad([x0, y, lo], [x1, y, lo], [x1, y, Math.max(za, zb)], [x0, y, Math.max(za, zb)], wallM);
}

export function house(s, r, W, D, st) {
  const name = pickStyle(r, HOUSES, st, W, D),
    Y = HOUSES[name];
  if (s.info) s.info.name = name;
  st = { ...st, age: st.age ?? st.roll.range(0.15, 0.55), old: yearsOf(st, Y.built) };
  const O = st.old || 0,
    hist = st.hist.fork();
  const m = setup(s, r, st, Y),
    M = m.M,
    flip = r.chance(0.5),
    mx = x => (flip ? W - x : x),
    R2 = (a, b) => (flip ? [W - b, W - a] : [a, b]),
    accent = M(Y.wall === 'brick' ? 'plain' : Y.wall, r.pick(name === 'queenanne' ? RICH : Y.hex)),
    dkw = M('plain', 0x4a382c),
    brick = M('brick', r.pick(BRICK)),
    stuc = M('plain', r.pick([0xd8ccb0, 0xccb898])),
    cbrick = M('brick', 0x8c5040),
    door = M('plain', r.pick([0x5a3020, 0x2c3c34, 0x7c2c28, 0x2c3c5c, 0x3a2c28, 0xc8b070]));
  const wild = !!st.wild,
    drive = ['ranch', 'modern'].includes(name)
      ? 0
      : r.chance(name === 'farm' || name === 'queenanne' || name === 'empire' ? 0.35 : 0.75) && W > 11.5,
    L = 1.1,
    X = W - (drive ? 3.2 : 1.1),
    w = X - L,
    setb = Math.max(2.4, r.range(4.6, 6.6) - Math.max(0, 25 - D) * 0.5); // small lots pull the house forward
  const lawn = r.pick([0x46603a, 0x4c6638, 0x506434]);
  ground(s, 0, 0, W, D, 'grass', st.vac ? 0x5a5c38 : lawn, 0.02, { dry: st.vac ? 0.8 : st.age > 0.6 ? 0.35 : 0 });
  const V = [],
    g = { ranch: 0.3, modern: 0.25, cape: 0.5, spanish: 0.4 }[name] ?? 0.75,
    fh = r.pick([2.8, 2.95]),
    lintel = Y.wall === 'brick' ? 'flat' : name === 'queenanne' || name === 'empire' ? 'hood' : 'flat';
  const shut = r.chance(Y.shut ?? 0) ? M('plain', r.pick([0x2c4434, 0x2c3444, 0x3a2c28, 0x5c2c28])) : 0,
    o = {
      lintel: name === 'spanish' || name === 'modern' ? 0 : lintel,
      lin: m.trim,
      fh,
      frame: name === 'tudor' || name === 'modern' ? dkw : m.trim,
      spD: 0,
      shut,
      ac: 0,
      box: r.chance(0.2),
      rail: name === 'ranch' || name === 'modern' ? 0 : 0.5,
      light: name === 'ranch' || name === 'modern' ? 1.5 : 1.1,
    };
  const winW = r.pick([1, 1.15, 1.3]),
    winH = name === 'ranch' || name === 'modern' ? 1.3 : r.pick([1.45, 1.6]),
    sill = fh - winH - 0.55,
    arched = name === 'spanish' && r.chance(0.6),
    rows = (z, n) =>
      Array.from({ length: n }, (_, i) => ({ z: z + i * fh + sill, h: winH, sill, arch: arched && i === 0 })),
    lay = {
      kind: r.pick(['even', 'even', name === 'colonial' ? 'even' : 'pairs']),
      bay: r.pick([2.4, 2.8, 3.2]),
      w: winW,
      edge: 0.5,
    };
  // A volume: walls with windows, dark inside. Rooflines are added separately, so volumes can overlap freely.
  const vol = (a, y0, b, y1, n, x = {}) => {
    const [x0, x1] = R2(a, b),
      z0 = x.z0 ?? 0,
      z1 = x.z1 ?? g + n * fh;
    V.push({ x0, y0, x1, y1, z0, z1, n, ...x });
    return V.at(-1);
  };
  const doors = [];
  let top = 0;
  const draw = v => {
    const { x0, y0, x1, y1, z1, n } = v,
      wm = v.wall ?? m.wall,
      F = [
        face(s, [x0, y0], [x1, y0]),
        face(s, [x1, y0], [x1, y1], 1, 1, 1),
        face(s, [x1, y1], [x0, y1], 1, 1, 2),
        face(s, [x0, y1], [x0, y0], 1, 1, 3),
      ];
    s.box(x0 + 0.3, y0 + 0.3, v.z0, x1 - 0.3, y1 - 0.3, z1 - 0.05, m.dark);
    s.mass(x0, y0, v.z0, x1, y1, z1);
    v.F = F;
    for (const f of F) {
      const ins = u => {
        const p = f.at(u, 0, 0.25);
        return V.some(q => q !== v && p[0] > q.x0 && p[0] < q.x1 && p[1] > q.y0 && p[1] < q.y1 && q.z1 >= z1 - 0.3);
      };
      if (ins(0.3) && ins(f.W / 2) && ins(f.W - 0.3)) continue;
      const skip = [...(v.skip?.[f.side] ?? [])];
      if (f.side === 0)
        for (const d of doors)
          if (Math.abs(d.y - y0) < 0.05 && d.x > x0 && d.x < x1) skip.push([d.x - x0 - 1, d.x - x0 + 1]);
      if (!v.z0) f.box(-0.05, 0, f.W + 0.05, g, -0.3, 0.07, v.base ?? (name === 'bungalow' ? brick : m.stone));
      const cols =
          v.cols?.[f.side] ?? columns(f.W, f.side === 0 ? lay : { ...lay, kind: 'even', bay: lay.bay + 0.5 }, skip),
        rw = v.rows ?? rows(Math.max(g, v.z0), n),
        oo = { ...o, wall: wm, plainSide: f.side === 2 };
      const upper = v.upper && n > 1 ? Math.max(g, v.z0) + (n - 1) * fh : z1;
      wall(
        f,
        m,
        r,
        st,
        v.z0 ? v.z0 : g,
        upper,
        cols,
        rw.filter(q => q.z < upper),
        oo,
      );
      if (upper < z1) {
        wall(
          f,
          m,
          r,
          st,
          upper,
          z1,
          cols,
          rw.filter(q => q.z >= upper),
          { ...oo, wall: v.upper },
        );
        f.box(-0.05, upper - 0.1, f.W + 0.05, upper + 0.12, 0, 0.1, v.upper === stuc ? dkw : m.trim);
        if (v.upper === stuc)
          for (let u = 0.1; u < f.W; u += 1.05)
            if (cols.every(c => u + 0.16 < c.u - c.w / 2 || u > c.u + c.w / 2))
              f.box(u, upper, u + 0.16, z1, 0, 0.07, dkw);
      }
      if (Y.wall === 'clap' && !v.wall) for (const u of [0, f.W]) f.box(u - 0.1, g, u + 0.1, z1, -0.1, 0.06, m.trim);
      climb(f, z1, cols, rw, skip);
    }
    top = Math.max(top, z1);
  };
  const vine = hist() < Y.vine,
    vineSide = hist.int(0, 3),
    vs = hist.fork();
  const climb = (f, z1, cols, rw, skip) => {
    if (!vine || (O < 0.15 && !st.ruin) || (f.side !== vineSide && f.side !== ((vineSide + 1) & 3)) || f.W < 3) return;
    creeper(
      s,
      f,
      vs,
      z1,
      [
        ...cols.flatMap(c => rw.map(y => [c.u - c.w / 2 - 0.12, c.u + c.w / 2 + 0.12, y.z - 0.1, y.z + y.h + 0.15])),
        ...skip.map(([a, b]) => [a, b, 0, 99]),
      ],
      {
        grow: Math.min(0.9, 0.85 * pow(O, 0.7) + 0.3 * (st.ruin || 0)),
        age: st.age,
        bare: st.bare,
        bloom: name === 'spanish' || name === 'cape',
        edge: true,
      },
    );
  };
  // Gable end trim and attic window. x, y: centre of the gable on the front wall.
  const gableEnd = (x, y, w, z, rise, k = {}) => {
    const f = face(s, [x - w / 2, y], [x + w / 2, y]),
      c = w / 2,
      d = 0.02;
    const slope = u => rise * (1 - Math.abs(u - c) / c);
    if (k.fill) f.tri([0.15, z, d], [w - 0.15, z, d], [c, z + rise - 0.12, d], k.fill);
    if (k.timber) {
      f.box(0, z - 0.1, w, z + 0.12, 0, 0.1, dkw);
      for (let u = 0.5; u < w - 0.3; u += 0.9)
        if (Math.abs(u - c) > 0.75) f.box(u - 0.08, z, u + 0.08, z + Math.max(0.1, slope(u) - 0.1), d, 0.09, dkw);
    }
    if (rise > 1.7 && k.win !== 0) {
      const h = Math.min(1.3, rise * 0.42),
        b = k.wide ? 0.9 : 0.45,
        zz = z + (k.low ?? 0.45);
      f.box(c - b - 0.14, zz - 0.14, c + b + 0.14, zz + h + 0.14, 0, 0.1, o.frame);
      f.quad([c - b, zz, 0.12], [c + b, zz, 0.12], [c + b, zz + h, 0.12], [c - b, zz + h, 0.12], m.glass, r());
      if (k.wide) f.box(c - 0.06, zz, c + 0.06, zz + h, 0.1, 0.16, o.frame);
    }
    if (k.lace)
      for (let u = 0.4; u < w - 0.3; u += 0.45) {
        const h = slope(u);
        if (h > 0.3) f.box(u - 0.1, z + h - 0.42, u + 0.1, z + h - 0.08, 0.3, 0.38, m.trim);
      }
    if (k.brackets)
      for (const u of [0.05, c, w - 0.05])
        f.box(u - 0.1, z + slope(u) - 0.45, u + 0.1, z + slope(u) - 0.15, 0, 0.55, m.trim);
  };
  // Dormer looking out of a slope. side 0 faces the street, 1 the right, 3 the left.
  const dormer = (x, y, z, w, h, d, side = 0, kind = 'gable') => {
    s.push(x, y, 0, side);
    s.box(-w / 2, 0, z, w / 2, d, z + h, m.wall);
    s.quad(
      [-w / 2 + 0.22, -0.03, z + 0.3],
      [w / 2 - 0.22, -0.03, z + 0.3],
      [w / 2 - 0.22, -0.03, z + h - 0.15],
      [-w / 2 + 0.22, -0.03, z + h - 0.15],
      m.glass,
      r(),
    );
    const n = Math.max(1, Math.round(w / 1.2));
    for (let i = 0; i <= n; i++) {
      const u = -w / 2 + 0.15 + ((w - 0.3) * i) / n;
      s.box(u - 0.08, -0.08, z + 0.2, u + 0.08, 0, z + h, m.trim);
    }
    s.box(-w / 2, -0.08, z + 0.12, w / 2, 0, z + 0.3, m.trim);
    if (kind === 'gable') gable(s, -w / 2, 0, w / 2, d, z + h, w * 0.42, 'y', m.shingle, m.wall, 0.22, 0.12);
    else if (kind === 'hip') hip(s, -w / 2, 0, w / 2, d, z + h + 0.1, w * 0.34, 99, m.shingle, 0.25, m.shingle);
    else {
      s.quad(
        [-w / 2 - 0.2, -0.3, z + h],
        [w / 2 + 0.2, -0.3, z + h],
        [w / 2 + 0.2, d, z + h + d * 0.22],
        [-w / 2 - 0.2, d, z + h + d * 0.22],
        m.shingle,
      );
      s.quad(
        [-w / 2 - 0.2, -0.3, z + h - 0.12],
        [w / 2 + 0.2, -0.3, z + h - 0.12],
        [w / 2 + 0.2, -0.3, z + h],
        [-w / 2 - 0.2, -0.3, z + h],
        m.trim,
      );
      for (const e of [-1, 1])
        s.tri([(e * w) / 2, 0, z + h], [(e * w) / 2, d, z + h], [(e * w) / 2, d, z + h + d * 0.22], m.wall);
    }
    s.pop();
  };
  // Porch in front of a wall at y. wrap: 'L' or 'R' carries it round that side for len metres.
  const porch = (x0, x1, y, dp, k) => {
    const zf = g - 0.12,
      h = k.h ?? 2.55,
      zt = zf + h,
      yo = y - dp,
      rail = k.rail ?? 1,
      pm = m.trim,
      sg = k.wrap === 'L' ? -1 : 1,
      xw = k.wrap ? (sg > 0 ? x1 : x0) : 0,
      xo = xw + sg * dp,
      A = k.wrap === 'L' ? xo : x0,
      B = k.wrap === 'R' ? xo : x1;
    s.box(A, yo, zf - 0.18, B, y, zf, m.wood);
    s.box(A + 0.15, yo + 0.15, 0, B - 0.15, y, zf - 0.18, m.dark);
    if (k.wrap) {
      s.box(Math.min(xw, xo), y, zf - 0.18, Math.max(xw, xo), y + k.len, zf, m.wood);
      s.box(Math.min(xw, xo) + 0.1, y, 0, Math.max(xw, xo) - 0.1, y + k.len - 0.1, zf - 0.18, m.dark);
    }
    const post = (x, yy) => {
      if (k.post === 'pier') {
        s.box(x - 0.3, yy - 0.3, 0, x + 0.3, yy + 0.3, zf + 1, brick);
        s.box(x - 0.34, yy - 0.34, zf + 1, x + 0.34, yy + 0.34, zf + 1.1, m.stone);
        s.box(x - 0.17, yy - 0.17, zf + 1.1, x + 0.17, yy + 0.17, zt, pm);
      } else if (k.post === 'round') {
        s.cyl(x, yy, zf, 0.17, zt, 0.13, 8, pm);
        s.box(x - 0.22, yy - 0.22, zt - 0.14, x + 0.22, yy + 0.22, zt, pm);
      } else if (k.post === 'arch') {
        s.box(x - 0.28, yy - 0.22, 0, x + 0.28, yy + 0.22, zt, m.wall);
      } else s.box(x - 0.1, yy - 0.1, zf, x + 0.1, yy + 0.1, zt, pm);
    };
    const n = Math.max(1, Math.round((B - A) / (k.post === 'pier' ? 3.6 : 2.5))),
      P0 = [];
    for (let i = 0; i <= n; i++) {
      const x = A + 0.2 + ((B - A - 0.4) * i) / n;
      P0.push(x);
      post(x, yo + 0.2);
    }
    if (k.wrap) for (let yy = yo + 2.6; yy < y + k.len; yy += 2.5) post(xo - sg * 0.2, yy);
    if (k.post === 'arch')
      for (let i = 0; i < n; i++) {
        const a = P0[i] + 0.28,
          b = P0[i + 1] - 0.28,
          f = face(s, [0, yo], [1, yo]),
          c = (a + b) / 2,
          R = (b - a) / 2,
          H = Math.min(R, 0.9);
        f.box(a, zt - 0.25, b, zt, -0.4, 0, m.wall);
        for (let e = 0; e < 8; e++) {
          const q = t => [c - cos((t / 8) * Math.PI) * R, zt - 0.25 - H + sin((t / 8) * Math.PI) * H, 0];
          f.tri([e < 4 ? a : b, zt - 0.24, 0], q(e), q(e + 1), m.wall);
        }
      }
    s.box(A, yo, zt - 0.02, B, yo + 0.3, zt + 0.24, k.post === 'arch' ? m.wall : pm);
    if (k.wrap)
      s.box(Math.min(xo, xo - sg * 0.3), yo, zt - 0.02, Math.max(xo, xo - sg * 0.3), y + k.len, zt + 0.24, pm);
    else for (const x of [A, B - 0.3]) s.box(x, yo, zt - 0.02, x + 0.3, y, zt + 0.24, k.post === 'arch' ? m.wall : pm);
    if (rail && k.post !== 'arch')
      for (let i = 0; i < n; i++) {
        const a = P0[i],
          b = P0[i + 1];
        if (k.door > a - 0.3 && k.door < b + 0.3) continue;
        if (k.post === 'pier') s.box(a, yo + 0.1, zf, b, yo + 0.3, zf + 0.75, r.chance(0.5) ? brick : m.wall);
        else {
          s.box(a, yo + 0.16, zf + 0.78, b, yo + 0.26, zf + 0.88, pm);
          for (let u = a + 0.3; u < b - 0.1; u += 0.36)
            s.box(u - 0.04, yo + 0.18, zf, u + 0.04, yo + 0.25, zf + 0.8, pm);
        }
      }
    const e = 0.35,
      z0 = zt + 0.24,
      rise = k.rise ?? dp * 0.38;
    if (k.roof === 'gable') gable(s, A, yo, B, y, z0, (B - A) * 0.24, 'y', m.shingle, k.fill ?? m.wall, 0.35, 0.14);
    else if (k.roof === 'deck') {
      s.box(A - 0.1, yo - 0.1, z0, B + 0.1, y, z0 + 0.18, pm, 0, m.roof);
      curb(s, A, yo, B, y, z0 + 0.18, 0.16, pm, 0.2, 0.1);
      if (k.deckRail) balcony(face(s, [A, y], [B, y]), m, 0, B - A, z0 + 0.3, dp, 'rail', pm);
    } else {
      const xe = k.wrap ? xo + sg * e : 0,
        a = k.wrap === 'L' ? xe : A - e,
        b = k.wrap === 'R' ? xe : B + e,
        ia = k.wrap === 'L' ? xw : k.wrap ? A - e : A + (k.roof === 'hip' ? dp * 0.8 : -e),
        ib = k.wrap === 'R' ? xw : k.wrap ? B + e : B - (k.roof === 'hip' ? dp * 0.8 : -e),
        q = (P1, P2, P3, P4) => {
          s.quad(P1, P2, P3, P4, m.shingle);
          s.quad(...[P1, P2].map(p => [p[0], p[1], p[2] - 0.16]), P2, P1, pm);
        };
      q([a, yo - e, z0], [b, yo - e, z0], [ib, y + 0.02, z0 + rise], [ia, y + 0.02, z0 + rise]);
      if (k.wrap)
        q([xe, yo - e, z0], [xe, y + k.len + e, z0], [xw, y + k.len + e, z0 + rise], [xw, y + 0.02, z0 + rise]);
      else if (k.roof === 'hip') {
        s.tri([a, yo - e, z0], [a, y, z0], [ia, y, z0 + rise], m.shingle);
        s.tri([b, yo - e, z0], [b, y, z0], [ib, y, z0 + rise], m.shingle);
      } else for (const x of [A, B]) s.tri([x, yo, z0], [x, y, z0], [x, y, z0 + rise], pm);
      s.quad([a, yo - e, z0 - 0.15], [b, yo - e, z0 - 0.15], [b, y, z0 - 0.15], [a, y, z0 - 0.15], pm);
    }
    if (k.door !== undefined) {
      for (let i = 0; i < 3; i++)
        s.box(k.door - 0.8, yo - 0.3 * (i + 1), 0, k.door + 0.8, yo - 0.3 * i, (zf * (3 - i)) / 3.6, m.concrete);
      s.lamp(k.door, y - 0.6, zf + 2.3, 2.2, [1, 0.7, 0.4], 7);
    }
    if (O > 0.3 && k.post !== 'arch' && !k.wrap && k.roof !== 'deck' && hist() < 0.28 * O) {
      const f = face(s, [A, yo + 0.3], [B, yo + 0.3]);
      f.box(0.1, zf, f.W - 0.1, zf + 0.8, 0, 0.1, m.wall);
      f.quad([0.2, zf + 0.8, 0.05], [f.W - 0.2, zf + 0.8, 0.05], [f.W - 0.2, zt, 0.05], [0.2, zt, 0.05], m.glass, 0.6);
      for (let u = 0.1; u < f.W; u += 1.1) f.box(u, zf, u + 0.12, zt, 0, 0.13, m.newframe);
    }
  };
  const doorAt = (x, y, k = {}) => {
    doors.push({ x, y });
    const f = face(s, [x - 0.55, y], [x + 0.55, y]);
    f.box(-0.12, g, 1.22, g + 2.25, 0, 0.14, k.trim ?? m.trim);
    f.box(0, g, 1.1, g + 2.05, 0.1, 0.2, door);
    if (k.steps !== 0)
      for (let i = 0; i < Math.round(g / 0.2); i++)
        f.box(-0.35, 0, 1.45, g - i * 0.2, 0.1 + i * 0.3, 0.4 + i * 0.3, m.concrete);
  };
  const y0 = setb + (['bungalow', 'foursquare', 'farm', 'queenanne'].includes(name) ? 1.6 : 0),
    Dm = D - y0 - Math.min(6.5, Math.max(2.4, 6.5 - (25 - D) * 0.6));
  let back,
    path = mx(L + w / 2),
    porchFront = y0;
  const chim = (x, y, z0, z1, k = 0.85) => chimney(s, x, y, z0, z1, { ...m, red: r.chance(0.8) ? cbrick : m.stone }, k);
  const rake = r.range(0.42, 0.56);

  if (name === 'foursquare') {
    const d = Math.min(Dm, r.range(8.5, 10.5)),
      two = r.chance(0.35),
      ground1 = r.pick([null, null, brick, stuc]),
      v = vol(L, y0, X, y0 + d, 2, {
        wall: ground1 ?? m.wall,
        upper: ground1 || two ? (ground1 ? m.wall : accent) : null,
      }),
      dx = mx(L + w * r.pick([0.25, 0.5, 0.75]));
    doorAt(dx, y0, { steps: 0 });
    draw(v);
    const z = v.z1,
      rise = Math.min(w, d) * 0.5 * r.pick([0.55, 0.65]);
    hip(s, v.x0, v.y0, v.x1, v.y1, z + 0.1, rise, 99, m.shingle, 0.8, m.trim);
    const kind = r.pick(['hip', 'hip', 'gable', 'shed']),
      sl = rise / (Math.min(w, d) / 2 + 0.8),
      dz = z + 0.1 + 1.9 * sl;
    dormer((v.x0 + v.x1) / 2, y0 + 1.1, dz, r.pick([1.8, 2.6]), 1.15, 2.4, 0, kind);
    if (r.chance(0.5)) dormer(v.x1 - 1.1, y0 + d / 2, dz, 1.8, 1.1, 2.4, 1, kind);
    if (r.chance(0.4)) dormer(v.x0 + 1.1, y0 + d / 2, dz, 1.8, 1.1, 2.4, 3, kind);
    chim(v.x0 + w * 0.3, y0 + d * 0.6, z, z + rise + 1.2);
    const full = r.chance(0.7),
      pw = full ? [v.x0, v.x1] : [Math.max(v.x0, dx - 2), Math.min(v.x1, dx + 2)];
    porch(...pw, y0, r.range(2, 2.6), {
      post: r.pick(['round', 'pier', 'square']),
      roof: r.pick(['hip', 'shed', 'hip', full ? 'hip' : 'gable']),
      door: dx,
    });
    path = dx;
    back = y0 + d;
    porchFront = y0 - 2.6;
  } else if (name === 'farm') {
    const plan = r.pick(['front', 'L', 'L', 'side', 'T']),
      d = Math.min(Dm, r.range(8, 11)),
      n = r.chance(0.8) ? 2 : 1;
    let dx;
    if (plan === 'front') {
      const ww = Math.min(w, r.range(6.4, 8.2)),
        a = L + (w - ww) * 0.5,
        v = vol(a, y0, a + ww, y0 + d, n),
        rise = ww * rake;
      dx = mx(a + ww * r.pick([0.25, 0.75]));
      doorAt(dx, y0, { steps: 0 });
      draw(v);
      gable(s, v.x0, v.y0, v.x1, v.y1, v.z1, rise, 'y', m.shingle, m.wall, 0.45);
      gableEnd((v.x0 + v.x1) / 2, y0, ww, v.z1, rise, { lace: r.chance(0.35) });
      porch(v.x0, v.x1, y0, 2, { post: r.pick(['square', 'round']), roof: r.pick(['shed', 'hip']), door: dx });
      chim((v.x0 + v.x1) / 2 + 0.3, y0 + d * 0.6, v.z1, v.z1 + rise + 1);
    } else if (plan === 'side') {
      const dd = Math.min(d, 7.6),
        v = vol(L, y0, X, y0 + dd, n),
        rise = dd * rake;
      dx = mx(L + w / 2);
      doorAt(dx, y0, { steps: 0 });
      draw(v);
      gable(s, v.x0, v.y0, v.x1, v.y1, v.z1, rise, 'x', m.shingle, m.wall, 0.4);
      if (r.chance(0.5)) {
        gable(s, dx - 1.6, y0 - 0.1, dx + 1.6, y0 + dd / 2, v.z1, 2.2, 'y', m.shingle, m.wall, 0.3);
        gableEnd(dx, y0 - 0.1, 3.2, v.z1, 2.2, { low: 0.35 });
      }
      const e = vol(L + w * 0.2, y0 + dd - 0.1, L + w * 0.75, Math.min(D - 5, y0 + dd + 4.5), 1);
      draw(e);
      gable(s, e.x0, e.y0 - 1.5, e.x1, e.y1, e.z1, 1.9, 'y', m.shingle, m.wall, 0.3);
      porch(v.x0 + (r.chance(0.5) ? 0 : w * 0.2), v.x1 - (r.chance(0.5) ? 0 : w * 0.2), y0, 2, {
        post: 'square',
        roof: 'shed',
        door: dx,
      });
      for (const q of r.chance(0.5) ? [0.06, 0.94] : [0.5]) chim(v.x0 + w * q, y0 + dd / 2, v.z1, v.z1 + rise + 1);
    } else {
      const ww = w * 0.48,
        v = vol(L, y0 - (plan === 'T' ? 0 : 1.2), L + ww, y0 + d, n),
        q = vol(L + ww - 0.1, y0 + 1.8, X, y0 + d - 1.6, r.chance(0.6) ? n : 1);
      dx = mx(L + ww + 1.2);
      doorAt(dx, y0 + 1.8, { steps: 0 });
      const rise = ww * (rake + 0.1);
      draw(v);
      draw(q);
      gable(s, v.x0, v.y0, v.x1, v.y1, v.z1, rise, 'y', m.shingle, m.wall, 0.4);
      gableEnd((v.x0 + v.x1) / 2, v.y0, ww, v.z1, rise, { lace: r.chance(0.4), win: rise > 2 ? 1 : 0 });
      const [ga, gb] = R2(L + ww * 0.5, X),
        qr = (q.y1 - q.y0) * 0.44;
      gable(s, ga, q.y0, gb, q.y1, q.z1, qr, 'x', m.shingle, m.wall, 0.35);
      const [pa, pb] = R2(L + ww, X);
      porch(pa, pb, y0 + 1.8, 2, { post: 'square', roof: 'shed', door: dx });
      if (r.chance(0.5))
        bay(s, v.F[0], m, r, st, ww / 2, 2.2, 0.9, 0.05, g + fh - 0.2, rows(g, 1), 'cant', {
          ...o,
          wall: m.wall,
          spand: null,
          cap: m.trim,
          capRoof: m.shingle,
        });
      chim(mx(L + ww + 1), (q.y0 + q.y1) / 2, q.z1, Math.max(v.z1 + rise, q.z1 + qr) + 0.7);
    }
    path = dx;
    back = y0 + d;
    porchFront = y0 - 2;
  } else if (name === 'queenanne') {
    const d = Math.min(Dm, r.range(9.5, 11.5)),
      up = r.chance(0.6) ? accent : null,
      gw = w * r.range(0.42, 0.5),
      out = r.range(0.8, 1.4),
      v = vol(L, y0, X, y0 + d, 2, { upper: up }),
      e = vol(X - gw, y0 - out, X, y0 + 4, 2, { upper: up }),
      z = v.z1,
      dx = mx(L + w * 0.36),
      rise = Math.min(w, d) * 0.5 * r.range(0.8, 1);
    doorAt(dx, y0, { steps: 0 });
    draw(v);
    draw(e);
    hip(s, v.x0, v.y0, v.x1, v.y1, z + 0.1, rise, 99, m.shingle, 0.45, m.trim);
    const gr = gw * 0.62;
    gable(s, e.x0, e.y0, e.x1, y0 + d * 0.5, z, gr, 'y', m.shingle, up ?? m.wall, 0.4);
    gableEnd((e.x0 + e.x1) / 2, e.y0, gw, z, gr, {
      fill: r.chance(0.7) ? accent : null,
      lace: r.chance(0.6),
      wide: r.chance(0.5),
    });
    if (r.chance(0.6))
      bay(
        s,
        e.F[0],
        m,
        r,
        st,
        gw / 2,
        Math.min(3, gw - 0.8),
        0.9,
        0.05,
        g + fh * (r.chance(0.4) ? 2 : 1) - 0.25,
        rows(g, 2),
        'cant',
        { ...o, wall: m.wall, spand: null, cap: m.trim, capRoof: m.shingle, belts: 1 },
      );
    const tur = r.chance(0.65),
      wrap = r.chance(0.6),
      R = r.range(1.35, 1.7);
    if (tur)
      turret(
        s,
        m,
        r,
        st,
        mx(L + 0.5),
        y0 + 0.4,
        R,
        0,
        z + r.range(0.6, 1.8),
        rows(g, 2),
        { ...o, wall: r.chance(0.5) ? accent : m.wall, spand: null, cap: m.trim, dome: m.copper },
        r.chance(0.8) ? 'cone' : 'dome',
      );
    const [pa, pb] = R2(L + (tur ? R + 0.4 : 0), X - gw - 0.02);
    if (wrap && !tur && L > 0.9)
      porch(pa, pb, y0, 1.9, { post: r.pick(['square', 'round']), roof: 'shed', door: dx, h: 2.6 });
    else
      porch(pa, pb, y0, 2.1, {
        post: r.pick(['square', 'round']),
        roof: r.pick(['shed', 'deck', 'hip']),
        deckRail: 1,
        door: dx,
      });
    if (r.chance(0.6)) {
      const sd = flip ? 3 : 1,
        xx = flip ? v.x0 : v.x1;
      gable(
        s,
        sd === 1 ? xx - 3 : xx - 0.5,
        y0 + d * 0.55,
        sd === 1 ? xx + 0.5 : xx + 3,
        y0 + d * 0.9,
        z,
        2.1,
        'x',
        m.shingle,
        up ?? m.wall,
        0.25,
      );
    }
    chim(mx(L + w * 0.3), y0 + d * 0.5, z, z + rise + 1.2);
    chim(mx(L + w * 0.72), y0 + d * 0.7, z, z + rise + 0.9);
    path = dx;
    back = y0 + d;
    porchFront = y0 - 2.1;
  } else if (name === 'empire') {
    const d = Math.min(Dm, r.range(8.5, 10)),
      v = vol(L, y0, X, y0 + d, r.chance(0.6) ? 2 : 1),
      tw = 2.8,
      tow = r.chance(0.6),
      side = r.pick([0.5, 0.82]),
      tx = mx(L + w * side),
      dx = tow ? tx : mx(L + w * 0.5),
      z = v.z1;
    if (!tow) doorAt(dx, y0, { steps: 0 });
    if (tow) v.skip = { 0: [[tx - v.x0 - tw / 2 - 0.1, tx - v.x0 + tw / 2 + 0.1]] };
    draw(v);
    const seen = v.F;
    mold(seen, z - 0.25, 0.2, 0.25, m.trim);
    mold(seen, z - 0.05, 0.25, 0.5, m.trim);
    for (const f of seen) for (let u = 0.3; u < f.W; u += 0.9) f.box(u, z - 0.5, u + 0.16, z - 0.05, 0, 0.4, m.trim);
    hip(s, v.x0, v.y0, v.x1, v.y1, z + 0.2, 2.7, 0.95, m.shingle, 0.12, m.roof, { trim: m.trim, curb: 0.35 });
    for (const f of seen) {
      const n = Math.max(1, Math.round(f.W / 3));
      for (let i = 0; i < n; i++) {
        const u = (f.W * (i + 0.5)) / n,
          rd = i % 2;
        if (tow && f.side === 0 && Math.abs(v.x0 + u - tx) < tw * 0.75) continue;
        f.box(u - 0.62, z + 0.45, u + 0.62, z + 2.15, -1.2, 0.02, m.trim);
        f.quad(
          [u - 0.4, z + 0.65, 0.04],
          [u + 0.4, z + 0.65, 0.04],
          [u + 0.4, z + 1.95, 0.04],
          [u - 0.4, z + 1.95, 0.04],
          m.glass,
          r(),
        );
        crest(
          f,
          [
            [u - 0.8, 0],
            [u, rd ? 0.25 : 0.5],
            [u + 0.8, 0],
          ],
          z + 2.15,
          -1.2,
          0.1,
          m.trim,
          m.shingle,
        );
      }
    }
    if (tow) {
      const t = { x0: tx - tw / 2, x1: tx + tw / 2, y0: y0 - 0.7, y1: y0 + tw - 0.7 },
        zt = z + 2.8,
        T = [
          [t.x0, t.y0],
          [t.x1, t.y0],
          [t.x1, t.y1],
          [t.x0, t.y1],
        ];
      doorAt(dx, t.y0);
      T.forEach((p, i) => {
        const f = face(s, p, T[(i + 1) % 4]);
        f.box(0, 0, f.W, g, -0.2, 0.05, m.stone);
        wall(
          f,
          m,
          r,
          st,
          g,
          zt,
          i === 2 ? [] : [{ u: f.W / 2, w: 1.1 }],
          [...rows(g, v.n), { z: z + 0.7, h: 1.4, sill: 0.7, arch: 1 }].slice(i ? 0 : 1),
          o,
        );
        mold([f], zt - 0.15, 0.3, 0.35, m.trim);
      });
      s.box(t.x0 + 0.25, t.y0 + 0.25, 0, t.x1 - 0.25, t.y1 - 0.25, zt - 0.1, m.dark);
      s.mass(t.x0, t.y0, 0, t.x1, t.y1, zt);
      hip(s, t.x0, t.y0, t.x1, t.y1, zt + 0.2, r.pick([2.2, 3.4]), r.pick([0.7, 99]), m.shingle, 0.15, m.shingle, {
        trim: m.trim,
      });
      top = zt + 3;
    } else porch(dx - 2, dx + 2, y0, 1.8, { post: 'round', roof: 'deck', deckRail: 1, door: dx });
    if (r.chance(0.6))
      bay(
        s,
        v.F[0],
        m,
        r,
        st,
        mx(L + w * (side > 0.6 ? 0.28 : 0.2)) - v.x0,
        2.3,
        0.9,
        0.05,
        g + fh - 0.3,
        rows(g, 1),
        'cant',
        { ...o, wall: m.wall, spand: null, cap: m.trim },
      );
    chim(v.x0 + w * 0.15, y0 + d * 0.6, z + 1.5, z + 4);
    chim(v.x0 + w * 0.85, y0 + d * 0.6, z + 1.5, z + 4);
    path = dx;
    back = y0 + d;
    porchFront = y0 - 1.8;
  } else if (name === 'bungalow') {
    const d = Math.min(Dm + 1, r.range(9.5, 12)),
      kind = r.pick(['side', 'side', 'front', 'clip']),
      dp = 2.4,
      dx = mx(L + w * r.pick([0.3, 0.5, 0.7])),
      pier = r.chance(0.75) ? 'pier' : 'square',
      v = vol(L + 0.3, y0, X - 0.3, y0 + d, 1);
    doorAt(dx, y0, { steps: 0 });
    draw(v);
    const z = v.z1;
    if (kind === 'side') {
      const rise = ((d + dp) / 2) * r.range(0.42, 0.52),
        sl = rise / ((d + dp) / 2);
      gable(s, v.x0, y0 - dp, v.x1, v.y1, z, rise, 'x', m.shingle, m.wall, 0.7);
      porch(v.x0, v.x1, y0, dp, { post: pier, roof: 'none', h: z - g - 0.1, door: dx });
      const t = 1.6;
      dormer(
        (v.x0 + v.x1) / 2,
        y0 - dp + t,
        z + t * sl + 0.05,
        r.pick([2.4, 3.4, 4.4]),
        1.15,
        3.2,
        0,
        r.pick(['gable', 'shed', 'shed']),
      );
      chim(v.x0 + 0.1, y0 + d * 0.4, 0, z + rise * 0.8 + 1);
      for (const x of [v.x0, v.x1])
        for (let i = 0; i < 3; i++)
          s.box(
            x - 0.7,
            y0 - dp + (d + dp) * (0.15 + 0.35 * i) - 0.08,
            z + rise * [0.25, 0.8, 0.25][i] - 0.3,
            x + 0.7,
            y0 - dp + (d + dp) * (0.15 + 0.35 * i) + 0.08,
            z + rise * [0.25, 0.8, 0.25][i] - 0.12,
            m.trim,
          );
    } else {
      const ww = v.x1 - v.x0,
        rise = ww * r.range(0.24, 0.3);
      gable(s, v.x0, v.y0, v.x1, v.y1, z, rise, 'y', m.shingle, m.wall, 0.7);
      gableEnd((v.x0 + v.x1) / 2, y0, ww, z, rise, { brackets: 1, wide: 1, fill: accent, low: 0.3 });
      const half = kind === 'clip',
        [pa, pb] = half ? R2(L + 0.3, L + 0.3 + ww * 0.62) : [v.x0, v.x1];
      porch(pa, pb, y0, dp, { post: pier, roof: 'gable', fill: accent, door: Math.max(pa + 1, Math.min(pb - 1, dx)) });
      chim(v.x1 - 0.2, y0 + d * 0.45, 0, z + rise + 0.6);
      if (r.chance(0.4)) dormer(v.x1 - 1.4, y0 + d * 0.6, z + 0.6, 2, 0.8, 2, 1, 'shed');
    }
    path = dx;
    back = y0 + d;
    porchFront = y0 - dp;
  } else if (name === 'tudor') {
    const d = Math.min(Dm, r.range(7.8, 9.5)),
      up = r.chance(0.55) ? stuc : null,
      n = r.chance(0.75) ? 2 : 1,
      v = vol(L, y0, X, y0 + d, n, { upper: up }),
      gw = w * r.range(0.4, 0.52),
      e = vol(X - gw, y0 - r.range(1, 1.8), X, y0 + d * 0.6, n, { upper: up }),
      z = v.z1,
      rise = d * r.range(0.56, 0.68),
      dx = mx(X - gw - 1.4);
    doorAt(dx, y0, { trim: m.stone });
    draw(v);
    draw(e);
    gable(s, v.x0, v.y0, v.x1, v.y1, z, rise, r.chance(0.7) ? 'x' : 'x', m.shingle, up ?? m.wall, 0.35);
    const gr = gw * 0.82;
    gable(s, e.x0, e.y0, e.x1, y0 + d * 0.55, z, gr, 'y', m.shingle, up ?? m.wall, 0.3);
    gableEnd((e.x0 + e.x1) / 2, e.y0, gw, z, gr, { timber: r.chance(0.7), fill: r.chance(0.6) ? stuc : null });
    const pw = 2.2;
    gable(s, dx - pw / 2, y0 - 1, dx + pw / 2, y0 + 1, g + 2.3, 1.7, 'y', m.shingle, m.wall, 0.15);
    for (const q of [-1, 1])
      s.box(dx + q * (pw / 2 - 0.15) - 0.15, y0 - 1, 0, dx + q * (pw / 2 - 0.15) + 0.15, y0, g + 2.3, m.wall);
    const cx = mx(L + w * 0.16);
    chim(cx, y0 - 0.3, 0, z + rise * 0.75 + 1.8, 1.15);
    if (r.chance(0.5)) dormer(mx(L + w * 0.3), y0 + 0.8, z + 0.9, 1.5, 1, 2.2, 0, 'gable');
    if (r.chance(0.5))
      bay(s, e.F[0], m, r, st, gw / 2, 2.6, 0.7, 0.05, g + fh - 0.25, rows(g, 1), 'cant', {
        ...o,
        wall: m.wall,
        spand: null,
        cap: m.stone,
        light: 0.6,
      });
    path = dx;
    back = y0 + d;
  } else if (name === 'colonial') {
    const dutch = r.chance(0.35),
      wing = !drive && r.chance(0.4) ? 2.6 : 0,
      d = Math.min(Dm, r.range(7.5, 9)),
      br = r.chance(0.3) ? brick : null,
      v = vol(L, y0, X - wing, y0 + d, dutch ? 1 : 2, { wall: br ?? undefined }),
      ww = w - wing,
      dx = (v.x0 + v.x1) / 2 + (r.chance(0.75) ? 0 : ww * 0.25),
      z = v.z1;
    lay.kind = 'even';
    lay.bay = 2.3;
    doorAt(dx, y0);
    draw(v);
    let rise;
    if (dutch) {
      rise = 4.3;
      gambrel(s, v.x0, v.y0, v.x1, v.y1, z, rise, 'x', m.shingle, br ?? m.wall);
      dormer((v.x0 + v.x1) / 2, y0 + 0.05, z + 0.55, ww * 0.8, 1.75, 2.8, 0, 'shed');
    } else {
      rise = d * r.range(0.36, 0.5);
      gable(s, v.x0, v.y0, v.x1, v.y1, z, rise, 'x', m.shingle, br ?? m.wall, 0.3);
      mold([v.F[0], v.F[2]], z - 0.3, 0.25, 0.2, m.trim);
      if (r.chance(0.35))
        for (const q of [-0.28, 0, 0.28])
          dormer(
            dx * 0 + (v.x0 + v.x1) / 2 + ww * q,
            y0 + 1,
            z + (1 * rise) / (d / 2) + 0.05,
            1.15,
            1.1,
            2.2,
            0,
            'gable',
          );
    }
    if (wing) {
      const q = vol(X - wing - 0.1, y0 + 1, X, y0 + d - 1.4, 1);
      draw(q);
      s.box(q.x0, q.y0, q.z1, q.x1, q.y1, q.z1 + 0.15, m.trim, 0, m.roof);
      curb(s, q.x0, q.y0, q.x1, q.y1, q.z1 + 0.15, 0.3, m.trim, 0.25, 0.05);
    }
    const pk = r.pick(['portico', 'hood', 'fan']);
    if (pk === 'portico') {
      for (const q of [-1.1, 1.1]) s.cyl(dx + q, y0 - 1.1, g - 0.2, 0.16, g + 2.4, 0.13, 8, m.trim);
      s.box(dx - 1.4, y0 - 1.35, 0, dx + 1.4, y0, g - 0.1, m.stone);
      s.box(dx - 1.35, y0 - 1.35, g + 2.4, dx + 1.35, y0, g + 2.65, m.trim);
      gable(s, dx - 1.35, y0 - 1.35, dx + 1.35, y0, g + 2.65, 0.8, 'y', m.shingle, m.trim, 0.12, 0.1);
    } else s.box(dx - 1, y0 - 0.8, g + 2.35, dx + 1, y0, g + 2.55, m.trim);
    s.lamp(dx, y0 - 0.7, 2.8, 1.8, [1, 0.7, 0.4], 6);
    for (const q of r.chance(0.4) ? [0, 1] : [r.int(0, 1)])
      chim(q ? v.x1 - 0.1 : v.x0 + 0.1, y0 + d / 2, 0, z + rise + 1.1, 1);
    path = dx;
    back = y0 + d;
  } else if (name === 'spanish') {
    const d = Math.min(Dm, r.range(8.5, 10.5)),
      n = r.chance(0.5) ? 2 : 1,
      ww = w * 0.55,
      v = vol(L, y0 + 1.5, X, y0 + d, 1),
      e = vol(X - ww, y0, X, y0 + d - 1, n),
      tow = r.chance(0.45),
      dx = mx(L + w * 0.3);
    if (!tow) doorAt(dx, y0 + 1.5, { trim: m.shingle });
    draw(v);
    draw(e);
    const flat = r.chance(0.35),
      rise = ww * 0.24;
    if (flat) {
      s.box(v.x0, v.y0, v.z1 - 0.1, v.x1, v.y1, v.z1 + 0.05, m.roof);
      curb(s, v.x0, v.y0, v.x1, v.y1, v.z1, 0.55, m.wall, 0.3, 0);
      curb(s, v.x0, v.y0, v.x1, v.y1, v.z1 + 0.55, 0.14, m.shingle, 0.4, 0.06);
      s.box(e.x0, e.y0, e.z1 - 0.1, e.x1, e.y1, e.z1 + 0.05, m.roof);
      curb(s, e.x0, e.y0, e.x1, e.y1, e.z1, 0.6, m.wall, 0.3, 0);
      curb(s, e.x0, e.y0, e.x1, e.y1, e.z1 + 0.6, 0.14, m.shingle, 0.4, 0.06);
    } else {
      gable(s, v.x0, v.y0, v.x1, v.y1, v.z1, (v.y1 - v.y0) * 0.22, 'x', m.shingle, m.wall, 0.4);
      gable(s, e.x0, e.y0, e.x1, e.y1, e.z1, rise, 'y', m.shingle, m.wall, 0.35);
      for (let i = 0; i < 3; i++)
        e.F[0].box(ww / 2 - 0.4 + i * 0.3, e.z1 + 0.3, ww / 2 - 0.25 + i * 0.3, e.z1 + 0.5, 0, 0.05, m.dark);
    }
    if (tow) {
      const q = vol(L + w * 0.18, y0 + 0.4, L + w * 0.18 + 2.7, y0 + 3.1, 1, {
        z1: g + fh * (n + 0.5) + 1,
        rows: [{ z: g + fh * (n + 0.5) - 1, h: 1.4, sill: 1, arch: 1 }],
      });
      const c = (q.x0 + q.x1) / 2;
      doorAt(c, q.y0, { trim: m.shingle });
      q.cols = { 0: [{ u: 1.35, w: 1 }] };
      doors.pop();
      draw(q);
      hip(s, q.x0, q.y0, q.x1, q.y1, q.z1 + 0.05, 1.2, 99, m.shingle, 0.4, m.wall);
      path = c;
    } else {
      const [pa, pb] = R2(L, X - ww - 0.05);
      porch(pa, pb, y0 + 1.5, 2, { post: 'arch', roof: 'shed', door: dx });
      path = dx;
    }
    if (n > 1 && r.chance(0.6)) balcony(e.F[0], m, ww * 0.25, ww * 0.75, g + fh + 0.1, 0.9, 'rail', dkw);
    chim(mx(X - 0.3), y0 + d * 0.4, 0, e.z1 + rise + 0.9, 0.9);
    back = y0 + d;
  } else if (name === 'cape') {
    const d = Math.min(Dm, r.range(7.4, 8.6)),
      v = vol(L, y0, X, y0 + d, 1),
      z = v.z1,
      rise = d * r.range(0.5, 0.58),
      dx = (v.x0 + v.x1) / 2,
      sl = rise / (d / 2),
      nd = r.pick([2, 2, 3, 0]);
    lay.kind = 'even';
    lay.bay = 2.5;
    doorAt(dx, y0);
    draw(v);
    gable(s, v.x0, v.y0, v.x1, v.y1, z, rise, 'x', m.shingle, r.chance(0.3) ? accent : m.wall, 0.25);
    for (let i = 0; i < nd; i++)
      dormer(v.x0 + (w * (i + 0.5)) / nd, y0 + 0.9, z + 0.9 * sl + 0.05, 1.3, 1.2, 2.4, 0, 'gable');
    if (!nd) {
      const gx = v.x0 + w * r.pick([0.25, 0.75]);
      gable(s, gx - 1.8, y0 - 0.5, gx + 1.8, y0 + d / 2, z, 2.4, 'y', m.shingle, m.wall, 0.25);
      s.box(gx - 1.8, y0 - 0.5, 0, gx + 1.8, y0, z, m.wall);
      gableEnd(gx, y0 - 0.5, 3.6, z - 1.8, 4.2, { low: 0.3, wide: 1 });
    }
    chim(dx + (r.chance(0.6) ? 0.2 : w * 0.35), y0 + d * 0.55, z, z + rise + 0.9, 1);
    s.box(dx - 1, y0 - 0.6, g + 2.3, dx + 1, y0, g + 2.5, m.trim);
    s.lamp(dx, y0 - 0.6, 2.6, 1.6, [1, 0.7, 0.4], 6);
    path = dx;
    back = y0 + d;
    const f = v.F[0];
    if (r.chance(0.4)) {
      f.box(0.2, g, f.W - 0.2, g + 0.9, 0, 0.08, brick);
    }
  } else if (name === 'ranch') {
    const split = r.chance(0.4),
      d = Math.min(Dm, r.range(8, 10)),
      gw = 4,
      gy = y0 - r.range(0, 1.8),
      low = r.pick([0.2, 0.26]),
      hipd = r.chance(0.45),
      side = r.chance(0.6) ? m.wall : M('clap', r.pick([0xd8d0bc, 0x9ca898, 0xc8b890, 0x98a4a8]));
    const e = split
        ? vol(X - gw - 0.8, gy, X, y0 + d, 1, { z0: 2.6, z1: 2.6 + fh, wall: side })
        : vol(X - gw, gy, X, y0 + d - 1, 1, { wall: side, cols: { 0: [] } }),
      v = vol(L, y0 + 0.6, split ? X - gw - 0.8 : X - gw, y0 + d, 1),
      dx = mx((split ? X - gw - 0.8 : X - gw) - 1.1),
      pic = mx(L + (w - gw) * 0.36) - v.x0;
    v.cols = { 0: v.x1 - v.x0 > 5.5 ? [{ u: pic, w: r.pick([2.8, 3.4]) }] : [{ u: pic, w: 2.2 }] };
    doorAt(dx, y0 + 0.6);
    draw(v);
    draw(e);
    const gx = (e.x0 + e.x1) / 2,
      gf = face(s, [e.x0, gy], [e.x1, gy]);
    if (split) {
      s.box(e.x0, gy, 0, e.x1, y0 + d, 2.6, m.wall);
      s.mass(e.x0, gy, 0, e.x1, y0 + d, 2.6);
    }
    const gm = M('plain', r.pick([0xd8d4c8, 0xa89c88, 0x7c8c84, 0xc8b8a0]));
    gf.box(gf.W / 2 - 1.5, 0, gf.W / 2 + 1.5, 2.25, 0, 0.06, gm);
    for (let z = 0.5; z < 2.2; z += 0.55) gf.box(gf.W / 2 - 1.5, z, gf.W / 2 + 1.5, z + 0.07, 0.05, 0.1, m.trim);
    const roof = (q, ax) => {
      const span = ax === 'x' ? q.y1 - q.y0 : q.x1 - q.x0;
      hipd
        ? hip(s, q.x0, q.y0, q.x1, q.y1, q.z1 + 0.1, span * low, 99, m.shingle, 0.7, m.trim)
        : gable(s, q.x0, q.y0, q.x1, q.y1, q.z1, span * low, ax, m.shingle, r.chance(0.5) ? side : m.wall, 0.7);
    };
    roof(v, 'x');
    roof(e, 'y');
    chim(mx(L + w * 0.3), y0 + d * 0.6, v.z1, v.z1 + 2.4, r.pick([1, 1.5]));
    ground(s, gx - 1.7, 0, gx + 1.7, gy, 'conc', 0xa8a298, 0.035);
    if (!wild && st.roll.chance(st.cars ?? 0.6)) P.car(s, st.roll, gx, gy / 2, 1);
    s.box(v.x0 + 0.2, y0 - 0.2, 0, v.x0 + Math.abs(pic) + 1, y0 + 0.3, 0.5, m.wall);
    for (let x = v.x0 + 0.6; x < v.x0 + pic + 0.8; x += 0.7) {
      s.push(0, 0, 0.35);
      P.shrub(s, r, x, y0 + 0.05, 0.55);
      s.pop();
    }
    path = dx;
    back = y0 + d;
  } else {
    // mid-century modern: sloping slabs, big glass, carport
    const d = Math.min(Dm, r.range(8.5, 10.5)),
      cw = 3.4,
      v = vol(L, y0, X - cw, y0 + d, 1, { z1: g + 2.7 }),
      kind = r.pick(['up', 'down', 'butterfly', 'flat']),
      W0 = v.x1 - v.x0,
      dx = mx(X - cw - 1),
      pan = r.chance(0.6) ? brick : m.stone;
    v.cols = { 0: [{ u: mx(L + (w - cw) * 0.42) - v.x0, w: (w - cw) * 0.52 }] };
    v.rows = [{ z: g + 0.25, h: 2.15, sill: 0.25 }];
    doorAt(dx, y0);
    draw(v);
    const z = v.z1;
    if (kind === 'up') shedRoof(s, v.x0, v.y0, v.x1, v.y1, z + 1.7, z, m.roof, m.trim, 0.8);
    else if (kind === 'down') shedRoof(s, v.x0, v.y0, v.x1, v.y1, z, z + 1.8, m.roof, m.trim, 0.8);
    else if (kind === 'butterfly') {
      shedRoof(s, v.x0, v.y0, v.x1, y0 + d * 0.4, z + 1.2, z, m.roof, m.trim, 0.5);
      shedRoof(s, v.x0, y0 + d * 0.4, v.x1, v.y1, z, z + 1.7, m.roof, m.trim, 0.5);
    } else {
      s.box(v.x0 - 0.8, v.y0 - 0.8, z, v.x1 + 0.8, v.y1 + 0.5, z + 0.3, m.trim, 0, m.roof);
      curb(s, v.x0 - 0.8, v.y0 - 0.8, v.x1 + 0.8, v.y1 + 0.5, z + 0.3, 0.15, m.trim, 0.25, 0);
    }
    if (kind === 'up' || kind === 'butterfly') {
      const h = kind === 'up' ? 1.7 : 1.2,
        f = face(s, [v.x0, y0], [v.x1, y0]);
      f.quad(
        [0.4, z + 0.2, 0.04],
        [W0 - 0.4, z + 0.2, 0.04],
        [W0 - 0.4, z + h - 0.15, 0.04],
        [0.4, z + h - 0.15, 0.04],
        m.glass,
        r(),
      );
      for (let u = 0.3; u < W0; u += 1.5) f.box(u, z, u + 0.12, z + h, 0, 0.1, m.trim);
    }
    const px = mx(L + (w - cw) * 0.08);
    s.box(px - 0.3, y0 - 1.6, 0, px + 0.3, y0 + 2, z + 0.6, pan);
    s.box(mx(L + w * 0.3) - 0.7, y0 + d * 0.5, z, mx(L + w * 0.3) + 0.7, y0 + d * 0.5 + 0.8, z + 2.6, pan);
    const [ca, cb] = R2(X - cw, X + 0.4);
    s.box(ca, y0 - 1.2, 2.45, cb, y0 + 5.2, 2.75, m.trim, 0, m.roof);
    curb(s, ca, y0 - 1.2, cb, y0 + 5.2, 2.75, 0.12, m.trim, 0.2, 0);
    for (const y of [y0 - 1, y0 + 2, y0 + 5])
      s.box(mx(X + 0.25) - 0.08, y - 0.08, 0, mx(X + 0.25) + 0.08, y + 0.08, 2.45, m.dkmetal);
    ground(s, ca, 0, cb, y0 + 5.2, 'conc', 0xa8a298, 0.035);
    s.box(ca, y0 + 5.2, 0, cb, y0 + 7, 2.3, m.wall, 0, m.roof);
    if (!wild && st.roll.chance(st.cars ?? 0.6)) P.car(s, st.roll, (ca + cb) / 2, y0 + 1.6, 1);
    path = dx;
    back = y0 + d;
  }
  // The years add: a lean-to at the back, an aerial, a satellite of patches on the roof, a window unit.
  const h0 = hist(),
    h1 = hist(),
    h2 = hist(),
    h3 = hist(),
    main = V[0];
  if (h0 < 0.6 * O && back < D - 5.5) {
    const x0 = main.x0 + (main.x1 - main.x0) * (h1 < 0.5 ? 0.05 : 0.45),
      x1 = x0 + (main.x1 - main.x0) * 0.48,
      y1 = back + 2.6,
      am = M('clap', [0xd8d4c8, 0xa8a498, 0xc8bc9c][Math.floor(h2 * 3)], { age: Math.min(st.age, 0.8) });
    const f = face(s, [x1, y1], [x0, y1]);
    s.box(x0, back - 0.1, 0, x1, y1, 2.5, am);
    f.quad([0.4, 1.1, 0.05], [f.W - 0.4, 1.1, 0.05], [f.W - 0.4, 2.2, 0.05], [0.4, 2.2, 0.05], m.glass, h3);
    shedRoof(s, x0, back - 0.1, x1, y1, 3.3, 2.5, m.shingle, am, 0.2);
    back = y1;
  }
  if (h3 < 0.7 * O && (st.year ?? 1970) > 1950) {
    const x = main.x0 + 0.5,
      y = (main.y0 + main.y1) / 2,
      z = main.z1 + 3.6;
    s.box(x - 0.04, y - 0.04, main.z1, x + 0.04, y + 0.04, z, m.metal);
    for (const k of [0, 0.3, 0.6])
      s.box(x - 0.6 + k * 0.4, y - 0.03, z - k - 0.06, x + 0.6 - k * 0.4, y + 0.03, z - k, m.metal);
  }
  // Garden: path, drive and garage, planting, and what people keep in the back.
  const walk = r.pick([0xb8aa94, 0xa89c94, 0xa8806c]);
  ground(s, path - 0.6, 0, path + 0.6, porchFront - 0.4, 'walk', walk, 0.04);
  if (drive) {
    const [da, db] = R2(X + 0.35, W - 0.15),
      gy = Math.min(D - 6.4, back + r.range(0.5, 2));
    ground(s, da, 0, db, gy, r.chance(0.7) ? 'conc' : 'dirt', r.chance(0.7) ? 0xa09a90 : 0x8c7c64, 0.035);
    if (gy > 10) {
      const [ga, gb] = R2(W - 3.7, W - 0.3),
        gm = r.chance(0.6) ? m.wall : accent;
      s.box(ga, gy, 0, gb, gy + 5.6, 2.4, gm);
      s.mass(ga, gy, 0, gb, gy + 5.6, 2.4);
      r.chance(0.6)
        ? gable(s, ga, gy, gb, gy + 5.6, 2.4, 1.35, 'y', m.shingle, gm, 0.25)
        : hip(s, ga, gy, gb, gy + 5.6, 2.45, 1.2, 99, m.shingle, 0.3, m.trim);
      s.box((ga + gb) / 2 - 1.2, gy - 0.06, 0, (ga + gb) / 2 + 1.2, gy, 2.1, m.trim);
    }
    if (!wild && st.roll.chance(st.cars ?? 0.6)) P.car(s, st.roll, (da + db) / 2, r.range(3, 8), 1);
    else r();
  }
  const tree = (x, y, k, max, lean) =>
      st.old === undefined
        ? P.tree(s, r, x, y, k, st)
        : grown(s, r, x, y, 2.4 + (max * hist.range(0.75, 1.05) - 2.4) * pow(O, 0.75), hist.pick(Y.trees), {
            bare: st.bare,
            lean,
          }),
    front = r.pick(['none', 'none', 'picket', 'hedge', 'iron', 'shrubs', 'wall']),
    fg = [
      [0.2, path - 1],
      [path + 1, drive && !flip ? X + 0.1 : W - 0.2],
    ]
      .map(([a, b]) => (drive && flip ? [Math.max(a, W - X - 0.1), b] : [a, b]))
      .filter(([a, b]) => b - a > 0.8);
  const vac = !!st.vac;
  for (const [a, b] of fg) {
    if (front === 'picket') P.fence(s, a, 0.3, b, 0.3, m.trim);
    if (front === 'iron') P.fence(s, a, 0.3, b, 0.3, m.dkmetal);
    if (front === 'wall') s.box(a, 0.15, 0, b, 0.45, 0.7, brick);
    if (front === 'hedge') hedge(s, r, a, 0.15, b, 0.85, 0.7 + 0.5 * O);
    if (front === 'shrubs') for (let x = a + 0.4; x < b; x += 1.1) P.shrub(s, r, x, 0.8, 0.7);
  }
  for (let x = main.x0 + 0.5; x < main.x1; x += r.range(0.9, 1.5))
    if (Math.abs(x - path) > 1.2 && r.chance(0.7))
      P.shrub(s, r, x, porchFront - 0.55, r.range(0.55, 0.9) * (1 + 0.35 * O));
  if (r.chance(0.75))
    tree(
      path > W / 2 ? r.range(1.6, 3) : W - r.range(1.6, 3) - (drive && !flip ? 2 : 0),
      r.range(1.6, 2.6),
      0.75,
      11.5,
      [0, -0.5],
    );
  const by = back + 1,
    free = D - by;
  for (let i = 0, n = r.int(1, 3); i < n; i++)
    tree(
      r.range(1.5, W - (drive && !flip ? 4.5 : 1.5)),
      r.range(Math.min(D - 1.6, by + 2.2), D - 1.2),
      r.range(0.8, 1.1),
      14.5,
    );
  const life = r.pick(['patch', 'line', 'shed', 'swing', 'none', Y.built[1] > 1945 ? 'pool' : 'patch']),
    lx = drive ? mx(L + w * 0.35) : W / 2,
    q = r.fork();
  if (free > 4) {
    if (life === 'patch' && !vac) {
      ground(s, lx - 2.2, by + 0.8, lx + 2.2, by + 3.4, 'dirt', 0x6c5440, 0.04);
      for (let i = 0; i < 5; i++) for (let x = -1.8; x < 2; x += 0.6) P.shrub(s, q, lx + x, by + 1.1 + i * 0.5, 0.3);
    }
    if (life === 'line') {
      for (const e of [-2.2, 2.2]) s.box(lx + e - 0.06, by + 1.5, 0, lx + e + 0.06, by + 1.62, 2, m.dkmetal);
      if (!vac)
        for (let x = -2; x < 2; x += 0.8) {
          const c = M('plain', q.pick([0xe4e0d4, 0xc8d0d8, 0xb06a58, 0x7088a0]), { age: 0.1, old: 0 });
          s.box(lx + x, by + 1.53, 1.9 - q.range(0.6, 1.1), lx + x + 0.6, by + 1.58, 1.9, c);
        }
    }
    if (life === 'swing') {
      for (const e of [-1.5, 1.5])
        for (const k of [-0.7, 0.7]) P.beam(s, [lx + e, by + 2 + k, 0], [lx + e, by + 2, 2.1], 0.1, 0.1, m.dkmetal);
      s.box(lx - 1.5, by + 1.95, 2.05, lx + 1.5, by + 2.05, 2.15, m.dkmetal);
      for (const e of [-0.6, 0.6]) {
        s.box(lx + e - 0.25, by + 1.85, 0.5, lx + e + 0.25, by + 2.15, 0.58, m.red);
        for (const k of [-0.22, 0.22])
          s.box(lx + e + k - 0.02, by + 1.98, 0.55, lx + e + k + 0.02, by + 2.02, 2.1, m.metal);
      }
    }
    if (life === 'pool') {
      s.box(lx - 2.6, by + 0.8, 0, lx + 2.6, by + 4, 0.06, m.concrete);
      s.quad(
        [lx - 2.1, by + 1.2, 0.08],
        [lx + 2.1, by + 1.2, 0.08],
        [lx + 2.1, by + 3.6, 0.08],
        [lx - 2.1, by + 3.6, 0.08],
        vac ? M('plain', 0x3c4c28) : M('glass', 0x3c9cb0, { refl: 0.25 }),
        0.1,
      );
    }
  }
  if (life === 'shed' && free > 4) {
    s.box(lx - 1.2, D - 3, 0, lx + 1.2, D - 1, 2, m.wood);
    gable(s, lx - 1.2, D - 3, lx + 1.2, D - 1, 2, 0.7, 'x', m.shingle, m.wood, 0.2, 0.1);
  }
  if (r.chance(0.7)) {
    P.fence(s, 0.15, D - 0.2, W - 0.15, D - 0.2, m.wood, 1.5);
    if (r.chance(0.6)) {
      P.fence(s, 0.15, back, 0.15, D - 0.2, m.wood, 1.5);
      P.fence(s, W - 0.15, back, W - 0.15, D - 0.2, m.wood, 1.5);
    }
  }
  if (wild) for (let i = 0; i < 16; i++) P.shrub(s, st.roll, st.roll() * W, st.roll() * D, st.roll.range(0.5, 1.3));
  return top + 4;
}

// ---- Rowhouses: one builder's row, repeated with small differences, then changed house by house by the people in
// them.
export const ROWS = {
  brownstone: {
    w: 3,
    built: [1870, 1905],
    wall: 'stone',
    hex: [0x6c4a3c, 0x7c5848, 0x8a6a54],
    trim: [0x7c5848, 0x9a7864],
    cor: [0x4c3a30, 0x5a7a70, 0x463830],
    uw: [5.4, 6.4],
    fl: [3, 4],
    g: 1.5,
  },
  baltimore: {
    w: 2,
    built: [1880, 1915],
    wall: 'brick',
    hex: BRICK,
    trim: WHITE,
    cor: [0xe0dccc, 0x5c2c28, 0x2c4434],
    uw: [4.4, 5.2],
    fl: [2, 3],
    g: 0.7,
  },
  federal: {
    w: 1.5,
    built: [1845, 1885],
    wall: 'brick',
    hex: [0x8c4636, 0x7e4238, 0x98583e],
    trim: WHITE,
    cor: WHITE,
    uw: [5.2, 6.4],
    fl: [2, 3],
    g: 0.7,
    slate: [0x4a4e52, 0x5c5450],
  },
  painted: {
    w: 2,
    built: [1885, 1910],
    wall: 'clap',
    hex: [...PAINT, 0x98b4bc, 0xd8a890, 0xc8c078, 0xa898b0],
    trim: WHITE,
    cor: WHITE,
    uw: [5.4, 6.4],
    fl: [2, 3],
    g: 1.2,
    slate: SLATE,
  },
  bowfront: {
    w: 1.5,
    built: [1890, 1912],
    wall: 'stone',
    hex: [0xc4b8a4, 0xb4a894, 0xcabca0],
    trim: [0xc8bcac, 0xb4aca0],
    cor: [0xc0b4a4, 0x5a7a70],
    uw: [5.8, 6.6],
    fl: [3, 3],
    g: 1.3,
  },
  porchfront: {
    w: 2,
    built: [1908, 1930],
    wall: 'brick',
    hex: [0xa86a50, 0xb08c60, 0x94604a, 0x9c5a3e],
    trim: [0xe0d8c4, 0xd8ccb0],
    cor: WHITE,
    uw: [5, 6],
    fl: [2, 2],
    g: 1,
    slate: [0x5c5450, 0x6a5040, 0x9c5a40, 0x4c5a50],
  },
  tudor: {
    w: 1,
    built: [1922, 1938],
    wall: 'brick',
    hex: [0x7a4438, 0x94604a, 0xa07c5c],
    trim: [0xb8aa94],
    cor: [0x4a382c],
    uw: [5.6, 6.6],
    fl: [2, 2],
    g: 0.6,
    slate: [0x5c5450, 0x6a5040, 0x4a4e52],
  },
  townhouse: {
    w: 1.5,
    built: [1958, 1975],
    wall: 'brick',
    hex: [0xa86a50, 0xc8b494, 0xb08c78, 0x8c5848],
    trim: [0xd8d4c8, 0x4c4038],
    cor: [0xc8c4b8],
    uw: [5.4, 6.4],
    fl: [3, 3],
    g: 0,
    slate: [0x5c5450, 0x6a625c],
  },
};
export function rowhouses(s, r, W, D, st) {
  const name = pickStyle(r, ROWS, st, W, D),
    Y = ROWS[name];
  if (s.info) s.info.name = name;
  st = { ...st, age: st.age ?? st.roll.range(0.2, 0.6), old: yearsOf(st, Y.built) };
  const O = st.old || 0,
    hist = st.hist.fork(),
    n = Math.max(1, Math.round(W / r.range(...Y.uw))),
    w = W / n;
  ground(s, 0, 0, W, D, 'grass', st.vac ? 0x5a5c38 : 0x46603a, 0.02, { dry: st.vac ? 0.8 : 0 });
  // Decided once for the row.
  const fl = r.int(...Y.fl),
    fh = r.pick([2.9, 3.05, 3.2]),
    g = Y.g,
    h = g + fl * fh,
    y0 =
      { brownstone: 3.2, bowfront: 3.4, porchfront: 5.6, tudor: 4.6, townhouse: 5.4, painted: 3.2 }[name] ??
      r.pick([1.4, 1.4, 3]),
    depth = Math.min(D - y0 - 5.5, r.range(10, 13)),
    Yb = y0 + depth,
    one = r.chance(0.45),
    hex0 = r.pick(Y.hex),
    trim0 = r.pick(Y.trim),
    cor0 = r.pick(Y.cor),
    slate0 = Y.slate ? r.pick(Y.slate) : 0x5c5450,
    mirror = r.pick(['same', 'pairs', 'pairs']),
    winW = r.pick([1, 1.15]),
    winH = r.pick([1.7, 1.9]),
    sill = fh - winH - 0.5,
    lk = {
      brownstone: 'hood',
      baltimore: r.pick(['flat', 'arch']),
      federal: 'flat',
      painted: 'hood',
      bowfront: 'flat',
      porchfront: 'flat',
      tudor: 0,
      townhouse: 0,
    }[name],
    bayKind = {
      brownstone: r.pick([0, 0, 'boxbay']),
      baltimore: 0,
      federal: 0,
      painted: r.pick(['cant', 'cant', 'boxbay']),
      bowfront: 'bow',
      porchfront: r.pick([0, 'cant']),
      tudor: 0,
      townhouse: 0,
    }[name],
    corSize = r.pick([0.6, 0.7, 0.82]),
    top =
      {
        painted: r.pick(['gable', 'cornice', 'mix']),
        porchfront: r.pick(['mansard', 'mansard', 'parapet']),
        tudor: 'pitched',
        federal: 'pitched',
        townhouse: r.pick(['shed', 'flat', 'mansard']),
        bowfront: r.pick(['cornice', 'parapet']),
        brownstone: r.pick(['cornice', 'cornice', 'mansard']),
      }[name] ?? 'cornice',
    stepUp = r.chance(0.35) && top !== 'pitched',
    crownOne = r.int(0, n - 1),
    yard = r.pick(['iron', 'iron', 'low', 'open']);
  let H = 0;
  if (y0 > 1.5) ground(s, 0, 0, W, name === 'brownstone' || name === 'bowfront' ? y0 : 0.8, 'walk', 0xa89c8c, 0.03);
  const vine = Array.from({ length: n }, () => hist()),
    vs = hist.fork();
  for (let i = 0; i < n; i++) {
    const x0 = i * w,
      x1 = x0 + w,
      flip = mirror === 'pairs' ? i % 2 : 0,
      dz = stepUp ? [0, 0.5, 0, 0.9][i % 4] : 0,
      k = fl,
      z1 = h + dz,
      own = [hist(), hist(), hist(), hist(), hist()],
      ownHex = r.pick(Y.hex),
      paintOver = own[0] < 0.3 * O && Y.wall !== 'clap',
      m = setup(
        s,
        r,
        st,
        { ...Y, wall: paintOver ? 'brick' : Y.wall, trim: one ? [trim0] : Y.trim, slate: [slate0] },
        paintOver
          ? [0xd8ccb8, 0x9cacb0, 0xb87c64, 0xc8b878, 0x8c9480][Math.floor(own[1] * 5)]
          : one || name === 'townhouse'
            ? hex0
            : ownHex,
      ),
      M = m.M,
      cor = M('plain', one ? cor0 : r.pick(Y.cor)),
      dkw = M('plain', 0x4a382c),
      side = Y.wall === 'clap' ? m.wall : M('brick', 0x8c6454),
      acc = M('plain', r.pick([0x3c6870, 0xc88438, 0x9c4c3c, 0x5c7050, 0xe0dcd0])),
      door = M('plain', r.pick([0x5a3020, 0x2c3c34, 0x7c2c28, 0x2c3c5c, 0x3a2c28, 0xc8a850]));
    const F = [
        face(s, [x0, y0], [x1, y0], i ? 0 : 1, i < n - 1 ? 0 : 1, 0),
        face(s, [x1, y0], [x1, Yb], 1, 1, 1),
        face(s, [x1, Yb], [x0, Yb], 1, 1, 2),
        face(s, [x0, Yb], [x0, y0], 1, 1, 3),
      ],
      f = F[0],
      fx = u => (flip ? w - u : u),
      du = fx(w - 1.15),
      garage = name === 'townhouse',
      winCols = [],
      bw = Math.min(2.9, w * 0.52),
      bu = fx(0.45 + bw / 2);
    s.box(x0 + 0.3, y0 + 0.34, 0, x1 - 0.3, Yb - 0.3, z1 - 0.35, m.dark);
    s.mass(x0, y0, 0, x1, Yb, z1);
    const o = {
        lintel: lk === 'arch' ? 'flat' : lk,
        lin: name === 'baltimore' ? m.stone : m.trim,
        ring: m.trim,
        fh,
        frame: name === 'tudor' ? dkw : m.trim,
        spD: 0,
        shut: name === 'federal' ? M('plain', r.pick([0x2c4434, 0x2c3444, 0x3a2c28])) : 0,
        ac: 0,
        box: r.chance(0.3),
        light: garage ? 1.5 : 1.1,
        rail: garage ? 0 : 0.5,
      },
      rows = Array.from({ length: k }, (_, q) => ({ z: g + dz + q * fh + sill, h: winH, sill, arch: lk === 'arch' }));
    const three = w > 5.6 && !bayKind,
      us = garage ? [w * 0.5] : bayKind ? [fx(w - 1.15)] : three ? [fx(1), fx(w / 2 - 0.1), du] : [fx(w * 0.28), du],
      ww = garage ? w * 0.55 : winW,
      skipB = bayKind ? [bu - bw / 2 - 0.1, bu + bw / 2 + 0.1] : null;
    for (const u of us) winCols.push({ u, w: Math.min(ww, w - 0.8) });
    winCols.sort((a, b) => a.u - b.u);
    f.box(-0.02, 0, w + 0.02, g + dz, -0.32, 0.08, m.stone);
    const upMat = name === 'tudor' && (i % 3 === 1 || r.chance(0.3)) ? M('plain', 0xd8ccb0) : null,
      zu = g + dz + (k - 1) * fh;
    const doorCol = winCols.find(c => Math.abs(c.u - du) < 0.4),
      lower = winCols.filter(c => c !== doorCol); // the ground floor swaps one window for the door
    wall(f, m, r, st, g + dz, g + dz + fh, garage ? [] : lower, rows.slice(0, 1), {
      ...o,
      wall: name === 'brownstone' || name === 'bowfront' ? m.wall : m.wall,
    });
    wall(f, m, r, st, g + dz + fh, upMat ? zu : z1, winCols, upMat ? rows.slice(1, -1) : rows.slice(1), o);
    if (upMat) {
      wall(f, m, r, st, zu, z1, winCols, rows.slice(-1), { ...o, wall: upMat });
      f.box(0, zu - 0.1, w, zu + 0.1, 0, 0.12, dkw);
      for (let u = 0.1; u < w; u += 1)
        if (winCols.every(c => u + 0.16 < c.u - c.w / 2 || u > c.u + c.w / 2)) f.box(u, zu, u + 0.16, z1, 0, 0.07, dkw);
    }
    if (garage) {
      const gu = fx(w * 0.36);
      f.box(gu - 1.35, 0, gu + 1.35, 2.25, 0, 0.06, acc);
      for (let z = 0.5; z < 2.2; z += 0.55) f.box(gu - 1.35, z, gu + 1.35, z + 0.07, 0.05, 0.1, m.trim);
      f.box(du - 0.55, 0, du + 0.55, 2.2, 0, 0.12, door);
      f.box(du - 0.8, 2.35, du + 0.8, 2.5, 0, 0.9, m.trim);
      if (r.chance(0.6))
        balcony(
          f,
          m,
          w * 0.15,
          w * 0.85,
          fh + 0.1,
          1.1,
          r.chance(0.5) ? 'panel' : 'rail',
          r.chance(0.5) ? acc : m.dkmetal,
        );
      ground(s, x0 + gu - 1.4, 0, x0 + gu + 1.4, y0, 'conc', 0xa8a298, 0.035);
      if (st.roll.chance((st.cars ?? 0.6) * 0.8)) P.car(s, st.roll, x0 + gu, y0 / 2 - 0.1, 1);
      f.box(0, 2.6, w, 2.9, 0, 0.08, m.trim);
    } else {
      const zd = g + dz;
      f.box(du - 0.75, zd, du + 0.75, zd + 2.75, 0, 0.16, m.trim);
      f.box(du - 0.5, zd, du + 0.5, zd + 2.1, 0.12, 0.22, door);
      f.quad(
        [du - 0.5, zd + 2.15, 0.18],
        [du + 0.5, zd + 2.15, 0.18],
        [du + 0.5, zd + 2.6, 0.18],
        [du - 0.5, zd + 2.6, 0.18],
        m.glass,
        0.2,
      );
      if (name === 'brownstone' || name === 'bowfront') {
        f.box(du - 0.95, zd + 2.75, du + 0.95, zd + 2.95, 0, 0.45, m.trim);
        if (r.chance(0.4))
          crest(
            f,
            [
              [du - 1, 0],
              [du, 0.5],
              [du + 1, 0],
            ],
            zd + 2.95,
            0,
            0.45,
            m.trim,
            m.trim,
          );
      }
      if (name !== 'porchfront') {
        const N = Math.round(zd / 0.2),
          run = name === 'baltimore' ? 0.26 : 0.3,
          sm = name === 'baltimore' ? M('plain', 0xdcd8d0) : m.stone;
        for (let q = 0; q < N; q++)
          f.box(du - 0.65, 0, du + 0.65, zd - q * 0.2, 0.1 + q * run, 0.1 + (q + 1) * run, sm);
        if (N > 5)
          for (const e of [-0.68, 0.62])
            for (let q = 0; q < N; q += 2) {
              f.box(du + e, 0, du + e + 0.07, zd - q * 0.2 + 0.85, 0.1 + q * run, 0.16 + q * run, m.dkmetal);
            }
      }
      const p = f.at(du, zd + 2.5, 1);
      s.lamp(p[0], p[1], p[2], 1.6, [1, 0.7, 0.4], 6);
      if (own[2] < 0.25 * O && name !== 'porchfront' && lk !== 'hood')
        P.awning(
          f,
          du - 0.9,
          du + 0.9,
          zd + 2.9,
          M('plain', [0x30503e, 0x8c3c30, 0x8c8474][Math.floor(own[3] * 3)], { old: 0 }),
          0.9,
          0.4,
        );
    }
    if (bayKind) {
      const full = name !== 'porchfront',
        bk = full ? k : k;
      if (full)
        bay(
          s,
          f,
          m,
          r,
          st,
          bu,
          bw,
          bayKind === 'bow' ? 1.1 : 0.9,
          0.02,
          z1 - (top === 'cornice' && name === 'painted' ? 0.5 : 0.9),
          rows,
          bayKind,
          { ...o, wall: m.wall, spand: null, cap: name === 'painted' ? m.trim : cor, belts: 1, capRoof: null },
        );
      else
        bay(s, f, m, r, st, bu, bw, 0.8, g + fh + 0.2, z1 - 0.5, rows.slice(1), bayKind, {
          ...o,
          wall: m.trim,
          spand: null,
          cap: cor,
          capRoof: m.shingle,
        });
    }
    if (name === 'porchfront') {
      const dp = 2.2,
        zf = g + dz - 0.1,
        zt = zf + 2.6,
        post = i ? 0 : 1;
      s.box(x0, y0 - dp, 0, x1, y0, zf, m.stone, 0, m.concrete);
      for (const x of [x0 + 0.2, x1 - 0.2]) {
        s.box(x - 0.22, y0 - dp, zf, x + 0.22, y0 - dp + 0.44, zf + 1, m.wall);
        s.box(x - 0.13, y0 - dp + 0.09, zf + 1, x + 0.13, y0 - dp + 0.35, zt, m.trim);
      }
      s.box(x0, y0 - dp, zt, x1, y0, zt + 0.28, m.trim);
      s.quad(
        [x0, y0 - dp - 0.3, zt + 0.28],
        [x1, y0 - dp - 0.3, zt + 0.28],
        [x1, y0, zt + 1.05],
        [x0, y0, zt + 1.05],
        m.shingle,
      );
      s.quad(
        [x0, y0 - dp - 0.3, zt + 0.1],
        [x1, y0 - dp - 0.3, zt + 0.1],
        [x1, y0 - dp - 0.3, zt + 0.28],
        [x0, y0 - dp - 0.3, zt + 0.28],
        m.trim,
      );
      const [ra, rb] = flip ? [x0 + 2, x1 - 0.3] : [x0 + 0.3, x1 - 2];
      s.box(
        ra,
        y0 - dp + 0.1,
        zf,
        rb,
        y0 - dp + 0.28,
        zf + 0.75,
        own[2] < 0.3 * O ? m.newframe : r.chance(0.5) ? m.wall : m.trim,
      );
      if (own[4] < 0.3 * O) {
        const q = face(s, [x0, y0 - dp + 0.3], [x1, y0 - dp + 0.3]);
        q.box(0.3, zf, w - 0.3, zf + 0.8, 0, 0.08, side);
        q.quad([0.3, zf + 0.8, 0.04], [w - 0.3, zf + 0.8, 0.04], [w - 0.3, zt, 0.04], [0.3, zt, 0.04], m.glass, own[3]);
        for (let u = 0.3; u < w; u += 1.05) q.box(u - 0.06, zf, u + 0.06, zt, 0, 0.12, m.newframe);
      }
      for (let q = 0; q < 5; q++)
        s.box(
          x0 + du - 0.65,
          y0 - dp - 0.3 * (q + 1),
          0,
          x0 + du + 0.65,
          y0 - dp - 0.3 * q,
          (zf * (5 - q)) / 5.6,
          m.concrete,
        );
    }
    // Sides and back. End houses get a few side windows; neighbours share a blank wall.
    for (const q of [F[1], F[3]]) {
      const end = q.side === 1 ? i === n - 1 : i === 0,
        street = end && (q.side === 1 ? !st.mid : st.first);
      const cols = street
        ? columns(q.W, { kind: 'even', bay: 3.6, w: 1 })
        : end && own[1] > 0.5
          ? [{ u: q.W * 0.6, w: 0.9 }]
          : [];
      wall(q, m, r, st, 0, z1, cols, rows, {
        ...o,
        wall: street ? m.wall : side,
        lintel: 0,
        shut: 0,
        box: 0,
        plainSide: 1,
      });
      if (end && vine[i] < 0.5 && O > 0.15)
        creeper(
          s,
          q,
          vs,
          z1,
          cols.flatMap(c => rows.map(y => [c.u - 0.7, c.u + 0.7, y.z - 0.1, y.z + y.h + 0.1])),
          { grow: Math.min(1, 0.9 * pow(O, 0.7)), age: st.age, bare: st.bare },
        );
    }
    wall(
      F[2],
      m,
      r,
      st,
      0,
      z1,
      columns(w, { kind: 'even', bay: 2.5, w: 1 }),
      rows.map(y => ({ ...y, arch: 0 })),
      { ...o, wall: side, lintel: 0, shut: 0, box: 0, plainSide: 1 },
    );
    if (vine[i] < 0.22 && O > 0.15)
      creeper(
        s,
        f,
        vs,
        z1,
        [
          ...winCols.flatMap(c =>
            rows.map(y => [c.u - c.w / 2 - 0.12, c.u + c.w / 2 + 0.12, y.z - 0.1, y.z + y.h + 0.15]),
          ),
          [du - 0.9, du + 0.9, 0, g + 3.2],
          ...(skipB ? [[...skipB, 0, 99]] : []),
        ],
        { grow: Math.min(0.9, 0.85 * pow(O, 0.7)), age: st.age, bare: st.bare, edge: true },
      );
    // Roof
    const flat = (z, hp, cap = m.stone, yf = y0) => {
        s.box(x0 + 0.1, yf + 0.1, z - 0.3, x1 - 0.1, Yb - 0.1, z, m.roof);
        face(s, [x0, yf], [x1, yf]).box(0, z - 0.3, w, z + hp, -0.3, 0, m.wall);
        for (const q of [F[1], F[3]]) {
          const back = q.side === 1 ? [yf - y0, depth] : [0, depth - (yf - y0)];
          q.box(back[0], z - 0.3, back[1], z + hp + 0.1, -0.18, 0, side);
          q.box(back[0], z + hp + 0.1, back[1], z + hp + 0.2, -0.22, 0.02, cap);
        }
        F[2].box(0, z - 0.3, w, z + 0.15, -0.3, 0, side);
        face(s, [x0, yf], [x1, yf]).box(-0.02, z + hp, w + 0.02, z + hp + 0.14, -0.36, 0.06, cap);
        const use = own[4] < 0.2 ? 'deck' : own[4] < 0.28 ? 'garden' : own[4] < 0.36 ? 'laundry' : 'plain';
        roofLife(s, r, m, x0 + 0.35, yf + 0.4, x1 - 0.35, Yb - 0.4, z, st.old === undefined ? 'plain' : use, {
          wall: side,
          old: O * 0.3,
          gone: (st.boarded || 0) > 0.3,
          hist: st.hist,
          density: r.chance(0.45) ? 0 : 0.4,
          ac: r.chance(0.2) ? 0.6 : 0,
        });
      },
      corn = (z, sz, br) => {
        mold([f], z - 0.3, sz * 0.35, sz * 0.3, cor);
        mold([f], z - 0.3 + sz * 0.35, sz * 0.3, sz * 0.65, cor);
        mold([f], z - 0.3 + sz * 0.65, sz * 0.35, sz, cor);
        if (br) for (let u = 0.25; u < w; u += br) f.box(u, z - 0.3 - sz * 0.8, u + 0.18, z - 0.2, 0, sz * 0.6, cor);
      };
    let zt = z1;
    if (top === 'pitched') {
      const rise = depth * (name === 'tudor' ? 0.36 : 0.3);
      gable(s, x0, y0, x1, Yb, z1, rise, 'x', m.shingle, side, 0);
      zt = z1 + rise;
      for (const x of [x0, x1])
        if ((x === x0 && !i) || x === x1) s.box(x - 0.15, y0 - 0.1, z1 - 0.2, x + 0.15, Yb + 0.1, z1, m.stone);
      mold([f], z1 - 0.35, 0.3, 0.25, cor);
      if (name === 'tudor' && (i % 2 === 0 || r.chance(0.3))) {
        const gw = w * 0.72,
          gx = x0 + fx(w * 0.42),
          gr = gw * 0.8;
        gable(
          s,
          gx - gw / 2,
          y0 - 0.25,
          gx + gw / 2,
          y0 + depth * 0.42,
          z1 - 0.2,
          gr,
          'y',
          m.shingle,
          upMat ?? m.wall,
          0.25,
        );
        const q = face(s, [gx - gw / 2, y0 - 0.25], [gx + gw / 2, y0 - 0.25]);
        q.box(gw / 2 - 0.5, z1 + 0.2, gw / 2 + 0.5, z1 + 1.3, 0, 0.08, dkw);
        q.quad(
          [gw / 2 - 0.4, z1 + 0.3, 0.1],
          [gw / 2 + 0.4, z1 + 0.3, 0.1],
          [gw / 2 + 0.4, z1 + 1.2, 0.1],
          [gw / 2 - 0.4, z1 + 1.2, 0.1],
          m.glass,
          r(),
        );
        if (upMat)
          for (let u = 0.4; u < gw; u += 0.8) {
            const hh = gr * (1 - Math.abs(u - gw / 2) / (gw / 2)) - 0.1;
            if (hh > 0.3 && Math.abs(u - gw / 2) > 0.6)
              q.box(u - 0.07, z1 - 0.2, u + 0.07, z1 - 0.2 + hh, 0, 0.06, dkw);
          }
      } else if (name === 'federal') {
        const nd = w > 5.6 ? 2 : 1,
          sl = rise / (depth / 2);
        for (let q = 0; q < nd; q++) {
          const cx = x0 + (w * (q + 0.5)) / nd,
            zz = z1 + sl * 1 + 0.02;
          s.box(cx - 0.6, y0 + 1, zz, cx + 0.6, y0 + 3.2, zz + 1.25, m.trim);
          s.quad(
            [cx - 0.4, y0 + 0.97, zz + 0.2],
            [cx + 0.4, y0 + 0.97, zz + 0.2],
            [cx + 0.4, y0 + 0.97, zz + 1.15],
            [cx - 0.4, y0 + 0.97, zz + 1.15],
            m.glass,
            r(),
          );
          gable(s, cx - 0.6, y0 + 1, cx + 0.6, y0 + 3.4, zz + 1.25, 0.55, 'y', m.shingle, m.trim, 0.12, 0.1);
        }
      }
    } else if (top === 'shed') {
      const up = i % 2 === 0;
      shedRoof(s, x0 + 0.02, y0, x1 - 0.02, Yb, up ? z1 + 2.2 : z1, up ? z1 : z1 + 1.8, m.shingle, side, 0);
      if (up) {
        f.quad(
          [0.5, z1 + 0.3, 0.04],
          [w - 0.5, z1 + 0.3, 0.04],
          [w - 0.5, z1 + 1.8, 0.04],
          [0.5, z1 + 1.8, 0.04],
          m.glass,
          r(),
        );
        for (let u = 0.4; u < w; u += 1.4) f.box(u, z1 + 0.1, u + 0.14, z1 + 2, 0, 0.1, m.trim);
      }
      zt = z1 + 2;
    } else if (top === 'mansard') {
      const mh = 2.3;
      corn(z1, 0.6, name === 'brownstone' ? 0.7 : 0);
      s.quad(
        [x0, y0 - 0.25, z1 + 0.3],
        [x1, y0 - 0.25, z1 + 0.3],
        [x1, y0 + 0.9, z1 + 0.3 + mh],
        [x0, y0 + 0.9, z1 + 0.3 + mh],
        m.shingle,
      );
      for (const q of [F[1], F[3]])
        q.box(q.side === 1 ? 0 : depth - 1.6, z1 - 0.1, q.side === 1 ? 1.6 : depth, z1 + 0.4 + mh, -0.18, 0, side);
      s.box(x0 + 0.1, y0 + 0.9, z1 - 0.3, x1 - 0.1, Yb, z1 + 0.1 + mh, side, 0, m.roof);
      const nd = w > 5.6 ? 2 : 1;
      for (let q = 0; q < nd; q++) {
        const u = (w * (q + 0.5)) / nd;
        f.box(u - 0.6, z1 + 0.55, u + 0.6, z1 + 2, -1.1, 0.08, m.trim);
        f.quad(
          [u - 0.4, z1 + 0.7, 0.1],
          [u + 0.4, z1 + 0.7, 0.1],
          [u + 0.4, z1 + 1.85, 0.1],
          [u - 0.4, z1 + 1.85, 0.1],
          m.glass,
          r(),
        );
        crest(
          f,
          [
            [u - 0.75, 0],
            [u, 0.45],
            [u + 0.75, 0],
          ],
          z1 + 2,
          -1.1,
          0.14,
          m.trim,
          m.shingle,
        );
      }
      flat(z1 + 0.2 + mh, 0.22, m.trim, y0 + 0.9);
      zt = z1 + mh;
    } else {
      const gab = top === 'gable' || (top === 'mix' && i % 2 === 0);
      if (gab) {
        const gr = w * 0.52;
        gable(s, x0 + 0.1, y0 - 0.1, x1 - 0.1, Yb, z1, gr, 'y', m.shingle, m.wall, 0.12);
        const q = face(s, [x0, y0 - 0.1], [x1, y0 - 0.1]);
        q.tri([0.4, z1 + 0.1, 0.02], [w - 0.4, z1 + 0.1, 0.02], [w / 2, z1 + gr - 0.25, 0.02], M('clap', r.pick(RICH)));
        q.box(w / 2 - 0.6, z1 + 0.4, w / 2 + 0.6, z1 + 1.7, 0, 0.1, m.trim);
        q.quad(
          [w / 2 - 0.42, z1 + 0.55, 0.12],
          [w / 2 + 0.42, z1 + 0.55, 0.12],
          [w / 2 + 0.42, z1 + 1.55, 0.12],
          [w / 2 - 0.42, z1 + 1.55, 0.12],
          m.glass,
          r(),
        );
        q.box(0, z1 - 0.2, w, z1 + 0.1, 0, 0.3, m.trim);
        zt = z1 + gr;
      } else {
        const hp = r.pick([0.5, 0.75]);
        flat(z1, hp);
        if (top === 'parapet') {
          crest(
            f,
            r.chance(0.5)
              ? steps(w / 2, w * 0.6, 1.2, 2)
              : [
                  [w * 0.2, 0],
                  [w / 2, 0.9],
                  [w * 0.8, 0],
                ],
            z1 + hp,
            -0.3,
            0.02,
            m.wall,
            m.trim,
          );
          mold([f], z1 - 0.2, 0.2, 0.16, m.trim);
        } else {
          corn(z1, corSize, name === 'brownstone' ? 0.75 : name === 'baltimore' ? 1.1 : r.pick([0, 0.8]));
          if (i === crownOne && r.chance(0.6))
            crest(
              f,
              [
                [w * 0.2, 0],
                [w / 2, w * 0.2],
                [w * 0.8, 0],
              ],
              z1 + corSize * 0.65,
              -0.3,
              corSize * 0.6,
              cor,
              cor,
            );
        }
      }
    }
    const zc = zt > z1 + 2.5 && top !== 'pitched' ? z1 + 2.4 : zt,
      cm = { ...m, red: M('brick', 0x8c5040) };
    chimney(s, x0 + 0.55, y0 + depth * 0.35, z1, zc + 1.4, cm, 0.85);
    chimney(s, x0 + 0.55, y0 + depth * 0.72, z1, zc + 1.1, cm, 0.75);
    H = Math.max(H, zt + 2);
    // Front patch and back yard, one per house
    if (y0 > 2.4 && !garage) {
      const a = flip ? x0 + 2 : x0 + 0.15,
        b = flip ? x1 - 0.15 : x1 - 2,
        yy = name === 'porchfront' ? y0 - 2.6 : bayKind ? y0 - 1.3 : y0 - 0.3;
      if (yard !== 'open' && yy > 1) {
        P.fence(s, a, 0.5, b, 0.5, yard === 'iron' ? m.dkmetal : m.stone, yard === 'iron' ? 0.95 : 0.5);
      }
      if (yy > 1.2) {
        ground(s, a, 0.7, b, yy, 'grass', 0x4c6638, 0.05, { dry: st.vac ? 0.8 : 0 });
        const t = own[0];
        if (st.old !== undefined && t > 0.72 && yy > 1.6)
          grown(s, hist, (a + b) / 2, 1.5, 2.2 + 5 * pow(O, 0.7), 'round', { bare: st.bare, lean: [0, -0.8] });
        else for (let x = a + 0.5; x < b; x += 1) if (r.chance(0.6)) P.shrub(s, r, x, yy - 0.5, 0.6);
      }
    }
    P.fence(s, x0 + 0.1, Yb, x0 + 0.1, D - 0.2, m.wood, 1.6);
    if (i === n - 1) P.fence(s, x1 - 0.1, Yb, x1 - 0.1, D - 0.2, m.wood, 1.6);
    P.fence(s, x0 + 0.1, D - 0.2, x1 - 0.1, D - 0.2, m.wood, 1.6);
    if (own[3] < 0.55 * O && D - Yb > 4.5) {
      const e = Yb + 2.6,
        xa = flip ? x0 : x0 + w * 0.4,
        am = own[1] < 0.5 ? side : M('clap', 0xa8a498);
      s.box(xa + 0.1, Yb - 0.1, 0, xa + w * 0.6 - 0.1, e, 3, am);
      shedRoof(s, xa + 0.1, Yb - 0.1, xa + w * 0.6 - 0.1, e, 3.7, 3, m.roof, am, 0.1);
    }
    const back = r(),
      px = x0 + w / 2;
    if (back < 0.35)
      st.old === undefined
        ? P.tree(s, r, px, D - 2.2, 0.65, st)
        : grown(s, r, px, D - 2.2, 2.4 + 8 * pow(O, 0.75) * (0.7 + 0.3 * own[2]), 'round', { bare: st.bare });
    else if (back < 0.6) {
      s.box(px - 0.9, D - 2.2, 0, px + 0.9, D - 0.5, 1.9, m.wood, 0, m.metal);
    } else if (back < 0.8)
      for (let q = 0; q < 6; q++) P.shrub(s, r, x0 + r.range(0.6, w - 0.6), r.range(Yb + 3, D - 0.8), 0.5);
    else ground(s, x0 + 0.3, Yb, x1 - 0.3, D - 0.4, 'conc', 0x9c968c, 0.035);
    if (st.wild) for (let q = 0; q < 5; q++) P.shrub(s, st.roll, x0 + st.roll() * w, Yb + st.roll() * (D - Yb), 1);
  }
  return H;
}
