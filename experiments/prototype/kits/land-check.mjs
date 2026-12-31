// Numbers for kits/land: triangles per metre, the whole region's field edges and railway in the light version, and
// whether the same asking gives the same triangles.   node kits/land-check.mjs
import * as L from './land.mjs';
import * as G from '../world/region.mjs';
import { Scene } from '../../buildings/core.mjs';
import { createHash } from 'node:crypto';
const sum = s =>
    createHash('md5')
      .update(Buffer.from(s.pos.buffer, 0, s.n * 36))
      .update(Buffer.from(s.mat.buffer, 0, s.n * 2))
      .update(Buffer.from(s.seed.buffer, 0, s.n * 4))
      .digest('hex')
      .slice(0, 8),
  p = [
    [0, 0],
    [90, 20],
    [150, 90],
    [300, 95],
  ],
  h = (x, y) => 3 * Math.sin(x / 40);
let bad = 0;
const same = (n, f) => {
  const a = f(),
    b = f();
  if (sum(a) !== sum(b)) {
    bad++;
    console.log('NOT REPEATABLE', n);
  }
  if (a.pos.subarray(0, a.n * 9).some(v => !Number.isFinite(v))) {
    bad++;
    console.log('NOT A NUMBER', n);
  }
  return a;
};
console.log('lines, triangles a metre, near / light');
for (const k in L.LINES)
  console.log(
    ' ',
    k.padEnd(7),
    [0, 1]
      .map(lod => {
        const s = same(k, () => L.line(null, k, p, { h, lod, seed: 3 }).s);
        return (s.n / L.lengthOf(p)).toFixed(1);
      })
      .join(' / '),
  );
console.log('things, triangles, near / light');
console.log(
  ' ',
  Object.keys(L.THINGS)
    .map(
      k =>
        k +
        ' ' +
        [0, 1]
          .map(lod =>
            Math.max(...Array.from({ length: L.THINGS[k][0] }, (_, v) => same(k, () => L.thing(k, v, { lod })).n)),
          )
          .join('/'),
    )
    .join(', '),
);
console.log('bridges, near / light');
for (const [kind, span] of [
  ['stone', 8],
  ['stone', 50],
  ['timber', 24],
  ['iron', 45],
])
  console.log(
    ' ',
    kind,
    span,
    'm',
    [0, 1].map(lod => same(kind, () => L.bridge({ kind, span, width: 7, lod })).n).join(' / '),
  );
const t = performance.now(),
  seen = new Set(),
  s = new Scene();
let m = 0;
for (const f of G.fields()) {
  const P = f.poly;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length],
      k = [a, b]
        .map(q => q.map(Math.round).join())
        .sort()
        .join();
    if (seen.has(k)) continue;
    seen.add(k);
    m += L.line(s, 'hedge', [a, b], { h: G.height, lod: 1, seed: i + 1 }).length;
  }
}
const edges = s.n,
  rail = L.line(s, 'track', G.RAIL, { h: G.height, lod: 1 });
console.log(
  `region: ${(m / 1000).toFixed(0)} km of field edge ${edges} triangles, ${(rail.length / 1000).toFixed(1)} km of railway ${rail.tris}; ${Math.round(performance.now() - t)} ms to make, ${((s.n * 60) / 1e6).toFixed(1)} MB packed`,
);
console.log(bad ? `${bad} faults` : 'no faults');
process.exit(bad ? 1 : 0);
