// Resident city layout, shared geometry, separate sets of camera and shadow
// instances. The camera pivots in place so its swept neighbourhood is fixed.
import { readPack, uploadDebris } from './town-data.mjs';

const FLOOR = .15;
const translate = (p, a) => p.map((v, i) => v + a[i]);
export const triangles = m => m.n * (m.count || 1) / 3;

export function intersects({ lo, hi }, M) {
  for (let i = 0; i < 2; i++) {
    let a = M[12 + i], b = a;
    for (let j = 0; j < 3; j++) {
      const x = M[j * 4 + i] * lo[j], y = M[j * 4 + i] * hi[j];
      a += Math.min(x, y);
      b += Math.max(x, y);
    }
    if (a > 1.001 || b < -1.001) return false;
  }
  return true;
}

function radiusOf(box) {
  return Math.hypot(Math.max(0, box.lo[0], -box.hi[0]), Math.max(0, box.lo[1], -box.hi[1]));
}

export function layout(D, radius) {
  const groups = new Map(), targets = [];
  let total = 0, local = 0, count = 0;
  function add(id, at, slot) {
    const model = D.models[id];
    total += model.n / 3;
    const box = { lo: translate(model.lo, at), hi: translate(model.hi, at), at, id, building: !!slot?.building };
    if (slot?.event !== undefined) {
      targets[slot.event] = box;
      return;
    }
    // The sun stays above 40 degrees. Allow for offscreen high-rise casters
    // as well as walls projecting into view past their ground footprint.
    if (radiusOf(box) > radius + Math.max(0, box.hi[2]) * 1.4) return;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(box);
    local += model.n / 3;
    if (box.building) count++;
  }
  for (const block of D.blocks) {
    add(block.street, [block.x, block.y, 0, 0]);
    for (const slot of block.lots) add(slot.m, [block.x, block.y, FLOOR, 0], slot);
  }
  if (D.events.length !== 12 || new Set(targets.filter(Boolean)).size !== 12 || targets.length !== 12)
    throw Error('Expected twelve separate lots at the incident');
  return { groups, targets, total, local, count };
}

export function loadCity(g, bytes, radius) {
  const { D, raw } = readPack(bytes);
  const { groups, targets, total, local, count } = layout(D, radius);
  const gl = g.gl, cache = new Map(), sources = [], batches = [], casters = [];
  let rows = 0, geometryBytes = 0;
  function register(m, model) {
    m.first = rows * 340;
    rows += model.mats[1] / (1020 * 16);
    sources.push(model);
    return m;
  }
  function mesh(id) {
    if (!cache.has(id)) {
      const model = D.models[id];
      const m = g.uploadPacked({ ...model, mats: null, buf: raw(model.buf) });
      if (model.index) {
        const index = raw(model.index);
        m.elements = gl.createBuffer();
        m.indexType = model.short ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.elements);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
        m.bytes += index.byteLength;
      }
      cache.set(id, register(m, model));
      geometryBytes += m.bytes;
    }
    return cache.get(id);
  }
  for (const [id, boxes] of groups) {
    const m = mesh(id), data = new Float32Array(boxes.flatMap(b => b.at));
    casters.push(g.copies(m, data));
    batches.push({ boxes, data, m: g.copies(m, data) });
  }
  // Only the twelve burning lots change topology. Never leave their
  // original models in the long-lived shadow map.
  const events = D.events.map((e, i) => {
    const box = targets[i];
    const original = g.copies(mesh(box.id), new Float32Array(box.at));
    const stages = e.stages.map(id => g.copies(mesh(id), new Float32Array([0, 0, FLOOR, 0])));
    const model = D.models[e.fall], { fall, bytes } = uploadDebris(g, model, raw, false);
    geometryBytes += bytes;
    register(fall, model);
    const first = (i + 1) << 24;
    for (const m of [original, ...stages, fall]) m.first += first;
    return { ...e, ...box, at: e.at, base: FLOOR, original, stages, fall };
  });
  const pieces = events.reduce((n, e) => n + e.fall.pieces, 0);
  if (pieces > 65536 || rows * 340 >= 2 ** 24) throw Error('Scene exceeds the visibility buffer format');
  const mats = g.tex(1020, rows, gl.RGBA32F);
  let row = 0;
  for (const m of sources) {
    const a = raw(m.mats, Float32Array), h = a.length / 4080;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 1020, h, gl.RGBA, gl.FLOAT, a);
    row += h;
  }

  function draw(M, program) {
    let buildings = 0, tris = 0, draws = 0;
    gl.useProgram(program);
    gl.uniformMatrix4fv(program.u.M.l, false, M);
    for (const { boxes, data, m } of batches) {
      let used = 0;
      for (const box of boxes) if (intersects(box, M)) {
        data.set(box.at, used);
        used += 4;
        if (box.building) buildings++;
      }
      if (!used) continue;
      if (boxes.length > 1) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.at);
        gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.STREAM_DRAW);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, used);
        m.count = used / 4;
      }
      gl.uniform1i(program.u.first.l, m.first);
      g.draw(m);
      draws++;
      tris += triangles(m);
    }
    return { buildings, tris, draws };
  }
  return {
    mid: D.mid, draw, mats, casters, events, floorZ: FLOOR,
    stats: {
      blocks: D.blocks.length, buildings: D.buildings, cityTriangles: total, meshes: D.models.length,
      staticNeighbours: count, staticTriangles: local, pieces, fallingTriangles: events.reduce((n, e) => n + triangles(e.fall), 0),
      packMB: Math.round(bytes.byteLength / 1e6), geometryMB: Math.round(geometryBytes / 1e6),
    },
  };
}
