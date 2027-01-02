// What a paper is about, step by step: what is done, what it costs, and where it lies. The sheet lists these rows and
// the map draws them, so that a number means the same on both.
//   quoted(w, p, change)   the quote of a proposal, asked for once for each state of the world. change: what we want
//                      otherwise in it (alter.mjs)
//   rows(w, p, change) [{ id, act, do, at, cost, terms, offer, n, place, marks, label, note }] the steps of a proposal;
//                      several alike are one row. Of a project also from: which steps it is, out: it is left out, with:
//                      because that one is, gone: the marks of those that are, knob and sum: its amount, and as it
//                      stands in `do`. n: its number, if it has a place. marks: as at the head of
//                      sim/departments/planning.mjs, with the ground itself: { poly } { road } { street, w }
//                      { near, homes } { town }, and what it is of (plot, field). Streets that the surveyor has drawn
//                      are { area, streets, plots }: the ground they take, and what is on it
//   places(w, L)       the same for several proposals in one clip, numbered through: one row to a proposal
//   spot(w, act, args) the marks of one act
//   label(w, act, a)   in a word or two: 'Brewery', 'Streets', 'Hard stone'
import { quote as ask } from '../../core/door.mjs';
import { drawnAs, office } from './read.mjs';
import { num, told as oldMoney } from '../words.mjs';
import { knob } from './alter.mjs';
import { eachMonth, RAISES } from './purse.mjs';
import { told } from './words.mjs';

// A quote for streets sends for the surveyor, which takes a while
let asked = { at: '' };
const today = w => {
  const at = [w.seed, w.t, w.log.length, w.parties.administration.cash, w.econ.loans.length].join();
  if (asked.at !== at || asked.w !== w) asked = { at, w, quotes: new Map(), rows: new Map() };
  return asked;
};
const once = (m, k, f) => (m.has(k) || m.set(k, f()), m.get(k));
const as = (p, change) => p.id + (change ? JSON.stringify(change) : '');
export const quoted = (w, p, change) =>
  once(today(w).quotes, as(p, change), () => ask(w, 'sign', { id: p.id, ...(change ? { change } : {}) }));
// What a step would cost by itself, where it can be done by itself
const alone = (w, s) => {
  if (s.act === 'layOut' || /^\$/.test(s.args.plot ?? '')) return null;
  try {
    const q = ask(w, s.act, s.args);
    return q.ok ? q : null;
  } catch {
    return null;
  }
};

const cap = s => s && s[0].toUpperCase() + s.slice(1),
  many = s => (/(s|x|ch|sh)$/.test(s) ? s + 'es' : /[^aeiou]y$/.test(s) ? s.slice(0, -1) + 'ies' : s + 's'),
  // 'Build a cottage' five times is 'Build 5 cottages'
  several = (s, n) =>
    n < 2
      ? s
      : /^(\w+ )?an? \S+$/i.test(s)
        ? s.replace(/\ban? (\S+)$/i, (_, x) => `${num(n)} ${many(x)}`)
        : `${s}, ${num(n)} times`;
export const label = (w, act, a, n = 1) => {
  const s =
    {
      layOut: 'Streets',
      road: a.mode === 'road' ? 'Gravel' : 'Hard stone',
      relay: 'Laid afresh',
      relief: 'Relief work',
      station: 'Gang',
      buyLand: a.field ? 'Field' : w.plots[a.plot]?.building ? 'Building' : 'Plot',
    }[act] ?? told(w, act, a).do.replace(/^Build /, '');
  return cap(several(s, n).replace(/^an? /i, ''));
};

// Where a thing lies. Only what has a spot: a loan has none
const PLACED = new Set(['relief', 'invite', 'station']);
export function spot(w, act, a) {
  if (a.outline) return [{ poly: a.outline }];
  if (a.street) return [{ street: a.street, w: a.w ?? 5 }];
  if (a.road) return w.roads[a.road] ? [{ road: a.road }] : [];
  if (act === 'layOut') return a.near ? [{ near: a.near, homes: a.homes ?? 12 }] : a.place ? [{ town: a.place }] : [];
  const job = act === 'station' && a.site && w.econ.sites.find(s => s.id === a.site);
  if (job) return spot(w, act, { road: job.road, plot: job.plot, building: job.building, place: job.place });
  const field = w.fields[a.field],
    caller = a.caller && w.econ.callers?.find(c => c.id === a.caller),
    plot = a.plot ?? caller?.plot ?? w.buildings[a.building ?? w.firms[a.firm]?.building]?.plot,
    poly = field?.poly ?? w.plots[plot]?.poly;
  if (poly) return [{ poly, ...(field ? { field: a.field } : { plot }) }];
  return PLACED.has(act) && w.places[a.place] ? [{ town: a.place }] : [];
}
export const placeOf = (w, a) =>
  a.place ??
  w.plots[a.plot]?.place ??
  w.fields[a.field]?.place ??
  w.firms[a.firm]?.place ??
  w.buildings[a.building]?.place ??
  w.econ.callers?.find(c => c.id === a.caller)?.place;

// The ground that new streets take, as one shape round all of it
function area({ streets, plots }) {
  const P = [...plots.flatMap(q => q.poly), ...streets.flatMap(s => s.pts)]
      .map(p => [p[0], p[1]])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    side = L => {
      const H = [];
      for (const p of L) {
        while (H.length > 1) {
          const [a, b] = H.slice(-2);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
          H.pop();
        }
        H.push(p);
      }
      return H.slice(0, -1);
    };
  return { area: [...side(P), ...side(P.reverse())], streets, plots: plots.map(q => q.poly) };
}

// What is worth knowing at the place itself, out of the words of its quote
function noteOf(w, { act, args }, say = '') {
  if (act === 'layOut') return args.homes ? `Room for ${num(args.homes)} homes` : '';
  const m =
    say.match(/, to make (.+?)(?=\. |\.?$)/)?.[1] ??
    say.match(/^([\d,½¼¾]+ acres?)/)?.[1] ??
    say.match(/, ([\d½¼¾]+ miles?)\b/)?.[1];
  return m ? cap(oldMoney(m)) : '';
}

export const rows = (w, p, change) => once(today(w).rows, as(p, change), () => rowsOf(w, p, change));
function rowsOf(w, p, change) {
  const q = quoted(w, p, change),
    whole = p.act === 'project',
    steps = whole ? (p.args.steps ?? []) : [{ act: p.act, args: p.args }],
    list = q.list ?? steps.map((s, i) => ({ ...s, from: [i] })),
    month = eachMonth(q.args?.steps ?? steps, q.rate),
    drawn = [],
    L = new Map();
  let k = 0; // the quote has only the steps that are left
  for (const { act, args, from, out, with: because } of list) {
    const ref = /^\$(\d+)\.(\d+)$/.exec(args.plot ?? ''),
      [i] = from,
      // What the surveyor has drawn for the quote a moment ago
      plan = act === 'layOut' ? (drawn[i] = drawnAs(w, args)) : null,
      t = told(w, act, args),
      place = ref ? steps[ref[1]]?.args.place : placeOf(w, args),
      poly = ref && drawn[ref[1]]?.plots[ref[2]]?.poly,
      marks = plan?.plots.length ? [area(plan)] : poly ? [{ poly }] : spot(w, act, args),
      own = (out ? null : q.steps?.[k++]) ?? (steps.length > 1 ? alone(w, { act, args }) : q),
      cost = out ? 0 : (own?.cost ?? 0),
      key = act === 'build' ? t.do + place : String(i),
      was = L.get(key);
    if (was) {
      if (!out) was.many++;
      was.all++;
      was.cost += cost;
      was.from = [...new Set([...was.from, ...from])];
      was[out ? 'gone' : 'marks'].push(...marks);
      continue;
    }
    L.set(key, {
      ...{ id: `${p.id}.${i ?? 'new.' + args.kit}`, act, args, place, at: t.at, cost, told: t.do },
      ...{ marks: out ? [] : marks, gone: out ? marks : [], many: out ? 0 : 1, all: 1, from, with: because },
      ...{ was: steps[i]?.args, terms: !out && RAISES.includes(act) && month ? month : 0, offer: args.offer },
      note: noteOf(w, { act, args }, own?.say ?? own?.why),
    });
  }
  let n = 0;
  return [...L.values()].map(r => {
    const out = !r.many,
      o = { ...r, out, do: several(r.told, r.many || r.all), label: label(w, r.act, r.args, r.many || r.all) },
      K = whole && !out ? knob(w, r, q.cost || p.cost || 0) : null,
      said = K?.count ? (o.do.match(/(an?|[\d,]+) \S+$/)?.[0] ?? null) : K?.show(K.v);
    return {
      ...o,
      ...(out ? { marks: r.gone, gone: [], with: r.with } : { with: undefined }),
      // The amount stands in the words already, or after them
      ...(K && said ? { knob: K, sum: said, ...(o.do.includes(said) ? {} : { do: `${o.do}, ${said}` }) } : {}),
      n: r.marks.length || r.gone.length ? ++n : 0,
    };
  });
}
export function places(w, L) {
  let n = 0;
  return L.map(p => {
    const R = rows(w, p).filter(r => r.n),
      [r] = R;
    return {
      ...{ id: p.id, place: r?.place, cost: quoted(w, p).cost || p.cost || 0, marks: R.flatMap(r => r.marks) },
      ...{ label: r?.label ?? '', note: w.places[r?.place]?.name ?? r?.note ?? '', n: r ? ++n : 0 },
    };
  });
}
export const headOf = (w, dept) => office(w).of[dept]?.head ?? null;
