// The one command for whoever writes a mod, agent or person. No browser, no graphics card, nothing to read but what it
// says. Run it from experiments/prototype or from the top folder.
//   node tools/mod.mjs check mods/cider       everything a program can see of a mod, in under a minute. Exit 1 if
//                                             something is wrong. `quick` leaves out the ten years
//   node tools/mod.mjs list                   what there is to look up: goods, trades, kits, facts, tools, tables...
//   node tools/mod.mjs show trades/brewery    one entry in full, as it would stand in pack.json
//   node tools/mod.mjs years mods/great-break 1912 1940      only the years, with its timelines branching off in these
//   node tools/mod.mjs picture mods/cider press [file.png]      one kit by itself, beside a cottage
//
//   ok      it was looked at and is right
//   WRONG   it has to be mended: which file, line and field, what was found, what was expected
//   LOOK    a program can't say. Look, and decide
import './packs/present.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const PROTO = path.join(import.meta.dirname, '..');
const [what = '', ...rest] = process.argv.slice(2);
const T0 = performance.now();
const { read } = await import('./packs/read.mjs');
const { load } = await import('../core/packs.mjs');
const { SHAPES, KINDS, meant } = await import('../core/shapes.mjs');
const { corners } = await import('../core/time.mjs');
const base = await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true });
if (base.faults.length) {
  console.log(`The base game's own pack can't be read, so nothing can be said about a mod. It isn't the mod's fault:`);
  for (const q of base.faults) console.log(`  packs/base-1904/${q.file}: ${q.found}`);
  process.exit(2);
}
const folder = d => [d, path.join(PROTO, d), path.join(PROTO, 'mods', d)].find(f => fs.existsSync(f)) ?? d;

if (what === 'check') await check(folder(rest.find(a => a !== 'quick') ?? ''), rest.includes('quick'));
else if (what === 'list')
  await (await import('./packs/list.mjs')).list(rest[0], rest.slice(1).join(' '), load([base], { scenario: '1904' }));
else if (what === 'show') show(rest.join(' '));
else if (what === 'years') await years(folder(rest[0] ?? ''), rest.slice(1).map(Number));
else if (what === 'picture') await draw(folder(rest[0]), rest[1], rest[2]);
else {
  console.log(
    fs
      .readFileSync(import.meta.filename, 'utf8')
      .split('\n')
      .filter((l, i) => i < 14 && l.startsWith('//'))
      .map(l => l.slice(3))
      .join('\n'),
  );
  process.exit(what ? 2 : 0);
}

function show(at) {
  const G = load([base], { scenario: '1904' });
  const [kind, ...name] = at.split('/');
  const id = name.join('/').replace(/^base:/, '');
  if (!G[kind]) return console.log(`There is no "${kind}". ${meant(kind, KINDS)}`);
  const e = G[kind][id];
  if (e === undefined) return console.log(`${kind} has no "${id}". ${meant(id, Object.keys(G[kind]))}`);
  console.log(JSON.stringify({ [id]: e }, (_, v) => (typeof v === 'function' ? 'code' : v), 2));
}

async function years(dir, forks) {
  const p = await read(dir);
  const G = load([base, p], { scenario: '1904' });
  for (const q of G.told.filter(q => q.kind !== 'note')) console.log(`WRONG ${q.text}`);
  if (!G.packs.some(q => q.id === p.manifest.id)) process.exit(1);
  const TAG = { ok: 'ok', no: 'WRONG', see: 'LOOK', plain: '' };
  for (const [tag, text] of (await import('./packs/years.mjs')).says(G, p, forks).says)
    console.log(`${TAG[tag].padEnd(6)}${text}`);
}

async function draw(dir, kit, file) {
  const p = await read(dir);
  const G = load([base, p]);
  for (const q of G.told.filter(q => q.kind !== 'note')) console.log(`WRONG ${q.text}`);
  const id = [`${p.manifest.id}:${kit}`, kit].find(k => G.kits[k]);
  if (!id) return console.log(`There is no kit "${kit}". ${meant(kit ?? '', Object.keys(G.kits))}`);
  const { pour } = await import('./packs/pour.mjs');
  const { picture } = await import('./packs/kits.mjs');
  const to = path.resolve(file ?? path.join(PROTO, 'out', `${id.replace(':', '-')}.png`));
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const undo = pour(G, [p.manifest.id], { all: true });
  const { measure, styles } = await picture(G, id, to);
  undo();
  console.log(
    `${to}\nIn front: at work, from behind, and a ${measure} of ours as the measure. Below: at its largest, at its smallest and idle${styles > 1 ? ', both in its last style' : ''}, in bad repair.`,
  );
}

async function check(dir, quick) {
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
  const end = () => {
    console.log(
      `\n${((performance.now() - T0) / 1000).toFixed(0)} s: ${wrong ? `${wrong} WRONG` : 'nothing wrong'}${look ? `, ${look} to look at` : ''}`,
    );
    process.exit(wrong ? 1 : 0);
  };

  // ---- 1. The files and their entries
  head('Files and entries');
  const p = await read(dir);
  const id = p.manifest.id;
  const scenario = Object.keys(p.manifest.scenarios || {})[0];
  const G = load([base, p], { scenario: scenario ? `${id}:${scenario}` : '1904' });
  for (const q of G.told) (q.kind === 'note' ? see : no)(q.text);
  for (const q of p.notes) see(q);
  if (wrong) {
    plain('The rest is looked at when this is right.');
    return end();
  }
  const mine = Object.fromEntries(KINDS.map(k => [k, Object.keys(G[k]).filter(e => G.from[`${k}/${e}`] === id)]));
  ok(
    KINDS.filter(k => mine[k].length)
      .map(k => `${mine[k].length} ${k}`)
      .join(', ') || 'no entries',
  );
  if (!Object.values(mine).some(L => L.length) && !p.manifest.changes) see('This mod does nothing yet');

  const heavy = p.files.filter(f => !f.rules);
  const kB = n => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e3).toFixed(1)} kB`);
  const sum = L => L.reduce((s, f) => s + f.packed, 0);
  (sum(p.files) > 2e6 ? see : ok)(
    `it weighs ${kB(sum(p.files))}, compressed${
      heavy.length
        ? `, and ${kB(sum(heavy))} of it are files that aren't rules: ${heavy
            .map(f => f.name)
            .slice(0, 5)
            .join(', ')}`
        : ', all of it rules'
    }`,
  );

  // ---- 2. Types
  const t = spawnSync(process.execPath, [path.join(import.meta.dirname, 'types.mjs'), '--only', path.resolve(dir)], {
    encoding: 'utf8',
  });
  if (t.status === 0) ok('types');
  else if (/all keep|wrong/.test(t.stdout))
    for (const l of t.stdout.trim().split('\n').slice(0, -1)) l.startsWith(' ') ? plain(l) : no(l);
  else see(`the types could not be checked: ${(t.stderr || t.stdout).trim().split('\n').at(-1)}`);

  // ---- 3. Beside the other packs
  head('Beside the other mods');
  const others = fs
    .readdirSync(path.join(PROTO, 'mods'), { withFileTypes: true })
    .filter(e => e.isDirectory() && e.name !== path.basename(dir));
  const all = [base];
  for (const e of others)
    if (fs.existsSync(path.join(PROTO, 'mods', e.name, 'pack.json')))
      all.push(await read(path.join(PROTO, 'mods', e.name)));
  const A = load([...all, p]);
  const clash = A.told.filter(q => q.kind === 'clash');
  for (const q of clash) see(q.text);
  if (!A.packs.some(q => q.id === id)) no('it is left out when all mods are there');
  if (!clash.length)
    ok(
      `no clash with ${
        all
          .slice(1)
          .map(q => q.manifest.name)
          .join(', ') || 'anybody: there are no others'
      }`,
    );

  // ---- 4. What it says, by the numbers
  const { sums } = await import('./packs/sums-of.mjs');
  if (mine.goods.length + mine.trades.length + mine.land.length) {
    // In a scenario of its own, by its wages and its people
    const own = scenario && G.scenarios[`${id}:${scenario}`];
    const its = own && {
      wage: own.wage,
      people: Object.values(G.regions[own.region].places).reduce((s, q) => s + 4.7 * q.homes, 0),
      year: own.starts?.[0],
    };
    head('Goods, trades and land by the numbers');
    for (const [tag, text] of sums(G, mine, its)) ({ ok, no, see, plain })[tag](text);
  }

  // ---- 5. Kits
  const { pour } = await import('./packs/pour.mjs');
  const words = await import('./packs/words.mjs');
  if (mine.kits.length) {
    head('Kits');
    const { tryKit } = await import('./packs/kits.mjs');
    const undo = pour(G, [id], { all: true });
    for (const k of mine.kits) {
      if (G.drawn[k] !== k && !Object.values(G.kits[k].styles || {}).some(q => q.numbers)) {
        plain(`${k}: looks like ${G.drawn[k]}, so nothing to try`);
        continue;
      }
      const q = tryKit(G, k);
      for (const x of q.wrong) no(`${k}: ${x}`);
      for (const x of q.look) see(`${k}: ${x}`);
      ok(`${k}: ${q.says}`);
      see(`${k}: whether it is rich, worn and textured. node tools/mod.mjs picture ${dir} "${k.split(':').at(-1)}"`);
    }
    undo();
  }

  // ---- 6. The years
  const timed = e => e.years || e.timeline || e.needs;
  let lived = [];
  if (KINDS.some(k => mine[k].some(e => timed(G[k][e]))) || Object.keys(G.changed).length || mine.timelines.length) {
    head('The years, played quickly and without the economy');
    const q = (await import('./packs/years.mjs')).says(load([base, p], { scenario: '1904' }), p);
    for (const [tag, text] of q.says) ({ ok, no, see, plain })[tag](text);
    lived = q.told.filter(e => mine.events.includes(e.event));
  }
  if (quick) return end();

  // ---- 7. Ten years with it and without
  const { play, figures, broken, FATES } = await import('./packs/economy.mjs');
  head('Ten years of the game, with it and without');
  if (scenario) plain('This is the region of 1904 with the mod switched on. Its own is played further down');
  // Another region takes the longest, so it is begun at once and read at the end
  const region =
    scenario &&
    new Promise(done => {
      const c = spawn(process.execPath, [path.join(import.meta.dirname, 'packs', 'elsewhere.mjs'), dir, scenario]);
      let out = '';
      let err = '';
      c.stdout.on('data', d => (out += d));
      c.stderr.on('data', d => (err += d));
      c.on('close', code => done({ code, out, err }));
    });
  const with_ = [];
  const without = [];
  const plainG = load([base], { scenario: '1904' });
  const mod = load([base, p], { scenario: '1904' });
  for (const dice of [1, 2, 3]) {
    without.push(play(plainG, [], { dice }));
    with_.push(play(mod, [id], { dice }));
  }
  for (const q of new Set(with_.flatMap(q => q.wrong))) no(q);
  for (const [who, s] of Object.entries(with_[0].settled)) {
    if (!s) continue;
    if (!s.firm) {
      no(`${who} does not come: ${s.why}`);
      continue;
    }
    const F = with_.map(q => q.w.firms[who]);
    const last = f => f.books.slice(-12);
    const sum = (f, k) => last(f).reduce((a, b) => a + b[k], 0);
    const one = f =>
      `${f.open ? '' : `shut in month ${f.closed}, `}${Math.round(sum(f, 'out'))} tonnes and £${Math.round(sum(f, 'profit'))} in the last year`;
    const text = `${who} settles in ${with_[0].w.places[s.place].name}, ${s.why}, room for ${s.size} tonnes a month. Three games: ${F.map(one).join('; ')}`;
    if (F.every(f => !f.open))
      see(`${text}. It never lives. Is what it makes bought, and does a tonne leave anything? See the numbers above`);
    else ok(text);
  }
  const [X, Y] = [with_, without].map(L => L.map(q => figures(q.w)));
  const mean = L => L.reduce((a, b) => a + b, 0) / L.length;
  const num = x => (Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en-GB') : x.toFixed(Math.abs(x) >= 10 ? 1 : 2));
  const alike = with_.every((q, i) => JSON.stringify(q.w.econ.history) === JSON.stringify(without[i].w.econ.history));
  if (alike) ok('the game goes on exactly as it would without it');
  else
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
    see(`prices in the towns: ${moved.map(([g, d]) => `${g} ${d > 0 ? '+' : ''}${Math.round(d * 100)}%`).join(', ')}`);
  const gone = Y.flatMap((q, i) => q.open.filter(f => !X[i].open.includes(f)));
  const shut = gone.filter(f => gone.filter(x => x === f).length > 1); // once may be luck
  if (shut.length)
    see(
      `shut with it and open without: ${[...new Set(shut)].map(f => `${f} (in ${shut.filter(x => x === f).length} of 3 games)`).join(', ')}`,
    );
  const later = e => (e.timeline ?? 'history') !== 'history' || corners(e.years).from > 1904;
  for (const way of mine.trades.filter(way => !later(G.trades[way])))
    if (!Object.values(with_[0].settled).some(s => s?.firm?.way === way))
      see(
        `nobody has a ${way} on the first day, so it was not tried. Give one of your owners "works": { "trade": "${way.split(':').at(-1)}" }, unless only the player is to build it`,
      );
  const late = KINDS.flatMap(k =>
    mine[k]
      .filter(e => k !== 'events' && later(G[k][e]))
      .map(e => {
        const { timeline = 'history', years } = G[k][e];
        return `${e.split(':').at(-1)} (${timeline === 'history' ? years.from : timeline.split(':').at(-1)})`;
      }),
  );
  if (late.length) see(`the game that was played begins in 1904, so these were not in it: ${late.join(', ')}`);
  for (const k of mine.steps) {
    const { after, before, instead } = mod.steps[k];
    if (instead && instead !== 'hire') no(`${k} stands instead of ${instead}. Only hire can be replaced so far`);
    else if (!instead && after !== 'letters')
      see(
        `${k} belongs ${after ? `after ${after}` : `before ${before}`}. Here it ran at the end of the month: the others are not steps of their own yet`,
      );
  }
  for (const u of mine.land)
    if (!G.land[u].field) see(`${u} names no field, so nothing grew. Farmers choose among uses of land from step 4 on`);
  const ms = L => mean(L.map(q => q.ms));
  const spent = mean(with_.map(q => q.spent));
  (spent > 0.6 ? no : ok)(
    `a month takes ${ms(with_).toFixed(1)} ms with it, ${ms(without).toFixed(1)} without. Its own steps and events: ${spent.toFixed(2)} ms (0.3 each is the most)`,
  );

  for (const e of mine.events.filter(e => mod.events[e].does?.some(d => d.short))) {
    head(`Were ${e.split(':').at(-1)} to come in the third year, in the real economy`);
    const q = broken(mod, id, e);
    for (const x of q.wrong) no(x);
    for (const l of q.lines) plain(l);
  }

  // ---- Its own region
  if (region) {
    head(`Ten years of ${p.manifest.scenarios[scenario].name}`);
    const { code, out, err } = await region;
    if (code) no(`it could not be made or played: ${err.match(/^.*Error: .*$/m)?.[0] ?? err.slice(-300)}`);
    else {
      const q = JSON.parse(out.trim().split('\n').at(-1));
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
          `${f.name}, ${f.way.split(':').at(-1)}: ${f.open ? `${f.hands} hands, ${f.out} tonnes and £${f.profit} in the last year` : `shut in month ${f.closed}`}`,
        );
    }
  }

  // ---- 8. What it says and shows
  const w = with_[0].w;
  const { door } = await import('./packs/door.mjs');
  const undo = pour(mod, [id]);
  const g = door(w, mod);
  if (mine.events.length) {
    head('Events');
    const told = with_.flatMap((q, i) => q.told.map(e => ({ ...e, in: `game ${i + 1}` })));
    for (const fate of Object.keys(FATES).slice(1)) {
      const q = play(mod, [id], { fate, months: 72 });
      told.push(
        ...q.told.map(e => ({
          ...e,
          in: `a game in which ${fate === 'a long slump' ? 'trade is bad for years' : fate}`,
        })),
      );
      for (const x of q.wrong) no(`${x} (${fate})`);
    }
    for (const e of mine.events) {
      const E = mod.events[e];
      let L = told.filter(q => q.event === e);
      const quickly = !L.length || lived.some(q => q.event === e && q.on !== 'history');
      if (quickly) L = [...L, ...lived.filter(q => q.event === e)];
      if (!L.length) {
        see(
          `${e} was never told: not in three games of ten years, not when we cannot pay anybody, not in a long slump, nor in the years. Is when() ever true?`,
        );
        continue;
      }
      const f = L[0];
      const often = with_.map(q => q.told.filter(x => x.event === e).length);
      ok(
        f.in
          ? `${e}: told ${often.join(', ')} times in three games of ten years; first in month ${f.t} of ${f.in}`
          : `${e}: told only when the years were played quickly; first in the year ${Math.floor(f.year)} of ${f.on.split(':').at(-1)}`,
      );
      const v = mod.words.voices[E.from];
      const seen = new Set();
      for (const x of L) {
        if (seen.has(x.tells)) continue;
        seen.add(x.tells);
        if (/^\(/.test(x.text)) {
          no(
            `${e}: "${x.tells}" could not be said. The facts were ${JSON.stringify(x.facts)}, and the sentence is ${JSON.stringify(mod.words.say[x.tells] ?? 'missing')}`,
          );
          continue;
        }
        if (E.from) {
          if (v) plain([v.open, x.text, v.close, v.by].filter(Boolean).join(' / '));
          else see(`${e}: ${E.from} has no voice in words/en.json, so the letter has no greeting and no signature`);
          for (const q of words.letter(x.text)) see(`${e}: ${q}`);
        } else {
          plain(x.text);
          for (const q of words.news(x.text)) see(`${e}: ${q}`);
        }
      }
    }
  }
  const tells = mine.events.map(e => mod.events[e].tells);
  if (tells.every(x => typeof x === 'string') && !mine.steps.length && !mine.acts.length)
    for (const k of Object.keys(p.words?.en?.say || {}))
      if (!tells.includes(k) && !(k in (base.words.en?.say ?? {})))
        see(`words/en.json: say.${k} is never told by any event`);
  const voices = Object.keys(p.words?.en?.voices || {}).map(v => `${id}:${v}`);
  if (voices.length) {
    head('Letters');
    const { letters } = await import('./packs/letters.mjs');
    for (const v of voices) {
      const own = with_.flatMap(q => (q.w.trade?.letters || []).filter(l => l.to === v));
      if (mod.owners[v]?.works)
        plain(
          own.length
            ? `${v} wrote ${own.length} by himself or herself in three games. The first, in month ${own[0].t}: ${own[0].text.replaceAll('\n', ' / ')}`
            : `${v} never wrote by himself or herself in three games of ten years`,
        );
      for (const q of letters(mod, w, v)) {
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
    const { tryLayer, trySheet, tryAct } = await import('./packs/shown.mjs');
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
void SHAPES;
