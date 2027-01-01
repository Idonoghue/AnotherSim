// A saved game of every kind there has been, each made by the code of its time: sim/older.json.br, which
// sim/older-check.mjs opens with the code of today.
//   node tools/older-saves.mjs          makes them all again. They come out the same to the last byte
// When the world changes its shape, the last commit before goes in here with its number.
// Each is two and a half years with a player who builds, borrows, lays out a street, signs letters and declines some.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const KINDS = [
  // [what the save says or lacks, whose code made it, whose code then opened it, played on and saved it again]
  [1, '690c945'],
  [2, '4b299f0'],
  [3, 'b66b18c'],
  [4, '62dc0d5'],
  [5, '343af07'],
  [6, 'e86b2db'],
  [7, '53aee0b'],
  [7, '80066d7'], // with the departments, when Works had clerks
  [1, '690c945', 'e86b2db'], // it has some of both, and every step has to look at it
];
const PROTO = path.join(import.meta.dirname, '..'),
  ROOT = path.join(PROTO, '..', '..'),
  OUT = path.join(PROTO, 'out', 'older'),
  FILE = path.join(PROTO, 'sim', 'older.json.br');
const NEEDS = ['experiments/prototype', 'experiments/buildings', 'experiments/planning', 'docs/design/models'];

// In a process of its own, for it loads another game
if (process.argv[2] === 'play') {
  const [code, from, to] = process.argv.slice(3),
    at = f => import(pathToFileURL(path.join(code, 'experiments', 'prototype', f)).href),
    { load } = await at('world/make.mjs'),
    sim = await at('sim/index.mjs'),
    acts = await at('sim/acts.mjs'),
    O = await at('trade/offers.mjs'),
    P = await at('trade/gazette.mjs'),
    // From when there are departments: everybody is at work in them
    D = fs.existsSync(path.join(code, 'experiments', 'prototype', 'sim', 'departments')) && {
      ...(await at('sim/departments/index.mjs')),
      ...((await at('sim/departments/all.mjs')) && {}),
      ...(await at('core/door.mjs')),
    };
  const w = JSON.parse(from === '-' ? JSON.stringify(await load(1)) : fs.readFileSync(from, 'utf8'));
  if (from === '-') sim.start(w);
  else sim.ready(w);
  const US = 'administration',
    KITS = ['terrace', 'cottage', 'shop', 'villa', 'inn'],
    gift = much => {
      w.parties[US].cash += much;
      w.parties.outside.cash -= much;
    },
    due = w => {
      // as page/main.mjs puts them among the news
      for (const e of O.due(w) || [])
        w.econ.news.push({
          t: e.t,
          text: e.text,
          ...(e.letter ? { letter: e.letter } : {}),
          ...(e.bargain ? { bargain: e.bargain } : {}),
        });
    };
  for (let n = from === '-' ? 30 : 6; n > 0; n--) {
    const t = w.t;
    if (t === 1) acts.rates(w, { rate: 0.12 });
    if (t === 2) acts.borrow(w, { amount: 3000, months: 120 });
    if (t === 3) acts.relief(w, { place: 'marrable', hands: 10, months: 6 });
    if (D && t === 4) {
      for (const d of Object.values(D.office(w).of)) d.set = 'run';
      D.act(w, 'size', { dept: 'works', want: 9 });
      D.act(w, 'spend', { roads: 130 });
    }
    if (D && t === 20) D.act(w, 'road', { road: 'marrable-cray', mode: 'metalled' });
    if (t === 6) {
      gift(4000);
      acts.layOut(w, { place: 'marrable', homes: 8 });
    }
    if (t % 4 === 1) {
      gift(1500);
      const kit = KITS[(t >> 2) % 5],
        p = Object.values(w.plots).find(
          p => p.gone == null && !p.building && acts.quote(w, 'build', { plot: p.id, kit }).ok,
        );
      if (p) acts.build(w, { plot: p.id, kit });
    }
    for (const l of (w.trade?.letters || []).filter(l => l.state === 'open'))
      if (t % 3 === 0) O.send(w, { ...structuredClone(l.offer), from: l.id });
      else if (t % 3 === 1 && t > 12) O.decline(w, l.id);
    // What the page does when its notices are looked at
    if (P.unread) for (const e of P.unread(w).slice(0, 2)) P.seen(w, e);
    sim.month(w, { due });
  }
  fs.writeFileSync(to, JSON.stringify(w));
  process.exit();
}

const code = commit => {
  const dir = path.join(OUT, commit);
  if (!fs.existsSync(path.join(dir, 'experiments'))) {
    fs.mkdirSync(dir, { recursive: true });
    const tar = execFileSync('git', ['-C', ROOT, 'archive', commit, ...NEEDS], { maxBuffer: 2 ** 30 });
    const r = spawnSync('tar', ['-x', '-C', dir], { input: tar });
    if (r.status) throw Error(`${commit} can't be unpacked: ${r.stderr}`);
  }
  return dir;
};
const L = KINDS.map(([kind, by, on]) => {
  let from = '-';
  for (const commit of [by, on].filter(Boolean)) {
    const to = path.join(OUT, `${by}-${commit}.json`);
    execFileSync(process.execPath, [import.meta.filename, 'play', code(commit), from, to], { stdio: 'inherit' });
    from = to;
  }
  const text = fs.readFileSync(from, 'utf8');
  console.log(`kind ${kind}, made by ${by}${on ? ` and played on by ${on}` : ''}: month ${JSON.parse(text).t}`);
  return { kind, by, on, text };
});
const all = Buffer.from(JSON.stringify(L)),
  K = zlib.constants,
  how = { [K.BROTLI_PARAM_LGWIN]: K.BROTLI_MAX_WINDOW_BITS, [K.BROTLI_PARAM_SIZE_HINT]: all.length };
fs.writeFileSync(FILE, zlib.brotliCompressSync(all, { params: how }));
console.log(`${path.relative(PROTO, FILE)}: ${Math.round(fs.statSync(FILE).size / 1024)} kB`);
