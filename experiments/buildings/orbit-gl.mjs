// The sun advances at a fixed rate in simulation time. Two completed maps
// bracket the light, and the next is built a batch at a time. The twelve
// affected lots, including any falling geometry, are redrawn every frame.
import { camera, dot, sunDir } from './camera.mjs';
import { viewMat } from './gpu.mjs';
import { LIGHT } from './light.mjs';
import { Fx, LIGHTS } from './fx-gl.mjs';
import { Fire } from './blaze.mjs';
import { LAYERS, programs } from './orbit-shaders.mjs';
import { MAP } from './relief.mjs';
import { loadCity, triangles } from './orbit-city.mjs';

const DAY = LIGHT.day, DEG = Math.PI / 180;
// Sixteen spots spread evenly over the middle of the pixel. Three quarters of
// its width keeps as much fine contrast as the baker does, and flickers less.
const JITTER = Array.from({ length: 16 }, (_, i) => [.7548776662, .5698402910].map(v => ((i * v + .5) % 1 - .5) * .75));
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

function sunlight(g, city, radius, size, interval, hz, sun, still) {
  const gl = g.gl, { mid, casters } = city;
  const work = splitWork(casters, interval);
  const map = (tag, dir, r, side) => {
    const S = g.sunMap([], dir, mid, r, side, true, 2 * r, tag);
    const f = g.scratch('orbit:' + tag + side, () => g.fbo([], S.sunT));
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
  const fixed = i => map('orbit' + (still ? 0 : i % 3), sun(i * interval / hz), radius, size);
  let a, b, c, index;
  function reset() {
    index = 0;
    a = fixed(0); b = fixed(1); c = fixed(2);
    raster(a, casters, true);
    if (!still) raster(b, casters, true);
    gl.flush();
  }
  function draw(fx, models, t) {
    const part = index % interval;
    if (!still) {
      if (!part && index) { a = b; b = c; c = fixed(index / interval + 2); }
      fx.pass?.('staticShadow');
      raster(c, work[part].items, !part);
    }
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
    if (!city.events.length) return live; // nothing here ever changes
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

// Where grass, brush and rock stand and how high, and the smooth ground under
// them. Drawn once: only the shapes within it are followed every frame.
function reliefMap(g, p, { mid, maps, height }, radius, inView, ppm) {
  const gl = g.gl, side = Math.min(4096, Math.ceil(2 * radius / MAP)), step = 2 * radius / side;
  const coverT = g.tex(side, side, gl.RGBA8, 0, true), heightT = g.tex(side, side, gl.R32F, 0, true), tiltT = g.tex(side, side, gl.RGBA16F, 0, true), f = g.fbo([coverT, heightT, tiltT]);
  const mapAt = [mid[0] - radius, mid[1] - radius, 1 / (2 * radius), step];
  gl.viewport(0, 0, side, side);
  gl.disable(gl.DEPTH_TEST);
  g.quad(p.map, { ...maps, noiseTex: p.noiseTex, mapAt });
  // Colour, finer than the pixels that will read it, wherever the camera can see.
  // Ground above or below the middle of the view shows from further off.
  let hill = 0;
  for (let x = -radius; x <= radius; x += 8) for (let y = -radius; y <= radius; y += 8) hill = Math.max(hill, Math.abs(height(mid[0] + x, mid[1] + y) - mid[2]));
  const far = Math.min(radius, inView + hill + 3), fine = Math.min(6144, Math.ceil(2 * far * ppm * 1.7));
  const colourT = g.tex(fine, fine, gl.RGBA8, 0, true), colourF = g.fbo([null, null, null, colourT]), colourAt = [mid[0] - far, mid[1] - far];
  gl.viewport(0, 0, fine, fine);
  g.quad(p.map, { ...maps, noiseTex: p.noiseTex, mapAt: [...colourAt, 1 / (2 * far), 2 * far / fine] });
  gl.viewport(0, 0, side, side);
  const spare = g.tex(side, side, gl.RGBA8), across = g.fbo([spare]), up = g.fbo([coverT]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, across);
  g.quad(p.taper, { coverT, along: [1, 0], pace: step });
  gl.bindFramebuffer(gl.FRAMEBUFFER, up);
  g.quad(p.taper, { coverT: spare, along: [0, 1], pace: step });
  g.free(f, across, up, spare, colourF);
  return { coverT, heightT, tiltT, colourT, colourAt, colourSize: 1 / (2 * far), shapesT: p.shapes, mapAt };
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

// Everything that can come into view as the camera turns in place, with room for shadows.
const inView = (cam, w, h) => Math.hypot(w, h / Math.abs(cam.fwd[2])) * .5 / cam.ppm;
export const reach = (cam, w, h) => Math.ceil(inView(cam, w, h) + 60);

// town: makes a planned town (orbit-town.mjs) to use in place of the packed
// blocks. scale: 1 for the zoom's own pixels a metre. sunAt, turnAt: light and
// camera at a given time. The rest are for the comparison test.
// cell: size of a sky sample. skyArea: limits them to part of the map.
// jitter: where in the pixel to look. keep: share of the last frame in the
// next while the camera is still. stillSun: draw one shadow map and keep it.
// checks: see programs().
export function district(g, bytes, { w, h, zoom, shadow = 4096, interval = 10, retire = true, hz = HZ,
  scale = w / 1920, town, sunAt = sun, turnAt = t => 4 * t / END, cell = zoom === 5 ? 2 : 3.5, skyArea, jitter = JITTER, keep = .92, stillSun = false, checks = {} }) {
  // Keep the horizontal field of view fixed when timing other resolutions.
  const orbit = rot => {
    const cam = camera(rot, zoom);
    cam.ppm *= scale;
    return cam;
  };
  const gl = g.gl, cam = orbit(0);
  // OpenGL takes a flat value from a triangle's last corner, Direct3D from its
  // first. Chrome on Windows hides that with an extra shader stage on every draw,
  // which cost 40% of the geometry. All three corners agree here, so either will do.
  const corner = gl.getExtension('WEBGL_provoking_vertex');
  if (corner) corner.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
  const radius = reach(cam, w, h);
  const city = town ? town(radius) : loadCity(g, bytes, radius), { mid, mats, floorZ, stats, planned } = city;
  const p = programs(g, { planned, quiet: !city.events.length, ...checks }), fx = new Fx(g, null, { cam, sun: sunAt(0), crowded: true });
  const shadows = sunlight(g, city, radius, shadow, interval, hz, sunAt, stillSun);
  // Precompute the two endpoints outside the timing loop. There is no
  // directional shadow baked into either of these diffuse sky fields.
  const [x0, y0, x1, y1] = skyArea || (planned
    ? [mid[0] - radius, mid[1] - radius, mid[0] + radius, mid[1] + radius] : [-radius, -radius, radius, radius]);
  const [z0, z1] = city.z || [-5, 145];
  const volume = models => g.bakeVolume([...(city.blockers || city.casters), ...models], [x0, y0, z0], [x1, y1, z1],
    cell, { size: 1024, mid, R: radius * 1.4 });
  const before = volume(city.events.map(e => e.original));
  g.sync();
  const after = city.events.length ? volume(city.events.map(e => e.stages[2])) : before;
  stats.skyMB = Math.round((before.bytes + (after === before ? 0 : after.bytes)) / 1e6);
  stats.radius = radius;
  const ident = g.tex(w, h, gl.RGBA32UI), z = g.tex(w, h, gl.DEPTH_COMPONENT24);
  const relief = p.map && reliefMap(g, p, city, radius, inView(cam, w, h), cam.ppm);
  const seeds = checks.fullSeed && g.tex(w, h, gl.R32UI);
  const paint = planned && [0, 1].map(() => g.tex(w, h, gl.RGBA16F)), paintF = planned && g.fbo(paint);
  const traced = relief && g.tex(w, h, gl.RGBA16F), tracedF = relief && g.fbo([traced]);
  const strokes = relief && g.tex(w, h, gl.RGBA8), strokesF = relief && g.fbo([strokes]);
  const vis = g.fbo(seeds ? [ident, seeds] : [ident], z), rgb = g.tex(w, h, gl.RGBA16F);
  const scene = { f: g.fbo([rgb], z), t: rgb, z };
  const raw = g.tex(w, h, gl.RGBA16F), sorted = planned && g.tex(w, h, gl.DEPTH_COMPONENT24), rawF = g.fbo([raw], sorted), depths = planned && g.tex(w, h, gl.R32F), sortF = planned && g.fbo([depths], sorted);
  const histories = [0, 1].map(() => {
    const t = g.tex(w, h, gl.RGBA16F, 0, true);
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
    Object.assign(cam, orbit(turnAt(0)));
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
    Object.assign(cam, orbit(turnAt(t)));
    const { right, up: vup, fwd, ppm } = cam;
    const state = step(t, active);
    const S = shadows.draw(fx, state.models, t);
    const view = { u0: dot(right, mid) - w / 2 / ppm, v1: dot(vup, mid) + h / 2 / ppm, w, h };
    const curr = viewMat(cam, view, mid, 4000);
    const [jx, jy] = jitter[frame % jitter.length];
    view.u0 += jx / ppm; view.v1 += jy / ppm;
    const M = viewMat(cam, view, mid, 4000);
    const org = [(jx - w / 2) / ppm, (jy - h / 2) / ppm, ppm];
    const result = render(false);
    if (compare && frame % (fx.falls.length ? 5 : 15) === 0) {
      // Replay just the draws. Keep all simulation state, static shadows,
      // camera jitter and previous history fixed for a paired comparison.
      const optimized = g.read(result.output);
      shadows.local(fx, state.models, true);
      compare(t, optimized.data, g.read(render(true).output).data);
    }
    lastM = curr;
    frame++;
    return result;

    function render(full) {
      pass?.('city');
      gl.bindFramebuffer(gl.FRAMEBUFFER, vis);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true); // a still sun in a quiet town draws no shadow map first
      gl.clearBufferuiv(gl.COLOR, 0, ZERO);
      if (seeds) gl.clearBufferuiv(gl.COLOR, 1, ZERO);
      gl.clearBufferfv(gl.DEPTH, 0, ONE);
      const work = city.draw(M, p.fixed, fwd);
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
      if (planned) {
        gl.disable(gl.DEPTH_TEST);
        const over = { ident, eye: mid, org, right, vup, fwd, noiseTex, lod: Math.max(0, Math.log2(32 / ppm) - .7), spacing: Math.max(.2, (checks.tune?.spacing ?? 2.6) / ppm), ...relief };
        if (relief) {
          pass?.('trace');
          gl.bindFramebuffer(gl.FRAMEBUFFER, tracedF);
          gl.clearBufferfv(gl.COLOR, 0, new Float32Array(4));
          g.quad(p.trace, { ...over, sunward: fx.sun, still: frame % 16 });
          pass?.('strokes');
          gl.bindFramebuffer(gl.FRAMEBUFFER, strokesF);
          gl.clearBufferfv(gl.COLOR, 0, new Float32Array(4));
          g.quad(p.strokes, { ...over, traced });
        }
        pass?.('ground');
        gl.bindFramebuffer(gl.FRAMEBUFFER, paintF);
        if (relief) gl.clearBufferfv(gl.COLOR, 1, new Float32Array(4));
        g.quad(p.ground, { ...over, ...city.maps, traced, strokes });
      }
      pass?.('lighting');
      const sky = t >= BURN + 1.6 && active ? after : before;
      const lamps = Math.min(LIGHTS, fx.lamps.length);
      for (let i = 0; i < lamps; i++) fx.lamp.set(fx.lamps[i], i * 4);
      const next = histories[frame % 2], prev = histories[1 - frame % 2];
      gl.bindFramebuffer(gl.FRAMEBUFFER, rawF);
      gl.disable(gl.DEPTH_TEST);
      const light = {
        ...S, ...g.light(DAY), ...(fx.falls[0]?.U || dummy),
        ident, noiseTex, mats, floorZ, burns: state.burns, lamps, lamp: fx.lamp,
        eye: mid, org, right, vup, fwd,
        ...(planned && { objects: city.objects, groundA: paint[0], groundN: paint[1] }), ...(seeds && { seeds }),
        depthT: depths, turn: frame % 16 * .618034 % 1,
        sk: sky.t, ok: sky.k, lo: sky.lo, sz: sky.sz, cell: sky.cell,
      };
      if (planned) {
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.depthFunc(gl.ALWAYS);
        gl.bindFramebuffer(gl.FRAMEBUFFER, sortF);
        g.quad(p.sort, light);
        gl.bindFramebuffer(gl.FRAMEBUFFER, rawF);
        gl.clearBufferfv(gl.COLOR, 0, new Float32Array(4));
        gl.depthMask(false);
        gl.depthFunc(gl.EQUAL);
        g.quad(p.litGround, { ...light, layer: LAYERS.ground });
        g.quad(p.litLeaves, { ...light, layer: LAYERS.leaves });
        g.quad(p.litSolid, { ...light, layer: LAYERS.solid });
        gl.depthFunc(gl.LESS);
        gl.depthMask(true);
        gl.disable(gl.DEPTH_TEST);
      } else g.quad(p.shade, light);
      pass?.('resolve');
      gl.bindFramebuffer(gl.FRAMEBUFFER, next.f);
      g.quad(p.resolve, {
        ident, raw, ...(planned && { depthT: depths }), history: prev.t, nowM: curr, lastM: lastM || curr, eye: mid, org, right, vup, fwd, size,
        weight: !lastM ? 0 : checks.converge ? frame / (frame + 1) : Math.min(keep, frame / (frame + 1)),
      });
      // The next temporal sample must not contain the smoke or flames.
      if (active) fx.particles(scene, w, h, DAY, M, { right, vup, fwd, midT: dot(fwd, mid) });
      pass?.('post');
      const output = g.post(rgb, w, h, 1, DAY);
      pass?.();
      return { output, ...work, debris, lots: work.buildings + city.events.length, falling: fx.falls.length, rubble: state.heaps };
    }
  }
  // Material type and outlines of the frame just drawn.
  function kinds() {
    const t = g.tex(w, h, gl.RGBA8), O = { t, f: g.fbo([t]), w, h };
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    g.quad(p.kinds, { ident, mats });
    const out = g.read(O);
    g.free(O.f, t);
    return out;
  }
  // Leaves the meshes, which belong to the city.
  function dispose() {
    g.free(ident, z, rgb, raw, rawF, sorted, depths, sortF, seeds, paint || [], paintF, vis, traced, tracedF, strokes, strokesF, p.shapes, relief?.coverT, relief?.heightT, relief?.tiltT, relief?.colourT, scene.f, histories.flatMap(q => [q.f, q.t]), before.t, before.k, noiseTex);
    if (after !== before) g.free(after.t, after.k);
    for (const q of Object.values(p)) if (q && !q.tex) gl.deleteProgram(q);
  }
  return { draw, reset, stats, kinds, dispose };
}
