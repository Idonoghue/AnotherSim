// The market: a hall, a cross, and stalls along little paved lanes, on ground of any shape. market-plan.mjs decides
// what goes where; this file only draws it.
// Rules: the lanes, pitches and everything underfoot depend on the plot and its seed alone. state.filled, 0 to 1, says
// how many pitches are taken, best first, and changes nothing else. No people or beasts in here: life/ brings them.
import {
  start,
  srgb,
  block,
  pitch,
  strut,
  poly,
  pump,
  neglect,
  louvre,
  mold,
  rect,
  grown,
  ring,
  SLATE,
  TILE,
  BRICK,
  STONE,
  TRIM,
} from './works-parts.mjs';
import { lathe } from './works-town.mjs';
import { yard as paving } from './land-ground.mjs';
import { hills, even, lengthOf, nearestOn } from './market-ways.mjs';
import { rng } from '../../buildings/core.mjs';
import { garden } from '../../buildings/greenery.mjs';
import { inPoly, crs, sub } from '../../buildings/parcels.mjs';
import { stuff, spot, LIFT, SELL, tail, pens, shed, bare, tackle, litter, hallBench } from './market-stalls.mjs';
import { marketPlan, takenOf, facing, hallOf } from './market-plan.mjs';
export { marketPlan, planOf, takenOf, hallOf, TRADES } from './market-plan.mjs';

export const MARKET = {
  iron: { w: 1, built: [1862, 1914], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
  arcade: { w: 1, built: [1790, 1872], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM },
  timber: { w: 0.9, built: [1780, 1880], wall: 'stone', hex: STONE, slate: TILE, trim: TRIM },
};
// Which way the box round the plot is turned: with the hall, so that its walls run true.
export const turned = (outline, streets) => hallOf(outline, streets)?.a ?? facing(outline, streets);

// ---- Ground: painted, never built. Anything flatter than 12 cm becomes part of the ground when the place is drawn.
function fan(s, P, z, M) {
  // any outline, cut into triangles ear by ear
  let I = P.map((_, i) => i);
  const ok = (a, b, c) => crs(sub(P[b], P[a]), sub(P[c], P[a]));
  for (let guard = 0; I.length > 3 && guard < 4000; guard++) {
    let done = false,
      slack = guard > 2000;
    for (let k = 0; k < I.length; k++) {
      const a = I[(k + I.length - 1) % I.length],
        b = I[k],
        c = I[(k + 1) % I.length],
        v = ok(a, b, c);
      if (v <= 1e-7) {
        if (Math.abs(v) <= 1e-7) {
          I.splice(k, 1);
          done = true;
          break;
        }
        continue;
      }
      if (
        !slack &&
        I.some(
          i =>
            i !== a &&
            i !== b &&
            i !== c &&
            Math.min(Math.hypot(...sub(P[i], P[a])), Math.hypot(...sub(P[i], P[b])), Math.hypot(...sub(P[i], P[c]))) >
              1e-4 &&
            ok(a, b, i) >= 0 &&
            ok(b, c, i) >= 0 &&
            ok(c, a, i) >= 0,
        )
      )
        continue;
      s.tri([...P[a], z], [...P[b], z], [...P[c], z], M);
      I.splice(k, 1);
      done = true;
      break;
    }
    if (!done) break;
  }
  if (I.length === 3) s.tri(...I.map(i => [...P[i], z]), M);
}
const disc = (s, [x, y], R, z, M, n = 12) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28318,
      b = ((i + 1) / n) * 6.28318;
    s.tri([x, y, z], [x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], M);
  }
};
function strip(s, pts, w, z, M, inside) {
  const n = pts.length;
  for (let i = 1; i < n; i++) {
    const [a, b] = [pts[i - 1], pts[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.05) continue;
    const nx = ((-(b[1] - a[1]) / l) * w) / 2,
      ny = (((b[0] - a[0]) / l) * w) / 2;
    s.quad2(
      [a[0] + nx, a[1] + ny, z],
      [a[0] - nx, a[1] - ny, z],
      [b[0] - nx, b[1] - ny, z],
      [b[0] + nx, b[1] + ny, z],
      M,
    );
  }
  for (const p of pts)
    if (
      [0, 1, 2, 3, 4, 5, 6, 7].every(k =>
        inside([p[0] + Math.cos(k * 0.7854) * w * 0.46, p[1] + Math.sin(k * 0.7854) * w * 0.46]),
      )
    )
      disc(s, p, w / 2, z, M, 10);
}

// On very large grounds the stalls furthest down the list are drawn simply, so that a market of any size stays within
// what a building may cost.
const light = s =>
  s.thin
    ? s
    : Object.create(s, {
        thin: { value: 0.14 },
        quad2: { value: (...a) => s.quad2(...a) },
        tri: { value: (...a) => s.tri(...a) },
        n: { get: () => s.n },
      });

function hall(c, H0) {
  // the market house, on the same ground whatever is let round it
  const { s, m, r, name } = c,
    { x: cx, y: cy, w, d } = H0,
    W = w + 13,
    hw = w / 2 - 0.75,
    hd = d / 2 - 0.75,
    x0 = cx - hw,
    x1 = cx + hw,
    y0 = cy - hd,
    y1 = cy + hd,
    flag = m.M('walk', 0x9a907e),
    blocks = c.blocks;
  let H = 12;
  const open = (h, M, k, tops) => {
      const nx = Math.round((x1 - x0) / k),
        ny = Math.max(2, Math.round((y1 - y0) / k)),
        T = [];
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= ny; j++)
          if (!i || !j || i === nx || j === ny || tops)
            T.push([x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny, i, j]);
      return { nx, ny, T };
    },
    roofs = [];
  s.box(x0 - 0.6, y0 - 0.6, 0, x1 + 0.6, y1 + 0.6, 0.3, m.stone, 0, flag);
  if (name === 'iron') {
    // iron columns with fretted brackets, two roofs one above the other with glass between
    const h = 5,
      g = m.M('plain', r.pick([0x3c5a4c, 0x4a5a6c, 0x6c3430])),
      { T, nx, ny } = open(h, g, 4.2);
    for (const [x, y] of T) {
      s.cyl(x, y, 0.3, 0.26, 1, 0.2, 8, m.iron);
      s.cyl(x, y, 1, 0.14, h, 0.12, 6, g);
      s.box(x - 0.24, y - 0.24, h - 0.35, x + 0.24, y + 0.24, h, g);
    }
    const arc = (a, b) => {
        for (const e of [0, 1]) {
          /* a cast bracket: a quarter circle with a ring in the corner */ const p = e ? b : a,
            q = e ? a : b,
            L = Math.hypot(q[0] - p[0], q[1] - p[1]),
            u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L],
            R = Math.min(1.5, L * 0.36),
            at = (d, z) => [p[0] + u[0] * d, p[1] + u[1] * d, z],
            n = s.thin ? 2 : 4,
            c0 = i => {
              const t = ((i / n) * Math.PI) / 2;
              return [R - Math.cos(t) * R + 0.08, h - 0.12 - R + Math.sin(t) * R];
            };
          for (let i = 0; i < n; i++) {
            const [d0, z0] = c0(i),
              [d1, z1] = c0(i + 1);
            s.quad2(at(d0 - 0.02, z0), at(d0 + 0.12, z0 - 0.05), at(d1 + 0.12, z1 - 0.11), at(d1 - 0.02, z1), g);
          }
          if (s.thin) continue;
          const o = [0.42, h - 0.5],
            r1 = 0.24,
            r0 = 0.15;
          for (let i = 0; i < 6; i++) {
            const t = (i / 6) * 6.28318,
              v = ((i + 1) / 6) * 6.28318,
              k = (t, r) => at(o[0] + Math.cos(t) * r, o[1] + Math.sin(t) * r);
            s.quad2(k(t, r0), k(t, r1), k(v, r1), k(v, r0), g);
          }
        }
      },
      glazed = () => {
        for (;;) {
          const q = r();
          if (lit3(Math.floor(q * 9973)) < 0.72) return q;
        }
      };
    for (let i = 0; i < nx; i++)
      for (const y of [y0, y1]) arc([x0 + ((x1 - x0) * i) / nx, y], [x0 + ((x1 - x0) * (i + 1)) / nx, y]);
    for (let j = 0; j < ny; j++)
      for (const x of [x0, x1]) arc([x, y0 + ((y1 - y0) * j) / ny], [x, y0 + ((y1 - y0) * (j + 1)) / ny]);
    for (const y of [y0, y1]) s.box(x0 - 0.2, y - 0.16, h - 0.1, x1 + 0.2, y + 0.16, h + 0.35, g);
    for (const x of [x0, x1]) s.box(x - 0.16, y0, h - 0.1, x + 0.16, y1, h + 0.35, g);
    const e = hd * 0.5,
      z1 = h + 2.1,
      b = [x0 - 0.8, y0 - 0.8, x1 + 0.8, y1 + 0.8],
      t = [x0 + e, y0 + e, x1 - e, y1 - e],
      A = rect(...b),
      B = rect(...t);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) & 3;
      s.quad([...A[i], h + 0.35], [...A[j], h + 0.35], [...B[j], z1], [...B[i], z1], m.shingle);
      s.quad([...A[i], h + 0.2], [...A[j], h + 0.2], [...B[j], z1 - 0.15], [...B[i], z1 - 0.15], m.under);
      strut(s, [...A[i], h + 0.45], [...B[i], z1 + 0.1], 0.26, 0.14, g);
    }
    for (const f of ring(s, A)) {
      for (let u = 0.3; u < f.W - 0.2; u += 0.5)
        f.tri([u, h + 0.36, 0.04], [u + 0.44, h + 0.36, 0.04], [u + 0.22, h - 0.15, 0.04], m.white);
      f.box(0, h + 0.3, f.W, h + 0.5, -0.05, 0.08, m.white);
    }
    for (const f of ring(s, B)) {
      const k = Math.round(f.W / 1.4);
      for (let i = 0; i < k; i++) {
        f.quad(
          [(f.W * i) / k + 0.06, z1, 0],
          [(f.W * (i + 1)) / k - 0.06, z1, 0],
          [(f.W * (i + 1)) / k - 0.06, z1 + 1.5, 0],
          [(f.W * i) / k + 0.06, z1 + 1.5, 0],
          m.glass,
          glazed(),
        );
        if (!s.thin)
          f.quad(
            [(f.W * i) / k, z1 + 0.98, 0.02],
            [(f.W * (i + 1)) / k, z1 + 0.98, 0.02],
            [(f.W * (i + 1)) / k, z1 + 1.05, 0.02],
            [(f.W * i) / k, z1 + 1.05, 0.02],
            g,
          );
        f.box((f.W * i) / k - 0.07, z1, (f.W * i) / k + 0.07, z1 + 1.5, -0.1, 0.06, g);
      }
      f.box(0, z1 - 0.1, f.W, z1 + 0.1, -0.1, 0.1, g);
    }
    const R = pitch(
      c,
      { x0: t[0], y0: t[1], x1: t[2], y1: t[3], h: z1 + 1.5 },
      { axis: 'x', rise: 2.6, hip: [0, 0], wall: m.glass, over: 0.5, fascia: g },
    );
    {
      const L = t[2] - t[0],
        n = Math.max(3, Math.round((L - 1.4) / 2.3)),
        e = (L - 1.4) / n;
      for (const sg of [-1, 1])
        for (let i = 0; i < n; i++) {
          /* patent glazing: narrow panes in iron bars, a few of them mended */ const u0 = t[0] + 0.7 + e * i + 0.22,
            u1 = u0 + e - 0.44,
            P = (u, v, d) => R.at(sg, u, v, d);
          s.quad(P(u0 - 0.1, 0.28, 0.2), P(u1 + 0.1, 0.28, 0.2), P(u1 + 0.1, 0.93, 0.2), P(u0 - 0.1, 0.93, 0.2), g);
          const nu = s.thin ? 1 : 3,
            nv = s.thin ? 1 : 3;
          for (let a = 0; a < nu; a++)
            for (let b = 0; b < nv; b++) {
              const v = [0.3, 0.51, 0.72, 0.91],
                x0_ = u0 + ((u1 - u0) * a) / nu + 0.03,
                x1_ = u0 + ((u1 - u0) * (a + 1)) / nu - 0.03,
                y0_ = nv === 1 ? 0.3 : v[b] + 0.008,
                y1_ = nv === 1 ? 0.91 : v[b + 1] - 0.008;
              s.quad(
                P(x0_, y0_, 0.24),
                P(x1_, y0_, 0.24),
                P(x1_, y1_, 0.24),
                P(x0_, y1_, 0.24),
                r.chance(0.05) ? m.under : m.glass,
                glazed(),
              );
            }
        }
      if (!s.thin) {
        const z = R.top,
          n = Math.round(L / 0.55);
        for (let i = 0; i < n; i++) {
          const u = t[0] + (L * (i + 0.5)) / n;
          if (Math.abs(u - cx) < 1.4) continue;
          s.tri([u - 0.2, cy, z], [u + 0.2, cy, z], [u, cy, z + 0.42], g);
          s.tri([u + 0.12, cy, z + 0.1], [u + 0.43, cy, z + 0.1], [u + 0.275, cy, z + 0.3], g);
        }
        for (const x of [t[0] - 0.3, t[2] + 0.3]) {
          strut(s, [x, cy, z - 0.1], [x, cy, z + 1.5], 0.1, 0.1, g);
        }
        for (const [x, y] of [
          [b[0], b[1]],
          [b[2], b[1]],
          [b[2], b[3]],
          [b[0], b[3]],
        ]) {
          const dx = x < cx ? 0.75 : -0.75,
            dy = y < cy ? 0.75 : -0.75;
          strut(s, [x + dx * 0.15, y + dy * 0.15, h + 0.25], [x + dx, y + dy, h - 0.7], 0.1, 0.1, m.iron);
          strut(s, [x + dx, y + dy, h - 0.7], [x + dx, y + dy, 0.3], 0.1, 0.1, m.iron);
        }
      }
    }
    louvre(c, cx, cy, R.top - 0.4, 0.9, 1.7, m.shingle);
    strut(s, [cx, cy, R.top + 2.4], [cx, cy, R.top + 4.2], 0.1, 0.1, m.iron);
    H = R.top + 4;
    s.mass(x0 + 1, y0 + 1, h - 2.1, x1 - 1, y1 - 1, h + 0.3);
  } else if (name === 'timber') {
    const h = 3.1,
      { T } = open(h, m.plank, 3.6, 1),
      oak = m.M('wood', 0x5c4a38);
    for (const [x, y, i, j] of T) {
      s.box(x - 0.3, y - 0.3, 0.3, x + 0.3, y + 0.3, 0.7, m.stone);
      s.box(x - 0.17, y - 0.17, 0.7, x + 0.17, y + 0.17, h, oak);
      if (y === y0 || y === y1)
        for (const e of [-1, 1])
          if (x + e > x0 && x + e < x1) strut(s, [x, y, h - 1], [x + e * 0.9, y, h - 0.1], 0.14, 0.14, oak);
      if (x === x0 || x === x1)
        for (const e of [-1, 1])
          if (y + e > y0 && y + e < y1) strut(s, [x, y, h - 1], [x, y + e * 0.9, h - 0.1], 0.14, 0.14, oak);
    }
    for (const y of [y0, y1]) s.box(x0 - 0.2, y - 0.15, h - 0.1, x1 + 0.2, y + 0.15, h + 0.2, oak);
    for (const x of [x0, x1]) s.box(x - 0.15, y0, h - 0.1, x + 0.15, y1, h + 0.2, oak);
    const R = pitch(
      c,
      { x0, y0, x1, y1, h: h + 0.2 },
      { axis: 'x', rise: hd * 0.82, hip: [0.62, 0.62], hipk: 0.9, over: 0.9, wall: oak, verge: 0.3 },
    );
    for (const sg of [-1, 1])
      for (const t of W > 40 ? [-0.52, 0, 0.52] : [-0.4, 0.4]) {
        const u = cx + t * hw,
          a = R.at(sg, u, 0.34, 0.1),
          w = 1.1,
          y1 = a[1] - sg * hd * 0.36,
          zt = a[2] + 1.35,
          f = sg * 0.02;
        s.box(u - w, Math.min(a[1], y1), a[2] - 0.3, u + w, Math.max(a[1], y1), zt, oak);
        for (let k = 0; k < 3; k++)
          s.quad(
            [u - w + 0.15, a[1] + sg * 0.04, a[2] + 0.2 + k * 0.38],
            [u + w - 0.15, a[1] + sg * 0.04, a[2] + 0.2 + k * 0.38],
            [u + w - 0.15, a[1] + sg * 0.04, a[2] + 0.46 + k * 0.38],
            [u - w + 0.15, a[1] + sg * 0.04, a[2] + 0.46 + k * 0.38],
            m.white,
          );
        for (const e of [-1, 1])
          s.quad(
            [u + e * (w + 0.25), a[1] + sg * 0.3, zt - 0.15],
            [u, a[1] + sg * 0.3, zt + 0.75],
            [u, a[1] - sg * hd * 0.62, zt + 0.75],
            [u + e * (w + 0.25), y1, zt - 0.15],
            m.shingle,
          );
        s.tri([u - w, a[1] + sg * 0.03, zt], [u + w, a[1] + sg * 0.03, zt], [u, a[1] + sg * 0.03, zt + 0.68], oak);
      }
    const z = R.top - 0.7,
      q = 1.15;
    s.box(cx - q, cy - q, z, cx + q, cy + q, z + 2.2, m.white);
    for (const f of ring(s, rect(cx - q, cy - q, cx + q, cy + q))) {
      f.box(0.45, z + 0.9, 2 * q - 0.45, z + 2, 0, 0.06, m.iron);
      f.box(0.55, z + 1, 2 * q - 0.55, z + 1.9, 0.06, 0.09, m.white);
      f.box(q - 0.05, z + 1.4, q + 0.05, z + 1.85, 0.09, 0.12, m.iron);
    }
    pitch(
      c,
      { x0: cx - q, y0: cy - q, x1: cx + q, y1: cy + q, h: z + 2.2 },
      { rise: 2.2, hip: [1, 1], hipk: 1, over: 0.3 },
    );
    H = z + 5;
    s.mass(x0 + 1, y0 + 1, h - 2.2, x1 - 1, y1 - 1, h + 0.2);
  } else {
    // market house: open arches below, a hall above, a clock over all
    const h1 = 4.4,
      h = 9,
      a = m.M('stone', 0x8a8172),
      B = (() => {
        const p = rect(x0 + 3, y0, x1 - 3, y1);
        return block(c, x0 + 3, y0, x1 - 3, y1, h, 1, {
          z0: h1,
          bay: 3.2,
          w: 1.3,
          h: 2.5,
          sill: 1,
          div: 2,
          lintel: m.trim,
          quoin: m.trim,
          eave: m.trim,
          plinth: 0,
        });
      })();
    blocks.push(B);
    for (const f of B.F) {
      const k = Math.max(2, Math.round(f.W / 3.4)),
        w = f.W / k;
      for (let i = 0; i <= k; i++)
        f.box(Math.max(0, w * i - 0.42), 0.3, Math.min(f.W, w * i + 0.42), h1, -0.8, 0, m.wall);
      for (let i = 0; i < k; i++) {
        const u = w * (i + 0.5),
          R = w / 2 - 0.42,
          z = h1 - 0.35 - R;
        f.box(w * i, h1 - 0.36, w * (i + 1), h1, -0.8, 0, m.wall);
        for (let j = 0; j < 8; j++) {
          const p = t => [u - Math.cos((t / 8) * Math.PI) * R, z + Math.sin((t / 8) * Math.PI) * R],
            A = p(j),
            C = p(j + 1);
          f.quad([A[0], A[1], 0], [C[0], C[1], 0], [C[0], h1 - 0.3, 0], [A[0], h1 - 0.3, 0], m.wall);
          f.quad([...A, 0], [...C, 0], [...C, -0.8], [...A, -0.8], m.wall);
          f.quad(
            [A[0], A[1], 0.06],
            [C[0], C[1], 0.06],
            [u + (C[0] - u) * 1.17, z + (C[1] - z) * 1.17, 0.06],
            [u + (A[0] - u) * 1.17, z + (A[1] - z) * 1.17, 0.06],
            m.trim,
          );
        }
      }
      mold([f], h1 - 0.05, 0.3, 0.18, m.trim);
      mold([f], h - 0.1, 0.35, 0.45, m.trim);
    }
    s.quad([B.x0, B.y0, h1 - 0.02], [B.x1, B.y0, h1 - 0.02], [B.x1, B.y1, h1 - 0.02], [B.x0, B.y1, h1 - 0.02], m.under);
    const f = B.F[0],
      R = pitch(c, { ...B, h: h + 0.2 }, { axis: 'x', rise: hd * 0.5, hip: [1, 1], hipk: 0.9, over: 0.4 });
    f.quad(
      [f.W / 2 - 4, h + 0.2, 0.3],
      [f.W / 2 + 4, h + 0.2, 0.3],
      [f.W / 2 + 0.1, h + 2, 0.3],
      [f.W / 2 - 0.1, h + 2, 0.3],
      m.wall,
    );
    for (const e of [-1, 1])
      f.quad(
        [f.W / 2 + e * 4.2, h + 0.2, 0.42],
        [f.W / 2, h + 2.2, 0.42],
        [f.W / 2, h + 1.85, 0.42],
        [f.W / 2 + e * 3.7, h + 0.2, 0.42],
        m.trim,
      );
    {
      const p = f.at(f.W / 2 - 4.1, h, 0.3),
        b = f.at(f.W / 2, h, -hd * 0.45),
        t = f.at(f.W / 2, h, 0.3),
        q = f.at(f.W / 2 + 4.1, h, 0.3);
      for (const v of [p, q]) s.tri([v[0], v[1], h + 0.3], [t[0], t[1], h + 2.2], [b[0], b[1], h + 2.2], m.shingle);
    }
    const z = R.top - 0.8,
      q = 1.5;
    s.box(cx - q, cy - q, z, cx + q, cy + q, z + 3, m.wall);
    for (const g of ring(s, rect(cx - q, cy - q, cx + q, cy + q))) {
      lathe0(g, q, z + 1.7, 0.95, m.trim, 0.06);
      lathe0(g, q, z + 1.7, 0.8, m.white, 0.1);
      g.box(q - 0.05, z + 1.7, q + 0.05, z + 2.35, 0.1, 0.14, m.iron);
      g.box(q, z + 1.65, q + 0.5, z + 1.75, 0.1, 0.14, m.iron);
      mold([g], z + 2.8, 0.3, 0.25, m.trim);
    }
    for (let i = 0; i < 8; i++) {
      const t = ((i + 0.5) / 8) * 6.28318;
      s.box(
        cx + Math.cos(t) * 1.05 - 0.1,
        cy + Math.sin(t) * 1.05 - 0.1,
        z + 3.1,
        cx + Math.cos(t) * 1.05 + 0.1,
        cy + Math.sin(t) * 1.05 + 0.1,
        z + 5,
        m.white,
      );
    }
    s.cyl(cx, cy, z + 3.6, 0.5, z + 4.4, 0.2, 8, m.iron);
    lathe(
      s,
      cx,
      cy,
      [
        [z + 5, 1.45],
        [z + 5.25, 1.45],
        [z + 5.7, 1.2],
        [z + 6.3, 0.75],
        [z + 6.6, 0.1],
        [z + 8, 0.04],
      ],
      12,
      m.copper,
    );
    H = z + 8;
    s.mass(cx - q, cy - q, z, cx + q, cy + q, z + 3);
  }
  if (c.kept && name !== 'arcade')
    for (let x = x0 + 3; x < x1 - 2; x += 4.2)
      for (const y of hd > 7 ? [cy - hd * 0.5, cy + hd * 0.5] : [cy]) {
        const q = rng(Math.round(x * 7 + y * 3)),
          f = spot(s, x, y, q.range(-0.05, 0.05), 0.3);
        hallBench(f, c.K, 2.6, q);
      }
  return H;
}

export function market(s, r, W, D, st) {
  const site = st.site ?? {
      poly: [
        [0, 0],
        [W, 0],
        [W, D],
        [0, D],
      ],
      street: [1, 0, 0, 0],
      at: [0, 0],
      a: 0,
      seed: 1,
    },
    plan = marketPlan(site.poly, site.street, site.seed ?? 1),
    ca = Math.cos(site.a),
    sa = Math.sin(site.a),
    to = ([x, y]) => [(x - site.at[0]) * ca + (y - site.at[1]) * sa, (y - site.at[1]) * ca - (x - site.at[0]) * sa],
    P = site.poly.map(to),
    inside = p => inPoly(P, p);
  const taken = takenOf(plan, st);
  st.work = plan.pitches.length ? taken / plan.pitches.length : st.work;
  const c = start(s, r, W, D, st, MARKET),
    { m } = c,
    K = (c.K = stuff(c, 0)),
    was = c.st.bend ?? st.bend,
    seed = site.seed ?? 1;
  c.blocks = [];
  c.lay = 0;
  if (s.info) Object.assign(s.info, { taken, pitches: plan.pitches.length });
  // Whatever age or neglect scatters about stays on the plot, whatever its shape.
  if (was && !c.kept)
    st.bend = (q, n, k0) => {
      was(q, n, k0);
      const f = q.t.r === 0 && !q.t.x && !q.t.y;
      if (!f) return;
      let o = n;
      for (let i = n; i < q.n; i++) {
        const a = i * 9,
          x = (q.pos[a] + q.pos[a + 3] + q.pos[a + 6]) / 3,
          y = (q.pos[a + 1] + q.pos[a + 4] + q.pos[a + 7]) / 3;
        if (!inPoly(P, [x, y])) continue;
        if (o !== i) {
          q.pos.copyWithin(o * 9, a, a + 9);
          q.mat[o] = q.mat[i];
          q.seed[o] = q.seed[i];
        }
        o++;
      }
      q.n = o;
    };
  // Underfoot: ash and beaten earth, setts in the lanes with a stone drain down the middle, flags round the hall and
  // the cross.
  const G = (k, x) => s.material({ ...paving(k), ...x }),
    long = c.yr > 9,
    base = G('cinder', { c: srgb(0x6a5d4c) }),
    earth = G('earth', { c: srgb(0x7c6a52) }),
    setts = G(long ? 'cobbles' : 'setts', { c: srgb(0x8c867e) }),
    flags = G('flags'),
    wet = G('setts', { c: srgb(0x6e6962) }),
    straw = s.material({ type: 'dirt', c: srgb(0x8c7d56), age: 0.3 }),
    worn = G('cobbles', { c: srgb(0x7f776b) }),
    trod = G('earth', { c: srgb(0x85735a) }),
    slab = G('flags', { c: srgb(0x8d867a) }),
    old = { row: 0, cross: 1, ring: 2, worn: 3, main: 4 },
    lanes = plan.lanes
      .map(l => ({ ...l, pts: l.pts.map(to) }))
      .sort((a, b) => old[a.main ? 'main' : a.kind] - old[b.main ? 'main' : b.kind]);
  fan(s, P, 0.02, base);
  const g = rng(seed * 31 + 5),
    pitches = plan.pitches.map(o => {
      const [x, y] = to([o.x, o.y]);
      return { ...o, x, y, a: o.a - site.a };
    });
  for (const o of pitches) {
    const C = Math.cos(o.a),
      S = Math.sin(o.a),
      q = (i, j) => [
        o.x + C * i * o.w * 0.53 - S * j * o.d * 0.53,
        o.y + S * i * o.w * 0.53 + C * j * o.d * 0.53,
        0.026,
      ];
    if (o.trade === 'beasts') s.quad2(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), straw);
    else if (g.chance(0.75)) s.quad2(q(-1, -1), q(1, -1), q(1, 0.9), q(-1, 0.8), earth);
  }
  // The rows are paved like streets, with a drain down the middle. The old ways never were: feet have beaten the earth
  // hard and wide, somebody has thrown down cobbles where it was worst, and a few flags lie where most people tread.
  // Each has a ragged edge.
  for (const l of lanes)
    if (!l.ws) {
      strip(s, l.pts, l.w, l.kind === 'ring' ? 0.03 : 0.029, l.kind === 'ring' ? flags : setts, inside);
      if (l.kind !== 'ring') strip(s, l.pts, 0.34, 0.0305, wet, () => false);
    }
  {
    const wob = hills(seed * 13 + 3, 2.6),
      far_ = hills(seed * 17 + 9, 8),
      side = (l, k) => {
        const p = even(l.pts, 0.8),
          L = lengthOf(l.pts);
        let j = 1,
          d = 0,
          last = l.pts[0];
        const w = p.map((q, i) => {
          const n = nearestOn(q, l.pts),
            a = l.ws[n.i - 1],
            b = l.ws[n.i];
          return a + (b - a) * n.t;
        });
        return [p, w, k];
      },
      ribbon = (p, half, z, M) => {
        const at = (i, e) => {
          const a = p[Math.max(0, i - 1)],
            b = p[Math.min(p.length - 1, i + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
          let h = half(i, e);
          for (let go = 0; go < 5; go++) {
            const q = [p[i][0] + n[0] * e * h, p[i][1] + n[1] * e * h];
            if (inside(q)) return [...q, z];
            h *= 0.72;
          }
          return [...p[i], z];
        };
        for (let i = 1; i < p.length; i++)
          if (half(i, 1) > 0.05 && half(i - 1, 1) > 0.05) s.quad2(at(i - 1, 1), at(i - 1, -1), at(i, -1), at(i, 1), M);
      };
    const L = lanes.filter(l => l.ws).map(l => side(l));
    for (const [p, w] of L) ribbon(p, (i, e) => w[i] / 2 + 0.35 + 0.55 * wob(p[i][0] + e * 3, p[i][1]), 0.032, trod);
    for (const [p, w] of L)
      ribbon(
        p,
        (i, e) =>
          (w[i] / 2) *
          (0.72 + 0.24 * wob(p[i][0], p[i][1] + e * 4) - 0.55 * Math.max(0, far_(p[i][0], p[i][1]) - 0.12)),
        0.034,
        worn,
      );
    for (const [p, w] of L) {
      const q = rng(seed * 41 + p.length);
      for (let i = 1; i < p.length - 1; i++) {
        if (far_(p[i][0] + 40, p[i][1]) < -0.05 || q() < 0.25) continue;
        const a = Math.atan2(p[i + 1][1] - p[i - 1][1], p[i + 1][0] - p[i - 1][0]) + q.range(-0.12, 0.12),
          C = Math.cos(a),
          S = Math.sin(a),
          v = q.range(-0.22, 0.22) * w[i],
          h = q.range(0.34, 0.5),
          k = q.range(0.28, 0.46),
          c = [p[i][0] - S * v, p[i][1] + C * v];
        const Q = [
          [-h, -k],
          [h, -k],
          [h, k],
          [-h, k],
        ].map(([x, y]) => [c[0] + C * x - S * y, c[1] + S * x + C * y]);
        if (Q.every(inside)) s.quad2(...Q.map(b => [...b, 0.036]), slab);
      }
    }
  }
  // What years of market days leave underfoot, by what is sold there: crushed greens, straw, slops and meltwater
  // running to the drain, coal dust and mud where the carts stand.
  if (plan.cross) {
    const [x, y] = to(plan.cross),
      q = rng(seed * 3 + 8),
      R = Array.from({ length: 14 }, () => q.range(2.3, 3.3));
    for (let i = 0; i < 14; i++) {
      const f = k => {
        const a = (k / 14) * 6.28318;
        return [x + Math.cos(a) * R[k % 14], y + Math.sin(a) * R[k % 14], 0.04];
      };
      s.tri([x, y, 0.04], f(i), f(i + 1), slab);
    }
  }
  const crushed = s.material({ type: 'dirt', c: srgb(0x59603a), age: 0.4 }),
    slops = G('mud', { c: srgb(0x4a443b) }),
    dust = s.material({ type: 'dirt', c: srgb(0x54493c), age: 0.5 }),
    blot = (x, y, a, R, R2, z, M) => {
      const C = Math.cos(a),
        S = Math.sin(a),
        n = 9,
        J = Array.from({ length: n }, () => g.range(0.55, 1.15)),
        at = i => {
          const t = (i / n) * 6.28318,
            u = Math.cos(t) * R * J[i % n],
            v = Math.sin(t) * R2 * J[i % n];
          return [x + C * u - S * v, y + S * u + C * v];
        };
      for (let i = 0; i < n; i++) {
        const p = at(i),
          q = at(i + 1);
        if (inside(p) && inside(q)) s.tri([x, y, z], [...p, z], [...q, z], M);
      }
    };
  for (const o of pitches) {
    const M = {
      veg: crushed,
      plants: crushed,
      fruit: crushed,
      fish: slops,
      meat: slops,
      crockery: straw,
      baskets: straw,
      butter: straw,
      beasts: slops,
      carts: dust,
      pots: dust,
      shed: dust,
    }[o.trade];
    if (!M || g.chance(0.2)) continue;
    const n = M === slops ? 3 : 2,
      a = o.a - Math.PI / 2;
    for (let k = 0; k < n; k++) {
      const e = o.d / 2 + (M === slops ? 0.1 + k * 0.55 : g.range(-0.3, 0.8)),
        f = g.range(-0.4, 0.4) * o.w;
      blot(
        o.x + Math.cos(a) * e + Math.cos(o.a) * f,
        o.y + Math.sin(a) * e + Math.sin(o.a) * f,
        g() * 6.28,
        g.range(0.45, 0.95),
        g.range(0.25, 0.6),
        0.0415 + k * 0.0002,
        M,
      );
    }
  }
  for (let i = 0; i < plan.spare.length; i++) {
    const o = plan.spare[i],
      [x, y] = to([o.x, o.y]);
    blot(
      x,
      y,
      g() * 6.28,
      o.r * g.range(0.5, 1),
      o.r * g.range(0.4, 0.8),
      0.0275,
      g.pick([dust, straw, crushed, slops]),
    );
  }

  // What stands on a floor of its own is only the hall, or the cross if there is none. Everything else follows the
  // ground.
  let H = 5;
  if (plan.hall) {
    const [x, y] = to([plan.hall.x, plan.hall.y]),
      e = plan.hall.w / 2 - 0.15,
      f = plan.hall.d / 2 - 0.15;
    s.mass(x - e, y - f, 0, x + e, y + f, 0.3);
    H = hall(c, { ...plan.hall, x, y });
  }
  if (!plan.hall) {
    const [x, y] = to(plan.cross ?? [plan.pitches[0]?.x ?? site.poly[0][0], plan.pitches[0]?.y ?? site.poly[0][1]]);
    s.mass(x - 1.1, y - 1.1, 0, x + 1.1, y + 1.1, 0.3);
  }
  if (plan.cross) {
    const [x, y] = to(plan.cross),
      z = -LIFT;
    for (let k = 0; k < 3; k++)
      s.cyl(x, y, k ? k * 0.28 : z, 1.6 - k * 0.42, (k + 1) * 0.28, 1.6 - k * 0.42, 8, m.stone);
    s.cyl(x, y, 0.84, 0.24, 4.4, 0.17, 8, m.trim);
    s.box(x - 0.42, y - 0.42, 4.4, x + 0.42, y + 0.42, 5.3, m.stone);
    s.cyl(x, y, 5.3, 0.45, 6.1, 0.02, 4, m.stone);
  }
  // Every pitch draws from its own chance, so nobody moves when a neighbour comes or goes.
  if (c.kept)
    pitches.forEach((o, i) => {
      const q = rng(seed * 131 + i * 17 + 3),
        on = o.rank < taken,
        t = spot(o.rank < 175 ? s : light(s), o.x, o.y, o.a + (o.trade === 'shed' ? 0 : q.range(-0.035, 0.035)));
      if (o.trade === 'shed') return shed(t, K, c, o.w, o.d, q, on);
      if (o.trade === 'beasts') return pens(t, K, o.w, o.d, q, on);
      if (!on) return bare(t, K, o.w, o.d, q);
      o.trade === 'carts' ? tail(t, K, o.w, o.d, q) : SELL[o.trade](t, K, o.w - 0.12, o.d - 0.1, q);
      litter(t, K, o.trade, o.w, o.d, q);
    });
  if (c.kept)
    plan.spare.forEach((o, i) => {
      const q = rng(seed * 57 + i * 13 + 1),
        [x, y] = to([o.x, o.y]);
      if (q() < 0.3 + 0.6 * c.work) tackle(spot(s, x, y, q() * 6.28), K, Math.min(2.2, o.r), q);
    });
  // What the old ways part round: a tree with a bench of stones about it, or a trough and pump.
  for (const i of plan.isles) {
    const [x, y] = to([i.x, i.y]);
    if (i.kind === 'tree') {
      s.cyl(x, y, -LIFT, 1.05, 0.42, 0.95, 8, m.stone, 0, m.earth);
      const id = s.hold(x, y);
      garden(s, rng(seed * 23 + Math.round(x * 3)), x, y, 7.5, {
        kind: 'lime',
        bark: (m.bark ||= s.material({ type: 'plain', c: srgb(0x4a3e33), age: 0.2, plant: 1 })),
        shared: (c.crowns ||= {}),
        bare: c.st.bare,
      });
      s.release(id);
    } else {
      s.box(x - 0.95, y - 0.4, -LIFT, x + 0.95, y + 0.4, 0.62, m.stone, 0, m.dark);
      pump(c, x - 0.2, y + 1.05);
    }
  }
  // Gas lamps where the lanes meet, stone posts at the ways in, a pump by the cross.
  const lamp = (x, y) => {
      s.cyl(x, y, 0, 0.16, 0.8, 0.1, 6, m.iron);
      s.cyl(x, y, 0.8, 0.08, 3.4, 0.06, 6, m.iron);
      s.cyl(x, y, 3.4, 0.16, 3.95, 0.26, 4, m.lit);
      s.cyl(x, y, 3.95, 0.32, 4.25, 0.04, 4, m.iron);
      s.lamp(x, y, 3.7, 12, [1, 0.7, 0.36], 12);
    },
    free = (x, y, R) =>
      inside([x, y]) &&
      pitches.every(o => {
        const u = (x - o.x) * Math.cos(o.a) + (y - o.y) * Math.sin(o.a),
          v = (y - o.y) * Math.cos(o.a) - (x - o.x) * Math.sin(o.a);
        return Math.abs(u) > o.w / 2 + R || Math.abs(v) > o.d / 2 + R;
      });
  let lit = [];
  for (const e of plan.entrances) {
    const [x, y] = to([e.x, e.y]),
      a = e.a - site.a,
      n = [-Math.sin(a), Math.cos(a)],
      f = [Math.cos(a), Math.sin(a)];
    for (const j of [-1, 1]) {
      const u = x + n[0] * j * (e.w / 2 + 0.1) + f[0] * 0.7,
        v = y + n[1] * j * (e.w / 2 + 0.1) + f[1] * 0.7;
      if (free(u, v, 0.2)) s.cyl(u, v, -LIFT, 0.18, 0.95, 0.13, 6, m.stone);
    }
  }
  for (const l of [...lanes].reverse())
    for (let i = 1; i < l.pts.length && lit.length < 9; i++) {
      const [a, b] = [l.pts[i - 1], l.pts[i]],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 3; d < L; d += 4) {
        const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        for (const j of [-1, 1]) {
          const x = a[0] + u[0] * d - u[1] * j * (l.w / 2 + 0.3),
            y = a[1] + u[1] * d + u[0] * j * (l.w / 2 + 0.3);
          if (
            lit.length < 9 &&
            free(x, y, 0.22) &&
            lit.every(q => Math.hypot(q[0] - x, q[1] - y) > 15) &&
            lanes.every(k => k === l || k.pts.every((p, h) => !h || seg(k.pts[h - 1], p, x, y) > k.w / 2 + 0.2))
          ) {
            lit.push([x, y]);
            lamp(x, y);
          }
        }
      }
    }
  if (plan.cross) {
    const [x, y] = to(plan.cross);
    pump(c, x + 2.6, y + 0.6);
  }
  if (!c.kept) neglect(c, { blocks: c.blocks });
  return H;
}
const seg = (a, b, x, y) => {
  const u = b[0] - a[0],
    v = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1)));
  return Math.hypot(x - a[0] - u * t, y - a[1] - v * t);
};
const lit3 = x => {
  let h = Math.imul(x, 374761393) ^ Math.imul(7, 668265263) ^ Math.imul(3, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}; // the shader's own dice for a pane of glass: over .72 there is a blind behind it
const lathe0 = (f, u, v, R, M, d) => {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.28318,
      b = ((i + 1) / 12) * 6.28318;
    f.tri([u, v, d], [u + Math.cos(a) * R, v + Math.sin(a) * R, d], [u + Math.cos(b) * R, v + Math.sin(b) * R, d], M);
  }
};
