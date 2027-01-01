// For tools/packs-check.mjs: the real economy played with a mod. Goods, trades and uses of land are read from the
// registries by the rules themselves, and the cards of kits; drawings, voices and what an owner brings are still poured
// into the lists of today.
// In step 3 that goes too, and this file with it.
//   pour(game, [mods]) -> undo()
//   pour.settle(game, world, owner)     what the core will do for an owner on the first day
//   pour.crops(game, world, [mods])     what the step `make` will do for a use of land that names its fields
//   castOf(voice, id)                   a voice as trade/letters.mjs wants it
import * as R from '../../record.mjs';
import { play } from '../../kits/index.mjs';
import { CAST } from '../../trade/letters.mjs';
import { extend } from '../../world/extend.mjs';
import { fits } from '../../core/room.mjs';
import { fill, holes } from '../../core/words.mjs';
import { pick } from '../../core/time.mjs';
import { acre } from '../../sim/goods.mjs';
import { fields, seat } from '../../sim/newcomers.mjs';
import { TOOLS, looks } from './door.mjs';

// Everything the mods bring, whenever it may come: the rules know by themselves what there is by now
export function pour(G, mods) {
  const back = [];
  const put = (T, k, v) => {
    const was = T[k];
    T[k] = v;
    back.push(() => (was === undefined ? delete T[k] : (T[k] = was)));
  };
  const ours = T => Object.entries(T).filter(([id]) => mods.includes(id.split(':')[0]) && id.includes(':'));
  // One of a mod is told what the contract says
  back.push(play(G, (from, numbers) => (s, r, W, D, st) => G.drawings[from](s, r, W, D, looks(st, numbers), TOOLS)));
  for (const [id, v] of ours(G.words.voices)) put(CAST, id, castOf(v, id));
  return () => back.reverse().forEach(f => f());
}

// Puts an owner there on the first day, with the works if there is one. Says where and why
pour.settle = (G, w, id) => {
  const o = G.owners[id];
  R.addParty(w, { id, name: o.name, kind: o.kind ?? 'person', cash: o.cash ?? 0 });
  if (!o.works) return null;
  const t = G.trades[o.works.trade];
  if (!t) return { why: 'a use of land for a works: not tried' };
  const { place, size, why } = seat(w, o);
  if (!w.places[place]) return { why: `there is no place ${place} in this region` };
  let p = R.plotsIn(w, place).find(p => !p.building && p.use === 'works' && fits(t.kit, p.poly, p.street));
  if (!p) {
    const x = extend(w, { place, use: 'works', size: G.kits[t.kit].size.map(v => v * 1.15), owner: id });
    if (!x.ok) return { why: `there is no ground for it in ${w.places[place].name}: ${x.why}` };
    p = w.plots[x.plots[0]];
  }
  R.sell(w, p.id, id);
  w.firms[id] = {
    id,
    name: o.name,
    owner: id,
    way: o.works.trade,
    place,
    building: null,
    cash: 0,
    size,
    hands: 0,
    out: 0,
    books: [],
    open: true,
  };
  const b = R.build(w, p.id, { kit: t.kit, firm: id, built: 1874 });
  // Which of its looks it has is chosen now, for the year in which it went up, and written down
  const look = pick(G, { seed: w.seed, starts: [1874, 1], t: 0, firms: w.firms }, G.kits[t.kit].styles || {}, b.id, {
    strand: 'works',
  });
  if (look) b.style = look.id;
  w.firms[id].building = b.id;
  return { firm: w.firms[id], place, size, why };
};
// A month's crop of every use of land that names its fields
pour.crops = (G, w, mods) => {
  for (const [id, use] of Object.entries(G.land)) {
    if (!id.includes(':') || !mods.includes(id.split(':')[0]) || !use.field) continue;
    for (const [p, ha] of Object.entries(fields(w, use))) {
      const farms = Object.values(w.firms).find(f => f.place === p && f.way === 'grain');
      if (farms) farms.stock[use.gives] = (farms.stock[use.gives] || 0) + (ha * acre(w, id).tonnes) / 12;
    }
  }
};

// ---- Voices
const REASONS = ['fall', 'short', 'road', 'idle', 'rates', 'plots', 'works', 'ahead'],
  LISTS = ['tale', 'end', 'aside', 'past', ...REASONS],
  SHORT = [[['ask']], [['ask', 'end']], [['past', 'ask']], [['ask', 'aside']], [['ask']]];
const line = (x, topic) => {
  const o = typeof x === 'string' ? { say: x } : { ...x };
  o.topic = [o.topic ?? topic].flat();
  if (typeof o.say === 'string') {
    const text = o.say,
      { needs } = holes(text);
    if (/enclose|other sheet/.test(text)) o.topic = [...o.topic, 'enclosed'];
    o.say = F => fill(text, F);
    o.when ??= F => needs.every(k => F[k]);
  }
  return o;
};
export function castOf(v, id) {
  const { first = {}, ...rest } = v,
    c = { minds: 0.4, shapes: SHORT, ...rest };
  for (const s of LISTS)
    c[s] = [
      ...(rest[s] || []).map(x => line(x, REASONS.includes(s) ? 'ask' : s)),
      ...[first[s] ?? []].flat().map(x => ({ ...line(x, 'ask'), first: true })),
    ].map((x, i) => ({ ...x, id: `${id}.${s}.${i}` }));
  return c;
}
