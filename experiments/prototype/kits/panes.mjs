// Windows, doors and marks on walls that know where their own lower left corner is and how big they are, so that the
// shader can draw what is in them (../../buildings/facing.mjs). Each has a material of its own; a material costs 48
// bytes and no triangles.
// The slow tracer draws them too, more simply. Whatever is turned with a building turns `spot` with it: turn() in
// buildings/lots.mjs.
import { hypot, pow } from '../core/sums.mjs';
export const GLAZE = { two: 0, six: 1, case: 2, one: 3, lat: 4, shop: 5, mill: 6, none: 7 },
  KIND = { home: 0, shop: 1, church: 2, works: 3 };
// skin: what a wall is finished with, or what is marked on it
export const SKIN = {
  render: 2,
  paint: 3,
  stone: 4,
  door: 5,
  iron: 6,
  sign: 8,
  bricked: 9,
  roofline: 10,
  soot: 11,
  pipe: 12,
  sill: 13,
  corner: 14,
  cornerR: 15,
};
// Which load of slates or tiles a roof came from, above 0 to 1: facing.mjs makes its quiet tint of it. The same for
// what was built about the same time in the same corner of a place. hex: another colour of roof on the same building is
// a repair or a later wing, and may come from elsewhere.
// tints: a quiet colour of its own for each roof. windows: drawn in the shader, with curtains and goods. The user said
// yes to both on 30 December. A place has to be drawn again after a change here.
export const TRY = { tints: true, windows: true };
const hash = (...k) => {
  let h = 2166136261;
  for (const v of k) {
    h = Math.imul(h ^ Math.round(v), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
  }
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
export function loadOf(st, hex) {
  if (!TRY.tints || st.quarter === undefined) return 0;
  const at = [st.quarter, Math.floor((st.built ?? 1860) / 10)];
  st.roofed ??= hex;
  return 0.001 + 0.998 * (hex !== st.roofed && hash(...at, hex) < 0.4 ? hash(...at, hex, 7) : hash(...at));
}
export const knows = (s, mat) => TRY.windows && !!s && s.mats[mat].type === 'glass';
const spotted = (s, mat, f, u0, u1, v0, v1, d, o) => {
  const { org, ...m } = s.mats[mat];
  return s.mats.push({ org, ...m, spot: s.xf(...f.at(u0, v0, d)), wide: u1 - u0, high: v1 - v0, ...o }) - 1;
};
// Glass with its sash and bars. sash: a material whose colour the wood takes, or for a shop the colour of what it
// sells. deep: how far the glass lies behind the wall.
export function pane(s, f, glass, u0, u1, v0, v1, d, seed, { glaze = 'two', deep = 0.15, sash, ...o } = {}) {
  const { kind = 'home', trade = 0 } = o.kind ? o : (s.room ?? o);
  return spotted(s, glass, f, u0, u1, v0, v1, d, {
    c: s.mats[sash].c,
    glaze: GLAZE[glaze] + 8 * KIND[kind] + 32 * trade + Math.max(0.01, Math.min(0.9, deep)),
  });
}
// What stands behind the glass of a workplace: workroom() in facing.mjs.
export const WHERE = { works: 0, looms: 1, soot: 2, school: 3, station: 4, green: 5, vats: 6, levers: 7 };
const ROOMS = { mill: 'looms', foundry: 'soot', brewery: 'vats', school: 'school', station: 'station' },
  HOMES = new Set(['farmyard', 'villa', 'cottage', 'terrace', 'shop', 'inn', 'barn', 'common']),
  IRONWORK = {
    works: 0x8d8778,
    looms: 0xb4ae9e,
    soot: 0x3e3a35,
    vats: 0xa9a290,
    green: 0xd9d6ca,
    levers: 0xcfc9b8,
    school: 0xc9c3b2,
    station: 0xc9c3b2,
  };
// Every pane a kit has drawn as plain glass learns where it is, how big, and what is behind it. raise() calls this for
// every building, before it is turned to its street. Water in tanks and troughs is glass too, but lies flat, and stays
// as it is.
export function glazeAll(s, kit) {
  if (!TRY.windows) return;
  const P = s.pos,
    at = i => [0, 3, 6].map(k => [P[i * 9 + k], P[i * 9 + k + 1], P[i * 9 + k + 2]]),
    normal = ([a, b, c]) => {
      const u = b.map((v, k) => v - a[k]),
        v = c.map((w, k) => w - a[k]),
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        l = hypot(...n) || 1;
      return n.map(x => x / l);
    },
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    mids = new Map();
  const plain = i => {
      const m = s.mats[s.mat[i]];
      return m.type === 'glass' && !m.spot;
    },
    green = m => m.c[1] > m.c[0] * 1.2 && m.c[1] > 0.15;
  for (let i = 0; i < s.n; i++)
    if (plain(i) && green(s.mats[s.mat[i]])) {
      const q = mids.get(s.mat[i]) || [0, 0, 0];
      for (const p of at(i)) {
        q[0] += p[0];
        q[1] += p[1];
        q[2]++;
      }
      mids.set(s.mat[i], q);
    }
  for (let i = 0; i < s.n;) {
    if (!plain(i)) {
      i++;
      continue;
    }
    const k = s.mat[i],
      m = s.mats[k],
      sd = s.seed[i];
    let n = normal(at(i)),
      j = i + 1,
      pts = at(i);
    const d = dot(n, pts[0]);
    while (j < s.n && s.mat[j] === k && s.seed[j] === sd && at(j).every(p => Math.abs(dot(n, p) - d) < 0.004))
      pts.push(...at(j++));
    const from = i;
    i = j;
    if (Math.abs(n[2]) > 0.97) continue;
    const mid = mids.get(k),
      c = pts[0].map((_, a) => pts.reduce((t, p) => t + p[a], 0) / pts.length);
    if (
      n[2] < -0.05 ||
      (Math.abs(n[2]) <= 0.05 && mid && (c[0] - mid[0] / mid[2]) * n[0] + (c[1] - mid[1] / mid[2]) * n[1] < 0)
    )
      n = n.map(v => -v);
    if (!mid && Math.abs(n[2]) <= 0.05) {
      const inn = k =>
        s.masses.some(m => {
          const p = c.map((v, a) => v + n[a] * k);
          return p[0] > m[0] && p[0] < m[3] && p[1] > m[1] && p[1] < m[4] && p[2] > m[2] && p[2] < m[5];
        });
      if (inn(0.5) && !inn(-0.5)) n = n.map(v => -v);
    } // some discs are wound the other way: the house is behind the glass
    const l = hypot(n[0], n[1]),
      T = [-n[1] / l, n[0] / l, 0],
      V = [n[1] * T[2] - n[2] * T[1], n[2] * T[0] - n[0] * T[2], n[0] * T[1] - n[1] * T[0]],
      U = pts.map(p => dot(p, T)),
      W = pts.map(p => dot(p, V)),
      u0 = Math.min(...U),
      v0 = Math.min(...W),
      e = dot(n, pts[0]),
      wide = Math.max(...U) - u0,
      high = Math.max(...W) - v0;
    if (wide < 0.12 || high < 0.12) continue;
    const name = mid
        ? 'green'
        : (s.room?.as ??
          (kit === 'station' ? 'levers' : ROOMS[kit]) ??
          (HOMES.has(kit) ? null : kit === 'church' ? null : 'works')),
      church = kit === 'church',
      slope = n[2] > 0.15,
      hex = IRONWORK[name ?? 'works'],
      sash = [16, 8, 0].map(b => {
        const v = ((hex >> b) & 255) / 255;
        return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4);
      });
    const { org, ...o } = m,
      code =
        (name
          ? GLAZE[slope && !mid ? 'shop' : 'mill'] + 8 * KIND.works + 32 * WHERE[name]
          : GLAZE.none + (church ? 8 * KIND.church : 0)) + (slope ? 0.03 : 0.12),
      at0 = [0, 1, 2].map(a => T[a] * u0 + V[a] * v0 + n[a] * e),
      id =
        s.mats.push({
          org,
          ...o,
          c: name ? sash : church ? [0.06, 0.058, 0.055] : m.c,
          spot: at0,
          wide,
          high,
          glaze: code,
        }) - 1;
    for (let q = from; q < j; q++) s.mat[q] = id;
  }
}
export function setPane(s, f, glass, u0, u1, v0, v1, d, seed, o) {
  f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], pane(s, f, glass, u0, u1, v0, v1, d, seed, o), seed);
}
export function leaf(s, f, mat, u0, u1, v0, v1, d) {
  if (!s) return f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], mat);
  f.quad(
    [u0, v0, d],
    [u1, v0, d],
    [u1, v1, d],
    [u0, v1, d],
    spotted(s, mat, f, u0, u1, v0, v1, d, { skin: SKIN.door }),
  );
}
// A mark on a wall: a thin sheet over it, in the wall's own material.
export function mark(s, f, wall, what, u0, u1, v0, v1, d = 0.014, o = {}) {
  f.quad(
    [u0, v0, d],
    [u1, v0, d],
    [u1, v1, d],
    [u0, v1, d],
    spotted(s, wall, f, u0, u1, v0, v1, d, { part: undefined, ivy: 0, soot: 0, skin: SKIN[what], ...o }),
  );
}
