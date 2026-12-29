// A planned town on sloping ground for the live renderer. It reads the packs
// that node odd.mjs pack writes for the baker, so both draw the same place.
// Same interface as loadCity in orbit-city.mjs, plus the ground.
import { townData } from './town-data.mjs';
import { Town } from './town-gl.mjs';
import { camera, sunDir } from './camera.mjs';
import { intersects, triangles } from './orbit-city.mjs';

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

export function loadTown(g, bytes, radius) {
  const gl = g.gl, T = townData(g, bytes, Infinity), { D, raw } = T, mid = D.mid;
  const objects = [], batches = [], casters = [], blockers = [], sources = [];
  let rows = 0, geometryBytes = 0;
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
    const shown = g.copies(m, new Float32Array(at.length));
    shown.ids = gl.createBuffer();
    gl.bindVertexArray(shown.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, shown.ids);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_INT, 4, 0);
    gl.vertexAttribDivisor(4, 1);
    batches.push({ boxes, m: shown, data: new Float32Array(at.length), ids: new Uint32Array(boxes.length) });
    casters.push(all);
    return all;
  }
  for (const b of D.buildings) { const all = add(b, [0, 0, b.F, 0], true); all.house = b; blockers.push(all); }
  for (const p of D.plants) {
    const at = Array.from(raw(p.at, Float32Array));
    add(p, at, false);
    // The baker blocks the sky with these lighter plants too.
    { const c = g.copies(g.uploadPacked({ ...p.low, buf: raw(p.low.buf), mats: null }), new Float32Array(at)); c.spots = at; blockers.push(c); }
  }
  if (objects.length > 65536 || rows * 340 >= LAND) throw Error('Scene exceeds the visibility buffer format');

  // The baker's own ground squares, for the same triangles.
  const town = new Town(g, { zoom: D.zoom, cam: camera(D.turn, D.zoom), sun: sunDir(D.turn), maps: T.maps,
    height: T.height, buildings: [], plants: [], org: { u: D.view.u0, v: D.view.v1 } });
  const land = [], S = town.S;
  for (let i = Math.floor((mid[0] - radius) / S); i * S < mid[0] + radius; i++)
    for (let j = Math.floor((mid[1] - radius) / S); j * S < mid[1] + radius; j++) {
      const c = town.cell(i, j);
      land.push({ box: { lo: c.lo, hi: c.hi }, m: town.terrain(c) });
    }
  casters.push(...land.map(l => l.m));
  blockers.push(...land.map(l => l.m));

  // Where each object stands goes below the materials. The lighting pass has
  // no texture unit to spare for a table of its own.
  const used0 = rows; rows += 64; const spare = 2040; const places = new Float32Array(Math.ceil((objects.length + spare) / 1020) * 4080); const placeRow = rows;
  objects.forEach((p, i) => places.set(p, i * 4));
  const mats = g.tex(1020, rows + places.length / 4080, gl.RGBA32F);
  let row = 0;
  for (const m of sources) {
    const a = raw(m.mats, Float32Array), h = a.length / 4080;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 1020, h, gl.RGBA, gl.FLOAT, a);
    row += h;
  }
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, placeRow, 1020, places.length / 4080, gl.RGBA, gl.FLOAT, places);
  // The ground has no material or instance buffers of its own.
  gl.vertexAttribI4ui(4, 0, 0, 0, 0);

  function draw(M, program) {
    let buildings = 0, tris = 0, draws = 0;
    gl.useProgram(program);
    gl.uniformMatrix4fv(program.u.M.l, false, M);
    for (const { boxes, data, ids, m } of batches) {
      let used = 0;
      for (const box of boxes) if (intersects(box, M)) {
        data.set(box.at, used * 4);
        ids[used++] = box.id;
        if (box.building) buildings++;
      }
      if (!used) continue;
      for (const [buffer, values] of [[m.at, data], [m.ids, ids]]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, values.byteLength, gl.STREAM_DRAW);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, values, 0, values.length / boxes.length * used);
      }
      m.count = used;
      gl.uniform1i(program.u.first.l, m.first);
      g.draw(m);
      draws++;
      tris += triangles(m);
    }
    gl.uniform1i(program.u.first.l, LAND);
    for (const { box, m } of land) if (intersects(box, M)) {
      g.draw(m);
      draws++;
      tris += triangles(m);
    }
    return { buildings, tris, draws };
  }
  let next = used0;
  function put(model, F) { const m = g.uploadPacked({ ...model, mats: null }); m.first = next * 340; const h = model.mats.length / 4080; gl.bindTexture(gl.TEXTURE_2D, mats.tex ?? mats); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, next, 1020, h, gl.RGBA, gl.FLOAT, model.mats); next += h; const p = [0, 0, F, 0], id = objects.length; objects.push(p); const all = g.copies(m, new Float32Array(p)), shown = g.copies(m, new Float32Array(4)); shown.ids = gl.createBuffer(); gl.bindVertexArray(shown.vao); gl.bindBuffer(gl.ARRAY_BUFFER, shown.ids); gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_INT, 4, 0); gl.vertexAttribDivisor(4, 1); gl.bindVertexArray(null); gl.texSubImage2D(gl.TEXTURE_2D, 0, id % 1020, placeRow + Math.floor(id / 1020), 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(p)); batches.push({ boxes: [{ ...placed(model, p), at: p, id, building: true }], m: shown, data: new Float32Array(4), ids: new Uint32Array(1) }); casters.push(all); blockers.push(all); all.batch = batches.at(-1); return all; }
  function take(all) { for (const L of [casters, blockers]) { const i = L.indexOf(all); if (i >= 0) L.splice(i, 1); } const i = batches.findIndex(b => b === all.batch || b.m.vbo === all.vbo); if (i >= 0) batches.splice(i, 1); }
  const low = Math.min(...land.map(l => l.box.lo[2])), high = Math.max(...batches.flatMap(b => b.boxes.map(q => q.hi[2])));
  return {
    D, mid, raw, put, take, land, batches, draw, mats, casters, blockers, events: [], floorZ: 0, planned: true,
    objects: rows * 1020, maps: T.maps, height: T.height, z: [low - 3, high + 3],
    // Where the pack has buildings: enough for a camera that stays put.
    area: D.area,
    stats: { buildings: D.buildings.length, plants: objects.length - D.buildings.length,
      cityTriangles: Math.round(batches.reduce((n, b) => n + b.m.n / 3 * b.boxes.length, 0)),
      packMB: Math.round(bytes.byteLength / 1e6), geometryMB: Math.round(geometryBytes / 1e6) },
  };
}
