// A building that isn't there yet, as an architect would show it: the very model raise() makes, drawn in pencil and a
// thin wash, with what is behind hidden. Runs in a worker or in Node, without the graphics card.
//   sketch(s, { fwd, right, up }, k, from) -> { w, h, x, y, px }   s: the scene from raise(). k: pixels a metre. from:
//   the point of the model that x, y are counted from. px: RGBA
const SKIP = new Set([
    'leaf',
    'grass',
    'dirt',
    'soil',
    'earth',
    'ground',
    'none',
    'bark',
    'mud',
    'heap',
    'rough',
    'walk',
    'road',
    'macadam',
    'setts',
    'cobbles',
    'paviour',
    'flags',
    'planks',
    'cinder',
    'bleach',
    'water',
  ]),
  PAPER = [247, 239, 218],
  LEAD = [44, 37, 31],
  MOST = 1.1e6; // SKIP: ground, paving and garden, and what builders leave lying about. MOST: points in one drawing
// metres between the lines drawn for slates, bricks and boards
const COURSE = { shingle: 0.3, brick: 0.3, clap: 0.28, stone: 0.42, corr: 0.5 };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  tone = v => 255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2),
  grain = (x, y) => {
    const n = Math.imul((x * 374761393 + y * 668265263) | 0, 1274126177);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  };

export function sketch(s, { fwd, right, up }, k, from) {
  const P = s.pos,
    use = [];
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  const X = new Float32Array(s.n * 3),
    Y = new Float32Array(s.n * 3),
    Z = new Float32Array(s.n * 3);
  for (let i = 0; i < s.n; i++) {
    if (SKIP.has(s.mats[s.mat[i]].type)) continue;
    use.push(i);
    for (let c = 0; c < 3; c++) {
      const o = i * 9 + c * 3,
        p = [P[o] - from[0], P[o + 1] - from[1], P[o + 2] - from[2]],
        u = dot(p, right),
        v = -dot(p, up);
      X[i * 3 + c] = u;
      Y[i * 3 + c] = v;
      Z[i * 3 + c] = dot(p, fwd);
      x0 = Math.min(x0, u);
      x1 = Math.max(x1, u);
      y0 = Math.min(y0, v);
      y1 = Math.max(y1, v);
    }
  }
  if (!use.length) return null;
  let q = k * 2;
  q = Math.min(q, Math.sqrt((MOST * 4) / ((x1 - x0 + 1) * (y1 - y0 + 1))));
  const W = Math.ceil(((x1 - x0) * q) / 2 + 3) * 2,
    H = Math.ceil(((y1 - y0) * q) / 2 + 3) * 2,
    ox = 3 - x0 * q,
    oy = 3 - y0 * q; // twice as fine as it is shown, for soft edges
  const deep = new Float32Array(W * H).fill(1e9),
    who = new Int32Array(W * H).fill(-1),
    N = new Float32Array(s.n * 3),
    high = new Float32Array(W * H);
  for (const i of use) {
    const o = i * 9,
      a = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]],
      b = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]],
      n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      l = Math.hypot(...n) || 1,
      t = dot(n, fwd) > 0 ? -1 : 1;
    for (let c = 0; c < 3; c++) N[i * 3 + c] = (n[c] / l) * t;
    const [ax, bx, cx] = [0, 1, 2].map(c => X[i * 3 + c] * q + ox),
      [ay, by, cy] = [0, 1, 2].map(c => Y[i * 3 + c] * q + oy),
      area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) continue;
    for (
      let y = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
        Y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      y <= Y1;
      y++
    )
      for (
        let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
          X1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
        x <= X1;
        x++
      ) {
        const px = x + 0.5,
          py = y + 0.5,
          u = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area,
          v = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
        if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        const z = Z[i * 3] * (1 - u - v) + Z[i * 3 + 1] * u + Z[i * 3 + 2] * v,
          j = y * W + x;
        if (z < deep[j]) {
          deep[j] = z;
          who[j] = i;
          high[j] = P[o + 2] * (1 - u - v) + P[o + 5] * u + P[o + 8] * v;
        }
      }
  }
  // Wash, courses, hatching on the side away from the light, and a pencil line wherever one thing ends and another
  // begins
  const w = W / 2,
    h = H / 2,
    px = new Uint8ClampedArray(w * h * 4),
    sun = [-0.52, -0.46, 0.72],
    line = Math.max(1, Math.round(q / 9)),
    jump = Math.max(0.16, 3 / q),
    row = q * Math.hypot(up[2]);
  const ink = (j, x, y) => {
    const i = who[j];
    let best = 0;
    for (const [dx, dy] of line > 1
      ? [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ]
      : [
          [1, 0],
          [0, 1],
        ]) {
      const X = x + dx,
        Y = y + dy,
        o = X < 0 || Y < 0 || X >= W || Y >= H ? -1 : who[Y * W + X];
      if (o === i) continue;
      if (o < 0 || i < 0) return 1;
      const step = Math.abs(deep[Y * W + X] - deep[j]),
        bend = N[i * 3] * N[o * 3] + N[i * 3 + 1] * N[o * 3 + 1] + N[i * 3 + 2] * N[o * 3 + 2];
      if (step > jump) return 1;
      best = Math.max(best, bend < 0.86 ? 0.8 : s.mats[s.mat[i]].type !== s.mats[s.mat[o]].type ? 0.5 : 0);
    }
    return best;
  };
  const blot = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    return (
      (grain(i, j) * (1 - a) + grain(i + 1, j) * a) * (1 - b) +
      (grain(i, j + 1) * (1 - a) + grain(i + 1, j + 1) * a) * b
    );
  }; // a wash never dries even
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const pool = 0.86 + 0.17 * blot(x / 23, y / 17) + 0.09 * blot(x / 6, y / 7);
      let r = 0,
        g = 0,
        b = 0,
        A = 0;
      for (let v = 0; v < 2; v++)
        for (let u = 0; u < 2; u++) {
          const X = x * 2 + u,
            Y = y * 2 + v,
            j = Y * W + X,
            i = who[j],
            e = ink(j, X, Y);
          if (i < 0) {
            if (!e) continue;
            const a = 0.8;
            r += LEAD[0] * a;
            g += LEAD[1] * a;
            b += LEAD[2] * a;
            A += a;
            continue;
          }
          const m = s.mats[s.mat[i]],
            lit = Math.max(0, N[i * 3] * sun[0] + N[i * 3 + 1] * sun[1] + N[i * 3 + 2] * sun[2]),
            glass = m.type === 'glass',
            c = m.c || [0.4, 0.4, 0.4],
            mix = glass ? 0.72 : 0.44,
            shade = glass ? 0.8 : 0.7 + 0.36 * lit,
            G = grain(X >> 1, Y >> 1);
          let dark = e * (0.72 + 0.28 * G);
          const gap = COURSE[m.type];
          if (gap && row * gap > 3.6 && Math.abs(N[i * 3 + 2]) < 0.97) {
            const f = high[j] / gap,
              d = Math.abs(f - Math.round(f)) * gap * row;
            if (d < 0.8 && grain(X >> 4, Math.round(f)) > 0.25) dark = Math.max(dark, 0.26);
          }
          if (lit < 0.12 && !glass && (X + Y) % 11 < 2) dark = Math.max(dark, 0.2);
          const paint = o =>
              (PAPER[o] * (1 - mix) + (glass ? [58, 66, 72][o] : tone(c[o])) * mix) *
                shade *
                (0.95 + 0.1 * G) *
                pool *
                (1 - dark) +
              LEAD[o] * dark,
            a = Math.min(1, 0.8 + dark * 0.2);
          r += paint(0) * a;
          g += paint(1) * a;
          b += paint(2) * a;
          A += a;
        }
      if (A) {
        const o = (y * w + x) * 4;
        px[o] = r / A;
        px[o + 1] = g / A;
        px[o + 2] = b / A;
        px[o + 3] = (A / 4) * 255;
      }
    }
  return { w, h, x: -ox / 2, y: -oy / 2, k: q / 2, px };
}
