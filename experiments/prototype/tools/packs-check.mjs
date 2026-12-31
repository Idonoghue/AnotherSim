// Would the contracts really carry the game? No browser, no graphics card, under a minute.
//   node tools/packs-check.mjs [quick]        quick: without the ten years and the timing
//
// It loads the base pack and the three mods through the trial loader (core/packs.mjs), holds every entry against its
// contract, and then does everything twice: as the game of today does it, and out of the pack. Same numbers, same
// triangles, same words. After that it plays with the mods, and breaks them.
// The running game uses none of this. What it does is told by tools/golden.mjs.
import './packs/present.mjs'; // first: it cuts a few doors into the code of today
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const PROTO = path.join(import.meta.dirname, '..');
const quick = process.argv.includes('quick');
const T0 = performance.now();
const { SUMS } = await import('../core/sums.mjs');
const { SHAPES } = await import('../core/shapes.mjs');
const { load } = await import('../core/packs.mjs');
const { inYear, at } = await import('../core/time.mjs');
const { keep, reopen } = await import('../core/save.mjs');
const { fill, holes } = await import('../core/words.mjs');
const { events } = await import('../core/events.mjs');
const { read, unsafe } = await import('./packs/read.mjs');
const { door, quote, TOOLS, PROMISED } = await import('./packs/door.mjs');
const { pour, castOf } = await import('./packs/pour.mjs');
const R = await import('../record.mjs');
const S = await import('../sim/index.mjs');
const M = await import('../sim/money.mjs');
const A = await import('../sim/acts.mjs');
const { AGE } = await import('../sim/owners.mjs');
const { due } = await import('../trade/offers.mjs');
const { write, CAST } = await import('../trade/letters.mjs');
const { load: region, OWNERS } = await import('../world/make.mjs');
const { raise, fits, homesIn, PLAN } = await import('../raise.mjs');
const { KITS, ADDED } = await import('../kits/index.mjs');
const { answer, tally } = await import('../page/layers/index.mjs');
const layerNow = (await import('../page/layers/homes.mjs')).default;
const { TABS } = await import('../page/figures/read.mjs');
const { flat } = await import('../kits/flat-check.mjs');
const { inTime } = await import('./packs/in-time.mjs');
const { forAgents } = await import('./packs/for-agents.mjs');

// ---- Saying it
let bad = 0;
let n = 0;
const head = s => console.log(`\n${s}`);
const ok = (what, right, more = '') => {
  n++;
  if (!right) bad++;
  if (!right || more) console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more ? `: ${more}` : ''}`);
  else console.log(`  ok    ${what}`);
};
const hash = (...x) => {
  const h = createHash('sha1');
  for (const p of x) h.update(ArrayBuffer.isView(p) ? p : (JSON.stringify(p) ?? 'undefined'));
  return h.digest('hex').slice(0, 12);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = x => JSON.parse(JSON.stringify(x));
const parted = (a, b) => {
  // where two things first differ, for whoever has to mend it
  if (a === b) return '';
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object')
    return `${JSON.stringify(a)} against ${JSON.stringify(b)}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = parted(a[k], b[k]);
    if (d) return `${k}: ${d}`.slice(0, 200);
  }
  return '';
};
const alike = (what, a, b, more) => ok(what, same(a, b), same(a, b) ? more : parted(a, b));

// ---- The sums
head('Sums that are the same on every machine');
{
  const F = new Float64Array(1);
  const B = new Uint32Array(F.buffer);
  const bits = f => {
    let h = 2166136261;
    let q = 1;
    const next = () => (q = (q * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 50000; i++) {
      F[0] = f(next() * 8 + 0.01, next() * 8 - 4);
      h = Math.imul(h ^ B[0], 16777619);
      h = Math.imul(h ^ B[1], 16777619);
    }
    return (h >>> 0).toString(16);
  };
  const all = Object.entries(SUMS).map(([k, f]) => `${k} ${bits(f)}`);
  // Written down once, on a Mac. If another machine gets another line, core/sums.mjs has failed at the one thing it is
  // for
  const file = path.join(import.meta.dirname, 'packs', 'sums.txt');
  if (!fs.existsSync(file)) fs.writeFileSync(file, all.join('\n') + '\n');
  const was = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const off = all.filter((l, i) => l !== was[i]);
  ok(`${all.length} of them, 50,000 times each, to the last bit`, !off.length, off.join(', '));
}

// ---- Loading
head('Loading');
const base = await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true });
const MODS = {};
for (const m of [
  'cider',
  'walks',
  'skelder-1930',
  'tar-roads',
  'great-break',
  'pottery',
  'vicar',
  'concrete',
  'carts',
  'saddler',
  'no-railway',
])
  MODS[m] = await read(path.join(PROTO, 'mods', m));
const { cider, walks } = MODS;
const thirties = MODS['skelder-1930'];
const G = load([base, cider, walks, thirties], { scenario: '1904' });
{
  const count = Object.keys(SHAPES).map(k => `${Object.keys(G[k]).length} ${k}`);
  ok(
    'base and three mods, every entry as its contract has it',
    G.packs.length === 4 && G.told.every(q => q.kind === 'note'),
    count.join(', '),
  );
  for (const q of G.told) console.log(`        ${q.kind}: ${q.text}`);
  ok(
    'nothing in the mods that comes out differently elsewhere',
    Object.values(MODS).every(m => !m.faults.length),
  );
  ok('only packs with code need the warning', cider.code && walks.code && !thirties.code);
  // The shapes the loader goes by, against the contracts
  const text = ['goods', 'kit', 'place', 'sheets', 'month', 'acts', 'time']
    .map(f => fs.readFileSync(path.join(PROTO, 'contracts', f + '.d.ts'), 'utf8'))
    .join('\n');
  const TYPE = { goods: 'Good', land: 'LandUse', trades: 'Trade', kits: 'Card', owners: 'Owner', regions: 'Region' };
  Object.assign(TYPE, { scenarios: 'Scenario', layers: 'Layer', sheets: 'Sheet', steps: 'Step', events: 'Event' });
  Object.assign(TYPE, { surfaces: 'Surface', materials: 'Material', signs: 'Sign', lamps: 'Lamp', forms: 'Form' });
  Object.assign(TYPE, { jobs: 'Task', timelines: 'Timeline' });
  const off = [];
  for (const [kind, type] of Object.entries(TYPE)) {
    const [, body] = text.match(new RegExp(`export interface ${type}\\b[^{]*\\{\\n([\\s\\S]*?)\\n\\}`));
    const fields = [...body.matchAll(/^ {2}(\w+)(\??)[:(]/gm)].map(m => m[1] + m[2]);
    const [, more] = text.match(new RegExp(`export interface ${type}\\b(.*)`));
    if (/extends (Entry|Chosen)/.test(more)) fields.push('years?', 'timeline?', 'known?', 'needs?', 'often?');
    if (/extends Entry/.test(more)) fields.push('like?');
    const mine = Object.keys(SHAPES[kind]);
    if (!same(fields.sort(), mine.sort()))
      off.push(`${type}: ${fields.filter(f => !mine.includes(f))} | ${mine.filter(f => !fields.includes(f))}`);
  }
  const [, tools] = text.match(/export interface Tools \{\n([\s\S]*?)\n\}/);
  alike(
    'a drawing is handed what the contract promises',
    [...PROMISED].sort(),
    [...tools.matchAll(/^ {2}(\w+)\(/gm)].map(m => m[1]).sort(),
  );
  ok('the loader asks for the same fields as the contracts', !off.length, off.join('; '));
}

// ---- The present game, and the same out of the pack
const raw = await region(1);
const play = (months, seed = raw) => {
  const w = S.start(copy(seed));
  for (let i = 0; i < months; i++) S.month(w, { due });
  return w;
};
const w = play(30);
const g = door(w, G);

head('Goods, land, trades');
{
  // What the rules will work out from an entry, against what recipe() works out from the three lists of today
  const worth = o => Object.entries(o || {}).reduce((s, [id, q]) => s + q * G.goods[id].price, 0);
  const off = [];
  for (const [id, t] of Object.entries(G.trades).filter(([id]) => !id.includes(':'))) {
    const r = M.recipe(id);
    const value = G.goods[t.makes].price + worth(t.also);
    const mine = {
      out: t.makes,
      use: t.uses ?? {},
      also: t.also ?? {},
      work: t.work,
      plant: t.plant ?? 12 * 0.8 * value,
      usual: t.hands,
    };
    const { out, use, also, work, plant, usual } = r;
    if (!same(mine, { out, use, also, work, plant, usual }))
      off.push(`${id}: ${parted(mine, { out, use, also, work, plant, usual })}`);
    for (const hands of [4, 15, 16, 200])
      if (S.KIT(id, hands) !== (hands < 16 ? (t.small ?? t.kit) : t.kit)) off.push(`${id} with ${hands} hands`);
  }
  ok(`${Object.keys(M.WAYS).length + Object.keys(M.DIG).length} trades and diggings`, !off.length, off.join('; '));
  const land = Object.entries(G.land).filter(([id]) => !id.includes(':'));
  ok(
    `${land.length} uses of land`,
    land.every(([id, l]) => {
      const r = M.recipe(id);
      return r.out === l.gives && r.work === l.work / l.tonnes && r.hectares === 12 / l.tonnes;
    }),
  );
  const bought = [...S.BASKET, ...S.TOWNONLY, 'bread'].sort();
  alike(
    'what people buy, which nobody can get at today',
    Object.keys(G.goods)
      .filter(k => G.goods[k].bought && !k.includes(':'))
      .sort(),
    bought,
  );
  ok(
    'and how prices follow the times',
    Object.keys(M.GOODS).every(k => (G.goods[k].swings ?? 0.5) === (S.CYCLE[k] ?? 0.5)),
  );
}

head('Kits: the card');
{
  const off = [];
  for (const [id, c] of Object.entries(G.kits).filter(([id]) => ADDED[id])) {
    const k = ADDED[id];
    if (c.size[0] !== k.W || c.size[1] !== k.D) off.push(`${id}: size`);
    if (!same(c.stretch ?? [0.75, 1.25], k.stretch ?? [0.75, 1.25])) off.push(`${id}: stretch`);
    if (!!c.whole !== !!k.whole) off.push(`${id}: whole`);
    for (let W = c.size[0] * 0.6; W < c.size[0] * 1.4; W += 0.5) {
      const homes =
        c.homes == null ? 0 : typeof c.homes === 'number' ? c.homes : Math.max(2, Math.round(W / c.homes.each));
      if (homes !== homesIn(id, W, c.size[1])) off.push(`${id}: homes at ${W} m`);
    }
    const h = S.HOUSE[id];
    if (h && !same(S.sizeOf(id), { homes: h.homes, ...c.cost })) off.push(`${id}: cost`);
  }
  ok(
    `${Object.keys(ADDED).length} kits say on their cards all that the rules ask the drawings today`,
    !off.length,
    off.slice(0, 4).join('; '),
  );
  const plan = Object.keys(PLAN).filter(k => ADDED[k] && !same(PLAN[k], [ADDED[k].W, ADDED[k].D]));
  if (plan.length)
    console.log(`        beside it: PLAN in raise.mjs gives other sizes for ${plan.join(', ')}. A card ends that`);
}

head('Kits: the drawing');
const model = r =>
  hash(r.s.pos.slice(0, r.s.n * 9), r.s.mat.slice(0, r.s.n), r.s.mats, [r.height, r.at, r.a, r.W, r.D]);
{
  const some = kit => {
    const L = R.buildingsIn(w).filter(b => b.kit === kit);
    return [...new Set([L[0], L[L.length >> 1], L.at(-1)])].filter(Boolean);
  };
  for (const kit of ['cottage', 'brewery']) {
    const before = some(kit).map(b => raise(w, b.id));
    const was = KITS[kit][0];
    let asked = 0;
    KITS[kit][0] = (...a) => {
      asked++;
      return G.drawings[G.drawn[kit]](...a, TOOLS);
    };
    const after = some(kit).map(b => raise(w, b.id));
    KITS[kit][0] = was;
    ok(
      `${kit}: the same triangles`,
      asked === after.length && same(before.map(model), after.map(model)),
      `${before.map(r => r.s.n).join(', ')}`,
    );
  }
  // From the feed alone: a world with nothing in it but what the picture is told
  const { feed, stub } = await import('./packs/feed.mjs');
  const told = feed(w);
  const f = stub(told);
  const L = Object.keys(ADDED).flatMap(k => some(k).slice(0, 1));
  const off = L.filter(b => model(raise(w, b.id)) !== model(raise(f, b.id)));
  ok(`one of each of ${L.length} kits out of the picture's feed alone`, !off.length, off.map(b => b.kit).join(', '));
}

head('A layer and a sheet');
{
  const mine = G.layers.homes;
  alike(
    'homes: the same tones on the same buildings',
    answer({ ...mine, id: 'homes' }, w).items,
    answer(layerNow, w).items,
    `${answer(layerNow, w).items.length} things`,
  );
  const off = Object.keys(TABS).flatMap(t =>
    Object.keys(w.places).filter(p => {
      const { id, name, layer, ...page } = TABS[t](w, p);
      const s = G.sheets['town-' + t];
      return !same(s.read(w, p, g), page) || s.name !== name || s.layer !== layer;
    }),
  );
  ok(
    `a town's sheet, ${Object.keys(TABS).length} tabs for ${Object.keys(w.places).length} towns`,
    !off.length,
    off.join(', '),
  );
}

head('Acts');
{
  let k = 0;
  const off = [];
  const said = new Set();
  const try_ = (w, act, args) => {
    k++;
    const g = door(w, G);
    const now = A.quote(w, act, args);
    const mine = quote(G, act, w, args, g);
    said.add(now.why.replace(/[\d£,.½¼¾]+/g, '#'));
    if (now.ok !== mine.ok || now.why !== mine.why) off.push(`${JSON.stringify(args)}: "${mine.why}" for "${now.why}"`);
    if (now.ok && act === 'borrow') {
      const { months, rate, cost } = now;
      if (
        !same(
          [months, rate, cost, now['a month at first']],
          [mine.months, mine.rate, mine.cost, Math.round(mine.first * 100) / 100],
        )
      )
        off.push(`${JSON.stringify(args)}: figures`);
    }
    if (!now.ok) return;
    const [a, b] = [copy(w), copy(w)];
    A[act](a, args);
    const p = G.acts[act].plan(b, args, door(b, G));
    p.do();
    if (!same(a, b)) off.push(`${JSON.stringify(args)}: the world after it, ${parted(a, b)}`);
  };
  const poor = copy(w);
  Object.assign(poor.econ, { marks: [20, 22, 25], income: 200 });
  const late = copy(w);
  late.econ.loans.find(l => l.to === 'administration').late = 2;
  for (const x of [w, poor, late])
    for (const amount of [0, 40, 300, 900, 2000, 5000, 20000, 400000])
      for (const [from, months] of [
        ['outside', 240],
        ['outside', 6],
        ['pool', 60],
        ['pool', 17],
        ['moon', 12],
        [undefined, undefined],
      ])
        try_(x, 'borrow', { amount, from, months });
  ok(
    `borrow, ${k} ways: the same figures, the same words, the same world after it`,
    !off.length,
    off.slice(0, 2).join('; ') || `${said.size} different answers`,
  );
  k = 0;
  off.length = 0;
  said.clear();
  const free = Object.values(w.plots)
    .filter(p => p.gone == null && !p.building)
    .slice(0, 12);
  for (const p of free)
    for (const kit of ['cottage', 'terrace', 'villa', 'shop', 'school', 'tower']) try_(w, 'build', { plot: p.id, kit });
  for (const p of Object.values(w.plots)
    .filter(p => p.use === 'works')
    .slice(0, 4))
    for (const way of ['bakery', 'creamery', 'coal', 'printworks']) try_(w, 'build', { plot: p.id, way });
  ok(`build, ${k} ways`, !off.length, off.slice(0, 2).join('; ') || `${said.size} different answers`);
}

head('A step of the month');
{
  // Ours in the place of hireAll(), in the real month: if one person went to another works, everything after would
  // differ
  const [a, b] = [S.start(copy(raw)), S.start(copy(raw))];
  const gb = door(b, G);
  const hire = (w, ways, C, offers) => {
    G.steps.hire.run(w, { places: C, ways, offers }, gb);
    for (const o of offers) o.done?.(o.got, o.dry); // today every offer carries a function that writes down who came
  };
  const top = w => ({
    ...Object.fromEntries(
      Object.entries(w)
        .filter(([k]) => k !== 'econ')
        .map(([k, v]) => [k, JSON.stringify(v)]),
    ),
    ...Object.fromEntries(Object.entries(w.econ).map(([k, v]) => ['econ.' + k, JSON.stringify(v)])),
  });
  const wrote = new Set();
  const N = quick ? 12 : 60;
  let off = '';
  for (let i = 0; i < N && !off; i++) {
    globalThis.HIRE = undefined;
    S.month(a);
    globalThis.HIRE = (w, ways, C, offers) => {
      if (i % 12 === 5) {
        const was = top(w);
        G.steps.hire.run(w, { places: C, ways, offers }, gb);
        const is = top(w);
        for (const k in is) if (was[k] !== is[k]) wrote.add(k);
        for (const o of offers) o.done?.(o.got, o.dry);
      } else hire(w, ways, C, offers);
    };
    S.month(b);
    if (!same(a, b)) off = `month ${i + 1}: ${parted(a, b)}`;
  }
  globalThis.HIRE = undefined;
  ok(`hiring out of the pack, ${N} months of the real game`, !off, off || `the same world to the last bit, ${hash(b)}`);
  const more = [...wrote].filter(k => !G.steps.hire.writes.includes(k));
  ok('it writes only where it says', !more.length, more.length ? more.join(', ') : [...wrote].join(', '));
}

head('Letters and an event');
const ten = play(quick ? 60 : 120);
{
  const L = ten.trade.letters;
  const again = l => {
    const w = { ...ten, trade: { ...ten.trade, letters: ten.trade.letters } };
    return write(w, { ...l, say: l.say ?? {} }, false);
  };
  const before = L.map(again);
  const was = { ...CAST };
  for (const id in CAST) CAST[id] = castOf(G.words.voices[id], id);
  const after = L.map(again);
  Object.assign(CAST, was);
  const who = [...new Set(L.map(l => l.to))].filter(id => CAST[id]);
  alike(
    `${L.length} letters from ${who.length} people in the pack's voices`,
    after.map(x => [x.text, x.by, x.open, x.close]),
    before.map(x => [x.text, x.by, x.open, x.close]),
  );
  const facts = fs.readFileSync(path.join(PROTO, 'trade', 'facts.mjs'), 'utf8');
  const gone = G.words.facts.filter(f => !new RegExp(`F\\.${f}\\b|^ {6}${f}:|^ {6}${f},`, 'm').test(facts));
  ok('every fact a letter may name is there', !gone.length, gone.join(', '));
  const p = L.findIndex(l => l.to === 'pallister');
  if (p >= 0) console.log(`        Pallister: ${after[p].text.replaceAll('\n', ' / ')}`);

  const told = ten.econ.news.filter(e => /^The harvest was/.test(e.text));
  const mine = [];
  const q = play(0);
  const gq = door(q, G);
  for (let i = 0; i < ten.t; i++)
    S.month(q, {
      due: w => {
        due(w);
        for (const e of events(w, gq, { ...G, events: { harvest: G.events.harvest } }))
          mine.push({ t: w.t, text: gq.say({ say: e.tells, ...e.facts }) });
      },
    });
  alike(
    'the harvest is told in the same years with the same words',
    mine,
    told.map(({ t, text }) => ({ t, text })),
    `${told.length} times. ${told[0]?.text}`,
  );
}

head('The region and how it begins');
{
  const r = G.regions.marrable;
  const s = G.scenarios['1904'];
  alike(
    'places',
    Object.keys(r.places).map(p => [p, r.places[p].name, r.places[p].at]),
    Object.values(raw.places).map(p => [p.id, p.name, p.centre]),
  );
  alike(
    'roads',
    r.roads.map(([a, b, m]) => [`${a}-${b}`, m]),
    Object.values(raw.roads).map(q => [q.id, q.mode]),
  );
  const at = Object.values(raw.fields)
    .slice(0, 200)
    .map(f => f.poly[0]);
  ok(
    'the ground',
    at.every(([x, y]) => Number.isFinite(r.ground.height(x, y)) && r.ground.marsh(x, y) <= 1),
  );
  const own = Object.entries(s.owners);
  alike(
    'owners with a works',
    own.filter(([, o]) => o.works).map(([id, o]) => [id, o.name, o.works.trade, o.works.place, o.works.size]),
    OWNERS.map(([id, name, way, at, , size]) => [id, name, way, at, size]),
  );
  ok(
    'their ages, and the old works that need more hands',
    own.every(([id, o]) => AGE[id] === o.age && (o.works?.work ?? undefined) === S.OLD[o.works?.trade]),
  );
  const us = raw.parties.administration;
  const E = S.start(copy(raw)).econ;
  alike(
    'money, wage and interest',
    [s.us.cash, s.us.debt, s.starts],
    [us.cash, us.debt, [R.date({ t: 0 }).year, R.date({ t: 0 }).month + 1]],
  );
  ok('the wage of the first years', s.wage === 5 && s.bank === 4 && Math.abs(E.wage - 5) < 0.5);
}

// ---- The mods
head('Cider');
{
  // Its entries poured into the lists of today, for this test alone, and then ten years of the real game
  const undo = pour(G, ['cider']);
  const w = copy(raw);
  const { firm: f, why } = pour.settle(G, w, 'cider:hollis');
  ok(
    'Hollis finds the place with the most orchards',
    !!f,
    `${w.places[f.place].name}, ${why}, ${f.size} tonnes a month`,
  );
  S.start(w);
  for (let i = 0; i < (quick ? 36 : 120); i++) {
    pour.crops(G, w, ['cider']);
    S.month(w, { due });
  }
  const year = f.books.slice(-12);
  const sum = k => year.reduce((s, b) => s + b[k], 0);
  ok(
    'the press works in the real economy',
    f.open && sum('out') > 10 && sum('sold') > 10,
    `${Math.round(sum('out'))} tonnes in the last year, ${Math.round(f.books.at(-1).hands)} hands, ${sum('profit') > 0 ? '' : 'minus '}£${Math.abs(Math.round(sum('profit')))} left over, cider at £${w.econ.prices[f.place]['cider:cider'].toFixed(2)} a ton`,
  );
  ok('and the sums still add up', Math.abs(M.allMoney(w)) < 1e-3);
  const r = raise(w, f.building);
  const look = flat(r.s).list;
  const plain = look.filter(q => q.why === 'one flat colour').reduce((s, q) => s + q.share, 0);
  const t = performance.now();
  for (let i = 0; i < 5; i++) raise(w, f.building);
  ok(
    'its drawing',
    r.kit === 'cider:press' && r.s.n > 3000 && r.s.n < 20000 && plain < 0.02 && !look.some(q => /curve/.test(q.why)),
    `${r.s.n} triangles, ${((performance.now() - t) / 5).toFixed(0)} ms, ${(plain * 100).toFixed(1)}% of it one flat colour`,
  );
  const wrote = w.trade.letters.filter(l => l.to === 'cider:hollis');
  const road = Object.values(w.roads).find(q => [q.a, q.b].includes(f.place));
  const asks = {
    road: { give: [{ k: 'road', road: road.id, mode: 'metalled', by: 18 }], ask: [{ k: 'now', amount: 60 }] },
    short: { give: [{ k: 'lend', amount: 120, rate: 5 }], ask: [{ k: 'keep', hands: 4 }] },
  };
  for (const l of wrote.slice(0, 1)) console.log(`        by himself, month ${l.t}: ${l.text.replaceAll('\n', ' / ')}`);
  for (const [kind, o] of Object.entries(asks)) {
    const x = write(w, {
      id: 'x',
      t: w.t,
      until: w.t + 3,
      state: 'open',
      to: 'cider:hollis',
      kind,
      say: { good: 'cider:cider' },
      offer: { to: 'cider:hollis', firm: f.id, months: 24, ...o },
    });
    ok(
      `his letter about ${kind}`,
      x.by === 'E. Hollis' && x.text.length > 20 && !/undefined|\{|\(/.test(x.text),
      x.text.replaceAll('\n', ' / '),
    );
  }
  undo();
}

head('Walks');
{
  const L = G.layers['walks:near'];
  const S = G.sheets['walks:town'];
  let t = performance.now();
  const { items, bad: faults } = answer({ ...L, id: 'near', paint: w => L.paint(w, g) }, w);
  const ms = performance.now() - t;
  ok(
    'the layer names only what is there',
    !faults.length && items.length > 300,
    `${items.length} buildings in ${ms.toFixed(0)} ms: ${Object.entries(tally(L, items))
      .map(q => q.join(' '))
      .join(', ')}`,
  );
  t = performance.now();
  const off = [];
  for (const p of Object.keys(w.places)) {
    const page = S.read(w, p, g);
    const all = items.filter(q => q.place === p);
    for (const q of page.figures.filter(q => q.show)) {
      const [layer, having] = q.show;
      const lit = all.filter(a => Object.entries(having).every(([k, v]) => a[k] === v)).reduce((s, a) => s + a.n, 0);
      if (layer !== 'near' || lit !== q.value) off.push(`${p} ${q.id}: ${q.value} on the sheet, ${lit} lit`);
    }
    const homes = page.bars.rows.reduce((s, q) => s + q.value, 0);
    if (p === 'cray')
      console.log(
        `        Cray: ${page.figures.map(q => `${q.name} ${q.value}`).join(', ')}. ${page.bars.rows.map(q => `${q.name} ${q.value}`).join(', ')}`,
      );
    if (homes > page.figures[0].of) off.push(`${p}: more bars than homes`);
  }
  ok(
    'its sheet says as many as the layer lights up',
    !off.length,
    off.join('; ') || `six towns in ${(performance.now() - t).toFixed(0)} ms`,
  );
}

head('Skelder Vale, 1930');
{
  const H = load([base, cider, walks, thirties], { scenario: 'skelder-1930:1930' });
  const s = H.scenarios['skelder-1930:1930'];
  const r = H.regions[s.region];
  ok('its prices hold in its own scenario and nowhere else', H.goods.coal.price === 1.6 && G.goods.coal.price === 1.25);
  ok(
    'years',
    !inYear(G.goods, 1904)['skelder-1930:wireless'] &&
      !!inYear(H.goods, 1930)['skelder-1930:wireless'] &&
      !inYear(H.trades, 1930).cartwright &&
      !inYear(H.kits, 1930).villa,
  );
  ok(
    'no new drawing',
    !Object.keys(H.drawings).some(k => k.startsWith('skelder')),
    `a motor works looks like a ${H.drawn['skelder-1930:motor works']}, council houses like a ${H.drawn['skelder-1930:council houses']}`,
  );
  const { ground } = await import('./packs/ground.mjs');
  const Q = ground(r);
  const wet = Object.entries(r.places).filter(([, p]) => Q.wet(...p.at) > 0 || Q.height(...p.at) < Q.water(...p.at));
  ok(
    'its towns stand on dry land',
    !wet.length,
    wet.map(q => q[0]).join(', ') ||
      Object.values(r.places)
        .map(p => `${p.name} ${Math.round(Q.height(...p.at))} m`)
        .join(', '),
  );
}

inTime({ head, ok, alike, base, MODS, raw, w, triangles: model });
forAgents({ head, ok, base, MODS, w });

// ---- Breaking it
head('Faults, clashes and missing mods');
{
  const pack = (id, x = {}, more = {}) => ({
    manifest: { id, name: id, version: '1.0.0', needs: { base: '1' }, ...x },
    scripts: {},
    words: {},
    ...more,
  });
  const says = (what, packs, re, more = {}) => {
    const q = load([base, ...packs], more).told.map(q => `${q.kind}: ${q.text}`);
    ok(
      what,
      re.every(r => q.some(l => r.test(l))),
      q.join(' | ') || 'nothing was said',
    );
  };
  const tar = x => pack('a', { goods: { tar: { price: 2, travels: 'heavy', ...x } } });
  says(
    'a wrong field',
    [tar({ price: 'dear', pirce: 3 })],
    [
      /a\/pack\.json: goods\.tar\.price: found "dear", expected a number, or how it goes with the years/,
      /found a field "pirce", expected one of .*Did you mean "price"\?/,
    ],
  );
  says(
    'a name that is nowhere',
    [pack('a', { trades: { tarworks: { makes: 'bere', work: 1, hands: 3, kit: 'foundry' } } })],
    [/tarworks\.makes: found "bere", expected the name of an entry in goods\. Did you mean "beer"\?/],
  );
  says(
    'a table that is nowhere',
    [pack('a', { good: { tar: {} } })],
    [/found a field "good", .*Did you mean "goods"\?/],
  );
  says(
    'a kit without a drawing',
    [pack('a', { kits: { shed: { size: [9, 9] } } })],
    [/found a card without a drawing, expected drawings\/shed\.mjs/],
  );
  const voice = { en: { voices: { x: { by: 'X', open: '', close: '', road: ['I want {old} {amont}.'] } } } };
  says(
    'a letter that names what no letter knows, from somebody who is nobody',
    [pack('a', {}, { words: voice })],
    [/\{amont\}.*Did you mean "amount"\?/, /expected one of your owners/],
  );
  says(
    'a mod that needs one that is not there',
    [pack('b', { needs: { bas: '1' } })],
    [/missing: b is left out: it needs bas, which isn't there\. Did you mean "base"\?/],
  );
  says('or an older one', [pack('b', { needs: { base: '2' } })], [/needs base 2, and this is 1\.0\.0/]);
  says(
    'a change to what is not there',
    [pack('b', { changes: { 'trades/brewry': { hands: 3 } } })],
    [/lost: b changes trades\/brewry, which isn't there\. Did you mean "brewery"\?/],
  );
  const coal = (id, x) => pack(id, { changes: { 'trades/brewery': { uses: x } } });
  const two = load([base, coal('mild', { coal: 0.05 }), coal('strong', { coal: 0.2 })]);
  ok(
    'two mods change the same thing',
    two.trades.brewery.uses.coal === 0.2 &&
      /mild and strong both change trades\/brewery\.uses\.coal: 0\.05, then 0\.2\. strong is later/.test(
        two.told[0]?.text,
      ),
    two.told[0]?.text,
  );
  const both = load([base, coal('mild', { coal: 0.05 }), coal('wheaty', { grain: 0.3 })]);
  ok(
    'two mods change different things about it',
    !both.told.length && both.trades.brewery.uses.coal === 0.05 && both.trades.brewery.uses.grain === 0.3,
  );
  ok(
    "a mod leans on another's change",
    load([base, pack('big', { changes: { 'kits/foundry': { size: [90, 60] } } }), thirties]).kits[
      'skelder-1930:motor works'
    ].size[0] === 90,
  );
  // Saves
  const v = {
    econ: { world: { grain: 8, 'cider:cider': 6 } },
    firms: { h: { way: 'cider:press', stock: { 'cider:cider': 3 }, use: { 'cider:apples': 1.4 } } },
    buildings: { b1: { kit: 'cider:press' } },
    mods: { cider: { any: 1 } },
  };
  const save = copy(keep(v, load([base, cider]), { scenario: '1904' }));
  const without = reopen(save, [base]);
  ok(
    'a saved game without its mod',
    without.game.trades['cider:press']?.kit === 'cider:press' &&
      !!G.drawings[without.game.drawn['cider:press']] &&
      without.world.mods.cider.any === 1,
    `${without.told[0].text}: a press looks like a ${without.game.drawn['cider:press']}. The save lends ${JSON.stringify(save.lent).length} characters`,
  );
  const newer = copy(cider.manifest);
  newer.version = '1.1.0';
  newer.trades = { 'cider mill': { ...newer.trades.press } };
  newer.renamed = { press: 'cider mill' };
  newer.owners.hollis.works.trade = 'cider mill';
  const up = reopen({ ...save, world: { ...save.world, buildings: {} } }, [base, { ...cider, manifest: newer }]);
  ok(
    'with a newer version that has renamed its trade',
    up.world.firms.h.way === 'cider:cider mill' && !!up.game.trades['cider:cider mill'],
    up.told.map(q => q.text).join(' | '),
  );
  const later = reopen(save, [base, cider, walks]);
  ok(
    'with a mod added since',
    later.told.some(q => /Walks is new to this game/.test(q.text)) && !!later.game.layers['walks:near'],
  );
  // The guard on sums
  const file = path.join(PROTO, 'out', 'packs-check-guard.mjs');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '// 2 ** 1.5\nexport default x => x ** 1.2 + Math.random() + x ** 2;\n');
  const found = unsafe(file);
  fs.rmSync(file);
  ok(
    'rules that would differ from machine to machine',
    found.length === 2,
    found.map(q => `line ${q.line}: ${q.found}, write ${q.want}`).join(' | '),
  );
  const words = Object.values(G.words.say).flatMap(q => (Array.isArray(q) ? q.map(x => x.say) : q));
  ok(
    'sentences with a fact missing are not said',
    fill('It cost {x}', {}) === null && fill('Done[ for {x}]', {}) === 'Done' && words.every(t => holes(t)),
  );
}

// ---- How long it takes
if (!quick) {
  head('Speed');
  const t = performance.now();
  for (let i = 0; i < 20; i++) load([base, cider, walks, thirties], { scenario: '1904' });
  const loading = (performance.now() - t) / 20;
  const run = (through, post) => {
    const w = S.start(copy(raw));
    const g = door(w, G);
    // As the core will: each call timed, with whose it is
    const spent = {};
    const timed = (who, f) => {
      const a = performance.now();
      f();
      spent[who] = (spent[who] || 0) + performance.now() - a;
    };
    if (through)
      globalThis.HIRE = (w, ways, C, offers) => {
        timed('base', () => G.steps.hire.run(w, { places: C, ways, offers }, g));
        for (const o of offers) o.done?.(o.got, o.dry);
      };
    const T = [];
    for (let i = 0; i < 120; i++) {
      const a = performance.now();
      S.month(w, {
        due: w => {
          if (post) due(w);
          if (through) timed('events', () => events(w, g, G));
        },
      });
      T.push(performance.now() - a);
    }
    globalThis.HIRE = undefined;
    return T.reduce((a, b) => a + b) / 120;
  };
  const ways = {
    without: [false, false],
    with: [true, false],
    'without, and the post': [false, true],
    'with, and the post': [true, true],
  };
  const L = Object.fromEntries(Object.keys(ways).map(k => [k, Infinity]));
  for (let i = 0; i < 4; i++) for (const k in ways) L[k] = Math.min(L[k], run(...ways[k]));
  ok(
    'a month through the loader costs no more',
    L.with < L.without * 1.1 + 0.1,
    `${Object.entries(L)
      .map(([k, x]) => `${x.toFixed(2)} ms ${k}`)
      .join('; ')}. Loading four packs ${loading.toFixed(1)} ms`,
  );
}

console.log(`\n${n} checks in ${((performance.now() - T0) / 1000).toFixed(0)} s: ${bad ? bad + ' WRONG' : 'all good'}`);
process.exit(bad ? 1 : 0);
