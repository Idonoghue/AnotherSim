// Ten years of the real economy with a mod and without it, for tools/mod.mjs. The mod's entries are poured into the
// lists of today (pour.mjs). Three games, alike but for the dice, so that what the mod does can be told from luck.
import * as R from '../../record.mjs';
import * as S from '../../sim/index.mjs';
import { allMoney, pay } from '../../sim/money.mjs';
import { post } from '../../trade/offers.mjs';
import { load as region } from '../../world/make.mjs';
import * as T from '../../core/time.mjs';
import { act, begin, list } from '../../core/door.mjs';
import { departments, office } from '../../sim/departments/index.mjs';
import { crops, doorOf, trouble } from '../../sim/mods.mjs';
import { settle } from '../../sim/newcomers.mjs';
import { pour } from './pour.mjs';
import { tonnes } from './sums-of.mjs';
import { beat, fair, median } from './pace.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
export const raw = await region(1);
const mean = L => L.reduce((a, b) => a + b, 0) / L.length;

// What may happen to a game besides: things that never come about by themselves in ten quiet years
export const FATES = {
  ordinary: () => {},
  'we cannot pay anybody': w => {
    pay(w, 'administration', 'outside', w.parties.administration.cash, 'taken away for a trial');
    w.econ.rates = 0;
  },
  'a long slump': w => Object.assign(w.econ.slump, { left: 9, deep: 0.28 }),
};

// What game.pay() writes to, by whose money it is
const PAYS = ['parties', 'firms', 'econ.at', 'econ.pool', 'econ.flows'];
// Tables a step wrote to, by name
export const tables = w => {
  const o = {};
  for (const k in w) if (k !== 'econ' && k !== 'mods') o[k] = JSON.stringify(w[k]);
  for (const k in w.mods) o['mods.' + k] = JSON.stringify(w.mods[k]);
  for (const k in w.econ) o['econ.' + k] = JSON.stringify(w.econ[k]);
  return o;
};
const nowhere = (x, at = '', deep = 0) => {
  if (typeof x === 'number') return Number.isFinite(x) ? '' : `${at} is ${x}`;
  if (x && typeof x === 'object' && deep < 6)
    for (const k in x) {
      const s = nowhere(x[k], at ? `${at}.${k}` : k, deep + 1);
      if (s) return s;
    }
  return '';
};

// A house, a works or a street that looks otherwise than a year ago and wasn't made anew
const popped = (w, seen) => {
  const out = [];
  for (const [kind, now, made] of [
    ['buildings', b => `${b.kit} ${b.seed} ${b.made.whole.look}`, b => `${b.made.whole.at} ${b.gone}`],
    ['streets', s => s.surface, s => `${s.t} ${s.gone} ${s.made?.at}`],
    ['roads', r => r.surface, r => `${r.mode} ${r.made?.at}`],
  ])
    for (const [id, x] of Object.entries(w[kind])) {
      const is = [now(x), made(x)],
        was = seen[id];
      if (was && was[0] !== is[0] && was[1] === is[1])
        out.push(`${kind} ${id} turned from ${was[0]} to ${is[0]} without having been made anew`);
      seen[id] = is;
    }
  return out;
};

// How often each call through the door is made, and how long it takes
const counted = (g, calls) =>
  new Proxy(g, {
    get(o, k) {
      const f = o[k];
      if (typeof f !== 'function') return f;
      return (...a) => {
        const t = performance.now();
        try {
          return f.apply(o, a);
        } finally {
          const c = (calls[k] ??= { n: 0, ms: 0 });
          c.n++;
          c.ms += performance.now() - t;
        }
      };
    },
  });

// year: when the game begins, for the mod's own prices and its door. Whatever else there is stays as it was in 1904
// deeds: { month: [who, deeds, parents] } is done to time as an event would do it. How far the years have got is told
// by core/time.mjs; what can't be had from Outside is cut off in the real market
// left: departments to which everything is left, so that they do something in these games. Whoever wants departments in
// them loads sim/departments/all.mjs first
// calls: { } to be filled with what each step and event asks of the game, and how long it takes: { id: { ms, of } }
export function play(
  G,
  mods,
  { dice = 1, months = 120, year = 1904, fate = 'ordinary', watch, deeds = {}, calls, left = [] } = {},
) {
  const w = copy(raw);
  w.seed = dice; // the region stays, only chance is another
  if (year !== 1904) w.starts = [year, 3];
  const undo = mods.length ? pour(G, mods) : () => {};
  const mine = id => mods.includes(id.split(':')[0]) && id.includes(':');
  const settled = {};
  const told = [];
  const wrong = new Set();
  const took = [];
  const spent = [];
  const beats = [];
  // What a tonne takes where the works of the mod stand, as long as they are open
  const stood = {};
  const beyond = {};
  try {
    for (const id in G.owners) if (mine(id)) settled[id] = settle(w, id);
    S.start(w);
    begin(w);
    for (const dept of left) if (office(w).of[dept]) act(w, 'leaveTo', { dept, set: 'run' });
    crops(w);
    const g = doorOf(w);
    const seen = {};
    popped(w, seen);
    trouble((id, x) => {
      throw x;
    });
    // Whose turn it is, for the sums of what each takes
    const timed = (id, g, f) => {
      if (!calls) return f(g);
      const c = (calls[id] ??= { ms: 0, of: {} }),
        t = performance.now(),
        out = f(counted(g, c.of));
      c.ms += performance.now() - t;
      return out;
    };
    for (let i = 0; i < months; i++) {
      let mineOnly = 0;
      FATES[fate](w);
      const [by, does, parents] = deeds[i] ?? [];
      for (const d of does ?? []) T.bend(G, w, by, d, parents);
      const E = does && G.events[by];
      if (E) {
        // As if it had been told by itself
        const facts = [(E.when && E.when(w, g)) || {}].flat()[0],
          tells = typeof E.tells === 'function' ? E.tells(facts) : E.tells;
        w.events = { ...w.events, [`${by}|told`]: [w.t, 1], ...(E.once ? { [`${by}|once`]: [w.t, 1] } : {}) };
        told.push({ event: by, from: E.from, tells, facts, t: w.t, text: g.say({ say: tells, ...facts }), fate });
      }
      const a = performance.now();
      // What the step that is running wrote to so far, unless an act did it, which is the act's affair
      let look = null;
      const begun = id => {
          look = { id, was: i % 6 === 1 && tables(w), given: list(w).commands.length, b: performance.now() };
        },
        ended = () => {
          const { id, was, given, b } = look,
            { writes } = G.steps[id];
          mineOnly += performance.now() - b;
          const is = was && list(w).commands.length === given && tables(w);
          for (const k in is)
            if (was[k] !== is[k] && !writes.includes(k) && !(k.startsWith('mods.') && writes.includes('mods')))
              (beyond[id] ??= new Set()).add(k);
        };
      S.month(w, {
        due: post,
        watch: {
          step(id, run, g) {
            begun(id);
            timed(id, g, run);
            ended();
          },
          // The step that it stands for, in the midst of it
          theirs(f) {
            const { id } = look;
            ended();
            f();
            begun(id);
          },
          happened(heard, ask, g) {
            const b = performance.now(),
              L = calls ? Object.keys(heard).flatMap(id => timed(id, g, g => ask({ [id]: heard[id] }, g))) : ask(heard);
            mineOnly += performance.now() - b;
            return L;
          },
          event: (e, g) => void told.push({ ...e, t: w.t, text: g.say({ say: e.tells, ...e.facts }), fate }),
          department(id, decide) {
            if (!mine(id)) return decide(); // one that stands for ours takes the time of ours as well
            const was = i % 6 === 1 && tables(w),
              given = list(w).commands.length,
              b = performance.now();
            decide();
            const ms = performance.now() - b;
            mineOnly += ms;
            if (calls) (calls[id] ??= { ms: 0, of: {} }).ms += ms;
            const is = was && list(w).commands.length === given && tables(w);
            for (const k in is)
              if (was[k] !== is[k] && k !== 'departments')
                wrong.add(
                  `the department ${id} writes to ${k}. It changes the world by me.put() alone, and keeps in me.notes what it has to remember`,
                );
          },
        },
      });
      took.push(performance.now() - a);
      spent.push(mineOnly);
      beats.push(beat());
      for (const s of Object.values(settled)) {
        const f = s?.firm;
        if (f?.open)
          stood[f.id] = {
            under: Object.keys(G.trades[f.way]?.uses || {}).filter(g => !(g in f.use)),
            goods: Object.entries(f.use).map(([good, q]) => ({ good, q, price: w.econ.prices[f.place][good] })),
            other: f.other,
            wage: f.work * w.econ.wage * f.pay,
            size: f.size,
          };
      }
      for (const q of i % 12 === 11 ? popped(w, seen) : []) wrong.add(q);
      if (watch) watch(w, g, i);
    }
    for (const [id, L] of Object.entries(beyond)) {
      // Whose money it was changes from month to month, so all that a payment may touch is named at once
      const pays = /\.pay\(/.test(String(G.steps[id].run)) && [...L].some(k => PAYS.includes(k)),
        all = [...new Set([...L, ...(pays ? PAYS : [])])].filter(k => !G.steps[id].writes.includes(k));
      wrong.add(
        `${id} writes to ${[...L].join(', ')}, which its writes don't name.${pays ? ' game.pay() moves money in parties, firms, econ.at and econ.pool, and notes it in econ.flows.' : ''} Write "writes": ${JSON.stringify([...G.steps[id].writes, ...all]).replaceAll('"', "'")}`,
      );
    }
    const no = nowhere(w);
    if (no) wrong.add(`a number is lost: ${no}`);
    if (Math.abs(allMoney(w)) > 0.01)
      wrong.add(`£${allMoney(w).toFixed(2)} has come from nowhere. Money moves only through game.pay`);
    if (R.check(w).length) wrong.add(`the record disagrees with itself: ${R.check(w)[0]}`);
    return {
      w,
      g,
      settled,
      stood,
      told,
      wrong: [...wrong],
      ms: fair(median(took), beats),
      spent: fair(median(spent), beats),
    };
  } finally {
    undo();
  }
}

// What the last year of a works came to, for each tonne: what it sold for, and what it took where it stands. Goods have
// the price of the place, carting included
export function reckoned(q, f) {
  const p = x => `£${x.toFixed(2)}`,
    short = id => id.split(':').at(-1),
    L = f.books.slice(-12),
    sum = k => L.reduce((s, b) => s + b[k], 0),
    [out, sold] = [sum('out'), sum('sold')],
    at = q.stood[f.id];
  if (!at || out < 0.01) return 'it made nothing in its last year';
  const keep = sum('keep') / out,
    goods = at.goods.map(g => `${g.q} t of ${short(g.good)} at ${p(g.price)}`),
    cost = at.goods.reduce((s, g) => s + g.q * g.price, 0);
  return `a tonne sold for ${p(sold > 0.01 ? sum('sales') / sold : 0)}. At its last prices it took ${p(cost)} of goods (${[...goods, ...at.under.map(g => `${short(g)} dug where it stands`)].join(', ') || 'none'}), ${p(at.wage)} of wages, ${p(at.other)} for duty, office and waste, and ${p(keep)} for repairs, rates and interest: ${p(cost + at.wage + at.other + keep)}. It sold ${tonnes(sold)} of the ${tonnes(at.size * L.length)} it could have made`;
}

// An event that does something to trade or time, brought forward: two years of peace, then the event, then what comes
// after. Beside it the same game without the mods. mods: all that are checked together
export function broken(G, plain, mods, id, { year = 1904 } = {}) {
  const e = G.events[id],
    ends = e.does.filter(d => d.short).every(d => d.months),
    lasts = ends ? Math.max(...e.does.map(d => (d.short ? (d.in ?? 0) + d.months : 0))) : 120,
    how = { months: 24 + lasts + 60, year },
    years = [[], []],
    watch = k => (w, g, i) => {
      if (i % 12 === 11) years[k].push(figures(w));
    },
    q = play(G, mods, { ...how, deeds: { 24: [id, e.does, e.parents] }, watch: watch(0) });
  play(plain, [], { ...how, watch: watch(1) });
  const at = ends
      ? {
          'the year before': 1,
          'its second year': 3,
          'its last year': 1 + Math.floor(lasts / 12),
          'five years after it': years[0].length - 1,
        }
      : { 'the year before': 1, 'its second year': 3, 'its tenth year': 11, 'its fifteenth year': years[0].length - 1 },
    working = f => Object.keys(f.made).filter(k => f.made[k] > 1),
    name = L => L.map(k => k.split(':').at(-1)).join(', ') || 'none',
    f = (k, i) => years[k][i],
    row = (what, x) =>
      `${what.padEnd(26)}${Object.values(at)
        .map(i => `${x(f(0, i))} / ${x(f(1, i))}`.padStart(20))
        .join('')}`,
    [was, , last, after] = Object.values(at),
    gone = (a, b) => working(f(0, a)).filter(k => !working(f(0, b)).includes(k)),
    same = i => gone(was, i).filter(k => working(f(1, was)).includes(k) && !working(f(1, i)).includes(k));
  return {
    wrong: q.wrong,
    told: q.told,
    lines: [
      `${'with it / without it'.padEnd(26)}${Object.keys(at)
        .map(k => k.padStart(20))
        .join('')}`,
      row('people', x => Math.round(x.people).toLocaleString('en-GB')),
      row('out of work, in a hundred', x => x['out of work, in the hundred'].toFixed(0)),
      row('works open', x => String(x['works open'])),
      row('our cash, £', x => Math.round(x['our cash, £']).toLocaleString('en-GB')),
      `Idle by ${Object.keys(at)[2]}: ${name(gone(was, last))}${same(last).length ? `. Idle without it too: ${name(same(last))}` : ''}`,
      ...(ends
        ? [`At work again five years after it: ${name(gone(was, last).filter(k => working(f(0, after)).includes(k)))}`]
        : ['It has no end, so nothing comes back']),
    ],
  };
}

// The figures of the last year of a game
export function figures(w) {
  const E = w.econ,
    H = E.history.slice(-12),
    firms = Object.values(w.firms),
    year = f => f.books.slice(-12).reduce((s, b) => s + b.out, 0),
    made = {};
  for (const f of firms) made[f.way] = (made[f.way] || 0) + year(f);
  return {
    people: mean(H.map(h => h.people)),
    'in work': mean(H.map(h => h.jobs)),
    'out of work, in the hundred': 100 * mean(H.map(h => Math.max(0, 1 - h.jobs / h.want))),
    'homes empty': mean(H.map(h => Object.values(h.places).reduce((s, p) => s + p.empty, 0))),
    'wage, £ a month': mean(H.map(h => h.wage)),
    'spent in shops, £ a month': mean(H.map(h => Object.values(h.places).reduce((s, p) => s + p.takings, 0))),
    'our cash, £': mean(H.map(h => h.cash)),
    'works open': firms.filter(f => f.open).length,
    prices: Object.fromEntries(
      Object.keys(E.world).map(g => [g, mean(Object.keys(w.places).map(p => E.prices[p][g]))]),
    ),
    made,
    open: firms.filter(f => f.open).map(f => f.id),
  };
}
