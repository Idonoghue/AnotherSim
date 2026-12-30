// What the larger homes and town buildings share beyond homes-parts.mjs: paved yards, copings, quoins, louvres, pointed windows, and the rule that nothing leaves the plot.
import * as P from './homes-parts.mjs'; import { yard as laid } from './land-ground.mjs'; import { clothe } from './weather.mjs'; import { pane, knows } from './panes.mjs'; const { flat, ledge, clamp } = P;

// Wraps a kit. After the damage pass, rubble that rolled over the boundary stops at the boundary. st.raw leaves it alone, so the check can still see a kit that builds too wide.
export const within = make => (s, r, W, D, st) => {
  const T = s.t, n0 = s.n, m0 = s.masses.length, h = make(s, r, W, D, st); clothe(s, n0, st, m0); if (st.chart || st.raw) return h; const f = T.r; st.chart = 1;
  st.bend = (q, n) => { for (let i = n; i < q.n; i++) { const t = q.mats[q.mat[i]]; if (t.type === 'leaf' || t.plant || t.skin > 7) continue; // a mark on a wall (panes.mjs) lies a centimetre before it: pressed back into a wall on the edge of the plot the two would flicker
      for (let k = i * 9; k < i * 9 + 9; k += 3) { const dx = q.pos[k] - T.x, dy = q.pos[k + 1] - T.y; let x = f === 0 ? dx : f === 1 ? dy : f === 2 ? -dx : -dy, y = f === 0 ? dy : f === 1 ? -dx : f === 2 ? -dy : dx; if (x >= 0 && x <= W && y >= 0 && y <= D) continue; x = clamp(x, 0, W); y = clamp(y, 0, D); q.pos[k] = (f === 0 ? x : f === 1 ? -y : f === 2 ? -x : y) + T.x; q.pos[k + 1] = (f === 0 ? y : f === 1 ? x : f === 2 ? -y : -x) + T.y; } } };
  return h;
};
export const paved = (s, name, x = {}) => s.material(laid(name, x));
// Raised stones along the slope of a gable or a party wall. x: middle of the wall.
export function cope(s, x, y0, y1, z, rise, mat, wall = mat, o = {}) {
  const w = o.w ?? .16, up = o.up ?? .34, mid = (y0 + y1) / 2 + (o.off || 0), e = o.eave ?? .12, foot = o.foot ?? 0;
  for (const [a, k] of [[y0, -1], [y1, 1]]) { const b = a + k * e, za = z - foot, t = [[x - w, b, za + up], [x + w, b, za + up], [x + w, mid, z + rise + up], [x - w, mid, z + rise + up]]; s.quad(...(k < 0 ? t : [t[1], t[0], t[3], t[2]]), mat); for (const q of [-w, w]) s.quad([x + q, b, za - .1], [x + q, mid, z + rise - .1], [x + q, mid, z + rise + up], [x + q, b, za + up], wall); s.quad([x - w, b, za - .25], [x + w, b, za - .25], [x + w, b, za + up], [x - w, b, za + up], mat); }
}
// Long and short stones at both ends of a wall.
export function quoins(f, z0, z1, mat, o = {}) { const n = Math.max(3, Math.round((z1 - z0) / .62)), h = (z1 - z0) / n; for (let i = 0; i < n; i++) { const w = i % 2 ? .28 : .5; if (o.left !== 0) flat(f, 0, w, z0 + i * h + .02, z0 + (i + 1) * h - .02, .035, mat); if (o.right !== 0) flat(f, f.W - w, f.W, z0 + i * h + .02, z0 + (i + 1) * h - .02, .035, mat); } }
// A pointed or round-headed window on the face of a wall, for walls that have no hole there (gables, towers, naves). kind: 'point', 'round' or 'square'. bars: how many lights side by side.
export function lancet(f, m, u, v, w, h, o = {}) {
  const kind = o.kind ?? 'point', rise = kind === 'square' ? 0 : w * (kind === 'point' ? .85 : .5), k = o.edge ?? .16, N = kind === 'round' ? 3 : 2, half = (W, R) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return kind === 'round' ? [Math.cos(t * Math.PI / 2) * W, Math.sin(t * Math.PI / 2) * R] : [W * (1 - t ** 1.6), R * t]; }), glass = o.glass ?? m.glass, id = o.seed ?? .4, zs = v + h - rise;
  const fill = (W, z0, zq, R, d, mt, sd) => { f.quad([u - W, z0, d], [u + W, z0, d], [u + W, zq, d], [u - W, zq, d], mt, sd); if (!R) return; const p = half(W, R); for (let i = 0; i < N; i++) { const [a, b] = p[i], [c, e] = p[i + 1]; f.quad([u - a, zq + b, d], [u + a, zq + b, d], [u + c, zq + e, d], [u - c, zq + e, d], mt, sd); } };
  fill(w / 2 + k, v - k * .8, zs, rise ? rise + k * 1.3 : 0, .03, o.frame ?? m.stone); if (!rise) flat(f, u - w / 2 - k, u + w / 2 + k, zs, zs + k, .03, o.frame ?? m.stone); fill(w / 2, v, zs, rise, .05, knows(f.s, glass) ? pane(f.s, f, glass, u - w / 2, u + w / 2, v, v + h, .05, id, { glaze: 'none', kind: 'church', deep: .1, sash: o.frame ?? m.stone }) : glass, id);
  const n = o.bars ?? 1; for (let i = 1; i < n; i++) { const x = u - w / 2 + w * i / n; flat(f, x - .06, x + .06, v, zs + rise * (n === 2 ? .8 : .55), .065, o.bar ?? o.frame ?? m.stone); } if (o.cross) for (let i = 1; i <= o.cross; i++) { const z = v + (zs - v) * i / (o.cross + (rise ? .4 : 1)); flat(f, u - w / 2, u + w / 2, z - .045, z + .045, .065, o.bar ?? o.frame ?? m.stone); }
  if (o.boards) { const c = Math.max(2, Math.round(h / .6)); for (let i = 0; i < c; i++) flat(f, u - w / 2 - .1, u + w / 2 + .1, v + (h - rise * .4) * i / c, v + (h - rise * .4) * (i + .8) / c, .08, m.board, i * .13); }
}
// Slats in a belfry opening or a roof vent.
export function louvres(f, m, u, v, w, h, mat) { flat(f, u - w / 2 - .1, u + w / 2 + .1, v - .1, v + h + .1, .03, m.trim); flat(f, u - w / 2, u + w / 2, v, v + h, .045, m.dark); const n = Math.max(3, Math.round(h / .32)); for (let i = 0; i < n; i++) f.quad([u - w / 2, v + h * i / n, .1], [u + w / 2, v + h * i / n, .1], [u + w / 2, v + h * (i + .7) / n, .05], [u - w / 2, v + h * (i + .7) / n, .05], mat ?? m.wood, .3); }
// Four-sided spire on a square (o.broach keeps it square; 8 gives eight sides).
export function spire(s, x, y, z, half, h, mat, o = {}) {
  const e = o.eave ?? .2, R = half + e, tip = [x, y, z + h], n = o.sides ?? 8; if (n === 4) { const P4 = [[x - R, y - R, z], [x + R, y - R, z], [x + R, y + R, z], [x - R, y + R, z]]; for (let i = 0; i < 4; i++) s.tri(P4[i], P4[(i + 1) % 4], tip, mat); } else { const t = R * .414, zb = z + h * (o.skirt ?? .14), k = 1 - (o.skirt ?? .14) * .9, O = [[-t, -R], [t, -R], [R, -t], [R, t], [t, R], [-t, R], [-R, t], [-R, -t]].map(([a, b]) => [x + a * k * .9, y + b * k * .9, zb]), C = [[-R, -R], [R, -R], [R, R], [-R, R]].map(([a, b]) => [x + a, y + b, z]); for (let i = 0; i < 8; i++) s.tri(O[i], O[(i + 1) % 8], tip, mat); for (let i = 0; i < 4; i++) { const a = O[i * 2], b = O[i * 2 + 1], c = O[(i * 2 + 2) % 8]; s.quad(C[i], C[(i + 1) % 4], b, a, mat); s.tri(C[(i + 1) % 4], c, b, mat); } }
  if (o.under) s.box(x - R, y - R, z - .22, x + R, y + R, z, o.under); if (o.top) { s.box(x - .04, y - .04, z + h - .3, x + .04, y + .04, z + h + 1.1, o.top); if (o.top2 !== 0) s.quad([x - .32, y, z + h + .55], [x + .32, y, z + h + .55], [x + .32, y, z + h + .7], [x - .32, y, z + h + .7], o.top); }
}
// A stretch of wall along the front with an opening, and gate piers: villas, schools, churches.
export function piers(s, m, xs, y, h, w, mat, cap) { for (const x of xs) { s.box(x - w / 2, y, 0, x + w / 2, y + w, h, mat); s.box(x - w / 2 - .07, y - .0, h, x + w / 2 + .07, y + w + .07, h + .14, cap ?? m.stone); } }
export { ledge, flat };
export function disc(f, u, v, R, d, mat, n = 10) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; f.tri([u, v, d], [u + Math.cos(a) * R, v + Math.sin(a) * R, d], [u + Math.cos(b) * R, v + Math.sin(b) * R, d], mat, .3); } }
// Clock: a pale face, a dark rim, two hands.
export function clock(f, m, u, v, R) { disc(f, u, v, R * 1.14, .05, m.trim, 12); disc(f, u, v, R, .07, m.face ||= m.M('plain', 0xe8e2d0, { old: 0 }), 12); f.quad([u - .05, v, .09], [u + .05, v, .09], [u + .04, v + R * .85, .09], [u - .04, v + R * .85, .09], m.dark); f.quad([u, v - .05, .09], [u + R * .6, v + R * .2, .09], [u + R * .6, v + R * .2 + .08, .09], [u, v + .05, .09], m.dark); }
// Stone prop against a wall, with a sloping top.
export function buttress(f, u, z, d, mat, w = .5) { const a = u - w / 2, b = u + w / 2, k = z - d * 1.1; f.quad([a, 0, d], [b, 0, d], [b, k, d], [a, k, d], mat); f.quad([a, k, d], [b, k, d], [b, z, 0], [a, z, 0], mat); f.quad([a, 0, 0], [a, 0, d], [a, k, d], [a, z, 0], mat); f.quad([b, 0, d], [b, 0, 0], [b, z, 0], [b, k, d], mat); }
// Toothed parapet round a tower.
export function battlements(s, x0, y0, x1, y1, z, mat, floor, h = .7) { const t = .32; s.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], floor); for (const [a, b, c, d] of [[x0, y0, x1, y0 + t], [x0, y1 - t, x1, y1], [x0, y0 + t, x0 + t, y1 - t], [x1 - t, y0 + t, x1, y1 - t]]) { s.box(a, b, z - .1, c, d, z + h, mat); const L = Math.max(c - a, d - b), n = Math.max(2, Math.round(L / 1.15)), along = c - a > d - b; for (let i = 0; i < n; i++) { const p = L * (i + .22) / n, q = L * (i + .78) / n; along ? s.box(a + p, b, z + h, a + q, d, z + h + .55, mat) : s.box(a, b + p, z + h, c, b + q, z + h + .55, mat); } } }
