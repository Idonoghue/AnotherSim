// What gathers on a plot while people live or work there. state.settled is the years of that, not the building's age:
// sim/settling.mjs moves it on while somebody is there, and it stands still while nobody is.
// Without it (old saves, tests, the region on its first day) it is worked out from the year the building went up.
// How it stays steady: every kit still draws its whole plot, with the same dice in the same order. A piece whose time
// hasn't come is taken out again, or cut short, or shrunk where it stands, so nothing else moves by a hair.
// Each piece has its own year, drawn from the building's seed, what it is and where it stands. Once everything has
// come, the plot is triangle for triangle what the kit drew before this file existed, plus the few late things marked
// NEW in the kits.
import { hypot } from '../core/sums.mjs';
export const LAST = {
  cottage: 40,
  terrace: 16,
  shop: 13,
  villa: 44,
  inn: 18,
  church: 46,
  school: 26,
  station: 20,
  mill: 30,
  pit: 80,
  kiln: 30,
  foundry: 24,
  brewery: 24,
  farmyard: 30,
  barn: 12,
  market: 0,
}; // after so many years nothing more changes
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
// A number from 0 to 1 for anything you can name.
export function odds(...k) {
  let h = 2166136261;
  for (const x of k) {
    const q = typeof x === 'number' ? String(Math.round(x * 100)) : String(x);
    for (let i = 0; i < q.length; i++) h = Math.imul(h ^ q.charCodeAt(i), 16777619);
    h = Math.imul(h ^ 59, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function dice(...k) {
  let n = 0;
  const key = odds(...k),
    r = () => odds(key * 1e5, n++);
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = L => L[Math.floor(r() * L.length)];
  r.chance = p => r() < p;
  return r;
}

// How many years a building has stood. raise.mjs says so; a sheet that draws a kit by itself may give two years instead
export const stood = st =>
  st.stands ?? (st.built != null && st.year != null ? Math.max(0, st.year - st.built) : undefined);
// The clock of one plot. y: years settled. soft: the same, but begun again when people came back after it had stood
// empty for long: beds, washing, a woodpile, whatever goes when nobody is there. keen: how quick these people are about
// it.
export class Years {
  constructor(st, key) {
    this.y = st.settled ?? stood(st) ?? 99;
    this.soft = Math.max(0, this.y - (st.again || 0));
    this.key = key;
    this.keen = 0.75 + 0.6 * this.odds('keen');
  }
  odds(...k) {
    return odds(this.key, ...k);
  }
  dice(...k) {
    return dice(this.key, ...k);
  }
  when([a, b], ...k) {
    return b <= 0 ? -99 : (a + (b - a) * this.odds('when', ...k)) * this.keen;
  } // the year a piece comes, somewhere from a to b. [0, 0]: it came with the building
  now(soft) {
    return soft ? this.soft : this.y;
  }
  // How far along something is that began in year t and takes `span` years: 0 not begun, 1 done.
  part(t, span, soft) {
    const y = this.now(soft);
    return y < t ? 0 : span > 0 ? clamp((y - t) / span + 0.04) : 1;
  }
}

// ---- Taking out, cutting short, shrinking. All work on the triangles drawn since from = note(s).
export const note = s => [s.n, s.masses.length, s.lamps.length];
export function drop(s, [n, m, l]) {
  s.n = n;
  s.masses.length = m;
  s.lamps.length = l;
}
const back = (s, x, y) => {
  const t = s.t,
    r = t.r,
    X = x - t.x,
    Y = y - t.y;
  return r === 0 ? [X, Y] : r === 1 ? [Y, -X] : r === 2 ? [-X, -Y] : [-Y, X];
};
const move = (s, i, j) => {
  if (i === j) return;
  s.pos.copyWithin(j * 9, i * 9, i * 9 + 9);
  s.mat[j] = s.mat[i];
  s.seed[j] = s.seed[i];
  if (s.piv) s.piv[j] = s.piv[i];
};
// Only what lies up to `cut` along x or y in the kit's own frame, measured from `from` in direction dir. What crosses
// the line ends at it, so half a wall has an end.
export function upTo(s, [n], axis, from, dir, cut) {
  const k = axis === 'x' ? 0 : 1;
  let j = n;
  for (let i = n; i < s.n; i++) {
    let out = 0;
    const o = i * 9;
    for (let v = 0; v < 9; v += 3) {
      const p = back(s, s.pos[o + v], s.pos[o + v + 1]),
        d = (p[k] - from) * dir;
      if (d > cut) {
        out++;
        p[k] = from + dir * cut;
        const q = s.xf(p[0], p[1], 0);
        s.pos[o + v] = q[0];
        s.pos[o + v + 1] = q[1];
      }
    }
    if (out < 3) move(s, i, j++);
  }
  s.n = j;
}
// A plant that isn't full grown: narrower by kx, ky, lower by kz, with fewer leaves. The leaves it has stay where they
// are as more come.
export function shrink(s, [n], x, y, kx, ky, kz, keep = 1, skip = -1, stem = 0) {
  // stem: the least a trunk may be thinned to
  const [X, Y] = s.xf(x, y, 0),
    Z = s.t.z,
    turned = s.t.r & 1,
    a = turned ? ky : kx,
    b = turned ? kx : ky,
    as = Math.max(a, stem),
    bs = Math.max(b, stem),
    L = Math.max(0.6, Math.sqrt(kz));
  let j = n,
    leaf = 0;
  for (let i = n; i < s.n; i++) {
    const mat = s.mat[i],
      isLeaf = s.mats[mat].type === 'leaf';
    if (mat === skip || (isLeaf && odds(leaf++, 7) > keep)) continue;
    const o = i * 9,
      p = s.pos;
    if (isLeaf)
      for (let v = 0; v < 3; v++) {
        const c = (p[o + v] + p[o + v + 3] + p[o + v + 6]) / 3,
          at = v === 0 ? X + (c - X) * a : v === 1 ? Y + (c - Y) * b : Z + (c - Z) * kz;
        for (let w = v; w < 9; w += 3) {
          p[o + w] = at + (p[o + w] - c) * L;
          if (v === 2 && p[o + w] < Z + 0.01) p[o + w] = Z + 0.01;
        }
      }
    else
      for (let v = 0; v < 9; v += 3) {
        p[o + v] = X + (p[o + v] - X) * as;
        p[o + v + 1] = Y + (p[o + v + 1] - Y) * bs;
        p[o + v + 2] = Z + (p[o + v + 2] - Z) * kz;
      }
    move(s, i, j++);
  }
  s.n = j;
}
// Nothing in a yard is quite straight or upright. Everything drawn since n is moved by fn(x, y, z) -> [dx, dy, dz], in
// the kit's own frame.
export function warp(s, [n], fn) {
  const T = s.t;
  for (let i = n * 9; i < s.n * 9; i += 3) {
    const p = s.pos,
      X = p[i] - T.x,
      Y = p[i + 1] - T.y,
      r = T.r,
      x = r === 0 ? X : r === 1 ? Y : r === 2 ? -X : -Y,
      y = r === 0 ? Y : r === 1 ? -X : r === 2 ? -Y : X,
      d = fn(x, y, p[i + 2] - T.z),
      q = s.xf(x + d[0], y + d[1], 0);
    p[i] = q[0];
    p[i + 1] = q[1];
    p[i + 2] += d[2] || 0;
  }
}
// Half built: only what stands below z metres. A thing that comes in year t is three stages: a third up, all but the
// roof, done. How long that takes grows with t, as the steps of sim/ do, so that the picture as a rule catches it once
// on the way.
export function risen(s, [n, m], z) {
  const top = s.t.z + z;
  let j = n;
  for (let i = n; i < s.n; i++) {
    const o = i * 9 + 2;
    if (s.pos[o] >= top - 0.001 && s.pos[o + 3] >= top - 0.001 && s.pos[o + 6] >= top - 0.001) continue;
    for (let v = 0; v < 9; v += 3) if (s.pos[o + v] > top) s.pos[o + v] = top;
    move(s, i, j++);
  }
  s.n = j;
  for (let i = s.masses.length; i-- > m;) {
    const q = s.masses[i];
    if (q[2] >= top - 0.1) s.masses.splice(i, 1);
    else q[5] = Math.min(q[5], top);
  }
  bare(s, n, top);
}
// A block has a black box inside it, so that nobody looks through its windows into nothing. Without a roof one would
// look down into that: it becomes the wall's own back, with a top as thick as the wall, and earth with the joists laid
// on it for a floor.
function bare(s, n, top) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9],
    skin = new Map();
  let any = false,
    wall = -1,
    most = 0;
  for (let i = n; i < s.n; i++) {
    const m = s.mats[s.mat[i]],
      o = i * 9;
    if (m.core) {
      any = true;
      for (let v = 0; v < 9; v += 3) {
        const q = back(s, s.pos[o + v], s.pos[o + v + 1]);
        for (const k of [0, 1]) {
          lo[k] = Math.min(lo[k], q[k]);
          hi[k] = Math.max(hi[k], q[k]);
        }
        lo[2] = Math.min(lo[2], s.pos[o + v + 2] - s.t.z);
      }
    } else {
      const p = s.pos,
        a = p[o + 3] - p[o],
        b = p[o + 4] - p[o + 1],
        c = p[o + 5] - p[o + 2],
        d = p[o + 6] - p[o],
        e = p[o + 7] - p[o + 1],
        f = p[o + 8] - p[o + 2],
        up = Math.abs(a * e - b * d),
        side = hypot(b * f - c * e, c * d - a * f);
      if (side > up * 9) skin.set(s.mat[i], (skin.get(s.mat[i]) || 0) + side);
    }
  }
  for (const [k, v] of skin)
    if (v > most) {
      most = v;
      wall = k;
    } // what most of its outside is made of
  if (!any || hi[0] - lo[0] < 0.8 || hi[1] - lo[1] < 0.8) return;
  const T = 0.28,
    z = top - s.t.z,
    f = lo[2] + 0.16,
    W = wall >= 0 ? wall : s.material({ type: 'wood', c: [0.17, 0.125, 0.08] }),
    earth = s.material({ type: 'dirt', c: [0.15, 0.115, 0.075], age: 0.3 }),
    joist = s.material({ type: 'wood', c: [0.25, 0.18, 0.11] }),
    [x0, y0] = lo,
    [x1, y1] = hi,
    X0 = x0 - T,
    Y0 = y0 - T,
    X1 = x1 + T,
    Y1 = y1 + T;
  for (let i = n; i < s.n; i++) if (s.mats[s.mat[i]].core) s.mat[i] = W;
  for (const [a, b, c, d] of [
    [X0, Y0, X1, y0],
    [X0, y1, X1, Y1],
    [X0, y0, x0, y1],
    [x1, y0, X1, y1],
  ])
    s.quad([a, b, z], [c, b, z], [c, d, z], [a, d, z], W);
  s.quad([x0, y0, f], [x1, y0, f], [x1, y1, f], [x0, y1, f], earth);
  const long = x1 - x0 > y1 - y0,
    L = long ? x1 - x0 : y1 - y0,
    N = Math.max(2, Math.round(L / 0.55));
  if (z - f > 1.2)
    for (let i = 0; i < N; i++) {
      const u = ((i + 0.5) / N) * L;
      if (long) s.box(x0 + u - 0.04, y0, f, x0 + u + 0.04, y1, f + 0.13, joist);
      else s.box(x0, y0 + u - 0.04, f, x1, y0 + u + 0.04, f + 0.13, joist);
    }
}
export const building = (T, t) => {
  const g = T.part(t, 0.35 * Math.max(0, t) + 0.35);
  return g <= 0 ? 0 : g < 0.5 ? 1 : g < 1 ? 2 : 3;
}; // 0 not begun, 1 and 2 on the way, 3 done
export function staged(s, T, t, from, low, high) {
  const k = building(T, t);
  if (!k) drop(s, from);
  else if (k < 3) risen(s, from, k === 1 ? low : high);
  return k;
}
// Run fn, and keep what it drew only if the time has come. Whatever dice it threw, it threw.
export function later(s, there, fn) {
  const m = note(s),
    v = fn();
  if (!there) drop(s, m);
  return v;
}

// ---- The steps sim/ moves state.settled on by: often at first, seldom later, and at different times for every
// building.
const LADDER = [0.12, 0.3, 0.55, 0.9, 1.35, 1.9, 2.6, 3.4, 4.4, 5.6, 7, 9, 12, 16, 21, 28, 37, 48, 62, 80];
// less goes on there, so every other step will do
const SELDOM = { shop: 1, inn: 1, church: 1, school: 1, station: 1, mill: 1, foundry: 1, brewery: 1, barn: 1 };
export function step(kit, seed, y) {
  const last = LAST[kit] ?? 0;
  for (let i = SELDOM[kit] ? 1 : 0; i < LADDER.length; i += SELDOM[kit] ? 2 : 1) {
    const at = Math.round(LADDER[i] * (0.88 + 0.24 * odds(seed, 'step', i)) * 100) / 100;
    if (at > y + 1e-6) return LADDER[i] > last * 1.15 ? Infinity : at;
  }
  return Infinity;
} // the next one after y
