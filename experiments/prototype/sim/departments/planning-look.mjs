// What the head of Economic Planning has before them this month, and how they see it. Nothing here decides anything.
//   look(w, me) -> x     x.at[place]: a row for each place, with the homes it is short of; x.B: how we stand; and the
//                        rest of what the other files of the department ask for again and again
//   freeGround(x, place, use)    our own plots that anybody could build on today
//   pays(x, way, place, size, work)   what a works would clear in a year for each pound put into it, as the head sees
//   it
//   feel(x, what, truth, unit)   a figure that may lie on either side of nothing, as the head sees it. unit: how far
//                                out somebody is who knows nothing of it
//   jobs(x, place, n)            what n people in work are worth to us there, in pounds, besides what they bring in
// The truth about a trade is what it will earn at the prices that are usual in the years to come. What anybody can see
// is what it earns today. An able head knows the trades and looks past a good year, a poor one takes it for the rule:
// that is how somebody comes to build a boot works when boots have just been dear.
import { G, called } from '../../core/game.mjs';
import { allGoods, bare, costOf, deals, homesOn, houseCost, promise, toLet, trend, ways } from '../index.mjs';
import { bell, clamp, sum, unit } from '../money.mjs';
import { low, many } from '../../trade/goods.mjs';
import { keyOf } from './index.mjs';
import { purse } from './judge.mjs';

export const US = 'administration',
  WALK = 6, // km, as far as somebody goes to work
  FAMILY = 4.7;
const JOB = 45, // pounds
  LAPSED = 12; // months

// On asking, somebody has to read it all. Papers of each kind are laid before them only while there have been
// fewer than so many in a year, of whatever kind, and none the month before. None at all of what they can see
// lying there as it is, or what comes as one paper for a whole place (the homes, planning-ideas.mjs). urgent:
// whatever there has been
const PAPERS = {
  ...{ project: 7, invite: 6, buyWorks: 6, lend: 6, give: 6, send: 6, reopen: 6, relief: 4, buyLand: 2, offerLand: 2 },
  ...{ build: 0, layOut: 0, decline: 0, turnAway: 0 },
};
export const ENOUGH = 'enough lies before them';
// Months: when what is begun today has been at work for a year, and when it is to be paid for
const AHEAD = [36, 72, 108];

export function look(w, me) {
  const E = w.econ,
    H = E.history.at(-1),
    N = me.notes,
    keep = me.brief?.aim === 'keep' ? me.brief.place : null,
    B = purse(w, me),
    at = {};
  for (const p in w.places) {
    const h = H?.places[p],
      a = E.at[p];
    if (!h) continue;
    const going = E.sites.reduce((n, s) => n + (s.place === p && s.kind === 'building' ? s.homes || 0 : 0), 0),
      // families that share, people who had work there and found no room, and a few empty so that anybody can move
      wanted = Math.max(0, h.people / 5.1 - h.homes) + (a.turned || 0) / FAMILY + 0.02 * h.homes - h.empty;
    at[p] = {
      ...{ id: p, name: w.places[p].name, people: h.people, homes: h.homes, empty: h.empty, going },
      ...{ idle: a.idle || 0, want: a.want || 1, open: h.open, turned: a.turned || 0, rent: E.rent[p] },
      short: wanted - going,
      // somebody we are to keep alive counts for more than the others
      heed: keep === p ? 2.5 : 1,
    };
  }
  const outgo = Math.max(1, B.outgo + B.service),
    want = clamp(3 - 2.5 * me.leans.daring, 0.5, 5.5),
    spare = B.income - B.outgo - B.service,
    // The clerks are paid before the rates come in, and everybody knows that. Who knows little cuts it finer
    least = Math.max((0.65 + 0.9 * Math.min(0.5, me.able)) * B.outgo, clamp(0.6 * want, 0.5, 3) * outgo);
  let D, later, plots;
  return {
    ...{ w, me, E, N, B, at, keep },
    put(act, args, about) {
      return put(this, act, args, about);
    },
    month: outgo,
    spare,
    steady: me.brief?.aim === 'steady',
    // Months of all that we pay that this head wants to have left at the worst. least: pounds, below which nothing is
    // begun at all, and free: what may still be spent this month, above that
    ...{ want, least, free: B.cash - B.left - least + 3 * Math.max(0, spare) },
    get D() {
      return (D ??= ways(w));
    },
    get later() {
      return (later ??= worldLater(w));
    },
    get plots() {
      return (plots ??= ourGround(w));
    },
  };
}

const asks = (me, act, args, cost = 0) =>
  me.setting(act, cost) === 'ask' || !!args.steps?.some(s => me.setting(s.act, s.args?.amount ?? cost) === 'ask');
const SPENDS = new Set([
  'build',
  'layOut',
  'buyLand',
  'lend',
  'give',
  'relief',
  'reopen',
  'buyWorks',
  'invite',
  'admit',
]);
// As me.put, and nobody begins what there is no money for. What nobody signed isn't laid before them again for a year,
// unless they have signed the same kind of thing since
function put(x, act, args, about) {
  const { w, me } = x,
    pays = SPENDS.has(act) ? (about.cost ?? 0) : 0;
  if (pays > 0 && pays > x.free) return { ok: false, why: 'there is not the money for it' };
  const key = about.key ?? keyOf(act, args),
    asked = (me.notes.asked ??= {}),
    papers = (me.notes.papers = (me.notes.papers ?? []).filter(t => w.t - t < 12));
  if (asks(me, act, args, about.cost) && !about.urgent) {
    if (papers.length >= (PAPERS[act] ?? 99) || (act in PAPERS && w.t - (papers.at(-1) ?? -9) < 2))
      return { ok: false, why: ENOUGH };
  }
  for (const k in asked) if (asked[k] <= w.t) delete asked[k];
  if (asked[key] && !w.departments.done.some(d => d.key === key && d.signed && d.t > asked[key] - LAPSED))
    return { ok: false, why: 'it was laid before them not long ago' };
  const r = me.put(act, args, about);
  if (r.asked) {
    asked[key] = w.t + LAPSED;
    papers.push(w.t);
  }
  if (r.done) x.free -= pays;
  return r;
}
// The same region with the prices that will be usual in the next nine years. Only for asking what a works would earn
// in it
export function worldLater(w) {
  const E = w.econ,
    world = Object.fromEntries(
      allGoods().map(g => [g, (sum(AHEAD.map(n => trend(w, g, w.t + n))) / AHEAD.length) * deals(w, g)]),
    ),
    prices = {};
  for (const p in E.prices) {
    prices[p] = {};
    for (const g in E.prices[p]) prices[p][g] = (E.prices[p][g] * world[g]) / E.world[g];
  }
  return { ...w, econ: { ...E, world, prices } };
}
// more: as in promise(). That so much of a thing will bring its price down is what an able head thinks of besides
export function pays(x, way, place, size = 0, work = undefined, more = size) {
  const a = clamp(x.me.able * 1.1),
    now = promise(x.w, x.D, way, place, work, size, 0);
  return a * promise(x.later, x.D, way, place, work, size, more) + (1 - a) * now;
}
const who = x => x.me.head?.id ?? 'clerk';
export const feel = (x, what, truth, much) =>
  truth +
  (1 - x.me.able) * much * clamp(bell(x.w, 'feel', who(x), what, Math.floor((x.me.at ?? x.w.t) / 12)), -2, 2) +
  // somebody daring thinks well of what they don't know
  (1 - x.me.able) * much * 0.3 * x.me.leans.daring;
// What this head has a liking for, 0 to 1. It stays the same as long as they do
export const liking = (x, what) => unit(x.w, 'liking', who(x), what);

const ourGround = w => {
  const busy = new Set(w.econ.sites.map(s => s.plot));
  return bare(w).filter(
    p =>
      p.owner === US &&
      !p.rough &&
      !p.held &&
      !busy.has(p.id) &&
      !(p.lease && p.lease.until > w.t && p.lease.to !== US),
  );
};
export const freeGround = (x, place, use) => x.plots.filter(p => (!place || p.place === place) && p.use === use);

// Houses to let on ground of ours, the fullest use of each plot first: [{ plot, kit, homes, cost }]
export function rowsOf(x, place, most = Infinity) {
  const { w } = x,
    out = [];
  for (const p of freeGround(x, place, 'home')) {
    let best = null;
    for (const kit of toLet()) {
      const homes = G.kits[kit].homes && homesOn(w, p, kit);
      if (homes && homes <= most && (!best || homes > best.homes || (homes === best.homes && kit === 'cottage')))
        best = { plot: p.id, kit, homes };
    }
    if (best) out.push({ ...best, cost: costOf(best.kit) ? houseCost(w, place, best.kit, best.homes) : 0 });
  }
  return out.sort((a, b) => b.homes - a.homes || (a.plot < b.plot ? -1 : 1));
}
// Pounds a month that a home of ours brings in, rent less repairs and the rates on it
export const homeBrings = (x, place) => x.E.rent[place] * (0.87 + x.E.rates);

export const jobs = (x, place, n) => {
  const a = x.at[place];
  return n * JOB * (1 + 3 * clamp(a.idle / a.want)) * a.heed;
};

// ---- Words
// Why a trade is wanted here, as far as the goods go
export const brought = (x, g) => {
  const name = low(g),
    [is, them] = many(g) ? ['are', 'them'] : ['is', 'it'];
  return (x.E.need[g] || 0) > 0.05
    ? `All the ${name} we use ${is} brought in.`
    : `Nobody here makes ${name}, and there is a sale for ${them} Outside.`;
};
const ONES = [
    ...['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
    ...['thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
  ],
  TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const few = n => {
  n = Math.round(n);
  return n < 20
    ? ONES[Math.max(0, n)]
    : n < 100
      ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')
      : n.toLocaleString('en-GB');
};
// As somebody says it who hasn't counted
export const about = n => few(n < 15 ? n : Math.round(n / 5) * 5);
export const pounds = x => '£' + Math.round(x).toLocaleString('en-GB');
// Of a sum that somebody reckons with in their head
export const roughly = x => {
  const s = x >= 2000 ? 100 : x >= 300 ? 50 : x >= 50 ? 10 : x >= 10 ? 5 : 1;
  return pounds(Math.max(1, Math.round(x / s) * s));
};
export const Cap = s => s[0].toUpperCase() + s.slice(1);
export const A = way => (/^[aeiou]/.test(called(way)) ? 'an ' : 'a ') + called(way);
export const years = months => {
  const n = Math.round(months / 12);
  return n < 1 ? `${few(months)} months` : `${few(n)} year${n > 1 ? 's' : ''}`;
};
