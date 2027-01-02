// What the Administration can do. Each is act(world, args) -> { ok, why, ... }, and quote(world, 'act', args) says the
// same without doing it.
// Every act is written once, as a plan: either { why } (a refusal) or { cost, why, needs, do }. quote() stops there;
// the act goes on to do it. So a quote is never different from the bill, but for building work: there it is what the
// head of Works reckons (departments/works-terms.mjs), and the bill is what it comes to.
// Costs are pounds. Building work is paid month by month as it is done, by the same rules as anybody else's, so it can
// be begun with less than the whole cost in hand, and it stops if the money does.
import * as R from '../record.mjs';
import { fits, homesIn } from '../core/room.mjs';
import { sum, r2, clamp, pay, account, news, nameOf, lend as lendTo, repayLoan, free, copyDebts } from './money.mjs';
import { acre, isLand, isWorks, kitOf, known, lies, recipe, travels } from './goods.mjs';
import {
  costOf,
  houseCost,
  sizeOf,
  row,
  localPoly,
  plotPrice,
  landRent,
  site,
  suited,
  begin,
  shut,
  shutPrice,
  shopLet,
  scale,
} from './index.mjs';
import { takes } from './builders.mjs';
import { doubt, reckon } from './departments/works-terms.mjs';
import { MEN, digs, each as gangCost, forJobs, needed, setGangs, toPay } from './gangs.mjs';
import { stalls } from './market.mjs';
import { low } from '../trade/goods.mjs';
import { acres, miles, feet, amount as weight, percent } from '../page/units.mjs';
import { sterling, shillings, MONTHS } from '../page/words.mjs';
import { hypot } from '../core/sums.mjs';
import { acts } from '../core/door.mjs';
import { G, called } from '../core/game.mjs';
import { choose } from '../core/time.mjs';
import { handed } from './departments/index.mjs';
import { gathers, lenders, room, whyDear } from './departments/finance-terms.mjs';
let extend = null;
try {
  ({ extend = null } = await import('../world/extend.mjs'));
} catch {
  /* no surveyor: layOut says so */
}
export { extend as surveyor };

const US = 'administration',
  pounds = x => '£' + Math.round(x).toLocaleString('en-GB'),
  no = why => ({ why, no: true }),
  cash = w => w.parties[US].cash,
  num = x => typeof x === 'number' && Number.isFinite(x);
// Economic Planning counts in what the player does with their own hand too. Whoever is at the head of it bargains for
// ground and works, and with fewer clerks than usual it is so many months more before the papers are ready and anybody
// can begin. Able .5 and as many clerks as usual: as it always was
const office = w => (w.departments?.of.planning ? handed(w, 'planning') : { able: 0.5, strength: 1 }),
  haggled = w => 1 + (0.5 - office(w).able) * 0.2;
export const papers = (w, months) => Math.max(0, Math.round(months * (1 / office(w).strength - 1)));
const USE = {
    cottage: 'home',
    villa: 'home',
    terrace: 'home',
    shop: 'shop',
    inn: 'inn',
    church: 'civic',
    school: 'civic',
  },
  A = id => (s => (/^[aeiou]/.test(s) ? 'an ' + s : 'a ' + s))(called(id));
const busy = (w, plot) => w.econ.sites.some(s => s.plot === plot),
  at = (w, p) => w.places[p.place].name,
  at_ = (w, id) => w.places[id].name;
// A plot we may put something on
function ground(w, id) {
  const p = w.plots[id];
  if (!p || p.gone != null) return no('There is no such plot');
  if (p.building) return no('Something already stands there');
  if (busy(w, id)) return no('Somebody is already building there');
  if (p.lease && p.lease.until > w.t && p.lease.to !== US) return no(`That plot is let to ${nameOf(w, p.lease.to)}`);
  if (p.owner !== US && p.lease?.to !== US) return no(`It belongs to ${whom(w, p.owner)}. Buy it first`);
  if (p.rough) return no('The street there is not finished');
  return { p };
}
// How long a job would take is worked out once for as long as nothing has altered: a quote is asked for, and then the
// same thing is done. Only a memory
const reckoned = new WeakMap();
function taking(w, job) {
  const now = [
    w.t,
    cash(w),
    w.econ.gangs?.map(g => JSON.stringify(g.at)).join() ?? '',
    ...w.econ.sites.map(s => s.id + (s.held ? '-' : '') + (s.payer === 'outside' ? '' : account(w, s.payer).cash)),
  ].join();
  let m = reckoned.get(w);
  if (m?.now !== now) reckoned.set(w, (m = { now, of: {} }));
  return (m.of[JSON.stringify(job)] ??= takes(w, job));
}
// Work that is paid for as it goes. job is the site as it will be: how long it takes depends on what the builders have
// in hand already (builders.mjs). months is until it is done, begins how many of those go by before anybody comes, and
// only the others are paid for.
// cost is what it will come to. What the quote says is what the head of Works takes it for, with `reckoned`: whose word
// it is, and how much more it may come to (a part of the cost: 0 if they are to be relied on). gangs: for a job that is
// dug, how many we have and how many may be at jobs. first, what the ground costs, is paid at once and known to the
// penny
const BUILT = /^months of work|^tons of brick|timber|stone/;
export const works = (w, cost, job, say, needs, act, first = 0) => {
  const t = taking(w, job),
    { begins } = t;
  if (t.months >= 600) return no('There are no builders to be had');
  const R = reckon(w, job, { cost: cost - first, months: t.months - begins }),
    { months } = R,
    all = begins + months;
  if (R.more) {
    cost = first + R.cost;
    needs = needs.map(x => (BUILT.test(x.what) ? { ...x, n: Math.max(1, Math.round(x.n * R.k)) } : x));
  }
  const each = (cost - first) / months,
    have = cash(w),
    dug = digs(job),
    late = job.ready > w.t && begins <= job.ready - w.t;
  return have < first + Math.min(each, cost - first)
    ? no(`It would cost ${pounds(cost)}. We have ${pounds(have)}, which is not enough to begin upon`)
    : {
        cost: r2(cost),
        months: all,
        begins,
        'a month': r2(each),
        now: r2(first),
        say,
        needs,
        why: `${say}. ${cost < 0.5 ? 'It costs nothing beside the gang, and takes' : `About ${pounds(cost)}, to be paid over`} ${few(months)} month${months > 1 ? 's' : ''}${begins ? `. ${late ? 'The papers will not be ready before, and it' : dug ? 'No gang is free yet, and it' : 'The builders are busy, and'} could begin in ${few(begins)} month${begins > 1 ? 's' : ''}` : ''}${have < cost ? `. We have ${pounds(have)} of it at present` : ''}${R.more ? `. ${doubt(R)}` : ''}`,
        ...(R.by ? { reckoned: { by: R.by, more: r2(R.more) } } : {}),
        ...(dug ? { gangs: { all: w.econ.gangs?.length ?? 0, most: forJobs(w) } } : {}),
        do() {
          const made = act(),
            s = R.more && w.econ.sites.find(s => s.id === made.site);
          // kept beside the job, so that it can be said afterwards how far it was out
          if (s) Object.assign(s, { said: r2(R.cost - (s.start || 0) * R.k), ...(R.by ? { by: R.by } : {}) });
          return made;
        },
      };
};
const whom = (w, id) => {
    const n = nameOf(w, id);
    return id === 'landlords' ? 'the private landlords' : / farms$/.test(n) ? 'the ' + n : n;
  },
  few = n =>
    ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ||
    String(n),
  Cap = s => s[0].toUpperCase() + s.slice(1);
// What lenders say besides, when there is a Finance department. Sums to the nearest hundred, for they are an opinion
const near = x => pounds(x < 500 ? Math.round(x / 5) * 5 : Math.round(x / 50) * 50),
  some = x => percent(Math.max(1, Math.round(Math.abs(x) * 4)) / 4).replace(/ per cent$/, ''),
  missedSay = T => (T.marks ? `. We have missed ${few(T.marks)} payment${T.marks > 1 ? 's' : ''} in five years` : ''),
  moreClerks = m =>
    m.clerks
      ? `. ${Cap(few(m.clerks))} more clerk${m.clerks > 1 ? 's' : ''} could look after ${near(m.more)} more`
      : '',
  headSay = T =>
    !T.known || Math.abs(T.headAdds) < 0.2
      ? ''
      : T.headAdds < 0
        ? `. They think well of ${T.head}, and ask ${some(T.headAdds)} less`
        : T.head
          ? `. They ask ${some(T.headAdds)} more than they might, not being sure of ${T.head}`
          : `. They ask ${some(T.headAdds)} more while nobody is at the head of Finance`,
  limits = m => ({
    room: Math.round(m.pounds),
    by: m.by,
    ...(m.clerks ? { clerks: m.clerks, more: Math.round(m.more), says: moreClerks(m).slice(2) } : {}),
  }),
  DEAR = {
    money: () => 'What money costs Outside',
    loans: () => 'The part of our income that goes on loans',
    missed: T => `${Cap(few(T.marks))} payment${T.marks > 1 ? 's' : ''} missed in five years`,
    head: T => (T.head ? `What they think of ${T.head}` : 'Nobody at the head of Finance'),
  },
  dear = (T, share) => whyDear(T, share).map(p => ({ ...p, adds: r2(p.adds), says: DEAR[p.what](T) }));
// The words of this file, for the others of the rules that make sentences
export const say = {
  ...{ pounds, near, percent, shillings, few, Cap, some, missed: missedSay, more: moreClerks, head: headSay },
  ...{ limits, dear, no },
  when(w, t) {
    const d = R.date(w, t);
    return `${MONTHS[d.month]} ${d.year}`;
  },
};
const goods = h =>
  [
    { what: 'months of work', n: Math.round(h.work) },
    { what: 'tons of brick', n: Math.round(h.brick || 0) },
    { what: 'pounds of timber, slate and glass from Outside', n: Math.round(h.other || 0) },
  ].filter(x => x.n);

// The last few surveys, so a quote on the screen doesn't draw the same streets again and again. Only a memory: it is
// never saved, and forgetting it changes nothing
// The page has them drawn by a worker (page/build/), which is given the question from askOf() and whose answer
// remember() puts here: x as extend() returned it, plots, streets and fields the new records.
const drawn = new Map(),
  keyOf = (w, ask) => [w.seed, w.t, w.log.length, JSON.stringify(ask)].join('|');
export const askOf = ({ place, homes = 12, near, use, kit, since, few }) => ({
  place,
  ...(kit ? { kit } : { homes }),
  near,
  owner: US,
  ...(use === 'works' ? { use } : {}),
  ...(since != null ? { since } : {}),
  ...(few ? { few: true } : {}),
});
export function remember(w, args, { x, plots, streets, fields }) {
  if (drawn.size > 8) drawn.delete(drawn.keys().next().value);
  drawn.set(keyOf(w, askOf(args)), { x, W2: { plots, streets, fields } });
}
function survey(w, ask) {
  const k = keyOf(w, ask);
  if (!drawn.has(k)) {
    const W2 = structuredClone(w);
    if (drawn.size > 8) drawn.delete(drawn.keys().next().value);
    let x;
    try {
      x = extend(W2, ask);
    } catch (e) {
      // Streets that close on themselves are more than planning/survey.mjs can cut up now and then. It was only a copy
      x = { ok: false, why: 'The surveyor can make nothing of the ground there' };
    }
    drawn.set(k, { x, W2: { plots: W2.plots, streets: W2.streets, fields: W2.fields } });
  }
  return drawn.get(k);
}

// The plots and streets of a plan to lay out, as the surveyor draws them, for whoever wants to show or to reckon with
// them before anything is done: { plots: [record], each: [{ kit, homes }], streets: [record] }, or null. It takes as
// long as the quote does, and the quote after it nothing
export function drawnAs(w, args) {
  const { W2, x } = survey(w, askOf(args));
  return x?.ok
    ? { plots: x.plots.map(id => W2.plots[id]), each: x.each, streets: x.streets.map(id => W2.streets[id]) }
    : null;
}
const readyBy = (w, months) => (n => (n ? { ready: w.t + n } : {}))(papers(w, months));
// What a works takes to set up, whatever plot it stands on. size in tonnes a month, left out: a usual one. plant: the
// building and its machines, in pounds; start: what it has in hand to begin with; work: months of building
export function setUp(w, way, place, size) {
  const E = w.econ,
    r = recipe(w, way),
    as = suited(w, way, place),
    q = num(size) ? size : Math.max(1, r.usual / as.work),
    big = scale(w, way, q),
    s = { ...as, work: as.work * big.work },
    plant = r.plant * big.plant * q,
    start =
      q * (s.work * E.wage + s.other + sum(Object.entries(s.use).map(([g, n]) => n * E.prices[place][g]))) * 2.5 +
      plant * 0.02;
  return {
    r,
    s,
    q,
    kit: kitOf(way, q * s.work),
    plant,
    start,
    work: (plant * 0.35) / E.wage,
    cost: plant * 1.02 + start,
  };
}

const plans = {
  // seed: which of the many houses of its kind it is to be, so that what the page showed is what is built. Left out,
  // the record picks one
  // { plot, kit } for a home, shop, inn, school or church; { plot, way, size?, name? } for a works of our own, size in
  // tonnes a month (what is shown is in page/units.mjs)
  build(w, { plot, kit, way, size, name, seed } = {}) {
    const g = ground(w, plot);
    if (g.no) return g;
    const { p } = g,
      E = w.econ;
    if (!way) {
      if (!costOf(kit)) return no(`Nobody here can build ${kit ? A(kit) : 'that'}`);
      const f = fits(kit, localPoly(w, p), p.street);
      if (!f) return no(`${A(kit)[0].toUpperCase() + A(kit).slice(1)} does not fit on that plot`);
      const homes = homesIn(kit, f.W, f.D),
        h = sizeOf(kit, homes),
        pace = Math.max(6, h.work / 10),
        ready = readyBy(w, 1),
        what = homes > 1 ? `a row of ${few(homes)} houses` : { cottage: 'a house', villa: 'a villa' }[kit] || A(kit);
      return works(
        w,
        houseCost(w, p.place, kit, homes),
        { kind: 'building', payer: US, place: p.place, work: h.work, pace, ...ready },
        `${Cap(what)} at ${at(w, p)}`,
        goods(h),
        () => ({
          site: site(w, {
            kind: 'building',
            payer: US,
            place: p.place,
            plot,
            kit,
            use: USE[kit],
            ...row(w, plot, kit),
            ...h,
            ...ready,
            pace,
            what,
            ...(seed != null ? { seed } : {}),
          }).id,
        }),
      );
    }
    if (isLand(way)) return no('Farming needs fields, not a building plot');
    if (!(isWorks(way) || lies(way)) || !known(w, way)) return no(`Nobody here knows how to run ${A(way)}`);
    if (lies(way) && !E.under[p.place]?.includes(way)) return no(`Nobody has found ${lies(way)} under ${at(w, p)}`);
    const { r, s, q, kit: k, plant, start, work } = setUp(w, way, p.place, size),
      none = Object.keys(s.use).filter(
        g =>
          travels(g) === 'local' &&
          !Object.values(w.firms).some(f => f.open && f.place === p.place && recipe(w, f.way).out === g),
      );
    if (!(q > 0)) return no('Say how much it is to make');
    if (!fits(k, localPoly(w, p), p.street))
      return no(`${A(way)[0].toUpperCase() + A(way).slice(1)} needs a bigger plot than that`);
    const h = { work, brick: (plant * 0.15) / E.prices[p.place].brick, other: plant * 0.5 },
      pace = Math.max(8, h.work / 14),
      ready = readyBy(w, 3),
      titled = [`${at(w, p)} ${called(way)}`, `${at(w, p)} New ${called(way)}`, `${at(w, p)} Third ${called(way)}`],
      title = name || (titled.find(t => !Object.values(w.firms).some(f => f.name === t)) ?? titled[0]);
    if (none.length) {
      const g = none[0],
        left = g => acre(w, g).tonnes * E.world[g] - acre(w, g).work * E.wage,
        want = isLand(g) && (left('grain') + acre(w, g).work * E.wage) / acre(w, g).tonnes;
      if (!want || want <= E.world[g])
        return no(
          `It needs ${none.join(' and ')}. There is none to be had in ${at(w, p)}, and it cannot be brought in`,
        );
      const gets = E.world[r.out] - 0.35 + sum(Object.entries(r.also).map(([k, n]) => n * E.world[k])),
        bill =
          s.use[g] * want +
          sum(Object.entries(s.use).map(([k, n]) => (k === g ? 0 : n * E.prices[p.place][k]))) +
          s.work * E.wage;
      return no(
        `It needs ${low(g)} from the farms near by, and they would want about ${sterling(want)} a ton. The ${low(r.out)} would then cost ${sterling(bill)} a ton to make and would fetch ${sterling(gets)}`,
      );
    }
    return {
      ...works(
        w,
        plant * 1.02 + start,
        { kind: 'building', payer: US, place: p.place, work: h.work, pace, ...ready },
        `${Cap(A(way))} at ${at(w, p)}, to make ${weight(r.out, q)} of ${low(r.out)} a month`,
        [
          ...goods(h).map(x =>
            /timber/.test(x.what) ? { ...x, what: 'pounds of machines and timber from Outside' } : x,
          ),
          { what: 'hands at full work', n: Math.round(q * s.work) },
          { what: 'pounds to begin work with', n: Math.round(start) },
          ...Object.entries(s.use).map(([g, n]) => ({ what: `tons of ${low(g)} a month`, n: r2(n * q) })),
        ],
        () => {
          let id = title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
          while (w.firms[id]) id += '-2';
          w.firms[id] = {
            id,
            name: title,
            owner: US,
            way,
            place: p.place,
            building: null,
            cash: 0,
            size: q,
            hands: 0,
            out: 0,
            books: [],
            open: false,
            local: false,
            use: s.use,
            other: s.other,
            work: s.work,
            work0: s.work,
            plan: 0.5,
            pay: 1,
            stock: {},
            got: 0,
            cost: 0,
            debt: 0,
            plant,
            lean: 0,
            dug: 0,
            since: 0,
            built: null,
            m: { sales: 0, sold: 0, goods: 0, wages: 0, upkeep: 0, rates: 0, interest: 0, hands: 0 },
          };
          return {
            firm: id,
            site: site(w, {
              kind: 'building',
              payer: US,
              place: p.place,
              plot,
              kit: k,
              use: 'works',
              firm: id,
              start,
              homes: 0,
              ...h,
              ...ready,
              pace,
              what: A(way),
              ...(seed != null ? { seed } : {}),
            }).id,
          };
        },
      ),
    };
  },
  // since, few, shown: as in world/extend.mjs. With `shown`, the plan that was on the screen is built or none.
  // { place, homes, near?: [x, y] } or { place, use: 'works', near? } for one big plot. { place, kit, near } is one
  // plot for a building of that kind, beside a street there is, ours as soon as it is paid for and kept from other
  // builders; way, for a works, is only what it is called. More plots, and streets if they are needed. world/extend.mjs
  // draws them; until the work is done they can't be built on. Also returns { plots, streets, rebake }
  // Of a field only what is needed is taken and paid for, and the rest goes on: see world/divide.mjs. `taken` says so
  // in a line.
  layOut(w, { place, homes = 12, near, use, kit, way, since, few: short, shown } = {}, glance) {
    const P = w.places[place];
    if (!P) return no('There is no such place');
    if (!extend)
      return no(
        `There is no surveyor. ${R.plotsIn(w, place).filter(p => !p.building && p.owner === US).length} plots are already laid out in ${P.name}`,
      );
    if (!(homes >= 1)) return no('Say how many homes there should be room for');
    if (glance) return { cost: 0, why: 'There was ground for it when it was drawn' };
    // The surveyor is asked first, on a copy, so the quote is for the streets that will really be drawn. The same world
    // always gets the same drawing
    const ask = askOf({ place, homes, near, use, kit, since, few: short }),
      { W2, x } = survey(w, ask);
    if (!x?.ok) return no(x?.why || 'There is no room for it');
    if (shown && shown !== x.drawing) return no('The ground has changed since this was drawn. Look at it again');
    const metres = sum(
        x.streets.flatMap(id =>
          W2.streets[id].pts.map((p, k, L) => (k ? hypot(p[0] - L[k - 1][0], p[1] - L[k - 1][1]) : 0)),
        ),
      ),
      land = x.fields.map(id => W2.fields[id]),
      theirs = land.filter(f => f.owner && f.owner !== US),
      spare = land.length ? 0 : 0.5 * sum(x.plots.map(id => plotPrice(w, W2.plots[id]))),
      /* open ground between the houses is private landlords', and they ask half of what a plot there sells for */
      acre = spare + sum(theirs.map(f => fieldPrice(w, f))),
      h = { work: metres * 0.32 + x.plots.length * 0.8, brick: 0, other: metres * 0.45 + x.plots.length },
      pace = Math.max(6, h.work / 8),
      // One plot is fenced off at once, and paid for like anything that is ordered. Streets are laid by a gang
      men = (kit ? h.work : toPay(h.work, pace)) * w.econ.wage * 1.05,
      cost = men + h.other + acre,
      ready = readyBy(w, 2);
    // A plot is not a home: some are cut for a row of houses under one roof. The last row is counted whole, so there
    // may be room for more than was asked, and for fewer where the open ground ends
    const n = x.plots.length,
      rows = x.each.filter(e => e.homes > 1).length,
      wide = x.size?.map(feet).join(' feet by '),
      say = kit
        ? `One plot for ${A(way || { cottage: 'house', terrace: 'row of houses' }[kit] || kit)} at ${P.name}, ${wide} feet`
        : use === 'works'
          ? `One plot for a works at ${P.name}, ${wide} feet`
          : `${n} plot${n > 1 ? 's' : ''}, room for about ${x.homes} home${x.homes > 1 ? 's' : ''}${!rows ? '' : rows === n ? (n > 1 ? ', each plot for a row of houses' : ' in a row') : `: ${rows} for ${rows > 1 ? 'rows' : 'a row'} of houses, ${n - rows} for one house${n - rows > 1 ? ' each' : ''}`}`;
    const stays = sum((x.left || []).map(id => W2.fields[id].ha)),
      from = [...new Set(land.map(f => f.owner))].map(id => (!id || id === US ? 'our own land' : whom(w, id))),
      taken = land.length
        ? `It takes ${acres(sum(land.map(f => f.ha)))} from ${from.length > 1 ? from.slice(0, -1).join(', ') + ' and ' + from.at(-1) : from[0]}${stays ? `. The other ${acres(stays)} ${/acre$/.test(acres(stays)) ? 'stays' : 'stay'} farmland` : ', and leaves no field there'}`
        : '';
    const note =
        use === 'works' || kit || x.homes === homes
          ? ''
          : x.homes < homes
            ? `There is no open ground here for ${homes}`
            : `${Cap(few(x.homes - homes))} more than asked for: a row is never cut short`,
      needs = [
        { what: 'months of work', n: Math.round(h.work) },
        { what: 'pounds of stone, pipe and fencing', n: Math.round(h.other) },
        ...(land.length ? [{ what: 'fields cut into', n: new Set(land.map(f => f.of || f.id)).size }] : []),
        { what: 'pounds for the ground', n: Math.round(acre) },
      ];
    // The ground is paid for, and what is for sale of a field that is now smaller costs so much less
    const buy = () => {
      const was = (w.econ.forSale || []).filter(s => s.field).map(s => [s, w.fields[s.field]?.ha]),
        y = extend(w, { ...ask, shown });
      if (!y?.ok) return { ok: false, why: y?.why || 'There is no room for it' };
      for (const [s, ha] of was) {
        const f = w.fields[s.field];
        if (f && f.gone == null && f.ha < ha) s.price = Math.round((s.price * f.ha) / ha);
      }
      for (const f of theirs) pay(w, US, f.owner, fieldPrice(w, f), 'farmland');
      pay(w, US, 'landlords', spare, 'open ground');
      return y;
    };
    if (kit) {
      const have = cash(w);
      return have < cost
        ? no(`It would cost ${pounds(cost)}. We have ${pounds(have)}`)
        : {
            drawing: x.drawing,
            note,
            taken,
            cost: r2(cost),
            months: 0,
            'a month': 0,
            now: r2(cost),
            say,
            needs,
            why: `${say}, for ${pounds(cost)}`,
            do: () => {
              const y = buy();
              if (y.ok === false) return y;
              pay(w, US, 'home:' + place, men, 'fencing a plot');
              pay(w, US, 'outside', h.other, 'fencing a plot');
              for (const id of y.plots) w.plots[id].held = true;
              return { plots: y.plots, streets: y.streets, rebake: y.rebake };
            },
          };
    }
    return {
      drawing: x.drawing,
      note,
      taken,
      ...works(
        w,
        cost,
        { kind: 'streets', payer: US, place, work: h.work, pace, ...ready },
        say,
        needs,
        () => {
          const y = buy();
          if (y.ok === false) return y;
          for (const id of y.plots) w.plots[id].rough = true;
          return {
            plots: y.plots,
            streets: y.streets,
            rebake: y.rebake,
            site: site(w, {
              kind: 'streets',
              payer: US,
              place,
              plots: y.plots,
              ...h,
              ...ready,
              pace,
              what: 'new streets',
            }).id,
          };
        },
        acre,
      ),
    };
  },
  // { amount, from: 'outside' or 'pool' (the savings bank), months }. What they ask goes by whoever is at the head of
  // Finance, and how much they will lend in all by its clerks (departments/finance-terms.mjs). limits, dear: what
  // stands
  // in the way of more, what would move it, and what the rate is made of
  borrow(w, { amount, from = 'outside', months = 240 } = {}) {
    const E = w.econ;
    if (!(amount >= 1)) return no('Say how much');
    if (!['outside', 'pool'].includes(from)) return no('Nobody there lends to us');
    months = Math.round(clamp(months, 12, 480));
    const who = from === 'pool' ? 'The savings bank' : 'Lenders Outside',
      T = lenders(w);
    if (T.late) return no(`${who} will not lend to anybody who is behind with payments`);
    if (from === 'pool' && free(w) < amount) return no(`The savings bank has ${pounds(free(w))} it could lend`);
    const past = missedSay(T),
      more = r => amount / months + (amount * r) / 1200,
      share = (T.service + more(T.base)) / Math.max(1, T.income),
      rate = r2(T.base + 3 * share), // the more of our income is already promised, the dearer
      most = room(w, T, { each: 1 / months + rate / 1200 });
    if (T.service + more(rate) > T.most)
      return {
        ...no(
          `We take about ${pounds(T.income)} a month, and ${pounds(T.service)} of it goes on loans. ${who} will lend ${most.pounds < 50 ? 'no more' : `no more than ${pounds(most.pounds)} for that time`}${past}${moreClerks(most)}`,
        ),
        limits: limits(most),
      };
    return {
      cost: 0,
      rate,
      months,
      'a month at first': r2(more(rate)),
      why: `${pounds(amount)} from ${from === 'pool' ? 'the savings bank' : 'lenders Outside'} at ${percent(+rate.toFixed(1))}, to be paid back over ${few(Math.round(months / 12))} year${months < 18 ? '' : 's'}${past}${headSay(T)}`,
      ...(T.known ? { limits: limits(most), dear: dear(T, share) } : {}),
      do: () => {
        const l = lendTo(w, from, US, amount, rate, months);
        if (!l) return { ok: false, why: 'The money never came' };
        return { loan: l.id };
      },
    };
  },
  // { loan?, amount? } Leave out the loan to pay off the dearest first. Bonds run until their day
  repay(w, { loan, amount } = {}) {
    const L = w.econ.loans
      .filter(l => l.to === US && (loan ? l.id === loan : !l.bond))
      .sort((a, b) => b.rate - a.rate)[0];
    if (!L) return no('There is no such loan');
    if (L.bond && w.t < L.due)
      return no(`The bonds run until ${say.when(w, L.due)}. Nobody has to take the money before that`);
    const x = Math.min(amount ?? L.left, L.left);
    if (!(x > 0)) return no('Say how much');
    if (cash(w) < x) return no(`That is ${pounds(x)}, and we have ${pounds(cash(w))}`);
    return {
      cost: r2(x),
      why: `${pounds(x)} to be paid to ${L.from === 'outside' ? 'lenders Outside' : whom(w, L.from)}, ${x < L.left - 0.5 ? `leaving ${pounds(L.left - x)}` : 'which clears the loan'}`,
      do: () => {
        L.back = Math.max(0, (L.back || 0) - x);
        if (L.left - x < 0.01 || !L.back) L.court = false;
        repayLoan(w, L, x);
        return {};
      },
    };
  },
  // { building } of ours with nobody in it
  demolish(w, { building } = {}) {
    const b = w.buildings[building];
    if (!b || b.gone != null) return no('There is nothing there');
    if (b.owner !== US) return no(`It belongs to ${whom(w, b.owner)}. Buy it first`);
    if (b.people) return no(`${b.people} people live there`);
    if (b.firm && w.firms[b.firm]?.open) return no(`${w.firms[b.firm].name} is at work there`);
    if (w.econ.sites.some(s => s.building === building || (s.firm && s.firm === b.firm)))
      return no('Work is going on there');
    // Months of work: a gang pulls a cottage down in one, and takes on hands for a works
    const work = Math.max(
        1,
        (costOf(b.kit)
          ? houseCost(w, b.place, b.kit, b.homes || undefined) * 0.04
          : (w.firms[b.firm]?.plant || 4000) * 0.01) /
          (w.econ.wage * 1.05),
      ),
      pace = Math.max(MEN, work / 3),
      what = `${/^[aeiou]/.test(called(b.kit)) ? 'an' : 'a'} ${called(b.kit)}`;
    return works(
      w,
      toPay(work, pace) * w.econ.wage * 1.05,
      { kind: 'down', payer: US, place: b.place, building, work, pace },
      'To be pulled down by a gang of ours',
      [{ what: 'months of work', n: Math.round(work) }],
      () => ({
        plot: b.plot,
        site: site(w, { kind: 'down', payer: US, place: b.place, building, work, brick: 0, other: 0, pace, what }).id,
      }),
    );
  },
  // { plot }, with whatever stands on it, or { field }. Works are bought with buyWorks
  buyLand(w, { plot, field } = {}) {
    if (field) {
      const f = w.fields[field];
      if (!f || f.gone != null) return no('There is no such field');
      if (f.owner === US) return no('It is ours already');
      const x = fieldPrice(w, f) * 1.1 * haggled(w);
      if (cash(w) < x) return no(`${Cap(whom(w, f.owner))} would want ${pounds(x)}, and we have ${pounds(cash(w))}`);
      return {
        cost: r2(x),
        'rent a year': r2(landRent(w) * f.ha),
        why: `${Cap(acres(f.ha))} from ${whom(w, f.owner)}, for ${pounds(x)}. The farm stays on and pays us rent`,
        do: () => {
          pay(w, US, f.owner || 'outside', x, 'farmland');
          f.owner = US;
          return {};
        },
      };
    }
    const p = w.plots[plot];
    if (!p || p.gone != null) return no('There is no such plot');
    if (p.owner === US) return no('It is ours already');
    if (busy(w, plot)) return no('Somebody is building there');
    const b = w.buildings[p.building];
    if (b?.firm) return no(`That goes with ${w.firms[b.firm].name}. Buy the works`);
    const x = worth(w, p) * 1.1 * haggled(w),
      who = Cap(whom(w, p.owner));
    if (cash(w) < x) return no(`${who} would want ${pounds(x)}, and we have ${pounds(cash(w))}`);
    return {
      cost: r2(x),
      why: `${b ? 'The building and its plot' : 'The plot'} at ${at(w, p)}, from ${whom(w, p.owner)}, for ${pounds(x)}`,
      do: () => {
        pay(w, US, p.owner, x, b ? 'a building' : 'a plot');
        R.sell(w, plot, US, 'bought by the Administration');
        return {};
      },
    };
  },
  // { plot, price?, held? } What a private builder must pay for a plot of ours, or that it is not for sale. price: null
  // goes back to the usual price
  offerLand(w, { plot, price, held } = {}) {
    const p = w.plots[plot];
    if (!p || p.gone != null) return no('There is no such plot');
    if (p.owner !== US) return no(`It belongs to ${whom(w, p.owner)}`);
    if (p.building) return no('Something stands there');
    if (price != null && !(price >= 0)) return no('That is not a price');
    return {
      cost: 0,
      'usual price': plotPrice(w, p),
      why: held ? 'Not for sale' : `For sale at ${pounds(price ?? p.price ?? plotPrice(w, p))}`,
      do: () => {
        if (held != null) {
          if (held) p.held = true;
          else delete p.held;
        }
        if (price === null) delete p.price;
        else if (price != null) p.price = price;
        return {};
      },
    };
  },
  // { firm, amount, rate, months } Money lent straight to a works. It takes the loan if it needs one and nobody asks
  // less
  lend(w, { firm, amount, rate = r2(w.econ.bank), months = 60 } = {}) {
    const f = w.firms[firm];
    if (!f) return no('There is no such works');
    if (!f.open) return no(`${f.name} is shut. Reopen it instead`);
    if (!(amount >= 1)) return no('Say how much');
    if (cash(w) < amount) return no(`We have ${pounds(cash(w))}`);
    const costs = f.books.at(-1)?.cost || 1,
      bank = w.econ.bank + 1.5;
    months = Math.round(clamp(months, 6, 240));
    if (rate < 0) return no('The interest cannot be less than nothing');
    if (rate > bank + 1) return no(`${f.name} can borrow from the bank at ${percent(+bank.toFixed(1))}`);
    if (f.cash > costs * 4 && rate > 1) return no(`${f.name} has ${pounds(f.cash)} in hand and does not want a loan`);
    return {
      cost: amount,
      rate,
      months,
      'back each month': r2(amount / months + (amount * rate) / 1200),
      why: `${pounds(amount)} to ${f.name} at ${percent(rate)}. If the works fails the money is lost`,
      do: () => {
        const l = lendTo(w, US, 'firm:' + firm, amount, rate, months);
        news(w, `The Administration has lent ${pounds(amount)} to ${f.name}`, { firm, place: f.place });
        return { loan: l?.id };
      },
    };
  },
  // { firm, amount } or { place, amount }: given, not lent
  give(w, { firm, place, amount } = {}) {
    const f = w.firms[firm];
    if (!f && !w.places[place]) return no('Say to whom');
    if (f && !f.open) return no(`${f.name} is shut`);
    if (!(amount >= 1)) return no('Say how much');
    if (cash(w) < amount) return no(`We have ${pounds(cash(w))}`);
    const who = f ? f.name : `people in ${w.places[place].name}`;
    return {
      cost: amount,
      why: `${pounds(amount)} to ${who}, not to be paid back`,
      do: () => {
        pay(w, US, f ? 'firm:' + firm : 'home:' + place, amount, 'a gift');
        news(w, `The Administration has given ${pounds(amount)} to ${who}`, f ? { firm, place: f.place } : { place });
        return {};
      },
    };
  },
  // { firm } The works, its building and its money box, from whoever owns it
  buyWorks(w, { firm } = {}) {
    const f = w.firms[firm];
    if (!f) return no('There is no such works');
    if (f.owner === US) return no('It is ours already');
    if (isLand(f.way)) return no('The farms are not for sale. Fields are');
    const x = priceOf(w, f),
      who = f.owner === 'outside' ? 'Its owners Outside' : Cap(whom(w, f.owner));
    if (!f.building) return no('There is nothing left of it');
    if (!f.open && w.econ.sites.some(s => s.firm === firm)) return no('Its new owner has builders in');
    if (cash(w) < x) return no(`${who} would want ${pounds(x)}, and we have ${pounds(cash(w))}`);
    return {
      cost: r2(x),
      why: `${f.name}, as it stands, for ${pounds(x)}${f.debt > 1 ? `. It owes ${pounds(f.debt)}` : ''}`,
      do: () => {
        pay(w, US, f.owner, x, 'a works');
        f.owner = US;
        f.local = false;
        R.sell(w, w.buildings[f.building].plot, US, 'the works changed hands');
        news(w, `The Administration has bought ${f.name}`, { firm, place: f.place });
        return {};
      },
    };
  },
  // { firm, money? } Start a shut works again as our own. Whoever owns the building is paid for it
  reopen(w, { firm, money } = {}) {
    const f = w.firms[firm];
    if (!f) return no('There is no such works');
    if (f.open) return no(`${f.name} is open`);
    if (!f.building || w.buildings[f.building].gone != null || f.closed == null)
      return no('There is no building to open');
    if (!f.open && w.econ.sites.some(s => s.firm === firm)) return no('Its new owner has builders in');
    if (f.owner !== US && f.closed > w.t - 1) return no('Its affairs are being wound up. It can be had next month');
    const need =
        f.size *
          0.5 *
          (f.work * w.econ.wage + f.other + sum(Object.entries(f.use).map(([g, q]) => q * w.econ.prices[f.place][g]))) *
          3 +
        f.plant * 0.02,
      m = money ?? need,
      x = f.owner === US ? 0 : shutPrice(f);
    if (m < need * 0.3) return no(`That is too little to begin with. It needs about ${pounds(need)}`);
    if (cash(w) < m + x) return no(`It would cost ${pounds(m + x)}, and we have ${pounds(cash(w))}`);
    return {
      cost: r2(m + x),
      'for the works': r2(x),
      'to start with': r2(m),
      why: `${f.name} to be opened again at half its size, with ${pounds(m)} to begin upon`,
      do: () => {
        begin(w, f, US, m);
        news(w, `The Administration has reopened ${f.name}`, { firm, place: f.place });
        return {};
      },
    };
  },
  closeWorks(w, { firm } = {}) {
    const f = w.firms[firm];
    if (!f?.open) return no('It is not open');
    if (f.owner !== US) return no(`${f.name} is not ours to close`);
    return {
      cost: 0,
      why: `${f.name} to be closed, and ${few(Math.round(f.hands))} hands put off. What money it has comes to us`,
      do: () => {
        shut(w, f, 'The Administration closed it');
        return {};
      },
    };
  },
  // { place, hands, months } Paid work mending roads, at a little under the usual wage, for anybody without other work
  relief(w, { place, hands, months = 6 } = {}) {
    const P = w.places[place];
    if (!P) return no('There is no such place');
    if (!(hands >= 1)) return no('Say how many');
    months = Math.max(1, Math.round(months));
    const each = hands * w.econ.wage * 0.85;
    if (cash(w) < each) return no(`That is ${pounds(each)} a month, and we have ${pounds(cash(w))}`);
    const idle = Math.round(w.econ.at[place].idle || 0);
    return {
      cost: r2(each * months),
      months,
      'a month': r2(each),
      why: `Work on the roads round ${P.name} for ${few(Math.round(hands))} ${Math.round(hands) === 1 ? 'person' : 'people'}, for ${few(months)} month${months > 1 ? 's' : ''}, at ${sterling(Math.round(w.econ.wage * 0.85 * 20) / 20)} a month each. ${idle > 2 ? `There are about ${few(idle)} out of work there` : 'There are few out of work there'}`,
      do: () => {
        w.econ.relief = w.econ.relief.filter(r => r.until > w.t);
        w.econ.relief.push({ place, hands, until: w.t + months, at: 0 });
        news(w, `The Administration is paying ${Math.round(hands)} people to mend roads around ${P.name}`, { place });
        return {};
      },
    };
  },
  // { rate } in the pound: .5 means a home let for 20 a year pays 10
  rates(w, { rate } = {}) {
    if (!(rate >= 0 && rate <= 2)) return no('The rate cannot be more than two pounds in the pound');
    const E = w.econ,
      f = sum(
        Object.entries(E.flows)
          .filter(([k]) => k.endsWith('>administration>rates'))
          .map(([, x]) => x),
      ),
      would = E.rates ? (f / E.rates) * rate : 0,
      got = gathers(w); // 1 as usual: with fewer clerks some of it is never called for
    return {
      cost: 0,
      rate,
      'comes in now': r2(f),
      'would come in': r2(would),
      why: `${shillings(rate)} in the pound. It is ${shillings(E.rates)} now. Homes, shops and works all pay${rate > E.rates + 0.004 ? ', and families who cannot will share or leave' : ''}${got < 0.97 ? `. About ${pounds((would * 0.7 * (1 - got)) / (0.3 + 0.7 * got))} a month would not be called for, with so few clerks` : ''}`,
      do: () => {
        const was = E.rates;
        E.rates = rate;
        if (Math.abs(was - rate) > 0.004)
          news(
            w,
            `Rates go ${rate > was ? 'up' : 'down'} from ${Math.round(was * 100)}p to ${Math.round(rate * 100)}p in the pound`,
          );
        return {};
      },
    };
  },
  // { due } pounds a month for a pitch in the market
  dues(w, { due } = {}) {
    const M = w.econ.market,
      at = M && Object.entries(M.at)[0];
    if (!at) return no('There is no market to charge for');
    if (!(due >= 0 && due <= 5)) return no('A pitch cannot be more than five pounds a month');
    const [place, q] = at,
      s = stalls(w, place, { due, pitches: q.pitches }),
      money = x => {
        const d = Math.round(x * 240),
          s = Math.floor(d / 12);
        return s >= 20
          ? `£${Math.floor(s / 20)}${s % 20 ? ` ${s % 20}s` : ''}`
          : d % 12
            ? `${s ? s + 's ' : ''}${d % 12}d`
            : `${s}s`;
      };
    return {
      cost: 0,
      due: r2(due),
      'pitches taken now': q.taken,
      'would be taken': s.taken,
      'comes in now': r2(q.dues || 0),
      'would come in': r2(s.taken * due),
      why: `${due ? `${money(due)} a month for a pitch` : 'Nothing to be paid for a pitch'}. It is ${money(M.due)} now${due > M.due + 0.001 ? ', and some traders will stay away' : due < M.due - 0.001 ? ', and more traders will come' : ''}`,
      do: () => {
        const was = M.due;
        M.due = r2(due);
        if (Math.abs(was - due) > 0.004)
          news(
            w,
            `A pitch in ${at_(w, place)} market goes ${due > was ? 'up' : 'down'} from ${money(was)} to ${money(due)} a month`,
            { place, building: q.building },
          );
        return {};
      },
    };
  },
  // { roads } pounds a month for the gangs, with the stone they use: so many gangs as that pays for (gangs.mjs).
  // Clerks,
  // water men and teachers can't be cut by choice here, only lost by not paying them
  spend(w, { roads } = {}) {
    const E = w.econ;
    if (!(roads >= 0)) return no('Say how much a month');
    const one = gangCost(w),
      n = Math.round(roads / one),
      need = needed(w);
    return {
      cost: 0,
      'a month': r2(n * one),
      'needed to hold them': E.roadsNeed,
      gangs: n,
      why: `${n ? `That pays for ${few(n)} gang${n > 1 ? 's' : ''} of ${few(MEN)} men` : 'That pays for no gang at all'}. ${
        n < need
          ? 'The roads will get worse, and carting will cost more'
          : n > need
            ? 'The roads will get better by degrees'
            : 'The roads will stay as they are'
      }`,
      do: () => {
        setGangs(w, n);
        return {};
      },
    };
  },
  // { road, mode: 'metalled' or 'road' }
  road(w, { road, mode = 'metalled' } = {}) {
    const l = w.roads[road],
      K = { road: 1, metalled: 2 },
      now = K[l?.mode] || 0;
    if (!l) return no('There is no such road');
    if (l.mode === 'rail') return no('That belongs to the railway');
    if (!K[mode]) return no('Nobody here can build that');
    if (K[mode] <= now) return no(`It is ${l.mode === 'metalled' ? 'laid with hard stone' : 'a made road'} already`);
    if (w.econ.sites.some(s => s.road === road)) return no('Work is already going on there');
    const h = making(l, mode),
      pace = Math.max(12, h.work / 14),
      // The gang that leads it is paid by the roads
      cost = toPay(h.work, pace) * w.econ.wage * 1.05 + h.other;
    return works(
      w,
      cost,
      { kind: 'road', payer: US, place: l.a, road, work: h.work, pace },
      `The road from ${w.places[l.a].name} to ${w.places[l.b].name}, ${miles(l.km)}, to be ${mode === 'metalled' ? 'laid with hard stone' : 'made a gravel road'}`,
      [
        { what: 'months of work', n: Math.round(h.work) },
        { what: 'pounds of stone from Outside', n: Math.round(h.other) },
      ],
      () => ({
        site: site(w, {
          kind: 'road',
          payer: US,
          place: l.a,
          road,
          // what a made road or a hard one is laid with by then, which is settled when the men are sent for
          to: { mode, wear: 0.05, surface: choose(G, w, mode === 'metalled' ? 'hard road' : 'road', road).id },
          ...h,
          pace,
          what: `the road to ${w.places[l.b].name}`,
        }).id,
      }),
    );
  },
  // { building } Put one of ours right after it has stood empty. { buildings: [...] } Several at once, as a year's
  // mending is: one order and one sum, and a job for each
  mend(w, { building, buildings } = {}) {
    const jobs = [...new Set(buildings ?? [building])].map(id => repair(w, id)),
      bad = jobs.find(j => j.no);
    if (bad) return bad;
    if (!jobs.length) return no('Say which');
    const all = k => sum(jobs.map(j => j[k])),
      add = ({ b, work, brick, other, pace }) =>
        site(w, {
          ...{ kind: 'mend', payer: US, place: b.place, building: b.id, work, brick, other, pace },
          what: 'an old building',
        }).id;
    return works(
      w,
      all('cost'),
      { kind: 'mend', payer: US, place: jobs[0].b.place, work: all('work'), pace: all('pace') },
      jobs.length > 1
        ? `${Cap(few(jobs.length))} of our buildings to be put in repair`
        : 'The house to be put in repair',
      goods({ work: all('work'), brick: all('brick'), other: all('other') }),
      () => (buildings ? { sites: jobs.map(add) } : { site: add(jobs[0]) }),
    );
  },
  // { site } Work of ours let stand. What is done stays, and nothing more is paid. The men go to whoever is next
  stopWork(w, { site: id } = {}) {
    const s = ours(w, id);
    if (s.no) return s;
    if (s.held) return no('It stands still already');
    return {
      cost: 0,
      why: `${Cap(s.what || 'the work')} at ${at(w, s)} to stand still. What is done stays done. Taken up again, it goes behind the work agreed by then`,
      do: () => {
        s.held = true;
        delete s.from;
        return {};
      },
    };
  },
  // { site } Taken up again. It has lost its turn, as anybody's would
  goOn(w, { site: id } = {}) {
    const s = ours(w, id);
    if (s.no) return s;
    if (!s.held) return no('It has not been stopped');
    return {
      cost: 0,
      why: 'To go on, behind the work agreed already',
      do: () => {
        const L = w.econ.sites;
        delete s.held;
        delete s.stopped;
        L.push(...L.splice(L.indexOf(s), 1));
        return {};
      },
    };
  },
  // { site, before } One job of ours before another of ours. They change about among the turns we have, and nobody
  // else's turn is touched
  putFirst(w, { site: id, before } = {}) {
    const s = ours(w, id),
      b = ours(w, before);
    if (s.no) return s;
    if (b.no) return b;
    const L = w.econ.sites,
      turns = L.map((x, i) => (x.payer === US ? i : -1)).filter(i => i >= 0),
      O = turns.map(i => L[i]),
      i = O.indexOf(s),
      j = O.indexOf(b);
    if (i <= j) return no('It comes first already');
    return {
      cost: 0,
      why: `${Cap(s.what || 'the work')} to be done before ${b.what || 'the other'}`,
      do: () => {
        for (const x of O.slice(j, i)) delete x.from;
        /* its men are free to go to the other */ O.splice(j, 0, ...O.splice(i, 1));
        turns.forEach((n, k) => {
          L[n] = O[k];
        });
        return {};
      },
    };
  },
};
// What it takes to make a road of that kind out of what is there
const RANK = { road: 1, metalled: 2 };
export function making(l, mode) {
  const bare = !RANK[l.mode],
    wet = l.mode === 'marsh' ? 70 : 0,
    hard = mode === 'metalled';
  return {
    work: l.km * ((bare ? 45 : 0) + wet + (hard ? 55 : 0)),
    brick: 0,
    other: l.km * ((bare ? 60 : 0) + wet + (hard ? 170 : 0)),
  };
}
// What is wrong with a building of ours, and what putting it right takes
export function repair(w, id) {
  const b = w.buildings[id];
  if (!b || b.gone != null) return no('There is nothing there');
  if (b.owner !== US) return no(`It belongs to ${whom(w, b.owner)}. Buy it first`);
  if (!costOf(b.kit)) return no('Nobody here can mend that');
  if (!(b.state.ruin > 0 || b.state.vac)) return no('There is nothing wrong with it');
  if (w.econ.sites.some(s => s.building === id)) return no('It is being mended already');
  const k = [0.08, 0.2, 0.5][Math.round(b.state.ruin || 0)] ?? 0.5,
    a = sizeOf(b.kit, b.homes || undefined),
    work = a.work * k;
  return {
    ...{ b, work, brick: a.brick * k, other: a.other * k, pace: Math.max(4, work / 4) },
    cost: houseCost(w, b.place, b.kit, b.homes || undefined) * k,
  };
}
export const ours = (w, id) => {
  const s = w.econ.sites.find(s => s.id === id);
  return !s ? no('There is no such work in hand') : s.payer !== US ? no(`That is ${nameOf(w, s.payer)}'s work`) : s;
};
// What whoever owns a works would want for it, as it stands
export function priceOf(w, f) {
  const gain = (sum(f.books.slice(-12).map(b => b.profit)) * 12) / Math.max(1, Math.min(12, f.books.length));
  return f.open ? Math.max(0.3 * f.plant, 10 * gain) * haggled(w) + f.cash : shutPrice(f);
}
// What a plot is worth to somebody who lets it: the ground, and twelve years' rent of what stands there, less if it is
// a ruin
export function worth(w, p) {
  const b = w.buildings[p.building],
    land = plotPrice(w, p);
  if (!b) return land;
  const E = w.econ,
    let_ =
      b.homes * E.rent[p.place] * (b.people ? 1 : 0.6) +
      (b.use === 'shop' || b.use === 'inn' ? shopLet(w, p.place) * (b.state.shut || b.state.empty ? 0.4 : 1) : 0);
  return (
    land +
    Math.min(let_ * 12 * 0.87 * 12, costOf(b.kit) ? houseCost(w, p.place, b.kit, b.homes || undefined) : 1e9) *
      [1, 0.6, 0.1][Math.round(b.state.ruin || 0)]
  );
}
export const fieldPrice = (w, f) => f.ha * landRent(w) * 22; // twenty-two years' rent

export const ACTS = Object.keys(plans);
// What the door wants, made of a plan like those above: for plans that stand elsewhere too
export const planned = (dept, plan) => ({
  dept,
  quote(w, args = {}, ...more) {
    const { no: refused, do: go, ...q } = plan(w, args, ...more);
    return { ok: !refused, ...q };
  },
  does(w, args = {}) {
    const q = plan(w, args);
    if (q.no) return { ok: false, why: q.why };
    const done = q.do() || {};
    copyDebts(w);
    return done.ok === false ? done : { ok: true, why: q.why, cost: q.cost, ...done };
  },
});
const ALL = Object.fromEntries(Object.entries(plans).map(([k, plan]) => [k, planned(undefined, plan)]));
export const quote = (w, act, args, ...more) =>
  ALL[act] ? ALL[act].quote(w, args, ...more) : { ok: false, why: `Nobody here knows how to ${act}` };
const carryOut = (w, act, args) => ALL[act].does(w, args);
const act = k => (w, args) => carryOut(w, k, args);
export const build = act('build'),
  layOut = act('layOut'),
  borrow = act('borrow'),
  repay = act('repay'),
  demolish = act('demolish'),
  buyLand = act('buyLand'),
  offerLand = act('offerLand'),
  lend = act('lend'),
  give = act('give'),
  buyWorks = act('buyWorks'),
  reopen = act('reopen'),
  closeWorks = act('closeWorks'),
  relief = act('relief'),
  rates = act('rates'),
  dues = act('dues'),
  spend = act('spend'),
  road = act('road'),
  mend = act('mend'),
  stopWork = act('stopWork'),
  goOn = act('goOn'),
  putFirst = act('putFirst');
// Whose matter it is. The page, a test, a department and a replay all go through the door
const DEPT = {
  finance: ['borrow', 'repay', 'rates', 'dues'],
  planning: ['build', 'layOut', 'buyLand', 'offerLand', 'lend', 'give', 'buyWorks', 'reopen', 'closeWorks', 'relief'],
  works: ['road', 'mend', 'demolish', 'stopWork', 'goOn', 'putFirst'],
  staff: ['spend'], // how many gangs there are, in pounds: the same as `posts`
};
for (const [dept, L] of Object.entries(DEPT)) acts(Object.fromEntries(L.map(k => [k, planned(dept, plans[k])])));
