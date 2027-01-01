// Planting that grows with the years: trees by kind and height, climbing plants, clipped hedges.
import { srgb, fbm } from './shade.mjs';
const GREEN = {
  round: [0x4e6430, 0x586a34, 0x465c34],
  vase: [0x5c7038, 0x606c38, 0x52683a],
  column: [0x4a5e34, 0x3e5430],
  conifer: [0x2e4430, 0x384c34, 0x34483a],
  palm: [0x5c6c34, 0x66743c],
  copper: [0x5a3434],
};
// h: height in metres. Leaf size stays the same as trees grow, so big trees look finer, not blown up.
export function grown(...a) {
  const s = a[0],
    k = s.hold(a[2], a[3]),
    o = grown_(...a);
  s.release(k);
  return o;
}
function grown_(s, r, x, y, h, form = 'round', o = {}) {
  r = r.fork();
  const pal = form === 'round' && r.chance(0.06) ? 'copper' : form,
    bark = s.material({ type: 'plain', c: srgb(form === 'palm' ? 0x7c6a54 : 0x54453a), age: 0.2, plant: 1 }),
    leaf = s.material({ type: 'leaf', c: srgb(r.pick(GREEN[pal])), age: 0 }),
    T = 6.2832,
    [lx, ly] = o.lean || [0, 0];
  const tuft = (X, Y, Z, sd, e = 0.36) =>
    s.tri(
      [X + r.range(-e, e), Y + r.range(-e, e), Z + r.range(-e, e)],
      [X + r.range(-e, e), Y + r.range(-e, e), Z + r.range(-e, e)],
      [X + r.range(-e, e), Y + r.range(-e, e), Z + r.range(-e, e)],
      leaf,
      sd,
    );
  const limb = (a, b, w) => {
    s.tri([a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], b, bark);
    s.tri([a[0], a[1] - w, a[2]], [a[0], a[1] + w, a[2]], b, bark);
  };
  if (form === 'palm') {
    const X = x + r.range(-0.5, 0.5),
      Y = y + r.range(-0.4, 0.4);
    s.cyl(x, y, 0, 0.24, h * 0.5, 0.19, 6, bark);
    s.push(X - x, Y - y);
    s.cyl(x, y, h * 0.5, 0.19, h, 0.16, 6, bark);
    s.pop();
    if (!o.bare)
      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * T + r() * 0.3,
          up = r.range(-0.1, 0.9),
          L = r.range(1.9, 2.6),
          c = Math.cos(a),
          n = Math.sin(a),
          p = t => [X + c * L * t, Y + n * L * t, h + up * t * 1.6 - 2.1 * t * t];
        for (let k = 0; k < 4; k++) {
          const A = p(k / 4),
            B = p((k + 1) / 4),
            w = [0.12, 0.42, 0.4, 0.26, 0.03];
          const q = (P, v, d) => [P[0] - n * v, P[1] + c * v, P[2] - Math.abs(v) * d];
          for (const e of [-1, 1]) s.quad(A, q(A, e * w[k], 0.5), q(B, e * w[k + 1], 0.5), B, leaf, r.range(0.4, 1));
        }
      }
    return;
  }
  if (form === 'conifer') {
    s.cyl(x, y, 0, 0.035 * h, h * 0.9, 0.04, 5, bark);
    const R = h * r.range(0.2, 0.25),
      n = Math.round(110 * h * (h / 9));
    for (let i = 0; i < n; i++) {
      const t = r() ** 1.35,
        tier = ((t * h) / 1.1) % 1,
        a = r() * T,
        q = R * (1 - t) * (1.12 - 0.42 * tier) * r.range(0.8, 1.05) + 0.08;
      tuft(
        x + Math.cos(a) * q,
        y + Math.sin(a) * q,
        h * (0.1 + 0.9 * t),
        (0.25 + 0.75 * (1 - tier)) * r.range(0.4, 0.85),
        0.3,
      );
    }
    return;
  }
  const col = form === 'column',
    vase = form === 'vase',
    R = h * (col ? 0.13 : r.range(0.32, 0.38)),
    base = col ? 0.12 : vase ? 0.42 : 0.34,
    nb = col ? 9 : Math.round(9 + h * 0.7),
    th = 0.022 * h + 0.05;
  s.cyl(x, y, 0, th * 1.25, h * (base + 0.12), th * 0.8, 6, bark);
  const blobs = Array.from({ length: nb }, (_, i) => {
    const t = col ? i / (nb - 1) : r(),
      a = i * 2.4 + r() * 0.8,
      w = col ? 0.25 : vase ? 0.45 + 0.5 * t : Math.sqrt(Math.max(0.1, 1 - (2 * t - 0.75) ** 2)) * 0.85,
      q = R * w * (col ? 1 : r.range(0.55, 0.95)),
      z = h * (base + 0.1 + (0.78 - base) * t),
      l = (z / h - base) * 0.9;
    return [
      x + Math.cos(a) * q + lx * l * R,
      y + Math.sin(a) * q + ly * l * R,
      z,
      col ? R * (1.05 - 0.55 * Math.abs(t - 0.4)) : R * r.range(0.34, 0.5),
    ];
  });
  for (const b of blobs) {
    if (!col) limb([x, y, h * base], b, th * 0.45);
    if (o.bare) {
      for (let i = 0; i < 9; i++) {
        const a = r() * T;
        limb(
          [b[0], b[1], b[2]],
          [b[0] + Math.cos(a) * b[3], b[1] + Math.sin(a) * b[3], b[2] + b[3] * r.range(0.1, 1.1)],
          0.05,
        );
      }
      continue;
    }
    const n = Math.round(95 * b[3] ** 1.7 + 45);
    for (let i = 0; i < n; i++) {
      const a = r() * T,
        c = r.range(-0.7, 1),
        q = Math.sqrt(1 - c * c),
        l = b[3] * r.range(0.74, 1.06);
      tuft(
        b[0] + Math.cos(a) * q * l,
        b[1] + Math.sin(a) * q * l,
        b[2] + c * l * (col ? 1.2 : 0.82),
        r() * (0.35 + (0.65 * (c + 1)) / 2) * (0.75 + 0.25 * (b[2] / h)),
      );
    }
  }
}
// A climber on one wall. holes: [u0, u1, v0, v1] to keep clear. Kept plants stop at the windows and below the roof
// edge;
// neglected ones close over the windows and reach the top. Same plant, same roots, so it only ever spreads.
export function creeper(s, f, r, z1, holes, o) {
  r = r.fork();
  const id = r() * 90,
    W = f.W,
    wild = Math.max(0, (o.age - 0.5) * 2),
    g = o.grow * (1 + 0.5 * wild),
    leaf = s.material({
      type: 'leaf',
      c: srgb(o.bare ? 0x5c4a3a : r.pick([0x44602c, 0x3c562c, 0x4e6830])),
      age: 0,
      climb: 1,
    }),
    bloom =
      o.bloom && !o.bare
        ? s.material({ type: 'leaf', c: srgb(r.pick([0xb04078, 0xb85038, 0x9048a0])), age: 0, climb: 1 })
        : leaf;
  const roots = Array.from({ length: W > 10 ? 2 : 1 }, (_, i) => ({
      u: i ? W * r.range(0.55, 0.95) : W * (o.edge ? r.range(0.04, 0.16) : r.range(0.1, 0.5)),
      H: r.range(0.65, 1.15) * z1 * g,
      S: r.range(0.28, 0.5) * Math.min(W, 13) * (0.35 + 0.65 * g),
    })),
    step = 0.36,
    top = z1 - 0.55 + wild * 1.1;
  let n = 0;
  for (let v = 0.1; v < top; v += step)
    for (let u = step / 2; u < W; u += step) {
      const a = r(),
        b = r(),
        c = r(),
        d = r(),
        e = r();
      if (o.bare && a > 0.35) continue;
      const q = fbm(u * 0.42 + id, v * 0.42, id),
        q2 = fbm(u * 1.1 + id, v * 1.1, 7);
      let on = -9;
      for (const p of roots) {
        const t = v / p.H,
          w = Math.abs(u - p.u) / (p.S * (0.25 + 1.1 * Math.sqrt(Math.min(1, t * 1.6))));
        on = Math.max(on, 1 - Math.max(t, 0) ** 2 * 0.75 - w * w * 0.75 + (q - 0.5) * 1.7);
      }
      if (on < 0.28 + 0.35 * a * a) continue;
      const hole = holes.some(h => u > h[0] && u < h[1] && v > h[2] && v < h[3]);
      if (hole && !(wild > 0.2 && q2 + 0.16 * a < 0.34 + wild * 0.22)) continue;
      const m = e < (o.bloom ? 0.3 : 0) ? bloom : leaf,
        D = 0.1 + 0.22 * Math.min(1, on),
        k = 0.27,
        L = 0.3 + 0.7 * q2;
      for (let i = 0; i < 2; i++) {
        const x = u + (i ? c - 0.5 : b - 0.5) * 0.4,
          y = v + (i ? d - 0.5 : c - 0.5) * 0.4,
          z = D * (i ? 0.75 : 1),
          t = (i ? b : d) * 6.2832,
          P = j => [x + Math.cos(t + j * 2.1) * k, y + Math.sin(t + j * 2.1) * k, z + (j - 1) * 0.09];
        f.tri(P(0), P(1), P(2), m, L * (i ? 0.55 + 0.45 * a : 0.35 + 0.6 * d));
        n++;
      }
    }
  return n;
}
// Clipped hedge: a solid dark block with leaves over it, so it keeps its corners.
export function hedge(s, r, x0, y0, x1, y1, h) {
  r = r.fork();
  const hex = r.pick([0x3e5a2a, 0x46602e, 0x385430]),
    leaf = s.material({ type: 'leaf', c: srgb(hex), age: 0 }),
    w = x1 - x0,
    d = y1 - y0;
  s.box(x0 + 0.1, y0 + 0.1, 0, x1 - 0.1, y1 - 0.1, h - 0.1, leaf, 0.1);
  const e = 0.2,
    put = (x, y, z, sd) =>
      s.tri(
        [x + r.range(-e, e), y + r.range(-e, e), z + r.range(-e, e)],
        [x + r.range(-e, e), y + r.range(-e, e), z + r.range(-e, e)],
        [x + r.range(-e, e), y + r.range(-e, e), z + r.range(-e, e)],
        leaf,
        sd,
      );
  for (let i = 0, n = w * d * 22; i < n; i++) put(x0 + r() * w, y0 + r() * d, h - r() * 0.12, r.range(0.45, 1));
  for (let i = 0, n = (w + d) * h * 18; i < n; i++) {
    const t = r() * 2 * (w + d),
      z = r() * h,
      p =
        t < w
          ? [x0 + t, y0]
          : t < w + d
            ? [x1, y0 + t - w]
            : t < 2 * w + d
              ? [x0 + t - w - d, y1]
              : [x0, y0 + t - 2 * w - d];
    put(p[0], p[1], z, r.range(0.15, 0.8));
  }
}
