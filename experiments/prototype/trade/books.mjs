// The one file in trade/ that knows how the simulation writes things down. If a shape in the record or world.econ
// moves, it moves here and nowhere else.
// Reads only, apart from move(), lendOut(), callIn() and hold(). Those go through sim/money.mjs, so no pound is made or
// lost here.
import { wayOf, worthAt } from './goods.mjs';
import { listed, travels } from '../sim/goods.mjs';
import * as S from '../sim/index.mjs';
import { pay, draw, lend, repayLoan, account } from '../sim/money.mjs';
import { exp, log, pow } from '../core/sums.mjs';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  sum = a => {
    let s = 0;
    for (const x of a) s += x;
    return s;
  },
  last = a => a[a.length - 1];
export const hash = (...k) => {
  let h = 2166136261;
  for (const c of k.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const US = 'administration';

// ---- Who can be dealt with
// -----------------------------------------------------------------------------------------------
// A party of the record; 'firm:<id>' for a works whose owners are Outside; 'shops:<place>' for the shopkeepers of a
// place, who act together.
export const party = (w, id) =>
  w.parties[id] ||
  (id.startsWith('firm:')
    ? w.firms[id.slice(5)] && { id, name: w.firms[id.slice(5)].name, kind: 'company' }
    : id.startsWith('shops:')
      ? w.places[id.slice(6)] && {
          id,
          name: `${w.places[id.slice(6)].name} shopkeepers`,
          kind: 'shops',
          place: id.slice(6),
        }
      : null) ||
  null;
export const nameOf = (w, id) => party(w, id)?.name ?? id;
export const ownerOf = f => (f.owner === 'outside' ? 'firm:' + f.id : f.owner);
export const firmsOf = (w, id) => Object.values(w.firms).filter(f => ownerOf(f) === id),
  firmOf = (w, id) =>
    firmsOf(w, id).sort(
      (a, b) => (b.open !== false) - (a.open !== false) || (b.plant || b.size) - (a.plant || a.size),
    )[0];
export const owners = w => [
  ...Object.values(w.parties)
    .filter(p => !['administration', 'outside', 'town'].includes(p.kind))
    .map(p => p.id),
  ...Object.values(w.firms)
    .filter(f => f.owner === 'outside')
    .map(f => 'firm:' + f.id),
  ...Object.keys(w.places)
    .filter(p => (w.econ.at?.[p]?.shops?.takings || 0) > 0)
    .map(p => 'shops:' + p),
];

// ---- Roads and the way Outside
// ---------------------------------------------------------------------------------------------
export const RANK = { track: 0, marsh: 0, road: 1, metalled: 2, tram: 2, rail: 3 },
  gate = w => w.econ.gate ?? Object.keys(w.places)[0];
// What has been worked out since this month's payments began, or since the record last changed. Only a memory. The sim
// makes a new list of payments each month, and by the time anybody here is asked, the month's moving, building and
// prices are done
const memo = new WeakMap();
function once(w, k, make) {
  let m = memo.get(w);
  if (!m || m.flows !== w.econ.flows || m.n !== w.log.length || m.sites !== w.econ.sites.length)
    memo.set(w, (m = { flows: w.econ.flows, n: w.log.length, sites: w.econ.sites.length, at: {} }));
  return (m.at[k] ??= make());
}
export function route(w, from, to = gate(w), swap = {}) {
  let W = w;
  const ids = Object.keys(swap);
  if (ids.length) {
    W = { ...w, roads: { ...w.roads } };
    for (const id of ids) W.roads[id] = { ...w.roads[id], ...swap[id] };
  }
  const d = once(w, 'ways ' + w.t + (ids.length ? JSON.stringify(swap) : ''), () => S.ways(W))[from][to];
  return { cost: d.c, km: d.km, roads: d.via.map(id => w.roads[id]) };
}
const HAND = 0.35;
export const haul = (w, place) => HAND + route(w, place).cost; // place to Outside, a tonne

// ---- Goods
// ------------------------------------------------------------------------------------------------------------------
export const outside = (w, g) => w.econ.world?.[g] ?? listed(w, g);
// what a buyer pays there
export const price = (w, g, place) =>
  w.econ.prices?.[place]?.[g] ?? outside(w, g) + (travels(g) === 'local' ? 0 : haul(w, place));
export const sent = (w, g, place, freight) =>
  travels(g) === 'local' ? 0 : outside(w, g) - (freight?.[place] ?? haul(w, place));
export function freight(w) {
  const ways = S.ways(w);
  return Object.fromEntries(Object.keys(w.places).map(p => [p, HAND + ways[p][gate(w)].c]));
}
export const inputs = (w, f) => f.use ?? wayOf(w, f.way).use;
const tonnes = k => (w, g, place) =>
  place ? (w.econ[k]?.[place]?.[g] ?? 0) : sum(Object.keys(w.places).map(p => w.econ[k]?.[p]?.[g] ?? 0));
export const made = tonnes('made'),
  used = tonnes('used'),
  stock = tonnes('stock');
export const brought = (w, g) => w.econ.brought?.[g] ?? 0,
  sentOut = (w, g) => w.econ.sent?.[g] ?? 0; // last month, the whole region, over the edge
export const tracked = (w, g) =>
  Object.keys(w.places).some(p => w.econ.used?.[p]?.[g] != null || w.econ.made?.[p]?.[g] != null);
// made in small shops everywhere, straight from this, and not counted by the simulation unless a works makes it
export const HOME = { bread: 'grain' };
export const people = (w, place) => {
  let n = 0;
  for (const b of Object.values(w.buildings)) if (b.gone == null && (!place || b.place === place)) n += b.people;
  return n;
};

// ---- A works
// ----------------------------------------------------------------------------------------------------------------
// A month in the books as { t, price, goods, wages, keep, rates, profit, out, hands }: price, goods and wages a tonne,
// keep and profit for the month. Month totals are turned into that.
const row = r =>
  r.out == null && r.made != null
    ? {
        t: r.t,
        price: r.price,
        goods: r.made > 0.01 ? r.goods / r.made : null,
        wages: r.made > 0.01 ? r.wages / r.made : null,
        keep: (r.upkeep || 0) + (r.rates || 0) + (r.interest || 0),
        rates: r.rates || 0,
        interest: r.interest || 0,
        profit: r.profit,
        out: r.made,
        hands: r.hands,
      }
    : r;
export const rows = f => (f.books || []).map(row),
  lastRow = f => (f.books?.length ? row(last(f.books)) : null);
export const works = (w, f) => wayOf(w, f.way),
  gets = (w, g, place) =>
    travels(g) === 'local'
      ? price(w, g, place) * 0.8
      : Math.max(sent(w, g, place), used(w, g) > 0 ? 0.5 * (sent(w, g, place) + price(w, g, place)) : 0);
// A firm as its owner sees it today: what a tonne brings and costs, and the month
export function now(w, f) {
  const k = works(w, f),
    b = lastRow(f),
    per = f.work ?? k.work,
    office = f.office || 0,
    p = f.got || b?.price || gets(w, k.out, f.place) + worthAt(k.also, g => gets(w, g, f.place)),
    goods = f.goods1 ?? b?.goods ?? worthAt(k.use, g => price(w, g, f.place)),
    wages = f.wage1 != null ? f.wage1 / (f.yields || 1) : (b?.wages ?? per * w.econ.wage),
    out = b?.out ?? f.size * (f.plan ?? 1),
    keep = b?.keep ?? (0.1 / 12) * (f.plant || p * f.size * 10);
  return {
    good: k.out,
    use: inputs(w, f),
    p,
    goods,
    wages,
    out,
    keep,
    profit: b?.profit ?? 0,
    size: f.size,
    plan: clamp(f.plan ?? out / f.size, 0.1, 1),
    hands: b?.hands ?? Math.round((f.hands ?? out * per) + office),
    per,
    office,
    most: Math.round(f.size * per + office),
    sales: Math.max(p * f.size, 1),
    rates: b?.rates ?? f.m?.rates ?? 0,
    local: f.local !== false,
  };
}
// How an owner's works follows the price: a little more each month while a tonne pays, less when it doesn't. The
// simulation's own rule, smoothed.
export const plan = (now, p, c) =>
  p - c > 0.04 * p ? Math.min(1, now + 0.06) : p < c ? Math.max(0.1, now - 0.07) : now;

// How far a price has moved: its usual level and how far it strays, from the months anybody has seen, with the goods
// list standing in for two years nobody wrote down
export const seen = w => {
  const H = w.econ.history;
  return H?.length && last(H).world ? H : w.trade?.seen || [];
};
export function record(w, g) {
  const H = seen(w)
      .map(h => h.world?.[g])
      .filter(x => x > 0),
    n = H.length,
    usual = exp((sum(H.map(log)) + 24 * log(listed(w, g))) / (n + 24)),
    stray = Math.sqrt((sum(H.map(x => log(x / usual) ** 2)) + 24 * 0.055 ** 2) / (n + 24));
  return { usual, stray, line: H, n };
}
const PULL = 0.9,
  pulled = []; // its powers, for they are asked for again and again
export function ahead(w, g, z, months) {
  const { usual, stray } = record(w, g),
    a = log(usual / outside(w, g));
  return Array.from({ length: months }, (_, i) => {
    const k = (pulled[i] ??= pow(PULL, i + 1));
    return exp(a * (1 - k) + z * stray * Math.sqrt(1 - k * k));
  });
} // as times today's price

// ---- Money
// ------------------------------------------------------------------------------------------------------------------
const saved = (w, id) =>
  w.parties[id] && id !== US
    ? Math.min(w.econ.pool?.owes?.[id] || 0, (w.econ.pool?.cash || 0) + (w.econ.pool?.abroad || 0))
    : 0; // what they have in the savings bank
const purses = (w, id) =>
  id === US
    ? [US]
    : id.includes(':')
      ? [id]
      : [
          ...firmsOf(w, id)
            .filter(f => f.open !== false)
            .map(f => 'firm:' + f.id),
          id,
        ];
const spare = (w, a) => {
  const x = account(w, a);
  return Math.max(0, x.cash - (a.startsWith('shops:') ? Math.max(0, x.fund || 0) : 0));
}; // shopkeepers hold their hands' wages as well as their own money
export const cash = (w, id) => sum(purses(w, id).map(a => spare(w, a))) + saved(w, id);
// where money for them goes: the works it is about, if it is about one
export const till = (w, id, f) => (f && f.open !== false && ownerOf(f) === id ? 'firm:' + f.id : purses(w, id)[0]);
function gather(w, id, into, amount) {
  let need = amount - spare(w, into);
  for (const a of purses(w, id)
    .filter(a => a !== into)
    .sort((a, b) => spare(w, b) - spare(w, a)))
    if (need > 0.005) need -= pay(w, a, into, Math.min(need, spare(w, a)), 'own money put in');
  if (need > 0.005 && saved(w, id) > 0) {
    const x = draw(w, id, need);
    if (into !== id) pay(w, id, into, x, 'own money put in');
  }
  return Math.min(amount, spare(w, into));
}
export function move(w, from, to, amount, f, what = 'a bargain') {
  if (amount <= 0.005) return 0;
  const a = till(w, from, f),
    x = gather(w, from, a, amount);
  return pay(w, a, till(w, to, f), Math.min(amount, x), what);
} // the whole amount, or as much as there is; returns what moved
// Loans go in the simulation's own loan book. It collects them each month, an equal part of the sum and the interest on
// what is left, and it knows what to do when a works fails.
export const lendOut = (w, from, to, amount, rate, months, f) => {
  const a = till(w, from, f),
    x = gather(w, from, a, amount);
  return lend(w, a, till(w, to, f), Math.min(amount, x), rate, months, 'a loan');
};
export const loan = (w, id) => w.econ.loans.find(l => l.id === id) || null,
  callIn = (w, l, amount = l.left) => {
    const o = Object.keys(w.parties).find(p => purses(w, p).includes(l.to));
    if (o && o !== US) gather(w, o, l.to, amount);
    return repayLoan(w, l, amount);
  };
export const loansOf = (w, id) => {
    const P = new Set(purses(w, id));
    return w.econ.loans.filter(l => P.has(l.to));
  },
  debt = (w, id) => sum(loansOf(w, id).map(l => l.left));
export const bank = w => (w.econ.bank || 4) / 100;
export function hold(w, f, hands) {
  if (hands) f.keep = hands;
  else delete f.keep;
}

// ---- Land
// -------------------------------------------------------------------------------------------------------------------
export const area = p =>
  Math.abs(
    sum(
      p.poly.map(([x, y], i) => {
        const [a, b] = p.poly[(i + 1) % p.poly.length];
        return x * b - a * y;
      }),
    ),
  ) / 2;
export const ground = (w, p) => S.plotPrice?.(w, p) ?? area(p) * 0.08;
const rent = (w, place) => w.econ.at?.[place]?.rent ?? w.econ.rent?.[place] ?? 1;
export const rents = (w, id) =>
  id.startsWith('shops:')
    ? 0.05 * (w.econ.at[id.slice(6)]?.shops?.takings || 0)
    : once(w, 'rents', () => {
        const o = {};
        for (const i in w.buildings) {
          const b = w.buildings[i];
          if (b.gone == null && b.homes && b.people)
            o[b.owner] = (o[b.owner] || 0) + S.letIn(b) * rent(w, b.place) * 0.87;
        }
        return o;
      })[id] || 0; // what comes in each month without a works: rents less repairs, or a shopkeeper's own living
export const freePlots = (w, id, place) =>
  S.bare(w).filter(
    p =>
      p.gone == null &&
      !p.building &&
      !p.rough &&
      !p.held &&
      p.owner === id &&
      (!place || p.place === place) &&
      !(p.lease && p.lease.until > w.t) &&
      !w.econ.sites?.some(s => s.plot === p.id || s.plots?.includes?.(p.id)),
  );

// ---- The calendar
// -----------------------------------------------------------------------------------------------------------
// sim may call due() inside month(), before the clock moves on
export const monthsDone = w => Math.max(w.t, ...Object.values(w.firms).map(f => (lastRow(f)?.t ?? -1) + 1));

// Interest not paid is capitalised. Thus the fall in the balance plus interest
// due is the payment. When a works fails its loan disappears even if nothing
// was repaid. In that case count only the actual transfers, once per account.
export function loanReceipts(w) {
  const remaining = new Map();
  return p => {
    const l = loan(w, p.loan),
      left = l?.left || 0;
    const key = p.borrower + '>' + p.lender + '>';
    const flows = w.econ.flows;
    const available = remaining.get(key) ?? (flows[key + 'interest'] || 0) + (flows[key + 'loan repaid'] || 0);
    const failed = !l && p.borrower?.startsWith('firm:') && !w.firms[p.borrower.slice(5)]?.open;
    const bill = (p.left * p.rate) / 1200;
    const receipt = Math.max(0, p.left - left + bill);
    const paid = failed ? Math.min(available, receipt) : Math.min(receipt, Math.max(available, p.left - left));
    remaining.set(key, Math.max(0, available - paid));
    return { paid, left, late: l?.late || 0, lost: failed ? Math.max(0, p.left - paid) : 0 };
  };
}
