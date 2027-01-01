// How the game chose until the core did it in one way (core/time.mjs): kept word for word, so that in-time.mjs can hold
// the one against the other. Nothing else may use it.
import { SIGNS } from '../../kits/signs.mjs';
import { tradeOf } from '../../kits/homes-shop.mjs';
import { rng } from '../../../buildings/core.mjs';
export { pickStyle } from '../../../buildings/walkup.mjs'; // the works' way. The old pages still draw by it

// A house's style: any that was built around that year, or else the nearest
export function pick(r, T, st, W) {
  const roll = r();
  if (T[st.style]) return st.style;
  const y = st.built,
    fit = n => !T[n].min || W >= T[n].min;
  let N = Object.keys(T).filter(n => fit(n) && (y == null || (y >= T[n].built[0] - 3 && y <= T[n].built[1] + 3)));
  if (!N.length) {
    const far = n => Math.max(T[n].built[0] - y, y - T[n].built[1]);
    N = Object.keys(T)
      .filter(fit)
      .sort((a, b) => far(a) - far(b))
      .slice(0, 1);
  }
  let t = roll * N.reduce((a, n) => a + (T[n].odds ?? 1), 0);
  for (const n of N) if ((t -= T[n].odds ?? 1) <= 0) return n;
  return N.at(-1);
}
// The sign on a shop, an inn or a works: its number, or -1
const kindOf = b => (b.kit === 'shop' ? tradeOf(b.seed) : b.kit);
export function signOf(w, b) {
  if (!SIGNS.some(q => q.kind === b.kit) && b.kit !== 'shop') return -1;
  const works = p => !!w.parties?.[p] && Object.values(w.firms || {}).some(f => f.owner === p && f.open),
    street = w.plots[b.plot]?.on;
  const L = Object.values(w.buildings)
      .filter(q => q.place === b.place && (q.kit === 'shop' || q.kit === 'inn') && w.plots[q.plot]?.on === street)
      .sort((p, q) => p.built - q.built || (p.id < q.id ? -1 : 1)),
    taken = new Set();
  if (!L.includes(b)) L.push(b);
  for (const q of L) {
    const kind = kindOf(q),
      can = SIGNS.map((_, i) => i).filter(i => SIGNS[i].kind === kind && (!SIGNS[i].owner || works(SIGNS[i].owner))),
      at = Math.floor(rng(q.seed * 13 + 5)() * can.length),
      i = can.map((_, k) => can[(at + k) % can.length]).find(k => !taken.has(k)) ?? -1;
    if (i >= 0) taken.add(i);
    if (q === b) return i;
  }
  return -1;
}
// What each class of street was drawn with, and a made and a hard road laid with
export const SURFACE = {
  road: 'gravel',
  main: 'setts',
  street: 'gravel',
  lane: 'dirt',
  steps: 'flags',
  path: 'earth',
  'hard road': 'setts',
};
