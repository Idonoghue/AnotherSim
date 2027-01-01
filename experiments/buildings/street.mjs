// Whole blocks around crossings: lots packed along block faces, roads, trees, cars.
import { Scene, rng } from './core.mjs';
import { make, KITS, inDate } from './kits.mjs';
import * as P from './parts.mjs';
import { grown } from './plants.mjs';
import { srgb, fbm } from './shade.mjs';
import { hypot, pow } from '../prototype/core/sums.mjs';
export const BW = 92,
  BD = 58,
  RW = 13,
  SW = 3.2; // block width and depth, road, sidewalk
export const MIX = {
  downtown: [
    ['office', 3],
    ['walkup', 3],
    ['deco', 2],
    ['modern', 2],
    ['shops', 1],
    ['park', 0.6],
  ],
  mixed: [
    ['walkup', 5],
    ['rowhouses', 4],
    ['shops', 3],
    ['office', 0.8],
    ['parking', 0.7],
    ['park', 0.8],
  ],
  suburb: [
    ['house', 12],
    ['rowhouses', 0.8],
    ['park', 0.6],
  ],
  industry: [
    ['factory', 5],
    ['walkup', 1],
    ['parking', 1],
    ['shops', 1],
  ],
};
// st may be a state object or a function (x, y, rng) -> state, so decay can vary by place.
// tile: a patch that fits edge to edge with others. Ground is cut down the middle of the roads, and road markings are
// drawn whole on both sides of the cut.
export function city(s, seed, plan, st = {}, onLot, keep, tile) {
  const r = rng(seed),
    PX = BW + RW,
    PY = BD + RW,
    nx = plan[0].length,
    ny = plan.length,
    X0 = -RW,
    X1 = nx * PX,
    Y0 = -RW,
    Y1 = ny * PY;
  const stateAt = (x, y) => {
      const q = rng(Math.floor(x * 13 + y * 7919) + seed);
      return { occ: q.range(0.45, 1.3), ...(typeof st === 'function' ? st(x, y, q) : st) };
    },
    rc = rng(seed + 77);
  // Who still lives around here: share of lots within 60 m that are lived in, closer ones counting more. Lots are built
  // last, once this is known.
  const homes = [],
    todo = [],
    lived = (x, y) => {
      let a = 0,
        b = 0;
      for (const [u, v, on] of homes) {
        const w = Math.max(0, 1 - hypot(u - x, v - y) / 60);
        a += w * on;
        b += w;
      }
      return b ? a / b : 0;
    };
  if (tile) P.ground(s, X0 / 2, Y0 / 2, X1 + X0 / 2, Y1 + Y0 / 2, 'road', 0x504a4e, 0);
  else P.ground(s, X0 - 60, Y0 - 60, X1 + 60, Y1 + 60, 'road', 0x504a4e, 0);
  const yel = s.material({ type: 'plain', c: srgb(0xa88a34), age: 0.5 }),
    wh = s.material({ type: 'plain', c: srgb(0xa8a29a), age: 0.5 });
  const zebra = (px, py, h) => {
    for (let q = 0.8; q < RW - 0.8; q += 1.3)
      h
        ? s.quad(
            [px + q, py, 0.013],
            [px + q + 0.55, py, 0.013],
            [px + q + 0.55, py + 3, 0.013],
            [px + q, py + 3, 0.013],
            wh,
          )
        : s.quad(
            [px, py + q, 0.013],
            [px + 3, py + q, 0.013],
            [px + 3, py + q + 0.55, 0.013],
            [px, py + q + 0.55, 0.013],
            wh,
          );
  };
  if (tile) {
    for (let i = 0; i < nx; i++) for (const e of [1, BW - 4]) zebra(i * PX + e, ny * PY - RW, 0);
    for (let j = 0; j < ny; j++) for (const e of [1, BD - 4]) zebra(nx * PX - RW, j * PY + e, 1);
  }
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j < ny; j++) {
      const x = i * PX - RW / 2;
      for (const d of [-0.28, 0.14])
        s.quad(
          [x + d, j * PY + 3, 0.012],
          [x + d + 0.16, j * PY + 3, 0.012],
          [x + d + 0.16, j * PY + BD - 3, 0.012],
          [x + d, j * PY + BD - 3, 0.012],
          yel,
        );
    }
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i < nx; i++) {
      const y = j * PY - RW / 2;
      for (const d of [-0.28, 0.14])
        s.quad(
          [i * PX + 3, y + d, 0.012],
          [i * PX + BW - 3, y + d, 0.012],
          [i * PX + BW - 3, y + d + 0.16, 0.012],
          [i * PX + 3, y + d + 0.16, 0.012],
          yel,
        );
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x0 = i * PX,
        y0 = j * PY,
        kind = plan[ny - 1 - j][i],
        mix = MIX[kind];
      s.box(x0, y0, 0, x0 + BW, y0 + BD, 0.15, s.material({ type: 'walk', c: srgb(0xa89c9c), age: 0.4 }));
      for (const [px, py, h] of [
        [x0 + 1, y0 - RW, 0],
        [x0 + BW - 4, y0 - RW, 0],
        [x0 - RW, y0 + 1, 1],
        [x0 - RW, y0 + BD - 4, 1],
      ])
        zebra(px, py, h);
      const L = BW - SW * 2,
        D = (BD - SW * 2) / 2;
      for (const back of [0, 1]) {
        const lots = [];
        let left = L,
          last;
        while (left > 13) {
          const ok = mix.filter(m => KITS[m[0]][1] <= left + 3),
            other = ok.filter(m => !(m[0] === last && m[0] !== 'house' && r() < 0.5)),
            c = other.length ? other : ok;
          if (!c.length) break;
          let t = r() * c.reduce((a, b) => a + b[1], 0),
            k = c[0][0];
          for (const [q, w] of c) {
            t -= w;
            if (t <= 0) {
              k = q;
              break;
            }
          }
          const w = Math.min(left, KITS[k][1] * r.range(0.92, 1.12));
          lots.push([k, w]);
          left -= w;
          last = k;
        }
        const g = left / lots.length;
        let x = x0 + SW;
        lots.forEach(([k, w0], q) => {
          const w = w0 + g,
            sd = r.int(1, 99999),
            S = { ...stateAt(x + w / 2, y0 + BD / 2) };
          if (!inDate(k, S.built))
            k =
              mix
                .map(m => m[0])
                .filter(m => inDate(m, S.built))
                .sort((a, b) => Math.abs(KITS[a][1] - w) - Math.abs(KITS[b][1] - w))[0] ?? k;
          S.mid = q < lots.length - 1;
          S.first = q === 0;
          const cx = x + w / 2,
            cy = y0 + BD * (back ? 0.75 : 0.25);
          if (k !== 'park' && k !== 'parking' && !(S.built > S.year))
            homes.push([cx, cy, S.vac || S.empty > 1 ? 0 : 1]);
          if (keep && !keep(x + w / 2, y0 + (back ? BD * 0.75 : BD * 0.25))) {
            x += w;
            return;
          }
          back ? s.push(x + w, y0 + BD - SW, 0.15, 2) : s.push(x, y0 + SW, 0.15, 0);
          const t = s.t;
          todo.push(() => {
            const h = s.t;
            s.t = t;
            if (S.near === undefined && (S.vac || S.empty > 0 || S.age > 0.45)) S.near = lived(cx, cy);
            if (onLot) onLot(s, k, sd, S, w, D);
            else make(s, k, sd, S, w, D);
            s.t = h;
          });
          s.pop();
          x += w;
        });
      }
      if (onLot?.noProps || (keep && !keep(x0 + BW / 2, y0 + BD / 2, 45))) continue;
      const S = stateAt(x0, y0);
      S.cars ??= (S.year < 1912 ? 0 : 0.5) * lived(x0 + BW / 2, y0 + BD / 2);
      for (let x = x0 + 8; x < x0 + BW - 4; x += 25) {
        P.lampPost(s, x, y0 + 0.8, 0, -1);
        P.lampPost(s, x, y0 + BD - 0.8, 0, 1);
      }
      P.lampPost(s, x0 + 0.8, y0 + BD / 2, -1, 0);
      P.lampPost(s, x0 + BW - 0.8, y0 + BD / 2, 1, 0);
      // With a year set, each block was planted at one time with one kind. Some trees have died since: gaps and
      // saplings.
      const rs = rng(seed * 31 + i * 101 + j * 1009),
        kindOf = rs.pick(['vase', 'vase', 'round', 'round', 'column']),
        set = rs.range(1900, 1945),
        street = (x, y, d) => {
          const u = rs(),
            v = rs();
          if (!S.year) return P.tree(s, r, x, y, 0.72, S);
          if (u < 0.22 && S.year > set + 15) {
            r.fork();
            return;
          }
          const g = Math.max(0, Math.min(1, ((u < 0.36 ? S.year - 6 * v : set) - S.year) / -50));
          grown(s, r, x, y, 3 + (kindOf === 'column' ? 8 : 6.6) * pow(g, 0.7) * (0.85 + 0.3 * v), kindOf, {
            bare: S.bare,
            lean: [0, d],
          });
        };
      if (kind !== 'industry')
        for (let x = x0 + 14; x < x0 + BW - 8; x += r.range(7, 11)) {
          if (r.chance(0.8)) street(x, y0 + 1.7, -1);
          if (r.chance(0.7)) street(x + 3, y0 + BD - 1.7, 1);
        }
      for (let x = x0 + 9; x < x0 + BW - 9; x += 6) {
        const c = S.cars ?? 0.5;
        if (rc.chance(c)) P.car(s, rc, x, y0 - 1.4);
        if (rc.chance(c)) P.car(s, rc, x, y0 + BD + 1.4);
        if (rc.chance(c * 0.3)) {
          const d = rc.chance(0.5) ? 2.2 : -2.2;
          S.flow ? rc.fork() : P.car(s, rc, x, y0 - RW / 2 + d);
        }
      }
      /* flow: driving cars are drawn live, not baked */ for (let y = y0 + 9; y < y0 + BD - 9; y += 6.5)
        if (rc.chance((S.cars ?? 0.5) * 0.8)) P.car(s, rc, x0 + BW + 1.4, y, 1);
    }
  for (const f of todo) f();
  // Long after people leave, grass takes the streets, from cracks outward.
  const S0 = stateAt(0, 0);
  if (S0.streets) {
    const g = s.material({ type: 'grass', c: srgb(0x4c5e30), age: 0.4, dry: 0.3 });
    for (let x = X0; x < X1; x += 0.7)
      for (let y = Y0; y < Y1; y += 0.7) {
        if (keep && !keep(x, y, -20)) continue;
        const bx = ((x % PX) + PX) % PX,
          by = ((y % PY) + PY) % PY,
          road = bx > BW || by > BD;
        if (!road && bx > SW && bx < BW - SW && by > SW && by < BD - SW) continue;
        if (
          0.7 * fbm(x * 0.12, y * 0.12, 81) + 0.3 * fbm(x * 1.4, y * 1.4, 82) <
          (road ? 0.1 : 0.16) + 0.42 * S0.streets
        ) {
          const z = road ? 0.02 : 0.17;
          s.quad([x, y, z], [x + 0.7, y, z], [x + 0.7, y + 0.7, z], [x, y + 0.7, z], g);
        }
      }
  }
  return s;
}
export const window_ = (cam, x, y, w, h, z = 0) => {
  const u = x * cam.right[0] + y * cam.right[1],
    v = x * cam.up[0] + y * cam.up[1] + z * cam.up[2];
  return { u0: u - w / 2 / cam.ppm, v1: v + h / 2 / cam.ppm, w, h };
};
