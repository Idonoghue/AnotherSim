// node orbit-pack.mjs [even number of blocks per side] [--unindexed]
// A large instanced city. Recombine two independently generated street fronts
// on each block. Only the twelve lots at the incident need fracture geometry.
import fs from 'node:fs';
import { Scene, rng } from './core.mjs';
import { city, RW } from './street.mjs';
import { make } from './kits.mjs';
import { turn } from './lots.mjs';
import { PX, PY, packMesh } from './gpu-worker.mjs';
import { windows, roofSpots, shatter, STAGES } from './fall.mjs';
import { indexMesh } from './debris.mjs';

const side = Number(process.argv.slice(2).find(a => a !== '--unindexed') || 40);
if (!Number.isInteger(side) || side < 16 || side % 2) throw Error('Use an even grid, at least 16 blocks across');
const models = [], blocks = [], sites = [], parts = [];
let length = 0, buildings = 0;
function blob(data) {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  if (bytes.length % 4) throw Error('Unaligned buffer');
  parts.push(bytes);
  length += bytes.length;
  return [length - bytes.length, bytes.length];
}
function mesh(scene, centres) {
  const { n, lo, hi, buf, mats } = packMesh(scene);
  const m = { n, lo, hi, mats: blob(mats) };
  if (centres || !process.argv.includes('--unindexed')) {
    const d = indexMesh(new Uint8Array(buf), centres);
    m.buf = blob(d.buf);
    if (centres) Object.assign(m, { ids: blob(d.ids), sites: blob(d.sites) });
    // 0xffff is reserved for primitive restart. Pad to align the next blob.
    if (!centres && d.buf.byteLength / 20 <= 65535) {
      const small = new Uint16Array(n + n % 2);
      small.set(d.index);
      m.short = true;
      m.index = blob(small);
    } else m.index = blob(d.index);
  } else m.buf = blob(new Uint8Array(buf));
  return models.push(m) - 1;
}
function lotScene(lot, dx = 0, dy = 0, damage) {
  const { kit, seed, state, w, d, x, y, r } = lot;
  const s = new Scene();
  s.leaves = 4;
  make(s, kit, seed, { ...state, ...damage }, w, d);
  return turn(s, [x + dx, y + dy], r * Math.PI / 2);
}
function template(seed, use) {
  const street = new Scene(), rows = [[], []];
  street.leaves = 4;
  city(street, seed, [[use]], { year: 1962, age: .25 }, (parent, kit, seed, state, w, d) => {
    const { x, y, r } = parent.t;
    const lot = { x, y, r, kit, seed, state, w, d };
    lot.mesh = mesh(lotScene(lot));
    rows[r / 2].push(lot);
  }, undefined, true);
  return { rows, street: mesh(street) };
}

const pool = (use, count, start) => Array.from({ length: count }, (_, i) => template(start + i, use));
const centre = [template(4, 'downtown'), template(45, 'downtown')];
const inner = pool('mixed', 18, 101), outer = pool('suburb', 6, 201);
const offices = pool('downtown', 10, 301), works = pool('industry', 4, 401);
for (let j = -side / 2; j < side / 2; j++) for (let i = -side / 2; i < side / 2; i++) {
  const x = i * PX + RW / 2 - PX / 2, y = j * PY + RW / 2;
  // Local seeds keep the incident and its surroundings identical at every grid size.
  const r = rng((i + 1024) * 7349 + (j + 1024) * 9151);
  const radius = Math.hypot(i, j + .5);
  const group = radius > 11 ? (r() < .25 ? works : outer)
    : radius < 2.5 || r() > .26 ? inner : offices;
  const core = i === 0 ? centre[-j] : undefined;
  const a = core || r.pick(group), b = core || r.pick(group);
  const block = { x, y, street: a.street, lots: [] };
  for (const lot of [...a.rows[0], ...b.rows[1]]) {
    const slot = { m: lot.mesh, building: lot.kit !== 'park' && lot.kit !== 'parking' };
    block.lots.push(slot);
    if (!slot.building) continue;
    buildings++;
    if (radius > 2) continue;
    const dir = lot.r ? -1 : 1, at = [x + lot.x + dir * lot.w / 2, y + lot.y + dir * lot.d / 2];
    sites.push({ at, x, y, slot, lot });
  }
  blocks.push(block);
}
const events = [];
sites.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
for (const { at, x, y, slot, lot } of sites) {
  const s = lotScene(lot, x, y);
  if (!s.foot.length) continue;
  const stages = STAGES.map(st => lotScene(lot, x, y, st));
  const f = shatter(stages[1]);
  slot.event = events.length;
  events.push({ kit: lot.kit, at, foot: s.foot, windows: windows(s), roof: roofSpots(s),
    stages: stages.map(m => mesh(m)), fall: mesh(f.scene, f.centres) });
  console.log(lot.kit, at.map(Math.round), f.scene.n, 'falling triangles');
  if (events.length === 12) break;
}
if (events.length !== 12) throw Error('Missing event lots');

const header = Buffer.from(JSON.stringify({ side, blocks, buildings, models, events, mid: [0, 0, 21] }));
const size = Buffer.alloc(4);
size.writeUInt32LE(header.length);
fs.mkdirSync('out', { recursive: true });
const fd = fs.openSync('out/orbit.bin', 'w');
try {
  for (const part of [size, header, Buffer.alloc(-header.length & 3), ...parts]) fs.writeFileSync(fd, part);
} finally { fs.closeSync(fd); }
console.log({ blocks: blocks.length, buildings, meshes: models.length, packMB: Math.round(fs.statSync('out/orbit.bin').size / 1e6) });
