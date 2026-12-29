// Benchmark and film are separate runs. Neither PNG readback nor video
// encoding is included in the timed samples.
import { Gpu } from './gpu.mjs';
import { BURN, END, HZ, district } from './orbit-gl.mjs';
import { film } from './film.mjs';

const q = new URLSearchParams(location.search);
const post = (url, body) => fetch(url, { method: 'POST', body });
const say = s => post('/log', s);
const round = v => +v.toFixed(2);

function distribution(a) {
  const sorted = a.slice().sort((a, b) => a - b);
  const pct = q => round(sorted[Math.ceil(sorted.length * q) - 1]);
  return { median: pct(.5), p95: pct(.95), max: pct(1) };
}

// Poll at the following scheduled tick without forcing a readback per frame.
// Include the last deadline. A late timer can hide a miss, so report its lag.
async function pace(g, tick) {
  const gl = g.gl, pending = [], samples = [];
  const start = performance.now(), count = HZ * END;
  for (let i = 0; i <= count; i++) {
    const due = start + i * 1000 / HZ;
    let wait;
    while ((wait = due - performance.now()) > 0)
      await new Promise(resolve => setTimeout(resolve, wait));
    const lag = performance.now() - due;
    while (pending.length) {
      const status = gl.clientWaitSync(pending[0], 0, 0);
      if (status === gl.WAIT_FAILED) throw Error('Could not poll the GPU');
      if (status === gl.TIMEOUT_EXPIRED) break;
      gl.deleteSync(pending.shift());
    }
    if (i) samples.push({ t: (i - 1) / HZ, lag, queue: pending.length });
    if (i === count) break;
    tick(i);
    pending.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
    gl.flush();
  }
  g.sync();
  for (const fence of pending) gl.deleteSync(fence);
  return { elapsedMs: round(performance.now() - start), samples,
    timerLagMs: distribution(samples.map(s => s.lag)),
    busyAtNextTick: samples.filter(s => s.queue > 0).length,
    maxQueued: Math.max(...samples.map(s => s.queue)) };
}

// Sample consecutive frames of the actual orbit. Timer queries cost extra,
// so run this separately from the end-to-end measurements.
async function profile(g, tick) {
  const gl = g.gl, ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) throw Error('GPU timer queries unavailable');
  let query, i = 0;
  const samples = [], result = {};
  function pass(name) {
    if (query) gl.endQuery(ext.TIME_ELAPSED_EXT);
    query = null;
    if (!name) return;
    query = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    samples.push([name, query]);
  }
  for (const at of [2, 15, 17.5, 19, 21, 22, 23, 24, 25.5, 29]) {
    while (i < at * HZ) tick(i++);
    g.sync();
    for (let j = 0; j < 10; j++) tick(i++, pass);
    g.sync();
    for (let j = 0; j < 120 && !gl.getQueryParameter(samples.at(-1)[1], gl.QUERY_RESULT_AVAILABLE); j++)
      await new Promise(resolve => setTimeout(resolve, 4));
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) throw Error('Disjoint GPU timings');
    const times = {};
    for (const [name, id] of samples) {
      if (!gl.getQueryParameter(id, gl.QUERY_RESULT_AVAILABLE)) throw Error('Missing GPU timing for ' + name);
      (times[name] ||= []).push(gl.getQueryParameter(id, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(id);
    }
    samples.length = 0;
    result[at] = Object.fromEntries(Object.entries(times).map(([k, t]) => [k, distribution(t).median]));
  }
  return result;
}

async function run(g) {
  const mode = q.get('zoom') || 'time', zoom = +(q.get('w') || 5);
  if (mode === 'escape') return (await import('./escape-check.mjs')).escapeCheck(g, post);
  const w = +(q.get('h') || 1920), h = +(q.get('blocks') || 1080);
  const hz = mode === 'stream' || mode === 'verify' ? 60 : HZ;
  const shadow = +(q.get('shadow') || 4096), interval = +(q.get('interval') || hz / 3);
  if (![4, 5].includes(zoom) || ![2048, 4096].includes(shadow) || !Number.isInteger(interval) || interval < 1)
    throw Error('Use zoom 4 or 5, shadow 2048 or 4096, and a positive integer interval');
  // Give the dust time to clear after the measured orbit in visual runs.
  const seconds = ['film', 'stills'].includes(mode) ? END + 8 : END;
  const retire = q.get('retire') !== '0';
  const out = { mode, zoom, w, h, shadow, interval, retire, stepHz: hz, seconds,
    orbitDegrees: round(360 * seconds / END), sunAzimuthChange: round(.85 * seconds) };
  const data = await (await fetch('/land')).arrayBuffer();
  const start = performance.now();
  const scene = district(g, data, { w, h, zoom, shadow, interval, retire, hz });
  say('Scene loaded ' + JSON.stringify(scene.stats));
  out.city = scene.stats;
  scene.reset();
  // Include first-use work on the moving debris and particle programs.
  for (const t of [0, 9, 14, 16, 17, 17.1, 18, 19, 20]) scene.draw(t);
  scene.reset();
  out.setupMs = round(performance.now() - start);
  say('Shaders warm');
  const tag = (q.get('tag') || '') + 'orbit' + zoom;
  let peak = 0, at, last;
  const frames = [];
  function tick(i, pass) {
    const r = scene.draw(i / hz, true, pass);
    if (r.falling > peak) { peak = r.falling; at = i / hz; }
    last = r;
    return r.output;
  }

  if (mode === 'stream') {
    // Give the GPU and CPU a chance to overlap. Each half-second of
    // simulated time has 30 distinct frames and ends with one GPU drain.
    const blocks = [];
    for (let i = 0; i < END * hz; i += hz / 2) {
      const start = performance.now();
      for (let j = 0; j < hz / 2; j++) tick(i + j);
      g.sync();
      blocks.push({ t: i / hz, ms: round(performance.now() - start) });
    }
    const rate = (from, to) => {
      const span = blocks.filter(v => from <= v.t && v.t < to);
      return round(1000 * (to - from) * hz / span.reduce((n, v) => n + v.ms, 0));
    };
    out.fps = { orbit: rate(0, END), fire: rate(0, BURN), falling: rate(BURN, BURN + 8),
      early: rate(BURN, BURN + 4.5), late: rate(BURN + 4.5, BURN + 8), aftermath: rate(BURN + 8, END) };
    out.blocks = blocks;
  } else if (mode === 'verify') {
    const { verify } = await import('./orbit-check.mjs');
    out.verification = verify(scene, tick, hz, END);
  } else if (mode === 'profile') {
    out.passesMs = await profile(g, tick);
  } else if (mode === 'pace') {
    const { samples, ...timing } = await pace(g, tick);
    out.pacing = timing;
    frames.push(...samples);
  } else if (mode === 'film') {
    let i = 0;
    out.clip = await film(g, { w, h }, tag, seconds, () => tick(i++), HZ, post, 20e6);
  } else if (mode === 'stills') {
    const want = [0, 7, 15, 16.9, 17, 17.6, 18.4, 19.2, 20.5, 23, 26, 30, 38];
    for (let i = 0; i < seconds * HZ; i++) {
      // Keep emission, physics, shadow maps and temporal history on the
      // same clock as the timed run, even between saved frames.
      const o = tick(i);
      if (!want.includes(i / HZ)) continue;
      const img = g.read(o);
      await post(`/save?name=${tag}-${i / HZ}&w=${w}&h=${h}`, img.data);
    }
  } else if (mode === 'time') {
    // The control runs the identical camera path and sun clock.
    for (const active of [false, true]) {
      scene.reset();
      for (let i = 0; i < END * HZ; i++) {
        const t = i / HZ;
        const phase = t < BURN ? 'fire' : t < BURN + 4.5 ? 'collapse' : t < BURN + 11 ? 'dust' : 'smoulder';
        const a = performance.now();
        if (active) tick(i);
        else last = scene.draw(t, false);
        g.sync();
        const ms = performance.now() - a;
        frames.push({ phase, active, ms, t, buildings: last.lots, triangles: last.tris, falling: last.falling, debris: last.debris });
      }
      say(active ? 'Disaster complete' : 'Control complete');
    }
    out.timings = {};
    for (const phase of ['fire', 'collapse', 'dust', 'smoulder']) {
      const measure = active => {
        const f = frames.filter(r => r.phase === phase && r.active === active);
        return { frames: f.length, ms: distribution(f.map(r => r.ms)), over60: f.filter(r => r.ms > 1000 / 60).length,
          over30: f.filter(r => r.ms > 1000 / 30).length, buildings: distribution(f.map(r => r.buildings)),
          trianglesM: distribution(f.map(r => r.triangles / 1e6)) };
      };
      out.timings[phase] = { control: measure(false), disaster: measure(true) };
    }
    out.minFallingDuringCollapse = Math.min(...frames.filter(r => r.active && r.phase === 'collapse').map(r => r.falling));
    if (out.minFallingDuringCollapse !== 12) throw Error('Missing falling meshes during collapse');
  } else throw Error('Use orbit time, stream, profile, verify, pace, stills, film or escape');
  g.sync();
  out.simultaneousFalls = peak;
  out.collapseAt = at;
  out.heaps = last.rubble;
  if (peak !== 12 || at !== BURN || last.rubble !== 12 || last.falling) throw Error('Incomplete collapse ' + JSON.stringify(out));
  if (mode === 'stream' || mode === 'verify')
    await post('/file?name=' + tag + '-' + mode + '.json', JSON.stringify({ gpu: g.name, ...out }));
  const file = tag + (mode === 'pace' ? '-pace' : '') + '.json';
  if (frames.length) await post('/file?name=' + file, JSON.stringify({ gpu: g.name, ...out, frames }));
  return out;
}
try {
  const g = new Gpu(document.createElement('canvas')), c = await (await fetch('/bounce')).json();
  if (c.blk) { g.blk = c.blk; g.gnd = c.gnd; }
  await post('/done', JSON.stringify({ gpu: g.name, r: await run(g) }));
} catch (e) { await post('/done', JSON.stringify({ error: String(e.stack || e) })); }
