// One planned town, one view, one sun: through the baker, then through the live
// renderer. Both are measured against the tracer's picture stored in the pack.
// The checks undo the live renderer's shortcuts one at a time, so a difference
// can be put down to its cause. Pictures and timings never overlap.
import { Gpu } from './gpu.mjs';
import { LIGHT } from './light.mjs';
import { camera, dot, sunDir } from './camera.mjs';
import { townData } from './town-data.mjs';
import { Atlas, Baker } from './store.mjs';
import { Town } from './town-gl.mjs';
import { district, END, reach, sun as movingSun } from './orbit-gl.mjs';
import { loadTown } from './orbit-town.mjs';
import { classify, detail, difference, heat, measure } from './compare-metrics.mjs';

const q = new URLSearchParams(location.search), name = q.get('zoom') || 'close';
const post = (url, body) => fetch(url, { method: 'POST', body });
const say = s => post('/log', `  ${(performance.now() / 1000).toFixed(1)} s  ${s}`);
const round = v => +v.toFixed(2);
const spread = a => {
  const s = a.slice().sort((x, y) => x - y), at = k => round(s[Math.ceil(s.length * k) - 1]);
  return { median: at(.5), p95: at(.95), max: at(1) };
};
async function keep(kind, { w, h, data }) {
  const c = new OffscreenCanvas(w, h), solid = new Uint8ClampedArray(data);
  for (let i = 3; i < solid.length; i += 4) solid[i] = 255;
  c.getContext('2d').putImageData(new ImageData(solid, w, h), 0, 0);
  await post(`/file?name=compare-${name}-${kind}.webp`, await c.convertToBlob({ type: 'image/webp', quality: .95 }));
}

// Evenly spread over the pixel, like the baker's grid of samples.
const EVEN = Array.from({ length: 64 }, (_, i) => [(i * .7548776662 + .5) % 1 - .5, (i * .5698402910 + .5) % 1 - .5]);
// The tracer's ground is painted flat, so the checks leave the relief off too.
export const CHECKS = {
  flat: { checks: { relief: false } },
  noise: { checks: { relief: false, exactNoise: true } },
  seeds: { checks: { relief: false, fullSeed: true } },
  edges: { checks: { relief: false, converge: true }, jitter: EVEN },
  shadows: { checks: { relief: false }, shadow: 8192, stillSun: true },
  sky: { checks: { relief: false }, cell: 1 },
  all: { checks: { relief: false, exactNoise: true, fullSeed: true, converge: true }, jitter: EVEN, shadow: 8192, stillSun: true, cell: 1 },
};

function baked(g, bytes) {
  const { D, B, P, height, maps, trim } = townData(g, bytes), { view: v, zoom, turn } = D;
  const cam = camera(turn, zoom), town = new Town(g, { zoom, cam, sun: sunDir(turn), maps, height, trim, buildings: B, plants: P, org: { u: v.u0, v: v.v1 } });
  const atlas = new Atlas(g, { layers: Atlas.layers(v.w, v.h, town.S * cam.ppm) }), baker = new Baker(g, atlas), midT = dot(cam.fwd, D.mid);
  town.join(atlas, baker);
  const draw = () => atlas.draw(0, -v.h, v.w, v.h, midT, LIGHT.day);
  const load = () => {
    for (const id of [...town.have.keys()]) { atlas.drop(id); town.have.delete(id); }
    town.want = null;
    town.whole = true;
    town.look(0, -v.h, v.w, v.h, 0);
    baker.finish();
    draw();
    g.sync();
    town.whole = false;
  };
  const timed = f => { const t = performance.now(); f(); g.sync(); return performance.now() - t; };
  load(); // shaders and first uploads
  const bakeMs = [0, 1, 2].map(() => timed(load));
  const image = g.read(draw());
  const redraw = Array.from({ length: 40 }, () => timed(() => { atlas.last = ''; draw(); }));
  const tall = town.live.filter(b => town.away(b.box) < 0).sort((a, b) => b.hi[2] - b.lo[2] - a.hi[2] + a.lo[2])[0];
  const changeMs = timed(() => { baker.add(town.change(tall)); baker.finish(); draw(); });
  return { image, cost: { bakeMs: spread(bakeMs), changeMs: round(changeMs), redraw: spread(redraw), picturesMB: round(atlas.mb.used), pictures: town.have.size } };
}

async function run(g) {
  const bytes = await (await fetch('/land')).arrayBuffer();
  const length = new DataView(bytes).getUint32(0, true), D = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length)));
  if (!D.ref) throw Error('Pack this scene with REF=1');
  const { w, h } = D.view, { zoom, turn } = D, start = 4 + Math.ceil(length / 4) * 4;
  const ref = { w, h, data: new Uint8Array(bytes, start + D.ref[0], D.ref[1]) };
  const out = { name, gpu: g.name, w, h, zoom, turn, images: {}, cost: { frame: {} } };

  const B = baked(g, bytes);
  out.cost.baked = B.cost;
  out.cost.frame.baked = B.cost.redraw.median;
  say('baked');

  const radius = reach(camera(turn, zoom), w, h);
  let t = performance.now();
  const city = loadTown(g, bytes, radius);
  g.sync();
  out.cost.uploadMs = round(performance.now() - t);
  out.town = city.stats;
  const light = sunDir(turn), gl = g.gl;
  // district() keeps the ground width of a 1920 pixel view. These views keep the scale.
  const open = o => district(g, null, { w, h, zoom, scale: 1, town: () => city, sunAt: () => light, turnAt: () => turn, skyArea: o.cell && city.area, ...o });
  const settle = (scene, frames) => { let r; scene.reset(); for (let i = 0; i < frames; i++) r = scene.draw(i / 30, false); return r; };

  let scene = open({});
  const r = settle(scene, 47), before = g.read(r.output);
  const live = g.read(scene.draw(47 / 30, false).output), classes = classify(scene.kinds());
  out.cost.triangles = r.tris;
  out.cost.skyMB = scene.stats.skyMB;
  // A camera and sun that stand still should give a still picture.
  out.restless = { live: round(difference(live, before).mean), baked: 0 };
  scene.dispose();
  const images = { baked: B.image, live };
  say('live');

  // Reach the same view mid-turn, at the orbit's speed.
  const arrive = 45;
  t = performance.now();
  scene = open({ turnAt: t => turn + (t * 30 - arrive) * 4 / END / 30 });
  settle(scene, 1);
  g.sync();
  out.cost.liveSetupMs = round(performance.now() - t); // light and buffers, meshes already loaded
  images.turning = g.read(settle(scene, arrive + 1).output);
  scene.dispose();
  // What moving costs: camera and sun both change every frame.
  scene = open({ sunAt: movingSun, turnAt: t => turn + 4 * t / 5 });
  settle(scene, 20);
  scene.reset();
  const frames = [];
  for (let i = 0; i < 150; i++) {
    const t = performance.now();
    scene.draw(i / 30, false);
    g.sync();
    frames.push(performance.now() - t);
  }
  out.cost.live = spread(frames);
  out.cost.frame.live = out.cost.frame.turning = out.cost.live.median;
  scene.dispose();
  say('turning');

  // ASK=only=noise,sky runs just those checks.
  const only = q.get('only')?.split(',');
  for (const [k, o] of Object.entries(CHECKS)) {
    if (only && !only.includes(k)) continue;
    scene = open(o);
    images[k] = g.read(settle(scene, o.jitter ? 64 : 48).output);
    const ms = [];
    for (let i = 0; i < 20; i++) { const t = performance.now(); scene.draw(3 + i / 30, false); g.sync(); ms.push(performance.now() - t); }
    out.cost.frame[k] = spread(ms).median;
    scene.dispose();
    say(k);
  }
  say('measuring');
  const e = gl.getError();
  if (e) throw Error('GL error ' + e);

  for (const [k, i] of Object.entries(images)) out.images[k] = measure(i, ref, classes);
  out.direct = measure(live, B.image, classes);
  out.empty = Object.fromEntries(Object.entries(images).map(([k, i]) => [k, i.data.filter((v, j) => j % 4 === 3 && v < 128).length]));
  out.refDetail = round(detail(ref));
  await Promise.all([keep('tracer', ref), ...Object.entries(images).map(([k, i]) => keep(k, i)),
    ...['baked', 'live', 'all'].filter(k => images[k]).map(k => keep(k + '-diff', heat(images[k], ref)))]);
  say('saved');
  await post(`/file?name=compare-${name}.json`, JSON.stringify(out));
  return out;
}
try {
  const g = new Gpu(document.createElement('canvas')), c = await (await fetch('/bounce')).json();
  if (c.blk) { g.blk = c.blk; g.gnd = c.gnd; }
  await post('/done', JSON.stringify({ gpu: g.name, r: await run(g) }));
} catch (e) { await post('/done', JSON.stringify({ error: String(e.stack || e) })); }
