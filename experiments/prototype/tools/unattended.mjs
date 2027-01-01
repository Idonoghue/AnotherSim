// Games that nobody plays: the departments do everything by themselves. Does the economy hold, what is each of them
// worth, and do different heads leave different regions?
//   node tools/unattended.mjs [--seeds 1,2,3] [--years 10] [--heads plain,able,poor,daring,thrifty] [--only
//   finance,works]
//   --log finance      what that department did, month by month, with its reasons
//   --json             the figures, for another tool
//   --jobs 4           so many games at a time. Each is a process of its own
// "nobody" is the same region with every department left at 'hand'. The rest have everything at 'run', or only the
// departments named by --only. "plain" is what a player gets who leaves everything to them: the heads of the first day,
// who learn, grow old, and are replaced. All other kinds keep their people for the whole game.
// MISSED are the months in which somebody we owe went unpaid. WORST is the least we had in hand, in months of all that
// we
// pay. LARGEST is the dearest single thing that was done.
//
// THE BALANCE, in one command (it takes about a minute of one core for a game of thirty years):
//   node tools/unattended.mjs --table --seeds 1,2,3,4 --years 30 --jobs 4
//   --at 3,10,15,30    the years that are shown. --heads as above, and there are others for this: see HEADS
//   --json > a.json    keeps the figures, and --table --from a.json shows them again
//   --table --levers --years 10    the region that nobody runs with one thing altered on the first day, such as rates
//   of
//                      twelve shillings: what each lever costs and brings by itself
// Three tables. GAMES: a row for each game and year. OURS is what our works cleared in the last twelve months, in the
// hundred of their plant, THEIRS the same for everybody else's; BEST the best of ours; IDLE what we have in hand beyond
// what is promised, in months of all that we pay; FAILED how many works of ours had to shut; TOP the three towns by how
// many people they have gained or lost since the first day. HEADS: the mean of each kind over the seeds, and from least
// to most. SPREAD: how far the games lie apart in that year, over all heads but nobody, and the same for plain alone.
import { fork } from 'node:child_process';
import { readFileSync } from 'node:fs';
import '../fake.mjs';
import { act, begin } from '../core/door.mjs';
import { G } from '../core/game.mjs';
import { FORMAT } from '../core/save.mjs';
import { play } from '../kits/index.mjs';
import { books } from '../sim/departments/judge.mjs';
import { departments, office } from '../sim/departments/index.mjs';
import '../sim/departments/all.mjs';
import { isLand, month, ready, recipe, start } from '../sim/index.mjs';
import { worth, fieldPrice } from '../sim/acts.mjs';
import { owed, sum } from '../sim/money.mjs';
import { post } from '../trade/offers.mjs';
import { load } from '../world/make.mjs';

const argv = process.argv.slice(2),
  opt = (k, or) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : or),
  table = argv.includes('--table'),
  seeds = opt('seeds', '1,2,3').split(',').map(Number),
  years = +opt('years', table ? 30 : 10),
  levers = argv.includes('--levers'),
  kinds = opt(
    'heads',
    levers
      ? 'rates12,rates10,rates5,hard,mud'
      : table
        ? 'plain,able,poor,ableBold,poorBold,ableCareful,poorCareful'
        : 'plain,able,poor,daring,thrifty',
  ).split(','),
  only = opt('only', '').split(',').filter(Boolean),
  at = opt('at', '3,10,15,20,30')
    .split(',')
    .map(Number)
    .filter(y => y <= years),
  jobs = +opt('jobs', 1),
  log = opt('log'),
  US = 'administration';
const HEADS = {
  plain: {},
  able: { able: 0.9 },
  poor: { able: 0.15 },
  daring: { able: 0.6, daring: 0.9 },
  thrifty: { able: 0.6, daring: -0.9 },
  caring: { able: 0.6, care: 0.9, public: 0.6 },
  ableBold: { able: 0.9, daring: 0.9 },
  poorBold: { able: 0.2, daring: 0.9 },
  ableCareful: { able: 0.9, daring: -0.8 },
  poorCareful: { able: 0.2, daring: -0.8 },
};
// What a lever does by itself: the region that nobody runs, with one thing altered on the first day
const LEVERS = {
  rates12: w => act(w, 'rates', { rate: 0.6 }), // 12s in the pound
  rates10: w => act(w, 'rates', { rate: 0.5 }),
  rates5: w => act(w, 'rates', { rate: 0.25 }),
  // Every road laid with hard stone, for nothing
  hard: w =>
    void Object.values(w.roads).forEach(l => l.mode !== 'rail' && Object.assign(l, { mode: 'metalled', wear: 0.05 })),
  mud: w => act(w, 'spend', { roads: 0 }),
};
const own = w =>
  sum(Object.values(w.plots).map(p => (p.owner === US && p.gone == null ? worth(w, p) || 0 : 0))) +
  sum(Object.values(w.fields).map(f => (f.owner === US && f.gone == null ? fieldPrice(w, f) : 0))) +
  sum(Object.values(w.firms).map(f => (f.owner === US && f.open ? f.cash + 0.3 * f.plant : 0)));

const year = f => {
    const B = f.books.slice(-12);
    return (sum(B.map(b => b.profit)) * 12) / Math.max(1, B.length);
  },
  // What they clear in a year, in the hundred of what was put into them
  clears = F => {
    const plant = sum(F.map(f => f.plant));
    return plant ? Math.round((100 * sum(F.map(year))) / plant) : null;
  };
// How a region stands, for the tables
function stands(w, first) {
  const E = w.econ,
    h = E.history.at(-1),
    B = books(w),
    F = Object.values(w.firms).filter(f => f.open && !isLand(f.way) && f.books.length > 11),
    mine = F.filter(f => f.owner === US),
    made = {};
  for (const f of F) made[recipe(w, f.way).out] = (made[recipe(w, f.way).out] || 0) + f.hands;
  const folk = Object.fromEntries(Object.entries(h.places).map(([p, a]) => [p, a.people]));
  return {
    ...{ people: h.people, homes: h.homes, idle: Math.round(sum(Object.values(h.places).map(a => a.idle))) },
    ...{ wage: h.wage, rates: +E.rates.toFixed(2), cash: h.cash, debt: Math.round(owed(w, US)) },
    lies: +((B.cash - B.left) / Math.max(1, B.outgo + B.service)).toFixed(1),
    ...{ owns: Math.round(own(w) - first.own), works: F.length, mine: mine.length },
    failed: Object.values(w.firms).filter(f => f.owner === US && !f.open && f.closed != null).length,
    shut: Object.values(w.firms).filter(f => !f.open && f.closed != null).length,
    ...{ ours: clears(mine), theirs: clears(F.filter(f => f.owner !== US)) },
    best: mine.length ? Math.max(...mine.map(f => clears([f]))) : null,
    marks: w.econ.marks.length,
    folk,
    gained: Object.fromEntries(Object.entries(folk).map(([p, n]) => [p, n - first.folk[p]])),
    made: Object.fromEntries(Object.entries(made).map(([g, n]) => [g, Math.round(n)])),
    hard: Object.values(w.roads).filter(l => l.mode === 'metalled').length,
  };
}

async function run(seed, kind, opened) {
  const w = opened ? JSON.parse(opened) : start(JSON.parse(JSON.stringify(await load(seed))));
  if (opened) ready(w, FORMAT);
  const D = office(w),
    first = {
      own: own(w),
      folk: Object.fromEntries(
        Object.keys(w.places).map(p => [
          p,
          sum(Object.values(w.buildings).map(b => (b.gone == null && b.place === p ? b.people : 0))),
        ]),
      ),
    };
  begin(w);
  for (const id of Object.keys(departments())) {
    const left = kind !== 'nobody' && !LEVERS[kind] && (!only.length || only.includes(id));
    for (const name of Object.keys(D.of[id].sets)) act(w, 'leaveTo', { dept: id, act: name, set: null });
    act(w, 'leaveTo', { dept: id, set: left ? 'run' : 'hand' });
    const { able, ...leans } = HEADS[kind] ?? {},
      h = D.of[id].head;
    if (h && able) for (const k in h.able) h.able[k] = able;
    if (h && kind !== 'plain') Object.assign(h.leans, { daring: 0, public: 0, care: 0, ...leans });
    // A kind of head is to be tried, and not whoever comes after them
    if (h && able) h.stays = true;
  }
  LEVERS[kind]?.(w);
  let worst = Infinity,
    took = 0,
    missed = 0;
  const seen = {};
  for (let t = 0; t < years * 12; t++) {
    const from = performance.now();
    month(w, { due: post });
    took += performance.now() - from;
    const B = books(w);
    worst = Math.min(worst, B.cash / Math.max(1, B.outgo + B.service));
    if (w.econ.marks.at(-1) === w.t - 1) missed++;
    if ((t + 1) % 12 === 0 && at.includes((t + 1) / 12)) seen[(t + 1) / 12] = { ...stands(w, first), missed };
  }
  const said = log
    ? D.done
        .filter(d => d.dept === log)
        .map(
          d =>
            `${seed} ${kind} ${String(d.t).padStart(3)} ${d.act} ${JSON.stringify(d.args)} ${Math.round(d.cost ?? 0)}: ${d.why}`,
        )
    : [];
  const h = w.econ.history.at(-1),
    big = D.done.reduce((a, d) => ((d.cost ?? 0) > (a?.cost ?? 0) ? d : a), null);
  return {
    ...{ seed, heads: kind, people: h.people, work: Math.round((100 * h.jobs) / h.want), homes: h.homes },
    ...{ cash: h.cash, debt: Math.round(owed(w, US)), owns: Math.round(own(w) - first.own) },
    ...{
      missed,
      worst: +worst.toFixed(1),
      shut: Object.values(w.firms).filter(f => !f.open && f.closed != null).length,
    },
    ...Object.fromEntries(Object.keys(departments()).map(id => [id, D.done.filter(d => d.dept === id).length])),
    largest: big ? `${big.act} ${Math.round(big.cost)}` : '',
    'ms a month': +(took / years / 12).toFixed(1),
    ...{ seen, said },
  };
}
void [G, play]; // the base pack is entered by loading them

// ---- One process for each game, so many at a time
if (process.send && argv.includes('--one')) {
  process.on('message', async ({ seed, kind, opened }) => process.send(await run(seed, kind, opened)));
  process.send('ready');
} else if (opt('from')) tables(JSON.parse(readFileSync(opt('from'), 'utf8')));
else {
  const all = [];
  for (const seed of seeds) for (const kind of ['nobody', ...kinds]) all.push({ seed, kind });
  const rows = jobs > 1 ? await among(all) : [];
  if (jobs <= 1) for (const { seed, kind } of all) rows.push(await run(seed, kind));
  for (const r of rows) for (const s of r.said) console.log(s);
  if (argv.includes('--json')) console.log(JSON.stringify(rows.map(({ said, ...r }) => r)));
  else if (table) tables(rows);
  else console.table(rows.map(({ seen, said, ...r }) => r));
}
async function among(all) {
  const opened = {},
    out = [];
  for (const s of seeds) opened[s] = JSON.stringify(start(JSON.parse(JSON.stringify(await load(s)))));
  let next = 0;
  await Promise.all(
    Array.from(
      { length: Math.min(jobs, all.length) },
      () =>
        new Promise((done, no) => {
          const p = fork(import.meta.filename, [...argv, '--one'], { execArgv: process.execArgv });
          let mine = -1;
          p.on('message', r => {
            if (r !== 'ready') out[mine] = r;
            if (next >= all.length) return void (p.kill(), done());
            mine = next++;
            p.send({ ...all[mine], opened: opened[all[mine].seed] });
          });
          p.on('exit', code => (code ? no(Error(`game ${JSON.stringify(all[mine])} broke off`)) : done()));
        }),
    ),
  );
  return out;
}

// ---- The tables
function tables(rows) {
  const mean = L => sum(L) / Math.max(1, L.length),
    some = L => L.filter(x => x != null),
    k = x => (Math.abs(x) >= 9950 ? `${Math.round(x / 1000)}k` : Math.abs(x) >= 950 ? `${(x / 1000).toFixed(1)}k` : x),
    range = (L, f = k) =>
      L.length
        ? `${f(Math.round(mean(L)))} (${f(Math.round(Math.min(...L)))} to ${f(Math.round(Math.max(...L)))})`
        : '',
    top = (o, n) =>
      Object.entries(o)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
        .slice(0, n)
        .map(([p, x]) => `${p} ${x > 0 ? '+' : ''}${x}`)
        .join(' '),
    most = (o, n) =>
      Object.entries(o)
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([g, x]) => `${g} ${x}`)
        .join(' '),
    last = at.at(-1);
  console.log('\nGAMES');
  console.table(
    rows.flatMap(r =>
      (argv.includes('--all') ? at : [last]).map(y => {
        const s = r.seen[y];
        return {
          ...{ seed: r.seed, heads: r.heads, year: y, people: s.people, wage: s.wage, rates: s.rates },
          ...{ cash: k(s.cash), debt: k(s.debt), owns: k(s.owns), idle: s.lies, missed: s.missed },
          ...{ works: `${s.mine}/${s.works}`, failed: s.failed, shut: s.shut, ours: s.ours, best: s.best },
          ...{ theirs: s.theirs, hard: s.hard, top: top(s.gained, 3), made: most(s.made, 3) },
        };
      }),
    ),
  );
  console.log('HEADS: the mean of the seeds, and from least to most');
  console.table(
    ['nobody', ...kinds].flatMap(kind =>
      at.map(y => {
        const S = rows.filter(r => r.heads === kind).map(r => r.seen[y]),
          of = f => some(S.map(f));
        return {
          ...{
            heads: kind,
            year: y,
            people: range(
              of(s => s.people),
              x => x,
            ),
          },
          ...{ debt: range(of(s => s.debt)), cash: range(of(s => s.cash)), idle: Math.round(mean(of(s => s.lies))) },
          ...{
            ours: range(
              of(s => s.ours),
              x => x,
            ),
            theirs: range(
              of(s => s.theirs),
              x => x,
            ),
          },
          ...{ mine: +mean(of(s => s.mine)).toFixed(1), failed: +mean(of(s => s.failed)).toFixed(1) },
          ...{ missed: S.filter(s => s.missed).length, wage: +mean(of(s => s.wage)).toFixed(2) },
        };
      }),
    ),
  );
  console.log('SPREAD between the games: a hundredth of the mean for people, pounds for debt');
  const wide = L => Math.round((100 * Math.sqrt(mean(L.map(x => (x - mean(L)) ** 2)))) / mean(L));
  // How unlike two regions are in what is made there or where people live: 0 the same, 100 nothing in common
  const unlike = (L, of) => {
    const shares = L.map(s => {
        const o = of(s),
          all = sum(Object.values(o)) || 1;
        return Object.fromEntries(Object.entries(o).map(([g, n]) => [g, n / all]));
      }),
      pairs = shares.flatMap((a, i) => shares.slice(i + 1).map(b => [a, b]));
    return Math.round(
      100 *
        mean(
          pairs.map(([a, b]) =>
            sum([...new Set([...Object.keys(a), ...Object.keys(b)])].map(g => Math.abs((a[g] || 0) - (b[g] || 0)) / 2)),
          ),
        ),
    );
  };
  console.table(
    [['all', r => r.heads !== 'nobody'], ...kinds.map(kind => [kind, r => r.heads === kind])].flatMap(([who, f]) =>
      at.map(y => {
        const S = rows.filter(f).map(r => r.seen[y]);
        return {
          ...{ heads: who, year: y, 'people, in 100': wide(S.map(s => s.people)) },
          'least and most': `${Math.min(...S.map(s => s.people))} to ${Math.max(...S.map(s => s.people))}`,
          debt: `${k(Math.min(...S.map(s => s.debt)))} to ${k(Math.max(...S.map(s => s.debt)))}`,
          'what is made': unlike(S, s => s.made),
          'where they live': unlike(S, s => s.folk),
        };
      }),
    ),
  );
}
