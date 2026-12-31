// Grown trees and bushes for the country of 1904, each in four weights, near, mid, small and tiny, and a plain lump
// that only hides the sky. Browser-safe and repeatable.
// A crown is a heap of rounded boughs. Only its outside is drawn: loose leaves over a dark core, each leaf carrying the
// tilt of the bough and of the
// whole crown (leafSeed), so the light falls across a tree and not across a leaf. Sizes are for scale 1; whoever plants
// them picks one of SIZES.
import { Scene, rng } from './core.mjs';
import { srgb } from './shade.mjs';
import { leafSeed, KIN, SORTS, SOLID } from './leaf.mjs';
const T = 6.2832,
  cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  unit = a => {
    const l = Math.hypot(...a) || 1;
    return a.map(v => v / l);
  };

// One card: a triangle round a disc of radius e whose middle is p and whose face looks along n, tipped a little any
// way. up: how much longer it is one way, along `along`.
// Its corners are in the order CORNER in cluster.mjs expects.
export function card(s, r, p, n, e, m, seed, { tip = 0.5, up = 1, along } = {}) {
  const z = unit(n.map(v => v + r.range(-tip, tip)));
  let y = along ? unit(along.map((v, i) => v - z[i] * (along[0] * z[0] + along[1] * z[1] + along[2] * z[2]))) : null;
  if (!y) {
    const x = unit(Math.abs(z[2]) < 0.9 ? [-z[1], z[0], 0] : [0, -z[2], z[1]]),
      q = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]],
      a = r() * T,
      c = Math.cos(a),
      t = Math.sin(a);
    y = [0, 1, 2].map(i => x[i] * c + q[i] * t);
  }
  const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]],
    at = (u, v) => [0, 1, 2].map(i => p[i] + (x[i] * u + y[i] * v * up) * e);
  s.tri(at(0, 2), at(-1.7320508, -1), at(1.7320508, -1), m, seed);
}
// boughs: [x, y, z, across, up]. o: { hex: [...], sort, bloom: { hex, share, sort }, droop }. k: { e: radius of a card
// in metres, n: how many layers of them cover a bough, core, in, tw: cards of twigs to a bough }
function heap(s, r, boughs, o, k) {
  const leaf =
      o.mats ||
      []
        .concat(o.hex)
        .map(h =>
          s.material({
            type: 'leaf',
            c: srgb(h),
            age: 0,
            dry: KIN.indexOf(o.sort === 'evergreen' || o.sort === 'needle' ? 'evergreen' : o.kin || 'garden'),
          }),
        ),
    always = o.sort === 'evergreen' || o.sort === 'needle',
    wooden =
      !always &&
      k.tw &&
      (o.woodM ?? s.material({ type: 'leaf', c: srgb(o.twig || 0x675848).map(v => v * 0.62), age: 0 })),
    bloom = o.bloom && s.material({ type: 'leaf', c: srgb(o.bloom.hex), age: 0 }),
    sort = o.sort || 'leaf',
    q4 = o.quarter || 0,
    spin = n => (q4 ? (q4 === 1 ? [-n[1], n[0], n[2]] : q4 === 2 ? [-n[0], -n[1], n[2]] : [n[1], -n[0], n[2]]) : n);
  let lo = 1e9,
    hi = -1e9,
    w = 0,
    c = [0, 0, 0];
  for (const b of boughs) {
    const v = b[3] * b[3] * b[4];
    w += v;
    for (let i = 0; i < 3; i++) c[i] += b[i] * v;
    lo = Math.min(lo, b[2] - b[4]);
    hi = Math.max(hi, b[2] + b[4]);
  }
  c = c.map(v => v / w);
  c[2] -= (hi - lo) * 0.12;
  const R = Math.max(...boughs.map(b => Math.hypot(b[0] - c[0], b[1] - c[1]) + b[3])),
    H = (hi - lo) / 2,
    size = o.small || 1;
  const whole = p => unit([(p[0] - c[0]) / R, (p[1] - c[1]) / R, (p[2] - c[2]) / H]),
    off = (p, b) => ((p[0] - b[0]) / b[3]) ** 2 + ((p[1] - b[1]) / b[3]) ** 2 + ((p[2] - b[2]) / b[4]) ** 2,
    inside = (p, me, q = 0.55) => boughs.some((b, i) => i !== me && off(p, b) < q);
  // Light and dark: tops of boughs bright, their skirts and the folds where two meet dark.
  const fold = (p, me) => {
      let d = 9;
      boughs.forEach((b, i) => {
        if (i !== me) d = Math.min(d, off(p, b));
      });
      return 0.42 + 0.58 * cl((d - 0.6) / 0.9);
    },
    shine = (p, me, up) => (0.1 + 0.34 * cl((p[2] - lo) / (hi - lo)) + 0.44 * up * up) * fold(p, me);
  // Bare twigs, for when the leaves are down: they stand in the crown all the year, each card fanning from inside a
  // bough out to its rim.
  const bare = (p, d, e, me) => {
    const b = boughs[me],
      u = unit([-d[1] + r.range(-0.7, 0.7), d[0] + r.range(-0.7, 0.7), r.range(-0.7, 0.7)]),
      mid = plus(p, d, e * 0.95);
    mid[2] = Math.max(mid[2], e * 0.3);
    card(
      s,
      r,
      mid,
      u,
      e,
      wooden,
      leafSeed(
        (0.17 + 0.36 * cl((mid[2] - lo) / (hi - lo))) * r.range(0.75, 1.2),
        spin(unit(plus(whole(mid), [d[0], d[1], d[2] + 0.3], 0.8))),
        'twig',
      ),
      { tip: 0.1, along: d.map(v => -v), up: o.rods ? 1.35 : 1 },
    );
  };
  if (wooden && o.on) {
    // the ends of real branches
    const by = boughs.map(() => []);
    for (const q of o.on) by[q.b].push(q);
    boughs.forEach((b, me) => {
      const L = by[me];
      if (!L.length) return;
      const h = o.hangs || 0,
        up = o.ends || 0;
      for (let i = 0; i < k.tw; i++) {
        const q = L[i % L.length],
          t = i < L.length ? 0.82 : r.range(0.25, 1),
          a = on(q.P, t),
          d0 = way(q.P, t),
          out = unit(plus(whole(a), [0, 0, 1], 0.2)),
          d = unit(
            [0, 1, 2].map(
              j =>
                d0[j] * 0.9 + out[j] * 0.55 + r.range(-0.75, 0.75) * (o.rods ? 0.3 : 1) + (j === 2 ? up - h * 1.6 : 0),
            ),
          );
        bare(a, d, Math.min(2.4, Math.max(0.3, b[3] * r.range(0.46, 0.66) * (k.big || 1))), me);
      }
    });
  } else if (wooden)
    boughs.forEach((b, me) => {
      for (let i = 0; i < k.tw; i++) {
        const a = (i + r()) * 2.39996,
          z = 1 - ((i + 0.5) / k.tw) * (o.skirt ? 0.9 : 1.45),
          q = Math.sqrt(Math.max(0, 1 - z * z)),
          d = [Math.cos(a) * q, Math.sin(a) * q, z],
          e = Math.max(b[3], b[4]) * r.range(0.5, 0.66);
        bare([b[0], b[1], Math.max(0.05, b[2] - b[4] * 0.3)], d, e, me);
      }
    });
  boughs.forEach((b, me) => {
    const [m, rings] = k.core,
      tint = leaf[Math.floor(r() * leaf.length)],
      glow = r.range(0.84, 1.16);
    if (m) {
      const at = (i, j) => {
        const f = (j / rings - 0.5) * Math.PI,
          a = (i / m) * T + me,
          q = Math.cos(f) * k.in;
        return [b[0] + Math.cos(a) * q * b[3], b[1] + Math.sin(a) * q * b[3], b[2] + Math.sin(f) * k.in * b[4]];
      };
      for (let j = 0; j < rings; j++)
        for (let i = 0; i < m; i++) {
          const A = at(i, j),
            B = at(i + 1, j),
            C = at(i + 1, j + 1),
            D = at(i, j + 1),
            mid = A.map((v, q) => (v + C[q]) / 2);
          if (inside(mid, me)) continue;
          const n = unit([0, 1, 2].map(q => (mid[q] - b[q]) / (q < 2 ? b[3] : b[4]) + whole(mid)[q])),
            sd = leafSeed(shine(mid, me, 0.2) * 0.22, spin(n), sort) - SOLID;
          if (j) s.tri(A, B, C, tint, sd);
          if (j < rings - 1) s.tri(A, C, D, tint, sd);
        }
    }
    const e0 = Math.min(k.e * size, b[3] * 0.62),
      N = !k.n ? 0 : Math.max(4, Math.round((k.n * 4 * b[3] * (b[3] + 2 * b[4])) / 3 / (e0 * e0))),
      hang = o.droop || 0;
    for (let i = 0; i < N; i++) {
      const a = (i + r()) * 2.39996,
        z = 1 - ((2 * (i + 0.5)) / N) * (o.skirt ?? 0.88),
        q = Math.sqrt(1 - z * z),
        d = r.range(0.72, 1.03),
        e = e0 * r.range(0.84, 1.32),
        p = [
          b[0] + Math.cos(a) * q * b[3] * d,
          b[1] + Math.sin(a) * q * b[3] * d,
          b[2] + z * b[4] * d - hang * b[4] * q * r(),
        ];
      if (p[2] < 0.04 || inside(p, me)) continue;
      const own = [Math.cos(a) * q, Math.sin(a) * q, z],
        all = whole(p),
        n = unit(own.map((v, j) => v * 0.85 + all[j] * 0.6 + (j === 2 ? 0.1 : 0))),
        up = (z + 1) / 2,
        f = bloom && r() < o.bloom.share * (0.25 + 1.1 * up);
      p[2] = Math.max(p[2], e * 0.35);
      const L =
        hang && z < 0.5
          ? { tip: 0.25, up: 1.9, along: [own[0] * 0.25, own[1] * 0.25, 1] }
          : { tip: o.flat ? 0.2 : 0.5 };
      if (f)
        card(
          s,
          r,
          p.map((v, j) => v + own[j] * 0.06),
          own,
          e * 0.7,
          bloom,
          leafSeed(r.range(0.6, 0.95), spin(n), o.bloom.sort),
          L,
        );
      card(
        s,
        r,
        p,
        hang && z < 0.5 ? [own[0], own[1], 0.2] : own,
        e,
        r() < 0.8 ? tint : leaf[Math.floor(r() * leaf.length)],
        leafSeed(shine(p, me, up) * glow * (0.42 + 0.58 * cl((d - 0.7) / 0.26)) * r.range(0.96, 1.04), spin(n), sort),
        L,
      );
    }
  });
}
// WOOD. Every tree has a skeleton, the same in all its weights: a trunk that flares at the root, leans, bends and
// tapers, heavy limbs that each carry a share of the crown,
// a branch into every bough, and small ones out to its rim, on which the cards of bare twigs sit. In summer it shows
// through the gaps, in winter it is the tree.
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  far3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const curve = (a, b, c, d, n, r, kink) => {
  const L = far3(a, d);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      u = 1 - t,
      q = [0, 1, 2].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
    return i && i < n ? q.map(v => v + r.range(-1, 1) * kink * L) : q;
  });
};
const on = (P, t) => {
    const f = cl(t) * (P.length - 1),
      i = Math.min(P.length - 2, Math.floor(f));
    return mix3(P[i], P[i + 1], f - i);
  },
  wide = (W, t) => {
    const f = cl(t) * (W.length - 1),
      i = Math.min(W.length - 2, Math.floor(f));
    return W[i] + (W[i + 1] - W[i]) * (f - i);
  },
  way = (P, t) => {
    const i = Math.min(P.length - 2, Math.floor(cl(t) * (P.length - 1)));
    return unit(plus(P[i + 1], P[i], -1));
  };
// w: { fork: where the trunk divides, as a share of the height; limbs; leader: how high the trunk itself goes on, if it
// does; steep: how far below a bough its branch leaves the trunk, for each metre out;
//      crook, lean; arch: over 0 the ends hang, under 0 they turn up; small: branches to a bough; straight: rods }
function skeleton(r, B, H, w0, w) {
  const la = r() * T,
    lean = w.lean * r.range(0.35, 1),
    bow = r.range(-1, 1) * w.crook * 0.55,
    hf = H * w.fork * r.range(0.84, 1.16),
    top = w.leader ? H * w.leader : hf,
    ca = Math.cos(la),
    sa = Math.sin(la),
    axis = z => {
      const t = Math.max(0, z) / top,
        a = lean * Math.max(0, z) * (0.5 + 0.5 * Math.min(1.4, t)),
        b = bow * top * Math.sin(Math.min(1.5, t) * 2.6) * 0.3;
      return [ca * a - sa * b, sa * a + ca * b, z];
    };
  for (const b of B) {
    const a = axis(b[2]);
    b[0] += a[0];
    b[1] += a[1];
  } // the crown goes with its trunk
  const zs = [-0.4, 0.02, Math.min(0.45, top * 0.16), top * 0.3, top * 0.62, ...(w.leader ? [top * 0.82] : []), top],
    P = zs.map((z, i) =>
      i > 2 && i < zs.length - 1 ? plus(axis(z), [r.range(-1, 1), r.range(-1, 1), 0], w.crook * top * 0.1) : axis(z),
    ),
    W = zs.map(
      (z, i) =>
        w0 *
        (i === 0
          ? 1.9
          : i === 1
            ? 1.55
            : i === 2
              ? 1.14
              : w.leader
                ? 1 - 0.86 * (z / top) ** 1.2
                : 1 - (0.16 * z) / top),
    ),
    out = { trunk: { P, W }, limbs: [], boughs: [], small: [], hf, axis };
  const carry = (q, me, from, t0, share) => {
    // a branch into one bough
    const b = B[me],
      a = on(from.P, t0),
      dir = way(from.P, t0),
      wa = Math.min(wide(from.W, t0) * share, 0.13 * b[3] + 0.03),
      go = unit(plus(b, a, -1)),
      e = plus(b, go, b[3] * 0.3),
      L = far3(a, e),
      h = unit([go[0], go[1], 0]),
      up = w.arch > 0 ? [0, 0, w.arch] : [h[0] * -w.arch * 0.6, h[1] * -w.arch * 0.6, w.arch * 0.7];
    const P = curve(
        a,
        plus(a, unit(plus(dir, go, w.straight ? 1.5 : 0.7)), L * 0.34),
        plus(plus(e, go, -L * 0.3), up, L * 0.5),
        e,
        4,
        r,
        w.crook * 0.45,
      ),
      W = [1, 0.86, 0.7, 0.5, 0.26].map(v => Math.max(0.014, wa * v));
    out.boughs.push({ P, W, b: me });
    for (let i = 0; i < w.small; i++) {
      const t = 0.42 + (0.56 * (i + r())) / w.small,
        f = on(P, t),
        k = (i + me * 0.37 + r.range(-0.2, 0.2)) * 2.39996,
        z = w.straight ? r.range(0.5, 1) : 1 - ((i + 0.5) / w.small) * 1.35,
        o = Math.sqrt(Math.max(0, 1 - z * z)),
        d = [Math.cos(k) * o, Math.sin(k) * o, z],
        g = plus([b[0], b[1], b[2]], [d[0] * b[3], d[1] * b[3], d[2] * b[4]], r.range(0.6, 0.82)),
        l = far3(f, g),
        M = plus(
          mix3(f, g, 0.5),
          [r.range(-0.1, 0.1), r.range(-0.1, 0.1), w.arch > 0 ? w.arch * 0.3 + 0.08 : w.arch * 0.35],
          w.straight ? 0 : l,
        ),
        v = Math.max(0.011, wide(W, t) * 0.62);
      out.small.push({ P: [f, M, g], W: [v, v * 0.7, v * 0.3], b: me });
    }
  };
  if (w.leader || !w.limbs)
    B.forEach((b, me) => {
      const d = Math.hypot(b[0] - axis(b[2])[0], b[1] - axis(b[2])[1]),
        z = Math.min(top * 0.97, Math.max(hf * 0.8, b[2] - d * w.steep));
      let t = 0;
      for (let i = 1; i < zs.length; i++)
        if (z <= zs[i]) {
          t = (i - 1 + (z - zs[i - 1]) / (zs[i] - zs[i - 1])) / (zs.length - 1);
          break;
        }
      carry(null, me, out.trunk, t, 0.52);
    });
  else {
    // heavy limbs: the boughs shared out round the compass, a little unevenly
    const n = w.limbs + (r() < 0.4 ? -1 : r() < 0.3 ? 1 : 0),
      c0 = axis(hf),
      a0 = r() * T,
      ang = B.map(b => (((Math.atan2(b[1] - c0[1], b[0] - c0[0]) - a0) % T) + T) % T),
      S = Array.from({ length: n }, () => []),
      edge = Array.from({ length: n }, (_, i) => ((i + r.range(-0.22, 0.22)) / n) * T),
      mid = B.reduce(
        (m, b, i) =>
          b[2] - 2 * Math.hypot(b[0] - c0[0], b[1] - c0[1]) >
          (m < 0 ? -1e9 : B[m][2] - 2 * Math.hypot(B[m][0] - c0[0], B[m][1] - c0[1]))
            ? i
            : m,
        -1,
      );
    B.forEach((b, i) => {
      let k = n - 1;
      for (let j = 0; j < n; j++) if (ang[i] >= edge[j]) k = j;
      S[i === mid ? 0 : k].push(i);
    });
    S.forEach((L, k) => {
      if (!L.length) return;
      const c = L.reduce((m, i) => plus(m, B[i], 1 / L.length), [0, 0, 0]),
        t0 = k ? r.range(0.8, 0.98) : 1,
        a = on(P, t0),
        e = mix3(a, c, r.range(0.66, 0.82)),
        l = far3(a, e),
        h = unit([c[0] - a[0], c[1] - a[1], 0.001]),
        go = unit([h[0] * w.open, h[1] * w.open, 1]),
        w1 = W.at(-1) * Math.min(0.86, Math.sqrt((1.25 * L.length) / B.length));
      const Q = curve(
          a,
          plus(a, go, l * 0.42),
          plus(e, [h[0] * w.open, h[1] * w.open, w.arch > 0 ? -w.arch * 0.3 : 0.8], -l * 0.3),
          e,
          5,
          r,
          w.crook * 0.4,
        ),
        V = [1.12, 0.92, 0.82, 0.72, 0.6, 0.42].map(v => w1 * v),
        me = { P: Q, W: V };
      out.limbs.push(me);
      L.sort((i, j) => far3(B[i], e) - far3(B[j], e)).forEach((i, j) => {
        let t = 1,
          best = 1e9;
        if (j)
          for (let q = 0.3; q <= 0.96; q += 0.06) {
            const p = on(Q, q),
              d = far3(p, B[i]) + 0.9 * Math.max(0, p[2] - B[i][2] + 0.3 * B[i][3]);
            if (d < best) {
              best = d;
              t = q;
            }
          }
        carry(null, i, me, t, j ? 0.7 : 0.95);
      });
    });
  }
  return out;
}
// A bent round limb. lobes: how far its foot spreads into roots.
function tube(s, P, W, sides, m, seed, lobes = 0) {
  let u = null;
  const R = P.map((p, i) => {
    const t = unit(plus(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)], -1));
    if (!u) u = Math.abs(t[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1];
    const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2];
    u = unit(plus(u, t, -d));
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    return Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * T,
        w =
          W[i] *
          (1 +
            (i < 2 ? lobes * (k % 2 ? 0.3 : -0.22) * (i ? 1 : 1.5) : 0) +
            0.1 * Math.sin(k * 2.3 + i * 1.7 + seed * 40));
      return [0, 1, 2].map(q => p[q] + (u[q] * Math.cos(a) + v[q] * Math.sin(a)) * w);
    });
  });
  for (let i = 1; i < P.length; i++)
    for (let k = 0; k < sides; k++) {
      const a = R[i - 1][k],
        b = R[i - 1][(k + 1) % sides],
        c = R[i][(k + 1) % sides],
        d = R[i][k];
      if (i === P.length - 1 && W[i] < 0.02) s.tri(a, b, P[i], m, seed);
      else {
        s.tri(a, b, c, m, seed);
        s.tri(a, c, d, m, seed);
      }
    }
}
const thin = (L, n) => Array.from({ length: n + 1 }, (_, i) => L[Math.round((i / n) * (L.length - 1))]);
// How much of the skeleton is drawn. trunk, limb, bough, small: [sides, pieces]; 0 for a flat stroke, null for nothing.
const HEW = [
    { trunk: [8, 6], limb: [6, 5], bough: [4, 4], small: [3, 2] },
    { trunk: [6, 5], limb: [4, 3], bough: [3, 2], small: null },
    { trunk: [3, 2], limb: 0, bough: null, small: null },
    null,
  ],
  HEWN = { trunk: [6, 5], limb: [4, 3], bough: [3, 2], small: null };
function hew(s, K, m, L, r, spin = v => v) {
  const go = (q, how, mat, lobes) => {
    if (how === null || how === undefined) return;
    const sd = r.range(0.1, 0.9);
    if (!how) {
      limb(s, mat, q.P[0], q.P.at(-1), q.W[0] * 0.8);
      return;
    }
    const n = Math.min(how[1], q.P.length - 1);
    tube(s, thin(q.P, n), thin(q.W, n), how[0], mat, sd, lobes);
  };
  go(K.trunk, L.trunk, m[0], 0.8);
  for (const q of K.limbs) go(q, L.limb, m[1]);
  for (const q of K.boughs) go(q, L.bough, m[1]);
  if (L.small)
    for (const q of K.small) {
      const n = s.n,
        d = unit(plus(q.P[2], q.P[0], -1));
      go(q, L.small, m[2]);
      const sd = leafSeed(r.range(0.2, 0.34), spin(unit([d[0] * 0.5, d[1] * 0.5, 0.8])), 'twig') - SOLID;
      for (let i = n; i < s.n; i++) s.seed[i] = sd;
    } // gone with the twigs when the leaves are out
}
// Its bark, on the trunk and on the limbs, and the ivy that climbs some of them.
const barks = (s, o) => {
  const b = o.wood,
    q = { type: 'bark', c: srgb(b.hex), c2: srgb(0x4a5a28), ridge: b.ridge, moss: b.moss ?? 0.4, age: 0.4, round: 80 };
  return [
    s.material({ ...q, axis: [0, 0, 1] }),
    s.material({
      ...q,
      c: srgb(b.hex).map(v => v * (b.pale || 1.05)),
      ridge: b.ridge * 0.6,
      moss: (b.moss ?? 0.4) * 0.5,
      round: 80,
    }),
    s.material({ type: 'leaf', c: srgb(o.twig || 0x675848).map(v => v * 0.62), age: 0 }),
  ];
};
function ivy(s, r, K, m, n, e, spin = v => v) {
  const h = K.hf * r.range(0.75, 1.15),
    P = K.trunk.P,
    side = r() * T;
  for (let i = 0; i < n; i++) {
    const t = (i + r()) / n,
      z = 0.1 + h * t ** 1.15,
      a = side + (r() * 2 - 1) * Math.PI * (1.05 - 0.55 * t),
      c = K.axis(Math.min(z, P.at(-1)[2])),
      w = K.trunk.W[3] * (1.12 + 0.5 * Math.exp(-z * 1.6)),
      d = [Math.cos(a), Math.sin(a), 0.12];
    card(
      s,
      r,
      [c[0] + d[0] * w, c[1] + d[1] * w, Math.max(e * 0.4, z)],
      d,
      e * r.range(0.8, 1.25) * (1.1 - 0.35 * t),
      m,
      leafSeed(r.range(0.22, 0.62), spin(unit(d)), 'evergreen'),
      { tip: 0.35 },
    );
  }
}
// THE CROWN of a tree in leaf: one broad body, not boughs side by side. The boughs melt into one skin (hull), and what
// divides them is a soft dent of shade. Under the skin lies a dark solid, so there is no
// hole, and the card can skip every leaf behind it. On the skin sit small tufts, whose light comes from the crown as a
// whole; at the outline some run out as sprays, in bunches of different length.
// A kind's own crown stands in TREES as `crown`; what it leaves out is the oak's:
//   green   its one colour; every tree of it varies that a little.   pick: which skin each figure gets, chosen by
//   out/look/outline.mjs
//   k       how far the boughs melt together: small, and each stands out; large, and the crown is one smooth body.
//   mid: the middle they lean on.   grow: [out, up], how much more than its bough each mass fills
//   big, fine, reach   how uneven: great lumps, small ones, boughs that stick out.   dent: how dark the hollows are
//   e, cover   size and number of its tufts.   spray: how ragged the outline.   gap: how much is left open, 0 to 1.
//   solid: how large the dark inside
//   leaves  the most triangles its leaves may have, dark inside and blossom too, in each of the four weights
//   peak    how far a last mass stands up above the boughs, as a share of the height
//   low, skirt   where its lower edge lies, as a share of its height; how many boughs hang about its foot
//   hang    leaves hang in curtains.   rise: sprays stand up
const CROWNS = {
  k: 0.075,
  mid: 0.55,
  grow: [1, 0.9],
  big: 0.62,
  fine: 0.3,
  reach: 1,
  dent: 1,
  e: 1,
  cover: 1,
  spray: 1,
  gap: 0,
  solid: 1,
  hang: 0,
  rise: 0,
  low: 0.15,
  skirt: 0,
  peak: 0,
};
const waves = (r, n, lo, hi) => {
  const L = Array.from({ length: n }, () => {
    const a = r() * T,
      z = r.range(-0.8, 0.8),
      q = Math.sqrt(1 - z * z),
      f = r.range(lo, hi);
    return [Math.cos(a) * q * f, Math.sin(a) * q * f, z * f, r() * T];
  });
  return p => {
    let v = 0;
    for (const w of L) v += Math.sin(p[0] * w[0] + p[1] * w[1] + p[2] * w[2] + w[3]);
    return v / Math.sqrt(n * 2);
  };
};
// hull: how far out the skin lies in every direction from the middle, on a grid. size: 1 for a grown oak. A tall crown
// is reckoned as if it were squeezed to a ball.
function hull(r, B, c = CROWNS, size = 1, NA = 56, NZ = 29) {
  const lo = Math.min(...B.map(b => b[2] - b[4])),
    hi = Math.max(...B.map(b => b[2] + b[4])),
    w = B.map(b => b[3] * b[3]),
    W = w.reduce((a, b) => a + b, 0),
    cx = B.reduce((n, b, i) => n + b[0] * w[i], 0) / W,
    cy = B.reduce((n, b, i) => n + b[1] * w[i], 0) / W,
    base = lo + (hi - lo) * c.low,
    cz = lo + (hi - lo) * 0.45,
    R = Math.max(...B.map(b => Math.hypot(b[0] - cx, b[1] - cy) + b[3] * 0.85)),
    sz = Math.max(1, (hi - lo) / 2 / R),
    big = waves(r, 8, 0.8 / size, 1.5 / size),
    fine = waves(r, 10, 2 / size, 3.4 / size),
    under = waves(r, 4, 0.5 / size, 1.1 / size),
    step = 0.22 * size;
  const L = [
      ...B.map(b => [b[0], b[1], b[2], b[3] * c.grow[0], b[4] * c.grow[1]]),
      [cx, cy, cz + (hi - cz) * 0.1, R * c.mid, (hi - cz) * 0.66],
      ...(c.peak
        ? [
            [
              cx + R * r.range(-0.12, 0.12),
              cy + R * r.range(-0.12, 0.12),
              hi - (hi - lo) * (0.12 - c.peak),
              R * 0.4,
              (hi - lo) * 0.17,
            ],
          ]
        : []),
      ...Array.from({ length: c.skirt }, (_, i) => {
        const a = ((i + r.range(-0.3, 0.3)) / c.skirt) * T,
          d = R * r.range(0.5, 0.72);
        return [
          cx + Math.cos(a) * d,
          cy + Math.sin(a) * d,
          lo + (hi - lo) * r.range(0.08, 0.2),
          R * r.range(0.27, 0.4),
          (hi - lo) * r.range(0.1, 0.15),
        ];
      }),
    ],
    k = c.k * R,
    dir = (a, z) => {
      const q = Math.sqrt(1 - z * z);
      return [Math.cos(a) * q, Math.sin(a) * q, z];
    };
  const field = p => {
    let s = 0;
    for (const b of L) {
      const x = (p[0] - b[0]) / b[3],
        y = (p[1] - b[1]) / b[3],
        z = (p[2] - b[2]) / b[4];
      s += Math.exp((-(Math.sqrt(x * x + y * y + z * z) - 1) * Math.min(b[3], b[4])) / k);
    }
    const d = -k * Math.log(s + 1e-30);
    if (d > 2.2 * size) return d;
    const q = [p[0] - cx, p[1] - cy, p[2]];
    return Math.max(
      d + (c.big * big(q) + c.fine * fine(q)) * size,
      base + (0.45 + 1.1 * c.hang) * size * under(q) - p[2],
    );
  };
  const at = (d, t) => [cx + d[0] * t, cy + d[1] * t, cz + d[2] * t * sz],
    G = new Float32Array(NA * NZ);
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NA; i++) {
      const d = dir((i / NA) * T, -1 + (2 * (j + 0.5)) / NZ);
      let t = R * 1.5;
      for (let f; t > 0.3 * size && (f = field(at(d, t))) > 0;) t -= Math.max(step, NA < 30 ? f * 0.5 : 0);
      let a = t,
        b = t + step;
      for (let q = 0; q < (NA < 30 ? 3 : 5); q++) {
        const m = (a + b) / 2;
        field(at(d, m)) > 0 ? (b = m) : (a = m);
      }
      G[j * NA + i] = a;
    }
  // From above no crown is round, or straight-sided: here a bough reaches out, there one is missing. Cliffs in the skin
  // are softened, or no tuft would stand on them.
  {
    const m = [2, 3, 5].map((n, i) => [n, r() * T, [0.05, 0.075, 0.055][i] * c.reach]),
      out = [0, 1].map(() => [r() * T, r.range(0.13, 0.22) * c.reach, r.range(0.28, 0.42), r.range(-0.15, 0.35)]),
      old = G.slice();
    for (let j = 0; j < NZ; j++)
      for (let i = 0; i < NA; i++) {
        const a = (i / NA) * T,
          z = -1 + (2 * (j + 0.5)) / NZ,
          y0 = Math.max(0, j - 1),
          y1 = Math.min(NZ - 1, j + 1);
        let k = 1;
        for (const [n, f, w] of m) k += w * Math.sin(n * a + f) * Math.sqrt(1 - z * z);
        for (const [f, w, wide, h] of out) {
          const d = Math.abs(((((a - f) % T) + T * 1.5) % T) - T / 2);
          k += w * Math.exp(-((d / wide) ** 2) - ((z - h) / 0.38) ** 2);
        }
        G[j * NA + i] =
          k *
          (0.5 * old[j * NA + i] +
            0.125 *
              (old[j * NA + ((i + 1) % NA)] + old[j * NA + ((i + NA - 1) % NA)] + old[y0 * NA + i] + old[y1 * NA + i]));
      }
    // And no step in it is steeper than leaves can cover: the low side of one is filled up.
    for (let n = 0; n < 6; n++)
      for (let j = 0; j < NZ; j++)
        for (let i = 0; i < NA; i++) {
          const q = j * NA + i,
            most =
              Math.max(
                G[j * NA + ((i + 1) % NA)],
                G[j * NA + ((i + NA - 1) % NA)],
                j ? G[q - NA] : 0,
                j < NZ - 1 ? G[q + NA] : 0,
              ) -
              (0.11 * R * 56) / NA;
          if (G[q] < most) G[q] = most;
        }
  }
  // The same skin, ironed out: what lies below it is a dent.
  const M = G.map((_, q) => {
    const i = q % NA,
      j = (q / NA) | 0;
    let s = 0,
      n = 0;
    for (let v = -4; v <= 4; v++)
      for (let u = -7; u <= 7; u++) {
        const y = Math.max(0, Math.min(NZ - 1, j + Math.round((v * NZ) / 29))),
          g = Math.exp(-((u * u) / 22 + (v * v) / 9));
        s += G[y * NA + ((i + Math.round((u * NA) / 56) + NA) % NA)] * g;
        n += g;
      }
    return s / n;
  });
  const read = (A, a, z) => {
    const u = ((((a / T) % 1) + 1) % 1) * NA,
      v = Math.max(0, Math.min(NZ - 1.001, ((z + 1) / 2) * NZ - 0.5)),
      i = Math.floor(u) % NA,
      j = Math.floor(v),
      f = u - Math.floor(u),
      g = v - j,
      A1 = (x, y) => A[Math.min(NZ - 1, y) * NA + (x % NA)];
    return (A1(i, j) * (1 - f) + A1(i + 1, j) * f) * (1 - g) + (A1(i, j + 1) * (1 - f) + A1(i + 1, j + 1) * f) * g;
  };
  return {
    c: [cx, cy, cz],
    lo: base,
    hi,
    R,
    size,
    sz,
    dir,
    out: (a, z) => read(G, a, z),
    even: (a, z) => read(M, a, z),
    at: (a, z, k = 1) => at(dir(a, z), read(G, a, z) * k),
    move: (a, z, e) => {
      const d = dir(a, z),
        t = read(G, a, z);
      return at(d, t + e);
    },
  };
}
// e: size of a tuft in metres on a grown oak; cover: how many times over they cover the skin; spray: how many of a
// hundred tufts at the outline send one out; at: which of the kind's four budgets holds; body: the share of its
// triangles that go into the dark solid, and how far that reaches out. From far off the solid does most of the work: it
// costs a fraction of what cards do, which are drawn one behind another, and hides those behind it.
const CROWN = [
    { e: 0.6, cover: 1.1, spray: 0.95, at: 0, body: [0.2, 0.8] },
    { e: 0.84, cover: 0.74, spray: 0.75, at: 1, body: [0.2, 0.8] },
    { e: 1.5, cover: 0.44, spray: 0, at: 2, body: [0.45, 0.87] },
    { e: 2, cover: 0.6, spray: 0, at: 3, body: [0.45, 0.87] },
  ],
  BODIES = [
    [16, 9],
    [12, 7],
    [9, 5],
    [7, 4],
    [6, 4],
    [5, 3],
    [4, 3],
  ]; // round and up
export const crownStats = { area: 0, n: 0 };
function canopy(s, r, h, o, L, tint, { spin = v => v, bloom, few = 1, within } = {}) {
  // within: [x, y, r], a garden's own ground: no leaf may hang over the fence.
  const put = (p, e, ...rest) => {
    if (within) {
      const u = p[0] - within[0],
        v = p[1] - within[1],
        d = Math.hypot(u, v),
        k = Math.max(0, within[2] - e) / (d || 1);
      if (k < 1) p = [within[0] + u * k, within[1] + v * k, p[2]];
    }
    card(s, r, p, ...rest);
  };
  const c = { ...CROWNS, ...o.crown },
    sort = o.sort,
    [cx, cy, cz] = h.c,
    S = t => {
      t = cl(t);
      return t * t * (3 - 2 * t);
    },
    tall = h.hi - h.lo,
    most = (c.leaves || [1e9, 1e9, 1e9, 1e9])[L.at] * (L.room ?? 1),
    shape = BODIES.find(([m, q]) => m * (2 * q - 2) < most * L.body[0]) || BODIES.at(-1),
    seed = (b, n, k) => leafSeed(b, spin(n), k);
  const sides = (a, z) => {
    const d = h.dir(a, z),
      A = unit(Math.abs(z) < 0.9 ? [-d[1], d[0], 0] : [0, -d[2], d[1]]),
      B = [d[1] * A[2] - d[2] * A[1], d[2] * A[0] - d[0] * A[2], d[0] * A[1] - d[1] * A[0]],
      by = (t, e) => {
        const v = unit(plus(d, t, e));
        return h.at(Math.atan2(v[1], v[0]), v[2]);
      },
      x = plus(by(A, 0.1), by(A, -0.1), -1),
      y = plus(by(B, 0.1), by(B, -0.1), -1),
      n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    return [unit(n), Math.hypot(...n) / 0.04];
  };
  // Which way a spot looks for the sun: as the whole crown does there, a little as its own dent does. Tipped up: what
  // faces away from the eye isn't drawn, and at the rim and in the dents that would leave gaps.
  const whole = p =>
      unit([(p[0] - cx) / h.R, (p[1] - cy) / h.R, (p[2] - cz) / (tall * (p[2] > cz ? 0.58 : 0.5)) + 0.12]),
    way = (p, n) => {
      const g = whole(p).map((v, i) => v * 0.74 + n[i] * 0.36);
      g[2] += 0.27 + 0.3 * S(1 - (p[2] - h.lo) / (tall * 0.45));
      return unit(g);
    };
  // The dark inside, shut at both ends, or one looks through the crown on to the grass.
  if (c.solid) {
    const [m, q] = shape,
      ring = j => Math.max(-0.9999, Math.min(0.9999, -1 + (2 * j) / q)),
      body = (i, j) => h.at((i / m) * T, ring(j), c.solid * (L.body[1] + (ring(j) < 0 ? 0.04 : 0)));
    for (let j = 0; j < q; j++)
      for (let i = 0; i < m; i++) {
        const A = body(i, j),
          B = body(i + 1, j),
          C = body(i + 1, j + 1),
          D = body(i, j + 1),
          mid = mix3(A, C, 0.5),
          up = S((mid[2] - h.lo) / tall),
          sd =
            seed(
              L.at > 1
                ? 0.115 + 0.115 * up
                : 0.12 + 0.07 * up /* under .24, or it would throw a shadow of its own: GROWN_DEPTH */,
              whole(mid),
              sort,
            ) - SOLID;
        if (j) s.tri(A, B, C, tint, sd);
        if (j < q - 1) s.tri(A, C, D, tint, sd);
      }
  }
  // Tufts, evenly over the skin: many directions, each worth the piece of skin it stands for.
  const N0 = L.room ? 420 : 1800,
    D = [];
  let sum = 0;
  for (let i = 0; i < N0; i++) {
    const z = 1 - (2 * (i + 0.5)) / N0,
      a = i * 2.39996323,
      [n, area] = sides(a, z),
      w = Math.min(area, 6 * h.out(a, z) ** 2 * h.sz) * (n[2] < -0.6 ? 0.4 : 1); /* few look up at it from below */
    sum += w;
    D.push([a, z, sum, n]);
  }
  const area = (sum * 2 * T) / N0,
    room =
      (most - (c.solid ? shape[0] * (2 * shape[1] - 2) : 0)) /
      (1 + 0.46 * L.spray * c.spray + (bloom ? 0.75 * o.bloom.share : 0)) /
      (1 - 0.45 * c.gap),
    wish = L.e * Math.sqrt(h.size) * c.e,
    count = Math.round(Math.min(room, (L.cover * c.cover * few * area) / (wish * wish))),
    E = Math.max(wish, Math.sqrt((L.cover * c.cover * few * area) / count));
  /* fewer than one would like are larger */ crownStats.area = area;
  crownStats.n = count;
  const u1 = 1 / h.size,
    bunch = waves(r, 6, 1.6 * u1, 3.2 * u1),
    size = waves(r, 6, u1, 2.4 * u1),
    hole = waves(r, 7, 1.5 * u1, 2.8 * u1);
  let k = 0;
  for (let i = 0; i < count; i++) {
    const t = ((i + r()) / count) * sum;
    while (k < N0 - 1 && D[k][2] < t) k++;
    const [a0, z, , n] = D[k],
      a = a0 + r.range(-0.05, 0.05),
      here = h.at(a, z),
      o1 = h.out(a, z),
      dent = cl((h.even(a, z) - o1) / (0.07 * h.R) + 0.1),
      proud = cl((o1 - h.even(a, z)) / (0.07 * h.R)),
      e = E * r.range(0.78, 1.22) * (1 + 0.16 * size(here)) * (1 + 0.4 * S(dent)),
      p = h.move(a, z, r.range(-0.75, 0.12) * e);
    if (p[2] < h.lo - (0.2 + 1.2 * c.hang) * h.size || (c.gap && hole(here) > 0.9 - 1.5 * c.gap)) continue;
    const up = S((p[2] - h.lo) / (tall * 0.72)),
      g = way(p, n),
      side = Math.sqrt(Math.max(0, 1 - n[2] * n[2])),
      tone =
        (0.135 + 0.44 * up) *
        (1 - 0.56 * c.dent * S(dent)) *
        (1 + 0.26 * c.dent * proud) *
        [1, 1, 0.95, 0.85][
          L.at
        ] /* from far off few large tufts, all turned up to the light: a little darker, or the wood goes pale */ *
        r.range(0.9, 1.1),
      curtain = c.hang * S((side - 0.35) / 0.4);
    if (curtain > r())
      put(p, e * 1.8, [n[0] * 0.8, n[1] * 0.8, 0.55], e, tint, seed(tone, g, sort), {
        tip: 0.2,
        up: 1.8,
        along: [n[0] * 0.22, n[1] * 0.22, 1],
      });
    else
      put(
        p,
        e,
        [
          n[0] * 0.62,
          n[1] * 0.62,
          n[2] * 0.5 + 0.72,
        ] /* turned up, for the eye is above: a leaf that faces outward at the rim would stand edge-on and be gone */,
        e,
        tint,
        seed(tone, g, sort),
        { tip: 0.36 },
      );
    if (bloom && r() < o.bloom.share * (0.25 + 1.1 * up)) {
      const v = unit([n[0], n[1], n[2] + 0.4]);
      put(plus(p, v, 0.12 * h.size + 0.05), e, v, e * 0.72, bloom, seed(r.range(0.6, 0.95), g, o.bloom.sort), {
        tip: 0.4,
      });
    }
    // Sprays: where the skin stands steep, in bunches, some hardly out and some a good metre.
    const far = bunch(here);
    if (side > 0.5 && n[2] > -0.35 && far > -0.35 && r() < L.spray * c.spray * side) {
      const v = c.hang
          ? unit([n[0] * 0.5, n[1] * 0.5, -0.9])
          : unit([
              n[0] + r.range(-0.3, 0.3),
              n[1] + r.range(-0.3, 0.3),
              n[2] * 0.5 + r.range(-0.05, 0.4) + 1.4 * c.rise,
            ]),
        x = plus(p, v, E * (0.45 + 1.5 * cl(far)) * r.range(0.7, 1.25));
      if (x[2] > h.lo - 1.6 * c.hang * h.size)
        put(
          x,
          E,
          [v[0] * 0.25 + r.range(-0.3, 0.3), v[1] * 0.25 + r.range(-0.3, 0.3), 1 - 0.5 * c.hang],
          E * r.range(0.42, 0.68),
          tint,
          seed(tone * (r() < 0.12 ? 1.6 : 1.1), g, sort),
          { tip: 0.3, up: 1.55, along: v.map(q => -q) },
        );
    }
  }
}
const greenOf = (s, o, y) => {
  const light = y.range(0.95, 1.05),
    warm = y.range(-0.02, 0.02),
    g = [light * (1 + warm), light, light * (1 - warm)];
  return s.material({ type: 'leaf', c: srgb(o.crown.green).map((v, i) => v * g[i]), age: 0, dry: KIN.indexOf(o.kin) });
};
const WEIGHT = [
  { n: 2.3, e: 0.68, core: [5, 3], in: 0.56, wood: 1, tw: 15 },
  { n: 1.6, e: 1.05, core: [5, 3], in: 0.62, wood: 1, tw: 10, big: 1.35 },
  { n: 0.5, e: 1.8, core: [4, 2], in: 0.78, wood: 1, tw: 3, big: 2.1 },
  { n: 0.5, e: 2.3, core: [4, 2], in: 0.8, wood: 0, tw: 2, big: 2.6 },
];
const BARK = 0x4a3e33,
  limb = (s, m, a, b, w) => {
    s.tri([a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], b, m);
    s.tri([a[0], a[1] - w, a[2]], [a[0], a[1] + w, a[2]], b, m);
  };
// Boughs round a middle: tiers of [how many, how far out, how high, how big], all as shares of R and H.
const tiers = (r, R, H, L, squash = 0.8) =>
  L.flatMap(([n, out, up, big]) => {
    const a0 = r() * T;
    return Array.from({ length: n }, (_, i) => {
      const a = a0 + ((i + r.range(-0.28, 0.28)) / n) * T,
        d = out * R * r.range(0.85, 1.12),
        b = big * R * r.range(0.86, 1.16);
      return [Math.cos(a) * d, Math.sin(a) * d, H * up * r.range(0.95, 1.05), b, b * squash];
    });
  });
const TREES = {
  // Broad and dark, wider than it is tall, its boughs in great lumps.
  oak: {
    crown: { leaves: [2722, 1066, 177, 176], green: 0x414d27, pick: [0, 8, 20, 5, 33] },
    wood: {
      hex: 0x5b5145,
      ridge: 1,
      moss: 0.5,
      fork: 0.24,
      limbs: 4,
      open: 1.5,
      crook: 0.2,
      lean: 0.1,
      arch: 0.3,
      small: 4,
      ivy: 1,
    },
    kin: 'oak',
    sort: 'late',
    twig: 0x5f574a,
    R: 7.1,
    H: 12.6,
    base: 0.24,
    bark: 0.52,
    hex: [0x4d5b2a, 0x46562a, 0x586430],
    e: 0.42,
    n: 3.3,
    tiers: [
      [1, 0, 0.78, 0.5],
      [5, 0.46, 0.7, 0.42],
      [8, 0.74, 0.5, 0.36],
      [5, 0.5, 0.42, 0.36],
    ],
  },
  // The hedgerow giant of the time: tall, billowing, narrow at the waist.
  elm: {
    crown: {
      pick: [21, 5, 20, 10, 13],
      leaves: [2568, 1122, 224, 219],
      green: 0x3e4d29,
      k: 0.045,
      mid: 0.42,
      grow: [1, 0.78],
      big: 0.5,
      fine: 0.34,
      reach: 1.1,
      dent: 1.35,
      spray: 0.9,
    },
    wood: {
      hex: 0x54493d,
      ridge: 0.9,
      fork: 0.2,
      leader: 0.74,
      steep: 1.15,
      crook: 0.17,
      lean: 0.1,
      arch: -0.25,
      small: 4,
      ivy: 1,
    },
    kin: 'elm',
    sort: 'leaf',
    twig: 0x595048,
    R: 5.6,
    H: 18.5,
    base: 0.2,
    bark: 0.43,
    hex: [0x44552a, 0x3f5128, 0x4c5c2c],
    e: 0.42,
    n: 3.2,
    tiers: [
      [1, 0, 0.88, 0.46],
      [6, 0.62, 0.8, 0.4],
      [5, 0.52, 0.64, 0.4],
      [3, 0.36, 0.49, 0.36],
      [4, 0.5, 0.34, 0.32],
    ],
  },
  beech: {
    crown: {
      pick: [4, 7, 9, 19],
      leaves: [2903, 1279, 260, 258],
      green: 0x495c2d,
      k: 0.12,
      mid: 0.68,
      grow: [0.9, 0.9],
      big: 0.5,
      fine: 0.22,
      reach: 1,
      dent: 1,
      e: 0.84,
      spray: 0.55,
    },
    wood: {
      hex: 0x6b6a60,
      ridge: 0,
      moss: 0.45,
      pale: 1.05,
      fork: 0.22,
      limbs: 4,
      open: 0.6,
      crook: 0.08,
      lean: 0.06,
      arch: 0.12,
      small: 5,
    },
    kin: 'beech',
    sort: 'late',
    twig: 0x66605a,
    R: 6.2,
    H: 15.5,
    base: 0.2,
    bark: 0.46,
    hex: [0x4c6330, 0x55692f, 0x476030],
    e: 0.38,
    n: 3.6,
    tiers: [
      [1, 0, 0.84, 0.46],
      [6, 0.42, 0.76, 0.38],
      [9, 0.72, 0.56, 0.34],
      [8, 0.74, 0.38, 0.33],
    ],
  },
  ash: {
    crown: {
      pick: [19, 7, 0, 17],
      leaves: [1562, 753, 182, 179],
      green: 0x57673a,
      k: 0.06,
      mid: 0.3,
      grow: [0.98, 0.8],
      big: 0.5,
      fine: 0.42,
      reach: 1.1,
      dent: 0.8,
      e: 0.86,
      cover: 0.92,
      spray: 1.3,
      gap: 0.55,
      solid: 0.42,
    },
    wood: {
      hex: 0x787160,
      ridge: 0.75,
      moss: 0.3,
      fork: 0.34,
      limbs: 3,
      open: 0.7,
      crook: 0.1,
      lean: 0.08,
      arch: -0.6,
      small: 3,
      ends: 0.7,
      ivy: 1,
    },
    kin: 'ash',
    sort: 'early',
    twig: 0x6e6a5e,
    R: 5.3,
    H: 15.5,
    base: 0.34,
    bark: 0.36,
    hex: [0x586a34, 0x506230, 0x5e6e38],
    e: 0.42,
    n: 2.7,
    tiers: [
      [1, 0, 0.88, 0.42],
      [5, 0.5, 0.78, 0.37],
      [6, 0.72, 0.6, 0.33],
      [3, 0.4, 0.52, 0.34],
    ],
  },
  // Pale and rounded, hanging at the edges.
  willow: {
    crown: {
      pick: [8, 1, 10, 10],
      leaves: [1192, 641, 163, 168],
      green: 0x5d6942,
      k: 0.09,
      mid: 0.55,
      grow: [1, 0.95],
      big: 0.5,
      fine: 0.3,
      dent: 1.1,
      e: 0.95,
      spray: 1.1,
      hang: 1,
      solid: 0.85,
    },
    wood: {
      hex: 0x635849,
      ridge: 1,
      moss: 0.4,
      fork: 0.24,
      limbs: 3,
      open: 1,
      crook: 0.15,
      lean: 0.2,
      arch: 0.7,
      small: 4,
      hangs: 1,
    },
    kin: 'willow',
    sort: 'leaf',
    twig: 0x6c6244,
    R: 4.7,
    H: 9.4,
    base: 0.2,
    bark: 0.46,
    hex: [0x69753f, 0x616e3a, 0x707a46],
    e: 0.36,
    n: 3.6,
    droop: 0.55,
    tiers: [
      [1, 0, 0.8, 0.48],
      [6, 0.5, 0.7, 0.42],
      [8, 0.78, 0.46, 0.34],
    ],
    // Two in four were cut back to a head every few winters: a short thick trunk and a mop of rods.
    forms: [
      null,
      {
        crown: {
          pick: [8, 1, 10, 10],
          leaves: [296, 171, 55, 54],
          green: 0x5d6942,
          grow: [0.92, 0.84],
          k: 0.12,
          mid: 0.8,
          big: 0.5,
          fine: 0.45,
          reach: 1,
          dent: 0.9,
          e: 0.9,
          spray: 1.5,
          rise: 0.8,
        },
        R: 2.9,
        H: 6.4,
        base: 0.36,
        bark: 0.5,
        droop: 0,
        e: 0.32,
        tiers: [
          [1, 0, 0.74, 0.6],
          [6, 0.5, 0.66, 0.5],
        ],
        wood: {
          hex: 0x635849,
          ridge: 1,
          moss: 0.55,
          fork: 0.36,
          limbs: 0,
          steep: 9,
          crook: 0.1,
          lean: 0.16,
          arch: -0.1,
          small: 6,
          straight: 1,
          ends: 0.7,
        },
      },
    ],
  },
  alder: {
    crown: {
      pick: [6, 5, 9],
      leaves: [1027, 686, 180, 180],
      green: 0x33432a,
      k: 0.07,
      mid: 0.5,
      big: 0.45,
      fine: 0.34,
      reach: 0.8,
      dent: 1.1,
      e: 0.95,
      spray: 1,
    },
    wood: {
      hex: 0x4d4540,
      ridge: 0.5,
      fork: 0.14,
      leader: 0.9,
      steep: 0.5,
      crook: 0.09,
      lean: 0.1,
      arch: -0.1,
      small: 3,
      ivy: 1,
    },
    kin: 'alder',
    sort: 'late',
    twig: 0x52464c,
    R: 3.1,
    H: 9.6,
    base: 0.16,
    bark: 0.26,
    hex: [0x415029, 0x4a572c],
    e: 0.34,
    n: 3.9,
    tiers: [
      [1, 0, 0.86, 0.5],
      [4, 0.46, 0.7, 0.5],
      [6, 0.62, 0.48, 0.48],
      [5, 0.6, 0.3, 0.42],
    ],
  },
  thorn: {
    crown: {
      pick: [19, 16, 18, 12],
      leaves: [447, 300, 73, 78],
      green: 0x47582d,
      k: 0.08,
      mid: 0.5,
      big: 0.7,
      fine: 0.45,
      reach: 1.4,
      dent: 1,
      e: 0.8,
      spray: 1.2,
      grow: [0.92, 0.84],
    },
    wood: {
      hex: 0x5b5247,
      ridge: 0.7,
      fork: 0.17,
      limbs: 3,
      open: 1.1,
      crook: 0.24,
      lean: 0.28,
      arch: 0.2,
      small: 5,
      ivy: 1,
    },
    kin: 'thorn',
    sort: 'leaf',
    twig: 0x565048,
    R: 2.7,
    H: 4.7,
    base: 0.2,
    bark: 0.17,
    hex: [0x55662f, 0x4c5e2c, 0x5e6c34],
    e: 0.25,
    n: 10,
    bloom: { hex: 0xe6e2d2, share: 0.42, sort: 'may' },
    tiers: [
      [1, 0, 0.74, 0.54],
      [6, 0.56, 0.56, 0.46],
    ],
  },
  fruit: {
    crown: {
      pick: [22, 9, 16, 16],
      leaves: [395, 306, 82, 86],
      green: 0x4f6234,
      k: 0.08,
      mid: 0.4,
      big: 0.6,
      fine: 0.4,
      reach: 1.1,
      dent: 0.9,
      e: 0.85,
      spray: 1,
      gap: 0.16,
      solid: 0.75,
      grow: [0.92, 0.84],
    },
    wood: {
      hex: 0x5f554b,
      ridge: 0.55,
      moss: 0.6,
      fork: 0.27,
      limbs: 4,
      open: 1.3,
      crook: 0.18,
      lean: 0.18,
      arch: 0.25,
      small: 4,
    },
    kin: 'fruit',
    sort: 'leaf',
    twig: 0x5e5349,
    R: 2.5,
    H: 4.4,
    base: 0.3,
    bark: 0.16,
    hex: [0x5a6c34, 0x627438],
    e: 0.25,
    n: 9,
    bloom: { hex: 0xeeddda, share: 0.5, sort: 'may' },
    tiers: [
      [1, 0, 0.78, 0.5],
      [5, 0.58, 0.64, 0.45],
    ],
  },
  yew: {
    wood: { hex: 0x5c4032, ridge: 0.5, fork: 0.12, limbs: 4, open: 0.8, crook: 0.1, lean: 0.05, arch: 0, small: 2 },
    R: 3.7,
    H: 7.6,
    base: 0.06,
    bark: 0.5,
    hex: [0x2a3a22, 0x314227],
    sort: 'needle',
    e: 0.28,
    n: 5,
    tiers: [
      [1, 0, 0.82, 0.42],
      [5, 0.42, 0.6, 0.46],
      [7, 0.62, 0.34, 0.46],
    ],
    squash: 1,
  },
  // Planted by people: the giant of a green, the lime before a church, and the row cut back hard every few winters.
  chestnut: {
    crown: {
      pick: [10],
      leaves: [4147, 1679, 258, 252],
      green: 0x394b28,
      k: 0.09,
      mid: 0.72,
      grow: [0.92, 0.88],
      big: 0.62,
      fine: 0.32,
      reach: 1,
      dent: 1.2,
      e: 1.12,
      spray: 0.7,
    },
    wood: {
      hex: 0x594c40,
      ridge: 0.8,
      fork: 0.2,
      limbs: 4,
      open: 0.9,
      crook: 0.1,
      lean: 0.04,
      arch: 0.55,
      small: 4,
      ends: 0.5,
    },
    kin: 'lime',
    sort: 'early',
    twig: 0x5c5248,
    R: 6.8,
    H: 15.5,
    base: 0.17,
    bark: 0.62,
    hex: [0x49602c, 0x43582a, 0x52692f],
    e: 0.46,
    n: 3.3,
    bloom: { hex: 0xece2cc, share: 0.1, sort: 'may' },
    tiers: [
      [1, 0, 0.82, 0.48],
      [6, 0.45, 0.72, 0.42],
      [9, 0.74, 0.5, 0.37],
      [7, 0.7, 0.32, 0.34],
    ],
  },
  lime: {
    crown: {
      pick: [16, 1, 22],
      leaves: [2263, 1013, 210, 214],
      green: 0x4a5d2e,
      k: 0.05,
      mid: 0.4,
      grow: [0.68, 0.95],
      big: 0.55,
      fine: 0.4,
      reach: 0.8,
      dent: 1.2,
      e: 0.9,
      spray: 1,
      low: 0.0,
      skirt: 5,
      peak: 0.06,
    },
    wood: { hex: 0x5a5147, ridge: 0.6, fork: 0.2, limbs: 4, open: 0.5, crook: 0.08, lean: 0.04, arch: 0.45, small: 4 },
    kin: 'lime',
    sort: 'early',
    twig: 0x5a4a42,
    R: 5.4,
    H: 17,
    base: 0.18,
    bark: 0.5,
    hex: [0x586b32, 0x50642f, 0x60733a],
    e: 0.38,
    n: 3.6,
    tiers: [
      [1, 0, 0.86, 0.46],
      [5, 0.44, 0.76, 0.42],
      [7, 0.68, 0.56, 0.38],
      [6, 0.66, 0.36, 0.36],
    ],
  },
  // A flame: Lombardy poplar.
  poplar: {
    crown: {
      leaves: [768, 443, 131, 125],
      green: 0x495a2f,
      k: 0.12,
      mid: 0.6,
      big: 0.5,
      fine: 0.5,
      reach: 0.5,
      dent: 1,
      e: 1.05,
      spray: 1.1,
      rise: 1,
    },
    wood: {
      hex: 0x5f584a,
      ridge: 0.9,
      fork: 0.05,
      leader: 0.97,
      steep: 4.5,
      crook: 0.03,
      lean: 0.03,
      arch: -0.3,
      small: 4,
      straight: 1,
      ends: 1.6,
    },
    kin: 'elm',
    sort: 'leaf',
    twig: 0x6e6658,
    R: 1.9,
    H: 20,
    base: 0.06,
    bark: 0.34,
    hex: [0x55662f, 0x4d5e2c],
    tiers: [
      [1, 0, 0.93, 0.42],
      [2, 0.22, 0.82, 0.6],
      [3, 0.3, 0.67, 0.72],
      [3, 0.34, 0.5, 0.8],
      [3, 0.36, 0.33, 0.78],
      [3, 0.34, 0.18, 0.6],
    ],
    squash: 1.7,
  },
  pollard: {
    crown: {
      pick: [5, 9, 7],
      leaves: [180, 148, 38, 40],
      green: 0x495b2f,
      k: 0.12,
      mid: 0.7,
      big: 0.4,
      fine: 0.35,
      reach: 0.8,
      dent: 0.8,
      e: 0.9,
      spray: 1.1,
      rise: 0.5,
      grow: [0.92, 0.84],
    },
    wood: {
      hex: 0x5a5147,
      ridge: 0.6,
      fork: 0.44,
      limbs: 0,
      steep: 9,
      crook: 0.06,
      lean: 0.05,
      arch: -0.1,
      small: 5,
      straight: 1,
      ends: 0.8,
    },
    kin: 'lime',
    sort: 'early',
    twig: 0x5f4c46,
    R: 1.75,
    H: 5.3,
    base: 0.42,
    bark: 0.24,
    hex: [0x566a31, 0x4e622d],
    e: 0.27,
    n: 8,
    tiers: [
      [1, 0, 0.78, 0.66],
      [5, 0.42, 0.7, 0.52],
    ],
  },
  pine: {
    wood: {
      hex: 0x7a5641,
      ridge: 0.9,
      moss: 0.1,
      fork: 0.5,
      leader: 0.93,
      steep: 0.25,
      crook: 0.07,
      lean: 0.08,
      arch: 0.15,
      small: 2,
    },
    R: 4,
    H: 15,
    base: 0.55,
    bark: 0.34,
    hex: [0x39472a, 0x424f30],
    barkHex: 0x6c4c38,
    sort: 'needle',
    e: 0.46,
    n: 7,
    tiers: [
      [3, 0.3, 0.93, 0.42],
      [5, 0.62, 0.83, 0.4],
      [4, 0.66, 0.7, 0.38],
      [3, 0.5, 0.58, 0.3],
    ],
    squash: 0.46,
  },
};
// No two alike: each figure has its own height and breadth, reaches further one way, and may have lost a bough.
const form = (k, v) => {
    const o = TREES[k],
      f = o.forms?.[v % o.forms.length];
    return f ? { ...o, ...f } : o;
  },
  figure = (r, o, R, H) => {
    const a = r() * T,
      k = o.wood.straight ? 0 : r.range(0.04, 0.2),
      c = Math.cos(a),
      q = Math.sin(a),
      B = tiers(r, R, H, o.tiers, o.squash),
      lost = B.length > 9 && !o.wood.straight && r() < 0.6 ? 1 + Math.floor(r() * (B.length - 1)) : -1;
    return B.filter((_, i) => i !== lost).map(b => {
      const t = (b[0] * c + b[1] * q) / R;
      return [b[0] * (1 + k * t), b[1] * (1 + k * t), b[2] * (1 - 0.1 * k * t), b[3], b[4]];
    });
  };
// A tree in a garden: any height, any breadth, drawn straight into a building's scene at x, y. It has one weight,
// between near and mid. kind: a name from TREES; mats: leaf materials to share, made here the first time.
const ends = (o, K) => ({ on: K.small, hangs: o.wood.hangs, ends: o.wood.ends, rods: o.wood.straight }),
  GARDEN = { n: 1.9, e: 0.64, core: [5, 3], in: 0.58, tw: 8 },
  CROWNED = { e: 0.72, cover: 0.9, spray: 0.6, at: 1, room: 1.1, body: [0.2, 0.8] },
  SMALL = { n: 1.6, e: 0.4, core: [4, 2], in: 0.55 };
export function garden(s, r, x, y, h, { kind = 'fruit', R, base, bark, shared = {}, bare, few = 1 } = {}) {
  const o = form(kind, Math.floor(r() * 4)),
    W = Math.max(
      0.5,
      (R ?? (h * o.R) / o.H) - (h > 5 ? 0.55 : 0.3),
    ) /* the cards' own corners reach past the crown, though they are cut away */,
    low = base ?? o.base,
    B = figure(r, o, W, h)
      .filter((_, i) => few >= 1 || i % 3 !== 1)
      .map(b => [b[0], b[1], Math.max(b[2], h * low * 0.9 + b[4] * 0.5), b[3], b[4]]),
    th = 0.024 * h + 0.035,
    K = skeleton(r, B, h, th, base ? { ...o.wood, fork: Math.max(o.wood.fork, base * 0.9) } : o.wood),
    to = q => [q[0] + x, q[1] + y, q[2]];
  for (const b of B) {
    b[0] += x;
    b[1] += y;
  }
  for (const L of [[K.trunk], K.limbs, K.boughs, K.small]) for (const q of L) q.P = q.P.map(to);
  hew(
    s,
    K,
    (shared['bark of ' + kind] ||= barks(s, o)),
    h > 6 ? HEWN : { ...HEWN, trunk: [5, 4], limb: [3, 2], bough: 0 },
    r,
  );
  if (bare) return;
  const size = Math.min(1, 0.55 + h / 22),
    wood = shared['bark of ' + kind][2];
  if (!o.crown) {
    const mats = (shared[kind] ||= []
      .concat(o.hex)
      .slice(0, 2)
      .map(c => s.material({ type: 'leaf', c: srgb(c), age: 0, dry: KIN.indexOf(o.kin || 'evergreen') })));
    heap(
      s,
      r,
      B,
      { ...o, ...ends(o, K), bloom: null, small: size, mats, woodM: wood, quarter: s.t.r },
      h > 8 ? GARDEN : { ...GARDEN, core: [4, 2] },
    );
    return;
  }
  const greens = (shared[kind] ||= [1, 2].map(i => greenOf(s, o, rng((i * 31 + h * 10) | 0)))),
    q4 = s.t.r,
    spin = n => (q4 === 1 ? [-n[1], n[0], n[2]] : q4 === 2 ? [-n[0], -n[1], n[2]] : q4 === 3 ? [n[1], -n[0], n[2]] : n);
  heap(
    s,
    r,
    B,
    { ...o, ...ends(o, K), bloom: null, small: size, mats: [greens[0]], woodM: wood, quarter: q4 },
    { ...GARDEN, core: [0, 0], n: 0 },
  );
  const own = rng(Math.floor(r() * 1e9)); /* only now: the twigs have had their dice, and a bare tree stays as it was */
  canopy(
    s,
    own,
    hull(
      own,
      B,
      { ...CROWNS, ...o.crown, reach: 0.5 * (o.crown.reach ?? 1) } /* it has a fence to keep to */,
      W / 7.1,
      18,
      10,
    ),
    o,
    CROWNED,
    greens[own() < 0.5 ? 0 : 1],
    { spin, few: few < 1 ? 0.8 : 1, within: [x, y, W * 1.12 + 0.35] },
  );
}
// And a garden bush, k metres or so high.
export function shrub(s, r, x, y, k, mats) {
  heap(
    s,
    r,
    mound(r, 0.72 * k, 1.05 * k, 3, 0.5).map(b => [x + b[0], y + b[1], b[2], b[3], b[4]]),
    { mats: [].concat(mats), sort: 'evergreen', skirt: 0.62, quarter: s.t.r },
    SMALL,
  );
}
// Skirts of needles, each a ring of cards hanging outward and down. rings, m: how many and how many cards round the
// lowest.
function skirts(s, r, x, y, h, R, mats, spin, { rings, m, e, lo = 0.08 }) {
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      const z0 = h * (lo + ((1 - lo) * j) / 4),
        z1 = h * Math.min(0.98, lo + ((1 - lo) * (j + 1.6)) / 4),
        q = R * (1 - j / 4) * 0.66,
        a = (i / 6) * T,
        b = ((i + 1) / 6) * T;
      s.tri(
        [x + Math.cos(a) * q, y + Math.sin(a) * q, z0],
        [x + Math.cos(b) * q, y + Math.sin(b) * q, z0],
        [x, y, z1],
        mats[0],
        leafSeed(0.08 + (0.1 * j) / 4, spin(unit([Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0.4])), 'needle') -
          SOLID,
      );
    }
  for (let j = 0; j < rings; j++) {
    const t = (j + 0.5) / rings,
      q = R * (1 - t) ** 0.9 * r.range(0.92, 1.08) + 0.1,
      n = Math.max(3, Math.round(m * (1 - t) + 2)),
      a0 = r() * T,
      z = h * (lo + (1 - lo) * t);
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + r.range(-0.25, 0.25)) / n) * T,
        c = Math.cos(a),
        d = Math.sin(a),
        g = Math.min(e, q * 0.75 + 0.12) * r.range(0.85, 1.15),
        k = Math.max(0.1, q - g * 0.45);
      card(
        s,
        r,
        [x + c * k, y + d * k, Math.max(g * 0.4, z - g * 0.1)],
        [c * 0.55, d * 0.55, 0.85],
        g,
        mats[(i + j) % mats.length],
        leafSeed((0.3 + 0.42 * t) * r.range(0.82, 1.18), spin(unit([c, d, 0.55])), 'needle'),
        { tip: 0.22, up: 1.15, along: [-c, -d, 0.55] },
      );
    }
  }
  card(
    s,
    r,
    [x, y, h * 0.96],
    [r.range(-1, 1), r.range(-1, 1), 0.2],
    Math.min(e, 0.06 * h + 0.1),
    mats[0],
    leafSeed(0.7, spin([0, 0, 1]), 'needle'),
    { tip: 0.1, up: 1.8, along: [0, 0, 1] },
  );
}
export function fir(s, r, x, y, h, R, mats, bark) {
  const q4 = s.t.r,
    spin = v => (q4 === 1 ? [-v[1], v[0], v[2]] : q4 === 2 ? [-v[0], -v[1], v[2]] : q4 === 3 ? [v[1], -v[0], v[2]] : v);
  s.cyl(x, y, 0, 0.03 * h, h * 0.5, 0.02 * h, 5, bark);
  skirts(s, r, x, y, h, R, mats, spin, {
    rings: Math.round(5 + h * 0.7),
    m: Math.round(4 + R * 4),
    e: Math.min(0.62, 0.2 + R * 0.28),
  });
}
const skins = new Map(); // a tree has one skin in all its weights
function tree(k, variant, w) {
  // every weight numbers its materials alike
  const o = form(k, variant),
    q = variant * 71 + k.charCodeAt(0) * 7 + k.length,
    r = rng(q),
    s = new Scene(),
    H = o.H * r.range(0.9, 1.07),
    R = o.R * r.range(0.9, 1.1),
    B = figure(r, o, R, H),
    K = skeleton(rng(q + 5), B, H, o.bark, o.wood),
    m = barks(s, o),
    climb = s.material({ type: 'leaf', c: srgb(0x33421f), age: 0, dry: KIN.indexOf('evergreen') });
  if (HEW[w]) hew(s, K, m, HEW[w], rng(q + 7));
  if (o.wood.ivy && variant % 3 === 1 && w < 3) ivy(s, rng(q + 9), K, climb, [46, 22, 7][w], [0.34, 0.5, 0.9][w]);
  if (!o.crown) heap(s, rng(q + 11), B, { ...o, ...ends(o, K), woodM: m[2] }, WEIGHT[w]);
  else {
    const tint = greenOf(s, o, rng(q + 19)),
      bloom = o.bloom && s.material({ type: 'leaf', c: srgb(o.bloom.hex), age: 0 });
    heap(
      s,
      rng(q + 11),
      B,
      { ...o, ...ends(o, K), mats: [tint], bloom: null, woodM: m[2] },
      { ...WEIGHT[w], core: [0, 0], n: 0 },
    );
    /* the bare twigs, as ever */ const id = k + variant;
    if (!skins.has(id))
      skins.set(id, hull(rng(q + 15 + (o.crown.pick?.[variant] ?? 0) * 101), B, { ...CROWNS, ...o.crown }, o.R / 7.1));
    canopy(s, rng(q + 13), skins.get(id), o, CROWN[w], tint, { bloom });
  }
  return s;
}
// A spruce, in skirts.
function spruce(variant, w) {
  const r = rng(variant * 13 + 5),
    s = new Scene(),
    H = 15.5,
    wood = s.material({ type: 'bark', c: srgb(0x5a4638), ridge: 0.6, moss: 0, axis: [0, 0, 1], round: 80 }),
    leaf = [0x2e3e28, 0x36462c].map(h =>
      s.material({ type: 'leaf', c: srgb(h), age: 0, dry: KIN.indexOf('evergreen') }),
    );
  if (w < 3) s.cyl(0, 0, -0.4, 0.28, H * 0.9, 0.1, 5, wood);
  skirts(
    s,
    r,
    0,
    0,
    H,
    3.1,
    leaf,
    v => v,
    [
      { rings: 17, m: 15, e: 0.8 },
      { rings: 12, m: 10, e: 1.1 },
      { rings: 9, m: 7, e: 1.5 },
      { rings: 6, m: 5, e: 2.1 },
    ][w],
  );
  return s;
}

// Bushes stand on the ground: their boughs are half sunk in it.
const mound = (r, R, H, n, wide = 0.5) => [
  [0, 0, H * 0.38, R * 0.62, H * 0.62],
  ...Array.from({ length: n }, (_, i) => {
    const a = ((i + r.range(-0.3, 0.3)) / n) * T,
      d = R * wide * r.range(0.7, 1.25),
      b = r.range(0.34, 0.56);
    return [Math.cos(a) * d, Math.sin(a) * d, H * r.range(0.12, 0.34), R * b, H * r.range(0.42, 0.72)];
  }),
];
const BUSHES = {
  // Arching canes over and through each other: a low, wide, uneven heap.
  bramble: {
    kin: 'bramble',
    sort: 'cane',
    twig: 0x5a463e,
    R: 1.75,
    H: 1.25,
    n: 11,
    e: 0.19,
    hex: [0x48592c, 0x40522a, 0x55632f, 0x5e5a30],
    boughs: 6,
    wide: 0.66,
  },
  hawthorn: {
    kin: 'thorn',
    sort: 'leaf',
    twig: 0x565048,
    R: 1.35,
    H: 2.3,
    n: 10,
    e: 0.2,
    hex: [0x53652e, 0x4a5c2c, 0x5e6c34],
    boughs: 4,
    wide: 0.42,
    bloom: { hex: 0xe6e2d2, share: 0.4, sort: 'may' },
  },
  // Dark, upright and bristling, yellow where the sun gets to it.
  gorse: {
    R: 1.2,
    H: 1.4,
    n: 13,
    e: 0.15,
    hex: [0x3f4d28, 0x48552a, 0x3a4826],
    sort: 'needle',
    spike: 1,
    boughs: 4,
    wide: 0.5,
    bloom: { hex: 0xd9b02a, share: 0.62, sort: 'gorse' },
  },
  elder: {
    kin: 'garden',
    sort: 'leaf',
    twig: 0x686052,
    R: 1.5,
    H: 2.7,
    n: 7.5,
    e: 0.24,
    hex: [0x50622f, 0x586b33, 0x495b2b],
    boughs: 5,
    wide: 0.46,
  },
};
function bush(k, variant, w) {
  const o = BUSHES[k],
    r = rng(variant * 37 + k.length * 11 + 3),
    s = new Scene();
  heap(
    s,
    r,
    mound(r, o.R, o.H, o.boughs + (variant % 2), o.wide),
    { skirt: 0.62, ...o },
    [
      { n: 2, e: 0.44, core: [5, 3], in: 0.5, tw: 7 },
      { n: 1.3, e: 0.62, core: [4, 2], in: 0.6, tw: 4 },
      { n: 0.9, e: 0.8, core: [4, 2], in: 0.7, tw: 3 },
      { n: 0.7, e: 1, core: [4, 2], in: 0.8, tw: 2 },
    ][w],
  );
  return s;
}
// Waist-high fronds, bent outward from many crowns.
function bracken(variant, w) {
  const r = rng(variant * 53 + 9),
    s = new Scene(),
    m = [0x5d6b32, 0x54632e, 0x6a6c34].map(h =>
      s.material({ type: 'leaf', c: srgb(h), age: 0, dry: KIN.indexOf('bracken') }),
    ),
    n = [46, 24, 14, 8][w],
    big = [0.5, 0.68, 0.85, 1.1][w];
  for (let i = 0; i < n; i++) {
    const a = r() * T,
      d = 1.6 * Math.sqrt((i + 0.5) / n),
      h = (0.8 - 0.28 * (d / 1.7) ** 2) * r.range(0.75, 1.1),
      c = Math.cos(a),
      q = Math.sin(a);
    card(
      s,
      r,
      [c * d, q * d, Math.max(big * 0.25, h)],
      [c * 0.35, q * 0.35, 1],
      big,
      m[i % 3],
      leafSeed(r.range(0.3, 0.72) * (0.6 + 0.5 * h), unit([c * d * 0.35, q * d * 0.35, 1]), 'frond'),
      { tip: 0.4 },
    );
  }
  return s;
}

// A length of hedge along x, HEDGE metres from its middle to the next one's and a little longer, so they grow into each
// other. From 0, clipped and thick, to 5, let go for twenty years.
// The top runs up and down, it has thin places, and in some a sapling was left standing. A bare one is stems and twigs
// and can be seen through.
export const HEDGE = 4.8;
function hedge(v, w) {
  const r = rng(v * 97 + 13),
    s = new Scene(),
    dry = KIN.indexOf('hedge'),
    M = (h, x = {}) => s.material({ type: 'leaf', c: srgb(h), age: 0, dry, ...x }),
    core = M(0x3f4d28),
    L = [0x566a32, 0x4c5f2c, 0x61713a].map(h => M(h)),
    twig = M(0x3c322b, { dry: 0 }),
    may = M(0xe2dece, { dry: 0 }),
    haw = M(0x6c3024, { dry: 0 }),
    wood = s.material({ type: 'bark', c: srgb(0x3f362e), ridge: 0.6, moss: 0.4, c2: srgb(0x4a5a28), round: 80 });
  const half = HEDGE / 2 + 0.5,
    H0 = [1.45, 1.6, 1.8, 2.1, 2.4, 2.7][v],
    wild = v / 5,
    a1 = r() * T,
    a2 = r() * T,
    thinAt = r.range(-1.8, 1.8),
    H = x =>
      H0 *
      (1 + (0.07 + 0.13 * wild) * Math.sin(x * 1.5 + a1) + (0.04 + 0.1 * wild) * Math.sin(x * 3.7 + a2)) *
      (1 - (0.12 + 0.3 * wild) * Math.exp(-(((x - thinAt) * 1.6) ** 2))),
    W = x =>
      (0.62 + 0.3 * wild) * (1 + 0.22 * Math.sin(x * 2.1 + a2)) * (1 - 0.35 * Math.exp(-(((x - thinAt) * 1.6) ** 2))),
    mid = x => (0.05 + 0.16 * wild) * Math.sin(x * 1.1 + a1 + 2);
  const n = [6, 5, 3, 2][w],
    at = (x, k) => {
      const end = Math.min(1, (half - Math.abs(x)) / 0.9),
        h = H(x) * (0.3 + 0.36 * end),
        b = W(x) * (0.12 + 0.32 * end),
        c = mid(x);
      return [
        [x, c - b * 0.9, -0.3],
        [x, c - b, h * 0.55],
        [x, c, h],
        [x, c + b, h * 0.55],
        [x, c + b * 0.9, -0.3],
      ][k];
    }; // the dark inside, only seen between the leaves
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      const x0 = -half + 0.1 + ((2 * half - 0.2) * i) / n,
        x1 = -half + 0.1 + ((2 * half - 0.2) * (i + 1)) / n,
        sd = leafSeed(0.1, unit([0, [-1, -0.6, 0.6, 1][k], 0.5]), 'leaf') - SOLID,
        A = at(x0, k),
        B = at(x1, k),
        C = at(x1, k + 1),
        D = at(x0, k + 1);
      s.tri(A, C, B, core, sd);
      s.tri(A, D, C, core, sd);
    }
  if (w < 2)
    for (let i = 0, N = [11, 5][w]; i < N; i++) {
      const x = -half + 0.3 + ((2 * half - 0.6) * (i + r.range(0.2, 0.8))) / N,
        y = mid(x) + r.range(-0.12, 0.12),
        h = H(x) * r.range(0.5, 0.85),
        b = r.range(-0.35, 0.35);
      if (r() < 0.15) continue;
      tube(
        s,
        [
          [x, y, -0.2],
          [x + b * 0.5, y + r.range(-0.1, 0.1), h * 0.5],
          [x + b, y + r.range(-0.25, 0.25), h],
        ],
        [0.045, 0.032, 0.014],
        3,
        wood,
        r(),
      );
    }
  const e0 = [0.3, 0.43, 0.74, 1.05][w],
    N = [116, 52, 18, 7][w],
    K = [66, 30, 11, 5][w];
  // cane: more than half of it keeps dead leaves and close thorny growth all winter, so a hedge is still a hedge in
  // December
  for (let i = 0; i < N; i++) {
    const x = -half + (2 * half * (i + r())) / N,
      h = H(x),
      b = W(x),
      a = r() ** 0.8 * (r() < 0.5 ? -1 : 1) * 1.75,
      d = r.range(0.82, 1.08),
      up = Math.max(0, Math.cos(a)),
      y = mid(x) + Math.sin(a) * b * d,
      z = Math.max(e0 * 0.35, h * (0.42 + 0.58 * Math.cos(a) * d) * (Math.abs(a) > 1.5 ? r.range(0.4, 1) : 1)),
      way = unit([r.range(-0.35, 0.35), Math.sin(a), 0.25 + 0.9 * up]),
      t = r(),
      shine = (0.16 + 0.5 * up + (0.14 * z) / h) * r.range(0.85, 1.15);
    card(
      s,
      r,
      [x, y, z],
      way,
      e0 * r.range(0.8, 1.25) * (t < 0.1 ? 0.45 : 1),
      t < 0.06 ? may : t < 0.1 ? haw : L[i % 3],
      leafSeed(t < 0.06 ? 0.85 : shine, way, t < 0.06 ? 'may' : t < 0.1 ? 'berry' : i % 5 < 3 ? 'cane' : 'leaf'),
      { tip: 0.5 },
    );
  }
  for (let i = 0; i < K; i++) {
    const x = -half + (2 * half * (i + r())) / K,
      h = H(x),
      y = mid(x) + r.range(-0.4, 0.4) * W(x),
      e = Math.max(e0 * 1.1, 0.46) * r.range(0.85, 1.3),
      z = Math.max(e * 0.85, h - e * r.range(0.75, 1.1)),
      way = unit([r.range(-0.4, 0.4), y - mid(x), 0.8]);
    card(
      s,
      r,
      [x, y, z],
      [r.range(-0.5, 0.5), r() < 0.7 ? -1 : 1, r.range(-0.2, 0.4)],
      e,
      twig,
      leafSeed((0.2 + (0.25 * z) / h) * r.range(0.8, 1.2), way, 'twig'),
      { tip: 0.3, along: [r.range(-0.3, 0.3), r.range(-0.2, 0.2), -1] },
    );
  }
  if (v === 2 || v === 4 || v === 5) {
    const x = r.range(-1.4, 1.4),
      h = H(x) + r.range(0.8, 1.7),
      y = mid(x);
    if (w < 3)
      tube(
        s,
        [
          [x, y, 0],
          [x + 0.1, y + 0.05, h * 0.6],
          [x + 0.2, y, h],
        ],
        [0.06, 0.045, 0.015],
        3,
        wood,
        0.5,
      );
    for (let i = 0, q = [16, 8, 4, 2][w]; i < q; i++) {
      const a = i * 2.39996,
        d = 0.42 * Math.sqrt((i + 0.5) / q),
        z = h - (0.95 * (i + 0.3)) / q,
        way = unit([Math.cos(a), Math.sin(a), 0.6]),
        p = [x + 0.15 + Math.cos(a) * d, y + Math.sin(a) * d, z];
      card(s, r, p, way, e0 * 1.05, L[i % 3], leafSeed(0.34 + 0.3 * (1 - i / q), way, 'leaf'), { tip: 0.5 });
      if (i % 3 === 0)
        card(s, r, p, [-Math.sin(a), Math.cos(a), 0.1], e0 * 1.3, twig, leafSeed(0.34, way, 'twig'), {
          tip: 0.2,
          along: [0, 0, -1],
        });
    }
  }
  return s;
}
const hedgeLump = () => {
  const s = new Scene(),
    m = s.material({ type: 'leaf', c: srgb(0x46562a), age: 0 }),
    l = HEDGE / 2 + 0.3,
    sd = leafSeed(0.3, [0, 0, 1], 'leaf') - SOLID,
    P = [
      [-0.6, 0],
      [-0.5, 1.5],
      [0.5, 1.5],
      [0.6, 0],
    ];
  for (let k = 0; k < 3; k++) s.quad2([-l, ...P[k]], [-l, ...P[k + 1]], [l, ...P[k + 1]], [l, ...P[k]], m, sd);
  return s;
};

// Everything there is, by name. r: how far it reaches from its stem; h: how tall; how many different ones.
export const KINDS = {
  oak: { n: 5 },
  elm: { n: 5 },
  beech: { n: 4 },
  ash: { n: 4 },
  willow: { n: 4 },
  alder: { n: 3 },
  thorn: { n: 4 },
  fruit: { n: 4 },
  yew: { n: 1 },
  pine: { n: 2 },
  spruce: { n: 2, r: 3.1, h: 15.5 },
  bramble: { n: 4 },
  hawthorn: { n: 3 },
  gorse: { n: 3 },
  elder: { n: 2 },
  bracken: { n: 2, r: 1.9, h: 0.9 },
  chestnut: { n: 1 },
  lime: { n: 3 },
  pollard: { n: 3 },
  poplar: { n: 3 },
  hedge: { n: 6, r: 2.9, h: 2 },
};
for (const k in KINDS) {
  const o = TREES[k] || BUSHES[k];
  KINDS[k].tree = !!TREES[k] || k === 'spruce';
  if (o) Object.assign(KINDS[k], { r: o.R, h: o.H });
}
// a plant's name is its kind and which one of them
export const NAMES = Object.entries(KINDS).flatMap(([k, o]) => Array.from({ length: o.n }, (_, i) => k + i));
// The lump: one egg round the whole crown, or a cone.
function lump(k) {
  const K = KINDS[k],
    s = new Scene(),
    m = s.material({ type: 'leaf', c: srgb(0x46562a), age: 0 }),
    r = K.r * 0.9,
    cone = k === 'spruce',
    lo = K.tree ? K.h * (k === 'pine' ? 0.5 : 0.16) : 0,
    mid = (lo + K.h) / 2,
    up = ((K.h - lo) / 2) * 0.96,
    at = (i, j) => {
      const f = (j / 4 - 0.5) * Math.PI,
        a = (i / 6) * T;
      return [Math.cos(a) * Math.cos(f) * r, Math.sin(a) * Math.cos(f) * r, mid + Math.sin(f) * up];
    },
    sd = p =>
      leafSeed(
        0.4,
        unit([p[0], p[1], p[2] - mid]),
        (TREES[k] || BUSHES[k])?.sort || (k === 'bracken' ? 'frond' : 'evergreen'),
      );
  for (let i = 0; i < 6; i++) {
    if (cone) {
      s.tri(
        [Math.cos((i / 6) * T) * r, Math.sin((i / 6) * T) * r, lo],
        [Math.cos(((i + 1) / 6) * T) * r, Math.sin(((i + 1) / 6) * T) * r, lo],
        [0, 0, K.h],
        m,
        leafSeed(0.4, [1, 0, 0.3], 'evergreen') - SOLID,
      );
      continue;
    }
    for (let j = 0; j < 4; j++) {
      const A = at(i, j),
        B = at(i + 1, j),
        C = at(i + 1, j + 1),
        D = at(i, j + 1);
      if (j) s.tri(A, B, C, m, sd(A) - SOLID);
      if (j < 3) s.tri(A, C, D, m, sd(C) - SOLID);
    }
  }
  return s;
}
// name -> [near, mid, small, tiny, lump]
// Leaves first, then wood, then bare twigs: in summer the twigs needn't be sent through the card, nor in winter the
// leaves.
function ordered(s) {
  const rank = i => (s.seed[i] >= 0 ? 1 : ((Math.floor(-s.seed[i]) >> 12) & 15) === SORTS.twig ? 2 : 0),
    L = Array.from({ length: s.n }, (_, i) => i).sort((a, b) => rank(a) - rank(b) || a - b),
    o = new Scene();
  o.mats = s.mats;
  for (const i of L) {
    const p = s.pos.subarray(i * 9, i * 9 + 9);
    o.tri([p[0], p[1], p[2]], [p[3], p[4], p[5]], [p[6], p[7], p[8]], s.mat[i], s.seed[i]);
  }
  return o;
}
const made = new Map();
export function plant(name) {
  if (!made.has(name)) {
    const k = name.slice(0, -1),
      v = +name.at(-1);
    made.set(name, [
      ...[0, 1, 2, 3]
        .map(w =>
          k === 'hedge'
            ? hedge(v, w)
            : k === 'spruce'
              ? spruce(v, w)
              : k === 'bracken'
                ? bracken(v, w)
                : BUSHES[k]
                  ? bush(k, v, w)
                  : tree(k, v, w),
        )
        .map(ordered),
      k === 'hedge' ? hedgeLump() : lump(k),
    ]);
  }
  return made.get(name);
}

// For choosing outlines, see out/look/outline.mjs.
export const crownOf = (k, variant, pick) => {
  const o = form(k, variant),
    q = variant * 71 + k.charCodeAt(0) * 7 + k.length,
    r = rng(q),
    H = o.H * r.range(0.9, 1.07),
    R = o.R * r.range(0.9, 1.1),
    B = figure(r, o, R, H);
  skeleton(rng(q + 5), B, H, o.bark, o.wood);
  return hull(rng(q + 15 + pick * 101), B, { ...CROWNS, ...o.crown }, o.R / 7.1);
};
