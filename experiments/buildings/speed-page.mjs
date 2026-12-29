// The browser half of speed.mjs. Every variant gets its own renderer and its
// own shadow maps, but all of them share one graphics context, one town where
// the code allows, and the same camera path.
const q = new URLSearchParams(location.search), mode = q.get('mode'), VARIANTS = JSON.parse(q.get('variants'));
const post = (url, body) => fetch(url, { method: 'POST', body });
const say = s => post('/log', `  ${(performance.now() / 1000).toFixed(1)} s  ${s}`);
const round = (v, n = 2) => +v.toFixed(n);
const at = (a, k) => a.slice().sort((x, y) => x - y)[Math.ceil(a.length * k) - 1];
const median = a => at(a, .5), mean = a => a.reduce((n, v) => n + v, 0) / a.length;
const { difference, heat } = await import('/new/compare-metrics.mjs');

let canvas = document.createElement('canvas');
const bytes = await (await fetch('/land')).arrayBuffer(), bounce = await (await fetch('/bounce')).json();
const D = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, new DataView(bytes).getUint32(0, true))));
const { w, h } = D.view, { zoom, turn } = D, towns = new Map();

// Two towns at once run out of graphics memory and slow every variant down, so
// they share the working files' town. If a variant asks for its own, each gets a
// graphics context to itself, freed before the next one loads.
async function load(name, { from = 'new', own, o = {}, hack }) {
  const at = f => import(`/${from}/${f}.mjs`);
  const [{ Gpu }, orbit, { camera, sunDir }] = await Promise.all(['gpu', 'orbit-gl', 'camera'].map(at)), { loadTown } = await import(`/${own ? from : 'new'}/orbit-town.mjs`);
  const g = new Gpu(canvas), cam = camera(turn, zoom);
  if (bounce.blk) { g.blk = bounce.blk; g.gnd = bounce.gnd; }
  const key = (own ? name : '') + (hack || '');
  if (!towns.has(key)) { const T = loadTown(g, bytes, orbit.reach(cam, w, h), own); if (hack) new Function('T', 'g', 'gl', hack)(T, g, g.gl); towns.set(key, T); }
  const open = more => orbit.district(g, null, { w, h, zoom, scale: 1, ...o, town: () => towns.get(key), sunAt: () => sunDir(turn), turnAt: () => turn, ...more });
  return { name, g, open, spin: () => open({ sunAt: orbit.sun, turnAt: t => turn + 4 * t / 5 }), END: orbit.END };
}
const apart = Object.values(VARIANTS).some(v => v.own), all = [], tables = {};
let g, gl;
async function next(name) {
  if (apart && gl) { gl.getExtension('WEBGL_lose_context').loseContext(); towns.clear(); canvas = document.createElement('canvas'); await new Promise(r => setTimeout(r, 300)); }
  const v = await load(name, VARIANTS[name]);
  g = v.g; gl = g.gl;
  return v;
}
async function each(f) { for (const name of Object.keys(VARIANTS)) await f(await next(name)); }

// Sums timer queries by pass. They force the card to finish each pass before
// the next, so passes add up to a little more than a frame.
async function profile(v) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), scene = v.spin(), samples = [], cpu = [], sent = { triangles: [], draws: [] };
  let query;
  const once = name => { if (!query) pass('one timer around it all'); else if (!name) pass(); };
  const pass = name => {
    if (query) gl.endQuery(ext.TIME_ELAPSED_EXT);
    query = null;
    if (!name) return;
    query = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    samples.push([name, query]);
  };
  scene.reset();
  for (let i = 0; i < 20; i++) scene.draw(i / 30, false);
  scene.reset();
  const result = {}, whole = [];
  // Every third frame is timed by pass. 75 frames go once around.
  for (let i = 0; i < 75; i++) {
    const t = performance.now();
    const r = scene.draw(i / 15, false, [pass, once][i % 3]);
    const c = performance.now() - t;
    v.g.sync();
    if (i % 3 === 2) { cpu.push(c); whole.push(performance.now() - t); }
    sent.triangles.push(r.tris); sent.draws.push(r.draws);
    if (i % 3 === 2) continue;
    for (let j = 0; j < 200 && !gl.getQueryParameter(samples.at(-1)[1], gl.QUERY_RESULT_AVAILABLE); j++) await new Promise(r => setTimeout(r, 2));
    const now = {};
    for (const [name, id] of samples) { now[name] = (now[name] || 0) + gl.getQueryParameter(id, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(id); }
    samples.length = 0;
    for (const [k, ms] of Object.entries(now)) (result[k] ||= []).push(ms);
  }
  scene.dispose();
  const out = Object.fromEntries(Object.entries(result).map(([k, a]) => [k, round(median(a))]));
  return { ...out, 'all passes': round(Object.entries(out).reduce((a, [k, v]) => a + (k.startsWith('one ') ? 0 : v), 0)), 'whole frame': round(median(whole)),
    'script only': round(median(cpu)), 'M triangles': round(median(sent.triangles) / 1e6), draws: median(sent.draws) };
}

// Blocks of a few frames in turn. All follow the same path at the same step.
async function time(rounds) {
  if (apart) { // no sharing: take whole runs in turn instead of blocks
    const ms = {};
    for (let k = 0; k < 2; k++) for (const name of Object.keys(VARIANTS)) {
      const v = await next(name), scene = v.spin(), a = [];
      scene.reset();
      for (let i = 0; i < 40; i++) scene.draw(i / 30, false);
      v.g.sync(); scene.reset();
      for (let i = 0; i < 75; i++) { const t = performance.now(); scene.draw(i / 15, false); v.g.sync(); a.push(performance.now() - t); }
      (ms[name] ||= []).push(...a);
      (ms[name].runs ||= []).push(round(median(a)));
      // And without waiting for each frame, which lets script and card overlap.
      scene.reset();
      const t = performance.now();
      for (let i = 0; i < 75; i++) scene.draw(i / 15, false);
      v.g.sync();
      (ms[name].free ||= []).push(round((performance.now() - t) / 75));
    }
    return Object.fromEntries(Object.entries(ms).map(([k, a]) => [k, { median: round(median(a)), p95: round(at(a, .95)), runs: a.runs.join(', '), 'not waiting, mean': a.free.join(', ') }]));
  }
  await each(v => all.push(v));
  const scenes = all.map(v => ({ v, scene: v.spin(), ms: [], blocks: [] })), N = 15, start = 6;
  for (const s of scenes) { s.scene.reset(); for (let i = 0; i < 40; i++) s.scene.draw(i / 30, false); s.v.g.sync(); s.scene.reset(); s.i = 0; }
  for (let k = 0; k < rounds; k++) for (const s of k % 2 ? scenes.slice().reverse() : scenes) {
    const block = [];
    for (let j = 0; j < N + start; j++) {
      const t = performance.now();
      s.scene.draw(s.i++ / 30, false);
      s.v.g.sync();
      if (j >= start) block.push(performance.now() - t); // the first few still pay for the switch
    }
    s.ms.push(...block); s.blocks.push(median(block));
  }
  const first = scenes[0];
  const out = Object.fromEntries(scenes.map(s => {
    const gaps = s.blocks.map((b, i) => b - first.blocks[i]);
    return [s.v.name, { median: round(median(s.ms)), p95: round(at(s.ms, .95)), 'against first': round(median(gaps)),
      'middle half': `${round(at(gaps, .25))} to ${round(at(gaps, .75))}` }];
  }));
  for (const s of scenes) s.scene.dispose();
  return out;
}

async function keep(name, { data }) {
  const c = new OffscreenCanvas(w, h), solid = new Uint8ClampedArray(data);
  for (let i = 3; i < solid.length; i += 4) solid[i] = 255;
  c.getContext('2d').putImageData(new ImageData(solid, w, h), 0, 0);
  await post(`/file?name=speed-${q.get('scene')}${q.get('tag')}-${name}.png`, await c.convertToBlob({ type: 'image/png' }));
}
// Where the variants differ most from the first, side by side and three times as large.
async function crops(shots, W = 200, H = 150, S = 3) {
  const list = [...shots.values()], first = list[0].rest, blocks = [];
  for (let y = 0; y + H <= h; y += H / 2) for (let x = 0; x + W <= w; x += W / 2) {
    let d = 0;
    for (const s of list.slice(1)) for (let v = y; v < y + H; v += 2) for (let u = x; u < x + W; u += 2) {
      const i = (v * w + u) * 4;
      for (let k = 0; k < 3; k++) d += Math.abs(s.rest.data[i + k] - first.data[i + k]);
    }
    blocks.push([d, x, y]);
  }
  blocks.sort((a, b) => b[0] - a[0]);
  const want = q.get('crop') ? q.get('crop').split(';').map(c => [0, ...c.split(',').map(Number)]) : [], pick = want;
  for (const b of blocks) if (pick.length < 3 && pick.every(p => Math.abs(p[1] - b[1]) >= W || Math.abs(p[2] - b[2]) >= H)) pick.push(b);
  const c = new OffscreenCanvas(list.length * W * S, pick.length * H * S), x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  list.forEach((s, i) => pick.forEach(([, X, Y], j) => {
    const a = new ImageData(W, H);
    for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const t = (v * W + u) * 4, f = ((Y + v) * w + X + u) * 4; for (let k = 0; k < 3; k++) a.data[t + k] = s.rest.data[f + k]; a.data[t + 3] = 255; }
    const t = new OffscreenCanvas(W, H);
    t.getContext('2d').putImageData(a, 0, 0);
    x.drawImage(t, i * W * S, j * H * S, W * S - 4, H * S - 4);
  }));
  await post(`/file?name=speed-${q.get('scene')}${q.get('tag')}-crops.png`, await c.convertToBlob({ type: 'image/png' }));
}

// Rest: 48 still frames. Turning: the same view reached mid-turn at two
// different moments, at the orbit's speed. How much those two differ is shimmer.
async function pictures() {
  const shots = new Map(), saving = [];
  await each(async v => {
    // One scene for all of it: setting one up compiles every shader again.
    let arrive = null;
    const scene = v.open({ turnAt: t => arrive === null ? turn : turn + (t * 30 - arrive) * 4 / v.END / 30 });
    const settle = n => { let r; scene.reset(); for (let i = 0; i < n; i++) r = scene.draw(i / 30, false); return v.g.read(r.output); };
    const turning = n => { arrive = n; return settle(n + 1); };
    const rest = settle(48), next = v.g.read(scene.draw(48 / 30, false).output), kinds = scene.kinds(), a = turning(45), b = turning(52);
    // This laptop's driver has drawn wrong pictures, quickly, only when every
    // frame was waited for. The same frames must come out either way.
    scene.reset();
    let r;
    for (let i = 0; i < 53; i++) { r = scene.draw(i / 30, false); v.g.sync(); }
    const waited = difference(v.g.read(r.output), b).mean;
    scene.dispose();
    shots.set(v.name, { rest, next, a, b, kinds, waited });
    saving.push(keep(v.name + '-rest', rest), keep(v.name + '-turning', a));
    say(v.name + ' drawn');
  });
  saving.push(crops(shots));
  const first = [...shots.values()][0], { classify, CLASSES } = await import('/new/compare-metrics.mjs'), classes = classify(first.kinds), parts = {}, table = {};
  for (const [name, s] of shots) {
    const d = (a, b) => round(difference(a, b).mean, 3), p = (a, b) => Object.fromEntries(CLASSES.map((c, i) => [c, round(difference(a, b, classes, i).mean, 2)]));
    table[name] = { 'from first, rest': d(s.rest, first.rest), 'visibly off %': round(difference(s.rest, first.rest).off * 100, 2), 'from first, turning': d(s.a, first.a),
      'change a frame': d(s.next, s.rest), shimmer: d(s.a, s.b), 'waiting changes': round(s.waited, 3) };
    parts[name + ' from first, rest'] = p(s.rest, first.rest); parts[name + ' shimmer'] = p(s.a, s.b);
    if (s !== first) saving.push(keep(name + '-diff', heat(s.rest, first.rest)));
  }
  await Promise.all(saving);
  tables.pictures = table; tables['by surface'] = parts;
}
try {
  const rounds = +q.get('rounds') || 10;
  if (mode === 'profile') tables['median ms a pass'] = await (async () => { const t = {}; await each(async v => { t[v.name] = await profile(v); }); return t; })();
  else if (mode === 'time') tables['ms a frame'] = await time(rounds);
  else if (mode === 'pictures') await pictures();
  else throw Error('profile, time or pictures');
  const e = gl.getError();
  if (e) throw Error('GL error ' + e);
  await post('/done', JSON.stringify({ gpu: g.name, w, h, tables }));
} catch (e) { await post('/done', JSON.stringify({ error: String(e.stack || e) })); }
