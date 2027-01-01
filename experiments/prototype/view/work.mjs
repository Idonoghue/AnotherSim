// Everything heavy that isn't drawing, off the main thread: reading a place's bake, making the lighter copies of each
// model, and raising new buildings from the record.
import { readPack } from '../../buildings/town-data.mjs';
import { packMesh } from '../../buildings/gpu-worker.mjs';
import { TYPES } from '../../buildings/glsl.mjs';
import { hire as worker } from '../core/game.mjs';
import { pairs } from './pairs.mjs';
const LEAF = TYPES.indexOf('leaf'),
  ground = new Map(); // place -> height(x, y)

// A copy of a packed model without slivers thinner than w metres and with one leaf in `keep`, enlarged to cover for the
// rest.
// far: what is drawn from a distance. block: what hides the sky and what the cursor is tested against.
export const FAR = { w: 0.12, keep: 3 },
  BLOCK = { w: 0.45, keep: 7 },
  CROWN = { w: 0.18, keep: 6 },
  CANOPY = { w: 0.5, keep: 9 };
export function slim(f, mats, { w, keep }) {
  const u = new Uint32Array(f.buffer, f.byteOffset, f.length),
    out = new Float32Array(f.length),
    v = new Uint32Array(out.buffer),
    grow = Math.sqrt(keep) * 0.95;
  let n = 0,
    leaves = 0;
  for (let i = 0; i < f.length; i += 15) {
    const leaf = mats[u[i + 4] * 12 + 3] === LEAF;
    if (leaf) {
      if (leaves++ % keep) continue;
    } else {
      const ax = f[i + 5] - f[i],
        ay = f[i + 6] - f[i + 1],
        az = f[i + 7] - f[i + 2],
        bx = f[i + 10] - f[i],
        by = f[i + 11] - f[i + 1],
        bz = f[i + 12] - f[i + 2],
        cx = bx - ax,
        cy = by - ay,
        cz = bz - az,
        nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx;
      if (
        nx * nx + ny * ny + nz * nz <
        w * w * Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz)
      )
        continue;
    }
    for (let k = 0; k < 15; k++) v[n + k] = u[i + k];
    if (leaf)
      for (let a = 0; a < 3; a++) {
        const m = (f[i + a] + f[i + 5 + a] + f[i + 10 + a]) / 3;
        for (let k = 0; k < 15; k += 5) out[n + k + a] = m + (f[i + k + a] - m) * grow;
      }
    n += 15;
  }
  return out.slice(0, n);
}
const field = ({ GI, GR, F }) => {
  const at = (r, x, y) => {
    const nx = GI[r * 3],
      ny = GI[r * 3 + 1],
      c = GR[r * 4 + 2],
      u = Math.max(0, Math.min(nx - 1.001, (x - GR[r * 4]) / c)),
      v = Math.max(0, Math.min(ny - 1.001, (y - GR[r * 4 + 1]) / c)),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = GI[r * 3 + 2] + j * nx + i;
    return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + nx] * (1 - a) + F[k + nx + 1] * a) * b;
  };
  return (x, y) => at(x > 2 && y > 2 && x < GI[0] - 2 && y < GI[1] - 2 ? 0 : 1, x, y);
}; // as townData() does it

async function load({ place, url }, say) {
  const r = await fetch(url);
  if (!r.ok) throw Error(`${(await r.text()) || r.statusText}`);
  const whole = +r.headers.get('content-length'),
    A = new Uint8Array(whole || 0),
    rd = r.body.getReader();
  let at = 0,
    B = A,
    told = 0;
  for (let c; !(c = await rd.read()).done;) {
    if (at + c.value.length > B.length) {
      const q = new Uint8Array(Math.max(B.length * 2, at + c.value.length));
      q.set(B);
      B = q;
    }
    B.set(c.value, at);
    at += c.value.length;
    if (whole && at / whole > told + 0.05) say((told = at / whole));
  }
  const pack = B.length === at ? B.buffer : B.slice(0, at).buffer,
    { D, raw } = readPack(pack),
    G = D.ground,
    F = raw(G.F, Float32Array),
    end = G.GI[3] * G.GI[4] + G.GI[5];
  const lie = { GI: G.GI, GR: G.GR, F: F.slice(0, end) };
  ground.set(place, field(lie));
  say(1, { lie, ids: D.buildings.map(b => b.id) });
  const light = m => {
    const f = raw(m.buf, Float32Array),
      a = raw(m.mats, Float32Array);
    return { far: slim(f, a, FAR), block: slim(f, a, BLOCK) };
  };
  const buildings = D.buildings.map(light),
    plants = D.plants.map(m => {
      // the trees and bushes of greenery.mjs bring their own light versions; few is for the eye alone, their shadows
      // keep the crown
      if (m.mid)
        return {
          far: raw(m.mid.buf, Float32Array).slice(),
          crown: raw(m.tiny.buf, Float32Array).slice(),
          canopy: raw(m.small.buf, Float32Array).slice(),
          few: /^(hedge|bracken)/.test(m.kind) ? null : pairs(raw(m.tiny.buf, Float32Array)),
        };
      const a = raw(m.mats, Float32Array),
        low = raw(m.low.buf, Float32Array),
        some = v => (v.length ? v : null),
        tree = m.hi[2] > 6 && m.n > 7500; // corners, not triangles
      return {
        far: light(m).far,
        crown: D.place && m.n > 750 && m.at[1] > 1600 ? some(slim(low, a, CROWN)) : null,
        canopy: tree ? some(slim(low, a, CANOPY)) : null,
      };
    }); // crown: for the wide view of a wooded place. canopy: for woods beyond it
  const uses = raw(G.M);
  let paving = 0;
  // how many kinds of paving the place knows
  for (let i = 0; i < uses.length; i++) if (uses[i] >= 20 + paving) paving = uses[i] - 19;
  return [
    { pack, buildings, plants, paving },
    [
      pack,
      ...buildings.flatMap(b => [b.far.buffer, b.block.buffer]),
      ...plants.flatMap(p => [p.far, p.crown, p.canopy, p.few].filter(Boolean).map(v => v.buffer)),
    ],
  ];
}
let kit;
// land.mjs opens files in Node only; the page's server leaves that import out
const tools = () => (kit ||= Promise.all([import('../raise.mjs'), import('../../buildings/land.mjs')]));
async function raise({ place, world, id }) {
  const [{ raise }, land] = await tools(),
    H = ground.get(place),
    b = world.buildings[id],
    p = world.plots[b.plot],
    o = world.places[place].at,
    poly = p.poly.map(([x, y]) => [x - o[0], y - o[1]]),
    r = raise(world, id),
    s = r.s;
  let F = p.floor;
  if (F == null) {
    const z = [];
    poly.forEach((a, i) => {
      if (p.street[i])
        for (const t of [0.1, 0.5, 0.9]) {
          const e = poly[(i + 1) % poly.length];
          z.push(H(a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t));
        }
    });
    F = Math.max(z.reduce((a, v) => a + v, 0) / z.length, Math.max(...z) - 0.45);
  } // as town() picks one
  if (land.footing) s.foot = land.footing(s);
  land.settle(s, F, H, b.seed);
  // Where its smoke rises, in the place's own frame, moved as turn() in lots.mjs moves the model. z stays above the
  // floor.
  const c = Math.cos(r.a),
    n = Math.sin(r.a),
    smoke = (s.info?.smoke || []).map(([u, v, z, much]) => [r.at[0] + c * u - n * v, r.at[1] + n * u + c * v, z, much]);
  const m = packMesh(s),
    f = new Float32Array(m.buf),
    far = slim(f, m.mats, FAR),
    block = slim(f, m.mats, BLOCK);
  return [
    {
      buf: m.buf,
      n: m.n,
      mats: m.mats,
      lo: m.lo,
      hi: m.hi,
      F,
      far,
      block,
      foot: s.foot,
      slabs: (s.slabs || []).sort((a, b) => a.z - b.z),
      stand: r.stand,
      smoke,
    },
    [m.buf, m.mats.buffer, far.buffer, block.buffer],
  ];
}
// A plot nobody has built on for years: brambles first, then elder and thorn. stage 1 to 3. Every bush stays where it
// was as more come.
async function wild({ place, poly, seed, stage }) {
  const [{ plant, KINDS }, { turnSeed }, { Scene, rng }] = await Promise.all([
      import('../../buildings/greenery.mjs'),
      import('../../buildings/leaf.mjs'),
      import('../../buildings/core.mjs'),
    ]),
    H = ground.get(place),
    s = new Scene(),
    r = rng(seed * 17 + 5),
    X = poly.map(p => p[0]),
    Y = poly.map(p => p[1]),
    [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)],
    within = (x, y) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
        if (
          poly[i][1] > y !== poly[j][1] > y &&
          x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]
        )
          c = !c;
      return c;
    },
    F = H((x0 + x1) / 2, (y0 + y1) / 2),
    mats = new Map(),
    n = Math.min(46, ((x1 - x0) * (y1 - y0)) / 8);
  for (let i = 0; i < n; i++) {
    const x = r.range(x0 + 1.4, x1 - 1.4),
      y = r.range(y0 + 1.4, y1 - 1.4),
      t = r(),
      when = r() * 2.7,
      k = t < 0.55 ? 'bramble' : t < 0.72 ? 'elder' : t < 0.9 ? 'hawthorn' : 'bracken',
      a = r() * 6.283,
      grow = stage - when;
    if (
      grow <= 0 ||
      ![
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ].every(([u, v]) => within(x + u, y + v))
    )
      continue;
    const m = plant(k + (i % KINDS[k].n))[1],
      q = Math.min(1.15, 0.62 + 0.32 * grow),
      c = Math.cos(a),
      d = Math.sin(a),
      z = H(x, y) - F - 0.05,
      at = o => [
        x + (c * m.pos[o] - d * m.pos[o + 1]) * q,
        y + (d * m.pos[o] + c * m.pos[o + 1]) * q,
        z + m.pos[o + 2] * q,
      ];
    for (let j = 0; j < m.n; j++) {
      const M = m.mats[m.mat[j]],
        key = k + m.mat[j];
      if (!mats.has(key)) mats.set(key, s.material({ ...M }));
      s.tri(
        at(j * 9),
        at(j * 9 + 3),
        at(j * 9 + 6),
        mats.get(key),
        m.seed[j] < 0 ? turnSeed(m.seed[j], c, d) : m.seed[j],
      );
    }
  }
  if (!s.n) return [null, []];
  const { packMesh: pack } = await import('../../buildings/gpu-worker.mjs'),
    m = pack(s),
    f = new Float32Array(m.buf),
    far = slim(f, m.mats, FAR),
    block = slim(f, m.mats, BLOCK);
  return [
    { buf: m.buf, n: m.n, mats: m.mats, lo: m.lo, hi: m.hi, F, far, block, foot: [], slabs: [], smoke: [] },
    [m.buf, m.mats.buffer, far.buffer, block.buffer],
  ];
}
if (typeof WorkerGlobalScope !== 'undefined')
  onmessage = async ({ data: q }) => {
    if (q.k === 'ground') {
      ground.set(q.place, field(q.lie));
      return;
    }
    if (q.more) {
      // Other packs than the base game: whatever is raised after this has them
      kit = tools().then(async t => {
        await t[0].join(q.more);
        return t;
      });
      return;
    }
    if (q.k === 'tools') {
      tools();
      return;
    }
    try {
      const [r, move] = await (q.k === 'load'
        ? load(q, (part, more) => postMessage({ n: q.n, part, ...more }))
        : q.k === 'wild'
          ? wild(q)
          : raise(q));
      postMessage({ n: q.n, r }, move);
    } catch (e) {
      postMessage({ n: q.n, error: e.message, stack: e.stack });
    }
  };
// The page's side of it. One worker reads the drawings; it and up to two helpers raise buildings, for a new game
// changes forty of Marrable's before it has begun. The helpers go home when there has been nothing to do for a while.
// work('load', { place, url }, part => ..., ids => ...): the second is called as soon as the ground is known, with the
// buildings that are in the drawing, and raising can begin.
// work('raise', o, null, null, true): this one before the others, for the picture lacks it. No worker is given more
// than two at a time, or whoever comes last waits for all.
export function crew() {
  const HELP = Math.max(0, Math.min(2, ((globalThis.navigator?.hardwareConcurrency || 4) / 4) | 0));
  let n = 0,
    leave = 0,
    helpers = [],
    over = false,
    stops = 0,
    line = [];
  const lies = new Map(); // lies: the ground of each place, for a worker that comes later
  const teach = (c, place) => {
    if (c.knows.has(place) || !lies.has(place)) return;
    c.w.postMessage({ k: 'ground', place, lie: lies.get(place) });
    c.knows.add(place);
  };
  const hire = () => {
    const c = { w: worker(new URL('./work.mjs', import.meta.url)), wait: new Map(), knows: new Set() };
    c.w.onerror = e => {
      const left = [...c.wait.values()];
      c.wait.clear();
      c.w.terminate();
      const again = ++stops < 4;
      if (c !== first) helpers = helpers.filter(h => h !== c);
      else if (again) first = hire(); // a new one learns the ground, or nothing would ever be raised again
      for (const q of left)
        if (again && q.k !== 'load') line.unshift(q);
        else q.no(Error('the building worker stopped: ' + (e.message || 'could not load')));
      pump();
    };
    c.w.onmessage = ({ data: d }) => {
      const q = c.wait.get(d.n);
      if (!q) return;
      if (d.lie) {
        lies.set(q.o.place, d.lie);
        c.knows.add(q.o.place);
        for (const h of helpers) {
          h.knows.delete(q.o.place);
          teach(h, q.o.place);
        }
        return q.begin?.(d.ids);
      }
      if (d.part !== undefined) return q.part?.(d.part);
      c.wait.delete(d.n);
      d.error ? q.no(Object.assign(Error(d.error), { stack: d.stack })) : q.yes(d.r);
      pump();
      rest();
    };
    c.w.postMessage({ k: 'tools' });
    return c;
  };
  const send = (c, q) => {
      if (q.k !== 'load') teach(c, q.o.place);
      c.wait.set(++n, q);
      c.w.postMessage({ k: q.k, n, ...q.o });
    },
    rest = () => {
      clearTimeout(leave);
      if (helpers.length && !line.length && ![first, ...helpers].some(c => c.wait.size))
        leave = setTimeout(() => {
          for (const h of helpers) h.w.terminate();
          helpers = [];
        }, 15000);
    };
  let first = hire();
  const loads = c => [...c.wait.values()].some(q => q.k === 'load');
  const pump = () => {
    while (line.length && !over) {
      const free = [first, ...helpers]
        .filter(c => c.wait.size < 2 && (!loads(c) || !helpers.length))
        .sort((a, b) => a.wait.size - b.wait.size)[0];
      if (!free) return;
      send(free, line.shift());
    }
  };
  return Object.assign(
    (k, o, part, begin, soon) =>
      new Promise((yes, no) => {
        if (over) return;
        clearTimeout(leave);
        if (k === 'load') while (helpers.length < HELP) helpers.push(hire());
        const q = { k, o, yes, no, part, begin, soon: !!soon };
        if (k === 'load') return send(first, q);
        if (!soon) line.push(q);
        else {
          const i = line.findIndex(q => !q.soon);
          line.splice(i < 0 ? line.length : i, 0, q);
        }
        pump();
      }),
    {
      stop: () => {
        over = true;
        clearTimeout(leave);
        for (const c of [first, ...helpers]) c.w.terminate();
      },
    },
  );
}
