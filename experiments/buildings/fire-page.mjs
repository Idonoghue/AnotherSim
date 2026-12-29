// A building in the baked town burns, falls and smoulders. Pictures, frame times or a film. The fire itself: blaze.mjs. How it is drawn: fx-gl.mjs.
import { townData } from './town-data.mjs'; import { camera, sunDir, dot } from './camera.mjs'; import { LIGHT } from './light.mjs'; import { Gpu } from './gpu.mjs'; import { Atlas, Baker } from './store.mjs'; import { Town } from './town-gl.mjs'; import { Fx } from './fx-gl.mjs'; import { Blaze } from './blaze.mjs'; import { film } from './film.mjs';
const q = new URLSearchParams(location.search), post = (p, b) => fetch(p, { method: 'POST', body: b }), save = (n, i) => post(`/save?name=${n}&w=${i.w}&h=${i.h}`, i.data), r1 = x => +x.toFixed(x < 10 ? 2 : 1), med = a => a.slice().sort((x, y) => x - y)[a.length >> 1] || 0, frame = () => new Promise(requestAnimationFrame), say = m => post('/log', m);
async function fire(g) { say('gpu ready ' + r1(performance.now()));
  const A = await (await fetch('/land')).arrayBuffer();
  const { D, B, P, maps, height, trim, stats, event } = townData(g, A);
  if (!D.event || D.zoom < 4) throw new Error('Fire needs a zoom 4 or 5 pack with EVENT set');
  const all = [D.event, ...(D.others || [])], count = +(q.get('events') || all.length);
  if (!Number.isInteger(count) || count < 1 || count > all.length) throw new Error('Pack with EVENTS at least ' + count);
  const [E, ...others] = all.slice(0, count).map(event), { base } = E;
  const cam = camera(D.turn, D.zoom), sun = sunDir(D.turn), v = D.view, what = q.get('zoom') || 'stills';
  const sky = LIGHT[q.get('blocks') || 'day'], W = +(q.get('w') || v.w), H = +(q.get('h') || v.h);
  const out = { view: W + 'x' + H, building: E.kit, eventsAtOnce: count,
    triangles: [E, ...others].reduce((n, e) => n + e.fall.n / 3, 0), height: r1(B[E.b].hi[2] - base) };
  out.crowded = q.has('crowded') ? q.get('crowded') === '1' : count > 4;
  say('meshes up ' + r1(performance.now())); const org = { u: v.u0, v: v.v1 }, town = new Town(g, { zoom: D.zoom, cam, sun, maps, height, trim, buildings: B, plants: P, org }), atlas = new Atlas(g, { layers: Atlas.layers(W, H, town.S * cam.ppm) }), baker = new Baker(g, atlas), midT = dot(cam.fwd, D.mid), t0 = performance.now(), fx = new Fx(g, atlas, { cam, sun, org, crowded: out.crowded }), b = B[E.b]; let x = (v.w - W) >> 1, y = -((v.h + H) >> 1); const pan = +(q.get('pan') || 0); town.join(atlas, baker); town.whole = true; town.look(x, y, W, H, 0); out.compileFxMs = r1(performance.now() - t0); baker.finish(); town.whole = false; g.sync(); say('town baked ' + r1(performance.now())); const mb0 = atlas.mb.used, plainOne = () => atlas.draw(x, y, W, H, midT, sky), draw = () => fx.draw(x, y, W, H, midT, sky), begin = () => new Blaze(fx, town, atlas, baker, b, E, { base, others, night: q.get('blocks') === 'night', burnFor: +(q.get('for') || 17) });
  { let e = 0, w = 0; const a = g.read(plainOne()), c = g.read(draw()); for (let i = 0; i < a.data.length; i++) { const d = Math.abs(a.data[i] - c.data[i]); e += d; w = Math.max(w, d); } out.liveShaderAgainstPlain = 'mean ' + (e / a.data.length).toFixed(4) + ', worst ' + w; }
  // Warm up every shader before anything is timed, as a loading screen would.
  for (const ring of [fx.smoke, fx.fire]) fx.add(ring, 0, 0, 0, 0, 0, 0, 0, .001, 0, 0, 0, 0, 0, 0, 0, 1); { const pic = atlas.lift(b.id); fx.drop(E.fall, pic, { base, burn: [0, 0, 0, 0], frame: [...b.at, 10, 0], how: [5, 20, 1, 0], mid: b.at.concat(base + 10), R: 40, lasts: 8 }); const c = g.read(draw()); if (what === 'stills') { await save('fire-rest', c); const a = g.read(plainOne()); let e = 0, n = 0; for (let i = 0; i < a.data.length; i += 4) { const d = Math.max(...[0, 1, 2].map(k => Math.abs(a.data[i + k] - c.data[i + k]))); if (d > 8) n++; e += d; } out.modelInPlaceOfPicture = 'mean ' + (e / a.data.length * 4).toFixed(3) + ', pixels off by over 8: ' + n; } fx.clearFalls(); } fx.turn(1, false, () => {}); draw(); draw(); fx.fade = 0; for (const burn of [[...b.at, 5, 3], undefined]) { b.burn = burn; baker.add(town.house(b)); baker.finish(); } g.sync(); // a shader is only really built when it first draws
  say('warm ' + r1(performance.now())); fx.bare = q.get('bare'); fx.many = +(q.get('many') || 1); out.drawRepeats = fx.many;
  const tag = q.get('tag') || '', z = begin(), retired = [E, ...others];
  out.transientEventMB = r1(retired.reduce((n, e) => n + e.transientBytes, 0) / 1e6);
  let peak = 0;
  const tick = dt => {
    fx.step(dt);
    z.step(dt);
    peak = Math.max(peak, fx.falls.length);
    if (z.falling > 0 && !fx.falls.length) retired.pop()?.retire();
  };
  out.breakAt = r1(z.breakAt);
  const sources = z.fires.map(f => f.b);
  out.separateJobs = sources.reduce((n, b) => n + town.change(b).length, 0);
  out.batchJobs = town.changes(sources).length;

  if (what === 'stills') { // at 30 a second, with baking finished at once, looking at chosen moments
    const want = (q.get('at') || '3,8,14,16.9,c.5,c1,c1.6,c2.2,c3,c4.5,c8,c16').split(','), cut = +(q.get('cut') || 0); let n = 0; for (let i = 0; i < 1500 && n < want.length; i++) { tick(1 / 30); if (pan && (z.t > 15 || z.falling >= 0)) { x += pan; town.look(x, y, W, H, 0); } baker.finish(); const w = want[n]; if (pan && z.t > 15) draw(); const now = w[0] === 'c' ? z.falling >= +w.slice(1) : z.t >= +w; const O = now || fx.want ? draw() : null; if (now) { await save('fire' + tag + '-' + String(n).padStart(2, '0'), g.read(O)); n++; } } out.puffs = [fx.smoke.at, fx.fire.at]; }
  if (what === 'film') { let i = 0; out.film = await film(g, { w: W, h: H }, 'fire' + (z.night ? '-night' : ''), +(q.get('sec') || 34), dt => { if (i++ > 30) tick(dt); baker.tick(9); return draw(); }, 30, post); }
  // Diagnostic only. Advance in fixed steps, drain bakes outside the samples,
  // then time complete GPU passes across the same moments on every run.
  if (what === 'profile') {
    const gl = g.gl, ext = baker.ext;
    if (!ext) throw new Error('GPU timer queries are unavailable');
    const elapsed = ext.TIME_ELAPSED_EXT, samples = [];
    let active;
    const pass = name => {
      if (active) gl.endQuery(elapsed);
      active = null;
      if (name) {
        active = gl.createQuery();
        gl.beginQuery(elapsed, active);
        samples.push([name, active]);
      }
    };
    out.passesMs = {};
    for (const [name, at] of [['fire', 14], ['fall', .6], ['impact', 2.25], ['dust', 5], ['smoulder', 12]]) {
      while (name === 'fire' ? z.t < at : !(z.falling >= at)) {
        tick(1 / 30);
        baker.finish();
        if (fx.want) draw();
        if (z.t > 90) throw new Error('No collapse by 90 seconds');
      }
      g.sync();
      draw();
      g.sync();
      fx.pass = pass;
      for (let i = 0; i < 8; i++) draw();
      fx.pass = null;
      g.sync();
      const times = {};
      for (let i = 0; i < 120 && !gl.getQueryParameter(samples.at(-1)[1], gl.QUERY_RESULT_AVAILABLE); i++) await frame();
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) throw new Error('Disjoint GPU timings, rerun the profile');
      for (const [k, query] of samples) {
        if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) throw new Error('No GPU timing for ' + k);
        (times[k] ||= []).push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(query);
      }
      samples.length = 0;
      out.passesMs[name] = Object.fromEntries(Object.entries(times).map(([k, t]) => [k, r1(med(t))]));
    }
  }
  if (what === 'time') {
    const S = {}, add = (k, ms, gap) => { const s = S[k] ||= { F: [], gaps: [] }; s.F.push(ms); s.gaps.push(gap); }; let last = await frame(), img; const go = async (label, step, stop) => { for (let i = 0; !stop(i); i++) { const w = await frame(), dt = Math.min(.05, (w - last) / 1000), gap = w - last; last = w; const t = performance.now(); step(dt); baker.tick(baker.room(12, 9)); img = label === 'the town at rest' ? plainOne() : draw(); g.sync(); const ms = performance.now() - t; baker.took(ms); if (ms > 16) (out.slow ||= []).push([r1(ms), 'at ' + r1(z.t), z.busy && !z.busy.ready || z.rubble && !z.rubble.ready ? 'baking' : '', fx.fade > .97 ? 'swap' : ''].join(' ')); add(typeof label === 'string' ? label : label(), ms, gap); } };
    await go('the town at rest', () => {}, i => i > 60); await go(() => z.falling === undefined || z.falling < 0 ? z.t < 8 ? 'fire, first 8 s' : 'fire, later' : z.falling < 4.5 ? 'collapse' : z.falling < 11 ? 'dust settling' : 'smouldering', tick, () => z.falling > 14);
    out.frames = Object.fromEntries(Object.entries(S).map(([k, { F, gaps }]) => [k, { frames: F.length, typicalMs: r1(med(F)), slowest1in20Ms: r1(F.slice().sort((a, b) => b - a)[Math.floor(F.length / 20)]), worstMs: r1(Math.max(...F)), over16: F.filter(f => f > 16.7).length, longestGapMs: r1(Math.max(...gaps)) }])); out.readyAfterSeconds = z.log.map(l => l.join(': ')); out.atlasMB = [r1(mb0), r1(atlas.mb.used), r1(atlas.mb.held)];
  }
  out.peakSimultaneousFalls = peak;
  out.peakBuildingMeshMB = r1(stats.peak / 1e6);
  out.bakedRubbleJobs = z.rubbleJobs;
  if (z.collapseAt) out.collapseAtSeconds = r1(z.collapseAt);
  out.pieces = [E, ...others].reduce((n, e) => n + e.fall.pieces, 0);
  if (what === 'time' && peak !== count) throw new Error('Only ' + peak + ' of ' + count + ' buildings fell. Check the viewport.');
  return out;
}
try { const g = new Gpu(document.createElement('canvas')), c = await (await fetch('/bounce')).json(); if (c.blk) { g.blk = c.blk; g.gnd = c.gnd; } await post('/done', JSON.stringify({ gpu: g.name, r: await fire(g) })); } catch (e) { await post('/done', JSON.stringify({ error: String(e.stack || e) })); }
