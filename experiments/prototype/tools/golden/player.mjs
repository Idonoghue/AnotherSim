// Five years with a player who does everything the game allows once: every act of sim/acts.mjs, and letters signed,
// altered, declined and left lying.
//   node tools/golden/player.mjs <seed>
// Lines out: a hash a month, and every act with its quote. All that is read on the way goes into
// out/golden/now/words.txt for seed 1, and for the others into the hash.
// Everything goes through the same doors as the page: acts.mjs, trade/offers.mjs, and the functions that make the
// sheets.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, copy, hash, say, done, pieces, figures } from './common.mjs';

// The sheets are made as text; only the listening for clicks, set up as their files load, needs something to hold on to
const inert = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : inert),
  apply: () => inert,
  construct: () => inert,
  set: () => true,
});
Object.assign(globalThis, {
  addEventListener() {},
  document: inert,
  Worker: class {
    postMessage() {}
    terminate() {}
  },
});

const { load } = await import('../../world/make.mjs');
const { start, month, allMoney } = await import('../../sim/index.mjs');
const A = await import('../../sim/acts.mjs');
const R = await import('../../record.mjs');
const O = await import('../../trade/offers.mjs');
const { person, docket, brief } = await import('../../trade/letters.mjs');
const { opinion } = await import('../../trade/garside.mjs');
const { paper } = await import('../../trade/gazette.mjs');
const { flows } = await import('../../trade/web.mjs');
const { nameOf } = await import('../../trade/books.mjs');
const { inspect } = await import('../../page/inspect.mjs');
const { TABS } = await import('../../page/figures/read.mjs');
const { list } = await import('../../page/build/hand.mjs');
const { contract } = await import('../../page/paper/contract.mjs');
const { letter } = await import('../../page/paper/letters.mjs');
const { money } = await import('../../page/paper/ledger.mjs');
const { quantity } = await import('../../page/paper/scale.mjs');
const { Desk } = await import('../../page/desk.mjs');
const { load: loadLayers } = await import('../../page/layers/index.mjs');

const US = 'administration';
const seed = +(process.argv[2] || 1);
const w = start(copy(await load(seed)));
// Enough to try everything with. It comes from Outside, so that the sums still add up
w.parties[US].cash += 80000;
w.parties.outside.cash -= 80000;

// ---- What is read
const read = [];
const known = new Set();
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
const plain = html =>
  String(html ?? '(nothing)')
    .replace(/<(style|svg)[\s\S]*?<\/\1>/g, '')
    .replace(/ (?:title|aria-label|placeholder|value|aria-valuetext)="([^"]*)"/g, (_, s) => (s ? `>[${s}]<i ` : ''))
    .replace(/<\/?(p|h\d|li|tr|div|section|dt|header|button|article|ol|ul|table|dl)\b[^>]*>/g, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(\w+|#\d+);/g, (m, e) => ENT[e] ?? m)
    .split('\n')
    .map(l => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
// The words once, and a hash of the sheet as it is handed to the page. A sheet that has not changed since is only named
const page = (title, html) => {
  const h = hash(html ?? null);
  const text = plain(html);
  const key = hash(title.replace(/\d+/g, ''), text);
  read.push(known.has(key) ? `== ${title} | ${h} | as before` : `== ${title} | ${h}\n${text}`);
  known.add(key);
};
const words = (title, x) => {
  const out = [];
  const go = v => {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'number') out.push(String(+v.toPrecision(6)));
    else if (v && typeof v === 'object') for (const k in v) go(v[k]);
  };
  go(x);
  page(title, out.join(' | '));
};

// ---- What is done
const used = {};
const act = (k, args) => {
  const q = A.quote(w, k, args);
  words(`quote ${k}`, q);
  const r = A[k](w, args);
  say(`  t${w.t} ${k}`, JSON.stringify(args), r.ok ? 'done' : 'refused', hash(q), hash(r), r.why || '');
  if (r.ok) used[k] = (used[k] || 0) + 1;
  return r;
};
const cash = () => w.parties[US].cash;
const ours = () => w.econ.sites.filter(s => s.payer === US);
const free = (kit, more = {}) =>
  Object.values(w.plots).find(
    p => p.gone == null && !p.building && p.owner === US && A.quote(w, 'build', { plot: p.id, kit, ...more }).ok,
  );
const standing = f => R.buildingsIn(w).find(f);
const centre = p =>
  w.places[p].centre || [w.places[p].at[0] + w.places[p].W / 2, w.places[p].at[1] + w.places[p].D / 2];
const HOUSES = new Set(['cottage', 'terrace', 'villa', 'shop', 'inn']);
let shopId = null;
// [from which month, act, its arguments or nothing if it can't be yet]. Tried every month until it is done, nine times
// at the most
const todo = [
  [0, 'rates', () => ({ rate: 0.45 })],
  [0, 'spend', () => ({ roads: 90 })],
  [0, 'dues', () => ({ due: 0.5 })],
  [1, 'borrow', () => ({ amount: 2000, months: 240 })],
  [1, 'borrow', () => ({ amount: 300, months: 60, from: 'pool' })],
  [2, 'build', () => ({ plot: free('terrace')?.id, kit: 'terrace' })],
  [2, 'build', () => ({ plot: free('cottage')?.id, kit: 'cottage', seed: 4711 })],
  [3, 'build', () => ({ plot: free('shop')?.id, kit: 'shop' })],
  [3, 'putFirst', () => ours().length > 1 && { site: ours().at(-1).id, before: ours()[0].id }],
  [4, 'stopWork', () => ours().length && { site: ours()[0].id }],
  [6, 'goOn', () => ({ site: ours().find(s => s.held)?.id })],
  [5, 'relief', () => ({ place: 'marrable', hands: 20, months: 4 })],
  [6, 'road', () => ({ road: 'lowmere-gant', mode: 'road' })],
  [7, 'give', () => ({ place: 'stennet', amount: 120 })],
  [8, 'give', () => ({ firm: 'pallister', amount: 250 })],
  [
    8,
    'lend',
    () => {
      const f = Object.values(w.firms)
        .filter(f => A.quote(w, 'lend', { firm: f.id, amount: 400, rate: 1, months: 36 }).ok)
        .sort((a, b) => a.cash - b.cash)[0];
      return f && { firm: f.id, amount: 400, rate: 1, months: 36 };
    },
  ],
  [
    9,
    'buyLand',
    () => {
      const f = Object.values(w.fields).find(f => f.gone == null && f.owner !== US);
      return f && { field: f.id };
    },
  ],
  [
    9,
    'buyLand',
    () => {
      const b = standing(
        b => b.owner !== US && HOUSES.has(b.kit) && !b.firm && !b.people && (b.state.ruin > 0 || b.state.vac),
      );
      return b && { plot: b.plot };
    },
  ],
  [
    10,
    'mend',
    () => {
      const b = standing(b => b.owner === US && HOUSES.has(b.kit) && (b.state.ruin > 0 || b.state.vac));
      return b && { building: b.id };
    },
  ],
  [
    10,
    'buyLand',
    () => {
      const b = standing(b => b.owner !== US && b.kit === 'cottage' && !b.people);
      return b && { plot: b.plot };
    },
  ],
  [
    11,
    'demolish',
    () => {
      const b = standing(b => b.owner === US && b.kit === 'cottage' && !b.people);
      return b && { building: b.id };
    },
  ],
  [12, 'layOut', () => ({ place: 'holm', homes: 10 })],
  [
    14,
    'layOut',
    () => {
      const place = Object.keys(w.places).find(place => A.quote(w, 'layOut', { place, use: 'works' }).ok);
      return place && { place, use: 'works' };
    },
  ],
  [
    15,
    'layOut',
    () => {
      // one plot for one building, beside a street where there is still room
      for (const p of Object.values(w.plots)
        .filter(p => p.place === 'holm' && p.gone == null)
        .slice(0, 240)
        .filter((_, i) => i % 12 === 0)) {
        const a = { place: 'holm', kit: 'cottage', near: p.poly[0].slice(0, 2).map(Math.round) };
        if (A.quote(w, 'layOut', a).ok) return a;
      }
    },
  ],
  [15, 'layOut', () => ({ place: 'cray', homes: 6, near: centre('cray').map(Math.round) })],
  [
    16,
    'offerLand',
    () => {
      const p = Object.values(w.plots).find(p => p.gone == null && p.owner === US && !p.building);
      return p && { plot: p.id, price: 30 };
    },
  ],
  [
    17,
    'offerLand',
    () => {
      const p = Object.values(w.plots).findLast(p => p.gone == null && p.owner === US && !p.building);
      return p && { plot: p.id, held: true };
    },
  ],
  [
    18,
    'build',
    () => {
      for (const way of ['bakery', 'printworks', 'joinery']) {
        const p = free(undefined, { way, size: 4 });
        if (p) return { plot: p.id, way, size: 4, name: 'Our own' };
      }
    },
  ],
  [
    20,
    'buyWorks',
    () => {
      const f = Object.values(w.firms)
        .filter(f => f.open && f.owner !== US)
        .map(f => [f, A.quote(w, 'buyWorks', { firm: f.id })])
        .filter(([, q]) => q.ok)
        .sort((a, b) => a[1].cost - b[1].cost)[0]?.[0];
      shopId = f?.id || null;
      return f && { firm: f.id };
    },
  ],
  [20, 'closeWorks', () => shopId && { firm: shopId }],
  [21, 'reopen', () => shopId && { firm: shopId }],
  [30, 'repay', () => ({ amount: 500 })],
  [32, 'road', () => ({ road: 'marrable-gant' })],
  [34, 'build', () => ({ plot: free('villa')?.id, kit: 'villa' })],
  [36, 'rates', () => ({ rate: 0.3 })],
  [38, 'layOut', () => ({ place: 'stennet', homes: 14, few: true })],
  [40, 'dues', () => ({ due: 1.25 })],
  [44, 'build', () => ({ plot: free('school')?.id || free('inn')?.id, kit: free('school') ? 'school' : 'inn' })],
  [48, 'spend', () => ({ roads: 0 })],
  [50, 'repay', () => ({})],
];

// ---- Letters
const sheetOf = (o, more = {}) => ({
  id: 'x',
  to: o.to,
  firm: o.firm,
  name: nameOf(w, o.to),
  by: person(w, o.to),
  base: o,
  rounds: [],
  draft: null,
  ...more,
});
// Half of what they ask, and something off every other figure
const less = o => {
  const x = copy(o);
  for (const p of x.give)
    for (const k of ['amount', 'share', 'tonnes'])
      if (p[k]) p[k] = k === 'share' ? Math.max(0.05, Math.round(p[k] * 10) / 20) : Math.max(1, Math.round(p[k] * 0.6));
  for (const p of x.ask) if (p.amount) p.amount = Math.round(p.amount * 1.3);
  if (x.months > 12) x.months -= 6;
  return x;
};
const answer = (title, r) => {
  words(title, {
    ok: r.ok,
    why: r.why,
    says: r.answer?.says,
    would: r.answer?.would,
    docket: r.answer?.docket,
    brief: r.answer?.brief,
    terms: r.answer?.terms,
    left: r.left,
    said: r.bargain?.said,
  });
  say(`  t${w.t} ${title}`, hash(r));
};
const signed = [];
const send = (title, o) => {
  const r = O.send(w, o);
  answer(title, r);
  if (r.ok) signed.push(r.bargain.id);
  return r;
};
let turn = 0;
const open = l => {
  l.read ??= w.t;
  const name = nameOf(w, l.to);
  page(`letter ${l.id} from ${name}`, letter(w, l, name, 0, docket(w, l, name)));
  words(`letter ${l.id} in brief`, [
    l.brief,
    brief(w, { ...l, say: {} }, name),
    l.docket,
    O.sentence(w, l.offer),
    O.sentence(w, l.offer, 'I'),
  ]);
  words(`Garside on ${l.id}`, opinion(w, l));
  page(`contract with ${l.id}`, contract(w, sheetOf(l.offer, { id: l.id })));
  const way = ['sign', 'alter', 'decline', 'leave', 'alter', 'sign'][turn++ % 6];
  say(`  t${w.t} letter ${l.id}`, l.kind, l.to, way, hash(l));
  if (way === 'sign') send(`signed ${l.id}`, l.offer);
  if (way === 'decline') O.decline(w, l.id);
  if (way !== 'alter') return;
  const mine = less(l.offer);
  page(`contract with ${l.id}, altered by us`, contract(w, sheetOf(l.offer, { id: l.id, draft: mine, edit: true })));
  words(`Garside on ${l.id}, altered`, opinion(w, { ...l, offer: mine }));
  const r = send(`sent back ${l.id}`, { ...mine, from: l.id });
  if (r.ok || !r.answer?.terms) return;
  page(
    `contract with ${l.id}, as it came back`,
    contract(w, sheetOf(l.offer, { id: l.id, rounds: [{ ours: mine, theirs: r.answer.terms }] })),
  );
  send(`signed their terms of ${l.id}`, { ...r.answer.terms, from: l.id });
};
// Where we write first: somebody else every time, with one thing given and one asked
const propose = n => {
  const all = O.owners(w);
  const id = all[(n * 5) % all.length];
  const firm = Object.values(w.firms).find(f => f.open && (f.owner === id || 'firm:' + f.id === id))?.id;
  const give = O.options(w, id, 'give', firm);
  const ask = O.options(w, id, 'ask', firm);
  words(
    `what we could write to ${nameOf(w, id)}`,
    [give, ask].map(L => L.map(o => o.part)),
  );
  if (!give.length || !ask.length) return;
  const o = {
    to: id,
    ...(firm ? { firm } : {}),
    months: 12 + (n % 3) * 6,
    give: [give[n % give.length].part],
    ask: [ask[(n * 3) % ask.length].part],
  };
  words(`reckoned by ${nameOf(w, id)}`, O.reckon(w, o));
  page(
    `our contract for ${nameOf(w, id)}`,
    contract(w, sheetOf(o, { id: 'own' + n, ours: true, draft: o, edit: true })),
  );
  const r = send(`wrote to ${nameOf(w, id)}`, o);
  if (!r.ok && r.answer?.terms) send(`took the terms of ${nameOf(w, id)}`, r.answer.terms);
};

// ---- The sheets lying about: once a year, and at the start
const LAYERS = await loadLayers(
  fs
    .readdirSync(new URL('../../page/layers/', import.meta.url))
    .filter(f => f.endsWith('.mjs') && f !== 'index.mjs')
    .sort(),
);
const game = { world: w, cam: { mode: 'map' }, place: null, speed: 0 };
const desk = new Desk({
  game,
  sheets: { money, quantity },
  select() {},
  paperwork() {},
  changed() {},
  stir() {},
  problem: s => {
    throw Error(s);
  },
  optional: u => import(new URL(u, new URL('../../page/desk.mjs', import.meta.url))),
});
await desk.ready;
const round = () => {
  for (const id in w.places) for (const [k, f] of Object.entries(TABS)) words(`${id}, ${k}`, f(w, id));
  for (const id in w.places) page(`sheet of ${id}`, inspect(w, { place: id }));
  for (const id in w.firms) page(`sheet of the works ${id}`, inspect(w, { firm: id }));
  const seen = {};
  for (const b of Object.values(w.buildings)) {
    const k = `${b.kit}, ${b.owner === US ? 'ours' : 'theirs'}${b.gone != null ? ', gone' : ''}${b.people || !b.homes ? '' : ', empty'}${b.state.ruin ? ', ruin' : ''}`;
    if ((seen[k] = (seen[k] || 0) + 1) < 2 && !b.firm) page(`a building: ${k}`, inspect(w, { building: b.id }));
  }
  for (const [k, f] of [
    ['free and ours', p => p.owner === US && !p.building],
    ['free and theirs', p => p.owner !== US && !p.building],
    ['given up', p => p.gone != null],
    ['with a price', p => p.price != null],
    ['let', p => p.lease],
  ]) {
    const p = Object.values(w.plots).find(f);
    if (p) page(`a plot ${k}`, inspect(w, { plot: p.id }));
  }
  desk.what = 'money';
  page('the cash book', desk.page());
  desk.what = 'build';
  for (const tab of ['homes', 'works', 'streets', 'roads', 'hand']) {
    desk.tab = tab;
    page(`the sheet for building, ${tab}`, desk.page());
  }
  desk.what = null;
  for (const where of [undefined, 'marrable'])
    words(
      `goods, ${where || 'the region'}`,
      Object.values(flows(w, where).goods).map(g => [g.id, g.price, g.made, g.used, g.idea?.why]),
    );
  for (const q of LAYERS) {
    const L = q.paint(w);
    const n = {};
    for (const x of L) n[x.tone] = (n[x.tone] || 0) + (x.n ?? 1);
    words(`layer ${q.id}`, [q.name, q.legend.map(t => t.name), Object.entries(n).flat(), hash(L)]);
  }
  // What is said when it can't be
  for (const k of A.ACTS) words(`${k}, without a word more`, A.quote(w, k, {}));
};

// ---- Five years
round();
let papers = 0;
for (let t = 0; t < 60; t++) {
  for (const x of todo) {
    if (x.done || t < x[0]) continue;
    const args = x[2]();
    if (args && Object.values(args).every(v => v !== undefined))
      x.done = act(x[1], args).ok || (x.tried = (x.tried || 0) + 1) > 8;
  }
  if (t % 7 === 3) propose((t - 3) / 7);
  if (t === 41 && signed.length) {
    const running = O.bargains(w).find(b => b.state === 'running');
    if (running) {
      words('what leaving would cost', [O.toBreak(w, running)]);
      words('we left a bargain', O.leave(w, running.id).event);
    }
  }
  if (ours().length) page('work in hand', list(w));
  let told = [];
  month(w, {
    due: x => {
      told = O.due(x);
    },
  });
  const all = paper(w);
  for (const e of all.slice(papers)) words(e.letter || e.bargain ? 'a slip' : 'a cutting', [e.head, e.text, e.rows]);
  papers = all.length;
  words(
    'told by the bargains',
    told.map(e => e.text),
  );
  for (const l of O.letters(w)) if (!l.read) open(l);
  say(`month ${w.t}`, hash(w));
  if (w.t % 12 === 0) {
    round();
    say(`year ${w.t / 12}`, figures(w), pieces(w));
  }
}
const missed = A.ACTS.filter(k => !used[k]);
say('acts done', JSON.stringify(used), missed.length ? 'NEVER DONE: ' + missed.join(' ') : 'all of them');
say(
  'letters',
  JSON.stringify((w.trade.letters || []).reduce((o, l) => ({ ...o, [l.state]: (o[l.state] || 0) + 1 }), {})),
  'bargains',
  JSON.stringify(O.bargains(w).reduce((o, b) => ({ ...o, [b.state]: (o[b.state] || 0) + 1 }), {})),
);
say('money out of nothing', Math.abs(allMoney(w)) < 1e-3 ? 'none' : allMoney(w));
say('end', hash(w));
say('words', hash(read.join('\n')), read.length, 'sheets');
if (seed === 1) {
  fs.mkdirSync(path.join(OUT, 'golden', 'now'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'golden', 'now', 'words.txt'), read.join('\n') + '\n');
}
done();
process.exit(0);
