// Any of Life's models standing still in a kit's own scene, so that a beast in the drawn picture is the very one that
// walks about in the live one.
//   still(s, 'cow', { x, y, z, a, seed, coat, level })     s: a Scene from buildings/core.mjs, in the frame the kit is
//   drawing in. a: which way it looks. level: 0 every detail, 1 (the usual) about 250 to 450 triangles, 2 for far away.
// kind: any name in KINDS ('cow', 'horse', 'shire', 'cob', 'sheep', 'cart', 'cart:hay', 'waggon', 'man', ...). coat, B,
// C: hex colours for slots 1, 2 and 3; left out, seed picks a coat of the kind.
import { make, COATS, DRESS } from './models.mjs';
import { M } from './model.mjs';
import { srgb } from '../../buildings/shade.mjs';
import { dull } from '../kits/land-lines.mjs';
import { cos, sin } from '../core/sums.mjs';
const KIN = { cow: 'cow', sheep: 'sheep', horse: 'horse', shire: 'horse', cob: 'horse', ridden: 'horse' },
  name = Object.fromEntries(Object.entries(M).map(([k, v]) => [v, k])),
  h1 = n => {
    const x = sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
const LOOK = {
  horse: { type: 'hide' },
  cattle: { type: 'hide' },
  fleece: { type: 'hide', wool: 1 },
  hair: { type: 'hide' },
  leather: { type: 'rough', board: 0 },
  board: { type: 'rough' },
  iron: { type: 'rough', board: 0 },
  canvas: { type: 'canvas' },
  sack: { type: 'canvas' },
  coal: { type: 'heap', size: 0.11 },
  hay: { type: 'heap', size: 0.14, long: 1 },
  straw: { type: 'wicker' },
  brick: { type: 'heap', size: 0.12, long: 0.5 },
  plain: { type: 'rough', board: 0 },
};
export function still(s, kind, { x = 0, y = 0, z = 0, a = 0, seed = 1, coat, B, C, level = 1, size = 1 } = {}) {
  const m = make(kind, level),
    f = new Float32Array(m.buf),
    u8 = new Uint8Array(m.buf),
    kin = KIN[kind],
    own = h1(seed),
    L = kin ? COATS[kin] : DRESS.coat,
    one = [1, 1, 1],
    tints = [
      one,
      dull(coat ?? L[Math.floor(h1(seed + 3) * L.length)]),
      dull(B ?? DRESS.trousers[seed % DRESS.trousers.length]),
      C == null ? null : dull(C),
    ],
    mats = new Map(),
    c = cos(a) * size,
    n = sin(a) * size,
    from = s.n;
  const mat = (of, slot, col, low) => {
      const key = of + '|' + slot + '|' + col + '|' + low;
      if (mats.has(key)) return mats.get(key);
      const T = tints[slot] || one,
        k = low ? 0.36 : 1,
        q = [0, 1, 2].map(i => Math.min(0.9, (u8[col + i] / 255) ** 2 * T[i] * k)),
        look = LOOK[name[of]] || { type: 'cloth' },
        more =
          of === M.cattle && own < 0.6
            ? { patches: 0.2 + 0.4 * own, c2: srgb(0xb4aa98) }
            : look.type === 'heap'
              ? { c2: q.map(v => Math.min(0.9, v * 1.6)) }
              : {},
        v = s.material({ c: q, age: 0.4, ...look, ...more });
      mats.set(key, v);
      return v;
    },
    colour = new Map(),
    at = i => [x + c * f[i * 6] - n * f[i * 6 + 1], y + n * f[i * 6] + c * f[i * 6 + 1], z + f[i * 6 + 2] * size];
  for (let t = 0; t < m.index.length; t += 3) {
    const [i, j, k] = [m.index[t], m.index[t + 1], m.index[t + 2]],
      o = i * 24,
      slot = u8[o + 19],
      of = u8[o + 21];
    if (slot > 3 || (slot === 3 && !tints[3])) continue;
    const hue = `${u8[o + 16]},${u8[o + 17]},${u8[o + 18]}`;
    if (!colour.has(hue)) colour.set(hue, o + 16);
    const low =
      of === M.horse && own > 0.3 && f[i * 6 + 2] < 0.56 && f[j * 6 + 2] < 0.62 && f[k * 6 + 2] < 0.62 ? 1 : 0;
    s.tri(at(i), at(j), at(k), mat(of, slot, colour.get(hue), low), h1(seed + t));
  }
  if (level < 2) s.smooth(from, 75);
  return s;
}
export { COATS };
