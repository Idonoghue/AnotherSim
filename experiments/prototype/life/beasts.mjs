// Cattle, sheep and horses on the pastures of the record, near the place on show. They graze, walk on a little, stand,
// and lie down to chew.
// Each has its own hours: a stretch of some minutes in one spot, then a slow walk to the next. Where it is follows from
// the clock alone, so nothing is stepped, and only fields in view cost anything.
import { mix, hashOf } from './roads.mjs';
import { COATS } from './models.mjs';
const within = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};
const KIND = {
    cow: { n: 11, gap: 5.2, pace: 0.62, stay: 95, lie: 0.3 },
    sheep: { n: 22, gap: 3, pace: 0.55, stay: 60, lie: 0.18 },
    horse: { n: 3, gap: 7, pace: 0.8, stay: 110, lie: 0.04 },
  },
  ease = (x, a, b) => {
    x = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };

export class Beasts {
  constructor(life) {
    this.life = life;
    this.herds = [];
    this.stats = { herds: 0, shown: 0 };
  }
  plan() {
    const { world: w } = this.life;
    this.herds = this.herds.filter(h => w.fields[h.id]?.gone == null && w.fields[h.id]?.crop === 'pasture');
    const have = new Set(this.herds.map(h => h.id));
    for (const f of Object.values(w.fields)) {
      if (f.gone != null || f.crop !== 'pasture' || have.has(f.id)) continue;
      const P = f.poly,
        n = P.length,
        m = [P.reduce((s, p) => s + p[0], 0) / n, P.reduce((s, p) => s + p[1], 0) / n],
        h = hashOf(f.id),
        q = mix(h, 1),
        kind = q < 0.5 ? 'cow' : q < 0.85 ? 'sheep' : 'horse',
        K = KIND[kind],
        R = Math.max(...P.map(p => Math.hypot(p[0] - m[0], p[1] - m[1])));
      this.herds.push({ id: f.id, h, kind, K, P, m, R });
    }
    this.stats.herds = this.herds.length;
  }
  // The first time a field is seen: its spots, and its beasts. Doing every field at the start held up a frame for a
  // tenth of a second.
  stock(H) {
    const { P, m, R, K, h, kind } = H;
    // Spots a beast's length apart that lie well inside the field. A herd keeps to a neighbourhood of them, which moves
    // over the field as the hours go.
    const spots = [];
    for (let x = m[0] - R; x < m[0] + R; x += K.gap)
      for (let y = m[1] - R; y < m[1] + R; y += K.gap) {
        const X = x + (mix(h, x | 0, y | 0) - 0.5) * K.gap * 0.4,
          Y = y + (mix(h, y | 0, x | 0) - 0.5) * K.gap * 0.4;
        if (
          [
            [0, 0],
            [5, 0],
            [-5, 0],
            [0, 5],
            [0, -5],
          ].every(([a, b]) => within(P, X + a, Y + b))
        )
          spots.push([X, Y]);
      }
    const many = Math.min(K.n, Math.floor(spots.length / 4));
    H.spots = spots;
    H.n = many;
    H.beasts = Array.from({ length: many }, (_, i) => ({
      i,
      coat: this.life.tint(COATS[kind][Math.floor(mix(h, i, 3) * COATS[kind].length * (kind === 'cow' ? 0.999 : 1))]),
      size: 0.93 + 0.14 * mix(h, i, 4),
    }));
  }
  // Which spot a beast has in its k-th stretch. The herd's own middle wanders from spot to spot; each beast takes the
  // free one nearest to a place of its own round it.
  layout(H, k) {
    H.kept ||= new Map();
    let L = H.kept.get(k);
    if (L) return L;
    const S = H.spots,
      c = S[Math.floor(mix(H.h, Math.floor(k / 3), 8) * S.length)],
      c2 = S[Math.floor(mix(H.h, Math.floor(k / 3) + 1, 8) * S.length)],
      t = (k % 3) / 3,
      mid = [c[0] + (c2[0] - c[0]) * t, c[1] + (c2[1] - c[1]) * t],
      order = S.map((s, i) => [Math.hypot(s[0] - mid[0], s[1] - mid[1]) + 14 * mix(H.h, i, k), i])
        .sort((a, b) => a[0] - b[0])
        .slice(0, H.n)
        .map(q => q[1]);
    // From the last layout to this one with the least crossing: each goes to the nearest spot left. The first layout of
    // all has no last.
    const was = H.kept.get(k - 1);
    L = new Array(H.n);
    if (!was) order.forEach((s, i) => (L[i] = s));
    else {
      const left = new Set(order),
        todo = was.map((s, i) => i);
      for (const i of todo) {
        const s = was[i];
        if (left.has(s) && mix(H.h, i, k + 31) < 0.35) {
          L[i] = s;
          left.delete(s);
        }
      }
      for (const i of todo)
        if (L[i] === undefined) {
          let b = -1,
            d = 1e9;
          for (const q of left) {
            const e = Math.hypot(S[q][0] - S[was[i]][0], S[q][1] - S[was[i]][1]);
            if (e < d) {
              d = e;
              b = q;
            }
          }
          L[i] = b;
          left.delete(b);
        }
    }
    H.kept.set(k, L);
    if (H.kept.size > 4) for (const q of H.kept.keys()) if (q < k - 2) H.kept.delete(q);
    return L;
  }
  draw(m, size) {
    const { life } = this,
      t = life.now;
    let shown = 0;
    const t0 = performance.now();
    for (const H of this.herds) {
      if (!life.sees(H.m[0], H.m[1], H.R + 4)) continue;
      if (!H.spots) {
        if (performance.now() - t0 > 3) continue;
        this.stock(H);
      }
      if (!H.n) continue;
      const { K, spots: S, h } = H,
        beat = K.stay + 40,
        T = t / beat + mix(h, 2) * 3 + 50,
        k = Math.floor(T),
        from = this.layout(H, k - 1),
        to = this.layout(H, k);
      for (const b of H.beasts) {
        const i = b.i,
          late = mix(h, i, k) * 0.45,
          at = (T - k) * beat,
          A = S[from[i]],
          B = S[to[i]],
          far = Math.hypot(B[0] - A[0], B[1] - A[1]),
          pace = K.pace * b.size,
          go = late * K.stay,
          dur = far / pace,
          s = Math.max(0, Math.min(far, (at - go) * pace)),
          u = far ? s / far : 1,
          moving = s > 0 && s < far ? Math.min(1, s / 0.4, (far - s) / 0.4) : 0,
          x = A[0] + (B[0] - A[0]) * u,
          y = A[1] + (B[1] - A[1]) * u;
        if (!life.sees(x, y, 3)) continue;
        // It turns on the spot before it goes, and again a little while it feeds.
        const face = q => mix(h, i, q + 900) * 6.283,
          turn = (p, q, e) => {
            let d = q - p;
            d -= Math.round(d / 6.28318) * 6.28318;
            return p + d * e;
          },
          way = far > 0.5 ? Math.atan2(B[1] - A[1], B[0] - A[0]) : face(k - 1),
          a =
            far > 0.5
              ? at < go
                ? turn(face(k - 1), way, ease(at, go - 4, go))
                : turn(way, face(k), ease(at, go + dur + 1, go + dur + 7))
              : turn(face(k - 1), face(k), ease(at, go, go + 7));
        // Lying down lasts through the quiet end of one stretch and the start of the next.
        const rest = q => mix(h, i, q + 40) < K.lie,
          end = go + dur + 12,
          lying = Math.max(
            rest(k - 1) ? 1 - ease(at, Math.max(0, go - 9), Math.max(3, go - 5)) : 0,
            rest(k) ? ease(at, end, end + 4) : 0,
          ),
          beat2 = Math.sin(t * 0.11 + mix(h, i, 6) * 40) + 0.5 * Math.sin(t * 0.043 + i),
          graze =
            moving || lying > 0.02
              ? 0
              : ease(beat2, -0.75, -0.35) *
                ease(Math.abs(at - go), 1, 4) *
                (at > go ? ease(at, go + dur, go + dur + 3) : 1);
        life.put(
          m,
          H.kind,
          x,
          y,
          life.height(x, y),
          a,
          k * 7.3 + i + s,
          moving,
          0,
          lying > 0.01 ? -lying : graze,
          b.coat,
          0xff000000 | (((b.i + 1) * 2654435) & 0xffffff),
          undefined,
          b.size * size,
        );
        shown++;
      }
    }
    this.stats.shown = shown;
  }
}
