// The sun advances at a fixed rate in simulation time. Two completed maps
// bracket the light, and the next is built a batch at a time. The twelve
// affected lots, including any falling geometry, are redrawn every frame.
import { camera, dot, sunDir } from './camera.mjs';
import { viewMat } from './gpu.mjs';
import { LIGHT } from './light.mjs';
import { Fx, LIGHTS } from './fx-gl.mjs';
import { Fire } from './blaze.mjs';
import { programs } from './orbit-shaders.mjs';
import { loadCity, triangles } from './orbit-city.mjs';

const DAY = LIGHT.day, DEG = Math.PI / 180;
const JITTER = [[.125,-.375],[-.125,.375],[.375,.125],[-.375,-.125],[-.1875,-.3125],[.1875,.3125],[-.3125,-.1875],[.3125,-.1875]];
const ZERO = new Uint32Array(4), ONE = new Float32Array([1]);
export const BURN = 17, END = 31, HZ = 30;

export function sun(t) {
  const s = sunDir();
  const az = Math.atan2(s[1], s[0]) + t * .85 * DEG;
  const el = Math.asin(s[2]) + t * .21 * DEG;
  return [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)];
}

export function splitWork(meshes, n) {
  const groups = Array.from({ length: n }, () => ({ items: [], tris: 0 }));
  for (const m of meshes.slice().sort((a, b) => triangles(b) - triangles(a))) {
    const group = groups.reduce((a, b) => a.tris <= b.tris ? a : b);
    group.items.push(m);
    group.tris += triangles(m);
  }
  return groups;
}

function sunlight(g, city, radius, size, interval, hz) {
  const gl = g.gl, { mid, casters } = city;
  const work = splitWork(casters, interval);
  const map = (tag, dir, r, side) => {
    const S = g.sunMap([], dir, mid, r, side, true, 2 * r, tag);
    const f = g.scratch('orbit:' + tag, () => g.fbo([], S.sunT));
    return { ...S, f, side };
  };
  function raster(s, items, clear) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
    gl.viewport(0, 0, s.side, s.side);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    if (clear) gl.clear(gl.DEPTH_BUFFER_BIT);
    g.use(g.depthP, { M: s.sunM });
    for (const m of items) g.draw(m);
  }
  const fixed = i => map('orbit' + i % 3, sun(i * interval / hz), radius, size);
  let a, b, c, index;
  function reset() {
    index = 0;
    a = fixed(0); b = fixed(1); c = fixed(2);
    raster(a, casters, true);
    raster(b, casters, true);
    gl.flush();
  }
  function draw(fx, models, t) {
    const part = index % interval;
    if (!part && index) { a = b; b = c; c = fixed(index / interval + 2); }
    fx.pass?.('staticShadow');
    raster(c, work[part].items, !part);
    index++;
    fx.sun = sun(t);
    fx.pass?.('poses');
    if (fx.falls.length) fx.poses();
    else if (fx.checkPoses) g.sync(); // Match the pose readback barrier in comparison runs.
    const live = local(fx, models, false);
    return { ...a, sunT1: b.sunT, sunM1: b.sunM, sun1: b.sun, blend: part / interval,
      liveT: live.sunT, liveM: live.sunM, liveBias: live.sunBias };
  }
  function local(fx, models, full) {
    fx.pass?.('localShadow');
    const live = map('changing', fx.sun, 117, 2048);
    raster(live, models, true);
    fx.pass?.('debrisShadow');
    for (const f of fx.falls) {
      g.use(fx.castP, { ...f.U, M: live.sunM });
      fx.drawFall(f, 1, full);
    }
    return live;
  }
  return { reset, draw, local };
}

export function damageStage(time, hit) {
  if (time >= BURN) return time - BURN >= hit ? 'rubble' : 'debris';
  if (time >= BURN * .9) return 'open';
  return time >= BURN * .68 ? 'damaged' : 'intact';
}

function incident(fx, city, dt) {
  const burns = new Float32Array(12 * 4);
  const fires = city.events.map((e, i) => new Fire(fx, e, e, e.base, false, 4711 + 191 * i));
  let collapsed = false;
  return (t, active) => {
    const models = [];
    if (!active) return { models: city.events.map(e => e.original), burns, heaps: 0 };
    fx.step(dt);
    const start = t >= BURN && !collapsed;
    let heaps = 0;
    for (const [i, fire] of fires.entries()) {
      const { E, breakAt, from, most } = fire;
      const phase = damageStage(t, .9 * Math.sqrt(2 * breakAt / 6.2));
      // The visible windows change with camera azimuth. Keep ignition and
      // fracture coordinates fixed in the world, independent of the orbit.
      for (const w of fire.W) w.see = fire.see(w.w);
      fire.r = most * 1.05 * Math.min(1, t / BURN) ** .85;
      burns.set(from, i * 4);
      burns[i * 4 + 3] = most * 1.17 * Math.min(1, t / (BURN * .9));
      if (t < BURN) {
        fire.burn(dt);
        models.push(phase === 'intact' ? E.original : E.stages[phase === 'damaged' ? 0 : 1]);
      } else {
        if (start) {
          fire.angle = fire.r4() * Math.PI * 2;
          fire.drop(null);
        }
        fire.crash(t - BURN, dt);
        if (phase === 'rubble') { models.push(E.stages[2]); heaps++; }
      }
    }
    if (start) collapsed = true;
    fx.lightFires(fires);
    return { models, burns, heaps };
  };
}

export function district(g, bytes, { w, h, zoom, shadow = 4096, interval = 10, retire = true, hz = HZ }) {
  // Keep the horizontal field of view fixed when timing other resolutions.
  const orbit = rot => {
    const cam = camera(rot, zoom);
    cam.ppm *= w / 1920;
    return cam;
  };
  const gl = g.gl, cam = orbit(0);
  const radius = Math.ceil(Math.hypot(w, h / Math.abs(cam.fwd[2])) * .5 / cam.ppm + 60);
  const city = loadCity(g, bytes, radius), { mid, mats, floorZ, stats } = city;
  const p = programs(g), fx = new Fx(g, null, { cam, sun: sun(0), crowded: true });
  const shadows = sunlight(g, city, radius, shadow, interval, hz);
  // Precompute the two endpoints outside the timing loop. There is no
  // directional shadow baked into either of these diffuse sky fields.
  const cell = zoom === 5 ? 2 : 3.5;
  const volume = models => g.bakeVolume([...city.casters, ...models], [-radius,-radius,-5], [radius,radius,145],
    cell, { size: 1024, mid, R: radius * 1.4 });
  const before = volume(city.events.map(e => e.original));
  g.sync();
  const after = volume(city.events.map(e => e.stages[2]));
  stats.skyMB = Math.round((before.bytes + after.bytes) / 1e6);
  stats.radius = radius;
  const ident = g.tex(w, h, gl.RGBA32UI), z = g.tex(w, h, gl.DEPTH_COMPONENT24);
  const vis = g.fbo([ident], z), rgb = g.tex(w, h, gl.RGBA16F);
  const scene = { f: g.fbo([rgb], z), t: rgb, z };
  const histories = [0, 1].map(() => {
    const t = g.tex(w, h, gl.RGBA16F);
    return { t, f: g.fbo([rgb, t]) };
  });
  const size = [w, h], { noiseTex } = p;
  // Bind ordinary 2D textures until a fall needs the four pose buffers.
  const dummy = { ax: noiseTex, ay: noiseTex, az: noiseTex, centre: noiseTex };
  let step, frame, lastM, compare;
  function reset(options = {}) {
    fx.retire = options.retire ?? retire;
    fx.checkPoses = options.checkPoses;
    compare = options.compare;
    shadows.reset();
    Object.assign(cam, orbit(0));
    fx.clearFalls();
    fx.lamps.length = 0;
    fx.time = frame = 0;
    for (const ring of [fx.fire, fx.smoke]) ring.from = ring.at = ring.live = 0;
    step = incident(fx, city, 1 / hz);
    lastM = null;
    g.sync();
  }

  function draw(t, active = true, pass) {
    fx.pass = pass;
    Object.assign(cam, orbit(4 * t / END));
    const { right, up: vup, fwd, ppm } = cam;
    const state = step(t, active);
    const S = shadows.draw(fx, state.models, t);
    const view = { u0: dot(right, mid) - w / 2 / ppm, v1: dot(vup, mid) + h / 2 / ppm, w, h };
    const curr = viewMat(cam, view, mid, 4000);
    const [jx, jy] = JITTER[frame % JITTER.length];
    view.u0 += jx / ppm; view.v1 += jy / ppm;
    const M = viewMat(cam, view, mid, 4000);
    const offset = right.map((r, i) => (r * jx + vup[i] * jy) / ppm);
    const org = [(jx - w / 2) / ppm, (jy - h / 2) / ppm, ppm];
    const result = paint(false);
    if (compare && frame % (fx.falls.length ? 5 : 15) === 0) {
      // Replay just the draws. Keep all simulation state, static shadows,
      // camera jitter and previous history fixed for a paired comparison.
      const optimized = g.read(result.output);
      shadows.local(fx, state.models, true);
      compare(t, optimized.data, g.read(paint(true).output).data);
    }
    lastM = curr;
    frame++;
    return result;

    function paint(full) {
      pass?.('city');
      gl.bindFramebuffer(gl.FRAMEBUFFER, vis);
      gl.viewport(0, 0, w, h);
      gl.clearBufferuiv(gl.COLOR, 0, ZERO);
      gl.clearBufferfv(gl.DEPTH, 0, ONE);
      const work = city.draw(M, p.fixed);
      for (const m of state.models) {
        gl.uniform1i(p.fixed.u.first.l, m.first);
        g.draw(m);
        work.tris += triangles(m);
      }
      pass?.('debris');
      let debris = 0;
      for (const f of fx.falls) {
        g.use(p.moving, { ...f.U, M, first: f.m.first });
        fx.drawFall(f, 1, full);
        debris += f.live / 3;
      }
      work.tris += debris;
      pass?.('lighting');
      const sky = t >= BURN + 1.6 && active ? after : before;
      const lamps = Math.min(LIGHTS, fx.lamps.length);
      for (let i = 0; i < lamps; i++) fx.lamp.set(fx.lamps[i], i * 4);
      const next = histories[frame % 2], prev = histories[1 - frame % 2];
      gl.bindFramebuffer(gl.FRAMEBUFFER, next.f);
      gl.disable(gl.DEPTH_TEST);
      g.quad(p.shade, {
        ...S, ...g.light(DAY), ...(fx.falls[0]?.U || dummy),
        ident, noiseTex, mats, floorZ, burns: state.burns, lamps, lamp: fx.lamp,
        eye: mid, org, right, vup, fwd, offset, size,
        lastM: lastM || curr, weight: lastM ? Math.min(.78, frame / (frame + 1)) : 0, history: prev.t,
        sk: sky.t, ok: sky.k, lo: sky.lo, sz: sky.sz, cell: sky.cell,
      });
      // The next temporal sample must not contain the smoke or flames.
      if (active) fx.particles(scene, w, h, DAY, M, { right, vup, fwd, midT: dot(fwd, mid) });
      const output = g.post(rgb, w, h, 1, DAY);
      pass?.();
      return { output, ...work, debris, lots: work.buildings + 12, falling: fx.falls.length, rubble: state.heaps };
    }
  }
  return { draw, reset, stats };
}
