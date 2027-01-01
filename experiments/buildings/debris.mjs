// A shard is rigid. Store its motion once, and index corners only when all
// attributes (including shard, material and procedural seed) agree. Retain the
// triangle order and winding for coincident faces. Also reads older fire packs.
export function indexDebris(bytes, centres) {
  return indexMesh(bytes, centres);
}

// Undamaged meshes can share the same indexer without a shard attribute.
export function indexMesh(bytes, centres) {
  const src = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  const n = src.length / 5,
    table = new Uint32Array(2 ** Math.ceil(Math.log2(2 * n)));
  const ids = new Map(),
    sites = [],
    index = new Uint32Array(n);
  const out = new Uint32Array(src.length),
    pieces = centres && new Uint32Array(n);
  let count = 0;
  for (let i = 0; i < n; i += 3) {
    let id = 0;
    if (centres) {
      const x = centres[i * 3],
        y = centres[i * 3 + 1],
        z = centres[i * 3 + 2];
      const key = x + ',' + y + ',' + z;
      id = ids.get(key);
      if (id === undefined) {
        id = ids.size;
        ids.set(key, id);
        sites.push(x, y, z);
      }
    }
    for (let j = i; j < i + 3; j++) {
      const k = j * 5;
      let h = id;
      for (let q = k; q < k + 5; q++) h = Math.imul(h ^ src[q], 16777619);
      let b = (h ^ (h >>> 16)) & (table.length - 1);
      while (table[b]) {
        const v = table[b] - 1,
          p = v * 5;
        if (
          (!pieces || pieces[v] === id) &&
          out[p] === src[k] &&
          out[p + 1] === src[k + 1] &&
          out[p + 2] === src[k + 2] &&
          out[p + 3] === src[k + 3] &&
          out[p + 4] === src[k + 4]
        )
          break;
        b = (b + 1) & (table.length - 1);
      }
      if (!table[b]) {
        for (let q = 0; q < 5; q++) out[count * 5 + q] = src[k + q];
        if (pieces) pieces[count] = id;
        table[b] = ++count;
      }
      index[j] = table[b] - 1;
    }
  }
  const buf = new Uint8Array(out.buffer, 0, count * 20);
  if (!pieces) return { buf, index };
  return { buf, ids: pieces.subarray(0, count), sites: new Float32Array(sites), index };
}

// Keep the original index order, including coincident faces. A different sort
// can change which material wins a depth tie. Every triangle belongs to one
// rigid piece, so testing its first vertex suffices.
export function compactDebris({ index, ids }, until, time, dest, first = 0, count = index.length) {
  let used = 0;
  for (let i = first; i < first + count; i += 3) {
    const a = index[i];
    if (until[ids[a]] <= time) continue;
    dest[used++] = a;
    dest[used++] = index[i + 1];
    dest[used++] = index[i + 2];
  }
  return used;
}

// Read the motion shader's shrink-to-zero times once per group of falls.
// A small guard covers rounding at the last sample. Invalid results always
// keep the piece alive. No guessing from impact time or the camera angle.
export function scheduleDebris(f, rgba, first) {
  const until = new Float32Array(f.m.pieces);
  let earliest = Infinity,
    last = 0;
  for (let i = 0; i < until.length; i++) {
    const t = rgba[(first + i) * 4];
    until[i] = Number.isFinite(t) && t > 0 ? t + 1 / 120 : Infinity;
    earliest = Math.min(earliest, until[i]);
    last = Math.max(last, until[i]);
  }
  f.plan = { until, next: earliest, last };
}

// Updating one large building all at once can stall the draw thread. Split
// only the index stream, preserving triangle order, materials and poses.
const CHUNK = 3 * 49152;

export function updateDebris(falls, scratch, upload) {
  let budget = 2 * CHUNK;
  for (const f of falls) {
    if (!f.plan || !f.live) continue;
    const plan = f.plan;
    if (f.t >= plan.last) {
      f.live = 0;
      continue;
    }
    if (f.t < plan.next) continue;
    let left = 0,
      next = Infinity;
    for (let j = 0; j < plan.until.length; j++) {
      const t = plan.until[j];
      if (t > f.t) {
        left++;
        next = Math.min(next, t);
      }
    }
    plan.next = Math.max(next, f.t + 0.18);
    // Don't rewrite the whole buffer for a handful of expired pieces.
    const previous = plan.kept ?? f.m.pieces;
    if (previous - left < 0.06 * previous) continue;
    plan.kept = left;
    if (!plan.parts) {
      plan.parts = [];
      for (let i = 0; i < f.m.n; i += CHUNK) {
        const n = Math.min(CHUNK, f.m.n - i);
        plan.parts.push({ first: i, n, live: n, due: null });
      }
    }
    for (const p of plan.parts) if (p.live) p.due ??= f.t;
  }
  // Oldest request first. A late refresh only submits extra zero-area
  // triangles. The final deadline still stops all draws immediately.
  while (budget) {
    let pick,
      part,
      age = -1;
    for (const f of falls)
      if (f.live && f.plan?.parts) {
        for (const p of f.plan.parts) {
          if (p.due === null || p.n > budget || f.t - p.due <= age) continue;
          pick = f;
          part = p;
          age = f.t - p.due;
        }
      }
    if (!part) break;
    budget -= part.n;
    part.due = null;
    scratch ||= new Uint32Array(CHUNK);
    const n = compactDebris(pick.m.source, pick.plan.until, pick.t, scratch, part.first, part.n);
    if (n < part.live) {
      pick.live -= part.live - n;
      part.live = n;
      if (n) upload(pick, part, scratch);
    }
  }
  return scratch;
}
