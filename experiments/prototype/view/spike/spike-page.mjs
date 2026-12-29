import { Gpu } from './gpu.mjs'; import { district, reach } from './orbit-gl.mjs'; import { loadTown } from './orbit-town.mjs'; import { camera, sunDir } from './camera.mjs'; import { packMesh } from './gpu-worker.mjs'; import { make } from './kits.mjs'; import { Scene } from './core.mjs';
const q = new URLSearchParams(location.search), post = (u, b) => fetch(u, { method: 'POST', body: b }), say = s => post('/log', s), r1 = v => +v.toFixed(1);
const dist = a => { const s = a.slice().sort((x, y) => x - y), p = k => r1(s[Math.min(s.length - 1, Math.floor(s.length * k))]); return { median: p(.5), p95: p(.95), max: p(1) }; };
const save = async (g, n, o) => { const i = g.read(o); await post(`/save?name=${n}&w=${i.w}&h=${i.h}`, i.data); };
async function run(g) {
  const bytes = await (await fetch('/land')).arrayBuffer(), out = {}, light = sunDir(0), Z = (q.get('zooms') || '5,4').split(',').map(Number), sizes = (q.get('sizes') || '1280x720,1920x1080').split(',').map(s => s.split('x').map(Number));
  const rmax = +(q.get('rmax') || 1e9), big = Math.min(rmax, Math.max(...Z.map(z => reach(camera(0, z), ...sizes.at(-1)))));
  let t = performance.now(); const city = loadTown(g, bytes, big); g.sync(); out.loadMs = r1(performance.now() - t); out.town = city.stats;
  const timed = f => { const t = performance.now(); f(); g.sync(); return r1(performance.now() - t); };
  for (const z of Z) for (const [w, h] of sizes) {
    const tag = `z${z}-${w}x${h}`; t = performance.now();
    const cell = z === 5 ? 2 : z === 4 ? 3.5 : z === 3 ? 6 : 10, sc = district(g, null, { w, h, zoom: z, scale: 1, cell, town: () => city, sunAt: t => light, turnAt: t => t < 100 ? 0 : (t - 100) * .05 }); sc.reset(); for (let i = 0; i < 20; i++) sc.draw(i / 30, false); g.sync();
    const o = out[tag] = { setupMs: r1(performance.now() - t), radius: sc.radius, skyMB: sc.stats.skyMB };
    let r; const still = [], turn = []; for (let i = 0; i < 40; i++) { const t = performance.now(); r = sc.draw(1 + i / 30, false); g.sync(); still.push(performance.now() - t); }
    if (w === sizes[0][0]) await save(g, 'spike-' + (q.get('tag') || '') + z, r.output);
    for (let i = 0; i < 60; i++) { const t = performance.now(); r = sc.draw(100 + i / 30, false); g.sync(); turn.push(performance.now() - t); }
    Object.assign(o, { still: dist(still), turning: dist(turn), trianglesM: r1(r.tris / 1e6), buildings: r.buildings });
    // What must be redone when the view slides past the edge of its light and ground maps
    o.recentre = { sky: timed(() => { const v = sc.redoSky(); g.free(v.t, v.k); }), ground: timed(() => { const m = sc.redoRelief(); if (m) g.free(m.coverT, m.heightT); }), sun: timed(() => sc.shadows.reset()) };
    say(tag + ' ' + JSON.stringify(o));
    if (q.get('edit') && z === Z[0] && w === sizes[0][0]) out.edit = await edit(g, city, sc, w, h);
    sc.dispose();
  }
  return out;
}
async function edit(g, city, sc, w, h) {
  const gl = g.gl, sky = sc.sky, c = sc.cell, mid = city.mid; let n = 0; const draw = () => sc.draw(2 + n++ / 30, false), E = { frames: [] };
  // houses nearest the middle of the view
  const H = city.casters.filter(m => m.house).map(m => ({ m, d: Math.hypot(m.house.mid[0] - mid[0], m.house.mid[1] - mid[1]) })).sort((a, b) => a.d - b.d).slice(0, 6).map(x => x.m), low = city.blockers.filter(m => !m.house && !m.indexed);
  const P = low.map(m => ({ m, at: m.sources })); const nearPlants = (m2, R) => low.flatMap(m => { const a = m.spots, o = []; for (let i = 0; i < a.length; i += 4) if (Math.hypot(a[i] - m2[0], a[i + 1] - m2[1]) < R * .5) o.push(a[i], a[i + 1], a[i + 2], a[i + 3]); if (!o.length) return []; const c = g.copies(m, new Float32Array(o)); temp.push(c); return [c]; }), temp = [];
  const patchSky = b => { // redo the stored sky light in a box round one building
    const o = sky.lo, pad = 14, lo = [], hi = []; for (const k of [0, 1]) { lo[k] = o[k] + c + c * Math.max(0, Math.floor((b.lo[k] - pad - o[k] - c) / c)); hi[k] = Math.max(lo[k] + 2 * c, b.hi[k] + pad); } lo[2] = o[2] + c; hi[2] = lo[2] + sky.sz[2] - 3 * c;
    const m2 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (b.lo[2] + b.hi[2]) / 2], R = 90, near = B => Math.hypot(Math.max(B.lo[0] - m2[0], m2[0] - B.hi[0], 0), Math.max(B.lo[1] - m2[1], m2[1] - B.hi[1], 0)) < R;
    const list = [...city.blockers.filter(m => m.house && near({ lo: m.house.lo, hi: m.house.hi })), ...city.land.filter(l => near(l.box)).map(l => l.m), ...nearPlants(m2, R)];
    const v = g.bakeVolume(list, lo, hi, c, { size: 512, mid: m2, R }), at = lo.map((x, k) => Math.round((x - c - o[k]) / c)), dim = v.sz.map(x => Math.round(x / c)), full = sky.sz.map(x => Math.round(x / c));
    const copy = (from, to) => { for (let z = 1; z < dim[2] - 1 && z + at[2] < full[2]; z++) { const f = g.fbo([from], null, z); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, to.tex); gl.copyTexSubImage3D(gl.TEXTURE_3D, 0, at[0] + 1, at[1] + 1, z + at[2], 1, 1, Math.min(dim[0] - 2, full[0] - at[0] - 1), Math.min(dim[1] - 2, full[1] - at[1] - 1)); gl.deleteFramebuffer(f); } }; copy(v.t, sky.t); copy(v.k, sky.k); g.free(v.t, v.k);
  };
  await save(g, 'spike-edit-before', draw().output); E.costs = [];
  const hold = H.map(m => ({ ...m.house, buf: city.raw(m.house.buf), mats: city.raw(m.house.mats, Float32Array) }));
  for (const [i, m] of H.entries()) { const t = performance.now(); city.take(m); sc.shadows.recast(); patchSky(m.house); draw(); g.sync(); E.costs.push({ what: 'remove', ms: r1(performance.now() - t) }); }
  for (let i = 0; i < 45; i++) draw(); await save(g, 'spike-edit-gone', draw().output);
  for (const [i, m] of hold.entries()) { const t = performance.now(); const a = city.put(m, m.F); a.house = m; sc.shadows.recast(); const u = performance.now(); g.sync(); const u2 = performance.now(); patchSky(m); g.sync(); const s = performance.now(); draw(); g.sync(); E.costs.push({ what: 'add', tris: m.n / 3, uploadMs: r1(u2 - t), skyMs: r1(s - u2), frameMs: r1(performance.now() - s), ms: r1(performance.now() - t) }); }
  for (let i = 0; i < 45; i++) draw(); await save(g, 'spike-edit-back', draw().output);
  const err = gl.getError(); if (err) E.glError = err;
  // Making a building from nothing in the browser
  E.make = {}; for (const [kit, W, D] of [['house', 14, 24], ['rowhouses', 25, 24], ['shops', 17, 22], ['factory', 44, 34]]) { const a = []; let tris = 0; for (let i = 0; i < 24; i++) { const t = performance.now(), s = new Scene(); s.leaves = 4; make(s, kit, i + 40, { year: 1904, built: 1885 + i % 18, age: .3 }, W, D); packMesh(s); a.push(performance.now() - t); tris += s.n; } E.make[kit] = { ...dist(a.slice(4)), tris: Math.round(tris / 24) }; }
  return E;
}
try { const g = new Gpu(document.createElement('canvas')), c = await (await fetch('/bounce')).json(); if (c.blk) { g.blk = c.blk; g.gnd = c.gnd; } await post('/done', JSON.stringify({ gpu: g.name, r: await run(g) })); } catch (e) { await post('/done', JSON.stringify({ error: String(e.stack || e) })); }
