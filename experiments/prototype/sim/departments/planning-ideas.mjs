// How the head of Economic Planning thinks: in whole projects. A works that the region lacks, with its ground, the
// homes for its hands and the loan for it; a quarter of houses; a works of somebody else's, bought. Every few months
// they look at a handful, take the one that they think most of, and intend it (notes.plans, described in
// planning.mjs). It is drawn up for a month or two, pencilled on the map, and then begun, or laid before the player.
//   think(x)     goes on with what is intended, and looks for something new
// Nothing is made middling here on purpose. How large it is, is a question of daring and not of an allowance: somebody
// bold begins with the largest and borrows for it, somebody careful with what can be paid twice over, and somebody
// patient waits for years until there is enough for the one thing they want. Whether the trade is the right one is a
// question of ability.
import { G, called } from '../../core/game.mjs';
import { holds } from '../../core/room.mjs';
import { drawnAs, priceOf, setUp } from '../acts.mjs';
import { heads } from '../builders.mjs';
import { allWorks, houseCost, isLand, known, localPoly, recipe, RV, sizeOf, suited, travels } from '../index.mjs';
import { clamp, news, sum } from '../money.mjs';
import { log } from '../../core/sums.mjs';
import { many } from '../../trade/goods.mjs';
import { wouldRaise } from './finance.mjs';
import { invite } from './planning-firms.mjs';
import { crowded, elsewhere, worthOfHomes } from './planning-land.mjs';
import { A, Cap, ENOUGH, WALK, about, brought, feel, few, freeGround, homeBrings } from './planning-look.mjs';
import { jobs, liking, pays, pounds, roughly, rowsOf, years } from './planning-look.mjs';

const ROWS = 6, // of houses in one project, beside a works
  PERSON = 0.11; // pounds a month that one more person here brings into our purse, in rates and dues

// ---- What there might be
// What is being built here already, or somebody is being asked to come and make. What is made here today is no reason
// against more of it: the hands know it. That so much of it is sent out already is in the price
const taken = w =>
  new Set(
    [
      ...Object.values(w.firms).filter(f => !f.open),
      ...(w.econ.asked ?? []),
      ...(w.econ.callers ?? []),
      // A works that has only just opened has shown nothing yet
      ...Object.values(w.firms).filter(f => f.open && f.books.length < 30 && w.t > 30),
    ].map(f => recipe(w, f.way).out),
  );
const here = (w, way) => Object.values(w.firms).filter(f => f.open && f.way === way);
// A trade nobody follows here, as this head sees it: what it clears in a year for a pound put into it, and how they
// like it. The same view of a trade wherever it would stand
function trades(x) {
  const { w, me, E } = x,
    been = taken(w);
  return allWorks()
    .filter(way => {
      const r = recipe(w, way);
      // What can't be sent away has no sale to speak of until somebody makes it
      return (
        !been.has(r.out) &&
        travels(r.out) !== 'local' &&
        known(w, way) &&
        !Object.keys(r.use).some(g => travels(g) === 'local')
      );
    })
    .map(way => {
      const size = recipe(w, way).usual / recipe(w, way).work;
      return { way, y: trust(x, way, E.main, size) * me.guess(`works:${way}:brings`, 1, { rosy: 1 }) };
    })
    .filter(q => q.y > 0.03)
    .map(q => ({ ...q, v: q.y + 0.05 * (liking(x, q.way) - 0.5) }))
    .sort((a, b) => b.v - a.v || (a.way < b.way ? -1 : 1))
    .slice(0, 3);
}
// Somebody who knows little of trades may take one that loses money for a good one, and the more there are to choose
// from, the likelier it is that they choose a mistake
const trust = (x, way, place, size) => feel(x, `works:${way}`, pays(x, way, place, size), 0.14);
// Where a building of that kind could stand today: { place: plot }
function grounds(x, kit) {
  const { w } = x,
    fit = p => holds(kit, localPoly(w, p), p.street),
    small = kit === 'barn' || kit === 'shop',
    out = {};
  if (small)
    for (const p in x.at) {
      const q = [...freeGround(x, p, 'shop'), ...freeGround(x, p, 'home')].slice(0, 6).find(fit);
      if (q) out[p] = q.id;
    }
  for (const q of freeGround(x, null, 'works')) if (!out[q.place] && fit(q)) out[q.place] = q.id;
  return out;
}
// How many homes so many hands would want, beside those who live near already, and the houses that stand empty
function homesFor(x, place, hands) {
  const near = Object.values(x.at).filter(a => x.D[place][a.id].km <= WALK);
  return Math.max(
    0,
    Math.round((hands - 0.7 * sum(near.map(a => a.idle))) / 2) -
      Math.round(0.7 * sum(near.map(a => Math.max(0, a.empty - 0.02 * a.homes)))),
  );
}
// Months until it is done, from the builders who could be there. The quote says it better, and takes longer over it.
// work: theirs alone. At a works half of it is done by others (builders.mjs)
function building(x, place, work) {
  const H = heads(x.w),
    men = sum(Object.keys(H).map(p => (p === place ? H[p] : x.D[place][p].km <= WALK ? 0.5 * H[p] : 0)));
  return 4 + work / Math.max(3, Math.min(work / 14, men * 0.7));
}
// houses: those that are to go with it, if that is settled already
export function worksIdea(x, way, place, plot, hands, houses) {
  const { w, me, E } = x,
    size = hands / suited(w, way, place).work,
    S = setUp(w, way, place, size),
    y = trust(x, way, place, size),
    rows = [];
  let want = homesFor(x, place, hands);
  const all = want;
  for (const r of houses ?? rowsOf(x, place)) {
    if (!houses && (want < 1 || rows.length >= ROWS)) break;
    if (!houses && r.homes > want * 1.6) continue;
    rows.push(r);
    want -= r.homes;
  }
  const homes = sum(rows.map(r => r.homes)),
    hc = sum(rows.map(r => r.cost)),
    // Hands who find nowhere to live don't come
    filled = clamp(1 - Math.max(0, want) / Math.max(1, hands / 2), 0.4, 1),
    people = Math.min(hands / 0.42, homes * 4.7 + 0.5 * (all ? 0 : hands));
  return {
    ...{ what: 'works', key: `works:${way}`, way, place, plot, hands, size, rows, homes },
    ...(plot ? {} : { lay: { place, use: 'works' } }),
    cost: S.cost + hc + (plot ? 0 : 320),
    brings:
      ((0.8 * Math.max(0, y) * filled + RV * E.rates) * S.plant) / 12 + homes * homeBrings(x, place) + people * PERSON,
    after: building(x, place, S.work / 2 + sum(rows.map(r => sizeOf(r.kit, r.homes).work))) + (plot ? 0 : 9),
    worth: jobs(x, place, hands * filled) + 0.2 * S.plant + (homes ? worthOfHomes(x, place, homes, hc) : 0),
    good: recipe(w, way).out,
  };
}
// The sizes somebody would try, in hands, the one they would like best first. Somebody bold asks what could be had for
// all that we have and can borrow, whatever is usual in the trade, and has no patience with a shed for ten hands
const BOLD = 0.35;
function sizes(x, way) {
  const { w, me } = x,
    d = me.leans.daring,
    { usual } = recipe(w, way);
  if (d <= BOLD) {
    const first = clamp(usual * (d < 0.2 && patient(x) ? 0.9 : 0.75 + 0.6 * d), 5, 170);
    return some(first, [1, 0.72, 0.5, 0.34, 0.22]);
  }
  // What a hand costs in a works of middling size
  const q = 15000 / recipe(w, way).plant,
    S = setUp(w, way, x.E.main, q),
    most = (x.means * (0.8 + 0.3 * d)) / (S.cost / (q * S.s.work));
  return some(clamp(Math.max(most, 0.5 * usual), 5, 400), [1, 0.8, 0.62, 0.45, 0.3]);
}
const some = (first, L) => L.map(k => Math.round(first * k)).filter((n, i, L) => n >= 5 && L.indexOf(n) === i);
// What lenders would still give, as they say it when they are asked for a large sum
const lent = x => (borrows(x) ? (x.me.quote('bond', { amount: 12000, months: 180 }).limits?.room ?? 0) : 0);
const room = (x, p) => x.at[p].empty + x.at[p].idle,
  patient = x => liking(x, 'patience') > 0.5;

// A quarter of houses, where a place has long been short of them. asking: what would otherwise be a cottage now and a
// cottage then is one paper for the whole place
function homesIdea(x, asking = false) {
  const care = x.me.leans.care,
    a = Object.values(x.at)
      .filter(a => a.short >= (asking ? 3 : 9 - 5 * care))
      .sort((a, b) => b.short * b.heed - a.short * a.heed || (a.id < b.id ? -1 : 1))[0];
  if (!a) return null;
  const aim = Math.round(a.short * (1.15 + 0.4 * x.me.leans.daring)),
    rows = [];
  let n = 0;
  for (const r of rowsOf(x, a.id)) if (n < aim && rows.length < 12) (rows.push(r), (n += r.homes));
  const more = n < aim * 0.6 && !locked(x, 'noGround', a.id) ? aim - n : 0,
    homes = n + more,
    cost = sum(rows.map(r => r.cost)) + more * (22 + houseCost(x.w, a.id, 'terrace', 6) / 6);
  if (homes < (asking ? 3 : 6)) return null;
  return {
    ...{ what: 'homes', key: `quarter:${a.id}`, place: a.id, rows, homes, cost },
    ...(more ? { lay: { place: a.id, homes: more } } : {}),
    brings: homes * (homeBrings(x, a.id) + (a.turned || a.open > 5 ? 2 * PERSON : 0)),
    after: building(x, a.id, homes * 13) + (more ? 8 : 0),
    worth: worthOfHomes(x, a.id, homes, cost),
  };
}
// Somebody's works that does well, for a head who would have such things ours
function buyIdea(x) {
  const { w, me } = x,
    L = Object.values(w.firms).filter(
      f => f.open && f.owner !== 'administration' && !isLand(f.way) && f.hands >= 8 && f.books.length > 11,
    ),
    f = L[Math.floor(liking(x, 'buys' + Math.floor(w.t / 12)) * L.length)];
  if (!f || me.leans.public < 0.25 || me.setting('buyWorks') === 'hand' || me.ours('firm:' + f.id)) return null;
  return buyOf(x, f);
}
const locked = (x, k, place) => (x.N[k]?.[place]?.until ?? x.N[k]?.[place]?.t ?? -99) > x.w.t - 1;

// ---- What they think of it
const borrows = x => x.me.setting('borrow') !== 'hand' && x.me.leans.daring > -0.35 && !((x.N.noLoan ?? -1) > x.w.t);
// Sound with what we have, or else with a loan. { v, loan? } What it costs is no guess: there is a quote for it, and
// the money has to be there to the last month. What will come of it is the head's own opinion
function judge(x, o) {
  const { me, B } = x,
    about = { key: o.key, cost: o.cost, brings: o.brings, after: o.after, worth: o.worth },
    others = sum(
      x.N.plans.filter(p => p.key !== o.key && p.state !== 'waiting').map(p => p.cost - (p.loan?.amount ?? 0)),
    ),
    lacks = o.cost + others + B.left + x.least - B.cash - Math.min(0, x.spare * o.after);
  const v = me.sound(about);
  if (v.why === 'poor' || (v.ok && lacks <= 0)) return { v };
  const short = { v: { ...v, ok: false, why: v.ok ? 'bare' : v.why } };
  if (!borrows(x)) return short;
  const months = me.leans.daring > 0.4 ? 360 : 300;
  // With something for the years in which it costs interest and brings nothing yet
  for (const more of [0, x.want * x.month, 0.15 * o.cost, 0.3 * o.cost]) {
    const amount = Math.ceil((Math.max(0, lacks) * 1.03 + more) / 500) * 500,
      F = amount > 0 && wouldRaise(x.w, { ...about, amount, months });
    if (!F) continue;
    // What Finance thinks of it is heard when it is laid before them. Here only whether anybody lends so much
    if (F.why === 'lenders') return short;
    const loan = {
        ...{ amount, months: F.months ?? months, rate: F.rate, bond: F.step?.act === 'bond' },
        ...(F.step ? { step: F.step } : {}),
      },
      u = me.sound({ ...about, loan });
    if (u.ok) return { v: u, loan };
    if (u.why !== 'bare' && u.why !== 'dear') return { v: u };
  }
  return short;
}
function score(x, o, { v }) {
  const { me } = x,
    d = me.leans.daring,
    span = clamp(14 + 8 * d, 6, 22) * 12,
    lean = o.what === 'homes' ? 0.7 * me.leans.care - 0.1 : o.what === 'buy' ? 0.9 * me.leans.public - 0.2 : 0;
  return (
    log((v.brings * Math.max(24, span - o.after) + o.worth * (1 + 0.6 * me.leans.care)) / Math.max(1, v.cost)) +
    (d > BOLD ? 0.45 : 0.3) * d * log(Math.max(1, v.cost) / 4000) +
    (x.at[o.place].heed > 1 ? 0.6 : 0) +
    lean
  );
}

function look(x) {
  // All that could be laid out today, if everything were staked on one thing
  x.means = Math.max(3000, x.B.cash - x.B.left - x.least + lent(x));
  const { w, me, N } = x,
    sound = [],
    nearly = [],
    hold = (o, j) => (j.v.ok ? sound : nearly).push({ o, j, s: score(x, o, j) });
  const builds = me.setting('build') !== 'hand',
    // What a careful one will put into one thing: as much as could be paid twice over
    most = me.leans.daring < -0.4 ? 0.55 * (x.B.cash - x.B.left) : Infinity,
    // What a bold one doesn't get up for: less than we take in five months
    trifle = me.leans.daring > BOLD ? 5 * x.B.income : 0;
  if (builds && !x.steady)
    for (const { way } of trades(x)) {
      const r = recipe(w, way);
      let first = null;
      for (const hands of sizes(x, way)) {
        const at = grounds(x, G.trades[way][hands < 16 && G.trades[way].small ? 'small' : 'kit']),
          places = Object.keys(at);
        // No ground anywhere: the surveyor might find some, in one place
        if (!places.length && (hands >= 16 || !G.trades[way].small) && me.setting('layOut') !== 'hand') {
          const p = Object.keys(x.at)
            .filter(p => !locked(x, 'noWorks', p))
            .sort((a, b) => x.at[b].heed - x.at[a].heed || room(x, b) - room(x, a) || (a < b ? -1 : 1))[0];
          if (p) places.push(p);
        }
        const L = places
          .map(p => worksIdea(x, way, p, at[p] ?? null, hands))
          .filter(o => o.after < (patient(x) ? 60 : 44) + 14 * me.leans.daring && o.cost > trifle && o.cost < most)
          .map(o => ({ o, gain: o.brings * (168 - o.after) + o.worth - o.cost }))
          // The place we are to keep alive, if it is anything like as good
          .map(q => ({ ...q, gain: q.gain + (x.at[q.o.place].heed > 1 ? 0.7 * Math.abs(q.gain) + 500 : 0) }))
          .sort((a, b) => b.gain - a.gain)
          .map(q => q.o);
        if (!L.length) continue;
        const j = judge(x, L[0]);
        if (j.v.ok) {
          hold(L[0], j);
          first = null;
          break;
        }
        first ??= { o: L[0], j };
      }
      if (first) hold(first.o, first.j);
    }
  for (const o of [builds && homesIdea(x), buyIdea(x)]) if (o && !me.ours(o.key)) hold(o, judge(x, o));
  const has = new Set(N.plans.map(p => p.key)),
    top = L =>
      L.filter(q => !has.has(q.o.key) && !me.ours(q.o.key) && !(N.gone?.[q.o.key] > w.t)).sort((a, b) => b.s - a.s)[0];
  return { sound: top(sound), nearly: top(nearly.filter(q => ['bare', 'dear'].includes(q.j.v.why))) };
}

// ---- In words
export function sayOf(x, o) {
  const at = x.at[o.place].name;
  return o.what === 'works'
    ? `${Cap(A(o.way))} at ${at}, for ${about(o.hands)} hands${o.homes ? `, with ${o.homes > 1 ? `${few(o.homes)} houses` : 'a house'}` : ''}`
    : o.what === 'homes'
      ? `${Cap(few(o.homes))} houses at ${at}`
      : `${x.w.firms[o.firm].name}, to be bought`;
}
export function whyOf(x, o, loan) {
  const a = x.at[o.place],
    lent = loan ? ` Of the cost, ${pounds(loan.amount)} is to be borrowed, so that something is kept in hand.` : '';
  if (o.what === 'homes')
    return `${crowded(x, o.place)}${o.homes > 8 ? ' A house here and there will not mend it.' : ''}${lent}`;
  if (o.what === 'buy') {
    const f = x.w.firms[o.firm];
    return `${f.name} cleared about ${roughly(Math.max(0, sum(f.books.slice(-12).map(b => b.profit))))} last year. Bought, that would come to us.${lent}`;
  }
  const folk =
    a.idle > 10
      ? ` About ${about(a.idle)} people in ${a.name} want work and have none.`
      : a.empty > 0.05 * a.homes
        ? ` There are ${few(a.empty)} houses standing empty in ${a.name}.`
        : [
            ' Too much here hangs on the mill and the harvest.',
            ` There is little to do in ${a.name} for anybody who is not wanted on the land.`,
            ' The young people go elsewhere for work of that kind.',
          ][Math.floor(3 * liking(x, 'folk' + o.key))];
  const F = here(x.w, o.way).filter(f => f.books.length > 11),
    does = F.length && sum(F.map(f => sum(f.books.slice(-12).map(b => b.profit)))) > 0.08 * sum(F.map(f => f.plant));
  return (
    (does
      ? `${Cap(called(o.good))} ${many(o.good) ? 'are' : 'is'} made here already, and made to advantage. The hands know the trade.`
      : brought(x, o.good)) +
    folk +
    lent
  );
}
export const hopes = (x, o, v) =>
  o.what === 'homes'
    ? `Rents and rates of about ${roughly(v.brings * 12)} a year, and room for people who would come.`
    : o.what === 'buy'
      ? `About ${roughly(v.brings * 12)} a year to us.`
      : `Work for about ${about(o.hands)} in ${o.after < 18 ? 'about a year' : years(o.after)}, and about ${roughly(v.brings * 12)} a year to us after that.`;

// ---- From an idea to the thing itself
// The steps as they would be taken today, or null if the ground is gone. marks: for the map
function compose(x, p) {
  const { w } = x,
    steps = [],
    marks = [],
    free = new Set(x.plots.map(q => q.id));
  // Finance may know a better way to raise it than a loan
  if (p.loan) steps.push(p.loan.step ?? { act: 'borrow', args: { amount: p.loan.amount, months: p.loan.months } });
  if (p.what === 'buy') {
    steps.push({ act: 'buyWorks', args: { firm: p.firm } });
    return { steps, marks: [{ firm: p.firm }] };
  }
  const n = steps.length;
  let drawn = null;
  if (p.lay) {
    drawn = drawnAs(w, p.lay);
    if (!drawn) return null;
    steps.push({ act: 'layOut', args: p.lay });
    for (const s of drawn.streets) marks.push({ street: s.pts, w: s.w });
  }
  if (p.what === 'works') {
    const args = { way: p.way, size: Math.round(p.size * 100) / 100 },
      kit = setUp(w, p.way, p.place, p.size).kit;
    if (drawn) marks.push({ outline: drawn.plots[0].poly, kit, way: p.way });
    else {
      // Somebody may have been quicker
      const plot = free.has(p.plot) ? p.plot : grounds(x, kit)[p.place];
      if (!plot) return null;
      p.plot = plot;
      marks.push({ plot, kit, way: p.way });
    }
    steps.push({ act: 'build', args: { plot: drawn ? `$${n}.0` : p.plot, ...args } });
  } else if (drawn)
    for (const [i, q] of drawn.plots.entries()) {
      const e = drawn.each[i];
      if (q.use !== 'home' || !e?.homes) continue;
      steps.push({ act: 'build', args: { plot: `$${n}.${i}`, kit: e.kit } });
      marks.push({ outline: q.poly, kit: e.kit, homes: e.homes });
    }
  for (const r of p.rows)
    if (free.has(r.plot)) {
      steps.push({ act: 'build', args: { plot: r.plot, kit: r.kit } });
      marks.push({ plot: r.plot, kit: r.kit, homes: r.homes });
    }
  return steps.length > n ? { steps, marks } : null;
}

const drop = (x, p, rest = 0) => {
  x.N.plans = x.N.plans.filter(q => q !== p);
  if (rest) x.N.rest = Math.max(x.N.rest ?? 0, x.w.t + rest);
};
function intend(x, { o, j }, state) {
  const { w, N, me } = x,
    p = {
      ...{ id: 'n' + (N.next = (N.next ?? 0) + 1), t: w.t, what: o.what, place: o.place },
      ...{ say: sayOf(x, o), why: whyOf(x, o, j.loan), state, cost: Math.round(j.v.cost), marks: [] },
      ...{ key: o.key, rows: o.rows, homes: o.homes, after: Math.round(o.after) },
      ...(o.way ? { way: o.way, size: o.size, hands: o.hands, good: o.good } : {}),
      ...(o.plot ? { plot: o.plot } : {}),
      ...(o.firm ? { firm: o.firm } : {}),
      ...(j.loan ? { loan: j.loan } : {}),
      // A bold head has it on the table the next month
      ready: w.t + (me.leans.daring > BOLD ? 1 : Math.max(1, Math.round(2 / Math.max(1, me.strength)))),
    };
  if (o.lay) {
    // The surveyor goes out once, now that they have made up their mind
    const k = o.what === 'works' ? 'noWorks' : 'noGround',
      was = (N[k] ??= {})[o.place],
      n = was?.n ?? 0;
    if (w.t - (N.surveyed ?? -9) < 4) return null;
    N.surveyed = w.t;
    p.lay = { ...o.lay, since: w.t, ...(n ? { near: elsewhere(x, o.place, n) } : {}) };
    if (!drawnAs(w, p.lay)) {
      N[k][o.place] = { t: w.t, n: n + 1, until: w.t + 14 * (n + 1) };
      return null;
    }
  }
  const c = compose(x, p);
  if (!c) return null;
  p.marks = c.marks;
  N.plans.push(p);
  return p;
}
const OBJECTS = {
  dear: 'It would leave us with nothing in hand',
  bare: 'It would leave us too little in hand',
  poor: 'They do not believe that it will pay',
  pinched: 'Too much of what comes in would go on loans',
};
// The same idea with the figures of today
function again(x, p) {
  if (p.what === 'works' && taken(x.w).has(p.good)) return null; // somebody was quicker
  if (p.what === 'works') return worksIdea(x, p.way, p.place, p.lay ? null : p.plot, p.hands);
  if (p.what === 'buy') {
    const f = x.w.firms[p.firm];
    return f?.open && f.owner !== 'administration' ? buyOf(x, f) : null;
  }
  const cost = sum(p.rows.map(r => r.cost)) || p.cost;
  return {
    ...p,
    cost: Math.max(cost, p.lay ? p.cost : 0),
    brings: p.homes * homeBrings(x, p.place),
    worth: worthOfHomes(x, p.place, p.homes, p.cost),
  };
}
export const buyOf = (x, f) => {
  const y = (pays(x, f.way, f.place, f.size, f.work, 0) * f.plant + sum(f.books.slice(-12).map(b => b.profit))) / 2;
  return {
    ...{ what: 'buy', key: `buy:${f.id}`, place: f.place, firm: f.id, rows: [], homes: 0, hands: f.hands, after: 3 },
    ...{ cost: priceOf(x.w, f), brings: (0.8 * y) / 12, good: recipe(x.w, f.way).out },
    worth: 0.3 * f.plant + 0.7 * f.cash + 0.1 * jobs(x, f.place, f.hands),
  };
};

// The day has come: is it still sound, will Finance have it, and then it is done or laid before the player
function begin(x, p) {
  const { w, me, N } = x,
    D = w.departments,
    not = (rest, months = 0) => {
      if (p.state === 'saving') return; // it may be by and by
      if (months) N.gone = { ...N.gone, [p.key]: w.t + months };
      drop(x, p, rest);
    };
  let o = again(x, p),
    c = o && compose(x, p),
    q = null;
  if (!c) return drop(x, p, 1);
  // With the surveyor's and the builders' own figures, and a loan that is large enough for them
  for (let go = 0; go < 2; go++) {
    const j = judge(x, { ...o, key: p.key });
    if (!j.v.ok) return smaller(x, p, j) ? undefined : not(2, 12);
    if (q && (j.loan?.amount ?? 0) === (p.loan?.amount ?? 0)) break;
    if (j.loan) p.loan = j.loan;
    else delete p.loan;
    c = compose(x, p);
    q = me.quote('project', { steps: c.steps, say: p.say });
    if (!q.ok) return not(1, 6);
    // Where Works is not to be relied on, somebody able allows for it
    o = { ...o, cost: q.cost * (1 + (q.reckoned?.more ?? 0) * clamp(me.able + 0.1)), after: q.months };
  }
  if (o.after > 84) return not(2, 24);
  p.marks = c.marks;
  p.cost = Math.round(q.cost);
  const about = { key: p.key, cost: q.cost, brings: o.brings, after: q.months, worth: o.worth },
    v = me.sound({ ...about, loan: p.loan });
  let why = whyOf(x, o, p.loan);
  if (p.loan) {
    const F = wouldRaise(w, { ...about, ...p.loan });
    if (!F.ok) {
      N.noLoan = w.t + 12;
      const says = (F.says ?? OBJECTS[F.why] ?? 'Nobody will lend us so much').replace(/\.$/, '');
      if (me.setting('project', q.cost) !== 'ask' && me.setting('borrow', p.loan.amount) !== 'ask') {
        news(
          w,
          `Economic Planning wished to borrow ${pounds(p.loan.amount)}. ${p.say}. Finance would not put its name to it. ${says}`,
          { place: p.place },
        );
        return drop(x, p, 4);
      }
      why += ` Finance is against it. ${says}.`;
    }
  }
  const r = x.put(
    'project',
    { steps: c.steps, say: p.say },
    { why, expects: hopes(x, o, v), cost: q.cost, key: p.key, months: 4 },
  );
  if (r.asked) {
    p.state = 'asked';
    p.proposal = D.proposals.at(-1).id;
  } else if (r.done) begun(x, p);
  else if (r.why === ENOUGH) p.ready = w.t + 1;
  else not(3, 6);
}
// Too much for us as it was thought out. The same thing on a smaller scale, if that is still worth having
function smaller(x, p, { v }) {
  const k = 0.72,
    // A bold head would sooner wait for the next good year than do it by halves
    least = x.me.leans.daring > BOLD ? 0.45 * (p.first ??= p.hands) : 12;
  if (p.what !== 'works' || p.state === 'saving' || v.why === 'poor' || p.hands < least) return false;
  Object.assign(p, { hands: Math.round(p.hands * k), size: p.size * k, ready: x.w.t + 1 });
  const o = again(x, p);
  Object.assign(p, { rows: o.rows, homes: o.homes, cost: Math.round(o.cost), say: sayOf(x, o) });
  return true;
}
// d: how it was signed, if the player had a say in it. It may have become another thing by then
function begun(x, p, d) {
  const { w, N, me } = x;
  if (d?.changed) {
    const L = (w.departments.promised ?? []).filter(q => q.say === d.args.say),
      // The streets that were laid out for it belong to it as well
      laid = [...new Set(L.map(q => w.plots[q.plot]?.on))].map(id => w.streets[id]).filter(s => s?.laid >= d.t);
    Object.assign(p, {
      say: d.args.say ?? p.say,
      marks: [
        ...laid.map(s => ({ street: s.pts, w: s.w })),
        ...L.map(({ plot, args: { kit, way } }) => ({ plot, ...(kit ? { kit } : {}), ...(way ? { way } : {}) })),
      ],
    });
  }
  N.rest = w.t + Math.round(9 - 7 * me.leans.daring);
  if (w.departments.promised?.some(q => q.say === p.say)) p.state = 'waiting';
  else drop(x, p);
}

function goOn(x, p) {
  const { w, me, N } = x,
    D = w.departments;
  if (p.state === 'waiting') {
    if (!D.promised?.some(q => q.say === p.say)) drop(x, p);
  } else if (p.state === 'asked') {
    if (D.proposals.some(q => q.id === p.proposal)) return;
    const d = D.done.find(d => d.key === p.key && d.signed && d.t >= p.t);
    if (d) return begun(x, p, d);
    // Refused, or nobody signed it. Either way they don't come running with the next
    N.gone = { ...N.gone, [p.key]: w.t + 12 };
    if (p.what === 'homes') (N.was ??= {})[p.key] = p.homes;
    drop(x, p, 8);
  } else if (p.state === 'saving') {
    if (w.t > p.until) {
      N.gone = { ...N.gone, [p.key]: w.t + 24 };
      drop(x, p, 3);
    } else if ((w.t - p.t) % 3 === 0) begin(x, p);
  } else if (w.t >= p.ready) begin(x, p);
}

// Homes for a place, laid before the player in one. What lapsed comes again within the year only if it got much worse
function quarter(x) {
  const { w, N } = x;
  if (w.t % 3 !== 2 || x.me.setting('build') === 'hand' || N.plans.some(p => p.what === 'homes')) return;
  const o = homesIdea(x, true),
    lapsed = o && N.gone?.[o.key] > w.t;
  if (!o || x.me.ours(o.key) || (lapsed && !(o.homes > 1.75 * (N.was?.[o.key] ?? Infinity)))) return;
  const j = judge(x, o);
  if (j.v.ok) intend(x, { o, j }, 'drawing');
}
export function think(x) {
  const { w, me, N } = x;
  N.plans ??= [];
  for (const p of [...N.plans]) goOn(x, p);
  for (const k in N.gone ?? {}) if (N.gone[k] <= w.t) delete N.gone[k];
  if (me.setting('project') === 'ask' || me.setting('build') === 'ask') quarter(x);
  // A bold one has it in their head on the first day, while the money is there
  const first = me.leans.daring > BOLD ? 1 : 3;
  if (me.setting('project') === 'hand' || w.t < (N.rest ?? first) || w.t % 3 !== 1) return;
  // There may be as many plans as they like. But money that is put by for one isn't spent on another
  if (N.plans.some(p => p.state === 'saving')) return;
  const { sound, nearly } = look(x);
  if (sound && !invite(x, sound)) intend(x, sound, 'drawing');
  if (!nearly || nearly.o.key === sound?.o.key) return;
  // What is beyond our own purse may not be beyond somebody else's
  if (invite(x, nearly, true) || sound || me.leans.daring > 0.45) return;
  // Or else somebody patient puts the money by for it, if there is any to put by
  const H = w.econ.history,
    a = (x.B.cash - (H.at(-13)?.cash ?? x.B.cash)) / 12,
    lacks = nearly.j.v.cost + x.want * x.month + x.B.left - x.B.cash,
    months = lacks / a;
  if (!(a > 15) || months > 72) return;
  const p = intend(x, nearly, 'saving');
  if (p) p.until = w.t + Math.round(Math.max(12, months * 1.6));
}
