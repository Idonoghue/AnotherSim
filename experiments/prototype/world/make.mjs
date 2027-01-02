// make(seed) -> world: all six places on the region's ground, planned, surveyed and half built, as they stood in March
// 1904.
//   node make.mjs [seed] [region]     makes it, saves it in out/ and prints the totals.     load(seed) reads that file,
//   or makes it.
// Browser-safe apart from load(). A place is a window of the region with one planner's drawing in it, or several:
// Marrable has three.
import * as R from '../record.mjs';
import * as G from './region.mjs';
import { fits, homesIn } from '../core/room.mjs';
import { remember } from '../core/looks.mjs';
import { FIRST, given, nameOf, told } from './told.mjs';
import { rng } from '../../buildings/core.mjs';
import { nearest, simplify, resample } from '../../planning/geo.mjs';
import { dist, inPoly, mean, sub, add, unit, left, mixp, toSeg } from '../../buildings/parcels.mjs';
import { country } from './land.mjs';
import { sites } from './sites.mjs';
import { remnant } from './shape.mjs';
import { hallOf } from '../kits/market-plan.mjs';
import {
  site,
  plan,
  join,
  blocks,
  banks,
  seat,
  cutPlots,
  gradeStreets,
  addStreets,
  addPlot,
  spaced,
  overlaps,
  areaOf,
  stopShort,
  trackStrips,
  railThrough,
  onStreet,
} from './lay.mjs';
import { atan2, cos, hypot, sin } from '../core/sums.mjs';
import { G as GAME } from '../core/game.mjs';
import { dated, pick } from '../core/time.mjs';
const C = G.CENTRES,
  off = ([x, y], dx, dy) => [x + dx, y + dy],
  flip = p => p.slice().reverse(),
  road = k => G.ROADS[k];
// The land one planner may draw on: out from c by up to r metres each way, but never onto the river, the brook or a
// cliff. r: [east, north, west, south].
const reach = (c, r, own = () => true) =>
  Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * 2 * Math.PI,
      u = cos(a),
      v = sin(a),
      R0 = 1 / hypot(u / (u > 0 ? r[0] : r[2]), v / (v > 0 ? r[1] : r[3]));
    let d = 20;
    while (d < R0) {
      const p = [c[0] + u * (d + 5), c[1] + v * (d + 5)];
      if (G.RIVER.d(...p) < G.HALF + 26 || G.BROOK.d(...p) < 16 || G.marsh(...p) > 0.5 || !own(p)) break;
      d += 5;
    }
    return [c[0] + u * d, c[1] + v * d];
  });
const SHOPS = { road: 0.8, main: 0.8, street: 0.12, lane: 0.1 };
// zone: shares of [shop side, terrace, villa] near the middle; the rest is cottages. homes: what the village itself
// should start with; its farms bring a labourer's cottage for every 46 hectares or so besides. free: surveyed plots
// nobody has built on.
// Worked out from the ground for each seed: see sites.mjs. PLACES holds those of the region made last.
export const PLACES = {};
const SIZE = {
    mill: [80, 55],
    pit: [110, 80],
    kiln: [60, 50],
    foundry: [50, 40],
    brewery: [38, 34],
    farmyard: [50, 50],
    market: [45, 45],
    church: [32, 46],
    school: [36, 40],
    station: [60, 24],
    villa: [18, 30],
  },
  shrunk = k => [1, 0.92, 0.84, 0.78].map(f => (SIZE[k] ?? GAME.kits[k].size).map(v => v * f));
const HOME = {
  cottage: [1820, 1902],
  terrace: [1862, 1903],
  villa: [1868, 1903],
  shop: [1835, 1902],
  inn: [1780, 1890],
  church: [1320, 1870],
  school: [1872, 1900],
  station: [1866, 1868],
};

// Whose a spot is: each quarter's planner keeps to its own side.
const share = (def, m) => {
  let b = null;
  for (const d of def.parts) {
    const q = dist(m, d.centre) / Math.max(...d.r);
    if (!b || q < b.q) b = { d, q };
  }
  return b.d;
};
// Roads, lanes and the planners' streets as one network. Two roads that share a stretch are laid once.
function network(def, g, say) {
  const [ox, oy] = def.at,
    loc = p => [p[0] - ox, p[1] - oy],
    out = [],
    box = ([x, y]) => x > -14 && y > -14 && x < def.W + 14 && y < def.D + 14,
    W = [7, 1.6];
  const lay = (pts, x) => {
    let run = [],
      last = null,
      a = 0,
      b = 0;
    /* a, b: 9 where this end stands on a line that is there already, and has to become a corner of it; crossing it
     * by luck isn't enough */
    const flush = () => {
      if (run.length > 1) out.push({ pts: run, join: [a, b], ...x });
      run = [];
      a = b = 0;
    };
    for (const p of spaced(pts)) {
      if (!box(p)) {
        if (run.length) {
          run.push(p);
          flush();
        }
        last = null;
        continue;
      }
      let hit = null;
      for (const o of out)
        if (!hit) {
          const n = nearest(o.pts, ...p);
          if (n.d < 2.5) hit = [n.x, n.y];
        }
      if (hit) {
        if (run.length) {
          run.push(hit);
          b = 9;
          flush();
        }
        last = hit;
      } else {
        if (!run.length && last) {
          run.push(last);
          a = 9;
        }
        run.push(p);
        last = null;
      }
    }
    flush();
  };
  for (const k of def.roads) {
    const B = G.BRIDGES.filter(b => b.road === k && b.kind === 'bridge'),
      L = G.line(road(k));
    let from = 0;
    const cut = (a, b) => {
      const o = [L.at(a).slice(0, 2)];
      let s = 0;
      for (let i = 1; i < L.p.length; i++) {
        s += dist(L.p[i], L.p[i - 1]);
        if (s > a + 0.5 && s < b - 0.5) o.push(L.p[i]);
      }
      o.push(L.at(b).slice(0, 2));
      return o.map(loc);
    };
    for (const b of B) {
      const s0 = L.near(...b.a).s,
        s1 = L.near(...b.b).s;
      lay(cut(from, s0), { cls: 'road', w: W[0], walk: W[1], tag: k });
      lay(cut(s0, s1), { cls: 'road', w: 5.6, walk: 0.8, tag: 'bridge' });
      from = s1;
    }
    lay(cut(from, L.L), { cls: 'road', w: W[0], walk: W[1], tag: k });
  }
  for (const [name, p] of def.extra) lay(p.map(loc), { cls: 'road', w: 6, walk: 1.2, tag: name });
  for (const d of def.parts) {
    if (d.name) say(`Laying out ${def.name}: ${d.name}`);
    const local = site(def.id, d.at, d.W, d.D, d.main(), {
        centre: d.centre,
        church: def.church,
        area: reach(d.centre, d.r, p => share(def, p) === d),
        trails: d.trails.map(k => road(k)),
        from: g,
      }),
      P = plan(local, d.hand, d.pattern, {
        vector: true,
        dense: 28,
        player: {
          first: d.trails.length ? 'trail' : 'none',
          gully: 0,
          market: false,
          square: false,
          circle: false,
          ...d.set,
        },
      }),
      dx = d.at[0] - ox,
      dy = d.at[1] - oy;
    d.edges = P.net.edges.length;
    for (const e of P.net.edges) {
      if (e.cls === 'road' || e.len < 12) continue;
      const pts = e.pts.map(p => [p[0] + dx, p[1] + dy]),
        mid = pts[pts.length >> 1];
      if (
        out.some(o => o.cls === 'road' && nearest(o.pts, ...mid).d < 8) ||
        (def.clear && resample(e.pts, 6).some(p => inPoly(def.clear, [p[0] + d.at[0], p[1] + d.at[1]])))
      )
        continue;
      const s = {
        main: [6, 1.4, 'street'],
        street: [5.4, 1.2, 'street'],
        lane: [4.6, 0, 'lane'],
        steps: [2.4, 0, 'steps'],
        path: [2, 0, 'path'],
      }[e.cls];
      out.push({ pts, cls: s[2], w: s[0], walk: s[1], cul: e.cul, part: d.name, tag: e.tag });
    }
  }
  // A street that stops a few steps short of another goes on and joins it, or its people would walk home by the fields.
  for (const o of out)
    if (o.cls !== 'road' && o.cls !== 'steps' && o.cls !== 'path')
      for (const end of [0, 1]) {
        const p = end ? o.pts.at(-1) : o.pts[0],
          q = end ? o.pts.at(-2) : o.pts[1];
        let b = null;
        for (const u of out)
          if (u !== o) {
            const n = nearest(u.pts, ...p);
            if (!b || n.d < b.d) b = n;
          }
        if (!b || b.d < 6 || b.d > 22 || (b.x - p[0]) * (p[0] - q[0]) + (b.y - p[1]) * (p[1] - q[1]) < 0) continue;
        end ? o.pts.push([b.x, b.y]) : o.pts.unshift([b.x, b.y]);
      }
  const net = join(out);
  net.edges.forEach((e, i) => {
    e.id = i;
    if (e.tag !== 'bridge') e.pts = simplify(e.pts, 0.3);
    e.row = e.w + 2 * e.walk;
    if (e.tag === 'bridge') e.bridge = true;
  });
  return net;
}

function place(w, id, def, seed, owners, say) {
  const r = rng(seed * 101 + id.length * 7 + id.charCodeAt(0)),
    [ox, oy] = def.at,
    loc = p => [p[0] - ox, p[1] - oy],
    { W, D } = def,
    g = site(id, def.at, W, D, road(def.roads[0]), { centre: C[id] });
  def.id = id;
  R.addPlace(w, { id, name: def.name, at: def.at, W, D, centre: C[id] });
  let net = network(def, g, say);
  say(`Laying out ${def.name}: plots and the first buildings`);
  const area = [
      [1, 1],
      [W - 1, 1],
      [W - 1, D - 1],
      [1, D - 1],
    ],
    shy = banks(g),
    B0 = blocks(g, net, area, banks(g, 7)),
    taken = [],
    big = [];
  const put = (kit, want, x = {}) => {
    const s = seat(g, B0, loc(want), shrunk(kit), taken, { turn: x.turn });
    if (!s) {
      (def.lost ||= []).push(kit);
      return;
    }
    taken.push(s.Q);
    big.push({ kit, poly: s.Q, street: [1, 0, 0, 0], on: s.on, ...x });
  };
  // The market begins as a square on the street, which keeps other plots off its middle. It grows into the rest of its
  // block once everybody else has their plot. `by`: how near a spot is to it, 2 in its own block, 1 across the street.
  if (def.market) put('market', def.market, { use: 'open' });
  const square = big.find(b => b.kit === 'market'),
    core = square && mean(square.poly),
    MB = core && B0.find(b => inPoly(b.poly, core)),
    by = m => {
      if (!MB) return 0;
      const d = Math.min(...MB.poly.map((p, i) => toSeg(m, p, MB.poly[(i + 1) % MB.poly.length])));
      return dist(m, core) > 95 ? 0 : d < 1.5 || inPoly(MB.poly, m) ? 2 : d < 13 ? 1 : 0;
    };
  if (def.station) {
    put('station', def.station, { use: 'civic', turn: def.stationTurn });
    const Q = big.at(-1).poly,
      fit = fits('station', Q, [1, 0, 0, 0]).Q,
      line = railThrough(
        fit,
        GAME.kits.station.rails[0],
        G.RAIL.map(loc),
        ([x, y]) => !net.edges.some(e => nearest(e.pts, x, y).d < e.row / 2 + 24),
      );
    R.addThing(w, {
      place: id,
      kind: 'railway',
      x: Math.round(line[0][0] + ox),
      y: Math.round(line[0][1] + oy),
      pts: line.map(p => [Math.round((p[0] + ox) * 100) / 100, Math.round((p[1] + oy) * 100) / 100]),
    });
    taken.push(...trackStrips(line));
  }
  for (const [firm, kit, p] of def.works) put(kit, p, { use: 'works', firm });
  for (const [k, p] of def.sites || []) put(k, p, { use: 'works', site: true });
  put('church', def.church, { use: 'civic' });
  if (def.office) put('villa', def.office, { use: 'civic', name: 'The Administration', kitName: 'villa' });
  put('school', def.school, { use: 'civic' });
  for (const p of def.schools ?? []) put('school', p, { use: 'civic' });
  // What each side of each block is for: shops along the main streets near the middle, then whatever the quarter is
  // known for.
  // on the way from the middle of the town to a quarter of it: the older houses
  const mid = loc(C[id]),
    partOf = m => share(def, [m[0] + ox, m[1] + oy]),
    between = (d, m) => d.along && dist(m, mid) < dist(loc(d.centre), mid) - 20;
  const zone = (m, cls, q) => {
    const d = partOf(m),
      a = q(),
      b = q(),
      far = dist(m, mid),
      at = by(m);
    if (at && a < Math.max(SHOPS[cls], at > 1 ? 0.92 : 0.6)) return 'shop';
    /* everybody wants to trade beside a market */ if (far < def.shops * (cls === 'road' ? 1 : 0.55) && a < SHOPS[cls])
      return 'shop';
    if (cls === 'road' && between(d, m)) return b < 0.14 ? 'inn' : b < 0.3 ? 'shop' : b < 0.45 ? 'terrace' : 'cottage';
    return b < d.mix.terrace ? 'terrace' : b < d.mix.terrace + d.mix.villa ? 'villa' : 'cottage';
  };
  const B = blocks(g, net, area, [...shy, ...taken]),
    L = cutPlots(g, B, zone, seed * 1000),
    slope = l => {
      const z = l.poly.map(p => g.h.at(...p));
      return Math.max(...z) - Math.min(...z);
    };
  // Nearest the middle of its quarter first. Each plot gets the first kit that fits it.
  const order = {
      shop: ['shop', 'cottage'],
      inn: ['inn', 'shop', 'cottage'],
      cottage: ['cottage', 'shop'],
      villa: ['villa', 'cottage'],
      terrace: ['terrace', 'cottage', 'shop'],
    },
    got = [],
    ban = new Set(),
    ribbon = l => net.edges.find(e => e.id === l.on)?.tag === partOf(l.mid).along && between(partOf(l.mid), l.mid);
  const choose = () => {
    const r = rng(seed * 733 + id.length * 19 + id.charCodeAt(0));
    /* the same dice every time, so only what was left out changes */ got.length = 0;
    for (const d of def.parts) {
      const c = loc(d.centre),
        LL = L.filter(l => partOf(l.mid) === d && slope(l) < 7 && !ban.has(l.on))
          .map(l => ({
            ...l,
            way: ribbon(l),
            use: l.use === 'shop' && by(l.mid) && fits('inn', l.poly, l.street) ? 'inn' : l.use,
            rank: dist(l.mid, c) - (net.edges[l.on].cls === 'road' ? 45 : 0) + 26 * r() - (ribbon(l) ? 90 : 0),
          }))
          .sort((a, b) => a.rank - b.rank);
      let homes = 0,
        spare = 0,
        n = 0;
      const want = Math.ceil(d.homes / 14) + 5;
      for (const l of LL) {
        const kit = order[l.use].find(k => (l.fit = fits(k, l.poly, l.street)));
        if (!kit || onStreet(net, l.poly) || [...taken, ...got.map(q => q.poly)].some(q => overlaps(l.poly, q)))
          continue;
        l.kit = kit;
        const full = homes >= d.homes;
        if (full && spare >= want) break;
        if (full || (n > 4 && r() < (l.way ? 0.2 : 0.055))) {
          l.free = true;
          spare++;
        } else {
          l.homes = homesIn(kit, l.fit.W, l.fit.D);
          homes += l.homes;
          n++;
        }
        l.part = d.name;
        got.push(l);
      }
      d.got = homes;
    }
  };
  // A street has to be worth its stones: one that hardly anybody lives on, and nobody needs to get home, isn't made,
  // and its homes go where there are more. A back lane counts as such a street.
  // Whom a road reaches, along streets, if street x isn't there. Nobody who can get home now may be cut off.
  const reach_ = x => {
    const at = new Set(net.edges.filter(e => !loose(e)).flatMap(e => [e.a, e.b]));
    for (let go = true; go;) {
      go = false;
      for (const e of net.edges)
        if (e !== x && !ban.has(e.id) && at.has(e.a) !== at.has(e.b)) {
          at.add(e.a);
          at.add(e.b);
          go = true;
        }
    }
    return at;
  };
  const homeward = (x, on) => {
    const at = reach_(x);
    return net.edges.filter(e => on.has(e.id) && e !== x && !ban.has(e.id) && (at.has(e.a) || at.has(e.b))).length;
  };
  const stays = (x, got) => {
    const on = new Set([...got.map(l => l.on), ...big.map(b => b.on)]);
    return homeward(x, on) >= homeward(null, on) - (on.has(x.id) ? 1 : 0);
  };
  const loose = e => (e.cls !== 'road' || e.tag === def.back) && !MB?.on.includes(e.id);
  /* the streets round the market stay, or it would run out into the fields */ for (let k = 0; k < 10; k++) {
    choose();
    const weak = net.edges
      .filter(
        e => loose(e) && e.len > 40 && !ban.has(e.id) && got.some(l => l.on === e.id) && !big.some(b => b.on === e.id),
      )
      .map(e => ({
        e,
        v:
          got.filter(l => l.on === e.id).reduce((s, l) => s + (l.free ? 0.4 : 1) * Math.sqrt(areaOf(l.poly)) * 0.8, 0) /
          2 /
          e.len,
      }))
      .filter(q => q.v < 0.3 && stays(q.e, got));
    for (const { e } of weak.sort((a, b) => a.v - b.v).slice(0, 3)) ban.add(e.id);
    // Nor is a long empty stretch made for the few at the end of it. First the ways round that nobody needs, then each
    // stretch against the plots that hang on it, 14 m of street to a plot.
    const on = new Set([...got.filter(l => !ban.has(l.on)).map(l => l.on), ...big.map(b => b.on)]),
      idle = net.edges.filter(e => loose(e) && !on.has(e.id) && !ban.has(e.id)).sort((a, b) => b.len - a.len),
      all = homes_(null),
      only = [];
    for (const e of idle)
      if (homes_(e).size >= all.size) ban.add(e.id);
      else only.push(e);
    const cut = new Map(
      only.map(e => {
        const h = homes_(e);
        return [e, [...all].filter(i => !h.has(i)).sort((a, b) => a - b)];
      }),
    );
    let more = weak.length;
    for (const [e, L] of cut) {
      const long = only.filter(o => cut.get(o).join() === L.join()).reduce((s, o) => s + o.len, 0);
      if (L.some(i => big.some(b => b.on === i)) || got.filter(l => L.includes(l.on)).length * 14 >= long) continue;
      for (const i of [e.id, ...L])
        if (!ban.has(i) && loose(net.edges.find(q => q.id === i))) {
          ban.add(i);
          more++;
        }
    }
    if (!more) break;
    if (k === 9) choose();
    function homes_(x) {
      const h = reach_(x);
      return new Set(net.edges.filter(q => on.has(q.id) && q !== x && (h.has(q.a) || h.has(q.b))).map(q => q.id));
    }
  }
  // Streets that lead to no plot at all are left on the drawing board.
  const used = new Set([...got.map(l => l.on), ...big.map(b => b.on)]);
  ban.clear();
  for (const e of net.edges.filter(e => loose(e) && !used.has(e.id) && e.len > 32).sort((a, b) => b.len - a.len))
    if (stays(e, got)) net.edges = net.edges.filter(q => q !== e); // nor is a link that nobody needs to get home
  for (let go = true; go;) {
    go = false;
    const deg = new Map();
    for (const e of net.edges) for (const n of [e.a, e.b]) deg.set(n, (deg.get(n) || 0) + 1);
    net.edges = net.edges.filter(e => {
      if (!loose(e) || used.has(e.id) || (deg.get(e.a) > 1 && deg.get(e.b) > 1)) return true;
      go = true;
      return false;
    });
  }
  // A street that ends in the open stops soon after its last plot.
  stopShort(
    net,
    [...got, ...big].map(l => l.poly),
    undefined,
    loose,
  );
  for (const e of net.edges) {
    e.pts = spaced(simplify(e.pts, 0.3)).map(p => p.slice());
    e.pts[0] = net.nodes[e.a].slice();
    e.pts[e.pts.length - 1] = net.nodes[e.b].slice();
    if (e.bridge) {
      const m = [(e.pts[0][0] + e.pts.at(-1)[0]) / 2 + ox];
      e.bridge = {
        span: dist(e.pts[0], e.pts.at(-1)),
        width: e.w + 2 * e.walk,
        depth: 0.7,
        deck: G.water(m[0]) + 3,
        over: 'river',
      };
    }
  }
  gradeStreets(g, net);
  const old = new Map(net.edges.map(e => [e.id, e])),
    mill = ['holm', 'stennet'].includes(id);
  addStreets(w, id, net, e => {
    const m = e.pts[e.pts.length >> 1],
      d = dist(m, mid),
      town = def.parts.length > 1,
      core = d < (town ? 330 : id === 'holm' ? 170 : 0);
    return {
      surface: e.bridge
        ? 'setts'
        : e.cls === 'road' || e.tag === 'trail'
          ? core
            ? 'setts'
            : 'gravel'
          : e.tag === 'track'
            ? 'track'
            : core && d < 200
              ? 'setts'
              : e.cls === 'lane'
                ? 'dirt'
                : mill || partOf(m).rows
                  ? 'cinder'
                  : 'gravel',
      wear: e.cls === 'road' ? 0.5 : 0.3,
      ...(G.ROADS[e.tag]
        ? { road: e.tag }
        : G.ROADS[e.tag] === undefined && def.extra.some(q => q[0] === e.tag)
          ? { name: e.tag }
          : {}),
    };
  });
  const on = i => old.get(i)?.id;
  if (square) {
    // the market takes the whole of its block but for the plots on it
    const all = blocks(g, net, area, shy),
      home = all.find(b => inPoly(b.poly, core)),
      R =
        home &&
        remnant(
          home,
          [...got, ...big.filter(b => b !== square)].map(l => l.poly),
          core,
        );
    if (R && areaOf(R.poly) < 9000) {
      const len = new Map();
      R.poly.forEach((p, i) => {
        if (R.street[i]) len.set(R.on[i], (len.get(R.on[i]) || 0) + dist(p, R.poly[(i + 1) % R.poly.length]));
      });
      const front = [...len].sort((a, b) => b[1] - a[1])[0][0];
      Object.assign(square, { poly: R.poly, street: R.street, on: [...old].find(([, e]) => e.id === front)[0] });
    }
  }
  const year = (k, x) => {
      const [a, b] = HOME[k] || [1850, 1900];
      return Math.round(a + (b - a) * x);
    },
    build = (p, k, x) => R.build(w, p.id, { kit: k, built: year(k, r()), ...x });
  for (const b of big) {
    b.fit = fits(b.kit, b.poly, b.street);
    if (b === square) {
      const H = hallOf(b.poly, b.street),
        z = (H?.corners || b.poly).map(p => g.h.at(...p));
      b.floor = Math.round((z.reduce((s, v) => s + v, 0) / z.length + 0.15) * 100) / 100;
    }
    const f = owners.find(q => q[0] === b.firm),
      owner = f ? f[0] : b.use === 'farm' ? 'landlords' : 'administration',
      p = addPlot(w, id, net, { ...b, on: on(b.on), owner });
    if (b.site) continue;
    if (b.kit === 'market') {
      build(p, 'market', { built: 1890, state: { filled: 0.77 } });
      /* near what start() finds */ continue;
    }
    if (!b.fit) {
      (def.lost ||= []).push(b.kit + ' unfit');
      continue;
    }
    const n = build(p, b.kit, {
      ...(f ? { firm: f[0], built: b.use === 'farm' ? 1840 : 1874 } : {}),
      ...(b.name ? { name: b.name, built: 1886 } : {}),
    });
    if (f && !w.firms[f[0]].building) w.firms[f[0]].building = n.id;
  }
  // Terraces side by side on one street went up together: one style, one owner and nearly one year, so their fronts
  // make one line. The row ends at a gap or a corner.
  {
    const T = got.filter(l => l.kit === 'terrace' && !l.free),
      row = new Map();
    for (const l of T) {
      if (row.has(l)) continue;
      const g = [l],
        q = rng(seed * 977 + Math.round(l.mid[0] * 13 + l.mid[1] * 29)),
        at = year('terrace', q()),
        owner = id === 'holm' && q() < 0.5 ? 'pallister' : id === 'stennet' && q() < 0.7 ? 'broome' : null,
        style = owner && q() < 0.7 ? 'company' : terrace(at, q(), l.fit.W);
      for (let i = 0; i < g.length; i++) {
        row.set(g[i], 1);
        g[i].row = { at: at + (i ? Math.floor(q() * 2) : 0), owner, style };
        for (const o of T) if (!row.has(o) && !g.includes(o) && R.beside(g[i], o)) g.push(o);
      }
    }
  }
  // Half the inns are a brewer's
  const brewer = owners.find(o => o[2] === 'brewery')?.[0] ?? 'landlords';
  for (const l of got) {
    const use = l.kit === 'shop' ? 'shop' : l.kit === 'inn' ? 'inn' : 'home',
      company = l.row?.owner,
      owner = l.free ? 'administration' : company || (use === 'inn' && r() < 0.5 ? brewer : 'landlords'),
      p = addPlot(w, id, net, {
        ...l,
        use,
        on: on(l.on),
        owner,
        join: l.kit === 'terrace' ? l.next.map(Boolean) : undefined,
      });
    if (l.free) continue;
    const vacant = l.homes && r() < 0.025;
    build(p, l.kit, {
      ...(l.row ? { style: l.row.style, built: l.row.at } : {}),
      homes: l.homes,
      people: vacant ? 0 : Array.from({ length: l.homes }, () => 3 + Math.floor(r() * 5)).reduce((a, b) => a + b, 0),
      state: vacant ? { empty: 1 + Math.floor(r() * 3) } : {},
    });
  }
  for (const q of def.things || [])
    if (q.kind === 'weir') {
      const n = G.RIVER.near(
        G.WEIR_X,
        G.river.reduce((a, p) => (Math.abs(p[0] - G.WEIR_X) < Math.abs(a[0] - G.WEIR_X) ? p : a))[1],
      );
      R.addThing(w, {
        place: id,
        kind: 'weir',
        x: Math.round(n.x),
        y: Math.round(n.y),
        a: atan2(n.ty, n.tx),
        W: G.RIVER_W,
        z: Math.round(G.level(n.x, true) * 1000) / 1000,
        drop: Math.round((G.level(n.x, false) - G.level(n.x, true)) * 1000) / 1000,
        skew: 0,
      });
    }
}

// The look of a whole row of houses that went up in that year, by this throw of the dice
function terrace(year, roll, W) {
  const styles = GAME.kits.terrace.styles,
    fits = s => W >= (styles[s].front ?? 0);
  return pick(GAME, dated(year), styles, 'row', { strand: 'building', throw: roll, fits }).id;
}

export { extend } from './extend.mjs';
// say(text): how far it has got, for whoever waits
export function make(seed = 1, region = FIRST, say = () => {}) {
  const { places, roads, owners, people, us } = told(region);
  for (const id in PLACES) delete PLACES[id];
  Object.assign(PLACES, sites(seed, given({ places, owners })));
  const w = R.empty(seed);
  if (region !== FIRST) w.region = region;
  Object.assign(w.parties.administration, us);
  for (const [id, name, cash] of people) R.addParty(w, { id, name, kind: 'person', cash });
  for (const [id, name, way, at, kit, size] of owners) {
    R.addParty(w, { id, name, kind: kit === 'farmyard' ? 'farm' : 'company', cash: 0 });
    w.firms[id] = {
      id,
      name,
      owner: id,
      way,
      place: at,
      building: null,
      cash: 0,
      size,
      hands: 0,
      out: 0,
      books: [],
      open: true,
    };
  }
  for (const id in places) {
    say(`Laying out ${places[id].name}: streets`);
    place(w, id, PLACES[id], seed, owners, say);
  }
  for (const [a, b, mode] of roads) {
    const id = `${a}-${b}`,
      pts = G.ROADS[id];
    R.addRoad(w, {
      id,
      a,
      b,
      km: Math.round(pts.reduce((s, p, i) => (i ? s + dist(p, pts[i - 1]) : 0), 0) / 100) / 10,
      mode,
      wear: 0.3,
      surface: mode === 'track' ? 'dirt' : 'gravel',
      pts,
    });
  }
  say('Dividing the land among its farms');
  // Farms, lanes, cottages and fields, on the land the villages leave. country() may refuse nothing: where there is no
  // good land there is no farm.
  Object.defineProperty(w, 'made', {
    value: country(w),
    configurable: true,
  }); /* what came of it, for whoever made it: not part of the record */
  // Now that everything stands, what each building looks like
  remember(w);
  return w;
}
// One that was saved before looks were written down gets them as it is opened
const known = w => {
  remember(w);
  return w;
};
// The saved region, or a new one if there is none or the code that makes it has changed. keep: take what is saved,
// whatever its age. region: another than the first. say: as for make()
export async function load(seed = 1, fresh = false, keep = false, region = FIRST, say) {
  const fs = await import('node:fs'),
    path = await import('node:path'),
    { gunzipSync } = await import('node:zlib'),
    { stamp } = await import('./stamp.mjs'),
    dir = path.join(import.meta.dirname, '..', 'out'),
    name = nameOf(seed, region),
    file = path.join(dir, `world-${name}.json`),
    mark = path.join(dir, `world-${name}.code`),
    code = stamp(region);
  if (!fresh && fs.existsSync(file) && (keep || (fs.existsSync(mark) && fs.readFileSync(mark, 'utf8') === code)))
    return known(JSON.parse(fs.readFileSync(file, 'utf8')));
  // ready-1.json.gz holds the region everybody starts with, worked out beforehand: making it takes a slow laptop half a
  // minute. It counts only while the code that made it is the same.   node make.mjs 1 ready   writes it again.
  let w = null;
  const ready = path.join(import.meta.dirname, `ready-${name}.json.gz`);
  if (!fresh && fs.existsSync(ready)) {
    const r = JSON.parse(gunzipSync(fs.readFileSync(ready)));
    if (r.code === code) w = r.world;
  }
  w ||= make(seed, region, say);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(w));
  fs.writeFileSync(mark, code);
  return w;
}
if (typeof process !== 'undefined' && process.argv[1] && import.meta.filename === process.argv[1]) {
  const t = performance.now(),
    [seed = 1, region = FIRST] = process.argv.slice(2).filter(a => a !== 'ready'),
    w = await load(+seed, true, false, region);
  console.log(
    'made in',
    ((performance.now() - t) / 1000).toFixed(1),
    's,',
    (JSON.stringify(w).length / 1e6).toFixed(2),
    'MB',
  );
  console.table(
    Object.fromEntries(
      Object.keys(w.places).map(k => [
        k,
        {
          ...R.totals(w, k),
          streets: Object.values(w.streets).filter(s => s.place === k).length,
          fields: Object.values(w.fields).filter(f => f.place === k).length,
        },
      ]),
    ),
  );
  for (const [k, d] of Object.entries(PLACES))
    console.log(
      k,
      'planned streets',
      d.parts.map(p => p.edges).join('+'),
      'homes',
      d.parts.map(p => `${p.got}/${p.homes}`).join(' '),
      d.lost ? 'NO ROOM: ' + d.lost : '',
    );
  console.log('check', R.check(w));
  if (process.argv.includes('ready')) {
    const fs = await import('node:fs'),
      path = await import('node:path'),
      { gzipSync } = await import('node:zlib'),
      { stamp } = await import('./stamp.mjs');
    fs.writeFileSync(
      path.join(import.meta.dirname, `ready-${nameOf.world(w)}.json.gz`),
      gzipSync(JSON.stringify({ code: stamp(w.region), world: w }), { level: 9 }),
    );
  }
}
