// A planned town on sloping ground for the live renderer. It reads the packs
// that node odd.mjs pack writes for the baker, so both draw the same place.
// Same interface as loadCity in orbit-city.mjs, plus the ground.
import { townData } from './town-data.mjs';
import { Town } from './town-gl.mjs';
import { camera, sunDir } from './camera.mjs';
import { intersects, triangles } from './orbit-city.mjs';
import { SIDES, sideOf, watcher } from './seen.mjs';

export const LAND = 0xffffff; // the material number that marks a pixel of ground

// Bounds of a model turned about its own origin, then moved.
export function placed({ lo, hi }, [x, y, z, a]) {
  const c = Math.cos(a), s = Math.sin(a), X = [], Y = [];
  for (const u of [lo[0], hi[0]]) for (const v of [lo[1], hi[1]]) {
    X.push(c * u - s * v);
    Y.push(s * u + c * v);
  }
  return { lo: [x + Math.min(...X), y + Math.min(...Y), z + lo[2]], hi: [x + Math.max(...X), y + Math.max(...Y), z + hi[2]] };
}

// trim: draw only the triangles that can be seen from the camera's side.
export function loadTown(g, bytes, radius, { trim = true, leafy = 5, patch = 64 } = {}) {
  const gl = g.gl, T = townData(g, bytes, Infinity), { D, raw } = T, mid = D.mid, cam = camera(D.turn, D.zoom);
  const watch = trim && watcher(g, cam.fwd[2]);
  const objects = [], batches = [], casters = [], blockers = [], sources = [];
  let rows = 0, geometryBytes = 0;
  // What an object adds to its model: where it stands, how far it is turned, its number.
  const STRIDE = 20;
  function record(buffer, i, { at, id }) {
    new Float32Array(buffer, i * STRIDE, 4).set(at);
    new Uint32Array(buffer, i * STRIDE + 16, 1)[0] = id;
    return buffer;
  }
  function from(i) { // for the mesh and the buffer that are bound
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, STRIDE, i * STRIDE);
    gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_INT, STRIDE, i * STRIDE + 16);
  }
  function add(model, at, building) {
    const m = g.uploadPacked({ ...model, buf: raw(model.buf), mats: null });
    m.first = rows * 340;
    rows += model.mats[1] / (1020 * 16);
    sources.push(model);
    geometryBytes += m.bytes;
    const boxes = [];
    for (let i = 0; i < at.length; i += 4) {
      const p = at.slice(i, i + 4);
      boxes.push({ ...placed(model, p), at: p, id: objects.length, building });
      objects.push(p);
    }
    const all = g.copies(m, new Float32Array(boxes.flatMap(b => b.at)));
    const shown = g.copies(m, new Float32Array(0)), seen = watch && watch.trim(m, cam.ppm * (building ? 2 : leafy));
    gl.bindVertexArray(shown.vao);
    if (seen) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, seen.elements); geometryBytes += seen.bytes; }
    gl.enableVertexAttribArray(4);
    gl.vertexAttribDivisor(4, 1);
    // A building stands alone and never moves: fill its buffer once.
    const alone = boxes.length === 1;
    if (alone) {
      gl.bindBuffer(gl.ARRAY_BUFFER, shown.at);
      gl.bufferData(gl.ARRAY_BUFFER, record(new ArrayBuffer(STRIDE), 0, boxes[0]), gl.STATIC_DRAW);
      from(0);
    }
    batches.push({ boxes, m: shown, seen, alone, counts: new Uint32Array(SIDES), sides: new Uint8Array(boxes.length) });
    casters.push(all);
    return all;
  }
  for (const b of D.buildings) blockers.push(add(b, [0, 0, b.F, 0], true));
  for (const p of D.plants) {
    const at = Array.from(raw(p.at, Float32Array));
    add(p, at, false);
    // The baker blocks the sky with these lighter plants too.
    blockers.push(g.copies(g.uploadPacked({ ...p.low, buf: raw(p.low.buf), mats: null }), new Float32Array(at)));
  }
  if (objects.length > 65536 || rows * 340 >= LAND) throw Error('Scene exceeds the visibility buffer format');

  if (watch) watch.done();

  // The baker's own ground squares, for the same triangles.
  const town = new Town(g, { zoom: D.zoom, cam, sun: sunDir(D.turn), maps: T.maps,
    height: T.height, buildings: [], plants: [], org: { u: D.view.u0, v: D.view.v1 } });
  function squares(S) {
    const out = [];
    town.S = S;
    town.cells.clear();
    for (let i = Math.floor((mid[0] - radius) / S); i * S < mid[0] + radius; i++)
      for (let j = Math.floor((mid[1] - radius) / S); j * S < mid[1] + radius; j++) {
        const c = town.cell(i, j);
        out.push({ box: { lo: c.lo, hi: c.hi }, m: town.terrain(c) });
      }
    return out;
  }
  // Large squares for light and shadow, small ones for the camera, which sees
  // only part of the circle it can turn in.
  const land = squares(town.S), near = patch ? squares(patch) : land;
  casters.push(...land.map(l => l.m));
  blockers.push(...land.map(l => l.m));

  // Where each object stands goes below the materials. The lighting pass has
  // no texture unit to spare for a table of its own.
  const places = new Float32Array(Math.ceil(objects.length / 1020) * 4080);
  objects.forEach((p, i) => places.set(p, i * 4));
  const mats = g.tex(1020, rows + places.length / 4080, gl.RGBA32F);
  let row = 0;
  for (const m of sources) {
    const a = raw(m.mats, Float32Array), h = a.length / 4080;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 1020, h, gl.RGBA, gl.FLOAT, a);
    row += h;
  }
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 1020, places.length / 4080, gl.RGBA, gl.FLOAT, places);
  // The ground has no material or instance buffers of its own.
  gl.vertexAttribI4ui(4, 0, 0, 0, 0);

  // All the objects in view go up in one buffer, those of one model together and
  // by the side they show.
  const streamed = batches.filter(b => !b.alone), stream = gl.createBuffer(), data = new ArrayBuffer(streamed.reduce((n, b) => n + b.boxes.length, 0) * STRIDE);
  const numbers = new Float32Array(data), whole = new Uint32Array(data);
  function gather(M, fwd) {
    let n = 0;
    for (const b of streamed) {
      const { boxes, counts, sides, seen } = b;
      counts.fill(0);
      b.first = n;
      for (let i = 0; i < boxes.length; i++) {
        const s = intersects(boxes[i], M) ? seen ? sideOf(fwd, boxes[i].at[3]) : 0 : 255;
        sides[i] = s;
        if (s < 255) counts[s]++;
      }
      for (let s = 0; s < SIDES; s++) if (counts[s]) for (let i = 0; i < boxes.length; i++) if (sides[i] === s) {
        const { at, id } = boxes[i], o = n++ * 5;
        numbers[o] = at[0]; numbers[o + 1] = at[1]; numbers[o + 2] = at[2]; numbers[o + 3] = at[3]; whole[o + 4] = id;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, stream);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, whole, 0, n * 5);
  }
  function draw(M, program, fwd) {
    let buildings = 0, tris = 0, draws = 0;
    gather(M, fwd);
    gl.useProgram(program);
    gl.uniformMatrix4fv(program.u.M.l, false, M);
    const some = (m, seen, side, count) => {
      if (seen) gl.drawElementsInstanced(gl.TRIANGLES, seen.sides[side][1], seen.type, seen.sides[side][0], count);
      else gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, count);
      draws++;
      tris += (seen ? seen.sides[side][1] : m.n) / 3 * count;
    };
    for (const { boxes, m, seen, alone, counts, first } of batches) {
      if (alone) {
        if (!intersects(boxes[0], M)) continue;
        if (boxes[0].building) buildings++;
        gl.uniform1i(program.u.first.l, m.first);
        gl.bindVertexArray(m.vao);
        some(m, seen, seen ? sideOf(fwd, boxes[0].at[3]) : 0, 1);
        continue;
      }
      let n = first, bound = false;
      for (let s = 0; s < SIDES; s++) if (counts[s]) {
        if (!bound) { gl.uniform1i(program.u.first.l, m.first); gl.bindVertexArray(m.vao); bound = true; }
        from(n);
        some(m, seen, s, counts[s]);
        n += counts[s];
      }
    }
    gl.uniform1i(program.u.first.l, LAND);
    for (const { box, m } of near) if (intersects(box, M)) {
      g.draw(m);
      draws++;
      tris += triangles(m);
    }
    return { buildings, tris, draws };
  }
  const low = Math.min(...land.map(l => l.box.lo[2])), high = Math.max(...batches.flatMap(b => b.boxes.map(q => q.hi[2])));
  return {
    D, mid, draw, mats, casters, blockers, events: [], floorZ: 0, planned: true,
    objects: rows * 1020, maps: T.maps, height: T.height, z: [low - 3, high + 3],
    // Where the pack has buildings: enough for a camera that stays put.
    area: D.area,
    stats: { buildings: D.buildings.length, plants: objects.length - D.buildings.length,
      cityTriangles: Math.round(batches.reduce((n, b) => n + b.m.n / 3 * b.boxes.length, 0)),
      packMB: Math.round(bytes.byteLength / 1e6), geometryMB: Math.round(geometryBytes / 1e6) },
  };
}
