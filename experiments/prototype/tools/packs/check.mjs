// What tools/mod.mjs says of one mod, or of several together. It stops nowhere but at entries that can't be read.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { load } from '../../core/packs.mjs';
import { KINDS } from '../../core/shapes.mjs';
import { corners, weight } from '../../core/time.mjs';
import { fill, holes } from '../../core/words.mjs';
import { read } from './read.mjs';

const PROTO = path.join(import.meta.dirname, '..', '..');
const short = id => id.split(':').at(-1);
const mean = L => L.reduce((a, b) => a + b, 0) / L.length;
const num = x => (Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en-GB') : x.toFixed(Math.abs(x) >= 10 ? 1 : 2));
const inHistory = e => ['history', 'any'].includes(e.timeline ?? 'history');
// What the economy of today knows. Who lays roads, builds houses and prints forms doesn't go by years yet
const ECONOMY = ['goods', 'trades', 'land', 'surfaces'];
const UNSEEN = ['portraits', 'materials', 'signs', 'lamps', 'forms', 'timelines', 'jobs', 'gazettes'];
// A step or an event, in milliseconds a month (contracts/game.d.ts)
const MOST = 0.3;
const INSTEAD = {
  nearest:
    'It goes through the whole list you hand it. Hand it a shorter one, or ask in one month of the year only ("month": 4)',
  is: 'Ask it once for each building and keep the list, or ask in one month of the year only ("month": 4)',
  trading: 'Sort out by game.is() first, and ask it only of those that are left',
  chance: 'Look first whether it matters at all, and throw then',
  name: 'Give the id as a fact, and put {place:name} into the sentence',
};

// from: the year in which the games begin, if it isn't to be found out. years: how long they last
export async function check(dirs, { base, quick, folder, from, years = 10 }) {
  const T0 = performance.now();
  let wrong = 0;
  let look = 0;
  const say = (tag, text) => console.log(`${tag.padEnd(6)}${text}`);
  const ok = text => say('ok', text);
  const no = text => {
    wrong++;
    say('WRONG', text);
  };
  const see = text => {
    look++;
    say('LOOK', text);
  };
  const plain = text => say('', text);
  const head = text => console.log(`\n${text}`);
  const tell = { ok, no, see, plain };
  const end = () => {
    console.log(
      `\n${((performance.now() - T0) / 1000).toFixed(0)} s: ${wrong ? `${wrong} WRONG` : 'nothing wrong'}${look ? `, ${look} to look at` : ''}`,
    );
    process.exit(wrong ? 1 : 0);
  };

  // ---- 1. The files and their entries
  head('Files and entries');
  const P = [];
  for (const d of dirs) P.push(await read(d));
  const ids = P.map(p => p.manifest.id);
  const together = P.length > 1;
  const at = p => Object.keys(p.manifest.scenarios || {})[0];
  const own = P.find(at); // the first that brings a beginning of its own
  const scenario = own && `${own.manifest.id}:${at(own)}`;
  const G = load([base, ...P], { scenario: scenario ?? '1904' });
  for (const q of G.told) (['note', 'clash', 'plain'].includes(q.kind) ? see : no)(q.text);
  for (const p of P) for (const q of p.notes) see(q);
  if (wrong) {
    plain('The rest is looked at when this is right.');
    return end();
  }
  const mine = Object.fromEntries(
    KINDS.map(k => [k, Object.keys(G[k]).filter(e => ids.includes(G.from[`${k}/${e}`]))]),
  );
  ok(
    KINDS.filter(k => mine[k].length)
      .map(k => `${mine[k].length} ${k}`)
      .join(', ') || 'no entries',
  );
  for (const p of P) {
    if (!KINDS.some(k => mine[k].some(e => G.from[`${k}/${e}`] === p.manifest.id)) && !p.manifest.changes)
      see(`${p.manifest.id} does nothing yet`);
    const heavy = p.files.filter(f => !f.rules);
    const kB = n => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e3).toFixed(1)} kB`);
    const sum = L => L.reduce((s, f) => s + f.packed, 0);
    (sum(p.files) > 2e6 ? see : ok)(
      `${together ? p.manifest.id : 'it'} weighs ${kB(sum(p.files))}, compressed${
        heavy.length
          ? `, and ${kB(sum(heavy))} of it are files that aren't rules: ${heavy
              .map(f => f.name)
              .slice(0, 5)
              .join(', ')}`
          : ', all of it rules'
      }`,
    );
  }

  // ---- 2. Types
  for (const d of dirs) {
    const t = spawnSync(
      process.execPath,
      [path.join(import.meta.dirname, '..', 'types.mjs'), '--only', path.resolve(d)],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }, // what npm says goes past, on the first run
    );
    if (t.status === 0) ok(together ? `types of ${path.basename(d)}` : 'types');
    else if (/all keep|wrong/.test(t.stdout))
      for (const l of t.stdout.trim().split('\n').slice(0, -1)) l.startsWith(' ') ? plain(l) : no(l);
    else
      see(
        `the types could not be checked. What stands above, or here, says why: ${t.stdout.trim().split('\n').at(-1)}`,
      );
  }

  // ---- 3. Beside the other packs
  if (!together) {
    head('Beside the other mods');
    const all = [base];
    for (const e of fs.readdirSync(path.join(PROTO, 'mods'), { withFileTypes: true }))
      if (
        e.isDirectory() &&
        e.name !== path.basename(dirs[0]) &&
        fs.existsSync(path.join(PROTO, 'mods', e.name, 'pack.json'))
      )
        all.push(await read(path.join(PROTO, 'mods', e.name)));
    const A = load([...all, ...P]);
    // What the others have between them is theirs to settle
    const clash = A.told.filter(q => q.kind === 'clash' && q.text.includes(P[0].manifest.name));
    for (const q of clash) see(q.text);
    if (!A.packs.some(q => q.id === ids[0])) no('it is left out when all mods are there');
    if (!clash.length) ok(`no clash with ${all.length > 1 ? `the ${all.length - 1} mods here` : 'anybody'}`);
    plain(`To play it together with another: node tools/mod.mjs check ${dirs[0]} mods/cider`);
  }

  // ---- 4. What it says, by the numbers
  const { sums, tonnes } = await import('./sums-of.mjs');
  if (mine.goods.length + mine.trades.length + mine.land.length + mine.surfaces.length) {
    // In a scenario of its own, by its wages and its people
    const S = scenario && G.scenarios[scenario];
    const its = S && {
      wage: S.wage,
      people: Object.values(G.regions[S.region].places).reduce((s, q) => s + 4.7 * q.homes, 0),
      year: S.starts?.[0],
    };
    head('By the numbers');
    for (const [tag, text] of sums(G, mine, its)) tell[tag](text);
  }

  // ---- 5. Kits
  const { pour } = await import('./pour.mjs');
  const words = await import('./words.mjs');
  if (mine.kits.length) {
    head('Kits');
    const { tryKit } = await import('./kits.mjs');
    const { dress } = await import('./dress.mjs');
    const undo = dress(G);
    for (const k of mine.kits) {
      const q = tryKit(G, k);
      const borrowed = G.drawn[k] !== k;
      for (const x of q.wrong) no(`${k}: ${x}`);
      for (const x of q.look) see(`${k}: ${x}`);
      if (!q.wrong.length) ok(`${k}${borrowed ? `, drawn as ${G.drawn[k]}` : ''}: ${q.says}`);
      if (!borrowed || Object.values(G.kits[k].styles || {}).some(q => q.numbers))
        see(
          `${k}: whether it is rich, worn and textured. node tools/mod.mjs picture ${folder(k.split(':')[0])} "${short(k)}"`,
        );
    }
    undo();
  }

  // ---- 6. The years
  const plainG = load([base], { scenario: '1904' });
  const mod = load([base, ...P], { scenario: '1904' });
  const timed = e => e.years || e.timeline || e.needs || Object.values(e.styles || {}).some(q => q.years);
  let lived = [];
  const { says } = await import('./years.mjs');
  for (const p of P) {
    const id = p.manifest.id;
    if (
      !KINDS.some(k => mine[k].some(e => k !== 'events' && G.from[`${k}/${e}`] === id && timed(G[k][e]))) &&
      !mine.events.some(e => e.startsWith(`${id}:`) && G.events[e].does) &&
      !Object.keys(p.words?.en?.say || {}).some(k => Array.isArray(p.words.en.say[k])) &&
      !Object.keys(p.manifest.changes || {}).length
    )
      continue;
    head(`The years${together ? ` of ${id}` : ''}, played quickly and without the economy`);
    const q = says(mod, p);
    for (const [tag, text] of q.says) tell[tag](text);
    lived.push(...q.told.filter(e => mine.events.includes(e.event)));
  }
  if (quick) return end();

  // ---- 7. Ten years with it and without, or as many as are asked for
  const { play, figures, broken, reckoned, FATES } = await import('./economy.mjs');
  const counts = ECONOMY.flatMap(k => mine[k].map(e => [k, e]));
  const touches = Object.keys(G.changed).some(k => /^(goods|trades|land)\/|^kits\/.*\.(size|cost|homes)/.test(k));
  const rules = mine.events.length + mine.steps.length + mine.owners.length + mine.departments.length;
  const economic = counts.length + rules > 0 || touches;
  // The year in which most of it is there, unless it has a beginning of its own, which is played further down
  const there = y => counts.reduce((s, [k, e]) => s + (inHistory(G[k][e]) ? weight(G[k][e].years, y).w : 0), 0);
  const year = from
    ? from
    : scenario
      ? 1904
      : [
          1904,
          ...counts
            .map(([k, e]) => corners(G[k][e].years).usual)
            .filter(y => Number.isFinite(y) && y > 1904 && y < 1961),
        ]
          .map(Math.ceil)
          .sort((a, b) => a - b)
          .reduce((a, b) => (there(b) > there(a) + 0.01 ? b : a));
  const months = years * 12;
  const absent = e => !inHistory(e) || !(weight(e.years, year).w > 0);
  // Whoever only tells and shows, or comes later, changes nothing and needs no game without it beside
  const compared =
    counts.some(([k, e]) => !absent(G[k][e])) ||
    touches ||
    mine.steps.length > 0 ||
    mine.departments.length > 0 ||
    mine.owners.some(o => G.owners[o].works);
  // Departments are played only with a mod that brings one or stands for one, and then everything is left to it. In the
  // games beside them the same is left to ours
  const left = [...new Set(mine.departments.map(k => G.departments[k].instead ?? k))];
  if (left.length) await import('../../sim/departments/all.mjs');
  const with_ = [];
  const without = [];
  if (!economic) {
    const strange = UNSEEN.concat('kits').filter(k => mine[k].length);
    if (strange.length) {
      head('The economy');
      see(
        `it was not played: the economy knows nothing of ${strange.join(' and ')} yet. Who builds and prints forms doesn't go by the years yet. What is above is all that was tried`,
      );
    }
    if (mine.layers.length + mine.sheets.length + mine.acts.length) with_.push(play(mod, ids, { months, year }));
  } else {
    head(
      `${years === 10 ? 'Ten' : years} years of the game, with ${together ? 'all of them' : 'it'}${compared ? ' and without' : ''}`,
    );
    if (scenario) plain('This is the region of 1904 with the mod switched on. Its own is played further down');
    if (year !== 1904)
      plain(
        `Begun in March ${year}${from ? '' : ', when most of it is there'}. Its own prices are those of that year. All others, the wages and the people are still those of 1904`,
      );
    for (const dice of [1, 2, 3]) {
      if (compared) without.push(play(plainG, [], { dice, months, left }));
      with_.push(play(mod, ids, { dice, year, months, left }));
    }
  }
  for (const q of new Set(with_.flatMap(q => q.wrong))) no(q);
  if (economic) {
    for (const [who, s] of Object.entries(with_[0].settled)) {
      if (!s) continue;
      if (!s.firm) {
        no(`${who} does not come: ${s.why}`);
        continue;
      }
      const F = with_.map(q => q.w.firms[who]);
      const year = (f, k) => f.books.slice(-12).reduce((a, b) => a + b[k], 0);
      const one = f =>
        `${f.open ? '' : `shut in month ${f.closed}, `}${tonnes(year(f, 'out'))} and £${Math.round(year(f, 'profit'))} in the last year`;
      const text = `${who} settles in ${with_[0].w.places[s.place].name}, ${s.why}, room for ${tonnes(s.size)} a month. Three games: ${F.map(one).join('; ')}`;
      const lost = F.filter(f => !f.open).length;
      const never = F.every(f => !f.open && f.closed <= 24);
      (lost ? see : ok)(
        `${text}${
          never
            ? '. It never lives'
            : lost
              ? `. It shut in ${lost} of three games, after ${F.filter(f => !f.open)
                  .map(f => (f.closed / 12).toFixed(0))
                  .join(', ')} years. If that isn't what you want:`
              : ''
        }`,
      );
      // The figures, of the games in which it shut, or else of the first
      for (const [i, q] of with_.entries())
        if (lost ? !F[i].open : !i)
          plain(`${lost ? `Before it shut in game ${i + 1}` : 'In its last year in game 1'} ${reckoned(q, F[i])}`);
      if (lost)
        plain(
          'Whatever a trade leaves on paper, duty, office and waste take all but about a seventh of the price. What helps is cheaper goods where it stands, less work in a tonne, a larger sale, or less "plant" to repair',
        );
    }
    if (together)
      for (const p of P) {
        const alone = [1, 2, 3].map(dice =>
          play(load([base, p], { scenario: '1904' }), [p.manifest.id], { dice, year, months }),
        );
        for (const [who, s] of Object.entries(alone[0].settled)) {
          if (!s?.firm) continue;
          const [a, b] = [alone, with_].map(L => L.filter(q => q.w.firms[who]?.open).length);
          const sold = L => mean(L.map(q => q.w.firms[who].books.slice(-12).reduce((s, x) => s + x.sold, 0)));
          (b < a ? see : ok)(
            `${who} alone lives through ${a} of three games and sells ${tonnes(sold(alone))} in the last year; beside the others ${b}, and ${tonnes(sold(with_))}`,
          );
        }
      }
    if (!compared)
      ok('three games played. It makes, sells and changes nothing in them, so the economy goes on as it would');
    else {
      const [X, Y] = [with_, without].map(L => L.map(q => figures(q.w)));
      const alike = with_.every(
        (q, i) => JSON.stringify(q.w.econ.history) === JSON.stringify(without[i].w.econ.history),
      );
      if (alike) {
        if (counts.some(([k, e]) => !absent(G[k][e])) || mine.steps.length)
          see('the game goes on exactly as it would without it: nothing of it is made, sold or used');
        else plain('The game goes on exactly as it would without it, for the economy saw nothing of it');
      } else
        for (const k of Object.keys(X[0]).filter(k => typeof X[0][k] === 'number')) {
          const [a, b] = [mean(X.map(q => q[k])), mean(Y.map(q => q[k]))];
          const by = X.map((q, i) => q[k] - Y[i][k]);
          const sure = by.every(d => d > 0) || by.every(d => d < 0);
          const big = Math.abs(a - b) > 0.05 * Math.max(Math.abs(b), 1);
          if (big || k === 'people')
            (big && sure && k !== 'our cash, £' ? see : plain)(
              `${k}: ${num(a)} with it, ${num(b)} without${sure ? '' : ' (more in one game, less in another: luck)'}`,
            );
        }
      const moved = Object.keys(Y[0].prices)
        .map(g => [
          g,
          mean(X.map(q => q.prices[g])) / mean(Y.map(q => q.prices[g])) - 1,
          X.map((q, i) => Math.sign(q.prices[g] - Y[i].prices[g])),
        ])
        .filter(([, d, s]) => Math.abs(d) > 0.05 && Math.abs(s.reduce((a, b) => a + b)) === 3);
      if (moved.length)
        see(
          `prices in the towns: ${moved.map(([g, d]) => `${g} ${d > 0 ? '+' : ''}${Math.round(d * 100)}%`).join(', ')}`,
        );
      const gone = Y.flatMap((q, i) => q.open.filter(f => !X[i].open.includes(f)));
      const shut = gone.filter(f => gone.filter(x => x === f).length > 1); // once may be luck
      if (shut.length)
        see(
          `shut with it and open without: ${[...new Set(shut)].map(f => `${f} (in ${shut.filter(x => x === f).length} of 3 games)`).join(', ')}`,
        );
    }
    for (const id of mine.surfaces.filter(id => !absent(G.surfaces[id]))) {
      const laid = with_.map(({ w }) =>
        [w.streets, w.roads].map(
          T => Object.values(T).filter(s => s.gone == null && !s.road && s.surface === id).length,
        ),
      );
      (laid.some(([a, b]) => a + b) ? ok : see)(
        `${id}: after ${years} years ${laid.map(([a, b]) => `${a} streets and ${b} roads`).join('; ')} are laid with it in three games`,
      );
    }
    for (const way of mine.trades.filter(way => !absent(G.trades[way])))
      if (!Object.values(with_[0].settled).some(s => s?.firm?.way === way))
        see(
          `nobody has a ${way} on the first day, so it was not tried. Give one of your owners "works": { "trade": "${short(way)}" }, unless only the player is to build it`,
        );
    const when = e =>
      `${short(e.id)} (${inHistory(e) ? (e.years?.from ?? 'gone by then') : `on ${short(e.timeline)}`})`;
    const missed = [
      ...counts.filter(([k, e]) => absent(G[k][e])).map(([k, e]) => when({ id: e, ...G[k][e] })),
      ...UNSEEN.flatMap(k => mine[k].map(e => `the ${k.slice(0, -1)} ${short(e)}`)),
      ...mine.kits
        .filter(k => !mine.trades.some(t => [G.trades[t].kit, G.trades[t].small].includes(k)))
        .map(e => `the kit ${short(e)}`),
    ];
    if (missed.length)
      see(
        `the economy has not seen ${missed.join(', ')}${scenario ? ' here' : ''}. What was tried of them stands above`,
      );
  }
  for (const k of mine.steps) {
    const { after, before, instead } = mod.steps[k],
      said = Object.entries({ after, before, instead }).filter(q => q[1]);
    if (said.length !== 1)
      no(
        `${k} says ${said.length ? said.map(q => q.join(' ')).join(' and ') : 'nowhere'} where in the month it belongs. Say one of after, before and instead: node tools/mod.mjs list steps`,
      );
  }
  for (const u of mine.land)
    if (!G.land[u].field) see(`${u} names no field, so nothing grew. Farmers choose among uses of land from step 4 on`);

  // ---- What its departments did when everything was left to them
  if (left.length) {
    head('Departments');
    plain('Everything is left to them here. In a real game they begin by asking, or as their entry says.');
    for (const id of left) {
      const D = with_.map(q => (q.w.departments?.done ?? []).filter(d => d.dept === id)),
        all = D.flat(),
        acts = [...new Set(all.map(d => d.act))];
      if (!all.length) {
        see(
          `${id} has done nothing in three games. Is there ever a reason, and is the act it puts one that can be done?`,
        );
        continue;
      }
      ok(
        `${id} did this in three games: ${acts.map(a => `${a} ${D.map(L => L.filter(d => d.act === a).length).join(', ')}`).join('; ')} times`,
      );
      // The last five years are kept (KEEP in sim/departments/index.mjs)
      for (const a of acts) {
        const d = all.find(d => d.act === a);
        plain(`${a} ${JSON.stringify(d.args)}, ${d.cost ? `£${Math.round(d.cost)}` : 'for nothing'}: ${d.why}`);
      }
      const doing = with_.map(q => q.w.departments.of[id]?.doing).find(Boolean);
      if (doing) plain(`What its sheet says it is at: ${doing}`);
    }
  }

  // ---- How long it takes. Times are those of a quick machine with nothing else to do: pace.mjs
  if (mine.steps.length + mine.events.length + mine.departments.length) {
    const spent = mean(with_.map(q => q.spent));
    if (spent <= MOST)
      ok(
        `its own steps, events and departments take ${spent.toFixed(2)} ms a month together. ${MOST} each is the most`,
      );
    else {
      const calls = {};
      play(mod, ids, { months: 24, year, calls, left });
      const all = Object.values(calls).reduce((s, c) => s + c.ms, 0);
      for (const [id, c] of Object.entries(calls)) {
        const ms = (spent * c.ms) / all;
        if (ms <= MOST) {
          ok(`${id} takes ${ms.toFixed(2)} ms a month`);
          continue;
        }
        const [call, q] = Object.entries(c.of).sort((a, b) => b[1].ms - a[1].ms)[0] ?? ['', { n: 0, ms: 0 }];
        const part = q.ms / c.ms;
        no(
          `${id} takes ${ms.toFixed(2)} ms a month, and ${MOST} is the most. ${
            part > 0.4
              ? `${Math.round(part * 100)} hundredths of it go into game.${call}, asked ${Math.round(q.n / 24).toLocaleString('en-GB')} times a month. ${INSTEAD[call] ?? 'Ask it less often, or keep the answer'}`
              : 'Most of it goes into its own sums. Does it go through a whole table each month, such as world.log or world.fields? game.buildings() is a list that is kept. Or do it in one month of the year only ("month": 4)'
          }`,
        );
      }
    }
  }
  const trials = [];
  for (const e of mine.events.filter(e => mod.events[e].does?.some(d => d.short))) {
    head(`Were ${short(e)} to come in the third year, in the real economy`);
    if (together) plain(`Played with ${ids.join(' and ')}, beside a game with neither`);
    const q = broken(mod, plainG, ids, e, { year });
    for (const x of q.wrong) no(x);
    for (const l of q.lines) plain(l);
    trials.push(...q.told.map(x => ({ ...x, in: `the trial in which ${short(e)} comes in the third year` })));
  }

  // ---- Its own region
  for (const [i, p] of P.entries()) {
    if (!at(p)) continue;
    head(`Ten years of ${p.manifest.scenarios[at(p)].name}`);
    const S = G.scenarios[`${p.manifest.id}:${at(p)}`];
    if (!S.region.includes(':')) {
      // In one of ours: the game can begin in it as it is
      const { begins } = await import('./begins.mjs'),
        { day, years, firms } = await begins(
          load([base, ...P], { scenario: `${p.manifest.id}:${at(p)}` }),
          `${p.manifest.id}:${at(p)}`,
        );
      for (const id of day.missing) no(`there is no ground for the works of ${id}, or nobody knows its trade`);
      ok(
        `on the first day ${day.people} people, ${day.out}% out of work, and we have £${day.cash} and owe £${day.debt}`,
      );
      ok(
        `every other year: people ${years.map(y => y.people).join(', ')}; out of work ${years.map(y => `${y.out}%`).join(', ')}; we have £${years.map(y => y.cash).join(', £')}`,
      );
      for (const f of firms)
        (f.open ? ok : see)(
          `${f.name}, ${short(f.way)}: ${f.open ? `${f.hands} hands` : f.closed < 0 ? 'shut before the first day, and still so' : `shut in month ${f.closed}`}`,
        );
      continue;
    }
    // In a process of its own, for there the code of today is changed as it loads
    const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'elsewhere.mjs'), dirs[i], at(p)], {
      encoding: 'utf8',
      maxBuffer: 1e9,
    });
    if (r.status) {
      no(`it could not be made or played: ${r.stderr.match(/^.*Error: .*$/m)?.[0] ?? r.stderr.slice(-300)}`);
      continue;
    }
    const q = JSON.parse(r.stdout.trim().split('\n').at(-1));
    const per = (a, b) => `${Math.round(100 * Math.max(0, 1 - a / b))}%`;
    for (const x of q.lost)
      no(`there is no room for a ${x}. A mill needs a weir near by, a pit hills, a kiln low ground`);
    for (const x of q.bad) no(`the region disagrees with itself: ${x}`);
    ok(`${q.places.map(x => `${x.name} ${x.people} people`).join(', ')}; ${q.farms} farms, ${q.fields} fields`);
    ok(q.roads.map(([k, km, m]) => `${k} ${km} km, ${m}`).join('; '));
    const gone = q.first < 0.85 * q.lived;
    (gone ? see : ok)(
      `the homes are meant for ${q.lived} people, and ${q.first} are there on the first day${gone ? '. The others had no work and went before it. Give the owners larger works, or the towns fewer homes' : ''}`,
    );
    ok(
      `every other year: people ${q.years.map(y => y.people).join(', ')}; out of work ${q.years.map(y => per(y.jobs, y.want)).join(', ')}; a month's pay £${q.years.map(y => y.wage).join(', £')}`,
    );
    for (const f of q.firms)
      (f.open ? ok : see)(
        `${f.name}, ${short(f.way)}: ${f.open ? `${f.hands} hands, ${f.out} tonnes and £${f.profit} in the last year` : `shut in month ${f.closed}`}`,
      );
  }

  // ---- 8. What it says and shows
  if (!with_.length) return end();
  // A game in which the works of the mod are still open, if there is one
  const best = with_.reduce((a, b) => {
    const n = q => Object.values(q.settled).filter(s => s?.firm?.open).length;
    return n(b) > n(a) ? b : a;
  });
  const w = best.w;
  const { door } = await import('../../sim/handed.mjs');
  const undo = pour(mod, ids);
  const g = door(w, mod);
  const voice = (from, text) => {
    const v = mod.words.voices[from];
    return v ? [v.open, text, v.close, v.by].filter(Boolean).join(' / ') : text;
  };
  const aloud = (e, text, made = '') => {
    const from = mod.events[e]?.from;
    plain(`${made}${from ? voice(from, text) : text}`);
    for (const q of from ? words.letter(text) : words.news(text)) see(`${e}: ${q}`);
  };
  const heard = new Set(); // keys, and of each the wordings, that have been shown
  if (mine.events.length) {
    head('Events');
    const told = with_.flatMap((q, i) => q.told.map(e => ({ ...e, in: `game ${i + 1}` })));
    for (const fate of Object.keys(FATES).slice(1)) {
      const q = play(mod, ids, { fate, months: 72, year });
      told.push(
        ...q.told.map(e => ({
          ...e,
          in: `a game in which ${fate === 'a long slump' ? 'trade is bad for years' : fate}`,
        })),
      );
      for (const x of q.wrong) no(`${x} (${fate})`);
    }
    told.push(...trials);
    for (const e of mine.events) {
      const E = mod.events[e];
      let L = told.filter(q => q.event === e);
      const quickly = !L.length || lived.some(q => q.event === e && q.on !== 'history');
      if (quickly) L = [...L, ...lived.filter(q => q.event === e)];
      if (E.from && !mod.words.voices[E.from])
        see(`${e}: ${E.from} has no voice in words/en.json, so the letter has no greeting and no signature`);
      const f = L[0];
      const often = with_.map(q => q.told.filter(x => x.event === e).length);
      if (!f) {
        const { from: first } = corners(E.years);
        const end = year + years;
        see(
          `${e} was never told: not in three games from March ${year} to February ${end}, nor in one in which we cannot pay anybody, nor in a long slump. ${
            Number.isFinite(first) && first >= end && inHistory(E)
              ? `Its years begin in ${first}. Try: node tools/mod.mjs check ${dirs.join(' ')} --from ${first - 3} --years ${years}`
              : E.when
                ? 'Is when() ever true in those years? If it waits for something that a step of yours does, look whether the step does it'
                : 'Is its chance very small, or do its years lie elsewhere?'
          }`,
        );
      } else
        ok(
          f.in
            ? `${e}: told ${often.join(', ')} times in three games of ${years} years; first in month ${f.t} of ${f.in}`
            : `${e}: told only when the years were played quickly; first in the year ${Math.floor(f.year)} of ${short(f.on)}`,
        );
      for (const x of L) {
        const many = Array.isArray(mod.words.say[x.tells]);
        const k = many ? `${x.tells} ${x.text.replace(/[\d£,.]+/g, '#')}` : x.tells;
        if (heard.has(k)) continue;
        heard.add(k).add(x.tells);
        if (/^\(/.test(x.text))
          no(
            `${e}: "${x.tells}" could not be said. The facts were ${JSON.stringify(x.facts)}, and the sentence is ${JSON.stringify(mod.words.say[x.tells] ?? 'missing')}`,
          );
        else aloud(e, x.text);
      }
      // Its other sentences, with facts of the same event, or made up where it never gave any
      const keys =
        typeof E.tells === 'string'
          ? [E.tells]
          : Object.keys(mod.words.say).filter(k => new RegExp(`['"\`]${k}['"\`]`).test(String(E.tells)));
      for (const k of keys) {
        const all = [mod.words.say[k]].flat().map(x => x.say ?? x);
        for (const text of all) {
          if (heard.has(k) && all.length === 1) continue;
          const facts = L.find(x => holes(text).needs.every(h => x.facts[h] != null))?.facts;
          const s = fill(text, { ...invented(text, w), ...facts }, mod.words.formats, g.name);
          if (all.length > 1 && heard.has(`${k} ${s.replace(/[\d£,.]+/g, '#')}`)) continue;
          heard.add(k);
          aloud(e, s, `${facts ? '' : 'Never told in any game. '}With made-up facts, "${k}": `);
        }
      }
    }
  }
  const tells = mine.events.map(e => mod.events[e].tells);
  if (tells.every(x => typeof x === 'string') && !mine.steps.length && !mine.acts.length)
    for (const p of P)
      for (const k of Object.keys(p.words?.en?.say || {}))
        if (!tells.includes(k) && !(k in (base.words.en?.say ?? {})))
          see(`words/en.json: say.${k} is never told by any event`);
  const voices = P.flatMap(p => Object.keys(p.words?.en?.voices || {}).map(v => `${p.manifest.id}:${v}`));
  if (voices.length) {
    head('Letters');
    const { letters } = await import('./letters.mjs');
    for (const v of voices) {
      const own = with_.flatMap(q => (q.w.trade?.letters || []).filter(l => l.to === v));
      const firm = best.settled[v]?.firm;
      if (mod.owners[v]?.works) {
        plain(
          own.length
            ? `${v} wrote ${own.length} unasked in three games. The first, in month ${own[0].t}: ${own[0].text.replaceAll('\n', ' / ')}`
            : `${v} never wrote unasked in three games of ${years} years`,
        );
        if (firm && !firm.open)
          plain(
            `The works of ${v} had shut by month ${firm.closed} in every game. These are written as if it were open:`,
          );
      }
      for (const q of letters(mod, w, v, firm)) {
        if (q.wrong) no(`${v}, ${q.about}: ${q.wrong}`);
        else {
          plain(`${q.about}: ${q.text.replaceAll('\n', ' / ')}`);
          for (const x of words.letter(q.text)) see(`${v}, ${q.about}: ${x}`);
        }
      }
    }
    see('whether they sound like that person. The period and the voice are in mods/AGENTS.md');
  }
  if (mine.layers.length + mine.sheets.length + mine.acts.length) {
    head('Layers, sheets and acts');
    const { tryLayer, trySheet, tryAct } = await import('./shown.mjs');
    for (const k of mine.layers) report(tryLayer(mod, k, w, g));
    for (const k of mine.sheets) report(trySheet(mod, k, w, g));
    for (const k of mine.acts) report(tryAct(mod, k, w, g));
  }
  undo();
  return end();

  function report({ wrong: W = [], look: L = [], ok: O = [], plain: P = [] }) {
    for (const x of W) no(x);
    for (const x of L) see(x);
    for (const x of O) ok(x);
    for (const x of P) plain(x);
  }
}

// Facts for a sentence that no game has given any, by the way they are to be written
const EXAMPLE = {
  number: 1250,
  few: 7,
  pounds: 120,
  money: 7.57,
  percent: 4.5,
  hundred: 0.87,
  tons: 12,
  acres: 3.4,
  miles: 1.3,
  years: 24,
  months: 9,
  payments: 2,
  when: 0,
  lender: 'pool',
};
export function invented(text, w) {
  const place = w?.econ.main ?? 'marrable';
  const out = {};
  for (const [, k, as] of text.matchAll(/\{(\w+)(?::(\w+))?\}/g))
    out[k] = as === 'name' || k === 'place' ? place : (EXAMPLE[as] ?? 7);
  return out;
}
