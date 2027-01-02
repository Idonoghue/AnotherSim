// Another region, made and played by the code of today, which knows one region only. The numbers of the 1904 region
// that stand in the code are changed as Node loads it, for this process alone; no file changes.
//   node tools/packs/elsewhere.mjs <mod> <scenario> [months]      the last line it prints is what came of it, as JSON
// The region is kept in out/ and made again when the mod's region changes. That takes a quarter of a minute.
// It is a proof and no more: that the few lines of a region and a scenario (contracts/place.d.ts) are all that has to
// be said. In step 4 land/ takes the region as data, and this file goes.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { registerHooks } from 'node:module';

const PROTO = path.join(import.meta.dirname, '..', '..');
const [dir, name, months = '120', ROUTES] = process.argv.slice(2);
const pack = JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8'));
const S = pack.scenarios[name];
const R = pack.regions[S.region];
const J = JSON.stringify;
const places = Object.keys(R.places);
const roads = R.roads.map(([a, b]) => `${a}-${b}`);
const at = id => R.places[id].at;
const works = Object.entries(S.owners || {}).filter(([, o]) => o.works);
const main = places.find(id => R.places[id].town) ?? places[0];
const [year, month] = S.starts;

// ---- Changing the text
const set = (name, value) => text => {
  // const NAME = <anything>; or NAME = <anything>, with every bracket closed
  const i = text.search(new RegExp(`\\b${name} = `));
  if (i < 0) throw Error(`no ${name}`);
  let j = i + name.length + 3,
    deep = 0;
  for (; deep || !/[;,]/.test(text[j]); j++) deep += /[([{]/.test(text[j]) ? 1 : /[)\]}]/.test(text[j]) ? -1 : 0;
  return `${text.slice(0, i)}${name} = ${value}${text.slice(j)}`;
};
const swap = (a, b) => text => {
  if (!text.includes(a)) throw Error(`no "${a}"`);
  return text.replaceAll(a, b);
};
const bump = (L, x, y) =>
  `(${(L || []).map(([u, v, h, a, b]) => `${h} * exp(-(((${x} - ${u}) / ${a}) ** 2) - ((${y} - ${v}) / ${b}) ** 2)`).join(' + ') || 0})`;
const CUTS = {
  // While it is being made the region has no first day of its own yet
  'core/time.mjs': [swap('w.starts ?? [1904, 3]', `w.starts ?? [${year}, ${month}]`)],
  'world/roads.mjs': [() => `export const ROUTES = ${ROUTES || '{}'};`],
  'world/route.mjs': [
    set('order', J(roads)),
    t => t.slice(0, t.lastIndexOf('fs.writeFileSync(')) + "\nconsole.log('ROUTES' + JSON.stringify(out));",
    swap("if (!fs.existsSync(file)) fs.writeFileSync(file, 'export const ROUTES = {};\\n');", ''),
  ],
  'world/region.mjs': [
    set('BOUNDS', J([0, 0, ...R.size])),
    set('WEIR_X', R.river.weir ?? -100),
    set('CENTRES', J(Object.fromEntries(places.map(p => [p, at(p)])))),
    set('river', `curve(${J(R.river.line)})`),
    set(
      'brook',
      `curve(${J(
        R.brook ?? [
          [-500, -500],
          [-500, -400],
        ],
      )})`,
    ),
    set(
      'RAIL',
      `curve(${J(
        R.rail ?? [
          [-900, -900],
          [-900, -800],
        ],
      )}, 3)`,
    ),
    set('DRAWN', J(Object.fromEntries(R.roads.map(([a, b]) => [`${a}-${b}`, [at(a), at(b)]])))),
    t => t.replace(/a =\n\s+210 \*[\s\S]*?;\n/, `a = ${bump(R.hills, 'x', 'Y')};\n`),
    set('SHELF', '[-1e9, -1e9, 0]'),
    swap(
      'hypot((x - 7750) / 1300, (y - 5650) / 760)',
      `Math.min(9, ${(R.marsh || []).map(([x, y, a, b]) => `hypot((x - ${x}) / ${a}, (Y - ${y}) / ${b})`).join(', ') || 9})`,
    ),
    set('TURN', J(places.map((_, i) => ((i * 0.37) % 1) - 0.5))),
    set('REACH_', J({ [main]: 1.25 })),
    swap("place: 'marrable'", `place: '${main}'`),
  ],
  'world/land.mjs': [swap('G.CENTRES.marrable', `G.CENTRES.${main}`), swap("'marrable'", `'${main}'`)],
  'sim/index.mjs': [
    // what an ordinary month's pay is worth elsewhere goes with the wage. It stands there in pounds of 1904
    swap('elsewhere: 4.28', `elsewhere: ${4.28 * (S.wage / 5)}`),
  ],
  'sim/steps/outside.mjs': [swap('E.elsewhere = 4.28', `E.elsewhere = ${4.28 * (S.wage / 5)}`)],
  'sim/steps/settle.mjs': [swap('Math.max(3.2, E.wage)', `Math.max(${3.2 * (S.wage / 5)}, E.wage)`)],
  // what works Outside pay their hands, when it is reckoned what a tonne costs besides
  'sim/goods.mjs': [swap('export const PAY = 5.4;', `export const PAY = ${S.wage};`)],
};
registerHooks({
  load(url, context, next) {
    const r = next(url, context),
      f = Object.keys(CUTS).find(f => url.split('?')[0].endsWith('/prototype/' + f));
    if (!f) return r;
    let text = String(r.source);
    for (const [i, cut] of CUTS[f].entries())
      try {
        text = cut(text);
      } catch (e) {
        throw Error(`${f}, change ${i + 1}: ${e.message}`);
      }
    return { ...r, source: text };
  },
});

// ---- The roads first, in a process of their own: the region needs them as it loads
if (!ROUTES) {
  if (process.env.ROUTING) {
    await import('../../world/route.mjs');
    process.exit(0);
  }
  const kept = path.join(
    PROTO,
    'out',
    `elsewhere-${pack.id}-${createHash('sha1')
      // what the works make and how much doesn't move a stone
      .update(J([R, works.map(([k, o]) => [k, o.works.place, o.works.trade]), S.starts]))
      .digest('hex')
      .slice(0, 8)}.json`,
  );
  const run = (args, env = {}) => {
    const r = spawnSync(process.execPath, [import.meta.filename, ...args], {
      encoding: 'utf8',
      env: { ...process.env, ...env },
      maxBuffer: 1e9,
    });
    if (r.status) throw Error((r.stderr || r.stdout).trim().split('\n').slice(-12).join('\n'));
    return r.stdout;
  };
  let ways = fs.existsSync(kept) && JSON.parse(fs.readFileSync(kept, 'utf8')).ways;
  ways ||= run([dir, name], { ROUTING: '1' }).match(/^ROUTES(.*)$/m)[1];
  process.stdout.write(run([dir, name, months, ways], { KEPT: kept }));
  process.exit(0);
}

// ---- The region, and then the years
const { read } = await import('./read.mjs');
const { load } = await import('../../core/packs.mjs');
const { use } = await import('../../core/game.mjs');
const base = await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true });
// In this process there is no Marrable: its land has become the other's
for (const [at, r] of Object.entries(base.scripts))
  if (at.startsWith('regions/')) for (const p of Object.values(r.places)) p.at = [0, 0];
const G = load([base, await read(dir)], { scenario: `${pack.id}:${name}` });
if (!G.packs.some(p => p.id === pack.id)) throw Error(G.told.map(q => q.text).join('\n'));
// The rules play with these packs, and with the numbers of the years that this game runs through
use(G);
const { make, PLACES } = await import('../../world/make.mjs');
const Rec = await import('../../record.mjs');
const kept = process.env.KEPT;
let raw = fs.existsSync(kept) && JSON.parse(fs.readFileSync(kept, 'utf8')).world;
let lost = [];
const t0 = performance.now();
if (!raw) {
  raw = make(1, `${pack.id}:${S.region}`);
  lost = Object.entries(PLACES).flatMap(([p, d]) => (d.lost || []).map(k => `${k} in ${R.places[p].name}`));
  fs.mkdirSync(path.dirname(kept), { recursive: true });
  fs.writeFileSync(kept, J({ ways: ROUTES, world: raw, lost }));
} else lost = JSON.parse(fs.readFileSync(kept, 'utf8')).lost;
const took = (performance.now() - t0) / 1000;

const { start, month: next, recipe } = await import('../../sim/index.mjs');
const { allMoney } = await import('../../sim/money.mjs');
raw.starts = [year, month];
for (const f of Object.values(raw.firms)) {
  const { trade, size } = G.scenarios[`${pack.id}:${name}`].owners[f.id].works;
  const { usual, work } = recipe(raw, trade); // it goes on, even if nobody would begin one now
  f.size = size ?? usual / work;
}
const w = start(JSON.parse(J(raw)));
const first = Rec.totals(w).people;
for (let i = 0; i < +months; i++) next(w);
const H = w.econ.history;
console.log(
  J({
    took,
    lost,
    bad: Rec.check(raw),
    date: Rec.date(w),
    places: Object.values(raw.places).map(p => ({ name: p.name, ...Rec.totals(raw, p.id) })),
    fields: Object.keys(raw.fields).length,
    farms: Object.keys(raw.farms).length,
    roads: Object.values(raw.roads).map(r => [r.id, r.km, r.mode]),
    first,
    lived: Rec.totals(raw).people,
    idle: w.econ.history.at(-1).want - w.econ.history.at(-1).jobs,
    money: allMoney(w),
    years: H.filter((_, i) => i % 24 === 23).map(h => ({
      people: h.people,
      jobs: h.jobs,
      want: h.want,
      wage: h.wage,
      cash: h.cash,
    })),
    firms: Object.values(w.firms)
      .filter(f => G.scenarios[`${pack.id}:${name}`].owners[f.id])
      .map(f => ({
        name: f.name,
        way: f.way,
        open: f.open,
        closed: f.closed,
        hands: Math.round(f.hands),
        out: Math.round(f.books.slice(-12).reduce((s, b) => s + b.out, 0)),
        profit: Math.round(f.books.slice(-12).reduce((s, b) => s + b.profit, 0)),
      })),
    news: w.econ.news
      .filter(e => e.firm)
      .slice(0, 6)
      .map(e => e.text),
  }),
);
