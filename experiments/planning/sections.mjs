// The ground beside anything we level. A side is a row of stations along the
// outer edge of a street, turning circle or building platform, each looking
// outward. A cross-section decides what happens to the difference in height.
import { dist, nearest, clamp } from './geo.mjs';
import { choose, tallest, thickness, RATES } from './techniques.mjs';
import { hypot } from '../prototype/core/sums.mjs';

export const LOOK = 16; // metres examined beside a street
// Distance from any point to the edge of the closest other street.
export class Streets {
  constructor(items) {
    this.m = new Map();
    for (const { id, p, r } of items) {
      const k = Math.floor(p[0] / 12) * 4096 + Math.floor(p[1] / 12);
      if (!this.m.has(k)) this.m.set(k, []);
      this.m.get(k).push([p[0], p[1], r, id]);
    }
  }
  gap(x, y, skip) {
    let d = Infinity;
    const i = Math.floor(x / 12),
      j = Math.floor(y / 12);
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++)
        for (const q of this.m.get((i + a) * 4096 + j + b) || [])
          if (q[3] !== skip) {
            const e = hypot(q[0] - x, q[1] - y) - q[2];
            if (e < d) d = e;
          }
    return d;
  }
}

// Bank from height z at offset k0: where it meets the ground, and the soil moved.
function bank(G, z, up, s, k0 = 0) {
  let area = 0;
  for (let k = k0 + 1; k < G.length; k++) {
    const h = up ? z + s * (k - k0) : z - s * (k - k0),
      gap = up ? G[k] - h : h - G[k];
    if (gap <= 0) return { out: k - 1 + clamp(1 + gap / s), area };
    area += gap;
  }
  return { out: Infinity, area };
}

// Everything is priced per metre run, including upkeep over the period.
export function section(st, H, R = RATES) {
  const { G, z } = st,
    d = G[0] - z,
    up = d > 0,
    a = Math.abs(d);
  if (a < H.flush) return { kind: 'level', h: a, up, cost: a * 2, area: a };
  const s = up ? H.cutSlope : H.fillSlope,
    move = up ? R.cut : R.fill,
    limit = Math.min(st.allow, st.block - 0.6);
  const land = w => w * (st.open ? R.openLand : R.plotLand) + w * R.bankUpkeep * R.years;
  const b = bank(G, z, up, s),
    full = Math.abs(G[1] - z);
  const plain = b.area * move + land(Math.min(b.out, G.length)),
    fits = b.out <= limit;
  const pick = h => choose(Math.max(0.4, h), { year: H.year, allowed: H.wallTypes || undefined, rates: R });
  const options = [];
  if (fits) options.push({ kind: 'bank', cost: plain, h: 0, out: b.out, area: b.area });
  const one = full <= H.wallMax && pick(full);
  if (one && full > 0.3)
    options.push({
      kind: 'wall',
      h: full,
      cap: Infinity,
      cost: one.whole + full * move * 0.5 + land(1),
      area: full * 0.5,
      out: 1,
    });
  // A lower wall with a bank behind it, when there is some room but not enough.
  if (limit > 2)
    for (let h = 0.6; h < Math.min(full, H.wallMax); h += 0.4) {
      const v = bank(G, up ? z + h : z - h, up, s, 1);
      if (v.out > limit) continue;
      const w = pick(h);
      if (w)
        options.push({ kind: 'toe', h, cap: h, cost: w.whole + v.area * move + land(v.out), area: v.area, out: v.out });
      break;
    }
  // Two lifts, set back by twice the height of the lower one.
  if (full > 1.6 && limit >= full + 1.5) {
    const h = full / 2,
      w = h <= H.wallMax && pick(h);
    if (w)
      options.push({
        kind: 'terrace',
        h,
        cap: h,
        cost: 2 * w.whole + full * h * move + land(full + 1.5),
        area: full * h,
        out: full + 1.5,
      });
  }
  options.sort((p, q) => p.cost - q.cost);
  let best = options[0];
  if (!best) {
    // Taller than anything allowed, and no room to step it.
    const w = choose(Math.min(full, tallest({ year: H.year, allowed: H.wallTypes || undefined })), {
      year: H.year,
      allowed: H.wallTypes || undefined,
    });
    best = {
      kind: 'wall',
      h: full,
      cap: Infinity,
      cost: (w?.whole || 80) * (1 + full / H.wallMax),
      area: full * 0.5,
      out: 1,
      over: true,
    };
  }
  // If a bank fits, a wall has to be clearly cheaper to earn its place.
  if (fits && best.kind !== 'bank' && best.cost > 0.75 * plain) best = options.find(o => o.kind === 'bank');
  const why = fits
    ? 'cheaper than the bank'
    : st.block - 0.6 < b.out && st.block - 0.6 <= st.allow
      ? st.why
      : b.out === Infinity
        ? 'a bank would never meet the ground'
        : 'a bank would take too much of the plots';
  return {
    ...best,
    up,
    why,
    bank: b.out,
    saved: best.kind === 'bank' ? 0 : Math.max(0, Math.min(b.out, LOOK) - best.out),
    full,
  };
}

// Consecutive stations with the same need become one wall. Short gaps close,
// and a scrap that a bank could replace goes.
export function runs(side, H) {
  const S = side.stations,
    n = S.length,
    want = S.map(s => {
      if (s.mouth || s.wing) return 0;
      const q = s.cut,
        w = s.force || q.kind === 'wall' || q.kind === 'toe' || q.kind === 'terrace';
      return w ? (q.up ? 1 : -1) : 0;
    });
  const free = i => !S[i].mouth && !S[i].wing,
    mod = i => (side.loop ? (i + n) % n : i);
  const sign = i => (S[i].cut.up ? 1 : -1);
  for (let i = 0; i < n; i++)
    if (want[i])
      for (let k = 2; k <= 5 && mod(i + k) < n; k++) {
        const j = mod(i + k);
        if (want[j] !== want[i]) continue;
        let ok = true;
        for (let m = 1; m < k; m++) if (!free(mod(i + m)) || sign(mod(i + m)) !== want[i]) ok = false;
        if (ok) for (let m = 1; m < k; m++) want[mod(i + m)] = want[i];
      }
  let start = 0;
  if (side.loop) {
    start = want.findIndex((w, i) => w !== want[mod(i - 1)]);
    if (start < 0) start = 0;
  }
  const out = [];
  for (let q = 0; q < n;) {
    const i = mod(start + q),
      w = want[i];
    let k = q;
    while (k + 1 < n && want[mod(start + k + 1)] === w) k++;
    if (w) {
      const ids = [];
      for (let m = q; m <= k; m++) ids.push(mod(start + m));
      const need = ids.some(m => S[m].force || S[m].cut.why !== 'cheaper than the bank'),
        high = Math.max(...ids.map(m => S[m].cut.full || S[m].cut.h));
      if (need || (ids.length >= 5 && high > 0.9)) {
        // Run on past each end so the cut tapers out behind the wall.
        for (const [end, step] of [
          [ids.at(-1), 1],
          [ids[0], -1],
        ])
          for (let m = 1; m <= 5; m++) {
            const j = side.loop ? mod(end + m * step) : end + m * step;
            if (
              j < 0 ||
              j >= n ||
              !free(j) ||
              want[j] ||
              ids.includes(j) ||
              sign(j) !== w ||
              (S[j].cut.h < 0.45 && !(S[j].cut.full > 0.45))
            )
              break;
            step > 0 ? ids.push(j) : ids.unshift(j);
          }
        out.push({ up: w > 0, ids, closed: side.loop && ids.length === n });
      }
    }
    q = k + 1;
  }
  return out;
}
export { thickness, dist, nearest };
