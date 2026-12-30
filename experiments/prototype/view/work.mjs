// Everything heavy that isn't drawing, off the main thread: reading a place's bake, making the lighter copies of each model, and raising new buildings from the record.
import { readPack } from '../../buildings/town-data.mjs'; import { packMesh } from '../../buildings/gpu-worker.mjs'; import { TYPES } from '../../buildings/glsl.mjs'; import { pairs } from './pairs.mjs';
const LEAF = TYPES.indexOf('leaf'), ground = new Map(); // place -> height(x, y)

// A copy of a packed model without slivers thinner than w metres and with one leaf in `keep`, enlarged to cover for the rest.
// far: what is drawn from a distance. block: what hides the sky and what the cursor is tested against.
export const FAR = { w: .12, keep: 3 }, BLOCK = { w: .45, keep: 7 }, CROWN = { w: .18, keep: 6 }, CANOPY = { w: .5, keep: 9 };
export function slim(f, mats, { w, keep }) {
  const u = new Uint32Array(f.buffer, f.byteOffset, f.length), out = new Float32Array(f.length), v = new Uint32Array(out.buffer), grow = Math.sqrt(keep) * .95; let n = 0, leaves = 0;
  for (let i = 0; i < f.length; i += 15) {
    const leaf = mats[u[i + 4] * 12 + 3] === LEAF;
    if (leaf) { if (leaves++ % keep) continue; }
    else { const ax = f[i + 5] - f[i], ay = f[i + 6] - f[i + 1], az = f[i + 7] - f[i + 2], bx = f[i + 10] - f[i], by = f[i + 11] - f[i + 1], bz = f[i + 12] - f[i + 2], cx = bx - ax, cy = by - ay, cz = bz - az, nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; if (nx * nx + ny * ny + nz * nz < w * w * Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz)) continue; }
    for (let k = 0; k < 15; k++) v[n + k] = u[i + k];
    if (leaf) for (let a = 0; a < 3; a++) { const m = (f[i + a] + f[i + 5 + a] + f[i + 10 + a]) / 3; for (let k = 0; k < 15; k += 5) out[n + k + a] = m + (f[i + k + a] - m) * grow; }
    n += 15;
  }
  return out.slice(0, n);
}
const field = ({ GI, GR, F }) => { const at = (r, x, y) => { const nx = GI[r * 3], ny = GI[r * 3 + 1], c = GR[r * 4 + 2], u = Math.max(0, Math.min(nx - 1.001, (x - GR[r * 4]) / c)), v = Math.max(0, Math.min(ny - 1.001, (y - GR[r * 4 + 1]) / c)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = GI[r * 3 + 2] + j * nx + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + nx] * (1 - a) + F[k + nx + 1] * a) * b; }; return (x, y) => at(x > 2 && y > 2 && x < GI[0] - 2 && y < GI[1] - 2 ? 0 : 1, x, y); }; // as townData() does it

async function load({ place, url }, say) {
  const r = await fetch(url); if (!r.ok) throw Error(`${await r.text() || r.statusText}`); const whole = +r.headers.get('content-length'), A = new Uint8Array(whole || 0), rd = r.body.getReader(); let at = 0, B = A, told = 0;
  for (let c; !(c = await rd.read()).done;) { if (at + c.value.length > B.length) { const q = new Uint8Array(Math.max(B.length * 2, at + c.value.length)); q.set(B); B = q; } B.set(c.value, at); at += c.value.length; if (whole && at / whole > told + .05) say(told = at / whole); }
  const pack = B.length === at ? B.buffer : B.slice(0, at).buffer, { D, raw } = readPack(pack), G = D.ground, F = raw(G.F, Float32Array), end = G.GI[3] * G.GI[4] + G.GI[5]; ground.set(place, field({ GI: G.GI, GR: G.GR, F: F.slice(0, end) }));
  const light = m => { const f = raw(m.buf, Float32Array), a = raw(m.mats, Float32Array); return { far: slim(f, a, FAR), block: slim(f, a, BLOCK) }; };
  const buildings = D.buildings.map(light), plants = D.plants.map(m => {
    if (m.mid) return { far: raw(m.mid.buf, Float32Array).slice(), crown: raw(m.tiny.buf, Float32Array).slice(), canopy: raw(m.small.buf, Float32Array).slice(), few: /^(hedge|bracken)/.test(m.kind) ? null : pairs(raw(m.tiny.buf, Float32Array)) }; // the trees and bushes of greenery.mjs bring their own light versions; few is for the eye alone, their shadows keep the crown
    const a = raw(m.mats, Float32Array), low = raw(m.low.buf, Float32Array), some = v => v.length ? v : null, tree = m.hi[2] > 6 && m.n > 7500; // corners, not triangles
    return { far: light(m).far, crown: D.place && m.n > 750 && m.at[1] > 1600 ? some(slim(low, a, CROWN)) : null, canopy: tree ? some(slim(low, a, CANOPY)) : null }; }); // crown: for the wide view of a wooded place. canopy: for woods beyond it
 const uses = raw(G.M); let paving = 0; for (let i = 0; i < uses.length; i++) if (uses[i] >= 20 + paving) paving = uses[i] - 19; // how many kinds of paving the place knows
 return [{ pack, buildings, plants, paving }, [pack, ...buildings.flatMap(b => [b.far.buffer, b.block.buffer]), ...plants.flatMap(p => [p.far, p.crown, p.canopy, p.few].filter(Boolean).map(v => v.buffer))]];
}
let kit; const tools = () => kit ||= Promise.all([import('../raise.mjs'), import('../../buildings/land.mjs')]); // land.mjs opens files in Node only; the page's server leaves that import out
async function raise({ place, world, id }) {
  const [{ raise }, land] = await tools(), H = ground.get(place), b = world.buildings[id], p = world.plots[b.plot], o = world.places[place].at, poly = p.poly.map(([x, y]) => [x - o[0], y - o[1]]), r = raise(world, id), s = r.s;
  let F = p.floor; if (F == null) { const z = []; poly.forEach((a, i) => { if (p.street[i]) for (const t of [.1, .5, .9]) { const e = poly[(i + 1) % poly.length]; z.push(H(a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t)); } }); F = Math.max(z.reduce((a, v) => a + v, 0) / z.length, Math.max(...z) - .45); } // as town() picks one
  if (land.footing) s.foot = land.footing(s); land.settle(s, F, H, b.seed);
  // Where its smoke rises, in the place's own frame, moved as turn() in lots.mjs moves the model. z stays above the floor.
  const c = Math.cos(r.a), n = Math.sin(r.a), smoke = (s.info?.smoke || []).map(([u, v, z, much]) => [r.at[0] + c * u - n * v, r.at[1] + n * u + c * v, z, much]);
  const m = packMesh(s), f = new Float32Array(m.buf), far = slim(f, m.mats, FAR), block = slim(f, m.mats, BLOCK);
  return [{ buf: m.buf, n: m.n, mats: m.mats, lo: m.lo, hi: m.hi, F, far, block, foot: s.foot, slabs: (s.slabs || []).sort((a, b) => a.z - b.z), stand: r.stand, smoke }, [m.buf, m.mats.buffer, far.buffer, block.buffer]];
}
// A plot nobody has built on for years: brambles first, then elder and thorn. stage 1 to 3. Every bush stays where it was as more come.
async function wild({ place, poly, seed, stage }) {
  const [{ plant, KINDS }, { turnSeed }, { Scene, rng }] = await Promise.all([import('../../buildings/greenery.mjs'), import('../../buildings/leaf.mjs'), import('../../buildings/core.mjs')]), H = ground.get(place), s = new Scene(), r = rng(seed * 17 + 5), X = poly.map(p => p[0]), Y = poly.map(p => p[1]), [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)], within = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > y) !== (poly[j][1] > y) && x < (poly[j][0] - poly[i][0]) * (y - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; }, F = H((x0 + x1) / 2, (y0 + y1) / 2), mats = new Map(), n = Math.min(46, (x1 - x0) * (y1 - y0) / 8);
  for (let i = 0; i < n; i++) { const x = r.range(x0 + 1.4, x1 - 1.4), y = r.range(y0 + 1.4, y1 - 1.4), t = r(), when = r() * 2.7, k = t < .55 ? 'bramble' : t < .72 ? 'elder' : t < .9 ? 'hawthorn' : 'bracken', a = r() * 6.283, grow = stage - when; if (grow <= 0 || ![[-1, 0], [1, 0], [0, -1], [0, 1]].every(([u, v]) => within(x + u, y + v))) continue;
    const m = plant(k + i % KINDS[k].n)[1], q = Math.min(1.15, .62 + .32 * grow), c = Math.cos(a), d = Math.sin(a), z = H(x, y) - F - .05, at = o => [x + (c * m.pos[o] - d * m.pos[o + 1]) * q, y + (d * m.pos[o] + c * m.pos[o + 1]) * q, z + m.pos[o + 2] * q]; for (let j = 0; j < m.n; j++) { const M = m.mats[m.mat[j]], key = k + m.mat[j]; if (!mats.has(key)) mats.set(key, s.material({ ...M })); s.tri(at(j * 9), at(j * 9 + 3), at(j * 9 + 6), mats.get(key), m.seed[j] < 0 ? turnSeed(m.seed[j], c, d) : m.seed[j]); } }
  if (!s.n) return [null, []]; const { packMesh: pack } = await import('../../buildings/gpu-worker.mjs'), m = pack(s), f = new Float32Array(m.buf), far = slim(f, m.mats, FAR), block = slim(f, m.mats, BLOCK); return [{ buf: m.buf, n: m.n, mats: m.mats, lo: m.lo, hi: m.hi, F, far, block, foot: [], slabs: [], smoke: [] }, [m.buf, m.mats.buffer, far.buffer, block.buffer]];
}
if (typeof WorkerGlobalScope !== 'undefined') onmessage = async ({ data: q }) => {
  try { const [r, move] = await (q.k === 'load' ? load(q, part => postMessage({ n: q.n, part })) : q.k === 'wild' ? wild(q) : raise(q)); postMessage({ n: q.n, r }, move); } catch (e) { postMessage({ n: q.n, error: e.message, stack: e.stack }); }
};
// The page's side of it.
export function crew() {
  const w = new Worker(new URL('./work.mjs', import.meta.url), { type: 'module' }), wait = new Map(); let n = 0; w.onerror = e => { for (const q of wait.values()) q.no(Error('the building worker stopped: ' + (e.message || 'could not load'))); wait.clear(); };
  w.onmessage = ({ data: d }) => { const q = wait.get(d.n); if (!q) return; if (d.part !== undefined) return q.part?.(d.part); wait.delete(d.n); d.error ? q.no(Object.assign(Error(d.error), { stack: d.stack })) : q.yes(d.r); };
  return Object.assign((k, o, part) => new Promise((yes, no) => { wait.set(++n, { yes, no, part }); w.postMessage({ k, n, ...o }); }), { stop: () => w.terminate() });
}
