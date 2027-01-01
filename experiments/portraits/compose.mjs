// New people out of several photographs, as Galton laid portraits over each other in 1878: the head, hair and dress of
// one, the eyes, nose and mouth of another, brought to one light. And the same person older.
//   composed(body, donor, { keep, mouth })   older(s, aged, years)     both give a sitter any style can draw
import { G, area, at, blur, clamp, grey, make, map, mix, noise, share, step } from './image.mjs';
const CAST = '/experiments/prototype/out/portraits/cast/';
const W = 960,
  H = 1200;

// The same few places on every face, whichever way the points are listed
function places(m) {
  const by = (a, f) => a.reduce((p, q) => (f(q) < f(p) ? q : p)),
    mid = (a) => [a.reduce((s, q) => s + q[0], 0) / a.length, a.reduce((s, q) => s + q[1], 0) / a.length],
    box = (a) => [by(a, (q) => q[0]), by(a, (q) => -q[0]), by(a, (q) => q[1]), by(a, (q) => -q[1])],
    eyes = [m.leftEye, m.rightEye].sort((a, b) => mid(a)[0] - mid(b)[0]),
    brows = [m.leftBrow, m.rightBrow].sort((a, b) => mid(a)[0] - mid(b)[0]),
    c = m.contour[0][0] < m.contour.at(-1)[0] ? m.contour : [...m.contour].reverse();
  const nose = m.nose,
    base = mid([...nose].sort((a, b) => b[1] - a[1]).slice(0, 3));
  return {
    inner: [...eyes.flatMap((e) => [...box(e).slice(0, 2), mid(e)]), ...brows.flatMap((b) => box(b).slice(0, 2)), by(nose, (q) => q[0]), by(nose, (q) => -q[0]), base, m.crest[0], m.crest[Math.floor(m.crest.length / 2)], ...box(m.outerLips), mid(m.outerLips)],
    rim: c.filter((_, i) => i % 2 === 0),
    all: c,
    brows: brows.flat(),
    lips: m.outerLips,
  };
}
const mirror = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Array.isArray(v) ? v.map(([x, y]) => [W - x, y]) : v]));

// A bending of the plane that takes each point of one list to its fellow in the other, as a thin plate would bend
function bend(from, to) {
  const n = from.length,
    A = [...Array(n + 3)].map(() => new Float64Array(n + 5)),
    U = (a, b) => {
      const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
      return d < 1e-9 ? 0 : d * Math.log(d);
    };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) A[i][j] = U(from[i], from[j]) + (i === j ? 900 : 0);
    [1, from[i][0], from[i][1]].forEach((v, j) => ((A[i][n + j] = v), (A[n + j][i] = v)));
    A[i][n + 3] = to[i][0];
    A[i][n + 4] = to[i][1];
  }
  const N = n + 3;
  for (let i = 0; i < N; i++) {
    let p = i;
    for (let j = i + 1; j < N; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    [A[i], A[p]] = [A[p], A[i]];
    for (let j = 0; j < N; j++) {
      if (j === i) continue;
      const k = A[j][i] / A[i][i];
      if (k) for (let c = i; c < N + 2; c++) A[j][c] -= k * A[i][c];
    }
  }
  const w = A.map((r, i) => [r[N] / r[i], r[N + 1] / r[i]]);
  return (x, y) => {
    let a = w[n][0] + w[n + 1][0] * x + w[n + 2][0] * y,
      b = w[n][1] + w[n + 1][1] * x + w[n + 2][1] * y;
    for (let i = 0; i < n; i++) {
      const u = U([x, y], from[i]);
      a += w[i][0] * u;
      b += w[i][1] * u;
    }
    return [a, b];
  };
}
// Worked out on a coarse net and read off between, which is exact enough and a hundred times quicker
function net(f, s = 12) {
  const w = Math.ceil(W / s) + 2,
    h = Math.ceil(H / s) + 2,
    X = G(w, h),
    Y = G(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) [X.d[i], Y.d[i]] = f(x * s, y * s);
  return (x, y) => [at(X, x / s, y / s), at(Y, x / s, y / s)];
}
const faceOf = new Map();
export async function donor(key) {
  if (faceOf.has(key)) return faceOf.get(key);
  const raw = grey(await load(CAST + key + '/photo.png')),
    marks = await (await fetch(CAST + key + '/marks.json')).json(),
    f = area(W, H, [...marks.contour, [marks.contour.at(-1)[0], 330], [marks.contour[0][0], 330]], 6),
    lo = share(raw, 0.01, f),
    hi = share(raw, 0.97, f);
  const o = { key, marks, tone: map(raw, (v) => clamp(0.12 + ((v - lo) / (hi - lo)) * 0.8)), f };
  faceOf.set(key, o);
  return o;
}
const turned = (m) => {
  const p = places(m).inner;
  return p[12][0] - (p[2][0] + p[5][0]) / 2;
};
// keep: how much of the donor's own proportions stay. mouth: take mouth and chin too, or leave the body its own
export function composed(body, d, { keep = 0.6, mouth = true, name } = {}) {
  let marks = d.marks,
    src = d.tone;
  if (turned(marks) * turned(body.marks) < 0 && Math.abs(turned(marks) - turned(body.marks)) > 10) {
    marks = mirror(marks);
    src = make(W, H, (x, y) => d.tone.d[y * W + (W - 1 - x)]);
  }
  const A = places(marks),
    B = places(body.marks),
    want = B.inner.map((q, i) => [mix(q[0], A.inner[i][0], keep * 0.7), mix(q[1], A.inner[i][1], keep)]),
    to = net(bend([...want, ...B.rim, [200, 250], [760, 250], [480, 230]], [...A.inner, ...A.rim, [200, 250], [760, 250], [480, 230]]));
  const moved = make(W, H, (x, y) => at(src, ...to(x, y)));
  // Where the other face goes: inside the outline, from just over the brows to the chin, or to under the nose
  const c = [B.all.reduce((a, q) => a + q[0] / B.all.length, 0), 520],
    small = B.all.map(([x, y]) => [mix(c[0], x, 0.86), mix(c[1], y, y > 620 ? 0.9 : 0.86)]),
    top = Math.min(...want.slice(6, 10).map((q) => q[1])) - 46,
    upper = mouth ? small : small.filter((q) => q[1] < want[12][1] - 6),
    poly = mouth ? [...small, [small.at(-1)[0] - 30, top], [small[0][0] + 30, top]] : [...upper.filter((q) => q[0] < c[0]), [want[10][0] - 20, want[12][1] + 12], [want[11][0] + 20, want[12][1] + 12], ...upper.filter((q) => q[0] >= c[0]), [small.at(-1)[0] - 30, top], [small[0][0] + 30, top]],
    hard = area(W, H, poly, 9),
    m = map(hard, (v, i) => v * (1 - 0.95 * body.beard.d[i]) * (1 - 0.9 * body.hair.d[i]));
  // The same spread of light and dark as the body's own face
  const stat = (g) => {
      let a = 0,
        b = 0,
        n = 0;
      for (let i = 0; i < g.d.length; i += 7) if (m.d[i] > 0.5) ((a += g.d[i]), (b += g.d[i] ** 2), n++);
      a /= n;
      return [a, Math.sqrt(b / n - a * a)];
    },
    [ma, sa] = stat(moved),
    out = { ...body, key: body.key, name: name ?? body.name, bent: undefined };
  const lay = (base) => {
    const [mb, sb] = stat(base),
      k = clamp(sb / sa, 0.7, 1.35),
      g = map(moved, (v) => mb + (v - ma) * k),
      // What is wrong along the seam, spread softly over the inside
      ring = map(m, (v) => (v > 0.04 && v < 0.6 ? 1 : 0)),
      e = map(ring, (v, i) => v * (base.d[i] - g.d[i])),
      num = [18, 60, 150].map((r) => blur(e, r)),
      den = [18, 60, 150].map((r) => blur(ring, r));
    return map(base, (v, i) => {
      if (m.d[i] < 0.004) return v;
      let a = 0,
        b = 1e-6;
      for (let j = 0; j < 3; j++) {
        const q = [1, 0.12, 0.01][j];
        a += num[j].d[i] * q;
        b += den[j].d[i] * q;
      }
      return clamp(mix(v, g.d[i] + a / b, step(0, 1, m.d[i])));
    });
  };
  out.tone = lay(body.tone);
  out.full = lay(body.full);
  if (!mouth || body.wire) out.wire = body.wire;
  if (body.wire) out.full = map(out.full, (v, i) => mix(v, Math.min(v, 0.16), body.wire.d[i] * 0.85));
  if (body.wire) out.tone = map(out.tone, (v, i) => mix(v, Math.min(v, 0.3), body.wire.d[i] * 0.6));
  return out;
}

// The same face, older: it sags, lines come from somebody who has them, the hair goes grey and the lids come down
export function older(s, aged, years) {
  const t = clamp(years / 30, 0, 1.3),
    P = places(s.marks),
    I = P.inner,
    cx = I[12][0];
  // Sinking: eyelids, cheeks, mouth corners; the nose a little longer
  const sink = [
    ...[I[2], I[5]].map(([x, y]) => [x, y - 18, 60, 0, 5]),
    [I[0][0], I[0][1], 40, 0, 7], [I[4][0], I[4][1], 40, 0, 7],
    [I[15][0], I[15][1], 46, 3, 10], [I[16][0], I[16][1], 46, -3, 10],
    [cx, I[12][1], 60, 0, 8],
    [P.all[4][0] + 10, P.all[4][1], 80, -5, 12], [P.all[12]?.[0] - 10, P.all[12]?.[1], 80, 5, 12],
  ].filter((q) => q.every(Number.isFinite));
  const go = (g) =>
    make(W, H, (x, y) => {
      let a = x,
        b = y;
      for (const [X, Y, r, dx, dy] of sink) {
        const k = Math.exp(-((x - X) ** 2 + (y - Y) ** 2) / (r * r)) * t;
        a -= dx * k;
        b -= dy * k;
      }
      return at(g, a, b);
    });
  const o = { ...s, bent: undefined };
  // Lines from the old face: only what is finer than the features themselves
  let am = aged.marks,
    src = aged.tone;
  if (turned(am) * turned(s.marks) < 0) ((am = mirror(am)), (src = make(W, H, (x, y) => aged.tone.d[y * W + (W - 1 - x)])));
  const A = places(am),
    to = net(bend([...I, ...P.rim, [200, 250], [760, 250], [480, 230]], [...A.inner, ...A.rim, [200, 250], [760, 250], [480, 230]])),
    moved = make(W, H, (x, y) => at(src, ...to(x, y))),
    low = blur(moved, 15),
    near = (q, r) => (x, y) => Math.exp(-((x - q[0]) ** 2 + (y - q[1]) ** 2) / (r * r)),
    spare = [near(I[2], 30), near(I[5], 30), near(I[19], 50), near(I[12], 34)];
  const inside = area(W, H, [...P.all.map(([x, y]) => [mix(480, x, 0.93), mix(520, y, 0.95)]), [P.all.at(-1)[0] - 20, 345], [P.all[0][0] + 20, 345]], 16);
  for (const k of ['tone', 'full']) {
    const g = go(s[k]);
    o[k] = make(W, H, (x, y, i) => {
      let v = g.d[i];
      const q = inside.d[i] * (1 - Math.max(...spare.map((f) => f(x, y)))) * (1 - s.beard.d[i]) * (1 - s.hair.d[i]);
      v += clamp(moved.d[i] - low.d[i], -0.24, 0.12) * 1.15 * t * q;
      // Hollower under the cheekbones, duller skin
      v -= 0.05 * t * q * step(I[12][1] - 30, I[19][1], y);
      const h = Math.max(s.hair.d[i], s.beard.d[i]);
      if (h > 0.01) {
        const own = 0.44 + 0.62 * v + 0.1 * (noise(x / 5, y / 26, 3) - 0.5);
        v = mix(v, own, h * step(0.1, 1, t) * 0.95 * (0.7 + 0.6 * noise(x / 60, y / 60, 8)));
      }
      return clamp(v);
    });
  }
  const c = s.hairColour && [1, 3, 5].map((i) => parseInt(s.hairColour.slice(i, i + 2), 16));
  if (c) o.hairColour = '#' + c.map((v, i) => Math.round(mix(v, [172, 166, 156][i], step(0.1, 1, t))).toString(16).padStart(2, '0')).join('');
  return o;
}
