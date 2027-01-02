// What a paper is about, step by step: what is done, what it costs, and where it lies. The sheet lists these rows and
// the map draws them, so that a number means the same on both.
//   quoted(w, p, change)   the quote of a proposal, asked for once for each state of the world. change: what we want
//                      otherwise in it (alter.mjs)
//   rows(w, p, change) [{ id, act, do, at, cost, terms, offer, n, place, marks, label, note }] the steps of a proposal;
//                      several alike are one row. Of a project also from: which steps it is, out: it is left out, with:
//                      because that one is, gone: the marks of those that are, knob and sum: its amount, and as it
//                      stands in `do`. n: its number, if it has a place. marks and label: spots.mjs. What a project
//                      needs new ground for has with it how one comes there
//   places(w, L)       the same for several proposals in one clip, numbered through: one row to a proposal
import { quote as ask } from '../../core/door.mjs';
import { drawnAs, office } from './read.mjs';
import { num, told as oldMoney } from '../words.mjs';
import { knob } from './alter.mjs';
import { eachMonth, RAISES } from './purse.mjs';
import { area, label, noted, several, spot, way } from './spots.mjs';
import { placeOf, told } from './words.mjs';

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

const cap = s => s && s[0].toUpperCase() + s.slice(1);

// What is worth knowing at the place itself, out of the words of its quote
function noteOf(w, { act, args }, say = '') {
  if (act === 'layOut') return args.homes ? `Room for ${num(args.homes)} homes` : '';
  const done = noted(w, act, args);
  if (done) return done;
  const m =
    say.match(/, to make (.+?)(?=\. |\.?$)/)?.[1] ??
    say.match(/^([\d,½¼¾]+ acres?)/)?.[1] ??
    say.match(/, ([\d½¼¾]+ miles?)\b/)?.[1];
  return m ? cap(oldMoney(m)) : '';
}

// What the surveyor has drawn is called what it is: where every plot lies along a street there is, no street is new
const name = (w, r) => {
  const n = r.act === 'layOut' ? r.marks[0]?.streets?.length : undefined;
  return n === undefined ? label(w, r.act, r.args, r.many || r.all) : (['Ground', 'New street'][n] ?? 'New streets');
};
export const rows = (w, p, change) => once(today(w).rows, as(p, change), () => rowsOf(w, p, change));
function rowsOf(w, p, change) {
  const q = quoted(w, p, change),
    whole = p.act === 'project',
    steps = whole ? (p.args.steps ?? []) : [{ act: p.act, args: p.args }],
    list = q.list ?? steps.map((s, i) => ({ ...s, from: [i] })),
    month = eachMonth(q.args?.steps ?? steps, q.rate),
    drawn = [],
    laid = new Set(steps.map(s => s.args.road).filter(Boolean)),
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
      lies = plan?.plots.length ? [area(plan)] : poly ? [{ poly }] : spot(w, act, args),
      // A road that is a step by itself is drawn for that step, and not for the letter about it as well
      marks = act === 'send' ? lies.filter(m => !laid.has(m.road)) : lies,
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
    if (whole && (act === 'layOut' || (args.way && !ref))) marks.push(...way(w, place, marks));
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
      o = { ...r, out, do: several(r.told, r.many || r.all), label: name(w, r) },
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
      ...{
        label: r?.label ?? '',
        note: (r && noted(w, r.act, r.args)) || (w.places[r?.place]?.name ?? r?.note ?? ''),
        n: r ? ++n : 0,
      },
    };
  });
}
export const headOf = (w, dept) => office(w).of[dept]?.head ?? null;
