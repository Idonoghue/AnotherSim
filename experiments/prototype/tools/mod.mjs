// The one command for whoever writes a mod, agent or person. No browser, no graphics card, nothing to read but what it
// says. Run it from experiments/prototype or from the top folder.
//   node tools/mod.mjs check mods/cider       everything a program can see of a mod, in under a minute. Exit 1 if
//                                             something is wrong. `quick` leaves out the ten years. With two or
//                                             more mods it plays them together. --from 1912 --years 15 begins
//                                             the games in that year and plays so many
//   node tools/mod.mjs list                   what there is to look up: goods, trades, kits, facts, tools, tables...
//   node tools/mod.mjs show trades/brewery    one entry in full, as it would stand in pack.json
//   node tools/mod.mjs years mods/great-break 1912 1940      only the years, with its timelines branching off in these
//   node tools/mod.mjs picture mods/cider press [file.png]      a kit beside a cottage, a surface beside others, or
//                                             an event's letter as it is read
//
//   ok      it was looked at and is right
//   WRONG   it has to be mended: which file, line and field, what was found, what was expected
//   LOOK    a program can't say. Look, and decide
import './packs/present.mjs';
import fs from 'node:fs';
import path from 'node:path';

const PROTO = path.join(import.meta.dirname, '..');
const [what = '', ...rest] = process.argv.slice(2);
const { read } = await import('./packs/read.mjs');
const { load } = await import('../core/packs.mjs');
const { KINDS, meant } = await import('../core/shapes.mjs');
const base = await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true });
if (base.faults.length) {
  console.log(`The base game's own pack can't be read, so nothing can be said about a mod. It isn't the mod's fault:`);
  for (const q of base.faults) console.log(`  packs/base-1904/${q.file}: ${q.found}`);
  process.exit(2);
}
const folder = d => [d, path.join(PROTO, d), path.join(PROTO, 'mods', d)].find(f => fs.existsSync(f)) ?? d;

const flag = name => {
  const i = rest.indexOf(`--${name}`);
  if (i < 0) return undefined;
  if (!(+rest[i + 1] > 0)) {
    console.log(`--${name} wants a number: --${name} ${name === 'from' ? 1912 : 15}`);
    process.exit(2);
  }
  return +rest[i + 1];
};
for (const a of rest.filter(a => /^--/.test(a) && !['--from', '--years'].includes(a))) {
  console.log(`There is no ${a}. ${meant(a, ['--from', '--years'])}`);
  process.exit(2);
}

if (what === 'check')
  await (
    await import('./packs/check.mjs')
  ).check(
    [...new Set(rest.filter((a, i) => a !== 'quick' && !/^--/.test(a) && !/^--/.test(rest[i - 1] ?? '')).map(folder))],
    {
      base,
      quick: rest.includes('quick'),
      from: flag('from'),
      years: flag('years'),
      folder: id => rest.find(a => path.basename(a) === id) ?? `mods/${id}`,
    },
  );
else if (what === 'list')
  await (await import('./packs/list.mjs')).list(rest[0], rest.slice(1).join(' '), load([base], { scenario: '1904' }));
else if (what === 'show') await show(rest.join(' '));
else if (what === 'years') await years(folder(rest[0] ?? ''), rest.slice(1).map(Number));
else if (what === 'picture') await draw(folder(rest[0]), rest[1], rest[2]);
else {
  console.log(
    fs
      .readFileSync(import.meta.filename, 'utf8')
      .split('\n')
      .filter((l, i) => i < 18 && l.startsWith('//'))
      .map(l => l.slice(3))
      .join('\n'),
  );
  process.exit(what ? 2 : 0);
}

async function show(at) {
  const { asMod } = await import('./packs/letters.mjs');
  const G = load([base], { scenario: '1904' });
  const [kind, ...name] = at.split('/');
  const id = name.join('/').replace(/^base:/, '');
  const own = G.scenarios['1904'];
  const all = {
    ...Object.fromEntries(KINDS.map(k => [k, G[k]])),
    // These two stand in the scenario and in the words
    owners: { ...own.owners, ...G.owners },
    voices: G.words.voices,
    say: G.words.say,
    places: G.regions[own.region].places,
  };
  if (!all[kind]) return console.log(`There is no "${kind}". ${meant(kind, Object.keys(all))}`);
  if (all[kind][id] === undefined) return console.log(`${kind} has no "${id}". ${meant(id, Object.keys(all[kind]))}`);
  if (kind === 'voices')
    return console.log(
      `${JSON.stringify({ voices: { [id]: asMod(all.voices[id], G.words.facts) } }, null, 2)}\n\nAs a mod would write it, without the lines that need code. What each list is for: list reasons`,
    );
  console.log(JSON.stringify({ [id]: all[kind][id] }, (_, v) => (typeof v === 'function' ? 'code' : v), 2));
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

async function draw(dir, what, file) {
  const p = await read(dir);
  const G = load([base, p]);
  for (const q of G.told.filter(q => q.kind !== 'note')) console.log(`WRONG ${q.text}`);
  const find = kind => [`${p.manifest.id}:${what}`, what].find(k => G[kind][k]);
  const [kit, surface] = [find('kits'), find('surfaces')];
  const sentence = G.words.say[what] ?? G.words.say[G.events[find('events')]?.tells];
  if (!kit && !surface) {
    if (sentence) return letter(G, p, what);
    const all = ['kits', 'surfaces', 'events']
      .flatMap(k => Object.keys(G[k]))
      .concat(Object.keys(p.words?.en?.say || {}));
    return console.log(`There is no kit, surface or sentence "${what}". ${meant(what ?? '', all)}`);
  }
  const id = kit ?? surface;
  const { pour } = await import('./packs/pour.mjs');
  const { picture, street } = await import('./packs/kits.mjs');
  const to = path.resolve(file ?? path.join(PROTO, 'out', `${id.replace(':', '-')}.png`));
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (!kit) {
    const row = await street(G, id, to);
    return console.log(
      `${to}\nFrom left to right: ${row.join(', ')}. Each with its footways and kerbs, and new: ruts, puddles and grass are added in the game.`,
    );
  }
  const undo = pour(G, [p.manifest.id], { all: true });
  const { measure, styles } = await picture(G, id, to);
  undo();
  console.log(
    `${to}\nIn front: at work, from behind, and a ${measure} of ours as the measure. Below: at its largest, at its smallest and idle${styles > 1 ? ', both in its last style' : ''}, in bad repair.`,
  );
}

// A sentence as the reader has it before them, a letter with all that belongs to one
async function letter(G, p, what) {
  const { fill } = await import('../core/words.mjs');
  const { invented } = await import('./packs/check.mjs');
  const full = Object.keys(G.events).find(k => k === what || k === `${p.manifest.id}:${what}`);
  const by =
    full ??
    Object.keys(G.events).find(k => G.events[k].tells === what || String(G.events[k].tells).includes(`'${what}'`));
  const e = G.events[by] ?? {};
  const keys = G.words.say[what] ? [what] : [e.tells];
  const v = G.words.voices[e.from];
  const name = id => G.regions.marrable.places[id]?.name ?? id;
  for (const k of keys)
    for (const x of [G.words.say[k]].flat()) {
      const text = fill(x.say ?? x, invented(x.say ?? x), G.words.formats, name);
      console.log(`\n${[v?.open, text, v?.close, v?.by].filter(Boolean).join('\n\n')}`);
    }
  console.log('\nThe facts are made up. In the game the page breaks the lines.');
}
