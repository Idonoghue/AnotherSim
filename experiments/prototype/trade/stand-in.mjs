// A small economy in the README's shape, only so that trade/ can be tried before sim/ exists: prices that wander, works
// that run or don't, people who eat. Not the game's economy.
import { GOODS, EATS, WAGE, DIG, wayOf, worthAt } from './goods.mjs';
import { clamp, hash, haul, last, sum, people, plan } from './books.mjs';
const bell = (...k) => Math.sqrt(-2 * Math.log(1 - hash(...k, 'a'))) * Math.cos(2 * Math.PI * hash(...k, 'b')),
  r2 = x => Math.round(x * 100) / 100;
const slump = (w, g, t) => {
  const at = 10 + Math.floor(hash(w.seed, 'slump') * 60),
    deep = 0.1 + 0.16 * hash(w.seed, 'deep');
  return t >= at && t < at + 18 && GOODS[g][1] === 'light' ? 1 - deep : 1;
};
const drift = (w, t) => {
  for (const g in GOODS)
    w.econ.world[g] *= Math.exp(
      0.02 * bell(w.seed, g, t) - 0.1 * Math.log(w.econ.world[g] / (GOODS[g][0] * slump(w, g, t))),
    );
};
export function start(w) {
  w.econ = {
    wage: WAGE,
    bank: 4,
    world: Object.fromEntries(Object.keys(GOODS).map(g => [g, GOODS[g][0]])),
    prices: {},
    stock: {},
    made: {},
    used: {},
    links: {},
    history: [],
    news: [],
  };
  for (let t = -24; t < 0; t++) {
    drift(w, t);
    w.econ.history.push({ t, world: { ...w.econ.world } });
  }
  for (const f of Object.values(w.firms)) {
    const k = wayOf(f.way),
      worth = worthAt({ [k.out]: 1, ...k.also }, g => GOODS[g][0]) * f.size;
    f.base = worth * 1.5;
    f.cash = Math.round(f.base * (0.15 + 1.2 * hash(w.seed, f.id, 'cash')));
    f.skill = 0.94 + 0.12 * hash(w.seed, f.id, 'skill');
  }
  w.t--;
  month(w);
  w.econ.history.pop();
  return w;
}
export function month(w) {
  const E = w.econ,
    places = Object.keys(w.places);
  if (w.t >= 0) drift(w, w.t);
  for (const p of places) {
    E.made[p] = {};
    E.used[p] = {};
    E.stock[p] = {};
  }
  const put = (o, p, g, q) => {
    o[p][g] = (o[p][g] || 0) + q;
  };
  for (const p of places) {
    const n = people(w, p);
    for (const g in EATS) {
      const q = (n * EATS[g]) / 12;
      put(E.used, p, g, q);
      if (GOODS[g][1] === 'local' && g === 'bread') {
        put(E.made, p, g, q);
        put(E.used, p, 'flour', q * 0.75);
        put(E.used, p, 'coal', q * 0.15);
      }
    }
    put(E.used, p, 'coal', n * 0.06);
  }
  for (const p of places) {
    E.prices[p] = {};
    const h = haul(w, p),
      own = new Set(
        Object.values(w.firms)
          .filter(f => f.open && f.place === p)
          .map(f => wayOf(f.way).out),
      );
    for (const g in GOODS)
      E.prices[p][g] =
        GOODS[g][1] === 'local' || (DIG[g] && g !== 'coal' && g !== 'ore')
          ? E.world[g]
          : GOODS[g][1] === 'heavy' && own.has(g)
            ? Math.max(E.world[g] * 0.7, E.world[g] - h * 0.5)
            : E.world[g] + h;
  }
  for (const f of Object.values(w.firms)) {
    if (!f.open) {
      f.hands = f.out = 0;
      continue;
    }
    const k = wayOf(f.way),
      sell = g => (GOODS[g][1] === 'light' ? E.world[g] - haul(w, f.place) : E.prices[f.place][g]),
      price = sell(k.out) + worthAt(k.also, sell),
      goods = worthAt(k.use, g => E.prices[f.place][g]) / (0.5 + 0.5 * f.skill),
      wages = (k.work * E.wage) / f.skill,
      keep = 0.09 * f.size * GOODS[k.out][0];
    let out = f.size * plan(f.out ? f.out / f.size : 1, price, goods + wages);
    if (f.keep) out = Math.max(out, Math.min(f.size, f.keep / (k.work / f.skill)));
    const profit = out * (price - goods - wages) - keep;
    f.cash += profit;
    f.out = r2(out);
    f.hands = Math.round((out * k.work) / f.skill);
    f.books.push({
      t: w.t,
      price: r2(price),
      goods: r2(goods),
      wages: r2(wages),
      keep: r2(keep),
      profit: Math.round(profit),
      out: r2(out),
      hands: f.hands,
    });
    if (f.books.length > 60) f.books.shift();
    put(E.made, f.place, k.out, out);
    for (const [g, q] of Object.entries(k.also)) put(E.made, f.place, g, q * out);
    for (const [g, q] of Object.entries(k.use)) put(E.used, f.place, g, q * out);
    if ((w.t + 2) % 12 === 2 && w.t > 2 && f.cash > f.base) f.cash -= (f.cash - f.base) * 0.4;
    if (f.cash < -0.5 * f.base) {
      f.open = false;
      f.hands = f.out = 0;
      E.news.push([w.t, `${f.name} has closed`]);
    }
  }
  w.parties.administration.cash += 120;
  w.parties.landlords.cash += 40;
  E.history.push({ t: w.t, world: { ...E.world } });
  w.t++;
}
