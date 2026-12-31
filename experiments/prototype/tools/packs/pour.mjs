// For tools/packs-check.mjs: the entries of a mod poured into the lists of today, so that the real economy can be
// played with them. It shows that an entry says all the rules want to know. In step 3 the rules read the registries
// themselves, and this file goes.
//   pour(game, [mods]) -> undo()
//   pour.settle(game, world, owner)     what the core will do for an owner on the first day
//   pour.crops(game, world, [mods])     what the step `make` will do for a use of land that names its fields
//   castOf(voice, id)                   a voice as trade/letters.mjs wants it
import * as R from '../../record.mjs';
import { GOODS, WAYS, GUESS, EATS, LAND, DIG } from '../../../../docs/design/models/goods-1900.mjs';
import { BASKET, HOUSE } from '../../sim/index.mjs';
import { recipe, made } from '../../sim/money.mjs';
import { KITS, ADDED, TABLES } from '../../kits/index.mjs';
import { LAST } from '../../kits/years.mjs';
import { CAST } from '../../trade/letters.mjs';
import { extend } from '../../world/extend.mjs';
import { fits } from '../../raise.mjs';
import { fill, holes } from '../../core/words.mjs';
import { at, pick, weight } from '../../core/time.mjs';
import { TOOLS, looks } from './door.mjs';

// "#9c5a44" as the drawings want it
const numbers = x =>
  typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)
    ? parseInt(x.slice(1), 16)
    : Array.isArray(x)
      ? x.map(numbers)
      : x && typeof x === 'object'
        ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, numbers(v)]))
        : x;

// A drawing knows its styles by name: only a 'bottle' kiln has bottles. So a style of another name, or with other
// numbers, is drawn as the one it is like, with its numbers put in the place of that one's for as long as it takes.
// What a style of a card comes to: { like: a style that the drawing has, numbers }
function resolved(G, id, name, seen = []) {
  const from = G.drawn[id],
    q = G.kits[id].styles?.[name],
    born = BORN[from] ?? new Set(Object.keys(G.kits[from]?.styles || {}));
  if (!q || seen.includes(name)) return { like: born.has(name) ? name : [...born][0], numbers: {} };
  const under =
    q.like && q.like !== name && G.kits[id].styles[q.like]
      ? resolved(G, id, q.like, [...seen, name])
      : { like: born.has(q.like) ? q.like : born.has(name) ? name : [...born][0], numbers: {} };
  return { like: under.like, numbers: { ...under.numbers, ...numbers(q.numbers ?? {}) } };
}
function dressed(G, id) {
  const from = G.drawn[id],
    own = from.includes(':');
  return (s, r, W, D, st) => {
    const name = Object.keys(G.kits[id].styles || {}).find(k => styled(G, id, k) === st.style),
      is = name && resolved(G, id, name),
      was = st.style;
    if (!own) {
      // One of ours is told what it always was
      if (!is) return G.drawings[from](s, r, W, D, st);
      const T = ADDED[from].styles,
        row = T[is.like];
      try {
        T[is.like] = { ...row, ...is.numbers };
        st.style = is.like;
        return G.drawings[from](s, r, W, D, st);
      } finally {
        T[is.like] = row;
        st.style = was;
        if (s.info) s.info.name = was;
      }
    }
    // One of a mod is told what the contract says
    if (is) st.style = is.like;
    const h = G.drawings[from](s, r, W, D, looks(st, is?.numbers), TOOLS);
    st.style = was;
    if (s.info && is) s.info.name = was;
    return h;
  };
}
// By what name a building has it written down
export const styled = (G, id, name) => {
  const from = G.drawn[id],
    q = G.kits[id].styles?.[name];
  return q && from !== id && !from.includes(':') && (q.numbers || !BORN[from]?.has(name)) ? `${id}/${name}` : name;
};
const BORN = Object.fromEntries(Object.entries(ADDED).map(([k, x]) => [k, new Set(Object.keys(x.styles))]));

// year: of the prices, and of what there is. all: everything, whenever it may come, for trying the drawings
export function pour(G, mods, { year = 1904, all = false } = {}) {
  const back = [];
  const put = (T, k, v) => {
    const was = T[k];
    T[k] = v;
    back.push(() => (was === undefined ? delete T[k] : (T[k] = was)));
  };
  const open = e =>
      all || (!(e.years && weight(e.years, year).early != null) && (e.timeline ?? 'history') === 'history'),
    ours = T => Object.entries(T).filter(([id, e]) => mods.includes(id.split(':')[0]) && id.includes(':') && open(e)),
    n = x => at(x, year);
  for (const [id, e] of ours(G.goods)) {
    put(GOODS, id, [n(e.price), e.travels]);
    if (!n(e.bought) || BASKET.includes(id)) continue;
    put(EATS, id, n(e.bought));
    BASKET.push(id);
    back.push(() => BASKET.splice(BASKET.indexOf(id), 1));
  }
  const worth = o => Object.entries(o || {}).reduce((s, [g, q]) => s + q * GOODS[g][0], 0);
  for (const [id, t] of ours(G.trades)) {
    put(WAYS, id, [t.makes, t.uses || {}, t.also || {}]);
    put(GUESS, id, [(n(t.work) * 5.4) / (GOODS[t.makes][0] + worth(t.also)), n(t.hands)]);
  }
  for (const [id, c] of ours(G.kits)) {
    const draw = dressed(G, id);
    put(KITS, id, [draw, ...c.size]);
    put(ADDED, id, { make: draw, W: c.size[0], D: c.size[1], stretch: c.stretch, uses: [c.for ?? 'works'] });
    put(TABLES, id, {});
    put(LAST, id, c.settles ?? 0);
  }
  for (const [id, v] of ours(G.words.voices)) put(CAST, id, castOf(v, id));
  // And what the mods have changed in the base game's own entries
  const touched = [...new Set(Object.keys(G.changed).map(k => k.replace(/^(\w+\/[^.]+)\..*$/, '$1')))]
    .map(k => [k.split('/')[0], k.split('/').slice(1).join('/')])
    .filter(([, id]) => !id.includes(':'));
  const of = kind => touched.filter(([k]) => k === kind).map(([, id]) => id);
  for (const id of of('goods')) {
    put(GOODS, id, [n(G.goods[id].price), G.goods[id].travels, GOODS[id]?.[2]]);
    if (G.goods[id].bought) put(EATS, id, n(G.goods[id].bought));
  }
  if (of('goods').length || of('trades').length)
    for (const [id, t] of Object.entries(G.trades)) {
      if (id.includes(':')) continue;
      if (t.digs) {
        put(DIG, id, [n(t.work), t.digs]);
        continue;
      }
      put(WAYS, id, [t.makes, t.uses || {}, t.also || {}]);
      put(GUESS, id, [(n(t.work) * 5.4) / (GOODS[t.makes][0] + worth(t.also)), n(t.hands)]);
    }
  for (const id of of('land')) put(LAND, id, [n(G.land[id].tonnes), n(G.land[id].work)]);
  for (const id of of('kits')) {
    const c = G.kits[id];
    if (HOUSE[id] && c.cost) put(HOUSE, id, { ...HOUSE[id], ...c.cost });
    if (ADDED[id])
      put(ADDED, id, { ...ADDED[id], W: c.size[0], D: c.size[1], stretch: c.stretch ?? ADDED[id].stretch });
    if (KITS[id]) put(KITS, id, [KITS[id][0], ...c.size]);
    if (KITS[id] && Object.values(c.styles).some(q => q.numbers || q.like)) put(KITS, id, [dressed(G, id), ...c.size]);
  }
  const forget = () => {
    for (const k in made) delete made[k];
  };
  // Only what a trade makes gets a price of its own today, and farms are down as makers of corn. Without this line
  // nobody would know that there is fruit to be had here
  forget();
  for (const [, l] of ours(G.land)) recipe('grain').also[l.gives] = 0;
  // Pounds of buildings and machines for each tonne a month, where the trade says so
  for (const [id, t] of Object.entries(G.trades))
    if (t.plant && (id.includes(':') ? WAYS[id] && mods.includes(id.split(':')[0]) : of('trades').includes(id)))
      recipe(id).plant = n(t.plant);
  back.unshift(forget); // the last thing to be undone
  return () => back.reverse().forEach(f => f());
}

// Hectares of each place that have been put to this use already
const fields = (w, use) => {
  const ha = Object.fromEntries(Object.keys(w.places).map(p => [p, 0]));
  if (use?.field)
    for (const f of Object.values(w.fields)) if (f.gone == null && f.kind === use.field) ha[f.place] += f.ha;
  return ha;
};
const best = o => Object.keys(o).sort((a, b) => o[b] - o[a])[0];
const total = o => Object.values(o).reduce((a, b) => a + b, 0);
// Where a trade is best placed: by the heaviest thing it uses that is made, dug or grown here; else in the largest town
export function placeFor(G, w, t) {
  for (const [good] of Object.entries(t.uses || {}).sort((a, b) => b[1] - a[1])) {
    const at = Object.fromEntries(Object.keys(w.places).map(p => [p, 0]));
    for (const f of Object.values(w.firms)) {
      const made = G.trades[f.way]?.makes ?? G.land[f.way]?.gives;
      if (made === good) at[f.place] += f.size;
      // Works stand where their clay, stone or sand is, so where one is there is some
      if (G.trades[good]?.digs && G.trades[f.way]?.uses?.[good]) at[f.place] += f.size * G.trades[f.way].uses[good];
    }
    const use = Object.values(G.land).find(l => l.gives === good && l.field);
    for (const [p, ha] of Object.entries(fields(w, use))) at[p] += (ha * (use?.tonnes ?? 0)) / 12;
    if (total(at) > 0) return { place: best(at), why: `for the ${good}`, tonnes: total(at) / t.uses[good] };
  }
  const people = Object.fromEntries(Object.keys(w.places).map(p => [p, R.totals(w, p).people]));
  return { place: best(people), why: 'for the people, since nothing it uses is made here', tonnes: Infinity };
}
// Puts an owner there on the first day, with the works if there is one. Says where and why
pour.settle = (G, w, id) => {
  const o = G.owners[id];
  R.addParty(w, { id, name: o.name, kind: o.kind ?? 'person', cash: o.cash ?? 0 });
  if (!o.works) return null;
  const t = G.trades[o.works.trade];
  if (!t) return { why: 'a use of land for a works: not tried' };
  const found = o.works.place ? { place: o.works.place, why: 'as it says', tonnes: Infinity } : placeFor(G, w, t),
    { place } = found,
    // Whole tonnes, but for somebody who makes a few hundredweight
    most = Math.min(at(t.hands, 1904) / at(t.work, 1904), found.tonnes),
    size = o.works.size ?? (most >= 3 ? Math.round(most) : +most.toPrecision(2));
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
  if (look) b.style = styled(G, t.kit, look.id);
  w.firms[id].building = b.id;
  return { firm: w.firms[id], place, size, why: found.why };
};
// A month's crop of every use of land that names its fields
pour.crops = (G, w, mods) => {
  for (const [id, use] of Object.entries(G.land)) {
    if (!id.includes(':') || !mods.includes(id.split(':')[0]) || !use.field) continue;
    for (const [p, ha] of Object.entries(fields(w, use))) {
      const farms = Object.values(w.firms).find(f => f.place === p && f.way === 'grain');
      if (farms) farms.stock[use.gives] = (farms.stock[use.gives] || 0) + (ha * use.tonnes) / 12;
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
