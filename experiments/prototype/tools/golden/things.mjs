// The small models: what stands in the streets and fields, hedges and walls, bridges, the weir, and all that moves
// (life/).
import { load } from '../../world/make.mjs';
import { packMesh } from '../../../buildings/gpu-worker.mjs';
import { THINGS, thing } from '../../kits/land-things.mjs';
import { line } from '../../kits/land-lines.mjs';
import { bridge, BRIDGE } from '../../kits/land-bridge.mjs';
import { raiseWeir } from '../../kits/works-weir.mjs';
import { KINDS, make } from '../../life/models.mjs';
import { planOf } from '../../kits/market-plan.mjs';
import * as G from '../../world/region.mjs';
import { sin } from '../../core/sums.mjs';
import { copy, hash, say, done } from './common.mjs';

const packed = s => {
  const m = packMesh(s);
  return `${s.n} triangles ${hash(new Uint8Array(m.buf), m.mats, m.lo, m.hi)}`;
};
const w = copy(await load(1));
for (const k of Object.keys(THINGS))
  for (let v = 0; v < THINGS[k][0]; v++)
    for (const lod of [0, 1]) say(`thing ${k} ${v} lod ${lod}`, packed(thing(k, v, { lod, month: 5 })));
const way = [
  [0, 0],
  [31, 4],
  [58, 19],
  [90, 22],
];
for (const kind of ['hedge', 'stone', 'brick', 'rails', 'pales', 'iron', 'wire', 'track'])
  for (const lod of [0, 1])
    for (const month of kind === 'hedge' ? [0, 4, 9] : [5]) {
      const r = line(null, kind, way, {
        h: (x, y) => sin(x / 20) + y / 40,
        seed: 5,
        lod,
        month,
        gaps: [[20, 24]],
        trees: 30,
      });
      say(`line ${kind} lod ${lod} month ${month}`, packed(r.s), hash([r.length, r.tris, r.trees]));
    }
for (const kind of BRIDGE)
  for (const lod of [0, 1])
    say(
      `bridge ${kind} lod ${lod}`,
      packed(
        bridge({
          kind,
          span: 18,
          width: 7,
          depth: 3,
          water: 3.2,
          bed: x => -4 + Math.abs(x) / 9,
          surface: 'gravel',
          walk: 1,
          rail: kind === 'iron',
          seed: 3,
          lod,
        }),
      ),
    );
for (const q of Object.values(w.things || {}))
  if (q.kind === 'weir') {
    const r = raiseWeir(w, q.id);
    say(`weir ${q.id}`, packed(r.s), hash([r.height, r.at, r.a, r.z]));
  }
for (const b of Object.values(w.buildings)) if (b.kit === 'market') say(`market's plan ${b.id}`, hash(planOf(w, b.id)));
const flat = x => {
  // a model of life/: whatever arrays and numbers it holds
  const out = [];
  const go = v => {
    if (ArrayBuffer.isView(v)) out.push(hash(v));
    else if (v && typeof v === 'object')
      for (const k of Object.keys(v).sort()) {
        out.push(k);
        go(v[k]);
      }
    else if (typeof v !== 'function') out.push(String(v));
  };
  go(x);
  return hash(out.join('|'));
};
for (const k of Object.keys(KINDS)) for (const level of [0, 1, 2]) say(`moving ${k} ${level}`, flat(make(k, level)));
const spots = Array.from({ length: 900 }, (_, i) => [300 + (i % 30) * 340, 200 + Math.floor(i / 30) * 270]);
say(
  'ground of the region',
  hash(Float64Array.from(spots.flatMap(([x, y]) => [G.height(x, y), +G.wet(x, y), +G.marsh(x, y), +G.woods(x, y)]))),
);
done();
