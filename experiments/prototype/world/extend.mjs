// New plots, and new streets if they are needed, in a world that is already running. Nothing that exists is moved or
// renumbered. Browser-safe.
//   extend(world, { place, homes, near?: [x, y] in region metres, owner?, use?, since?, few?, shown? }) -> { ok: true,
//   homes, plots: [ids], streets: [ids], fields: [ids], left: [ids], rebake, each, drawing } or { ok: false, why }
// To see a plan before anything is done, ask on a copy of the world (page/build/work.mjs). since: the month the plan
// was first drawn, so that it stays the same plan while months go by. few: take what room there is, even if it is less
// than half of what was asked for.
// each: what every plot was cut for, in the order of plots: { kit, homes, Q }, Q the rectangle a building would have,
// in region metres. drawing: a mark of this very plan. shown: such a mark; if the plan would now be another one, it is
// refused and nothing changes.
// use: 'works' asks instead for one plot big enough for a kiln, a foundry or at least a creamery, the biggest there is
// room for. homes is then ignored and comes back as 0, and `size` says [width, depth].
// kit: 'inn' asks for one plot, of the size such a building wants, beside a street there is already and at the spot
// pointed at, or says that no street runs there. homes is then what the building would hold.
// It looks first for room along the streets there are, then draws streets off them, one at a time, until there is room
// for that many homes. A refusal changes nothing.
// rebake: true when a street was drawn, because streets are part of a place's baked ground. Plots alone never need it.
// fields: the parts cut off those that the new plots and streets lie on (or a whole field, where nobody could farm the
// rest). They are gone from the record at once. left: what goes on as fields, under the old id where there is one part.
import { divide, gateFor } from './divide.mjs';
import * as R from '../record.mjs';
import * as G from './region.mjs';
import { fits, homesIn } from '../core/room.mjs';
import { rng } from '../../buildings/core.mjs';
import { nearest } from '../../planning/geo.mjs';
import { dist, inPoly, mean, toSeg, sub, unit, left, add, mixp } from '../../buildings/parcels.mjs';
import {
  netOf,
  blocks,
  banks,
  cutPlots,
  onStreet,
  seat,
  gradeStreets,
  addStreets,
  addPlot,
  spaced,
  stopShort,
  trackStrips,
  overlaps,
} from './lay.mjs';
import { atan2, cos, hypot, sin } from '../core/sums.mjs';
import { G as GAME } from '../core/game.mjs';
import { choose } from '../core/time.mjs';
const REACH = 210,
  NEAR = 14 /* metres from the spot pointed at to a plot for one building */,
  ROW = { cls: 'street', w: 5.4, walk: 1.2, row: 7.8 },
  LANE = { cls: 'lane', w: 4.6, walk: 0, row: 4.6 },
  ROWS = { holm: 0.6, stennet: 0.7, marrable: 0.5 }; // ROWS: the share of new street sides cut for terraces, by place
const KITS = {
  terrace: ['terrace', 'cottage', 'shop'],
  shop: ['shop', 'cottage'],
  inn: ['inn', 'shop', 'cottage'],
  cottage: ['cottage', 'shop'],
  villa: ['villa', 'cottage'],
};

const markOf = o => {
  let a = 2166136261,
    b = 5381;
  for (const c of JSON.stringify(o)) {
    const k = c.charCodeAt(0);
    a = Math.imul(a ^ k, 16777619);
    b = (Math.imul(b, 33) + k) | 0;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};
// The fields under these new plots and streets are divided: see divide.mjs. taken: what was cut off them, or the whole
// of a field nobody could farm the rest of; left: what goes on as fields.
function fieldsUnder(w, plots, streets) {
  const strip = (s, i) => {
      const a = s.pts[i - 1],
        b = s.pts[i],
        n = left(unit(sub(b, a))),
        h = s.w / 2 + (s.walk || 0);
      return [add(a, n, -h), add(b, n, -h), add(b, n, h), add(a, n, h)];
    },
    pieces = [
      ...plots.map(id => {
        const p = w.plots[id],
          q = p.poly.length,
          k = p.poly
            .map((a, i) => [p.street[i] ? dist(a, p.poly[(i + 1) % q]) : -1, i])
            .sort((a, b) => b[0] - a[0])[0][1],
          u = sub(p.poly[(k + 1) % q], p.poly[k]);
        return { on: p.on, a: atan2(u[1], u[0]), shape: p.poly };
      }),
      ...streets.flatMap(id => {
        const s = w.streets[id];
        return s.pts
          .slice(1)
          .map((b, i) => ({ on: id, a: atan2(b[1] - s.pts[i][1], b[0] - s.pts[i][0]), shape: strip(s, i + 1) }));
      }),
    ],
    live = o => Object.values(o || {}).filter(q => q.gone == null);
  const reach = P =>
      P.reduce(
        (b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])],
        [1e9, 1e9, -1e9, -1e9],
      ),
    touch = (a, b, m = 0) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m,
    all = live(w.fields).map(f => ({ f, b: reach(f.poly) })),
    out = { taken: [], left: [] },
    ours = reach(pieces.flatMap(p => p.shape));
  // What leads to a gate in the hedge of this field: a street or road along it, the end of a street, or a field that
  // has a gate itself, best of the same farm
  const leads = (f, b) => {
    const ways = [
        ...live(w.streets)
          .filter(s => !s.bridge && s.cls !== 'steps' && s.cls !== 'path')
          .map(s => ({ pts: s.pts, half: s.w / 2 + (s.walk || 0), v: 0 })),
        ...Object.values(w.roads || {}).map(r => ({ pts: r.pts, half: 5.1, v: 0.2 })),
      ].filter(q => touch(reach(q.pts), b, 30)),
      lots = live(w.plots).filter(p => touch(reach(p.poly), b, 12)),
      beside = all.filter(q => q.f !== f && q.f.gone == null && q.f.gate && q.f.kind !== 'fold' && touch(q.b, b, 9)),
      built = q => lots.some(l => inPoly(l.poly, q));
    const shut = (p, n) => [1, 3, 5].some(k => built(add(p, n, k))),
      way = (p, n) => {
        let v = null;
        for (const q of ways) {
          const e = nearest(q.pts, ...p),
            end = q.pts.some(
              (z, i) =>
                (!i || i === q.pts.length - 1) &&
                dist(z, p) < q.half + 7 &&
                (z[0] - p[0]) * n[0] + (z[1] - p[1]) * n[1] > 0,
            );
          if ((e.d < q.half + 4.6 && (e.x - p[0]) * n[0] + (e.y - p[1]) * n[1] > 0) || end)
            v = Math.min(v ?? 9, q.v + (end ? 0.3 : 0));
        }
        if (v != null) return v;
        const g = beside.find(q => q.f.gone == null && [2, 4].some(k => inPoly(q.f.poly, add(p, n, k))));
        return g ? (g.f.farm === f.farm ? 3 : 8) : null;
      };
    return { way, shut };
  };
  for (const { f, b } of all.filter(q => touch(q.b, ours))) {
    const mine = pieces.filter(
      p => touch(reach(p.shape), b) && (overlaps(p.shape, f.poly, 0.5) || inPoly(f.poly, mean(p.shape))),
    );
    if (!mine.length) continue;
    // What lies one way along one street without a gap is cut off together
    const groups = [];
    for (const p of mine) {
      const turn = g => {
        const d = Math.abs(g.a - p.a) % Math.PI;
        return Math.min(d, Math.PI - d);
      };
      let g = groups.find(
        g => g.on === p.on && turn(g) < 0.14 && g.shapes.some(q => touch(reach(q), reach(p.shape), 12)),
      );
      if (!g) groups.push((g = { on: p.on, a: p.a, shapes: [] }));
      g.shapes.push(p.shape);
    }
    const D = f.kind === 'fold' ? { keep: [] } : divide(f.poly, groups, { gate: f.gate, ...leads(f, b) });
    if (D.keep.length && !D.take.length) continue;
    /* no more than grazed */ const q = R.divideField(
      w,
      f.id,
      D.keep.length ? [...D.keep, ...D.take.map(poly => ({ poly, taken: true }))] : [{ poly: f.poly, taken: true }],
      'built over',
    );
    out.taken.push(...q.taken.map(x => x.id));
    out.left.push(...q.left.map(x => x.id));
  }
  // A neighbour whose way in was over the ground that was taken gets a gate where something still leads to it
  for (const { f, b } of all)
    if (
      f.gone == null &&
      f.gate &&
      f.kind !== 'fold' &&
      !out.left.includes(f.id) &&
      out.taken.some(id => w.fields[id].poly.some((p, i, P) => toSeg(f.gate, p, P[(i + 1) % P.length]) < 1.2))
    ) {
      const { way, shut } = leads(f, b),
        k = f.poly
          .map((p, i) => [toSeg(f.gate, p, f.poly[(i + 1) % f.poly.length]), i])
          .sort((p, q) => p[0] - q[0])[0][1],
        u = unit(sub(f.poly[(k + 1) % f.poly.length], f.poly[k]));
      if (way(f.gate, [u[1], -u[0]]) == null) {
        const gate = gateFor(f.poly, null, way, shut);
        if (gate) R.addField(w, { ...f, gate });
      }
    }
  return out;
}

// what was worked out for the spot asked about last: a slider asks about one spot many times. Only a memory, known by
// everything it depends on; forgetting it changes nothing
let last = { of: '' };
export function extend(
  w,
  { place, homes = 12, near, owner = 'administration', use = 'homes', kit, since, few, shown } = {},
) {
  const P = w.places[place],
    no = why => ({ ok: false, why });
  if (!P) return no('There is no such place');
  const works = use === 'works',
    one = kit && GAME.kits[kit]?.size;
  if (kit && !one) return no('Nobody here can build that');
  if (works || one) homes = 1;
  if (!(homes >= 1)) return no('Say how many homes there should be room for');
  const [ox, oy] = P.at,
    { W, D } = P,
    loc = p => [p[0] - ox, p[1] - oy],
    T = loc(near || P.centre || [ox + W / 2, oy + D / 2]),
    full = netOf(w, place),
    z = (x, y) => G.height(x + ox, y + oy),
    g = {
      id: place,
      at: P.at,
      W,
      D,
      z,
      h: { at: z },
      brook: [
        [-6000, -6000],
        [-6000, -5900],
      ],
      near: false,
    };
  if (T[0] < 4 || T[1] < 4 || T[0] > W - 4 || T[1] > D - 4)
    return no(`That is outside the land surveyed round ${P.name}`);
  // Only what lies round the chosen spot matters: a box about it.
  const box = [
      Math.max(1, T[0] - REACH),
      Math.max(1, T[1] - REACH),
      Math.min(W - 1, T[0] + REACH),
      Math.min(D - 1, T[1] + REACH),
    ],
    area = [
      [box[0], box[1]],
      [box[2], box[1]],
      [box[2], box[3]],
      [box[0], box[3]],
    ],
    hits = (ps, pad = 0) => {
      let a = 1e9,
        b = 1e9,
        c = -1e9,
        d = -1e9;
      for (const [x, y] of ps) {
        a = Math.min(a, x);
        b = Math.min(b, y);
        c = Math.max(c, x);
        d = Math.max(d, y);
      }
      return a < box[2] + pad && b < box[3] + pad && c > box[0] - pad && d > box[1] - pad;
    };
  const old = R.plotsIn(w, place)
      .map(p => p.poly.map(loc))
      .filter(p => hits(p)),
    track = Object.values(w.things || {})
      .filter(q => q.kind === 'railway' && q.gone == null && q.place === place)
      .flatMap(q => trackStrips(q.pts.map(loc)))
      .filter(p => hits(p)),
    shy = [...banks(g), ...track].filter(p => hits(p));
  let net = { nodes: full.nodes, edges: full.edges.filter(e => hits(e.pts, 10)), degree: full.degree };
  if (!net.edges.length) return no('There is no street near enough to begin from');
  // What is in the way, every 2 m: 1 a plot, 2 a street, 3 water, marsh or railway, 4 a plot of this plan.
  const nx = Math.floor((box[2] - box[0]) / 2) + 1,
    ny = Math.floor((box[3] - box[1]) / 2) + 1,
    mask = new Uint8Array(nx * ny),
    each = (p, f) => {
      let a = 1e9,
        b = 1e9,
        c = -1e9,
        d = -1e9;
      for (const [x, y] of p) {
        a = Math.min(a, x);
        b = Math.min(b, y);
        c = Math.max(c, x);
        d = Math.max(d, y);
      }
      for (let j = Math.max(0, Math.ceil((b - box[1]) / 2)); j < ny && box[1] + j * 2 <= d; j++)
        for (let i = Math.max(0, Math.ceil((a - box[0]) / 2)); i < nx && box[0] + i * 2 <= c; i++)
          if (inPoly(p, [box[0] + i * 2, box[1] + j * 2])) f(j * nx + i);
    };
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = box[0] + i * 2 + ox,
        y = box[1] + j * 2 + oy;
      if (G.RIVER.d(x, y) < G.HALF + 14 || G.BROOK.d(x, y) < 10 || G.marsh(x, y) > 0.5) mask[j * nx + i] = 3;
    }
  for (const p of track) each(p, k => (mask[k] = 3));
  for (const p of old) each(p, k => (mask[k] = 1));
  const bare = mask.slice();
  const pave = e => {
    const r = e.row / 2;
    for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1],
        b = e.pts[i],
        u = unit(sub(b, a)),
        n = left(u),
        c = add(a, u, -r),
        d = add(b, u, r);
      each([add(c, n, -r), add(d, n, -r), add(d, n, r), add(c, n, r)], k => {
        if (mask[k] !== 1) mask[k] = 2;
      });
    }
  };
  net.edges.forEach(pave);
  const at = p => {
    const i = Math.round((p[0] - box[0]) / 2),
      j = Math.round((p[1] - box[1]) / 2);
    return i < 0 || j < 0 || i >= nx || j >= ny ? 3 : mask[j * nx + i];
  };

  // Cut plots with the streets as they stand, and count what they would hold.
  const salt = w.seed * 1000 + 500 + (since ?? w.t) * 7,
    mix = ROWS[place] ?? 0.25;
  let plots = [],
    room = 0;
  // A new street changes a block or two, and the rest come out as before: their plots are cut once, and what doesn't
  // depend on the streets is asked of each plot once. The plan is the same, in half the time.
  const farm = Object.values(w.fields || {})
      .filter(f => f.gone == null)
      .map(f => ({ P: f.poly.map(loc) }))
      .filter(f => hits(f.P)),
    of = JSON.stringify([salt, place, T, W, D, old, shy, farm, net.edges.map(e => [e.id, e.cls, e.row, e.pts])]);
  if (last.of !== of) last = { of, plots: new Map(), blocks: new Map() };
  const { plots: known, blocks: faces } = last,
    land = (held = []) => {
      const k = JSON.stringify([held, net.edges.map(e => [e.id, e.cls, e.row, e.a, e.b, e.pts])]);
      if (!faces.has(k)) {
        if (faces.size > 60) faces.clear();
        faces.set(k, blocks(g, net, area, [...shy, ...old, ...held]));
      }
      return faces.get(k);
    },
    cutAll = (B, zone) =>
      B.flatMap(b => {
        const k = JSON.stringify([b.poly, b.st, b.on, b.holes]);
        if (!known.has(k)) known.set(k, cutPlots(g, [b], zone, salt));
        return known.get(k);
      }),
    steep = l => {
      const hs = l.poly.map(p => z(...p));
      return Math.max(...hs) - Math.min(...hs) > 7;
    };
  const sound = l => (l.sound ??= !(steep(l) || dist(l.mid, T) > REACH - 20 || old.some(p => overlaps(l.poly, p)))),
    kitOf = l => (l.asked ??= [KITS[l.use].find(k => (l.fit = fits(k, l.poly, l.street)))]),
    round = l => {
      let a = 1e9,
        b = 1e9,
        c = -1e9,
        d = -1e9;
      for (const [x, y] of l.poly) {
        a = Math.min(a, x);
        b = Math.min(b, y);
        c = Math.max(c, x);
        d = Math.max(d, y);
      }
      return {
        edges: net.edges.filter(e => {
          const r = e.row / 2 + 1;
          let p = 1e9,
            q = 1e9,
            u = -1e9,
            v = -1e9;
          for (const [x, y] of e.pts) {
            p = Math.min(p, x);
            q = Math.min(q, y);
            u = Math.max(u, x);
            v = Math.max(v, y);
          }
          return p - r < c && u + r > a && q - r < d && v + r > b;
        }),
      };
    };
  const worksAt = () => {
    const s = seat(
      g,
      land(),
      T,
      [
        [62, 52],
        [56, 46],
        [50, 41],
        [42, 36],
        [38, 33],
      ],
      old,
      { shrink: 9 },
    );
    plots = [];
    room = 0;
    if (!s || dist(mean(s.Q), T) >= 130) return;
    const kit = ['kiln', 'foundry', 'brewery'].find(k => fits(k, s.Q, [1, 0, 0, 0]));
    if (kit) {
      plots = [
        {
          poly: s.Q,
          street: [1, 0, 0, 0],
          on: s.on,
          front: mixp(s.Q[0], s.Q[1], 0.5),
          kit,
          fit: fits(kit, s.Q, [1, 0, 0, 0]),
        },
      ];
      room = 1;
    }
  };
  const cutHomes = held => {
    const L = [];
    for (const l of cutAll(land(held.map(q => q.poly)), (m, cls, q) => (q() < mix ? 'terrace' : 'cottage'))) {
      if (!sound(l) || onStreet(round(l), l.poly) || held.some(q => overlaps(l.poly, q.poly))) continue;
      const [kit] = kitOf(l);
      if (kit) L.push({ ...l, kit, homes: homesIn(kit, l.fit.W, l.fit.D) });
    }
    return L;
  };

  // A street: straight, from a point of a street that exists, over open ground. It runs into another street if one is
  // near ahead. need: metres of frontage wanted of it. held: plots of this plan, one or two of which may make way where
  // it leaves the old street.
  // Through a field it goes with the field or square to it: what lies across is worth less, for it leaves corners
  // nobody can plough.
  const lie = new Map(),
    lieAt = q => {
      const k = Math.round(q[0] / 10) + ',' + Math.round(q[1] / 10);
      if (!lie.has(k)) {
        const f = farm.find(f => inPoly(f.P, q));
        if (f && f.a === undefined) {
          let x = 0,
            y = 0;
          f.P.forEach((p, i) => {
            const d = sub(f.P[(i + 1) % f.P.length], p),
              l = hypot(...d) || 1,
              a = 4 * atan2(d[1], d[0]);
            x += l * cos(a);
            y += l * sin(a);
          });
          f.a = atan2(y, x) / 4;
        }
        lie.set(k, f ? f.a : null);
      }
      return lie.get(k);
    },
    across = (q, u) => {
      const a = lieAt(q);
      return a == null ? 0 : Math.abs(sin(2 * (atan2(u[1], u[0]) - a)));
    };
  const best = (need, held = [], not = []) => {
    let top = null;
    const own = lieAt(T),
      free = (v, s) => v === 0 || (v === 4 && s < 45);
    for (const e of net.edges) {
      if (e.bridge || ['steps', 'path'].includes(e.cls)) continue;
      e.pts.forEach((p, i) => {
        if (dist(p, T) > 170 || not.some(q => dist(p, q) < 14)) return;
        const a = e.pts[Math.max(0, i - 1)],
          b = e.pts[Math.min(e.pts.length - 1, i + 1)],
          d = unit(sub(b, a)),
          end = (i === 0 || i === e.pts.length - 1) && (net.degree.get(i ? e.b : e.a) || 0) < 2,
          dirs = [left(d), left(d).map(v => -v), ...(end ? [i ? d : d.map(v => -v)] : [])],
          t = unit(sub(T, p));
        for (const v of [
          t,
          ...(own == null ? [] : [0, 1, 2, 3].map(k => [cos(own + (k * Math.PI) / 2), sin(own + (k * Math.PI) / 2)])),
        ])
          if (Math.abs(v[0] * d[0] + v[1] * d[1]) < 0.6) dirs.push(v);
        for (const u of dirs) {
          const n = left(u);
          let L = 0,
            link = null,
            thin = e.row < ROW.row,
            s = e.row / 2 + 2;
          for (; s < 190; s += 2) {
            const q = add(p, u, s),
              c = [at(q), at(add(q, n, 4.4)), at(add(q, n, -4.4))];
            if (c.every(v => free(v, s))) {
              L = s;
              continue;
            }
            if (c.includes(2) && !c.includes(1) && !c.includes(3) && !c.includes(4) && s > 30) link = q;
            break;
          }
          if (L < 26) continue;
          if (link) {
            let bd = 13,
              to = null,
              into = false;
            for (const f of net.edges)
              if (!f.bridge)
                f.pts.forEach((v, k) => {
                  const x = dist(v, link);
                  if (x < bd) {
                    bd = x;
                    to = v;
                    into = f.row < ROW.row;
                  }
                });
            link = to && Math.abs(unit(sub(to, p))[0] * u[0] + unit(sub(to, p))[1] * u[1]) > 0.97 ? to : null;
            if (link && into) thin = true;
          } // a street that meets a lane is itself a lane, or its corner would cut the plots across the way
          for (const long of link ? [dist(p, link)] : [40, 60, 80, 105, 130, 160, 185].filter(l => l <= L - 4)) {
            const to = link || add(p, u, long),
              k = unit(sub(to, p)),
              m = left(k);
            let front = 0,
              steep = 0;
            for (let q = 6; q < long; q += 4) {
              const c = add(p, k, q);
              for (const v of [1, -1]) if (!at(add(c, m, v * 15)) && !at(add(c, m, v * 24))) front += 4;
            }
            for (let q = 12; q <= long; q += 12)
              steep = Math.max(steep, Math.abs(z(...add(p, k, q)) - z(...add(p, k, q - 12))) / 12);
            if (steep > 0.13 || front < 20) continue;
            let score =
              Math.min(front, need) -
              0.5 * Math.max(0, front - need) -
              0.45 * dist(mixp(p, to, 0.5), T) -
              250 * Math.max(0, steep - 0.06) -
              0.12 * long +
              (link ? 12 : 0) -
              45 * across(mixp(p, to, 0.6), k);
            if (top && score <= top.score) continue;
            const strip = [add(p, m, -4.1), add(to, m, -4.1), add(to, m, 4.1), add(p, m, 4.1)];
            if (held.length) score -= 30 * held.filter(q => overlaps(strip, q.poly, 0.15)).length;
            if ((!top || score > top.score) && !old.some(q => overlaps(strip, q, 0.15)))
              top = { score, from: p, to, link, thin };
          }
        }
      });
    }
    return top;
  };
  const make = (s, k) => {
    const node = p => {
        const i = net.nodes.findIndex(q => dist(p, q) < 0.03);
        return i >= 0 ? i : net.nodes.push(Object.assign(p.slice(0, 2), { z: p.z })) - 1;
      },
      split = (e, p) => {
        const i = e.pts.findIndex(q => dist(p, q) < 0.03);
        if (i <= 0 || i >= e.pts.length - 1) return;
        const n = node(p),
          tail = { ...e, a: n, pts: e.pts.slice(i) };
        e.b = n;
        e.pts = e.pts.slice(0, i + 1);
        net.edges.push(tail);
        net.degree.set(n, (net.degree.get(n) || 0) + 2);
      };
    for (const p of [s.from, ...(s.link ? [s.to] : [])]) for (const e of net.edges.slice()) split(e, p);
    const a = node(s.from),
      b = node(s.to),
      pts = spaced([s.from, s.to]).map((p, i, L) =>
        i === 0
          ? Object.assign([...s.from], { z: s.from.z })
          : i === L.length - 1 && s.link
            ? Object.assign([...s.to], { z: s.to.z })
            : [p[0], p[1]],
      ),
      e = {
        id: 'new' + k,
        fresh: true,
        a,
        b,
        pts,
        ...(s.thin ? LANE : ROW),
        len: dist(s.from, s.to),
        age: net.edges.length,
      };
    net.edges.push(e);
    for (const n of [a, b]) net.degree.set(n, (net.degree.get(n) || 0) + 1);
    pave(e);
    return e;
  };
  // One plot for one building: beside a street there is, at the spot pointed at or a few steps from it
  const oneAt = () => {
    const [W, D] = one,
      s = seat(
        g,
        land(),
        T,
        [1.04, 0.97, 0.9, 0.83, 0.77].map(f => [W * f, D * f]),
        old,
        { shrink: 5 },
      );
    if (!s || !(inPoly(s.Q, T) || Math.min(...s.Q.map((p, i) => toSeg(T, p, s.Q[(i + 1) % 4]))) < NEAR)) return;
    const l = {
      poly: s.Q,
      street: [1, 0, 0, 0],
      on: s.on,
      front: mixp(s.Q[0], s.Q[1], 0.5),
      kit,
      fit: fits(kit, s.Q, [1, 0, 0, 0]),
    };
    if (!l.fit || steep(l) || onStreet(round(l), l.poly) || old.some(p => overlaps(l.poly, p))) return;
    l.homes = homesIn(kit, l.fit.W, l.fit.D);
    plots = [l];
    room = 1;
  };
  if (one) oneAt();
  else if (works) {
    worksAt();
    for (let k = 0; k < 2 && !room; k++) {
      const s = best(110);
      if (!s) break;
      make(s, k);
      worksAt();
    }
  } else {
    // One list of plots for a spot, whatever the number asked for, and as many are taken from its beginning as are
    // wanted: so a plan grows when more is asked of it. First come the plots along the streets there are, nearest
    // first; then, street by street, those on new ones, from the old street outwards.
    // Where a new street leaves an old one it may take the place of a plot. Everything else that was in the plan stays
    // in it.
    const keep = held =>
        last.steps.push({ net: structuredClone(net), held, room: held.reduce((n, l) => n + l.homes, 0) }),
      steps = (last.steps ||= []);
    if (!steps.length) {
      const r = rng(salt);
      keep(
        cutHomes([])
          .map(l => ({ ...l, rank: dist(l.mid, T) + 8 * r() }))
          .filter(l => dist(l.mid, T) <= 130)
          .sort((a, b) => a.rank - b.rank),
      );
    }
    let n = 0;
    while (steps[n].room < homes) {
      if (n + 1 < steps.length) {
        n++;
        continue;
      }
      if (last.done || n >= 6) break;
      const was = steps[n];
      net = structuredClone(was.net);
      mask.set(bare);
      net.edges.forEach(pave);
      for (const l of was.held)
        each(l.poly, k => {
          if (!mask[k]) mask[k] = 4;
        });
      // The best street, or if it brings no room the next best, three times over
      const not = [];
      let got = null;
      for (let go = 0; go < 3 && !got; go++) {
        if (go) {
          net = structuredClone(was.net);
          mask.set(bare);
          net.edges.forEach(pave);
          for (const l of was.held)
            each(l.poly, k => {
              if (!mask[k]) mask[k] = 4;
            });
        }
        const s = best(200, was.held, not);
        if (!s) break;
        const e = make(s, n),
          v = left(unit(sub(s.to, s.from))),
          strip = [add(s.from, v, -4.1), add(s.to, v, -4.1), add(s.to, v, 4.1), add(s.from, v, 4.1)],
          stay = was.held.filter(l => !onStreet({ edges: [e] }, l.poly) && !overlaps(strip, l.poly, 0.15)),
          more = cutHomes(stay),
          on = more.filter(l => l.on === e.id).sort((a, b) => dist(a.front, s.from) - dist(b.front, s.from)),
          rest = more
            .filter(l => l.on !== e.id && (String(l.on).startsWith('new') || dist(l.mid, T) <= 130))
            .sort((a, b) => dist(a.mid, T) - dist(b.mid, T)),
          all = [...stay, ...on, ...rest];
        if (on.length && all.reduce((t, l) => t + l.homes, 0) > was.room) got = all;
        else not.push(s.from);
      }
      if (!got) {
        last.done = true;
        break;
      }
      keep(got);
      n++;
    }
    if (steps[n].room < homes) n = steps.reduce((b, q, i) => (q.room > steps[b].room ? i : b), 0);
    net = structuredClone(steps[n].net);
    for (const l of steps[n].held) {
      if (room >= homes) break;
      plots.push(l);
      room += l.homes;
    }
  }
  if (!plots.length && one)
    return no(
      net.edges.some(
        e => !e.bridge && e.cls !== 'steps' && e.cls !== 'path' && nearest(e.pts, ...T).d < e.row / 2 + one[1] + NEAR,
      )
        ? 'There is not room enough beside the street there'
        : 'No street runs beside it. Point nearer to one, or lay out a street first',
    );
  if (!plots.length)
    return no(
      works
        ? 'There is no open ground there big enough for a works that a street could reach'
        : 'There is no open ground there that a street could reach',
    );
  if (room < homes * 0.5 && !few)
    return no(`There is only room for about ${room} homes there. Ask for fewer, or choose more open ground`);

  // Leave out new streets that lead to none of the plots chosen, and stop the rest soon after their last plot. Then all
  // of it goes in the record at once.
  let fresh = net.edges.filter(e => e.fresh);
  for (let go = true; go;) {
    go = false;
    for (const e of fresh)
      if (
        !plots.some(l => l.on === e.id) &&
        !fresh.some(f => f !== e && f.id !== e.id && (f.a === e.b || f.b === e.b || (f.a === e.a && e.gain === 0)))
      ) {
        fresh = fresh.filter(f => f !== e);
        net.edges = net.edges.filter(f => f !== e);
        for (const n of [e.a, e.b]) net.degree.set(n, net.degree.get(n) - 1);
        go = true;
      }
  }
  stopShort(
    { ...net, edges: fresh },
    plots.map(l => l.poly),
    net.degree,
  );
  for (const e of fresh)
    if (net.degree.get(e.b) < 2) e.pts = spaced([e.pts[0], e.pts.at(-1)]).map((p, i) => (i ? [p[0], p[1]] : e.pts[0]));
  gradeStreets(g, { nodes: net.nodes, edges: [...net.edges.filter(e => !e.fresh), ...fresh] });
  const drawing = markOf([plots.map(l => l.poly), fresh.map(e => e.pts)]);
  if (shown && shown !== drawing) return no('The ground has changed since this was drawn. Look at it again');
  const by = new Map();
  if (fresh.length) {
    const kin = Object.values(w.streets).filter(s => s.place === place && s.cls === 'street'),
      near = kin.sort((a, b) => dist(loc(a.pts[0]), T) - dist(loc(b.pts[0]), T))[0],
      // As the nearest street is laid, or with what streets are laid with now. But nobody lays a lane like a main
      // street
      laid = like => choose(GAME, w, 'street', `${place} ${T.map(Math.round)}`, { like }).id,
      street = laid(near?.surface),
      lane = GAME.surfaces[street].for.includes('main') ? laid() : street;
    for (const [k, L] of Map.groupBy
      ? Map.groupBy(fresh, e => e.id)
      : fresh.reduce((m, e) => m.set(e.id, [...(m.get(e.id) || []), e]), new Map())) {
      for (const e of L) {
        addStreets(w, place, { edges: [e] }, e => ({
          surface: e.cls === 'lane' ? lane : street,
          wear: 0.1,
          laid: w.t,
        }));
        if (!by.has(k)) by.set(k, []);
        by.get(k).push(e);
      }
    }
  }
  const nearestOf = (es, p) =>
      es.length < 2 ? es[0].id : es.slice().sort((a, b) => nearest(a.pts, ...p).d - nearest(b.pts, ...p).d)[0].id,
    made = plots.map(
      l =>
        addPlot(w, place, net, {
          ...l,
          use: works
            ? 'works'
            : {
                shop: 'shop',
                inn: 'inn',
                church: 'civic',
                school: 'civic',
                cottage: 'home',
                villa: 'home',
                terrace: 'home',
              }[l.kit] || 'works',
          on: by.has(l.on) ? nearestOf(by.get(l.on), l.front) : l.on,
          owner,
        }).id,
    ),
    streets = [...by.values()].flat().map(e => e.id);
  const cut = fieldsUnder(w, made, streets);
  return {
    ok: true,
    homes: works ? 0 : one ? plots[0].homes : room,
    ...(works || one ? { size: [plots[0].fit.W, plots[0].fit.D].map(Math.round) } : {}),
    plots: made,
    streets,
    fields: cut.taken,
    left: cut.left,
    rebake: streets.length > 0,
    each: plots.map(l => ({ kit: l.kit, homes: works ? 0 : l.homes, Q: l.fit.Q.map(p => add(p, P.at)) })),
    drawing,
  };
}
