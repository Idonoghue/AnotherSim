// Games that nobody plays: the departments do everything by themselves. Does the economy hold, what is each of them
// worth, and do different heads leave different regions?
//   node tools/unattended.mjs [--seeds 1,2,3] [--years 10] [--heads plain,able,poor,daring,thrifty] [--only
//   finance,works]
//   --log finance      what that department did, month by month, with its reasons
//   --json             the figures, for another tool
// "nobody" is the same region with every department left at 'hand'. The rest have everything at 'run', or only the
// departments named by --only.
// MISSED are the months in which somebody we owe went unpaid. WORST is the least we had in hand, in months of all that
// we
// pay. LARGEST is the dearest single thing that was done.
import '../fake.mjs';
import { act, begin } from '../core/door.mjs';
import { G } from '../core/game.mjs';
import { play } from '../kits/index.mjs';
import { books } from '../sim/departments/judge.mjs';
import { departments, office } from '../sim/departments/index.mjs';
import '../sim/departments/all.mjs';
import { month, start } from '../sim/index.mjs';
import { worth, fieldPrice } from '../sim/acts.mjs';
import { owed, sum } from '../sim/money.mjs';
import { post } from '../trade/offers.mjs';
import { load } from '../world/make.mjs';

const argv = process.argv.slice(2),
  opt = (k, or) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : or),
  seeds = opt('seeds', '1,2,3').split(',').map(Number),
  years = +opt('years', 10),
  kinds = opt('heads', 'plain,able,poor,daring,thrifty').split(','),
  only = opt('only', '').split(',').filter(Boolean),
  log = opt('log'),
  US = 'administration';
const HEADS = {
  plain: {},
  able: { able: 0.9 },
  poor: { able: 0.15 },
  daring: { able: 0.6, daring: 0.9 },
  thrifty: { able: 0.6, daring: -0.9 },
  caring: { able: 0.6, care: 0.9, public: 0.6 },
};
const own = w =>
  sum(Object.values(w.plots).map(p => (p.owner === US && p.gone == null ? worth(w, p) || 0 : 0))) +
  sum(Object.values(w.fields).map(f => (f.owner === US && f.gone == null ? fieldPrice(w, f) : 0))) +
  sum(Object.values(w.firms).map(f => (f.owner === US && f.open ? f.cash + 0.3 * f.plant : 0)));

async function run(seed, kind) {
  const w = start(JSON.parse(JSON.stringify(await load(seed)))),
    D = office(w),
    first = own(w);
  begin(w);
  for (const id of Object.keys(departments())) {
    const left = kind !== 'nobody' && (!only.length || only.includes(id));
    for (const name of Object.keys(D.of[id].sets)) act(w, 'leaveTo', { dept: id, act: name, set: null });
    act(w, 'leaveTo', { dept: id, set: left ? 'run' : 'hand' });
    const { able, ...leans } = HEADS[kind] ?? {},
      h = D.of[id].head;
    if (h && able) for (const k in h.able) h.able[k] = able;
    if (h) Object.assign(h.leans, leans);
    // A kind of head is to be tried, and not whoever comes after them
    if (h && able) h.stays = true;
  }
  let worst = Infinity,
    took = 0,
    missed = 0;
  for (let t = 0; t < years * 12; t++) {
    const at = performance.now();
    month(w, { due: post });
    took += performance.now() - at;
    const B = books(w);
    worst = Math.min(worst, B.cash / Math.max(1, B.outgo + B.service));
    if (w.econ.marks.at(-1) === w.t - 1) missed++;
  }
  if (log)
    for (const d of D.done.filter(d => d.dept === log))
      console.log(
        `${seed} ${kind} ${String(d.t).padStart(3)} ${d.act} ${JSON.stringify(d.args)} ${Math.round(d.cost ?? 0)}: ${d.why}`,
      );
  const h = w.econ.history.at(-1),
    big = D.done.reduce((a, d) => ((d.cost ?? 0) > (a?.cost ?? 0) ? d : a), null);
  return {
    ...{ seed, heads: kind, people: h.people, work: Math.round((100 * h.jobs) / h.want), homes: h.homes },
    ...{ cash: h.cash, debt: Math.round(owed(w, US)), owns: Math.round(own(w) - first) },
    ...{
      missed,
      worst: +worst.toFixed(1),
      shut: Object.values(w.firms).filter(f => !f.open && f.closed != null).length,
    },
    ...Object.fromEntries(Object.keys(departments()).map(id => [id, D.done.filter(d => d.dept === id).length])),
    largest: big ? `${big.act} ${Math.round(big.cost)}` : '',
    'ms a month': +(took / years / 12).toFixed(1),
  };
}
void [G, play]; // the base pack is entered by loading them
const rows = [];
for (const seed of seeds) for (const kind of ['nobody', ...kinds]) rows.push(await run(seed, kind));
if (argv.includes('--json')) console.log(JSON.stringify(rows));
else console.table(rows);
