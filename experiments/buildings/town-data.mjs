import { indexDebris } from './debris.mjs';

export function readPack(A) {
  const length = new DataView(A).getUint32(0, true),
    D = JSON.parse(new TextDecoder().decode(new Uint8Array(A, 4, length)));
  const start = 4 + Math.ceil(length / 4) * 4;
  const raw = ([offset, bytes], Type = Uint8Array) => new Type(A, start + offset, bytes / Type.BYTES_PER_ELEMENT);
  return { D, raw };
}

// Shared by the sprite and free-camera experiments. The latter has one
// scene-wide material table, so only needs the indexed geometry here.
export function uploadDebris(g, f, raw, withMaterials = true) {
  const gl = g.gl;
  const d = f.sites
    ? { buf: raw(f.buf), ids: raw(f.ids), sites: raw(f.sites, Float32Array), index: raw(f.index) }
    : indexDebris(raw(f.buf), raw(f.centres, Float32Array));
  const fall = g.uploadPacked({ ...f, buf: d.buf, mats: withMaterials ? raw(f.mats, Float32Array) : null });
  const buffers = [];
  let bytes = fall.bytes + (withMaterials ? f.mats[1] : 0);
  const buffer = (data, target = gl.ARRAY_BUFFER) => {
    const buf = gl.createBuffer();
    buffers.push(buf);
    bytes += data.byteLength;
    gl.bindBuffer(target, buf);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return buf;
  };
  gl.bindVertexArray(fall.vao);
  fall.full = buffer(d.index, gl.ELEMENT_ARRAY_BUFFER);
  const words = a => new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4);
  fall.source = { index: words(d.index), ids: words(d.ids) };
  buffer(d.ids);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_INT, 4, 0);
  fall.sites = gl.createVertexArray();
  fall.pieces = d.sites.length / 3;
  gl.bindVertexArray(fall.sites);
  buffer(d.sites);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
  function dispose() {
    if (!buffers.length) return false;
    for (const buf of buffers) gl.deleteBuffer(buf);
    buffers.length = 0;
    gl.deleteVertexArray(fall.sites);
    g.drop(fall);
    return true;
  }
  return { fall, bytes, dispose };
}

// Views into the packed town. Only the meshes used by a bake need to be on the card.
// A recipe can use more than the cache budget. Trim between pictures, never mid-draw.
export function townData(g, A, budget = 128 * 1024 ** 2) {
  const { D, raw } = readPack(A);
  const up = m => g.uploadPacked({ ...m, buf: raw(m.buf), mats: raw(m.mats, Float32Array) });
  const G = { ...D.ground, F: raw(D.ground.F, Float32Array), U: raw(D.ground.U, Uint32Array), M: raw(D.ground.M) };
  const { GI, GR } = G;
  function field(r, x, y) {
    const nx = GI[r * 3],
      ny = GI[r * 3 + 1],
      step = GR[r * 4 + 2];
    const u = Math.max(0, Math.min(nx - 1.001, (x - GR[r * 4]) / step));
    const v = Math.max(0, Math.min(ny - 1.001, (y - GR[r * 4 + 1]) / step));
    const i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = GI[r * 3 + 2] + j * nx + i,
      F = G.F;
    return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + nx] * (1 - a) + F[k + nx + 1] * a) * b;
  }
  const height = (x, y) => field(x > 2 && y > 2 && x < GI[0] - 2 && y < GI[1] - 2 ? 0 : 1, x, y);
  const gl = g.gl,
    cache = new Map(),
    stats = { bytes: 0, peak: 0, uploads: 0, evictions: 0 };
  function trim() {
    for (const [m, c] of cache) {
      if (stats.bytes <= budget) break;
      cache.delete(m);
      gl.deleteBuffer(c.at);
      g.drop(c);
      stats.bytes -= c.bytes;
      stats.evictions++;
    }
  }
  const raise = (p, F) => [p[0], p[1], p[2] + F];
  function copy(m, F) {
    const mesh = up(m),
      c = g.copies(mesh, new Float32Array([0, 0, F, 0]));
    gl.deleteVertexArray(mesh.vao);
    c.lo = raise(m.lo, F);
    c.hi = raise(m.hi, F);
    c.bytes += m.mats[1] + 16;
    return c;
  }
  function resident(m, F) {
    let c = cache.get(m);
    if (c) cache.delete(m);
    else {
      c = copy(m, F);
      stats.uploads++;
      stats.bytes += c.bytes;
      stats.peak = Math.max(stats.peak, stats.bytes);
    }
    cache.set(m, c);
    return c;
  }
  function proxy(m, F) {
    const data = raw(m.buf, Float32Array),
      xyz = new Float32Array(m.n * 3);
    for (let j = 0, i = 0; i < data.length; i += 5) {
      xyz[j++] = data[i];
      xyz[j++] = data[i + 1];
      xyz[j++] = data[i + 2] + Math.fround(F);
    }
    return { xyz };
  }
  const B = D.buildings.map(b => {
    let model, prism;
    return {
      lo: raise(b.lo, b.F),
      hi: raise(b.hi, b.F),
      at: b.mid,
      get m() {
        return model || resident(b, b.F);
      },
      set m(v) {
        model = v;
      },
      get p() {
        return (prism ||= proxy(b.prism, b.F));
      },
      set p(v) {
        prism = v;
      },
    };
  });
  const P = D.plants.map(p => ({ full: up(p), low: up(p.low), at: raw(p.at, Float32Array) }));
  function event(e) {
    const base = D.buildings[e.b].F,
      f = e.fall;
    const { fall, bytes, dispose } = uploadDebris(g, f, raw);
    const stages = e.stages.map(s => ({ ...copy(s, base), p: proxy(s.prism, base) }));
    // The demonstration owns these one-shot meshes. Once the dust settles,
    // only the rubble stage belongs to the town.
    const temporary = stages.slice(0, 2);
    const transientBytes = bytes + temporary.reduce((n, m) => n + m.bytes, 0);
    function retire() {
      if (!dispose()) return;
      for (const m of temporary) {
        gl.deleteBuffer(m.at);
        g.drop(m);
      }
    }
    return { ...e, stages, fall, base, retire, transientBytes };
  }
  return { D, G, B, P, raw, height, maps: g.groundMaps(G), stats, trim, event };
}
