// The buildings one sees from afar: those of the other places, and the farms and cottages out in the country. Used by
// the country's worker in the page and, for the file of them that is made once, by world/far.mjs in Node.
// REG_STEP: metres between two points of the country's ground
import { cos, hypot, sin } from '../core/sums.mjs';
import { starts } from '../core/time.mjs';
import { date, mark } from '../record.mjs';
export const REG_STEP = 16;
// Materials as far as they are used: packMesh() fills whole rows of a texture.
export function thin({ buf, mats, lo, hi }) {
  const u = new Uint32Array(buf);
  let n = 0;
  for (let i = 4; i < u.length; i += 5) if (u[i] >= n) n = u[i] + 1;
  return { buf, mats: mats.slice(0, n * 12), lo, hi };
}

// A farm out in the country: set on the ground like a house in a place, and its yard, which there would go into the
// ground's own map, laid over the ground in pieces small enough to follow it.
function outside(s, F, H, seed, settle, footing) {
  s.foot = footing(s);
  s.slabs = [];
  settle(s, F, H, seed);
  const L = s.slabs.sort((a, b) => a.z - b.z),
    mats = new Map();
  let k = 0;
  for (const q of L) {
    const key = q.type + q.c.join();
    let m = mats.get(key);
    if (m === undefined) mats.set(key, (m = s.material({ type: q.type, c: q.c, age: 0.25 })));
    const up = 0.05 + Math.min(0.1, q.z) * 1.1,
      put = (a, b, c, deep) => {
        const l = [
            [a, b],
            [b, c],
            [c, a],
          ].map(([p, q]) => hypot(p[0] - q[0], p[1] - q[1])),
          most = Math.max(...l);
        if (most > 4 && deep < 9) {
          const i = l.indexOf(most),
            [p, q, o] = i === 0 ? [a, b, c] : i === 1 ? [b, c, a] : [c, a, b],
            h = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          put(p, h, o, deep + 1);
          put(h, q, o, deep + 1);
          return;
        }
        s.tri([...a, H(...a) - F + up], [...b, H(...b) - F + up], [...c, H(...c) - F + up], m);
        k++;
      };
    put(...q.p, 0);
  }
  return k;
}
// The same kits as close by, with their own distant settings, and without the very small
// faces from details a kit always adds, even in its lightest version.
// say(meshes): called with some forty at a time. near: full models, for farms the eye is close to. kept: a file of
// packKept(), out of which comes whatever would turn out the same.
export async function distantBuildings(world, ids, say, { near = false, kept: file = null } = {}) {
  const [{ raise }, { packMesh }, G] = await Promise.all([
    import('../raise.mjs'),
    import('../../buildings/gpu-worker.mjs'),
    import('../world/region.mjs'),
  ]);
  let out = [];
  const { landOf } = await import('../world/level.mjs'),
    { settle, footing } = await import('../../buildings/land.mjs'),
    { lighter } = await import('./lighter.mjs'),
    lie = landOf(world),
    kept = new Map(),
    post = (i, j) => {
      const k = i * 4096 + j;
      let v = kept.get(k);
      if (v === undefined) kept.set(k, (v = lie(i * REG_STEP, j * REG_STEP)));
      return v;
    },
    drawn = (x, y) => {
      x /= REG_STEP;
      y /= REG_STEP;
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        v = y - j;
      return (
        (post(i, j) * (1 - u) + post(i + 1, j) * u) * (1 - v) + (post(i, j + 1) * (1 - u) + post(i + 1, j + 1) * u) * v
      );
    }; // the country's ground as it is drawn: straight between points 16 m apart
  const old = file && openKept(file),
    year = date(world).year - starts(world)[0], // since the game began
    same = (b, p, at) =>
      JSON.stringify([
        year,
        mark(b),
        at,
        p.poly,
        p.street,
        p.join,
        p.floor,
        p.far,
        p.far ? p.poly.map(q => drawn(...q)) : 0,
      ]);
  for (const id of ids) {
    const b = world.buildings[id],
      p = world.plots[b.plot],
      at = world.places[b.place].at,
      why =
        near || b.kit === 'shop' || b.kit === 'inn' /* their signs go by the whole street */ ? null : same(b, p, at);
    let s, got;
    {
      const m = why && old?.(id, why);
      if (m) {
        out.push(m);
        if (out.length >= 40) {
          say(out);
          out = [];
        }
        continue;
      }
    }
    const full = p.far && near;
    try {
      got = raise(world, id, p.far ? {} : { thin: 1.25, leaves: 64 });
      s = got.s;
      if (p.far) outside(s, p.floor, (x, y) => drawn(x + at[0], y + at[1]), b.seed, settle, footing);
      if (p.far && !full) lighter(s, { px: 0.55, leaves: 6 });
    } catch (error) {
      console.warn('Distant building', id, error.message);
      continue;
    }
    // Its smoke, moved as work.mjs does it.
    const cs = cos(got.a),
      sn = sin(got.a),
      smoke = (s.info?.smoke || []).map(([u, v, z, much]) => [
        got.at[0] + cs * u - sn * v,
        got.at[1] + sn * u + cs * v,
        z,
        much,
      ]);
    let n = 0;
    for (let i = 0; i < s.n; i++) {
      const f = s.pos,
        j = i * 9,
        a = f[j + 3] - f[j],
        c = f[j + 4] - f[j + 1],
        e = f[j + 5] - f[j + 2],
        u = f[j + 6] - f[j],
        v = f[j + 7] - f[j + 1],
        w = f[j + 8] - f[j + 2];
      if (!p.far && hypot(c * w - e * v, e * u - a * w, a * v - c * u) < 0.8) continue;
      f.copyWithin(n * 9, j, j + 9);
      s.mat[n] = s.mat[i];
      s.seed[n++] = s.seed[i];
    }
    s.n = n;
    if (!n) continue;
    out.push({
      ...thin(packMesh(s)),
      offset: [...at, p.floor ?? G.height(...p.poly[0])],
      place: b.place,
      id,
      far: !!p.far,
      full,
      mark: mark(b),
      smoke: smoke.length ? smoke : null,
      why,
    });
    if (out.length >= 40) {
      say(out);
      out = [];
    }
  }
  say(out);
}

// Many models in one piece of memory, with a line for each saying what it was made from: `why`, which has to be the
// same to the letter for it to be used again.
export function packKept(models, key) {
  const parts = [];
  let size = 0;
  const lay = a => {
    const o = size;
    parts.push([o, new Uint8Array(a.buffer ?? a, a.byteOffset ?? 0, a.byteLength)]);
    size += a.byteLength;
    return [o, a.byteLength];
  };
  const list = models.filter(m => m.why).map(({ buf, mats, ...m }) => ({ ...m, buf: lay(buf), mats: lay(mats) })),
    head = new TextEncoder().encode(JSON.stringify({ key, list })),
    from = 4 + head.length + ((4 - (head.length % 4)) % 4),
    all = new Uint8Array(from + size);
  new DataView(all.buffer).setUint32(0, head.length, true);
  all.set(head, 4);
  for (const [o, a] of parts) all.set(a, from + o);
  return all;
}
export const headOf = buffer => {
  const n = new DataView(buffer).getUint32(0, true);
  return [JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), 4 + n + ((4 - (n % 4)) % 4)];
};
function openKept(buffer) {
  const [{ list }, from] = headOf(buffer),
    by = new Map(list.map(m => [m.id, m]));
  return (id, why) => {
    const m = by.get(id);
    return m && m.why === why
      ? {
          ...m,
          buf: buffer.slice(from + m.buf[0], from + m.buf[0] + m.buf[1]),
          mats: new Float32Array(buffer.slice(from + m.mats[0], from + m.mats[0] + m.mats[1])),
        }
      : null;
  };
}
