// The ground of the region with a terrace cut or built up for every farm and cottage that stands out in the country,
// beyond the land drawn with a place. Browser-safe.
//   landOf(world) -> height(x, y)      whoever draws the country asks this instead of G.height: the baker round a
//   place, the country's worker, and what stands there
import * as G from './region.mjs';
import { fits } from '../core/room.mjs';
import { lookOf } from '../record.mjs';
import { farmPlan, TRODDEN } from '../kits/farm-plan.mjs';
import { cos, sin } from '../core/sums.mjs';
const C = 64,
  S = t => {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  };
export function landOf(world, skip) {
  const bins = new Map();
  for (const p of Object.values(world.plots || {})) {
    if (!p.far || p.gone != null || p.floor == null) continue;
    const X = p.poly.map(q => q[0]),
      Y = p.poly.map(q => q[1]),
      R = 26,
      b = { P: p.poly, F: p.floor - 0.1 };
    for (let i = Math.floor((Math.min(...X) - R) / C); i <= Math.floor((Math.max(...X) + R) / C); i++)
      for (let j = Math.floor((Math.min(...Y) - R) / C); j <= Math.floor((Math.max(...Y) + R) / C); j++) {
        const k = i * 4096 + j;
        (bins.get(k) || bins.set(k, []).get(k)).push(b);
      }
  }
  const away = (P, x, y) => {
    let d = 1e18,
      c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, ay] = P[j],
        [bx, by] = P[i],
        dx = bx - ax,
        dy = by - ay;
      let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const u = x - ax - dx * t,
        v = y - ay - dy * t;
      d = Math.min(d, u * u + v * v);
      if (by > y !== ay > y && x < ((ax - bx) * (y - by)) / (ay - by) + bx) c = !c;
    }
    return c ? 0 : Math.sqrt(d);
  };
  return (x, y) => {
    const z = G.height(x, y),
      L = bins.get(Math.floor(x / C) * 4096 + Math.floor(y / C));
    if (!L) return z;
    let w = 0,
      s = 0,
      most = 0;
    for (const b of L) {
      const k = S(1 - away(b.P, x, y) / 24);
      if (k > 0) {
        w += k;
        s += k * b.F;
        most = Math.max(most, k);
      }
    }
    return w ? z + (s / w - z) * most : z;
  };
}
// The trodden yards of the farms out there, as short broad strips the ground's painter takes for lanes: it knows no
// yards beyond a place's own land, and tall grass would stand in them. [{ pts, w, walk, surface, wear, cls, far }] in
// region metres.
export function yardStrips(world) {
  const o = [],
    w = 4.8;
  // The gardens of cottages: close grass, as beside a road, or meadow would stand in the beds. Next to nothing of it is
  // road: w is the bare part, walk what lies on either side.
  for (const b of Object.values(world.buildings || {})) {
    const p = world.plots?.[b.plot];
    if (b.gone != null || !p?.far || b.kit !== 'cottage') continue;
    const f = fits(b.kit, p.poly, p.street);
    if (!f) continue;
    const C = cos(f.a),
      N = sin(f.a),
      at = (x, y) => [f.at[0] + x * C - y * N, f.at[1] + x * N + y * C];
    for (let y = 1.8; y < f.D; y += 3.4)
      o.push({
        pts: [at(0.6, y), at(f.W / 2, y), at(f.W - 0.6, y)],
        w: 0.1,
        walk: 1.8,
        pave: 'verge',
        surface: 'earth',
        wear: 0.1,
        cls: 'lane',
        far: true,
        yard: true,
      });
  }
  for (const b of Object.values(world.buildings || {})) {
    const p = world.plots?.[b.plot];
    if (b.gone != null || !p?.far || (!(b.kit === 'farmyard' && lookOf(b)) && !TRODDEN[b.kit])) continue;
    const f = fits(b.kit, p.poly, p.street);
    if (!f) continue;
    const Y =
        b.kit === 'farmyard' ? farmPlan(lookOf(b).split('-')[0], b.seed, f.W, f.D).yard : TRODDEN[b.kit](f.W, f.D),
      C = cos(f.a),
      N = sin(f.a),
      at = (x, y) => [f.at[0] + x * C - y * N, f.at[1] + x * N + y * C],
      y1 = Math.max(...Y.map(q => q[1]));
    for (let y = w * 0.5; y < y1 - w * 0.3; y += w * 0.82) {
      const X = [];
      Y.forEach((a, i) => {
        const c = Y[(i + 1) % Y.length];
        if (a[1] > y !== c[1] > y) X.push(a[0] + ((c[0] - a[0]) * (y - a[1])) / (c[1] - a[1]));
      });
      X.sort((a, b) => a - b);
      for (let i = 1; i < X.length; i += 2) {
        const l = X[i - 1] + w * 0.42,
          r = X[i] - w * 0.42;
        if (r - l < 0.8) continue;
        o.push({
          pts: [at(l, y), at((l + r) / 2, y), at(r, y)],
          w,
          walk: 0,
          surface: 'earth',
          wear: 0.35,
          cls: 'lane',
          far: true,
          yard: true,
        });
      }
    }
  }
  return o;
}
