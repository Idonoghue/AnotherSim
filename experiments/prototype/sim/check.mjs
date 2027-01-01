// Does the simulation keep its promises?   node experiments/prototype/sim/check.mjs [seed] [fake]
// Money is never made or lost, the same seed and acts give the same region, a saved game goes on exactly as if it had
// never stopped, and the shapes other folders read are there.
import fs from 'node:fs';
import path from 'node:path';
import * as R from '../record.mjs';
import { fake } from '../fake.mjs';
import { load } from '../world/make.mjs';
import { start, month, allMoney, accounts, account, census, lit, plotPrice, flows } from './index.mjs';
import * as A from './acts.mjs';
import { bare, homesOn, localPoly } from './index.mjs';
import { isOurs } from './renewal.mjs';
import { farms } from './farms.mjs';
import { temper } from './owners.mjs';
import * as T from '../trade/books.mjs';
import { flows as web } from '../trade/web.mjs';
import { raise } from '../raise.mjs';
import { fits, holds } from '../core/room.mjs';
import { G } from '../core/game.mjs';
const args = process.argv.slice(2),
  seed = +(args[0] || 1),
  base = JSON.stringify(args.includes('fake') ? fake(seed) : await load(seed)),
  fresh = () => start(JSON.parse(base)),
  US = 'administration';
let bad = 0;
const ok = (what, pass, more = '') => {
  console.log(pass ? 'ok   ' : 'FAIL ', what, more);
  if (!pass) bad++;
};
// A player who does a bit of everything, the same way every time
function acts(w, t) {
  const free = (kit, use) =>
      Object.values(w.plots).find(
        p =>
          p.gone == null &&
          !p.building &&
          p.owner === US &&
          (!use || p.use === use) &&
          A.quote(w, 'build', { plot: p.id, kit }).ok,
      ),
    worst = Object.values(w.firms)
      .filter(f => f.open)
      .sort((a, b) => a.cash - b.cash)[0],
    done = [];
  const go = (k, a) => {
    const q = A.quote(w, k, a),
      before = JSON.stringify(w).length,
      r = A[k](w, a);
    if (q.ok !== r.ok && !(q.ok && r.ok === false)) done.push(`${k}: quote and act disagree`);
    if (!r.ok && JSON.stringify(w).length !== before) done.push(`${k} was refused and changed something`);
    if (typeof r.why !== 'string' || !r.why) done.push(`${k} gave no reason`);
    return r;
  };
  if (t === 1) go('borrow', { amount: 3000, months: 240 });
  if (t === 2) {
    go('build', { plot: free('terrace')?.id, kit: 'terrace' });
    go('build', { plot: free('cottage')?.id, kit: 'cottage' });
  }
  if (t === 5) go('relief', { place: 'marrable', hands: 20, months: 8 });
  if (t === 9) go('lend', { firm: worst?.id, amount: 500, rate: 3 });
  if (t === 12) go('rates', { rate: 0.5 });
  if (t === 14) go('road', { road: 'lowmere-gant', mode: 'road' });
  if (t === 20)
    go('buyLand', {
      plot: Object.values(w.plots).find(
        p => p.owner === 'landlords' && p.building && w.buildings[p.building].people === 0,
      )?.id,
    });
  if (t === 21) go('demolish', { building: R.buildingsIn(w).find(b => b.owner === US && !b.people && b.homes)?.id });
  if (t === 26) for (const f of Object.values(w.firms).filter(f => !f.open)) go('reopen', { firm: f.id });
  if (t === 30) go('buyLand', { field: Object.keys(w.fields)[3] });
  if (t === 34) go('build', { plot: free('shop')?.id, way: 'bakery', size: 4 });
  if (t === 40) go('repay', { amount: 200 });
  if (t === 44) go('layOut', { place: 'holm', homes: 10 });
  if (t === 50) go('spend', { roads: 100 });
  return done;
}
const run = (w, from, to, act = true, each) => {
  for (let t = from; t < to; t++) {
    if (act) for (const x of acts(w, t)) ok(x, false);
    month(w);
    each?.(w, t);
  }
  return w;
};

// 1. Money
{
  const w = fresh();
  let worst = 0,
    below = null,
    odd = 0;
  const n0 = allMoney(w);
  run(w, 0, 120, true, (w, t) => {
    worst = Math.max(worst, Math.abs(allMoney(w) - n0));
    for (const a of accounts(w))
      if (a !== 'outside' && !(account(w, a).cash >= -1e-6)) below = [t, a, account(w, a).cash];
    const P = w.econ.pool,
      held = P.cash + P.abroad + w.econ.loans.filter(l => l.from === 'pool').reduce((s, l) => s + l.left, 0),
      owes = Object.values(P.owes).reduce((a, b) => a + b, 0);
    odd = Math.max(odd, (owes - held) / owes);
    if (R.check(w).length) below = [t, R.check(w)[0]];
  });
  ok('no pound made or lost in ten years', worst < 1e-3, worst.toExponential(1));
  ok('nobody but Outside goes below nothing, and the record holds together', !below, below || '');
  ok('the savings bank has what it owes, near enough', odd < 0.05, `short by ${(100 * odd).toFixed(1)}% at worst`);
  ok(
    'every pound has a payer, a payee and a reason',
    flows(w).every(f => f.from && f.to && f.what && f.from !== f.to),
  );
  ok(
    'every building in the record can still be drawn on its plot',
    R.buildingsIn(w)
      .filter(b => w.log.some(e => e.type === 'built' && e.id === b.id && e.t > 0))
      .every(b => fits(b.kit, w.plots[b.plot].poly, w.plots[b.plot].street)),
  );
}
// 2. The same again; stopping and starting
{
  const a = JSON.stringify(run(fresh(), 0, 72)),
    b = JSON.stringify(run(fresh(), 0, 72));
  ok('same seed, same acts, same region', a === b);
  const other = fresh();
  other.seed++;
  ok(
    'another seed is another region',
    JSON.stringify(run(other, 0, 12).econ.world) !== JSON.stringify(run(fresh(), 0, 12).econ.world),
  );
  let c = fresh();
  for (let t = 0; t < 72; t += 9) c = run(JSON.parse(JSON.stringify(c)), t, t + 9);
  const d = JSON.stringify(c);
  let i = 0;
  while (i < a.length && a[i] === d[i]) i++;
  ok(
    'saved and loaded every nine months, it goes on just the same',
    a === d,
    a === d
      ? `${(a.length / 1e6).toFixed(2)} MB`
      : `differs: ...${a.slice(i - 80, i + 40)} | ${d.slice(i - 20, i + 40)}`,
  );
}
// 3. What trade/ and the page read
{
  const w = run(fresh(), 0, 30, false),
    f = Object.values(w.firms).find(f => f.open && f.books.length > 5),
    b = f.books.at(-1);
  ok(
    'books in the shape trade/ reads',
    ['t', 'price', 'goods', 'wages', 'keep', 'profit', 'out', 'hands'].every(k => Number.isFinite(b[k])),
    JSON.stringify(b),
  );
  const N = T.now(w, f);
  ok(
    'trade/ sees the same works',
    Math.abs(N.p - b.price) < 0.5 && Math.abs(N.keep - b.keep) < 0.01 && N.hands === b.hands,
    `${f.name}: ${N.p.toFixed(2)} a tonne, ${N.hands} hands`,
  );
  ok(
    'history has prices for every month, oldest first',
    w.econ.history.every((h, i) => h.t === i && h.world.coal > 0),
  );
  const p = Object.values(w.plots).find(p => !p.building && p.price == null);
  ok('both sides put the same price on land', Math.abs(T.ground(w, p) - plotPrice(w, p)) < 0.01, `${plotPrice(w, p)}`);
  const F = web(w);
  ok(
    'the goods page adds up',
    F.people === Object.values(census(w)).reduce((s, c) => s + c.people, 0) && F.goods.coal.used > 0,
  );
  const k = Object.values(w.firms)
      .filter(f => f.open && f.owner !== US)
      .sort((a, b) => b.hands - a.hands)[0],
    n = Math.round(k.size * k.work * 0.95);
  k.keep = n;
  k.plan = 0.3;
  k.cash += 5000;
  w.parties.outside.cash -= 5000;
  month(w);
  ok(
    'a promise to keep hands on is kept while there is money',
    k.hands + k.office > n * 0.95,
    `${k.name}: ${Math.round(k.hands + k.office)} of ${n}`,
  );
  delete k.keep;
  const q = Object.values(w.plots).find(
    p => !p.building && p.owner === US && A.quote(w, 'build', { plot: p.id, kit: 'cottage' }).ok,
  );
  q.lease = { to: 'landlords', until: w.t + 4 };
  ok("a plot let to somebody else can't be built on", !A.build(w, { plot: q.id, kit: 'cottage' }).ok);
  for (let i = 0; i < 5; i++) month(w);
  ok(
    'and comes back when the lease ends',
    !q.lease &&
      (q.building || A.quote(w, 'build', { plot: q.id, kit: 'cottage' }).ok || w.econ.sites.some(s => s.plot === q.id)),
  );
}
// 3b. Choices that must cost something, through people's own money
{
  const years = (act, n = 60) => {
      const w = fresh();
      let rent = 0,
        haul = 0;
      act(w);
      for (let i = 0; i < n; i++) {
        month(w);
        for (const f of flows(w)) {
          if (f.to === 'landlords' && f.what === 'rent') rent += f.amount;
          if (f.what === 'haulage') haul += f.amount;
        }
      }
      return { w, rent, haul, people: w.econ.history.at(-1).people };
    },
    a = years(() => {}),
    r = years(w => A.rates(w, { rate: w.econ.rates * 2 })),
    m = years(w => A.spend(w, { roads: 0 })),
    wear = x => Object.values(x.w.roads).reduce((t, l) => t + (l.wear || 0), 0) / Object.keys(x.w.roads).length;
  ok(
    "doubled rates come out of landlords' rents too, not only out of shopping",
    r.rent < a.rent * 0.97,
    `${Math.round((100 * r.rent) / a.rent)}% of the rent in five years`,
  );
  ok(
    'roads kept up stay fair, and roads nobody mends go to mud',
    wear(a) > 0.1 && wear(a) < 0.5 && wear(m) > 0.8,
    `${wear(a).toFixed(2)} and ${wear(m).toFixed(2)}`,
  );
  ok('and every load costs more', m.haul > a.haul * 1.3, `${Math.round((100 * m.haul) / a.haul)}% of the haulage`);
  const along = Object.values(m.w.streets).filter(s => s.gone == null && m.w.roads[s.road]),
    with_ = along.filter(s => s.surface === m.w.roads[s.road].surface),
    bad = with_.filter(s => Math.abs(s.wear - Math.min(1, m.w.roads[s.road].wear + 0.2)) > 0.16);
  ok('the streets it runs along show it', with_.length > 5 && !bad.length, `${bad.length} of ${with_.length} don't`);
  // Those laid with something else, and all that are only streets, wear by themselves (renewal.mjs)
  const own = Object.values(m.w.streets).filter(s => isOurs(m.w, s)),
    mean = x => own.reduce((t, s) => t + x.w.streets[s.id].wear, 0) / own.length;
  ok(
    'and the other streets go to pieces too, hard ones slowly',
    mean(m) > mean(a) + 0.15 && own.every(s => s.wear >= (a.w.streets[s.id]?.wear ?? 0) - 0.02),
    `${mean(a).toFixed(2)} and ${mean(m).toFixed(2)}`,
  );
  const w = fresh(),
    E = w.econ;
  for (let i = 0; i < 3; i++) month(w);
  const got = E.lately.got,
    asked = () => A.quote(w, 'borrow', { amount: 500 }),
    // Against what money costs anybody that month
    dear = q => q.rate - E.bank,
    before = dear(asked()),
    c = w.parties[US].cash;
  for (let i = 0; i < 4; i++) {
    const x = w.parties[US].cash;
    w.parties[US].cash = 0;
    w.parties.outside.cash += x;
    month(w);
  }
  ok(
    'staff who are not paid go, and the rates with them',
    E.crew.staff < 0.3 && E.lately.got < got * 0.7,
    `${Math.round(100 * E.crew.staff)}% of the clerks, ${Math.round((100 * E.lately.got) / got)}% of the income`,
  );
  w.parties[US].cash += c;
  w.parties.outside.cash -= c;
  for (let i = 0; i < 20; i++) month(w);
  const q = asked();
  ok(
    'they come back when there is money, and lenders remember',
    E.crew.staff > 0.95 && E.marks.length > 2 && (!q.ok || dear(q) > before + 0.3),
    q.why,
  );
}
// 3c. Owners
{
  const w = run(fresh(), 0, 120, false),
    O = w.econ.owners,
    all = Object.entries(O).flatMap(([id, o]) => o.did.map(d => ({ id, ...d })));
  ok(
    'everything an owner did has a reason',
    all.length > 30 && all.every(d => d.text && d.why),
    `${all.length} deeds of ${new Set(all.map(d => d.k)).size} kinds by ${new Set(all.map(d => d.id)).size} owners`,
  );
  ok(
    'nobody holds more than the whole of a works, or gives away the half of it',
    Object.values(w.firms).every(f => Object.values(f.partners || {}).every(x => x > 0 && x <= 0.45)),
  );
  ok(
    'every house bought or built has its owner on both sides',
    R.buildingsIn(w).every(b => b.owner === w.plots[b.plot].owner || w.plots[b.plot].lease),
  );
  const T = Object.keys(O).map(id => temper(w, id).bent);
  ok('people differ', new Set(T).size > 2, [...new Set(T)].join(', '));
}
// 3d. The quick measuring of plots against the thorough one
{
  const w = fresh();
  let n = 0,
    wrong = [];
  for (const p of bare(w))
    for (const kit of ['cottage', 'villa', 'shop', 'terrace']) {
      const poly = localPoly(w, p),
        f = fits(kit, poly, p.street);
      n++;
      if (holds(kit, poly, p.street) !== !!f || homesOn(w, p, kit) > 0 !== !!f) wrong.push(p.id + ' ' + kit);
    }
  ok(
    'plots measured quickly are measured the same',
    !wrong.length,
    wrong.length ? wrong.slice(0, 5).join(', ') : `${n} tries`,
  );
}
// 3e. Farms
{
  const w = fresh(),
    all = Object.keys(w.places).flatMap(p => farms(w, p));
  ok(
    'every farm has a name of its own, and every field a farm',
    new Set(all.map(h => h.name)).size === all.length &&
      all.reduce((s, h) => s + h.fields.length, 0) ===
        Object.values(w.fields).filter(x => x.gone == null && x.ha).length,
    `${all.length} farms`,
  );
  const size0 = Object.values(w.firms)
      .filter(f => f.side)
      .map(f => [f.id, f.size]),
    ha = Object.fromEntries(Object.keys(w.places).map(p => [p, farms(w, p).reduce((s, h) => s + h.ha, 0)]));
  ok(
    'on the first day the land bears what the list says',
    size0.every(([id, s]) => Math.abs(s - (ha[w.firms[id].place] * 1.97) / 12) < 0.02 * s + 0.1),
  );
  run(w, 0, 120, false);
  ok(
    'no land is counted twice after ten years',
    Object.keys(w.places).every(p =>
      farms(w, p).every(h =>
        Object.entries(w.econ.farms?.[h.id]?.parts || {}).every(
          ([k, s]) => s.ha <= (k === 'fair' ? h.ha - h.wet - h.high : h[k]) + 0.1,
        ),
      ),
    ),
  );
}
// 4. News
{
  const w = run(fresh(), 0, 120, false),
    N = w.econ.news,
    twice = N.filter((x, i) => N.some((y, j) => j < i && y.t === x.t && y.text === x.text));
  ok(
    'nothing is said twice in a month',
    !twice.length,
    twice
      .slice(0, 2)
      .map(x => x.text)
      .join('; '),
  );
  const lost = N.filter(
    x =>
      (x.firm && !w.firms[x.firm]) ||
      (x.place && !w.places[x.place]) ||
      (x.building && !w.buildings[x.building]) ||
      (x.plot && !w.plots[x.plot]),
  );
  ok('every id in the news leads somewhere', !lost.length);
  console.log(
    `      ${N.length} lines in ten years, ${N.filter(x => !x.firm && !x.place && !x.building && !x.road && !x.who).length} about Outside`,
  );
}
// What everything looks like is written down when it is begun, and changes only where something is made anew
{
  const w = fresh(),
    was = {},
    rising = {},
    laid = {};
  let turned = '',
    other = '',
    painted = 0;
  for (let t = 0; t < 120; t++) {
    run(w, t, t + 1);
    for (const b of Object.values(w.buildings)) {
      const now = JSON.stringify(b.made.whole),
        sign = b.made.sign;
      if (!was[b.id] && rising[b.plot] && rising[b.plot] !== R.lookOf(b)) other ||= b.id;
      was[b.id] ??= { whole: now, sign };
      if (was[b.id].whole !== now) turned ||= `${b.id}: ${was[b.id].whole}, then ${now}`;
      if (was[b.id].sign?.look !== sign?.look) {
        if (Math.abs(sign.at - (1904 + (t + 2) / 12)) > 0.01) turned ||= `${b.id}: another sign without a new date`;
        painted++;
      }
      was[b.id].sign = sign;
    }
    for (const s of w.econ.sites) if (s.kind === 'building') rising[s.plot] = R.lookOf(s);
    for (const l of Object.values(w.roads)) if (l.made) (laid[l.id] ??= new Set()).add(l.made.at);
  }
  const L = Object.values(w.buildings),
    bare = L.filter(b => !b.made?.whole.look || !(b.made.whole.at > 0) || b.style),
    added = L.filter(b => b.cost).length;
  ok(
    `each of ${L.length} buildings says what it looks like, ${added} put up in ten years among them`,
    !bare.length && added > 3,
    bare.map(b => b.id).join(', '),
  );
  ok('no house turns into another, and what rises is what will stand there', !turned && !other, turned || other);
  ok('signs are painted anew, a few a year', painted > 25 && painted < 200, `${painted} in ten years`);
  const wrong = Object.values(w.firms).filter(f => {
    const e = G.signs[w.buildings[f.building]?.made.sign?.look];
    return e?.owner && (e.owner !== f.owner || !f.open);
  });
  ok("no works has somebody else's name on it, and none that is shut", !wrong.length, wrong.map(f => f.id).join(', '));
  const shops = Object.values(w.firms)
    .map(f => [f, w.buildings[f.building]])
    .filter(([f, b]) => b?.kit === 'shop' && G.trades[f.way]?.front);
  ok(
    'a works in a shop has the front and the sign of its trade',
    shops.length > 0 &&
      shops.every(([f, b]) => {
        const { front } = G.trades[f.way],
          e = G.signs[b.made.sign?.look];
        return b.made.front?.look === front && (!e || e.for.includes(front));
      }),
    shops.map(([f, b]) => `${f.way} in ${b.id}: ${b.made.front?.look}, ${b.made.sign?.look ?? 'no sign'}`).join('; '),
  );
  const roads = Object.values(w.roads).filter(l => l.mode !== 'rail');
  ok(
    'every road is laid anew once or twice in ten years, and with what it was',
    roads.every(l => laid[l.id]?.size > 0 && laid[l.id].size < 4 && ['gravel', 'dirt', 'setts'].includes(l.surface)),
    roads.map(l => `${l.id} ${[...(laid[l.id] ?? [])].join(' and ')}`).join(', '),
  );
}
// 5. The browser
{
  const seen = new Set(),
    walk = f => {
      if (seen.has(f)) return;
      seen.add(f);
      for (const m of fs
        .readFileSync(f, 'utf8')
        .matchAll(/(?:^|[;\n])\s*(?:import|export)[^;'"]*?from\s*'([^']+)'|(?:^|[;\n])\s*import\s*'([^']+)'/g)) {
        const s = m[1] || m[2];
        if (s.startsWith('.')) walk(path.resolve(path.dirname(f), s));
        else seen.add('OUTSIDE ' + s + ' in ' + path.basename(f));
      }
    };
  walk(path.join(import.meta.dirname, 'acts.mjs'));
  const out = [...seen].filter(x => x.startsWith('OUTSIDE'));
  ok('nothing the sim imports needs Node', !out.length, out.join(', ') || `${seen.size} files`);
  const uses = ['index', 'money', 'acts']
    .map(f => fs.readFileSync(path.join(import.meta.dirname, f + '.mjs'), 'utf8'))
    .join('\n');
  ok(
    'and it never asks the clock or rolls a die of its own',
    !/Math\.random|Date\.now|new Date|performance\.now/.test(uses),
  );
}
// 6. How long a month takes
{
  const w = fresh(),
    ms = [];
  for (let i = 0; i < 120; i++) {
    const t = performance.now();
    month(w);
    ms.push(performance.now() - t);
  }
  ms.sort((a, b) => a - b);
  const s0 = performance.now();
  fresh();
  console.log(
    `      a month takes ${ms[60].toFixed(1)} ms, ${ms[118].toFixed(1)} at worst; opening the books takes ${(performance.now() - s0).toFixed(0)} ms; a save after ten years is ${(JSON.stringify(w).length / 1e6).toFixed(2)} MB`,
  );
  ok('a month is quick', ms[60] < 25);
}
console.log(bad ? `${bad} FAILED` : 'all good');
process.exitCode = bad ? 1 : 0;
