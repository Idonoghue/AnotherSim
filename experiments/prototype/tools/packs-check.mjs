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
const { G: GAME, use } = await import('../core/game.mjs');
const { SHAPES } = await import('../core/shapes.mjs');
const { load } = await import('../core/packs.mjs');
const { inYear, at } = await import('../core/time.mjs');
const { fill, holes } = await import('../core/words.mjs');
const { events } = await import('../core/events.mjs');
const { read } = await import('./packs/read.mjs');
const { unsafe } = await import('../core/read.mjs');
const { door, quote } = await import('../sim/handed.mjs');
const { TOOLS, PROMISED } = await import('../kits/tools.mjs');
const { castOf } = await import('../trade/voices.mjs');
const { pour } = await import('./packs/pour.mjs');
const { crops, trouble } = await import('../sim/mods.mjs');
const { STEPS, inOrder } = await import('../sim/month.mjs');
const { tables } = await import('./packs/economy.mjs');
const { settle } = await import('../sim/newcomers.mjs');
const R = await import('../record.mjs');
const S = await import('../sim/index.mjs');
const M = await import('../sim/money.mjs');
const A = await import('../sim/acts.mjs');
const { AGE } = await import('../sim/owners.mjs');
const { due, post } = await import('../trade/offers.mjs');
const { write, CAST } = await import('../trade/letters.mjs');
const { load: region, OWNERS } = await import('../world/make.mjs');
const { raise } = await import('../raise.mjs');
const { fits, homesIn } = await import('../core/room.mjs');
const { KIT } = await import('./packs/as-it-was.mjs');
const { KITS, ADDED } = await import('../kits/index.mjs');
const { answer, tally } = await import('../page/layers/index.mjs');
const layerNow = (await import('../page/layers/homes.mjs')).default;
const { TABS } = await import('../page/figures/read.mjs');
const { flat } = await import('../kits/flat-check.mjs');
const { curves, relaid } = await import('./packs/curves.mjs');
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
  const text = ['goods', 'kit', 'place', 'sheets', 'month', 'acts', 'time', 'departments']
    .map(f => fs.readFileSync(path.join(PROTO, 'contracts', f + '.d.ts'), 'utf8'))
    .join('\n');
  const TYPE = { goods: 'Good', land: 'LandUse', trades: 'Trade', kits: 'Card', owners: 'Owner', regions: 'Region' };
  Object.assign(TYPE, { scenarios: 'Scenario', layers: 'Layer', sheets: 'Sheet', steps: 'Step', events: 'Event' });
  Object.assign(TYPE, { surfaces: 'Surface', materials: 'Material', signs: 'Sign', lamps: 'Lamp', forms: 'Form' });
  Object.assign(TYPE, { jobs: 'Task', timelines: 'Timeline', portraits: 'Portrait' });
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
  // A department's has the name of another in time.d.ts, and is looked up in its own file
  const office = fs
      .readFileSync(path.join(PROTO, 'contracts', 'departments.d.ts'), 'utf8')
      .match(/export interface Entry extends Pick<Chosen, ([^>]*)>[^{]*\{\n([\s\S]*?)\n\}/),
    its = [
      ...[...office[1].matchAll(/'(\w+)'/g)].map(m => m[1] + '?'),
      ...[...office[2].matchAll(/^ {2}(\w+)(\??)[:(]/gm)].map(m => m[1] + m[2]),
    ];
  if (!same(its.sort(), Object.keys(SHAPES.departments).sort())) off.push(`Departments.Entry: ${its.join()}`);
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
  // The game that runs has these very entries, and goes by nothing else
  for (const kind of ['goods', 'land', 'trades']) {
    const mine = Object.fromEntries(Object.entries(G[kind]).filter(([id]) => !id.includes(':')));
    ok(
      `${Object.keys(mine).length} ${kind}: the running game has what the pack says, in the same order`,
      JSON.stringify(mine) === JSON.stringify(GAME[kind]),
    );
  }
  const off = [];
  for (const id in GAME.trades)
    for (const hands of [4, 15, 16, 200])
      if (S.kitOf(id, hands) !== KIT(id, hands)) off.push(`${id} with ${hands} hands`);
  ok('every trade names the kit that it gets', !off.length, off.join('; '));
  // With cider loaded the rules buy and sell apples, and without it they have never heard of them
  const undo = use(G),
    with_ = S.recipe(w, 'cider:press').out;
  undo();
  let gone = '';
  try {
    S.recipe(w, 'cider:press');
  } catch (e) {
    gone = e.message;
  }
  alike(
    'other packs are played with as soon as they are loaded',
    [with_, gone],
    ['cider:cider', 'nobody knows how to run a cider:press'],
  );
}

curves({ head, ok, alike, raw });
relaid({ head, ok, raw, TAR: load([base, MODS['tar-roads']], { scenario: '1904' }) });

head('Kits: the card');
{
  const mine = Object.fromEntries(Object.entries(G.kits).filter(([id]) => !id.includes(':')));
  ok(
    `${Object.keys(mine).length} cards: the running game has what the pack says`,
    JSON.stringify(mine) === JSON.stringify(GAME.kits),
  );
  // What the card says of homes, its drawing has to keep
  const off = Object.entries(ADDED).flatMap(([id, k]) =>
    [0.75, 0.9, 1, 1.2]
      .filter(q => homesIn(id, k.W * q) !== Math.round(k.homes?.(k.W * q, k.D, {}) ?? 0))
      .map(() => id),
  );
  ok('a card promises as many homes as its drawing has', !off.length, off.join(', '));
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

head('The month in steps');
{
  // Only those that neither ask for homes after some were built nor write to buildings: then the month counts anew
  const SAME = ['outside', 'prices', 'hire', 'decide'];
  const mod = (id, steps) => ({
    manifest: { id, name: id, version: '1.0.0', needs: { base: '1' } },
    scripts: Object.fromEntries(Object.entries(steps).map(([k, s]) => [`steps/${k}`, s])),
    words: {},
    dir: id,
  });
  const N = quick ? 8 : 40;
  const say = { told: [] };
  // The same months with these mods and without
  const run = (packs, watch, months = N) => {
    const L = load([base, ...packs], { scenario: '1904' });
    const undo = packs.length ? use(L) : () => {};
    say.told = L.told;
    say.sorry = [];
    trouble((id, e) => say.sorry.push(`${id}: ${e.message}`));
    try {
      const w = S.start(copy(raw));
      w.seed = 3;
      for (let i = 0; i < months; i++) S.month(w, { due: post, watch });
      return w;
    } finally {
      undo();
    }
  };
  const plainly = run([]);
  const alikeNow = (what, w, more) => ok(what, same(plainly, w), same(plainly, w) ? more : parted(plainly, w));
  const order = L => inOrder(L).map(s => s.id);

  // Each of ours lets itself be stood for, and writes only where it says
  const wrote = {};
  let now = 0;
  const all = Object.fromEntries(
    Object.keys(STEPS).map(id => [
      id,
      {
        instead: id,
        writes: [],
        run(w, m, g, theirs) {
          if (id === 'outside') now++;
          if (now % 5 !== 2) return theirs();
          const was = tables(w);
          theirs();
          const is = tables(w);
          for (const k of Object.keys({ ...was, ...is })) if (was[k] !== is[k]) (wrote[id] ??= new Set()).add(k);
        },
      },
    ]),
  );
  alikeNow(`a mod stands for all ${Object.keys(all).length} and lets each go on, ${N} months`, run([mod('all', all)]));
  const more = Object.entries(wrote).flatMap(([id, L]) =>
    // What the post and the departments do they do by acts, and what an act writes to is its own affair
    ['letters', 'departments'].includes(id)
      ? []
      : [...L].filter(k => !STEPS[id].writes.includes(k)).map(k => `${id}: ${k}`),
  );
  ok(
    'each of ours writes only where it says',
    !more.length && Object.keys(wrote).length > 15,
    more.join(', ') || Object.keys(wrote).join(', '),
  );

  // Somebody else's in its place: our own again, by another hand
  const again = Object.fromEntries(
    SAME.map(id => [id, { instead: id, writes: STEPS[id].writes, run: (w, m, g) => STEPS[id].run(w, m, g) }]),
  );
  alikeNow(`${SAME.join(', ')} done by a mod`, run([mod('again', again)]));

  // Two that stand for the same one, a step that fails, and one that leaves out what the month can't do without
  const heard = [];
  const two = id =>
    mod(id, { hire: { instead: 'hire', writes: [], run: (w, m, g, theirs) => (heard.push(id), theirs()) } });
  alikeNow('two mods stand for hire, and both have their turn', run([two('one'), two('two')], undefined, N));
  ok(
    'the later one first, and the list says so',
    heard.slice(0, 4).join() === 'two,one,two,one' &&
      /one and two both stand for the step hire/.test(say.told.map(q => q.text).join()),
    say.told.map(q => q.text).join('; '),
  );
  const fails = { instead: 'hire', writes: [], run: () => null.x };
  alikeNow('one that fails is left out, and ours is done', run([mod('fails', { hire: fails })]));
  ok('which is told once', say.sorry.length === 1 && /^fails:hire: /.test(say.sorry[0]), say.sorry.join('; '));
  alikeNow(
    'one that leaves out the shops has them all the same',
    run([mod('lazy', { shops: { instead: 'shops', writes: [], run() {} } })]),
  );
  ok('and hears of it', /can't do without the step shops/.test(say.sorry[0]), say.sorry.join('; '));

  // Where they stand
  const at = (o = {}) => ({ writes: [], run() {}, ...o });
  const P = [
    mod('a', { late: at({ after: 'b:toll' }), toll: at({ after: 'make' }), early: at({ before: 'prices' }) }),
    mod('b', { toll: at({ after: 'make' }), none: at({}) }),
  ];
  P[0].manifest.needs.b = '1';
  const G2 = load([base, ...P], { scenario: '1904' }),
    L = order(G2.steps).filter(
      id => id.includes(':') || ['outside', 'prices', 'make', 'bills', 'letters', 'events'].includes(id),
    );
  ok(
    'each has its place, by the list of mods',
    L.join() === 'outside,a:early,prices,make,b:toll,a:late,a:toll,bills,letters,b:none,events',
    L.join(', '),
  );
  const wrong = load([base, mod('c', { x: at({ after: 'mke' }) })], { scenario: '1904' }).told.map(q => q.text);
  ok('a step after one that is not there', /after: found "mke".*Did you mean "make"/.test(wrong[0]), wrong[0]);

  // What a mod puts among the offers is work like any other
  let got;
  const pays = {
    ask: at({
      after: 'offer',
      writes: [],
      run: (w, { offers }) => void offers.push({ payer: 'outside', place: 'marrable', n: 5, wage: 20 }),
    }),
    see: at({ after: 'hire', run: (w, { offers }) => void (got = offers.find(o => o.wage === 20).got) }),
  };
  run([mod('pays', pays)], undefined, 2);
  ok('somebody else who pays for work finds people', got === 5, `${got} months of work`);
  trouble((id, e) => {
    throw e;
  });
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
  const { firm: f, why } = settle(w, 'cider:hollis');
  ok(
    'Hollis finds the place with the most orchards',
    !!f,
    `${w.places[f.place].name}, ${why}, ${f.size} tonnes a month`,
  );
  S.start(w);
  crops(w);
  for (let i = 0; i < (quick ? 36 : 120); i++) S.month(w, { due });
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
head('Faults and clashes');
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
  // The guard on sums
  const files = {
      'events/a.mjs': "import { b } from '../lib/b.mjs';\n// 2 ** 1.5\nexport default x => x ** 1.2 + b + x ** 2;\n",
      'lib/b.mjs': 'export const b = Math.random();\n',
    },
    found = await unsafe('events/a.mjs', f => files[f] ?? null);
  ok(
    'rules that would differ from machine to machine, and what they import',
    found.length === 2 && found[1].path === 'lib/b.mjs',
    found.map(q => `${q.path}, line ${q.line}: ${q.found}, write ${q.want}`).join(' | '),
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
  // Somebody stands for every step of the month, and lets it go on
  const through = Object.fromEntries(
      Object.keys(STEPS).map(id => [`x:${id}`, { instead: id, writes: [], run: (w, m, g, theirs) => theirs() }]),
    ),
    run = steps => {
      const undo = use({ ...GAME, steps });
      const w = S.start(copy(raw));
      const a = performance.now();
      for (let i = 0; i < 120; i++) S.month(w, { due: post });
      undo();
      return (performance.now() - a) / 120;
    };
  const L = { without: Infinity, with: Infinity };
  for (let i = 0; i < 5; i++) for (const k in L) L[k] = Math.min(L[k], run(k === 'with' ? through : {}));
  ok(
    'a month in which mods stand for every step takes no longer',
    L.with < L.without * 1.1 + 0.1,
    `${Object.entries(L)
      .map(([k, x]) => `${x.toFixed(2)} ms ${k}`)
      .join('; ')}. Loading four packs ${loading.toFixed(1)} ms`,
  );
}

console.log(`\n${n} checks in ${((performance.now() - T0) / 1000).toFixed(0)} s: ${bad ? bad + ' WRONG' : 'all good'}`);
process.exit(bad ? 1 : 0);
