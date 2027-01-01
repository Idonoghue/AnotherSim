// The worker that makes half-built houses ready for the picture, as view/work.mjs makes finished ones. sites.mjs asks;
// one at a time.
// in: { n, world: the slice raise() needs, id, p, down, floor, ground: { x0, y0, nx, ny, a } heights a metre apart in
// the place's frame }   out: { n, m, stands, store, ladder }
import { raise } from '../raise.mjs';
import { fits } from '../core/room.mjs';
import { half } from './building.mjs';
import { slim, FAR, BLOCK } from '../view/work.mjs';
import { marketPlan } from '../kits/market-plan.mjs';
import { yard } from './doors.mjs';
import { groundOf } from './ground.mjs';
import { packMesh } from '../../buildings/gpu-worker.mjs';
import * as land from '../../buildings/land.mjs';
// whole: a finished building instead of a half-built one, without what `leave` names. Then { n, m, life: what was left
// out, in the place's frame }. box: bounds to keep, so that the light round it isn't worked out again.
export function ready({ world, id, p, down, floor: F, ground: g, whole, leave, box, only, notes }) {
  const b = world.buildings[id],
    q = world.plots[b.plot],
    at = world.places[b.place].at,
    H = (x, y) => {
      const u = Math.max(0, Math.min(g.nx - 1.001, x - g.x0)),
        v = Math.max(0, Math.min(g.ny - 1.001, y - g.y0)),
        i = u | 0,
        j = v | 0,
        a = u - i,
        c = v - j,
        k = j * g.nx + i;
      return (g.a[k] * (1 - a) + g.a[k + 1] * a) * (1 - c) + (g.a[k + g.nx] * (1 - a) + g.a[k + g.nx + 1] * a) * c;
    };
  if (whole) {
    const r = raise(world, id, leave && { leave }),
      s = r.s;
    s.foot = land.footing(s);
    land.settle(s, F, H, b.seed);
    const c = Math.cos(r.a),
      n = Math.sin(r.a),
      put = ([x, y, z]) => [r.at[0] + c * x - n * y, r.at[1] + n * x + c * y, z],
      smoke = (s.info?.smoke || []).map(([x, y, z, k]) => [...put([x, y, z]), k]),
      life = (s.info?.life || []).map(e => ({ ...e, at: put(e.at), a: r.a + (e.rot * Math.PI) / 2 }));
    const m = packMesh(s),
      f = new Float32Array(m.buf),
      far = slim(f, m.mats, FAR),
      block = slim(f, m.mats, BLOCK);
    return {
      m: {
        buf: m.buf,
        n: m.n,
        mats: m.mats,
        lo: box?.lo || m.lo,
        hi: box?.hi || m.hi,
        F,
        far,
        block,
        foot: s.foot,
        slabs: (s.slabs || []).sort((a, b) => a.z - b.z),
        stand: r.stand,
        smoke,
      },
      life,
      yard: leave
        ? yard(
            { full: m.buf },
            q.poly.map(([x, y]) => [x - at[0], y - at[1]]),
            q.street,
            s.info?.through?.map(put),
          )
        : null,
      halt: null,
    };
  }
  if (notes) {
    // only where the washing hangs and the hens are, from the triangles themselves
    const { s } = raise(world, id, { notes: [] }),
      washing = [],
      hens = [],
      v = (i, k) => [s.pos[i * 9 + k * 3], s.pos[i * 9 + k * 3 + 1], s.pos[i * 9 + k * 3 + 2]];
    for (const [kind, a, z] of s.notes) {
      if (kind === 'hens' && z > a) {
        const p = v(a, 0);
        let x = 0,
          y = 0;
        for (let i = a; i < z; i++) {
          const q = v(i, 0);
          x += q[0];
          y += q[1];
        }
        hens.push([x / (z - a), y / (z - a), (z - a) >> 1]);
      }
      if (kind === 'washing')
        for (let i = a; i + 1 < z; i++) {
          const A = v(i, 0),
            B = v(i, 1),
            D = v(i, 2),
            E = v(i + 1, 2),
            w = Math.hypot(B[0] - A[0], B[1] - A[1]),
            h = D[2] - A[2];
          if (A[2] < 0.5 || h < 0.35 || h > 1.5 || w < 0.25 || w > 1.7 || Math.abs(A[2] - B[2]) > 0.2) continue;
          const x = (D[0] + E[0]) / 2,
            y = (D[1] + E[1]) / 2,
            drop = H(x, y) - F;
          washing.push([
            x,
            y,
            F + drop + (D[2] + E[2]) / 2 - h,
            w,
            h,
            Math.atan2(B[1] - A[1], B[0] - A[0]),
            s.mats[s.mat[i]].c,
          ]);
          i++;
        }
    }
    return { yard: { washing, hens }, m: null };
  }
  const full = raise(world, id).s,
    foot = land.footing(full);
  full.foot = foot;
  const h = half(full, foot, { poly: q.poly.map(([x, y]) => [x - at[0], y - at[1]]), street: q.street }, p, {
      down,
      only,
      seed: b.seed,
    }),
    s = h.s;
  s.masses = full.masses;
  land.settle(s, F, H, b.seed);
  const m = packMesh(s),
    f = new Float32Array(m.buf),
    far = slim(f, m.mats, FAR),
    block = slim(f, m.mats, BLOCK);
  return {
    m: {
      buf: m.buf,
      n: m.n,
      mats: m.mats,
      lo: m.lo,
      hi: m.hi,
      F,
      far,
      block,
      foot,
      slabs: (s.slabs || []).sort((a, b) => a.z - b.z),
      smoke: [],
    },
    stands: h.stands,
    store: h.store,
    ladder: h.ladder,
    level: h.level,
  };
}
// The way for carts into each farmyard, from the lane, in region metres. Only a region that lays its farms out by
// kits/farm-plan.mjs has them.
async function yardWays(q) {
  const o = {};
  let K;
  try {
    K = await import('../kits/farm-plan.mjs');
  } catch {
    return o;
  }
  for (const f of q.farms)
    try {
      const p = fits('farmyard', f.poly, f.street),
        W = f.style && p && K.farmPlan(f.style.split('-')[0], f.seed, p.W, p.D).way;
      if (!W?.length) continue;
      const c = Math.cos(p.a),
        s = Math.sin(p.a);
      o[f.id] = W.map(([x, y]) => [p.at[0] + c * x - s * y, p.at[1] + s * x + c * y]);
    } catch {
      /* it goes straight in */
    }
  return o;
}
if (typeof WorkerGlobalScope !== 'undefined')
  onmessage = ({ data: q }) => {
    try {
      if (q.farms) {
        yardWays(q).then(ways => postMessage({ n: q.n, ways }));
        return;
      }
      if (q.market) {
        const plan = marketPlan(q.market.outline, q.market.street, q.market.seed),
          ground = groundOf(plan, q.market.outline, q.market.street);
        postMessage({ n: q.n, plan, ground }, [ground.D.buffer]);
        return;
      }
      const r = ready(q);
      if (r.m === null) {
        postMessage({ n: q.n, yard: r.yard });
        return;
      }
      if (r.yard) {
        r.halt = r.yard.findIndex(p => p.stop);
        r.yard = r.yard.map(p => [p[0], p[1]]);
      }
      postMessage({ n: q.n, ...r }, [r.m.buf, r.m.mats.buffer, r.m.far.buffer, r.m.block.buffer]);
    } catch (e) {
      postMessage({ n: q.n, error: e.stack || String(e) });
    }
  };
