// What a wall gathers between its windows: rainwater pipes, streaks below the sills, corner stones, and on the big
// empty ends of shops and rows the ghosts of painted signs, windows bricked up, the line of a roof that has gone, a
// neighbour's soot. Two triangles each.
// marks() is called from clothe() in weather.mjs for the walls a kit lists in st.walls, or in st.marked if nothing
// should grow on them. It throws dice of its own and touches no roof.
import { mark } from './panes.mjs';
import { SIGNS, anySign } from './signs.mjs';
import { cos, hypot, sin } from '../core/sums.mjs';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const near = (s, i, F) => {
  let d = 0,
    u = 0,
    v = 0;
  const o = F.at(0, 0, 0),
    e = F.at(1, 0, 0),
    T = [e[0] - o[0], e[1] - o[1]];
  for (let c = 0; c < 9; c += 3) {
    const x = s.pos[i * 9 + c] - s.t.x - o[0],
      y = s.pos[i * 9 + c + 1] - s.t.y - o[1];
    d = Math.max(d, Math.abs(x * F.n[0] + y * F.n[1]));
    u += (x * T[0] + y * T[1]) / 3;
    v += (s.pos[i * 9 + c + 2] - s.t.z) / 3;
  }
  return d < 0.07 && u > -0.1 && u < F.W + 0.1 ? [u, v] : null;
};
// The sign on a works' own wall: across the widest clear stretch of brick, stone or render that the usual camera sees.
// The wall is looked at as it stands, every window, pier and pipe before it. turn: which way the kit's x axis points.
export function worksSign(s, n, turn) {
  const L = SIGNS[n]?.lines;
  if (!L) return false;
  const P = s.pos,
    C = cos(turn),
    N = sin(turn),
    eye = [0.383 * C - 0.924 * N, -0.383 * N - 0.924 * C],
    planes = new Map(),
    wallish = m =>
      (m.type === 'brick' || m.type === 'stone' || (m.type === 'plain' && m.skin === 2)) && !m.plant && !(m.skin > 7);
  for (let i = 0; i < s.n; i++) {
    const o = i * 9;
    if (!wallish(s.mats[s.mat[i]])) continue;
    const u = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]],
      v = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]],
      x = u[1] * v[2] - u[2] * v[1],
      y = u[2] * v[0] - u[0] * v[2],
      z = u[0] * v[1] - u[1] * v[0],
      l = hypot(x, y, z);
    if (l < 0.4 || Math.abs(z) > 0.02 * l) continue;
    const a = x / l,
      b = y / l,
      see = a * eye[0] + b * eye[1];
    if (see < 0.3) continue;
    const d = P[o] * a + P[o + 1] * b,
      key = [a, b, d].map(q => Math.round(q * 40)).join(),
      q = planes.get(key) || { a, b, d, see, area: 0, mat: new Map() };
    q.area += l / 2;
    q.mat.set(s.mat[i], (q.mat.get(s.mat[i]) || 0) + l);
    planes.set(key, q);
  }
  const long = Math.max(...L.map(t => t.length)),
    E = 0.25,
    found = [];
  let best = null;
  // Can the usual camera see this spot, or does a roof, a stack or another wing stand before it?
  const up = [eye[0] * 0.74, eye[1] * 0.74, 0.67],
    open = ([x, y, z]) => {
      for (let i = 0; i < s.n; i++) {
        const o = i * 9,
          ax = P[o + 3] - P[o],
          ay = P[o + 4] - P[o + 1],
          az = P[o + 5] - P[o + 2],
          bx = P[o + 6] - P[o],
          by = P[o + 7] - P[o + 1],
          bz = P[o + 8] - P[o + 2],
          px = up[1] * bz - up[2] * by,
          py = up[2] * bx - up[0] * bz,
          pz = up[0] * by - up[1] * bx,
          det = ax * px + ay * py + az * pz;
        if (Math.abs(det) < 1e-9) continue;
        const sx = x - P[o],
          sy = y - P[o + 1],
          sz = z - P[o + 2],
          f = (sx * px + sy * py + sz * pz) / det;
        if (f < 0 || f > 1) continue;
        const qx = sy * az - sz * ay,
          qy = sz * ax - sx * az,
          qz = sx * ay - sy * ax,
          g = (up[0] * qx + up[1] * qy + up[2] * qz) / det;
        if (g < 0 || f + g > 1) continue;
        if ((bx * qx + by * qy + bz * qz) / det > 0.05) return false;
      }
      return true;
    };
  for (const q of [...planes.values()].sort((p, r) => r.area * r.see - p.area * p.see).slice(0, 24)) {
    best = null;
    const T = [-q.b, q.a],
      wall = [...q.mat].sort((p, r) => r[1] - p[1])[0][0],
      tris = [];
    let u0 = 1e9,
      u1 = -1e9,
      v1 = 0;
    for (let i = 0; i < s.n; i++) {
      const t = [0, 3, 6].map(k => {
        const o = i * 9 + k;
        return [P[o] * T[0] + P[o + 1] * T[1], P[o + 2], P[o] * q.a + P[o + 1] * q.b - q.d];
      });
      if (t.every(p => p[2] < -0.05) || t.some(p => p[2] > 4)) continue;
      const own = s.mats[s.mat[i]].type === s.mats[wall].type && t.every(p => Math.abs(p[2]) < 0.03);
      tris.push([t, own]);
      if (own)
        for (const p of t) {
          u0 = Math.min(u0, p[0]);
          u1 = Math.max(u1, p[0]);
          v1 = Math.max(v1, p[1]);
        }
    }
    const W = Math.floor((u1 - u0) / E),
      H = Math.floor(v1 / E);
    if (W < 12 || H < 6 || W * H > 4e4) continue;
    const far = new Float32Array(W * H).fill(-9),
      ok = new Uint8Array(W * H);
    for (const [[a, b, c], own] of tris) {
      const D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(D) < 1e-5) continue;
      for (
        let j = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) / E - 0.5));
        j < Math.min(H, Math.max(a[1], b[1], c[1]) / E + 0.5);
        j++
      )
        for (
          let i = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - u0) / E - 0.5));
          i < Math.min(W, (Math.max(a[0], b[0], c[0]) - u0) / E + 0.5);
          i++
        ) {
          const x = u0 + (i + 0.5) * E,
            y = (j + 0.5) * E,
            f = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D,
            g = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D;
          if (f < -0.01 || g < -0.01 || f + g > 1.01) continue;
          const d = a[2] + f * (b[2] - a[2]) + g * (c[2] - a[2]),
            k = j * W + i;
          if (d > far[k] - 0.001) {
            ok[k] = own && d < 0.03 ? 1 : d > far[k] + 0.001 ? 0 : ok[k];
            far[k] = Math.max(far[k], d);
          }
        }
    }
    const sum = new Int32Array((W + 1) * (H + 1));
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++)
        sum[(j + 1) * (W + 1) + i + 1] =
          ok[j * W + i] + sum[j * (W + 1) + i + 1] + sum[(j + 1) * (W + 1) + i] - sum[j * (W + 1) + i];
    const full = (i, j, w, h) =>
      sum[(j + h) * (W + 1) + i + w] - sum[j * (W + 1) + i + w] - sum[(j + h) * (W + 1) + i] + sum[j * (W + 1) + i] ===
      w * h;
    for (const k of [1, 0.8, 0.64])
      for (let w = Math.min(W - 2, 52); w >= 12; w -= 2) {
        const wide = w * E - 0.5,
          tall = (Math.min(1.5, (wide - 0.5) / long / 0.8) * k * L.length) / 0.72 + 0.4,
          h = Math.ceil((tall + 0.5) / E),
          score = wide * tall * (0.4 + q.see);
        if (h >= H || (best && score <= best.score)) continue;
        let at = null;
        for (let j = 5; j + h <= H; j++)
          for (let i = 0; i + w <= W; i++)
            if (full(i, j, w, h)) {
              const off = Math.abs(i + w / 2 - W / 2) / W - (j / H) * 0.5;
              if (!at || off < at[2]) at = [i, j, off];
            }
        if (at) {
          best = { score, q, T, wall, u: u0 + at[0] * E + 0.25, v: at[1] * E + 0.25, wide, tall };
          break;
        }
      }
    if (best) found.push(best);
  }
  best =
    found
      .sort((p, r) => r.score - p.score)
      .find(({ q, T, u, v, wide, tall }) => {
        let n = 0;
        for (const a of [0.1, 0.5, 0.9])
          for (const b of [0.15, 0.85]) {
            const x = u + wide * a,
              d = q.d + 0.06;
            if (open([T[0] * x + q.a * d, T[1] * x + q.b * d, v + tall * b])) n++;
          }
        return n > 4;
      }) || null;
  if (!best) return false;
  const { q, T, wall } = best,
    F = { at: (u, v, d) => [T[0] * u + q.a * (q.d + d), T[1] * u + q.b * (q.d + d), v] };
  mark(
    s,
    { at: F.at, quad: (a, b, c, d, m, sd) => s.quad(F.at(...a), F.at(...b), F.at(...c), F.at(...d), m, sd) },
    wall,
    'sign',
    best.u,
    best.u + best.wide,
    best.v,
    best.v + best.tall,
    0.016,
    { sign: n, eaves: 0 },
  );
  return best;
}
export function marks(s, n0, to, st, T, m0, sidesOf, openings, walls, shown) {
  const masses = s.masses.slice(m0),
    old = st.old ?? 0,
    twins = new Map();
  let signed = 0;
  const piped = [];
  const eaved = m => {
    let k = twins.get(m);
    if (k === undefined) {
      const { org, ...o } = s.mats[m];
      k = s.mats.push({ org, ...o, eaves: 1 }) - 1;
      twins.set(m, k);
    }
    return k;
  };
  for (const [w, q] of walls.entries())
    for (const F of sidesOf(q).sort((a, b) => shown(b.i) - shown(a.i))) {
      const seen = shown(F.i) > 0.25; // the sides the usual camera sees are served first, and more freely
      // The wall's own material on this side, and shade under the eaves where there are any.
      let wall = -1,
        most = 0;
      for (let i = n0; i < to; i++) {
        const k = s.mat[i],
          m = s.mats[k];
        if (
          m.type === 'glass' ||
          m.hole ||
          !(m.part === 'wall' || ['brick', 'stone', 'clap'].includes(m.type)) ||
          m.skin > 4
        )
          continue;
        const at = near(s, i, F);
        if (!at || at[1] > q.z + (F.end ? 9 : 0.3)) continue;
        const p = s.pos,
          a = i * 9,
          area = hypot(
            (p[a + 4] - p[a + 1]) * (p[a + 8] - p[a + 2]) - (p[a + 5] - p[a + 2]) * (p[a + 7] - p[a + 1]),
            (p[a + 5] - p[a + 2]) * (p[a + 6] - p[a]) - (p[a + 3] - p[a]) * (p[a + 8] - p[a + 2]),
          );
        if (!F.end && q.z > 1.9) s.mat[i] = eaved(k);
        if (area > most) {
          most = area;
          wall = s.mat[i];
        }
      }
      if (wall < 0 || most < 1.2 || F.W < 2.4 || q.z < 1.9) continue;
      const type = s.mats[wall].type,
        H = openings(s, n0, to, F, q),
        key = `${q.key ?? w}/${F.i}`,
        face = { at: F.at, quad: (a, b, c, d, m, sd) => s.quad(F.at(...a), F.at(...b), F.at(...c), F.at(...d), m, sd) },
        is = (n, p) => T.odds(n, key) < p,
        r = T.dice('marks', key),
        foot = q.foot ?? 0.32;
      const covered = (u, v) => {
        const p = F.at(u, v, 0.3),
          [X, Y] = s.xf(p[0], p[1], 0);
        return masses.some(
          m => X > m[0] && X < m[3] && Y > m[1] && Y < m[4] && v + s.t.z > m[2] - 0.1 && v + s.t.z < m[5] + 0.1,
        );
      };
      const taken = [],
        free = (u0, u1, v0, v1, pad = 0.18) => {
          if (u0 < 0.06 || u1 > F.W - 0.06 || v0 < 0 || v1 > F.top(u0) - 0.1 || v1 > F.top(u1) - 0.1) return false;
          if ([...H, ...taken].some(o => u1 > o[0] - pad && u0 < o[1] + pad && v1 > o[2] - pad && v0 < o[3] + pad))
            return false;
          for (const a of [0, 0.25, 0.5, 0.75, 1])
            for (const b of [0, 0.5, 1]) if (covered(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b)) return false;
          return true;
        };
      const put = (what, u0, u1, v0, v1, d, o) => {
        mark(s, face, wall, what, u0, u1, v0, v1, d, o);
      };
      if (type === 'stone' && is('corners', 0.62) && !['church', 'farmhouse'].includes(q.kit))
        for (const e of [0, 1]) {
          const u0 = e ? F.W - 0.52 : 0;
          if (!covered(u0 + 0.26, q.z * 0.5) && !H.some(o => o[1] > u0 - 0.05 && o[0] < u0 + 0.57))
            put(e ? 'cornerR' : 'corner', u0, u0 + 0.52, foot, F.top(e ? F.W : 0) - 0.03, 0.01);
        }
      if (type !== 'brick' && type !== 'clap')
        for (const o of H) {
          const v1 = o[2] - 0.12,
            h = Math.min(1.15, v1 - foot - 0.05);
          if (
            o[2] < 0.5 ||
            h < 0.3 ||
            covered((o[0] + o[1]) / 2, v1 - h / 2) ||
            H.some(p => p !== o && p[1] > o[0] && p[0] < o[1] && p[3] > v1 - h && p[3] < o[2])
          )
            continue;
          put('sill', o[0] - 0.14, o[1] + 0.14, v1 - h, v1, 0.012);
        }
      // Pipes come down from a gutter near a corner. An end that is all wall has one now and then.
      if (F.W > 3 && is('pipe', F.end ? 0.28 : 0.72))
        for (const u of ['terrace', 'shop'].includes(q.kit)
          ? [
              F.i < 2 ? F.W - 0.5 : 0.12,
            ] /* at the same end of every house in a row, or two would come down side by side where they meet */
          : is('pipe side', 0.5)
            ? [0.12, F.W - 0.5]
            : [F.W - 0.5, 0.12]) {
          const at = F.at(u + 0.19, 0, 0);
          if (
            piped.some(p => hypot(p[0] - at[0], p[1] - at[1]) < 3) ||
            !free(u, u + 0.38, 0.02, F.top(u + 0.19) - 0.14, 0.02)
          )
            continue;
          piped.push(at);
          put('pipe', u, u + 0.38, 0.02, F.top(u + 0.19) - (F.end ? 0.3 : 0.06), 0.02);
          taken.push([u, u + 0.38, 0, q.z]);
          break;
        }
      if (type === 'clap' || q.kit === 'church') continue;
      const tall = F.top(F.W / 2),
        big = q.kit === 'shop' || q.kit === 'inn';
      let left = F.W > 6 && F.end ? 2 : 1;
      const seek = (w, h, lo, hi, n = 14) => {
        for (let i = 0; i < n; i++) {
          const u = r.range(0.3, Math.max(0.31, F.W - w - 0.3)),
            v = r.range(lo, Math.max(lo, hi - h));
          if (free(u, u + w, v, v + h)) return [u, u + w, v, v + h];
        }
        return null;
      };
      if (
        F.i !== 0 &&
        big &&
        !signed &&
        F.W > 4.6 &&
        !st.hemmed?.includes(F.i) &&
        is('sign', seen ? (F.end ? 0.95 : 0.3) : 0.1) &&
        old > 0.1
      ) {
        const n = st.sign ?? anySign(q.trade ?? q.kit, T.odds('which sign')),
          L = SIGNS[n]?.lines,
          k = r.range(0.56, 0.78),
          long = L && Math.max(...L.map(t => t.length));
        if (L)
          for (const g of [1, 0.84, 0.7, 0.56]) {
            const w = Math.min(6.4, F.W * k) * g,
              h = (Math.min(0.95, (w - 0.5) / long / 0.8) * L.length) / 0.72 + 0.4,
              u = (F.W - w) / 2 + r.range(-0.4, 0.4),
              v = Math.max(1.7, q.z * r.range(0.42, 0.62));
            if (free(u, u + w, v, v + h)) {
              put('sign', u, u + w, v, v + h, 0.014, { sign: n });
              taken.push([u, u + w, v, v + h]);
              left--;
              signed = 1;
              break;
            }
          }
      }
      if (
        F.i !== 0 &&
        F.end &&
        left &&
        F.W > 5 &&
        old > 0.15 &&
        is('roofline', (big ? 0.3 : 0.16) * (seen ? 1.5 : 0.6))
      ) {
        const w = r.range(2.6, Math.min(4.6, F.W * 0.6)),
          h = w * r.range(0.32, 0.5),
          a = r.chance(0.5) ? 0.1 : F.W - w - 0.1,
          v = r.range(1.7, 2.3);
        if (free(a, a + w, v, v + h, 0.05)) {
          put('roofline', a, a + w, Math.max(0.35, v - 1.4), v + h, 0.013);
          taken.push([a, a + w, v - 1.4, v + h]);
          left--;
        }
      }
      if (left && old > 0.12 && is('bricked', F.end ? (seen ? 0.6 : 0.3) : 0.2)) {
        const a = seek(1.15, 1.75, 0.8, Math.min(q.z, 5.6));
        if (a) {
          put('bricked', ...a, 0.016);
          taken.push(a);
          left--;
        }
      }
      if (F.end && (st.town ?? 0.4) > 0.25 && is('soot', 0.3) && tall > 4) {
        const a = seek(1.7, Math.min(3.2, tall * 0.5), tall * 0.3, tall + 1, 20);
        if (a) put('soot', ...a, 0.018);
      }
    }
}
