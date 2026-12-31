// Where people go in and out. A building's own triangles say where its walls, fences and doors are, so whatever the
// kits draw, nobody walks through it.
//   way(town, item, poly, street) -> { path: [[x, y], ...] from the street to the door, last point just inside the
//   wall, wide } in the place's own frame, or null
// Take a plan of the plot, a quarter of a metre to a cell: anything between knee and head height is in the way. Then
// the shortest free way from any door to the street.
const C = 0.25,
  LOW = 0.38;
const within = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};
export const corners = buf =>
  ArrayBuffer.isView(buf) ? new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength >> 2) : new Float32Array(buf);

// The plan of a plot: 1 where something stands. And everything that looks like a door: upright, some 2 m high, with its
// foot near the ground.
export function planOf(f, poly, { pad = 1.5, HIGH = 1.65 } = {}) {
  const X = poly.map(p => p[0]),
    Y = poly.map(p => p[1]),
    x0 = Math.min(...X) - pad,
    y0 = Math.min(...Y) - pad,
    nx = Math.ceil((Math.max(...X) + pad - x0) / C),
    ny = Math.ceil((Math.max(...Y) + pad - y0) / C),
    a = new Uint8Array(nx * ny),
    doors = [];
  const line = (ax, ay, bx, by) => {
    const l = Math.hypot(bx - ax, by - ay),
      n = Math.max(1, Math.ceil(l / (C * 0.7)));
    for (let i = 0; i <= n; i++) {
      const u = Math.floor((ax + ((bx - ax) * i) / n - x0) / C),
        v = Math.floor((ay + ((by - ay) * i) / n - y0) / C);
      if (u >= 0 && v >= 0 && u < nx && v < ny) a[v * nx + u] = 1;
    }
  };
  for (let i = 0; i < f.length; i += 15) {
    const z0 = f[i + 2],
      z1 = f[i + 7],
      z2 = f[i + 12],
      lo = Math.min(z0, z1, z2),
      hi = Math.max(z0, z1, z2);
    if (lo > HIGH || hi < LOW) continue;
    const ax = f[i],
      ay = f[i + 1],
      bx = f[i + 5],
      by = f[i + 6],
      cx = f[i + 10],
      cy = f[i + 11];
    if (hi - lo < 0.02) {
      if (Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) > 0.3) {
        line(ax, ay, bx, by);
        line(bx, by, cx, cy);
        line(cx, cy, ax, ay);
        line((ax + bx) / 2, (ay + by) / 2, cx, cy);
      }
      continue;
    }
    line(ax, ay, bx, by);
    line(bx, by, cx, cy);
    line(cx, cy, ax, ay);
    // Half of an upright rectangle that could be a door leaf. Its own width comes from the longest level side.
    if (lo < 0.75 && hi - lo > 1.75 && hi - lo < 4.2) {
      const l = Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - bx, cy - by), Math.hypot(ax - cx, ay - cy));
      if (l < 0.66 || l > 3.4) continue;
      const k = Math.hypot(bx - ax, by - ay) > 0.5 ? [ax, ay, bx, by] : [bx, by, cx, cy],
        u = [k[2] - k[0], k[3] - k[1]],
        m = Math.hypot(...u) || 1,
        area = Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
      if (area > 0.04 * m) continue; // not upright
      doors.push([(k[0] + k[2]) / 2, (k[1] + k[3]) / 2, -u[1] / m, u[0] / m, l]);
    }
  }
  return {
    x0,
    y0,
    nx,
    ny,
    a,
    doors,
    at: (x, y) => {
      const u = Math.floor((x - x0) / C),
        v = Math.floor((y - y0) / C);
      return u < 0 || v < 0 || u >= nx || v >= ny ? 0 : a[v * nx + u];
    },
  };
}
// Every cell too near something for a body r cells wide.
function fat({ nx, ny, a }, r) {
  const o = a.slice();
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      if (a[j * nx + i])
        for (let v = -r; v <= r; v++)
          for (let u = -r; u <= r; u++)
            if (i + u >= 0 && j + v >= 0 && i + u < nx && j + v < ny) o[(j + v) * nx + i + u] |= 2;
  return o;
}

export function way(item, poly, street, { body = 1 } = {}) {
  const f = corners(item.full),
    M = planOf(f, poly),
    { nx, ny, x0, y0 } = M,
    N = nx * ny;
  let best = null;
  // The street's edge of the plot is where the walk begins.
  const seeds = [],
    mid = [];
  poly.forEach((p, i) => {
    if (!street[i]) return;
    const q = poly[(i + 1) % poly.length],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    mid.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, l]);
    for (let s = 0.5; s < l - 0.4; s += C)
      seeds.push([p[0] + ((q[0] - p[0]) * s) / l + n[0] * 0.5, p[1] + ((q[1] - p[1]) * s) / l + n[1] * 0.5]);
  });
  if (!seeds.length) return null;
  // The neighbours' land is not ours to walk on: outside the plot only the strip along the street counts.
  const ours = (i, j) => {
    const x = x0 + (i + 0.5) * C,
      y = y0 + (j + 0.5) * C;
    return (
      within(poly, x, y) ||
      poly.some((p, k) => {
        if (!street[k]) return false;
        const q = poly[(k + 1) % poly.length],
          dx = q[0] - p[0],
          dy = q[1] - p[1],
          l = dx * dx + dy * dy,
          t = ((x - p[0]) * dx + (y - p[1]) * dy) / l;
        return t > 0 && t < 1 && Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t) < 1.3;
      })
    );
  };
  for (const r of [body, 0]) {
    const g = fat(M, r),
      from = new Int32Array(N).fill(-2),
      Q = new Int32Array(N);
    let n = 0;
    for (const [x, y] of seeds) {
      const k = Math.floor((y - y0) / C) * nx + Math.floor((x - x0) / C);
      if (k >= 0 && k < N && !g[k] && from[k] === -2) {
        from[k] = -1;
        Q[n++] = k;
      }
    }
    const far = new Float32Array(N);
    for (let h = 0; h < n; h++) {
      const k = Q[h],
        i = k % nx,
        j = (k / nx) | 0;
      for (let d = 0; d < 8; d++) {
        const u = i + DX[d],
          v = j + DY[d];
        if (u < 0 || v < 0 || u >= nx || v >= ny) continue;
        const q = v * nx + u;
        if (from[q] !== -2 || g[q] || (d > 3 && (g[j * nx + u] || g[v * nx + i])) || !ours(u, v)) {
          continue;
        }
        from[q] = k;
        far[q] = far[k] + (d > 3 ? 1.414 : 1);
        Q[n++] = q;
      }
    }
    for (const [x, y, a, b, l] of M.doors)
      for (const sg of [-1, 1])
        for (const out of [0.55, 0.8, 1.1]) {
          const X = x + a * sg * (out + r * C),
            Y = y + b * sg * (out + r * C),
            u = Math.floor((X - x0) / C),
            v = Math.floor((Y - y0) / C);
          if (u < 0 || v < 0 || u >= nx || v >= ny) continue;
          const k = v * nx + u;
          if (from[k] === -2 || !within(poly, X, Y)) continue;
          const score = far[k] * C + Math.abs(l - 1.1) * 2;
          if (!best || score < best.score) best = { score, k, x, y, a: a * sg, b: b * sg, from };
          break;
        }
    if (best) break;
  }
  if (!best) return straight(M, poly, mid);
  const P = [];
  for (let k = best.k; k >= 0; k = best.from[k]) P.push([x0 + ((k % nx) + 0.5) * C, y0 + (((k / nx) | 0) + 0.5) * C]);
  P.reverse();
  // Pull the string tight.
  const free = (p, q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
        n = Math.ceil(l / 0.1),
        e = 0.24;
      for (let i = 0; i <= n; i++) {
        const x = p[0] + ((q[0] - p[0]) * i) / n,
          y = p[1] + ((q[1] - p[1]) * i) / n;
        if (M.at(x - e, y - e) || M.at(x + e, y - e) || M.at(x - e, y + e) || M.at(x + e, y + e)) return false;
      }
      return true;
    },
    T = [P[0]];
  for (let i = 0; i < P.length - 1;) {
    let j = P.length - 1;
    while (j > i + 1 && !free(P[i], P[j])) j -= Math.max(1, (j - i) >> 2);
    T.push(P[j]);
    i = j;
  }
  T.push([best.x - best.a * 0.75, best.y - best.b * 0.75]);
  return { path: T, door: [best.x, best.y], facing: Math.atan2(best.b, best.a) };
}
// A way for a cart from the street through the gate to a clear spot in the yard, round in a ring there, and out again.
// Points in the place's frame, the one with .stop where it loads; null if there is no room.
// through: two ends of an arched way under a building. The arches are drawn as dark panels, and a cart that passes one
// is hidden by it.
export function yard(item, poly, street, through) {
  const M = planOf(corners(item.full), poly, { HIGH: 2.7 }),
    { nx, ny, x0, y0 } = M;
  if (through) {
    const [a, b] = through,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = x0 + (i + 0.5) * C - a[0],
          y = y0 + (j + 0.5) * C - a[1],
          t = x * u[0] + y * u[1];
        if (t > -1 && t < l + 1 && Math.abs(y * u[0] - x * u[1]) < 1.6) M.a[j * nx + i] = 0;
      }
  }
  const N = nx * ny,
    from = new Int32Array(N).fill(-2),
    far = new Float32Array(N),
    Q = new Int32Array(N),
    g = fat(M, 4);
  let n = 0;
  const inside = new Int8Array(N),
    ours = (i, j) => {
      const k = j * nx + i;
      if (!inside[k]) {
        const x = x0 + (i + 0.5) * C,
          y = y0 + (j + 0.5) * C;
        inside[k] = within(poly, x, y) ? 1 : -1;
      }
      return inside[k] > 0;
    };
  poly.forEach((p, i) => {
    if (!street[i]) return;
    const q = poly[(i + 1) % poly.length],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      m = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    for (let s = 1; s < l - 1; s += C) {
      const u = Math.floor((p[0] + ((q[0] - p[0]) * s) / l + m[0] * 0.4 - x0) / C),
        v = Math.floor((p[1] + ((q[1] - p[1]) * s) / l + m[1] * 0.4 - y0) / C),
        k = v * nx + u;
      if (u >= 0 && v >= 0 && u < nx && v < ny && !g[k] && from[k] === -2) {
        from[k] = -1;
        Q[n++] = k;
      }
    }
  });
  for (let h = 0; h < n; h++) {
    const k = Q[h],
      i = k % nx,
      j = (k / nx) | 0;
    for (let d = 0; d < 8; d++) {
      const u = i + DX[d],
        v = j + DY[d];
      if (u < 0 || v < 0 || u >= nx || v >= ny) continue;
      const q = v * nx + u;
      if (from[q] !== -2 || g[q] || !ours(u, v)) continue;
      from[q] = k;
      far[q] = far[k] + (d > 3 ? 1.414 : 1);
      Q[n++] = q;
    }
  }
  for (const [R, room] of [
    [3, 15],
    [2.4, 12],
    [1.9, 10],
    [1.6, 8],
  ]) {
    const wide = fat(M, room);
    let best = -1,
      bs = 1e9;
    for (let h = 0; h < n; h++) {
      const k = Q[h];
      if (wide[k] || far[k] < 34) continue;
      const s = Math.abs(far[k] - 62);
      if (s < bs) {
        bs = s;
        best = k;
      }
    }
    if (best < 0) continue;
    const P = [];
    for (let k = best; k >= 0; k = from[k]) P.push([x0 + ((k % nx) + 0.5) * C, y0 + (((k / nx) | 0) + 0.5) * C]);
    P.reverse();
    const free = (p, q) => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
          n = Math.ceil(l / 0.2);
        for (let i = 0; i <= n; i++) {
          const u = Math.floor((p[0] + ((q[0] - p[0]) * i) / n - x0) / C),
            v = Math.floor((p[1] + ((q[1] - p[1]) * i) / n - y0) / C);
          if (g[v * nx + u]) return false;
        }
        return true;
      },
      T = [P[0]];
    for (let i = 0; i < P.length - 1;) {
      let j = P.length - 1;
      while (j > i + 1 && !free(P[i], P[j])) j -= Math.max(1, (j - i) >> 2);
      T.push(P[j]);
      i = j;
    }
    const c = T.pop(),
      a = T.at(-1),
      t = Math.atan2(c[1] - a[1], c[0] - a[0]),
      back = T.slice().reverse(),
      ring = [];
    for (let i = 0; i <= 8; i++) {
      const w = t + Math.PI + 0.5 + (i / 8) * (6.283 - 1);
      ring.push(Object.assign([c[0] + Math.cos(w) * R, c[1] + Math.sin(w) * R], i === 5 ? { stop: true } : {}));
    }
    return [...T, ...ring, ...back];
  }
  return null;
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1],
  DY = [0, 0, 1, -1, 1, -1, 1, -1];
// No door to be found: straight in from the street until there is a wall, and through it.
function straight(M, poly, mid) {
  if (!mid.length) return null;
  const [x, y] = mid.sort((a, b) => b[2] - a[2])[0],
    X = poly.reduce((s, p) => s + p[0], 0) / poly.length,
    Y = poly.reduce((s, p) => s + p[1], 0) / poly.length,
    l = Math.hypot(X - x, Y - y) || 1,
    u = [(X - x) / l, (Y - y) / l];
  let d = 0.6;
  while (d < l && !M.at(x + u[0] * d, y + u[1] * d)) d += 0.2;
  return {
    path: [
      [x, y],
      [x + u[0] * (d + 0.9), y + u[1] * (d + 0.9)],
    ],
    door: [x + u[0] * d, y + u[1] * d],
    facing: Math.atan2(-u[1], -u[0]),
    rough: true,
  };
}
