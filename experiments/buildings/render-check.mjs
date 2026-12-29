// node --test render-check.mjs. No DOM, graphics driver or packed city needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { townData } from './town-data.mjs';
import { Town } from './town-gl.mjs';
import { Atlas, Baker, TILE } from './store.mjs';
import { camera, sunDir } from './camera.mjs';
import { compactDebris, indexDebris, indexMesh, scheduleDebris, updateDebris } from './debris.mjs';
import { intersects, layout } from './orbit-city.mjs';
import { BURN, damageStage, END, splitWork, sun } from './orbit-gl.mjs';
import { viewMat } from './gpu.mjs';
import { Blaze } from './blaze.mjs';
import { Scene, rng } from './core.mjs';

const building = (x, y, size = 9) => ({
  at: [x, y], lo: [x - size, y - size, 0], hi: [x + size, y + size, 20],
  m: { n: 3 }, p: { n: 3 },
});
const town = (buildings, zoom = 5, turn = 0, plants = []) =>
  new Town({ copies: (_, a) => a }, { zoom, buildings, plants, cam: camera(turn, zoom),
    sun: sunDir(turn), height: () => 0, org: { u: 0, v: 0 } });
const residents = t => {
  t.look(-512, -512, 1024, 1024, 0);
  for (const { id } of t.missing(t.rect)) t.have.set(id, 2);
};
const tiles = jobs => {
  const out = new Set();
  for (const { box: [x, y, X, Y], pic } of jobs)
    for (let i = x; i < X; i++) for (let j = y; j < Y; j++) {
      const key = [pic.id, i, j].join('/');
      assert(!out.has(key), 'duplicate dirty tile ' + key);
      out.add(key);
    }
  return out;
};

test('indexed queries agree with exhaustive selection, including negative coordinates and disabled lots', () => {
  const r = rng(43);
  for (const zoom of [1, 2, 3, 4, 5]) for (let turn = 0; turn < 4; turn++) {
    const B = Array.from({ length: 300 }, () => building(r.range(-500, 500), r.range(-500, 500), r.range(2, 75)));
    const t = town(B, zoom, turn);
    B[1].on = false;
    for (const b of B.slice(0, 10)) {
      const expect = B.filter(q => q !== b && q.on && [0, 1].every(i => q.lo[i] - b.hi[i] < 120 && b.lo[i] - q.hi[i] < 120));
      assert.deepEqual(t.around(b, 120), expect);
    }
    if (t.near) {
      const want = B.filter(b => b.on && b.box[0] * TILE < 600 && b.box[2] * TILE > -350 &&
        b.box[1] * TILE < 80 && b.box[3] * TILE > -150).map(b => b.id);
      assert.deepEqual(t.missing([-350, -150, 600, 80]).filter(j => j.id.startsWith('b')).map(j => j.id), want);
    } else {
      const c = t.cell(-1, 0);
      assert.deepEqual(t.own(c), B.filter(b => b.on && b.cell === c.id));
    }
  }
});

test('plants retain model and instance order, with half-open boundaries', () => {
  const at = new Float32Array([0, 0, 3, 4, -32, -32, 5, 6, 32, 0, 7, 8, 0, 32, 9, 10]);
  const t = town([], 5, 0, [{ at }, { at: at.slice(0, 4) }]);
  assert.deepEqual(t.sets('low', -32, -32, 32, 32), [at.slice(0, 8), at.slice(0, 4)]);
});

test('a district update covers every individually dirty tile once at all five zooms', () => {
  for (let zoom = 1; zoom <= 5; zoom++) {
    const B = [building(0, 0), building(10, -12), building(21, 4), building(-30, -25)];
    const t = town(B, zoom);
    residents(t);
    const separate = B.map(b => tiles(t.change(b)));
    const combined = tiles(t.changes(B));
    for (const set of separate) for (const tile of set) assert(combined.has(tile), tile);
    assert(combined.size < separate.reduce((n, s) => n + s.size, 0));
    B[0].on = false;
    assert(!t.change(B[0]).some(j => j.pic.id === B[0].id));
  }
});

test('split pictures share preparation and light maps, wait for all masks and publish together', () => {
  const events = [], atlas = {
    *keep(s, pic) { yield ['wait', 0]; yield ['store', 1]; return { pic }; },
    commit(r) { events.push(r.pic.id); }, drop(id) { events.push('-' + id); },
  };
  const baker = new Baker({
    gl: { getExtension: () => null },
    *bakeSteps(L, v, cam, sun, o) { events.push(o.reuse ? 'reuse' : 'light'); yield ['mesh', 1]; },
  }, atlas);
  const picture = id => ({ pic: { id }, *prep() { events.push('prep'); return { done() { events.push('free'); } }; } });
  const a = picture('a'), b = picture('b');
  const c = baker.add([a, a, b], ['old']);
  c.hold = true;
  baker.finish();
  assert.deepEqual(events, ['prep', 'light', 'reuse', 'free', 'prep', 'light', 'free']);
  assert(c.ready && !c.done);
  baker.release(c);
  assert(c.done);
  assert.deepEqual(events.slice(-4), ['a', 'a', 'b', '-old']);
});

test('indexed debris reconstructs every corner including seed, material and piece boundaries', () => {
  const data = new Uint32Array(12 * 5), centres = new Float32Array(12 * 3);
  for (let i = 0; i < 12; i++) {
    data.set([i % 3, 2, 3, 4, 5], i * 5);
    centres.set([0, 1, i < 9 ? 2 : 3], i * 3);
  }
  data[6 * 5 + 3]++;
  data[7 * 5 + 4]++;
  const d = indexDebris(new Uint8Array(data.buffer), centres), vertices = new Uint32Array(d.buf.buffer);
  assert.equal(d.sites.length, 6);
  assert.equal(d.ids.length, 8);
  const fixed = indexMesh(new Uint8Array(data.buffer));
  // The last triangle can share positions with the first for static geometry.
  assert.equal(fixed.buf.byteLength, 5 * 20);
  const compact = new Uint32Array(fixed.buf.buffer);
  d.index.forEach((v, i) => {
    const j = fixed.index[i] * 5;
    assert.deepEqual(compact.slice(j, j + 5), data.slice(i * 5, i * 5 + 5));
    assert.deepEqual(vertices.slice(v * 5, v * 5 + 5), data.slice(i * 5, i * 5 + 5));
    assert.deepEqual(d.sites.slice(d.ids[v] * 3, d.ids[v] * 3 + 3), centres.slice(i * 3, i * 3 + 3));
  });
});

const fallList = (count, pieces = 4) => {
  const index = new Uint32Array(count * 3);
  const ids = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i++) {
    index[i] = i;
    ids[i] = Math.floor(i / 3) % pieces;
  }
  return { m: { n: index.length, pieces, source: { index, ids } }, live: index.length, t: 0 };
};

test('debris keeps complete triangles in order and accepts strided GPU lifetimes', () => {
  const f = fallList(7);
  scheduleDebris(f, new Float32Array([99,0,0,0, 2,0,0,0, 1,0,0,0, 0,0,0,0, NaN,0,0,0]), 1);
  const out = new Uint32Array(f.live), take = t => out.slice(0, compactDebris(f.m.source, f.plan.until, t, out));
  assert.deepEqual(take(1), f.m.source.index);
  assert.deepEqual([...take(1.1)], [0,1,2, 6,7,8, 9,10,11, 12,13,14, 18,19,20]);
  assert.deepEqual([...take(3)], [6,7,8, 9,10,11, 18,19,20]);
  assert.equal(f.plan.last, Infinity);
});

test('index work is bounded across events, never removes a live shard and ends without another upload', () => {
  const falls = [fallList(250000), fallList(63000), fallList(1100)];
  const deadlines = new Float32Array([1,0,0,0, 3,0,0,0, 2,0,0,0, 1,0,0,0]);
  for (const f of falls) scheduleDebris(f, deadlines, 0);
  let scratch;
  for (let frame = 0; frame < 177; frame++) {
    let scanned = 0;
    for (const f of falls) f.t = frame / 60;
    scratch = updateDebris(falls, scratch, (f, part, buffer) => {
      scanned += part.n;
      let written = 0;
      const { ids } = f.m.source;
      for (let i = part.first; i < part.first + part.n; i++) {
        if (f.plan.until[ids[i]] > f.t && buffer[written++] !== i)
          assert.fail('missing live index or changed draw order');
      }
      assert.equal(written, part.live);
    });
    assert.ok(scanned <= 2 * 49152 * 3);
    for (const f of falls) {
      if (f.plan.parts) assert.equal(f.live, f.plan.parts.reduce((n, p) => n + p.live, 0));
      if (frame === 115) assert.equal(f.live, f.m.n / 2);
      if (frame === 176) assert.equal(f.live, f.m.n / 4);
    }
  }
  for (const f of falls) { f.plan.next = 4; f.t = 3.01; }
  updateDebris(falls, scratch, () => assert.fail('uploaded an empty mesh'));
  for (const f of falls) assert.equal(f.live, 0);
});

test('two simultaneous falls can share source indices without sharing their retirement state', () => {
  const a = fallList(24, 2), b = { ...a };
  scheduleDebris(a, new Float32Array([1,0,0,0, 4,0,0,0]), 0);
  scheduleDebris(b, new Float32Array([3,0,0,0, 2,0,0,0]), 0);
  a.t = b.t = 1.5;
  updateDebris([a,b], null, f => assert.equal(f, a));
  assert.equal(a.live, 36);
  assert.equal(b.live, 72);
  assert.equal(b.m.source.index[5], 5);
  assert.equal(b.plan.parts, undefined);
});

test('rotating camera bounds agree with projecting all eight corners', () => {
  const r = rng(24);
  for (const zoom of [4, 5]) for (let k = 0; k < 240; k++) {
    const cam = camera(k / 60, zoom);
    const M = viewMat(cam, { w: 1920, h: 1080, u0: -960 / cam.ppm, v1: 540 / cam.ppm }, [0,0,0]);
    const lo = [r.range(-380,380), r.range(-380,380), -1], hi = lo.map(n => n + r.range(8,90));
    const corners = Array.from({ length: 8 }, (_, i) => lo.map((a, j) => i & (1 << j) ? hi[j] : a));
    const visible = [0, 1].every(axis => {
      const a = corners.map(p => p.reduce((v, c, j) => v + c * M[4*j + axis], M[12 + axis]));
      return Math.min(...a) <= 1.001 && Math.max(...a) >= -1.001;
    });
    assert.equal(intersects({ lo, hi }, M), visible);
  }
});

test('static shadows exclude the twelve moving lots but include nearby offscreen towers', () => {
  const model = z => ({ n: 6, lo: [0,0,0], hi: [4,4,z] });
  const incident = Array.from({ length: 12 }, (_, event) => ({ m: 1, building: true, event }));
  const tower = { m: 2, building: true }, shed = { m: 1, building: true };
  const blocks = [
    { x: 0, y: 0, street: 0, lots: incident },
    { x: 150, y: 0, street: 0, lots: [tower, shed] },
    { x: -500, y: 0, street: 0, lots: [tower] },
  ];
  const D = { models: [model(1), model(4), model(80)], blocks, events: incident };
  const { groups, targets, count } = layout(D, 100);
  assert.equal(targets.length, 12);
  assert.equal(count, 1);
  assert.equal(groups.has(1), false);
  assert.equal(groups.get(2)[0].lo[0], 150);
  incident[11].event = 10;
  assert.throws(() => layout(D, 100), /twelve/);
});

test('a shadow cycle covers every instance exactly once as the sun moves', () => {
  const meshes = Array.from({ length: 87 }, (_, i) => ({ n: (i + 1) * 3, count: i % 6 + 1 }));
  const parts = splitWork(meshes, 10);
  const all = parts.flatMap(v => v.items);
  assert.equal(all.length, meshes.length);
  assert.deepEqual(new Set(all), new Set(meshes));
  assert.equal(parts.reduce((n, g) => n + g.tris, 0), meshes.reduce((n, m) => n + m.count * m.n / 3, 0));
  for (let i = 0; i <= END; i++) {
    assert.ok(Math.abs(Math.hypot(...sun(i)) - 1) < 1e-12);
    assert.ok(sun(i)[2] > Math.sin(40 * Math.PI / 180));
    assert.ok(sun(i + 1)[2] > sun(i)[2]);
  }
});

test('all lots start falling at the same instant, then reveal rubble at their own impact time', () => {
  for (const hit of [.5, 1, 2, 3]) {
    assert.equal(damageStage(0, hit), 'intact');
    assert.equal(damageStage(BURN * .75, hit), 'damaged');
    assert.equal(damageStage(BURN - .01, hit), 'open');
    assert.equal(damageStage(BURN, hit), 'debris');
    assert.equal(damageStage(BURN + hit, hit), 'rubble');
  }
});

test('growing small scenes retains material, position, seed and bend pins', () => {
  const s = new Scene().bendable();
  s.hold(2, 3);
  for (let i = 0; i < 9000; i++) s.tri([i, 0, 0], [1, 2, 3], [4, 5, 6], i, i * 2);
  for (const i of [0, 2047, 2048, 4096, 8999]) {
    assert.equal(s.pos[i * 9], i);
    assert.equal(s.mat[i], i);
    assert.equal(s.seed[i], i * 2);
    assert.equal(s.piv[i], 1);
  }
});

test('two fires hold future states until their shared transition and reveal both heaps after impact', () => {
  const B = [building(0, 0), building(22, 0)], t = town(B);
  residents(t);
  const e = (b, x) => ({ b, base: 0, windows: [], roof: [[x, 2, 19]],
    foot: [[[x, 0], [x + 5, 0], [x + 5, 5], [x, 5]]],
    stages: [0, 1, 2].map(stage => ({ stage, p: { stage } })) });
  const fx = { cam: t.cam, add() {}, lightFires() {}, turn(s, same, fn) { this.swap = fn; }, drop() { this.drops++; }, drops: 0 };
  const heaps = [], atlas = { pics: new Map(B.map(b => [b.id, { tiles: new Set([1]) }])),
    lift() { return {}; }, drop() {}, commit(h) { heaps.push(h.pic.id); } };
  const baker = { add(jobs) { return { ready: { out: jobs } }; }, release(c) { c.done = true; } };
  const z = new Blaze(fx, t, atlas, baker, B[0], e(0, 0), { base: 0, others: [e(1, 22)] });
  for (let i = 0; i < 620; i++) {
    z.step(1 / 30);
    if (z.t < 2) for (const b of B) assert.equal(b.burn, undefined);
    if (z.rubble && z.falling === undefined) for (const b of B) assert.notEqual(b.m.stage, 2);
    fx.swap?.();
    fx.swap = null;
  }
  assert.equal(fx.drops, 2);
  assert(z.collapseAt >= 17 && z.collapseAt < 17.04);
  assert.deepEqual(new Set(heaps), new Set(['b0', 'b1']));
  for (const b of B) assert.equal(b.m.stage, 2);
});

test('a material batch shares lighting by part and releases only the requested stage', () => {
  const committed = [], lights = [];
  const atlas = {
    *keep(s, pic) { yield ['store', 1]; return { pic }; },
    commit(r) { committed.push(r.variant); },
  };
  const baker = new Baker({
    gl: { getExtension: () => null },
    *bakeSteps(L, v, cam, sun, o) {
      assert.deepEqual(L[0].burn, [v, lights.length % 3]);
      lights.push([o.reuse, o.sameLight]);
      yield ['mesh', 1];
    },
  }, atlas);
  const piece = { pic: { id: 'a' }, *prep() { return { L0: [{}], done() {} }; } };
  const jobs = [1, 2].flatMap(view => [0, 1, 2].map(variant => ({ ...piece, view, variant, burn: [view, variant] })));
  const c = baker.add(jobs);
  c.hold = true;
  baker.finish();
  assert.deepEqual(lights, [[false, false], [true, true], [true, true], [true, false], [true, true], [true, true]]);
  for (const stage of [0, 1, 2]) {
    assert(!c.done);
    baker.release(c, stage);
    assert.deepEqual(committed, [stage, stage]);
    committed.length = 0;
  }
  assert(c.done);
});

test('still frames invalidate on light, viewport, atlas, live draws and writes to the shared target', () => {
  const gl = new Proxy({}, { get: () => () => {} });
  const g = { gl, postVersion: 0, target: () => ({}), light: () => ({}), use() {}, post() { return ++this.postVersion; } };
  const atlas = Object.assign(Object.create(Atlas.prototype), { g, version: 0, clock: 0, pics: new Map(), out: {} });
  const L = { sun: [1, 1, 1], sky: [1, 1, 1] };
  const draw = (x = 0, live) => atlas.draw(x, 0, 60, 60, 0, L, live);
  assert.equal(draw(), draw());
  L.sky[0] = 0;
  assert.equal(draw(), 2);
  assert.equal(draw(1), 3);
  atlas.version++;
  assert.equal(draw(1), 4);
  assert.equal(draw(1, { over() {} }), 5);
  assert.equal(draw(1), 6);
  g.post();
  assert.equal(draw(1), 8);
});

test('mesh uploads are lazy, retained through a recipe and evicted in last-use order', () => {
  const D = {
    buildings: [0, 1, 2].map(id => ({ id, F: id, lo: [0, 0, 0], hi: [1, 1, 1], buf: [0, 20], mats: [0, 4] })),
    plants: [], ground: { F: [0, 4], U: [0, 4], M: [0, 4] },
  };
  const header = new TextEncoder().encode(JSON.stringify(D)), A = new ArrayBuffer(4 + Math.ceil(header.length / 4) * 4 + 20);
  new DataView(A).setUint32(0, header.length, true);
  new Uint8Array(A, 4).set(header);
  const dropped = [], g = {
    gl: { deleteVertexArray() {}, deleteBuffer() {} }, groundMaps() {},
    uploadPacked: m => ({ ...m, bytes: m.buf.length }), copies: m => ({ ...m }),
    drop: m => dropped.push(m.id),
  };
  const { B, stats, trim } = townData(g, A, 80);
  assert.equal(stats.uploads, 0);
  const a = B[0].m, b = B[1].m;
  assert.equal(B[0].m, a);
  assert.equal(B[2].m.hi[2], 3);
  assert.deepEqual(dropped, []);
  trim();
  assert.deepEqual(dropped, [1]);
  assert.equal(stats.bytes, 80);
  assert.notEqual(B[1].m, b);
  assert.equal(stats.uploads, 4);
});
