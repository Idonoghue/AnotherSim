// For tools/packs-check.mjs: the entries of a mod poured into the lists of today, so that the real economy can be
// played with them. It shows that an entry says all the rules want to know. In step 3 the rules read the registries
// themselves, and this file goes.
//   pour(game, [mods]) -> undo()
//   pour.settle(game, world, owner)     what the core will do for an owner with a works, on the first day
//   pour.orchards(game, world)          what the step `make` will do for a use of land that names its fields
//   castOf(voice, id)                   a voice as trade/letters.mjs wants it
import * as R from '../../record.mjs';
import { GOODS, WAYS, GUESS, EATS } from '../../../../docs/design/models/goods-1900.mjs';
import { BASKET } from '../../sim/index.mjs';
import { recipe } from '../../sim/money.mjs';
import { KITS, ADDED, TABLES } from '../../kits/index.mjs';
import { LAST } from '../../kits/years.mjs';
import { CAST } from '../../trade/letters.mjs';
import { extend } from '../../world/extend.mjs';
import { fits } from '../../raise.mjs';
import { fill, holes } from '../../core/words.mjs';
import { TOOLS } from './door.mjs';

export function pour(G, mods) {
  const back = [];
  const put = (T, k, v) => {
    T[k] = v;
    back.push(() => delete T[k]);
  };
  const ours = T => Object.entries(T).filter(([id]) => mods.includes(id.split(':')[0]) && id.includes(':'));
  for (const [id, e] of ours(G.goods)) {
    put(GOODS, id, [e.price, e.travels]);
    if (!e.bought) continue;
    put(EATS, id, e.bought);
    BASKET.push(id);
    back.push(() => BASKET.splice(BASKET.indexOf(id), 1));
  }
  const worth = o => Object.entries(o || {}).reduce((s, [g, q]) => s + q * GOODS[g][0], 0);
  for (const [id, t] of ours(G.trades)) {
    put(WAYS, id, [t.makes, t.uses || {}, t.also || {}]);
    put(GUESS, id, [(t.work * 5.4) / (GOODS[t.makes][0] + worth(t.also)), t.hands]);
  }
  // Only what a trade makes gets a price of its own today, and farms are down as makers of corn. Without this line
  // nobody would know that there is fruit to be had here
  for (const [, l] of ours(G.land)) put(recipe('grain').also, l.gives, 0);
  for (const [id, c] of ours(G.kits)) {
    const draw = (...a) => G.drawings[G.drawn[id]](...a, TOOLS);
    put(KITS, id, [draw, ...c.size]);
    put(ADDED, id, { make: draw, W: c.size[0], D: c.size[1], stretch: c.stretch, uses: [c.for ?? 'works'] });
    put(TABLES, id, {});
    put(LAST, id, c.settles ?? 0);
  }
  for (const [id, v] of ours(G.words.voices)) put(CAST, id, castOf(v, id));
  return () => back.reverse().forEach(f => f());
}

const orchards = (G, w, use) => {
  const ha = Object.fromEntries(Object.keys(w.places).map(p => [p, 0]));
  for (const f of Object.values(w.fields)) if (f.gone == null && f.kind === use.field) ha[f.place] += f.ha;
  return ha;
};
const fruit = G => Object.values(G.land).find(l => l.field === 'orchard');
pour.settle = (G, w, id) => {
  const o = G.owners[id],
    t = G.trades[o.works.trade],
    use = Object.values(G.land).find(l => t.uses[l.gives]),
    ha = orchards(G, w, use),
    place = Object.keys(ha).sort((a, b) => ha[b] - ha[a])[0],
    all = Object.values(ha).reduce((a, b) => a + b, 0),
    size = Math.round(Math.min(t.hands / t.work, (all * use.tonnes) / 12 / t.uses[use.gives]));
  R.addParty(w, { id, name: o.name, kind: o.kind ?? 'person', cash: o.cash ?? 0 });
  let p = R.plotsIn(w, place).find(p => !p.building && p.use === 'works' && fits(t.kit, p.poly, p.street));
  if (!p) {
    const x = extend(w, { place, use: 'works', size: G.kits[t.kit].size.map(v => v * 1.15), owner: id });
    if (!x.ok) throw Error(x.why);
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
  w.firms[id].building = R.build(w, p.id, { kit: t.kit, firm: id, built: 1874 }).id;
  return w;
};
pour.orchards = (G, w) => {
  const use = fruit(G);
  for (const [p, ha] of Object.entries(orchards(G, w, use))) {
    const farms = Object.values(w.firms).find(f => f.place === p && f.way === 'grain');
    if (farms) farms.stock[use.gives] = (farms.stock[use.gives] || 0) + (ha * use.tonnes) / 12;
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
