// Draws up a place for the live renderer: everything view/ needs, in one file. README.md says what is in it.
//   node world/bake.mjs all [seed]      every place, only what has changed since last time (add fresh to do them all
//   again)
//   node world/bake.mjs holm [seed] [region]     one place
// bake(world, place, { say, fresh, month, name }) -> the file. It works for a game under way as well as for a new
// region: only what stands now is drawn.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { scape, MARGIN, MONTH } from './scape.mjs';
import { packGround } from '../../buildings/ground-gl.mjs';
import { packMesh } from '../../buildings/gpu-worker.mjs';
import { Scene } from '../../buildings/core.mjs';
import { date, mark } from '../record.mjs';
import { nameOf } from './told.mjs';
const OUT = path.join(import.meta.dirname, '..', 'out'),
  HERE = path.join(import.meta.dirname, '..', '..');
// name: the seed, and for another region than the first its name as well (told.mjs)
export const fileFor = (name, place) => path.join(OUT, `bake-${name}-${place}.bin`);

// Every file of code a bake depends on: found by following the imports, so nothing has to be listed by hand. But for
// what comes with the kits and is never drawn: another price is no reason to draw the towns again
const UNSEEN = ['goods', 'land', 'trades', 'scenarios', 'regions/marrable', 'regions/marrable-large'].map(f =>
  path.join(HERE, 'prototype', 'packs', 'base-1904', f + '.mjs'),
);
const codeKeys = new Map();
export function code(from = [path.join(import.meta.dirname, 'scape.mjs'), import.meta.filename]) {
  const name = from.join();
  if (codeKeys.has(name)) return codeKeys.get(name);
  const seen = new Map(),
    go = f => {
      if (seen.has(f) || UNSEEN.includes(f) || !fs.existsSync(f)) return;
      const t = fs.readFileSync(f, 'utf8');
      seen.set(f, t);
      for (const m of t.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+\.mjs)['"]/g)) {
        const g = path.resolve(path.dirname(f), m[1]);
        if (
          path.relative(HERE, g).startsWith('buildings' + path.sep) ||
          path.relative(HERE, g).startsWith('prototype' + path.sep) ||
          path.relative(HERE, g).startsWith('planning' + path.sep)
        )
          go(g);
      }
    };
  for (const f of from) go(f);
  const h = crypto.createHash('sha1');
  for (const f of [...seen.keys()].sort())
    h.update(path.relative(HERE, f).replaceAll('\\', '/')).update(seen.get(f).replaceAll('\r\n', '\n'));
  const key = h.digest('hex');
  codeKeys.set(name, key);
  return key;
}
// What the picture of a place depends on in the record. People, money and owners are left out.
export function keyOf(w, id, month = MONTH) {
  const P = w.places[id],
    [ox, oy] = P.at,
    near = ps =>
      ps.some(
        ([x, y]) =>
          x > ox - MARGIN - 60 && y > oy - MARGIN - 60 && x < ox + P.W + MARGIN + 60 && y < oy + P.D + MARGIN + 60,
      ),
    live = o => Object.values(o || {}).filter(q => q.gone == null),
    here = o => live(o).filter(q => q.place === id);
  const plots = here(w.plots).map(p => [p.id, p.poly, p.street, p.floor, p.use, p.join, p.building]),
    buildings = here(w.buildings).map(b => [b.id, mark(b)]),
    { year } = date(w);
  return crypto
    .createHash('sha1')
    .update(
      JSON.stringify([
        code(),
        P,
        month,
        year,
        plots,
        buildings,
        here(w.streets),
        here(w.things),
        live(w.fields)
          .filter(f => near(f.poly))
          .map(f => [f.id, f.crop, f.poly]),
        Object.values(w.roads).map(r => [r.surface, r.wear, r.pts]),
      ]),
    )
    .digest('hex');
}

// The lighter copy of a plant that only blocks the sky: one leaf in five, larger.
const low = s => {
  const o = new Scene();
  o.mats = s.mats;
  let k = 0;
  for (let i = 0; i < s.n; i++) {
    let p = [0, 3, 6].map(q => [...s.pos.subarray(i * 9 + q, i * 9 + q + 3)]);
    if (s.mats[s.mat[i]].type === 'leaf') {
      if (k++ % 5) continue;
      const m = [0, 1, 2].map(j => (p[0][j] + p[1][j] + p[2][j]) / 3);
      p = p.map(q => q.map((v, j) => m[j] + (v - m[j]) * 2.1));
    }
    o.tri(...p, s.mat[i], s.seed[i]);
  }
  return o;
};

export async function bake(w, id, { say = () => {}, fresh = false, month = MONTH, name, stats = {} } = {}) {
  const file = name ? path.join(OUT, name) : fileFor(nameOf.world(w), id),
    note = file + '.json',
    key = keyOf(w, id, month);
  fs.mkdirSync(OUT, { recursive: true });
  if (!fresh && fs.existsSync(file))
    try {
      if (JSON.parse(fs.readFileSync(note, 'utf8')).key === key) {
        stats.kept = true;
        return file;
      }
    } catch {}
  // Meshes go straight to a file of their own as they are made, so a big place never has to fit in memory twice. The
  // head comes first in the finished file.
  const t0 = performance.now(),
    body = `${file}.${process.pid}.body`,
    out = fs.openSync(body, 'w');
  let size = 0;
  const blob = a => {
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
      o = size,
      pad = (4 - (b.length % 4)) % 4;
    for (let k = 0; k < b.length;) k += fs.writeSync(out, b, k, Math.min(b.length - k, 1 << 24));
    if (pad) fs.writeSync(out, Buffer.alloc(pad));
    size += b.length + pad;
    return [o, b.length];
  };
  const mesh = s => {
      const p = packMesh(s);
      return { n: p.n, lo: p.lo, hi: p.hi, buf: blob(new Uint8Array(p.buf)), mats: blob(p.mats) };
    },
    buildings = [];
  try {
    const T = scape(w, id, {
      month,
      say: t => say(`Drawing up ${w.places[id].name}: ${t}`),
      each: (b, s, F, smoke) => {
        if (s.n) buildings.push({ id: b.id, F, ...(smoke.length ? { smoke } : {}), ...mesh(s) });
      },
    });
    const houses = size;
    // no id: river water, weir and bridges belong to nobody
    for (const { s, F, kind, thing } of T.loose)
      if (s.n) buildings.push({ kind, ...(thing ? { thing } : {}), F, ...mesh(s) });
    const plants = T.plants.map(({ s, at, kind, mid, small, tiny, lump }) => ({
        ...(kind ? { kind } : {}),
        ...mesh(s),
        ...(mid ? { mid: mesh(mid), small: mesh(small), tiny: mesh(tiny) } : {}),
        low: mesh(lump || low(s)),
        at: blob(at),
      })),
      green = size - houses,
      { F, U, M, ...rest } = packGround(T.ground),
      ground = { ...rest, F: blob(F), U: blob(U), M: blob(M) };
    const head = Buffer.from(
        JSON.stringify({
          place: id,
          seed: w.seed,
          t: w.t,
          read: w.log.length,
          zoom: 5,
          turn: 0,
          mid: T.mid,
          buildings,
          plants,
          ground,
        }),
      ),
      len = Buffer.alloc(4);
    len.writeUInt32LE(head.length);
    fs.closeSync(out);
    const tmp = `${file}.${process.pid}.new`,
      f = fs.openSync(tmp, 'w'),
      b = fs.openSync(body, 'r'),
      chunk = Buffer.alloc(1 << 24);
    for (const p of [len, head, Buffer.alloc((4 - (head.length % 4)) % 4)]) if (p.length) fs.writeSync(f, p);
    for (let n; (n = fs.readSync(b, chunk, 0, chunk.length, null)) > 0;)
      for (let k = 0; k < n;) k += fs.writeSync(f, chunk, k, n - k);
    fs.closeSync(f);
    fs.closeSync(b);
    fs.rmSync(body);
    fs.renameSync(tmp, file);
    if (T.stats.rows)
      throw Error(`${id}: ${T.stats.rows} metres of ploughed rows under plots with buildings: see PLOT in scape.mjs`);
    Object.assign(stats, T.stats, {
      MB: Math.round(size / 1e6),
      housesMB: Math.round(houses / 1e6),
      plantsMB: Math.round(green / 1e6),
      groundMB: Math.round((size - houses - green) / 1e6),
      s: +((performance.now() - t0) / 1000).toFixed(1),
    });
    if (T.stats.failed.length)
      console.error(
        `${id}: ${T.stats.failed.length} buildings could not be drawn: ${T.stats.failed.slice(0, 5).join('; ')}`,
      );
    fs.writeFileSync(note, JSON.stringify({ key, at: new Date().toISOString(), ...stats }));
    return file;
  } catch (e) {
    try {
      fs.closeSync(out);
    } catch {}
    fs.rmSync(body, { force: true });
    throw e;
  }
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const [what = 'all', ...more] = process.argv.slice(2),
    fresh = more.includes('fresh'),
    seed = +(more.find(a => /^\d+$/.test(a)) || 1),
    region = more.find(a => a !== 'fresh' && !/^\d+$/.test(a)),
    { load } = await import('./make.mjs'),
    w = await load(seed, false, false, region);
  if (what === 'all') {
    // a process for each place, so its memory is handed back before the next
    let bad = 0;
    for (const id of Object.keys(w.places))
      bad += spawnSync(
        process.execPath,
        [import.meta.filename, id, String(seed), ...(region ? [region] : []), ...(fresh ? ['fresh'] : [])],
        { stdio: 'inherit' },
      ).status
        ? 1
        : 0;
    process.exit(bad ? 1 : 0);
  }
  if (!w.places[what]) {
    console.error(`no place called ${what}: all ${Object.keys(w.places).join(' ')}`);
    process.exit(1);
  }
  const stats = {},
    file = await bake(w, what, {
      fresh,
      stats,
      say: process.stdout.isTTY ? t => process.stdout.write(`\r${t.padEnd(60)}`) : undefined,
    });
  if (process.stdout.isTTY) process.stdout.write('\r');
  console.log(what, stats.kept ? 'has not changed' : JSON.stringify(stats), path.relative(process.cwd(), file));
  if (!stats.kept) console.log('  most memory', Math.round(process.resourceUsage().maxRSS / 1024), 'MB');
}
