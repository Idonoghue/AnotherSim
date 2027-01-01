// Cutting blocks into lots. Works from the street inward: follow the pavement edge round each block, look straight back
// from every metre
// of it, and share the ground so that neighbours meet along one line. Lots keep their area, not their shape.
import { dist, resample, clamp, lerp, simplify, inPoly } from './geo.mjs';

export const areaOf = p => {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  return a / 2;
};
export const centre = p => {
  let x = 0,
    y = 0,
    a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const k = p[j][0] * p[i][1] - p[i][0] * p[j][1];
    a += k;
    x += (p[j][0] + p[i][0]) * k;
    y += (p[j][1] + p[i][1]) * k;
  }
  return Math.abs(a) < 1e-6 ? p[0] : [x / 3 / a, y / 3 / a];
};

// Every pavement edge with ground beside it, joined across junctions wherever the walk goes on more or less straight.
// Round the end of a dead end, or the outside of a bend, the line opens like a fan. That is where wedge lots come from.
export function fronts(net, half, use, turns = []) {
  const out = net.nodes.map(() => []),
    H = [];
  net.edges.forEach((e, i) => {
    if (!use(e)) return;
    for (const back of [false, true]) {
      const pts = back ? e.pts.slice().reverse() : e.pts,
        a = back ? e.b : e.a,
        b = back ? e.a : e.b,
        p = resample(pts, 4),
        q = p[Math.min(p.length - 1, 2)],
        h = { e, i, a, b, pts, back, dir: Math.atan2(q[1] - p[0][1], q[0] - p[0][0]) };
      H.push(h);
      out[a].push(h);
    }
  });
  for (const o of out) o.sort((p, q) => p.dir - q.dir);
  const twin = h => out[h.b].find(k => k.i === h.i && k.back !== h.back),
    next = h => {
      const o = out[h.b],
        k = o.indexOf(twin(h));
      return o[(k - 1 + o.length) % o.length];
    };
  const inner = h => {
      const t = twin(h),
        n = next(h);
      if (n === t) return Math.PI * 2;
      let a = t.dir - n.dir;
      while (a <= 0) a += Math.PI * 2;
      return a;
    },
    goes = h => inner(h) > 2.62; // 150 degrees
  const joined = new Set();
  for (const h of H) if (goes(h)) joined.add(next(h));
  const chains = [],
    seen = new Set();
  const run = s => {
    const c = [];
    let h = s;
    while (h && !seen.has(h)) {
      seen.add(h);
      const p = resample(h.pts, 1),
        off = half(h.e) + 0.1,
        L = p.length - 1,
        fan = [];
      const bulb = n => turns.find(t => dist(t[0], net.nodes[n]) < 3),
        A = bulb(h.a),
        B = bulb(h.b);
      p.forEach((q, k) => {
        if ((k === 0 && c.length) || (A && dist(q, A[0]) < A[1] * 0.92) || (B && dist(q, B[0]) < B[1] * 0.92)) return;
        const a = p[Math.max(0, k - 3)],
          b = p[Math.min(L, k + 3)],
          l = dist(a, b) || 1,
          n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        c.push({ x: q[0] + n[0] * off, y: q[1] + n[1] * off, n, i: h.i });
      });
      if (!goes(h)) break;
      const nx = next(h),
        turn = inner(h) - Math.PI;
      if (turn > 0.12) {
        const r = B ? B[1] + 0.1 : off,
          o = net.nodes[h.b],
          cut = B ? Math.asin(Math.min(1, off / r)) : 0,
          from = twin(h).dir - (B ? cut : Math.PI / 2),
          sweep = B ? Math.PI * 2 - cut * 2 : turn,
          n = Math.max(2, Math.round(sweep * Math.max(r, 5)));
        for (let k = 0; k <= n; k++) {
          const a = from - (sweep * k) / n,
            v = [Math.cos(a), Math.sin(a)];
          c.push({ x: o[0] + v[0] * r, y: o[1] + v[1] * r, n: v, i: h.i, fan: true });
        }
      }
      h = nx;
    }
    return c;
  };
  for (const h of H) if (!joined.has(h)) chains.push(run(h));
  for (const h of H) if (!seen.has(h)) chains.push(Object.assign(run(h), { ring: true }));
  for (const c of chains) {
    const N = c.map(q => q.n);
    c.forEach((q, k) => {
      let x = 0,
        y = 0;
      for (let j = -4; j <= 4; j++) {
        const m = N[clamp(k + j, 0, N.length - 1)];
        x += m[0];
        y += m[1];
      }
      const l = Math.hypot(x, y) || 1;
      q.n = [x / l, y / l];
    });
  }
  return chains.filter(c => c.length > 6);
}

// Largest building plot that sits square to the street inside a lot. sizes: allowed widths, widest first.
export function plot(poly, A, B, sizes, minD, maxD = 30) {
  const l = dist(A, B) || 1,
    t = [(B[0] - A[0]) / l, (B[1] - A[1]) / l],
    n = [-t[1], t[0]],
    P = poly.map(p => [(p[0] - A[0]) * t[0] + (p[1] - A[1]) * t[1], (p[0] - A[0]) * n[0] + (p[1] - A[1]) * n[1]]),
    in_ = (u, v) => inPoly(P, u, v),
    lo = Math.min(...P.map(p => p[0])),
    hi = Math.max(...P.map(p => p[0]));
  const fits = (u, v, w, d) => {
    const e = 0.25;
    for (const [a, b] of [
      [e, e],
      [w - e, e],
      [w - e, d - e],
      [e, d - e],
      [w / 2, e],
      [w / 2, d - e],
      [e, d / 2],
      [w - e, d / 2],
    ])
      if (!in_(u + a, v + b)) return false;
    return !P.some(p => p[0] > u + e && p[0] < u + w - e && p[1] > v + e && p[1] < v + d - e);
  };
  for (const w of sizes) {
    if (w > hi - lo + 0.3) continue;
    const mid = (lo + hi - w) / 2;
    for (const v of [0, 1, 2, 3.5, 5, 7])
      for (let s = 0; s <= (hi - lo - w) / 2 + 0.5; s += 1)
        for (const u of s ? [mid + s, mid - s] : [mid])
          if (fits(u, v, w, minD)) {
            let d = minD;
            while (d + 1 <= maxD && fits(u, v, w, d + 1)) d++;
            return {
              x: A[0] + t[0] * u + n[0] * v,
              y: A[1] + t[1] * u + n[1] * v,
              a: Math.atan2(t[1], t[0]),
              W: w,
              D: d,
            };
          }
  }
  return null;
}

// spec: { width(p), depth: [min, best, max], range: [min, max width], sizes, plotD, gap, loose, kit(p) }
export function parcel(R, chains, spec, { ok, at, rank }) {
  const lots = [],
    [d0, d1, d2] = spec.depth,
    code = (x, y) => R.a[R.i(x, y)],
    own = new Int32Array(R.a.length),
    cells = poly => {
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1e9,
        y1 = -1e9;
      for (const p of poly) {
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        y0 = Math.min(y0, p[1]);
        y1 = Math.max(y1, p[1]);
      }
      const o = [];
      for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(R.ny - 1, y1 + 1); y++)
        for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(R.nx - 1, x1 + 1); x++)
          if (inPoly(poly, x, y)) o.push(y * R.nx + x);
      return o;
    },
    take = (L, id) => {
      for (const k of L.cells)
        if (!R.a[k]) {
          R.a[k] = 2;
          own[k] = id;
        }
    },
    drop = L => {
      for (const k of L.cells)
        if (own[k] === L.id) {
          R.a[k] = 0;
          own[k] = 0;
        }
    };
  let ids = 1;
  // A lot is only good if nobody else has the ground. If somebody does, give up the pointed corner first, then some
  // depth.
  const claim = (c, a, b, S, ga, gb, id = 0) => {
    for (const [x, y, f] of [
      [a, b, 1],
      [ga, gb, 1],
      [ga, gb, 0.93],
      [ga, gb, 0.85],
      [ga, gb, 0.76],
      [ga, gb, 0.68],
    ]) {
      const L = shape(c, x, y, S, ga, gb, f);
      if (!L) continue;
      L.cells = cells(L.poly);
      let n = 0;
      for (const k of L.cells) if (R.a[k] && !(id && own[k] === id)) n++;
      if (n <= 2 + L.cells.length * 0.008) return L;
    }
    return null;
  };
  const P = (q, v) => [q.x + q.n[0] * v, q.y + q.n[1] * v],
    order = chains.map(c => [rank(c), c]).sort((a, b) => a[0] - b[0] || b[1].length - a[1].length);
  for (const [, c] of order) {
    const N = c.length;
    // How far back does the ground go behind each metre of frontage? If another street faces us, meet it half way.
    c.forEach(q => {
      q.r = 0;
      q.k = spec.kit(q);
      const D = q.k.depth || spec.depth;
      if (!ok(P(q, D[0] * 0.6))) return;
      let v = 0.5;
      for (; v < D[1] * 2 + 2; v += 0.5) {
        const k = code(...P(q, v));
        if (k) {
          q.r = k !== 1 || v < 3 ? v : v / 2 >= D[0] ? v / 2 : v <= D[2] ? v : D[1];
          break;
        }
      }
      q.r = v >= D[1] * 2 + 2 ? D[1] : Math.min(q.r, D[2]);
    });
    const back = 8,
      step = c.map((q, k) => {
        if (!k) return 0;
        const a = P(c[k - 1], back),
          b = P(q, back),
          m = c[k - 1],
          f = [q.x - m.x, q.y - m.y],
          t = [q.n[1], -q.n[0]];
        const l = dist(a, b);
        return Math.max(0.05, Math.min(l, 3) * ((b[0] - a[0]) * t[0] + (b[1] - a[1]) * t[1] < 0 ? 0.05 : 1));
      });
    for (let i = 0; i < N;) {
      const good = k => k >= 0 && k < N && c[k].r >= (c[k].k.depth || spec.depth)[0] && c[k].k.name === c[i].k.name;
      if (!good(i)) {
        i++;
        continue;
      }
      let j = i;
      while (good(j + 1)) j++;
      const next = j + 1,
        K = c[i].k,
        S = { ...spec, ...K },
        [w0, w1] = S.range;
      let lo = i,
        hi = j;
      for (
        let l = 0;
        lo > 0 && c[lo - 1].r >= 1.5 && c[lo - 1].k.name === K.name && c[lo - 1].r < S.depth[0] && (l += step[lo]) < 13;
      )
        lo--;
      for (
        let l = 0;
        hi < N - 1 &&
        c[hi + 1].r >= 1.5 &&
        c[hi + 1].k.name === K.name &&
        c[hi + 1].r < S.depth[0] &&
        (l += step[hi + 1]) < 13;
      )
        hi++; // the pointed bits at corners go to whoever is next to them
      const load = [0];
      for (let k = i + 1; k <= j; k++) {
        const d = clamp(c[k].r, S.depth[0], S.depth[2]),
          w = clamp((S.width(c[k]) * S.depth[1]) / d, w0, w1);
        load.push(load.at(-1) + step[k] / w);
      }
      const total = load.at(-1);
      let best = null;
      for (let n = Math.max(1, Math.round(total + 0.12)); n >= 1 && total / n < 2.4; n--) {
        const cut = [lo];
        for (let m = 1; m < n; m++) {
          let f = m;
          if (S.loose) f += (at(c[i].x, c[i].y, m + 11) - 0.5) * S.loose;
          const goal = (total * f) / n;
          let k = load.findIndex(v => v >= goal);
          cut.push(clamp(i + k, cut.at(-1) + 2, hi - 1));
        }
        cut.push(hi);
        if (best) for (const L of best) drop(L);
        const G = Math.round((S.gap || 0) / 2),
          made = [];
        for (let m = 0; m < n; m++) {
          const p = cut[m] + (m ? G : 0),
            q = cut[m + 1] - (m < n - 1 ? G : 0),
            L = q > p + 2 && claim(c, p, q, S, m === 0 ? i : p, m === n - 1 ? j : q);
          if (L) {
            L.id = ids++;
            take(L, L.id);
            made.push(L);
          }
        }
        if (!best || made.length > best.length) {
          best = made;
          if (made.length === n) break;
        } else {
          for (const L of made) drop(L);
          for (const L of best) take(L, L.id);
          if (made.length === n) break;
        }
      }
      for (const L of best || []) lots.push(L);
      i = next;
    }
  }
  function shape(c, a, b, S, ga, gb, f = 1) {
    if (b - a < 2) return null;
    const front = [];
    for (let k = a; k <= b; k++) front.push([c[k].x, c[k].y]);
    const rear = [],
      tidy = taut(c, ga, gb);
    for (let k = a; k <= b; k++) rear.push(P(c[k], (k >= ga && k <= gb ? tidy[k - ga] : c[k].r) * f - 0.2));
    // The back line: straight between the two side lines when the ground allows, bent where it doesn't.
    const Pa = rear[ga - a],
      Pb = rear[gb - a],
      t = [Pb[0] - Pa[0], Pb[1] - Pa[1]],
      keep = [],
      prog = p => (p[0] - Pa[0]) * t[0] + (p[1] - Pa[1]) * t[1];
    let last = -1e9;
    for (const p of rear) {
      const s = prog(p);
      if (s <= last) continue;
      last = s;
      keep.push(p);
    }
    if (keep.length < 2) return null;
    let poly = [...simplify(front, 0.35), ...simplify(keep, 1.1).reverse()];
    if (crossed(poly)) return null;
    if (Math.abs(areaOf(poly)) < S.minArea) return null;
    const A1 = front[ga - a],
      B1 = front[gb - a],
      mid = c[(ga + gb) >> 1],
      q = plot(
        poly,
        A1,
        dist(A1, B1) > 4 && !mid.fan ? B1 : [A1[0] + mid.n[1], A1[1] - mid.n[0]],
        S.sizes,
        S.plotD[0],
        S.plotD[1],
      );
    if (!q) return null;
    return {
      ...q,
      poly,
      area: Math.abs(areaOf(poly)),
      kit: S.name,
      edge: mid.i,
      seed: at(mid.x, mid.y, 9),
      front: [A1, B1],
      fan: mid.fan,
      from: [c, a, b, S, ga, gb],
      line: S.name === 'house' ? null : c.slice(ga, gb + 1).map((q, k) => [q.x, q.y, q.n[0], q.n[1], tidy[k] * f]),
    };
  }
  // Ground left behind a lot goes to the lots around it, up to a point. Where two of them face it, they meet in the
  // middle.
  if (spec.deepen !== 0)
    for (let pass = 0; pass < 2; pass++)
      lots.forEach((L, z) => {
        const [c, a, b, S, ga, gb] = L.from;
        if (S.fixed || L.area > S.width(c[a]) * S.depth[1] * 1.9) return;
        const old = c.slice(a, b + 1).map(q => q.r),
          gain = old.map((r, k) => {
            const q = c[a + k];
            if (r < 3) return 0;
            let v = r + 1.2,
              hit = 0;
            for (; v < r + 16; v += 0.5) if ((hit = code(...P(q, v)))) break;
            const free = v - r - 0.7;
            return free < 2 ? Math.max(0, free) : hit === 2 ? free / 2 : hit ? free : Math.min(free, 9);
          });
        for (let k = a; k <= b; k++) c[k].r = old[k - a] + gain[k - a];
        const N = claim(c, a, b, S, ga, gb, L.id);
        if (N && N.area > L.area + 6) {
          drop(L);
          N.id = L.id;
          take(N, N.id);
          lots[z] = N;
        } else for (let k = a; k <= b; k++) c[k].r = old[k - a];
      });
  for (const L of lots) delete L.cells;
  return { lots };
}
// A string pulled tight in front of every obstacle: the fewest bends a back fence can have.
function taut(line, a, b) {
  const m = (i, j) => Math.min(...line.slice(Math.max(a, i), Math.min(b, j) + 1).map(q => q.r)),
    c = line.slice(0, b + 1);
  if (b - a > 8) {
    const A = m(a, a + 3),
      B = m(b - 3, b);
    for (let k = 0; k < 3; k++) {
      c[a + k] = { r: Math.min(c[a + k].r, A + k) };
      c[b - k] = { r: Math.min(c[b - k].r, B + k) };
    }
  }
  const h = [];
  for (let k = a; k <= b; k++) {
    while (h.length > 1) {
      const [i, j] = h.slice(-2);
      if ((c[j].r - c[i].r) * (k - i) >= (c[k].r - c[i].r) * (j - i)) h.pop();
      else break;
    }
    h.push(k);
  }
  const o = [];
  for (let s = 1; s < h.length; s++)
    for (let k = h[s - 1]; k < h[s]; k++) o.push(lerp(c[h[s - 1]].r, c[h[s]].r, (k - h[s - 1]) / (h[s] - h[s - 1])));
  o.push(c[b].r);
  return o;
}
export function crossed(p) {
  const n = p.length,
    s = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = p[i],
        b = p[(i + 1) % n],
        c = p[j],
        d = p[(j + 1) % n];
      if (s(a, b, c) * s(a, b, d) < -1e-9 && s(c, d, a) * s(c, d, b) < -1e-9) return true;
    }
  return false;
}
