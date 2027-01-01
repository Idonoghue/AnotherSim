// What lies where: a layer's answers as outlines in region metres, once for paper and land. Nothing here knows how they
// will be drawn.
import { read } from './washes.mjs';
const middle = P => {
    let x = 0,
      y = 0;
    for (const q of P) {
      x += q[0];
      y += q[1];
    }
    return [x / P.length, y / P.length];
  },
  half = P => {
    let l = 0;
    for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    let s = 0;
    for (let i = 1; i < P.length; i++) {
      const e = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (s + e >= l / 2) {
        const t = (l / 2 - s) / (e || 1);
        return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t];
      }
      s += e;
    }
    return P[0];
  };

// -> [{ item, tone, wash: { colour, hatch }, find, kind: 'plot' | 'field' | 'road', poly | pts, wide, built, mid, floor
// }]. built: something stands on it
export function shapes(q, items, w) {
  const tones = Object.fromEntries(q.legend.map(t => [t.tone, { tone: t.tone, find: !!t.find, wash: read(t.wash) }])),
    L = [];
  for (const item of items) {
    if (item.kind === 'place' || item.tone == null) continue;
    const t = tones[item.tone];
    if (item.kind === 'road') {
      const r = w.roads[item.id],
        s = r || w.streets[item.id];
      L.push({ item, ...t, kind: 'road', pts: s.pts, wide: r ? 8 : s.w + (s.walk || 0), mid: half(s.pts) });
      continue;
    }
    if (item.kind === 'field') {
      const f = w.fields[item.id];
      L.push({ item, ...t, kind: 'field', poly: f.poly, mid: middle(f.poly) });
      continue;
    }
    const p = w.plots[item.kind === 'plot' ? item.id : w.buildings[item.id].plot];
    if (p) L.push({ item, ...t, kind: 'plot', poly: p.poly, mid: middle(p.poly), built: !!p.building, floor: p.floor });
  }
  return L;
}
// A polygon as triangles, by cutting off ears. Outlines here have at most some sixty corners. The list is kept with the
// outline it was made for
const cuts = new WeakMap();
export function triangles(P) {
  let T = cuts.get(P);
  if (T) return T;
  T = [];
  let area = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const I = P.map((_, i) => i);
  if (area < 0) I.reverse();
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let guard = 0; I.length > 3 && guard < 4000; guard++) {
    let cut = -1;
    for (let i = 0; i < I.length; i++) {
      const a = P[I[(i + I.length - 1) % I.length]],
        b = P[I[i]],
        c = P[I[(i + 1) % I.length]];
      if (turn(a, b, c) <= 1e-9) continue;
      let clear = true;
      for (const j of I) {
        const p = P[j];
        if (p === a || p === b || p === c) continue;
        if (turn(a, b, p) > -1e-9 && turn(b, c, p) > -1e-9 && turn(c, a, p) > -1e-9) {
          clear = false;
          break;
        }
      }
      if (clear) {
        cut = i;
        break;
      }
    }
    if (cut < 0) {
      cut = I.findIndex(
        (_, i) => Math.abs(turn(P[I[(i + I.length - 1) % I.length]], P[I[i]], P[I[(i + 1) % I.length]])) < 1e-6,
      );
      if (cut < 0) cut = 0;
      I.splice(cut, 1);
      continue;
    }
    T.push(I[(cut + I.length - 1) % I.length], I[cut], I[(cut + 1) % I.length]);
    I.splice(cut, 1);
  }
  if (I.length === 3) T.push(...I);
  cuts.set(P, T);
  return T;
}
