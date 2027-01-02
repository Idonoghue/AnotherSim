// Does every kit's drawing do what its card says, and does a game without a picture load no drawing?
//   node tools/cards-check.mjs            all
//   node tools/cards-check.mjs look       and what was measured, kit by kit
// THE CARD (packs/base-1904/kits.mjs) is all that the rules know of a kit. Nothing ties a drawing to it but this: every
// kit is built in every style, at its least, usual and greatest size, and measured.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { Scene } from '../../buildings/core.mjs';
import { BOARD } from '../../buildings/facing.mjs';
import { RANK, STREET, srgb } from '../../buildings/shade.mjs';
import { G } from '../core/game.mjs';
import { load } from '../core/packs.mjs';
import { kindOf } from '../core/looks.mjs';
import { homesIn } from '../core/room.mjs';
import { HEX } from '../kits/homes-parts.mjs';
import { ADDED, make } from '../kits/index.mjs';
import { LETTERS } from '../kits/signs.mjs';
import { dress } from './packs/dress.mjs';
import { read } from './packs/read.mjs';
import { imports, partOf } from './parts.mjs';

const PROTO = path.join(import.meta.dirname, '..'),
  look = process.argv[2] === 'look';
let bad = 0;
const ok = (what, right, more = '') => {
    if (!right) bad++;
    console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
  },
  same = (a, b) => [...a].sort().join() === [...b].sort().join(),
  f1 = x => x.toFixed(1);

// A building of that size on a plot of its own. Nothing is pushed back into the plot (chart), so that one which is
// built
// too wide can be seen
const box = (W, D) => [
  [0, 0],
  [W, 0],
  [W, D],
  [0, D],
];
function build(kit, style, W, D, { seed = 3, ...st } = {}) {
  const s = new Scene(),
    poly = box(W, D);
  s.info = {};
  const on = ADDED[kit].poly
      ? { site: { poly, street: [1, 0, 0, 0], at: [0, 0], a: 0, seed }, outline: poly.map(p => [...p]) }
      : {},
    height = make(
      s,
      kit,
      seed,
      { style, built: 1890, year: 1890, stands: 14, age: 0.2, chart: 1, bend: () => {}, raw: 1, ...on, ...st },
      W,
      D,
    );
  return { s, height };
}
const corners = ({ s }, f) => {
    for (let i = 0; i < s.n; i++)
      for (let k = i * 9; k < i * 9 + 9; k += 3) f(s.pos[k], s.pos[k + 1], s.pos[k + 2], s.mats[s.mat[i]], i);
  },
  reach = q => {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    corners(q, (x, y, z, m) => {
      if (GROWS.includes(m.type)) return;
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    });
    return b;
  };
// What grows may hang over a fence, and comes and goes with the year
const GROWS = ['leaf', 'bark', 'grass'];
// Triangles that may come later than a card says: a chimney pot, a step
const FEW = 24;
// Front doors: painted in one of the door colours, as high as a hand, in the front half of the plot. So many heaps of
// them
const DOORS = new Set(HEX.door.map(h => srgb(h).join())),
  doors = ({ s }, D) => {
    const X = [];
    for (let i = 0; i < s.n; i++) {
      const p = s.pos.subarray(i * 9, i * 9 + 9),
        m = s.mats[s.mat[i]];
      if (Math.min(p[2], p[5], p[8]) > 1.2 || Math.max(p[2], p[5], p[8]) < 1 || p[1] > D * 0.5) continue;
      if (DOORS.has([...m.c].join())) X.push((p[0] + p[3] + p[6]) / 3);
    }
    X.sort((a, b) => a - b);
    return X.filter((x, i) => !i || x - X[i - 1] > 1.1).length;
  };

console.log('Every kit as its card has it');
{
  const cards = Object.keys(G.kits).filter(k => !k.includes(':'));
  ok('a card for each drawing and a drawing for each card', same(cards, Object.keys(ADDED)), cards.length);
  const off = cards.filter(k => !same(Object.keys(G.kits[k].styles), Object.keys(ADDED[k].styles)));
  ok('the same styles on both sides', !off.length, off.join(', '));
  const wrong = { throws: [], over: [], short: [], homes: [], shops: [], settles: [] },
    tardy = new Set(),
    seen = {};
  let n = 0;
  for (const kit of cards) {
    const c = G.kits[kit],
      [W0, D0] = c.size,
      [least, most] = c.stretch ?? [0.75, 1.25],
      q = (seen[kit] = { over: 0, wide: 1, deep: 1 });
    for (const style of Object.keys(c.styles)) {
      const { front = 0, deep = 0 } = c.styles[style],
        sizes = [least, 1, most].map(k => [Math.max(front, W0 * k), Math.max(deep, D0 * k)]);
      for (const [W, D] of [...sizes, [sizes[0][0], sizes[2][1]], [sizes[2][0], sizes[0][1]]])
        for (const seed of [3, 8]) {
          const at = `${kit} ${style} ${f1(W)} x ${f1(D)} m, seed ${seed}`;
          n++;
          let m;
          try {
            m = build(kit, style, W, D, { seed });
          } catch (e) {
            wrong.throws.push(`${at}: ${e.message}`);
            continue;
          }
          // It stays on its plot, eaves and steps apart, and makes use of it
          const [x0, y0, x1, y1] = reach(m),
            over = Math.max(-x0, -y0, x1 - W, y1 - D),
            wide = (Math.min(W, x1) - Math.max(0, x0)) / W,
            long = (Math.min(D, y1) - Math.max(0, y0)) / D;
          if (!(m.height > 0) || over > 0.75) wrong.over.push(`${at}: ${f1(over)} m over the edge`);
          if (wide < 0.7 || long < 0.6)
            wrong.short.push(`${at}: it takes up ${Math.round(wide * 100)} x ${Math.round(long * 100)} hundredths`);
          q.over = Math.max(q.over, over);
          q.wide = Math.min(q.wide, wide);
          q.deep = Math.min(q.deep, long);
          // As many front doors as homes. What is one home may have a second door, and a row has one to each
          const homes = homesIn(kit, W);
          if (c.for === 'home' && homes) {
            const d = doors(m, D);
            if (c.homes.each ? d !== homes : !d) wrong.homes.push(`${at}: ${d} front doors, ${homes} homes`);
          }
        }
      // Once it has settled, a third later for the slowest people (keen in kits/years.mjs), nothing more is put up
      // there.
      // Before that not everything was there
      if (c.settles != null)
        for (const seed of [3, 8]) {
          const [W, D] = sizes[1],
            at = k => build(kit, style, W, D, { seed, settled: c.settles * k, stands: 99 }),
            // what stands there, triangle by triangle, with what grows or without it
            all = ({ s }, grows) => {
              const L = new Set();
              for (let i = 0; i < s.n; i++)
                if (grows || !GROWS.includes(s.mats[s.mat[i]].type))
                  L.add(Array.from(s.pos.subarray(i * 9, i * 9 + 9), v => Math.round(v * 100)).join());
              return L;
            },
            old = at(1.36),
            then = all(old),
            late = [...all(at(8))].filter(t => !then.has(t)).length,
            soon = all(at(0.25), true);
          if (late > FEW) wrong.settles.push(`${kit} ${style}: ${late} triangles are put up after ${c.settles} years`);
          else if (late) tardy.add(kit);
          if ([...all(old, true)].some(t => !soon.has(t))) q.gathers = true;
        }
    }
    if (c.settles && !q.gathers) wrong.settles.push(`${kit}: all is there long before`);
    if (c.kinds)
      for (const look of Object.keys(c.kinds)) {
        const { info } = build(kit, Object.keys(c.styles)[0], W0, D0, { made: { whole: {}, front: { look } } }).s;
        if (info.trade !== look) wrong.shops.push(`${kit}: a ${look} is drawn as a ${info.trade}`);
      }
    // Where nobody has a works of their own it is what its card and its seed say, and the rules go by the same
    if (c.kinds)
      for (let seed = 1; seed < 40; seed++) {
        const { info } = build(kit, Object.keys(c.styles)[0], W0, D0, { seed }).s,
          kind = kindOf({ kit, seed });
        if (info.trade !== kind) wrong.shops.push(`seed ${seed}: a ${kind} is drawn as a ${info.trade}`);
      }
  }
  const few = L => `${L.length}. ${L.slice(0, 4).join('; ')}`;
  ok(`${n} buildings, and each can be drawn`, !wrong.throws.length, wrong.throws.length ? few(wrong.throws) : '');
  ok('none stands over the edge of its plot', !wrong.over.length, wrong.over.length ? few(wrong.over) : '');
  ok('and none is lost on it', !wrong.short.length, wrong.short.length ? few(wrong.short) : '');
  ok('a door for each home', !wrong.homes.length, wrong.homes.length ? few(wrong.homes) : '');
  ok('every shop on the card can be drawn', !wrong.shops.length, wrong.shops.slice(0, 4).join('; '));
  ok(
    'each has settled when its card says so',
    !wrong.settles.length,
    wrong.settles.length
      ? few(wrong.settles)
      : tardy.size && `but for a few small pieces where people are slow: ${[...tardy].join(', ')}`,
  );
  if (look)
    for (const [k, q] of Object.entries(seen))
      console.log(
        `        ${k.padEnd(10)}over by ${f1(q.over)} m at most, ${f1(q.wide * 100)} % wide and ${f1(q.deep * 100)} % deep at least`,
      );
  // The rails in the station's yard are where the land lays the line
  const [W, D] = G.kits.station.size,
    line = [];
  corners(build('station', Object.keys(G.kits.station.styles)[0], W, D), (x, y, z, m) => {
    if (z > 0.1 && z < 0.5 && m.type === 'plain' && y > D / 2 && (x < 0.5 || x > W - 0.5)) line.push(y);
  });
  const rails = G.kits.station.rails.map(r => line.filter(y => Math.abs(y - (D - r)) < 1).length);
  ok('the rails lie where its card says', rails.every(Boolean), `${rails.join(' and ')} corners of them`);
}

console.log('\nSigns and surfaces');
{
  const S = Object.entries(G.signs).filter(([id]) => !id.includes(':')),
    kinds = [...Object.keys(G.kits), ...Object.keys(G.kits.shop.kinds)],
    off = S.filter(
      ([, e]) => !e.for.every(k => kinds.includes(k)) || e.lines.some(l => [...l].some(c => !LETTERS.includes(c))),
    );
  ok(
    'every sign is for something, and has its letters',
    !off.length && S.length <= BOARD.most,
    off.map(q => q[0]).join(', '),
  );
  const wrong = Object.keys(STREET).filter((id, i) => {
    const { look } = G.surfaces[id] ?? {},
      m = STREET[id];
    return !(
      look?.pattern === m.type &&
      srgb(parseInt(look.colour.slice(1), 16)).every((v, k) => Math.abs(v - m.c[k]) < 1e-6) &&
      (look.ruts ?? 0) === (m.rut ?? 0) &&
      look.rank === RANK[i]
    );
  });
  ok(
    'a surface looks in the shader as it does on its card',
    !wrong.length && same(Object.keys(STREET), Object.keys(G.surfaces)),
    wrong.join(', '),
  );
}

console.log('\nA mod with a card and no drawing');
{
  const shed = { size: [14, 12], for: 'works', styles: { tarred: { numbers: { wall: 'wood' } }, brick: {} } },
    base = await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true }),
    mod = {
      manifest: {
        id: 'plainly',
        name: 'Plainly',
        version: '1.0.0',
        needs: { base: '1' },
        kits: { shed, hut: { like: 'shed' } },
      },
      scripts: {},
      words: {},
      dir: 'plainly',
    },
    L = load([base, mod]),
    told = L.told.filter(q => q.pack === 'plainly');
  ok(
    'is played with, and told of in one line',
    told.length === 1 && told[0].kind === 'plain' && L.packs.length === 2,
    told.map(q => q.text).join(' | '),
  );
  const undo = dress(L);
  try {
    const plain = L.plain['plainly:shed'],
      [a, b, ours] = [
        ['plainly:shed', 'tarred'],
        ['plainly:hut', 'brick'],
        [plain, Object.keys(G.kits[plain].styles)[0]],
      ].map(([k, style]) => {
        const s = new Scene();
        s.info = {};
        make(s, k, 3, { style, built: 1890, year: 1890, stands: 14, age: 0.2 }, 24, 20);
        return s.n;
      });
    ok(
      'it stands in the picture as one of ours',
      a > 1000 && [a, b].every(n => Math.abs(n - ours) < ours * 0.05),
      `${plain}, ${a}, ${b} and ${ours} triangles`,
    );
    ok('and its card is its own', L.kits['plainly:shed'].size.join() === '14,12' && homesIn('plainly:shed', 14) === 0);
  } finally {
    undo();
  }
}

console.log('\nA game without a picture');
{
  // By what the files say: everything that these load, and what that loads
  const { pairs } = imports(path.join(PROTO, '..', '..')),
    next = Map.groupBy(pairs, p => p[0]),
    draws = f => ['models', 'picture'].includes(partOf(f)) || (/^kits\//.test(f) && partOf(f) !== 'plans'),
    PLAY = [
      ...['tools/unattended.mjs', 'tools/replay.mjs', 'tools/replay-check.mjs', 'tools/clock-check.mjs'],
      ...['tools/offices-check.mjs', 'sim/check.mjs', 'sim/builders-check.mjs', 'sim/settling-check.mjs'],
      ...['sim/players.mjs', 'sim/older-check.mjs', 'trade/check.mjs', 'packs/base-1904/index.mjs'],
      ...['check', 'finance-check', 'planning-check', 'staff-check', 'traits-check', 'works-check'].map(
        f => `sim/departments/${f}.mjs`,
      ),
    ],
    off = PLAY.flatMap(from => {
      const way = new Map([[from, null]]),
        queue = [from];
      while (queue.length) {
        const f = queue.shift();
        for (const [, to] of next.get(f) ?? []) if (!way.has(to)) queue.push((way.set(to, f), to));
      }
      const hit = [...way.keys()].find(draws);
      if (!hit) return [];
      const L = [];
      for (let f = hit; f; f = way.get(f)) L.unshift(f);
      return [L.join(' > ')];
    });
  ok(
    `none of ${PLAY.length} tools and checks that only play asks for a drawing`,
    !off.length,
    off.slice(0, 3).join('; '),
  );
  // And by what is really loaded, for a year of it
  const spy = `import { registerHooks } from 'node:module';
    const L = new Set();
    registerHooks({ load(url, c, next) { if (url.startsWith('file:')) L.add(url); return next(url, c); } });
    process.on('exit', () => console.error('LOADED' + JSON.stringify([...L])));`,
    run = spawnSync(
      process.execPath,
      [
        '--import',
        'data:text/javascript,' + encodeURIComponent(spy),
        'tools/unattended.mjs',
        '--one',
        '--seeds',
        '1',
        '--years',
        '1',
      ],
      { cwd: PROTO, encoding: 'utf8', maxBuffer: 1e8 },
    ),
    got = JSON.parse(run.stderr.match(/LOADED(.*)/)?.[1] ?? '[]').map(u => path.relative(PROTO, new URL(u).pathname)),
    drawn = got.filter(draws);
  ok(
    'a year unattended loads none',
    got.length > 50 && !drawn.length,
    drawn.slice(0, 5).join(', ') || `${got.length} files`,
  );
}
console.log(bad ? `\n${bad} WRONG` : '\nAll good');
process.exit(bad ? 1 : 0);
