// CPU tracer: BVH over triangles, one sun ray, one sky ray with a single bounce, lamps as a separate layer.
// Runs as main module helper and as its own worker.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { shade, fbm } from './shade.mjs';
import os from 'node:os';

const share = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT));
export function buildBVH(s) {
  const n = s.n,
    P = s.pos,
    cen = new Float32Array(n * 3),
    lo = new Float32Array(n * 3),
    hi = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    for (let a = 0; a < 3; a++) {
      const x = P[i * 9 + a],
        y = P[i * 9 + 3 + a],
        z = P[i * 9 + 6 + a];
      const l = Math.min(x, y, z),
        h = Math.max(x, y, z);
      lo[i * 3 + a] = l;
      hi[i * 3 + a] = h;
      cen[i * 3 + a] = (l + h) / 2;
    }
  const idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  const N = share(Float32Array, Math.max(16, n * 2 * 8)),
    I = new Int32Array(N.buffer);
  let nn = 1;
  const st = [[0, 0, n]];
  const B = 12;
  const cnt = new Int32Array(B),
    bl = new Float64Array(B * 3),
    bh = new Float64Array(B * 3);
  while (st.length) {
    const [ni, a, b] = st.pop(),
      o = ni * 8;
    const mn = [1e9, 1e9, 1e9],
      mx = [-1e9, -1e9, -1e9],
      cl = [1e9, 1e9, 1e9],
      ch = [-1e9, -1e9, -1e9];
    for (let k = a; k < b; k++) {
      const t = idx[k] * 3;
      for (let x = 0; x < 3; x++) {
        mn[x] = Math.min(mn[x], lo[t + x]);
        mx[x] = Math.max(mx[x], hi[t + x]);
        cl[x] = Math.min(cl[x], cen[t + x]);
        ch[x] = Math.max(ch[x], cen[t + x]);
      }
    }
    for (let x = 0; x < 3; x++) {
      N[o + x] = mn[x] - 1e-4;
      N[o + 4 + x] = mx[x] + 1e-4;
    }
    const leaf = () => {
      I[o + 3] = a;
      I[o + 7] = b - a;
    };
    if (b - a <= 3) {
      leaf();
      continue;
    }
    let best = Infinity,
      bx = -1,
      bs = 0;
    for (let x = 0; x < 3; x++) {
      const w = ch[x] - cl[x];
      if (w < 1e-5) continue;
      cnt.fill(0);
      bl.fill(1e9);
      bh.fill(-1e9);
      for (let k = a; k < b; k++) {
        const t = idx[k] * 3,
          q = Math.min(B - 1, (((cen[t + x] - cl[x]) / w) * B) | 0);
        cnt[q]++;
        for (let y = 0; y < 3; y++) {
          if (lo[t + y] < bl[q * 3 + y]) bl[q * 3 + y] = lo[t + y];
          if (hi[t + y] > bh[q * 3 + y]) bh[q * 3 + y] = hi[t + y];
        }
      }
      const R = new Float64Array(B);
      let L = [1e9, 1e9, 1e9],
        H = [-1e9, -1e9, -1e9],
        c = 0;
      const area = () => {
        const p = H[0] - L[0],
          q = H[1] - L[1],
          r = H[2] - L[2];
        return c ? p * q + q * r + r * p : 0;
      };
      const add = q => {
        c += cnt[q];
        for (let y = 0; y < 3; y++) {
          L[y] = Math.min(L[y], bl[q * 3 + y]);
          H[y] = Math.max(H[y], bh[q * 3 + y]);
        }
      };
      for (let q = B - 1; q > 0; q--) {
        add(q);
        R[q] = area() * c;
      }
      L = [1e9, 1e9, 1e9];
      H = [-1e9, -1e9, -1e9];
      c = 0;
      for (let q = 0; q < B - 1; q++) {
        add(q);
        const cost = area() * c + R[q + 1];
        if (c && c < b - a && cost < best) {
          best = cost;
          bx = x;
          bs = q;
        }
      }
    }
    let m;
    if (bx < 0) m = (a + b) >> 1;
    else {
      const w = ch[bx] - cl[bx];
      let i = a,
        j = b - 1;
      while (i <= j) {
        if (Math.min(B - 1, (((cen[idx[i] * 3 + bx] - cl[bx]) / w) * B) | 0) <= bs) i++;
        else {
          const t = idx[i];
          idx[i] = idx[j];
          idx[j] = t;
          j--;
        }
      }
      m = i;
      if (m === a || m === b) m = (a + b) >> 1;
    }
    const l = nn;
    nn += 2;
    I[o + 3] = l;
    I[o + 7] = 0;
    st.push([l, a, m], [l + 1, m, b]);
  }
  const T = share(Float32Array, n * 9),
    M = share(Uint16Array, n),
    S = share(Float32Array, n);
  for (let k = 0; k < n; k++) {
    const i = idx[k],
      q = i * 9;
    for (let a = 0; a < 3; a++) {
      T[k * 9 + a] = P[q + a];
      T[k * 9 + 3 + a] = P[q + 3 + a] - P[q + a];
      T[k * 9 + 6 + a] = P[q + 6 + a] - P[q + a];
    }
    M[k] = s.mat[i];
    S[k] = s.seed[i];
  }
  return { N, T, M, S, nodes: nn };
}

export * from './camera.mjs';
import { sunDir } from './camera.mjs';

// 0-2 sun, 3-5 sky+bounce, 6-8 lamps, 9-12 lit-window bands, 13 alpha, 14-16 albedo, 17-19 normal, 20 depth, 21 sky
// visibility, 22-24 glass reflection, 25 sun visibility
export const LAYERS = 26;
export const THREADS = +process.env.THREADS || Math.max(1, Math.min(6, os.cpus().length - 2));
export async function render(scene, view, cam, opts = {}) {
  const o = {
    ss: 3,
    sky: 2,
    tex: true,
    age: true,
    snow: 0,
    ao: true,
    sun: true,
    lamps: false,
    wild: 0,
    real: scene.mats.some(m => m.real),
    ...opts,
  };
  const t0 = performance.now(),
    bvh = (scene.bvh ||= buildBVH(scene)),
    t1 = performance.now();
  const out = share(Float32Array, view.w * view.h * LAYERS),
    row = share(Int32Array, 1);
  const data = {
    bvh,
    mats: scene.mats,
    lamps: o.lamps ? scene.lamps : [],
    view,
    cam,
    sun: sunDir(cam.rot),
    o,
    out,
    row,
  };
  await Promise.all(
    Array.from(
      { length: o.threads || THREADS },
      () =>
        new Promise((res, rej) => {
          const w = new Worker(new URL(import.meta.url), { workerData: data });
          w.on('error', rej);
          w.on('exit', c => (c ? rej(new Error('worker exit ' + c)) : res()));
        }),
    ),
  );
  return { buf: out, w: view.w, h: view.h, ms: { bvh: t1 - t0, trace: performance.now() - t1 }, tris: scene.n };
}

if (!isMainThread && workerData?.bvh) {
  const {
      bvh: { N, T, M, S },
      mats,
      lamps,
      view,
      cam,
      sun,
      o: O,
      out,
      row,
    } = workerData,
    I = new Int32Array(N.buffer),
    stk = new Int32Array(96);
  let hT = 0,
    hI = -1;
  const cast = (ox, oy, oz, dx, dy, dz, tmax, any) => {
    const ix = 1 / dx,
      iy = 1 / dy,
      iz = 1 / dz;
    let sp = 0,
      ni = 0;
    hT = tmax;
    hI = -1;
    for (;;) {
      const o = ni * 8,
        c = I[o + 7];
      if (c > 0) {
        const f = I[o + 3];
        for (let k = f; k < f + c; k++) {
          const q = k * 9,
            ax = T[q + 3],
            ay = T[q + 4],
            az = T[q + 5],
            bx = T[q + 6],
            by = T[q + 7],
            bz = T[q + 8];
          const px = dy * bz - dz * by,
            py = dz * bx - dx * bz,
            pz = dx * by - dy * bx,
            det = ax * px + ay * py + az * pz;
          if (det > -1e-12 && det < 1e-12) continue;
          const id = 1 / det,
            tx = ox - T[q],
            ty = oy - T[q + 1],
            tz = oz - T[q + 2],
            u = (tx * px + ty * py + tz * pz) * id;
          if (u < 0 || u > 1) continue;
          const qx = ty * az - tz * ay,
            qy = tz * ax - tx * az,
            qz = tx * ay - ty * ax,
            v = (dx * qx + dy * qy + dz * qz) * id;
          if (v < 0 || u + v > 1) continue;
          const t = (bx * qx + by * qy + bz * qz) * id;
          if (t > 1e-3 && t < hT) {
            hT = t;
            hI = k;
            if (any) return true;
          }
        }
      } else {
        const l = I[o + 3];
        let near = -1,
          far = -1,
          nt = 0,
          ft = 0;
        for (let k = 0; k < 2; k++) {
          const e = (l + k) * 8;
          let a = (N[e] - ox) * ix,
            b = (N[e + 4] - ox) * ix,
            t0 = a < b ? a : b,
            t1 = a < b ? b : a;
          a = (N[e + 1] - oy) * iy;
          b = (N[e + 5] - oy) * iy;
          t0 = Math.max(t0, a < b ? a : b);
          t1 = Math.min(t1, a < b ? b : a);
          a = (N[e + 2] - oz) * iz;
          b = (N[e + 6] - oz) * iz;
          t0 = Math.max(t0, a < b ? a : b);
          t1 = Math.min(t1, a < b ? b : a);
          if (t1 >= Math.max(t0, 0) && t0 < hT) {
            if (near < 0) {
              near = l + k;
              nt = t0;
            } else if (t0 < nt) {
              far = near;
              near = l + k;
            } else far = l + k;
          }
        }
        if (near >= 0) {
          if (far >= 0) stk[sp++] = far;
          ni = near;
          continue;
        }
      }
      if (!sp) break;
      ni = stk[--sp];
    }
    return hI >= 0;
  };
  let rs = 1;
  const rnd = () => {
    rs = (rs + 0x6d2b79f5) | 0;
    let t = Math.imul(rs ^ (rs >>> 15), 1 | rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const nrm = new Float64Array(3),
    normal = (k, dx, dy, dz) => {
      const q = k * 9;
      let x = T[q + 4] * T[q + 8] - T[q + 5] * T[q + 7],
        y = T[q + 5] * T[q + 6] - T[q + 3] * T[q + 8],
        z = T[q + 3] * T[q + 7] - T[q + 4] * T[q + 6];
      const l = (1 / Math.hypot(x, y, z)) * (x * dx + y * dy + z * dz > 0 ? -1 : 1);
      nrm[0] = x * l;
      nrm[1] = y * l;
      nrm[2] = z * l;
    };
  const [fx, fy, fz] = cam.fwd,
    R = cam.right,
    U = cam.up,
    ss = O.ss,
    A = new Float64Array(5),
    A2 = new Float64Array(5),
    SKY = [0.62, 0.72, 1.0],
    acc = new Float64Array(LAYERS);
  const FAR = 600;
  for (;;) {
    const y = Atomics.add(row, 0, 1);
    if (y >= view.h) break;
    rs = y * 7919 + 13;
    for (let x = 0; x < view.w; x++) {
      acc.fill(0);
      const pr = rnd(),
        pq = rnd();
      for (let s = 0; s < ss * ss; s++) {
        const u = view.u0 + (x + ((s % ss) + rnd()) / ss) / cam.ppm,
          v = view.v1 - (y + (Math.floor(s / ss) + rnd()) / ss) / cam.ppm;
        // u = p·right, v = p·up; start far back along the view ray.
        const ox = R[0] * u + U[0] * v - fx * FAR,
          oy = R[1] * u + U[1] * v - fy * FAR,
          oz = U[2] * v - fz * FAR;
        if (!cast(ox, oy, oz, fx, fy, fz, 1e9, false)) continue;
        const k = hI,
          t = hT,
          px = ox + fx * t,
          py = oy + fy * t,
          pz = oz + fz * t;
        normal(k, fx, fy, fz);
        const nx = nrm[0],
          ny = nrm[1],
          nz = nrm[2];
        const m = mats[M[k]];
        if (m.type === 'shadowcatch') continue;
        shade(m, px, py, pz, nx, ny, nz, S[k], O, A);
        const win = A[3],
          refl = A[4];
        const ex = px + nx * 0.004,
          ey = py + ny * 0.004,
          ez = pz + nz * 0.004;
        acc[13]++;
        let nl = nx * sun[0] + ny * sun[1] + nz * sun[2];
        if (m.type === 'leaf') nl = Math.abs(nl) * 0.5 + 0.32;
        let sv = 0;
        if (nl > 0) {
          sv = 1;
          if (
            O.sun &&
            cast(
              ex,
              ey,
              ez,
              sun[0] + (rnd() - 0.5) * 0.025,
              sun[1] + (rnd() - 0.5) * 0.025,
              sun[2] + (rnd() - 0.5) * 0.025,
              1e9,
              true,
            )
          )
            sv = 0;
        }
        let Sr = 0,
          Sg = 0,
          Sb = 0,
          Op = 0;
        const NS = O.ao ? O.sky : 1;
        for (let e = 0; e < NS; e++) {
          let sr = SKY[0],
            sg = SKY[1],
            sb = SKY[2],
            open = 1;
          if (O.ao) {
            const si = s * NS + e,
              a = 6.2831853 * ((si * 0.6180339887 + pr) % 1),
              q = (si + 0.5 + (pq - 0.5)) / (ss * ss * NS),
              w = Math.sqrt(q),
              h = Math.sqrt(1 - q);
            const tx = Math.abs(nz) < 0.9 ? -ny : 1,
              ty = Math.abs(nz) < 0.9 ? nx : 0,
              l = 1 / Math.hypot(tx, ty, Math.abs(nz) < 0.9 ? 0 : 0);
            let ax = tx * l,
              ay = ty * l,
              az = 0;
            const dn = ax * nx + ay * ny;
            ax -= dn * nx;
            ay -= dn * ny;
            az -= dn * nz;
            const al = 1 / Math.hypot(ax, ay, az);
            ax *= al;
            ay *= al;
            az *= al;
            const bx = ny * az - nz * ay,
              by = nz * ax - nx * az,
              bz = nx * ay - ny * ax,
              ca = Math.cos(a) * w,
              sa = Math.sin(a) * w;
            const dx = ax * ca + bx * sa + nx * h,
              dy = ay * ca + by * sa + ny * h,
              dz = az * ca + bz * sa + nz * h;
            if (cast(ex, ey, ez, dx, dy, dz, 1e9, false)) {
              const j = hI,
                tt = hT,
                qx = ex + dx * tt,
                qy = ey + dy * tt,
                qz = ez + dz * tt;
              normal(j, dx, dy, dz);
              const mx = nrm[0],
                my = nrm[1],
                mz = nrm[2];
              shade(mats[M[j]], qx, qy, qz, mx, my, mz, S[j], O, A2);
              const ml = mx * sun[0] + my * sun[1] + mz * sun[2];
              const lit =
                ml > 0 && !cast(qx + mx * 0.004, qy + my * 0.004, qz + mz * 0.004, sun[0], sun[1], sun[2], 1e9, true)
                  ? ml * 2.4
                  : 0;
              sr = A2[0] * (lit * 1.0 + 0.22);
              sg = A2[1] * (lit * 0.93 + 0.25);
              sb = A2[2] * (lit * 0.8 + 0.34);
              open = Math.min(1, tt / 9) * 0.8;
            } else if (dz < 0) {
              sr = 0.2;
              sg = 0.19;
              sb = 0.2;
              open = 0.6;
            }
          } // below the horizon: ground light
          Sr += sr / NS;
          Sg += sg / NS;
          Sb += sb / NS;
          Op += open / NS;
        }
        const sr = Sr,
          sg = Sg,
          sb = Sb,
          open = Op;
        if (O.age && O.ao && m.type !== 'leaf') {
          const g = 1 - 0.38 * ((m.age ?? 0.35) + 0.9 * (m.old || 0)) * (1 - open);
          A[0] *= g;
          A[1] *= g;
          A[2] *= g;
        } // grime gathers where the sky is hidden
        const nlv = nl > 0 ? nl * sv : 0;
        for (let c = 0; c < 3; c++) {
          acc[c] += A[c] * nlv;
          acc[14 + c] += A[c];
        }
        acc[3] += A[0] * sr;
        acc[4] += A[1] * sg;
        acc[5] += A[2] * sb;
        if (win && refl > 0) {
          const d = 2 * (fx * nx + fy * ny + fz * nz),
            rx = fx - d * nx,
            ry = fy - d * ny,
            rz = fz - d * nz,
            F = refl + (1 - refl) * Math.pow(1 - Math.abs(d / 2), 4) * 0.6;
          let q = 1;
          if (O.ao && cast(ex, ey, ez, rx, ry, rz, 1e9, false)) q = 0.3;
          else {
            const el = pz * 0.012 + fbm((px + py) * 0.05, pz * 0.045, 3) * 0.9;
            q = 0.42 + el;
          }
          acc[22] += F * q * 0.5;
          acc[23] += F * q * 0.68;
          acc[24] += F * q * 0.92;
        }
        if (win) {
          const b = Math.min(3, Math.floor((S[k] / (m.occ || 1)) * 4));
          acc[9 + b]++;
        }
        if (m.type === 'lit') acc[9]++;
        acc[17] += nx;
        acc[18] += ny;
        acc[19] += nz;
        acc[20] += t - FAR;
        acc[21] += open;
        acc[25] += sv;
        for (const L of lamps) {
          const lx = L.p[0] - px,
            ly = L.p[1] - py,
            lz = L.p[2] - pz,
            d2 = lx * lx + ly * ly + lz * lz;
          if (d2 > L.range * L.range) continue;
          const d = Math.sqrt(d2),
            c = (lx * nx + ly * ny + lz * nz) / d;
          if (c <= 0) continue;
          if (cast(ex, ey, ez, lx / d, ly / d, lz / d, d - 0.35, true)) continue;
          const f = ((L.power * c) / (1.5 + d2)) * (1 - d2 / (L.range * L.range));
          acc[6] += A[0] * L.color[0] * f;
          acc[7] += A[1] * L.color[1] * f;
          acc[8] += A[2] * L.color[2] * f;
        }
      }
      const o = (y * view.w + x) * LAYERS,
        n = ss * ss;
      for (let c = 0; c < LAYERS; c++) out[o + c] = acc[c] / n;
    }
  }
  parentPort.close();
}
