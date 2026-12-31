// Fields divided since their place was drawn up. The finished drawing (the bake) still has them whole; this puts right
// what it shows, from the record alone:
//   the plough stops at the new line, and what was taken is open grass like any other the painter knows; a hedge grows
//   along the line, thin at first, with a gap and a gate where the record has one;
//   and the old hedge goes where a new plot or street lies over it.
// It asks what ought to be there and changes what is not, so a saved game, another game and a second cut through the
// same field all go the same way.
//   const cut = new Cuts(town, at);   cut.look(world)  is there anything to do? (cut.news)
//   for (const boxes of cut.follow(world, quiet)) ...   does it, a field at a time, and gives the boxes whose shadows
//   have to be drawn again. quiet: at once, for a place nobody sees yet
// New plants are more copies of the models the place has already, behind its own in their lists, in squares of their
// own. While they come or go they are drawn by draw() here, dot by dot like everything else: see HOW IT CHANGES in
// town.mjs.
import { hedgerows } from '../world/green.mjs';
import { HEDGE } from '../../buildings/greenery.mjs';
import { FIELD } from '../../buildings/shade.mjs';
import { GW } from '../../buildings/ground-gl.mjs';
import { sowRows } from './fields.mjs';
import { LASTS, meets, weights, within } from './town.mjs';
const T2 = Math.PI * 2,
  SQUARE = 64,
  HEAD = 6.5; // HEAD: how far from its edge a field looks different, for it is ploughed along the hedge there
// How old a hedge is, by the months since the field was cut: just planted, filling out, and then like its neighbours.
// The numbers are places in SIZES (buildings/leaf.mjs).
const stageOf = months => (months < 36 ? 0 : months < 84 ? 1 : 2),
  GROWN = [
    [3, 3, 4, 3],
    [4, 1, 1, 4],
    [1, 1, 4, 5],
  ];
const off = (p, a, b) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))),
    q = [a[0] + dx * t, a[1] + dy * t];
  return [Math.hypot(p[0] - q[0], p[1] - q[1]), q];
};
const toLine = (p, L, shut) => {
  let d = 1e9;
  for (let i = shut ? 0 : 1; i < L.length; i++) d = Math.min(d, off(p, L[(i || L.length) - 1], L[i])[0]);
  return d;
};
const boxOf = (P, r = 0) =>
    P.reduce(
      (b, p) => [
        Math.min(b[0], p[0] - r),
        Math.min(b[1], p[1] - r),
        Math.max(b[2], p[0] + r),
        Math.max(b[3], p[1] + r),
      ],
      [1e9, 1e9, -1e9, -1e9],
    ),
  touch = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// The painter has one outline for each field. What is left of one in several pieces becomes a single outline, joined
// there and back along the shortest way between them: that lies outside both, and cancels out.
export function joined(L) {
  let P = (L[0] || []).slice();
  for (const Q of L.slice(1)) {
    let best = [1e9];
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length];
      Q.forEach((c, j) => {
        const e = Q[(j + 1) % Q.length],
          [d1, q1] = off(a, c, e),
          [d2, q2] = off(c, a, b);
        if (d1 < best[0]) best = [d1, i, a, j, q1];
        if (d2 < best[0]) best = [d2, i, q2, j, c];
      });
    });
    const [, i, a, j, b] = best;
    P = [...P.slice(0, i + 1), a, b, ...Q.slice(j + 1), ...Q.slice(0, j + 1), b, a, ...P.slice(i + 1)];
  }
  return P.filter((p, i) => {
    const q = P[(i + 1) % P.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3;
  });
}

export class Cuts {
  constructor(town, at) {
    Object.assign(this, {
      town,
      at,
      world: null,
      read: 0,
      heard: 0,
      month: null,
      news: false,
      roots: new Set(),
      laid: new Set(),
      index: new Map(),
      state: new Map(),
      groups: [],
      leaving: [],
      hidden: new Set(),
      made: 0,
    });
    town.cut = this;
    const { maps, plants } = town,
      C = maps.corners;
    this.drawn = (maps.fields || []).map(({ c, m }) =>
      Array.from({ length: m }, (_, k) => [C[c + k * 2], C[c + k * 2 + 1]]),
    );
    this.now = this.drawn.map(P => [P]);
    this.hedges = plants.flatMap((q, m) => (/^hedge\d/.test(q.kind || '') ? [m] : []));
    this.model = new Map(this.hedges.map(m => [plants[m].kind, m]));
  }
  // Is there news? Only the log is read, and once a month whether a hedge has grown.
  look(w) {
    if (w !== this.world) {
      this.news = true;
      return;
    }
    for (; this.heard < w.log.length; this.heard++)
      if (/^(field-gone|street|plot)$/.test(w.log[this.heard].type)) this.news = true;
    if (w.t !== this.month) {
      this.month = w.t;
      for (const s of this.state.values()) if (s.since !== null && stageOf(w.t - s.since) !== s.stage) this.news = true;
    }
  }

  *follow(w, quiet = false) {
    this.news = false;
    if (!this.drawn.length || this.town.D.read == null) {
      this.world = w;
      return;
    }
    const { town: T, at, roots, laid } = this,
      loc = p => [p[0] - at[0], p[1] - at[1]],
      F = w.fields,
      rootOf = f => {
        while (f.of && F[f.of]) f = F[f.of];
        return f.id;
      };
    if (w !== this.world) {
      this.world = w;
      this.read = T.D.read;
      roots.clear();
      laid.clear();
      this.index.clear();
    }
    for (; this.read < w.log.length; this.read++) {
      const { type, id } = w.log[this.read];
      if (type === 'field-gone' && F[id]) roots.add(rootOf(F[id]));
      else if (type === 'street' || type === 'plot') laid.add(id);
    }
    this.heard = this.read;
    this.month = w.t;
    if (!roots.size && !this.state.size) return;
    const want = new Map();
    for (const f of Object.values(F)) {
      if (!f.of && !roots.has(f.id)) continue;
      const r = rootOf(f);
      if (!roots.has(r)) continue;
      const i = this.find(r, f, loc);
      if (i < 0) continue;
      const q = want.get(i) || want.set(i, { live: [], gone: [] }).get(i);
      (f.gone == null ? q.live : q.gone).push(f);
    }
    for (const i of new Set([...want.keys(), ...this.state.keys()])) {
      const boxes = this.settle(i, want.get(i), w, loc, quiet);
      if (!want.has(i)) this.state.delete(i);
      yield boxes;
    }
  }
  // Which field of the drawing was this once? The one that most of its edges lie in, a step inwards.
  find(root, f, loc) {
    let i = this.index.get(root);
    if (i !== undefined) return i;
    const P = f.poly.map(loc),
      near = boxOf(P),
      votes = new Map();
    this.drawn.forEach((D, k) => {
      if (touch(boxOf(D), near))
        P.forEach((a, n) => {
          const b = P[(n + 1) % P.length],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          if (within(D, (a[0] + b[0]) / 2 - ((b[1] - a[1]) / l) * 0.4, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / l) * 0.4))
            votes.set(k, (votes.get(k) || 0) + 1);
        });
    });
    i = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1;
    this.index.set(root, i);
    return i;
  }

  // One field of the drawing, as the record has it now. want: its parts, or nothing if it is whole again.
  settle(i, want, w, loc, quiet) {
    const T = this.town,
      D = this.drawn[i],
      had = this.state.get(i) || { sig: JSON.stringify([D]), pieces: new Map(), hidden: new Set() },
      area = boxOf(D, 9),
      polys = want ? want.live.map(f => f.poly.map(loc)) : [D],
      sig = JSON.stringify(polys),
      since = want?.gone.length ? Math.min(...want.gone.map(f => f.gone)) : null,
      stage = since === null ? 0 : stageOf(w.t - since),
      pieces = new Map(),
      hide = new Set(),
      boxes = [];
    if (sig !== had.sig) {
      this.now[i] = polys;
      this.lay();
      for (const P of want?.gone.length ? want.gone.map(f => f.poly.map(loc)) : [D]) T.g.land?.touch(T, boxOf(P, HEAD));
    }
    if (want) {
      const near = (P, r) => touch(boxOf(P, r), area),
        ways = [],
        plots = [],
        late = { ways: [], plots: [] };
      for (const s of Object.values(w.streets))
        if (s.gone == null) {
          const p = s.pts.map(loc);
          if (near(p, 8)) {
            const q = [p, s.w / 2 + (s.walk || 0)];
            ways.push(q);
            if (this.laid.has(s.id)) late.ways.push(q);
          }
        }
      for (const r of Object.values(w.roads)) {
        const p = r.pts.map(loc);
        if (near(p, 8)) ways.push([p, 3.6]);
      }
      for (const p of Object.values(w.plots))
        if (p.gone == null) {
          const P = p.poly.map(loc);
          if (near(P, 2)) {
            plots.push(P);
            if (this.laid.has(p.id)) late.plots.push(P);
          }
        }
      // Would a length of hedge stand in a street or on somebody's plot? Asked of its middle and near both ends.
      const inWay = (x, y, a, ways, plots) =>
        [0, -0.36, 0.36].some(k => {
          const p = [x + Math.cos(a) * HEDGE * k, y + Math.sin(a) * HEDGE * k];
          return ways.some(([L, r]) => toLine(p, L) < r + 0.4) || plots.some(P => within(P, ...p));
        });
      const add = (m, x, y, dz, turn) => {
        const no = T.plants[m].weights ? null : -1;
        pieces.set([m, x.toFixed(1), y.toFixed(1), turn.toFixed(2)].join(), {
          m,
          spot: [x, y, T.height(x, y) + dz, turn],
          no,
        });
      };
      const sorts = stage > 1 ? this.beside(D) : null,
        gates = [];
      for (const f of want.live) {
        const { poly, gate } = f,
          g = gate && loc(gate);
        if (g && !this.gateAt(g, w)) {
          gates.push(g);
          const L = this.gateModels;
          if (L.length)
            add(
              L[Math.abs(Math.round(gate[0])) % L.length],
              g[0],
              g[1],
              0,
              (((gate[2] + Math.PI / 2) % T2) + T2) % T2 || 1e-6,
            );
        }
        if (f.kind !== 'fold')
          poly.forEach((a, k) => {
            const b = poly[(k + 1) % poly.length];
            if (toLine(loc([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), D, true) < 0.4) return; // an edge it always had
            hedgerows(
              [{ poly: [a, b], gate }],
              () => true,
              (X, Y, angle, gap, t) => {
                const [x, y] = loc([X, Y]),
                  k = Math.floor(t * 97) % 4;
                if (gap /* old hedges have holes, a new one is planted whole */ || inWay(x, y, angle, ways, plots))
                  return;
                const m = sorts?.length
                  ? sorts[Math.floor(t * 7919) % sorts.length]
                  : this.model.get('hedge' + (stage && t > 0.5 ? 1 : 0));
                if (m !== undefined)
                  add(
                    m,
                    x,
                    y,
                    -0.06,
                    ((((((angle + ((t * 31) % 1 < 0.5 ? Math.PI : 0)) % T2) + T2) % T2) / T2) * 0.998 +
                      0.001 +
                      GROWN[stage][k]) *
                      T2,
                  );
              },
            );
          });
      }
      // The old hedges: gone from new plots and streets, and from in front of a gate that wasn't there.
      this.each(area, (m, k, S) => {
        const x = S[k * 4],
          y = S[k * 4 + 1];
        if (
          gates.some(g => Math.hypot(g[0] - x, g[1] - y) < HEDGE * 0.5 + 1) ||
          inWay(x, y, S[k * 4 + 3], late.ways, late.plots)
        )
          hide.add(m * 65536 + k);
      });
    }
    // What of that is news.
    const gone = [];
    for (const id of hide) {
      const m = id >> 16,
        k = id & 65535,
        q = T.plants[m],
        S = q.spots;
      if (S[k * 4 + 2] < -5000) continue;
      gone.push({ m, spot: [...S.subarray(k * 4, k * 4 + 4)], no: q.base + k });
      S[k * 4 + 2] -= 1e4;
    }
    const back = [];
    for (const id of had.hidden)
      if (!hide.has(id) && ![...this.state].some(([j, s]) => j !== i && s.hidden.has(id))) {
        const m = id >> 16,
          k = id & 65535,
          S = T.plants[m].spots;
        if (S[k * 4 + 2] < -5000) {
          S[k * 4 + 2] += 1e4;
          back.push({ m, spot: [...S.subarray(k * 4, k * 4 + 4)] });
        }
      }
    const fresh = [...pieces].filter(([k]) => !had.pieces.has(k)).map(q => q[1]);
    for (const [k, p] of had.pieces)
      if (pieces.has(k)) pieces.set(k, p);
      else gone.push(p);
    const out = new Set(gone);
    if (gone.length || fresh.length) {
      for (const g of this.groups)
        if (g.pieces.some(p => out.has(p))) {
          boxes.push(this.extent(g.pieces));
          g.pieces = g.pieces.filter(p => !out.has(p));
          g.stale = true;
          if (g.came !== undefined) this.letGo(g);
        }
      this.groups = this.groups.filter(g => g.pieces.length || (T.squares.delete(g.key), false));
      const by = new Map();
      for (const p of fresh) {
        if (p.no === -1) p.no = this.number(p.spot);
        const k = Math.floor(p.spot[0] / SQUARE) * 4096 + Math.floor(p.spot[1] / SQUARE);
        (by.get(k) || by.set(k, []).get(k)).push(p);
      }
      for (const L of by.values())
        this.groups.push({
          key: 'cut' + this.made++,
          pieces: L,
          stale: true,
          herds: new Map(),
          came: quiet || T.clock === undefined ? undefined : T.clock,
        });
      this.repack();
      if (!quiet) this.fell(gone);
      else this.unnumber(gone);
      if (gone.length) boxes.push(this.extent(gone));
      if (fresh.length) boxes.push(this.extent(fresh));
      T.more = true;
    }
    if (back.length) {
      T.version++;
      boxes.push(this.extent(back));
    }
    for (const b of boxes) T.tell(b.lo, b.hi);
    this.state.set(i, { sig, pieces, hidden: hide, since, stage });
    return boxes;
  }

  // ---- The ground ----
  // The outlines of all fields, written again behind their numbers, and those with them, for they say where an outline
  // begins. Everybody else reads maps.fields and maps.corners.
  lay() {
    const { g, maps } = this.town,
      gl = g.gl,
      o = maps.GI[41],
      P = this.now.map(joined);
    let c = maps.fields.length * FIELD;
    maps.fields.forEach((f, i) => {
      f.c = c;
      f.m = P[i].length;
      c += f.m * 2;
    });
    const a = new Float32Array(c);
    maps.fields.forEach((f, i) => a.set(P[i].flat(), f.c));
    maps.corners = a;
    if (o + c > GW * maps.GF.h) {
      const old = maps.GF,
        t = g.tex(GW, Math.ceil((o + c) / GW) + 2, gl.R32F);
      g.blit(old, t, [0, 0, GW, old.h], [0, 0]);
      g.free(old);
      maps.GF = t;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, maps.GF.tex);
    for (let k = maps.fields.length * FIELD; k < c;) {
      const n = Math.min(c - k, GW - ((o + k) % GW));
      g.send((o + k) % GW, ((o + k) / GW) | 0, n, 1, gl.RED, gl.FLOAT, a.subarray(k, k + n));
      k += n;
    }
    sowRows(g, maps, maps.sown ?? 5);
  }

  // ---- What stands on it ----
  // Every length of hedge the drawing has in a box: f(model, which, spots).
  each([x0, y0, x1, y1], f) {
    const { squares, plants } = this.town;
    for (const [key, s] of squares)
      if (typeof key === 'number' && s.lo[0] < x1 && s.hi[0] > x0 && s.lo[1] < y1 && s.hi[1] > y0)
        for (const m of this.hedges) {
          const r = s.runs.get(m);
          if (r) for (let k = r[0]; k < r[0] + r[1]; k++) f(m, k, plants[m].spots);
        }
  }
  // What sort of hedge the field has round it: the models along its edge, each as often as it stands there.
  beside(D) {
    const L = [];
    this.each(boxOf(D, 3), (m, k, S) => {
      if (toLine([S[k * 4], S[k * 4 + 1]], D, true) < 2.5) L.push(m);
    });
    return L;
  }
  // Did the drawing put a gate here? It knows them by nothing but where they stand.
  gateAt(g, w) {
    if (!this.gates) {
      const at = new Set(
        Object.values(w.fields)
          .filter(f => f.gate)
          .map(f => `${(f.gate[0] - this.at[0]).toFixed(1)},${(f.gate[1] - this.at[1]).toFixed(1)}`),
      );
      this.gates = [];
      this.gateModels = [];
      this.town.plants.forEach((q, m) => {
        if (q.kind || !q.n) return;
        const L = Array.from({ length: q.n }, (_, k) => [q.spots[k * 4], q.spots[k * 4 + 1]]);
        if (L.filter(p => at.has(`${p[0].toFixed(1)},${p[1].toFixed(1)}`)).length < q.n * 0.5) return;
        this.gateModels.push(m);
        this.gates.push(...L);
      });
    }
    return this.gates.some(p => Math.hypot(p[0] - g[0], p[1] - g[1]) < 0.1);
  }
  extent(L) {
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const { m, spot: s } of L) {
      const n = this.town.plants[m].near,
        R = Math.max(...[0, 1].map(k => Math.max(Math.abs(n.lo[k]), Math.abs(n.hi[k])))) * 1.42 * 1.42,
        z = s[2] < -5000 ? s[2] + 1e4 : s[2];
      for (const k of [0, 1]) {
        lo[k] = Math.min(lo[k], s[k] - R);
        hi[k] = Math.max(hi[k], s[k] + R);
      }
      lo[2] = Math.min(lo[2], z + n.lo[2]);
      hi[2] = Math.max(hi[2], z + n.hi[2] * 1.42);
    }
    return { lo, hi };
  }
  // The place's lists again: its own plants as they are, then ours, square by square.
  repack() {
    const T = this.town,
      by = new Map();
    for (const g of this.groups) {
      if (g.stale) {
        Object.assign(g, this.extent(g.pieces));
        g.stale = false;
      }
      g.runs = new Map();
      T.squares.set(g.key, g);
      for (const p of g.pieces) {
        let q = by.get(p.m);
        if (!q) by.set(p.m, (q = []));
        const r = g.runs.get(p.m);
        r ? r[1]++ : g.runs.set(p.m, [T.plants[p.m].n + q.length, 1]);
        q.push(p);
      }
    }
    for (const [m, q] of T.plants.entries()) {
      const L = by.get(m);
      if (!L && !q.more) continue;
      const S = new Float32Array((q.n + (L?.length || 0)) * 4);
      S.set(q.spots.subarray(0, q.n * 4));
      L?.forEach((p, k) => S.set(p.spot, (q.n + k) * 4));
      q.spots = S;
      q.more = L ? Uint32Array.from(L, p => p.no ?? this.blank()) : null;
    }
    T.runsOf();
    T.version++;
  }
  // Leaves need no number of their own: they share one that says nothing, as the country's do. Whatever has a grain
  // does.
  blank() {
    const T = this.town;
    if (T.still === undefined) {
      T.still = T.free.pop() ?? T.count++;
      this.write(T.still, [0, 0, 0, 0]);
    }
    return T.still;
  }
  number(spot) {
    const T = this.town,
      no = T.free.pop() ?? T.count++;
    if (no >= 65535) throw Error('more in this place than the renderer can number');
    this.write(no, spot);
    return no;
  }
  unnumber(L) {
    for (const p of L) if (p.no != null && p.no >= this.town.plain) this.town.free.push(p.no);
  }
  write(no, v) {
    const T = this.town,
      gl = T.g.gl;
    T.table.set(v, no * 4);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, T.mats.tex);
    T.g.send(no % 1020, (no / 1020) | 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(v));
  }

  // ---- Coming and going ----
  // Plants taken out of the lists, shown for a moment longer while they go. town.clearPlants() sends its own here too.
  fell(L) {
    const T = this.town;
    if (!L.length) return;
    if (T.clock === undefined) return this.unnumber(L);
    this.leaving.push({ pieces: L, ...this.extent(L), herds: new Map(), left: T.clock });
    T.more = true;
  }
  letGo(g) {
    const gl = this.town.g.gl;
    for (const c of g.herds.values()) {
      gl.deleteBuffer(c.at);
      gl.deleteBuffer(c.ids);
      gl.deleteVertexArray(c.vao);
    }
    g.herds.clear();
  }
  // Once a picture, before it is drawn.
  tick() {
    const T = this.town,
      done = from => {
        const over = T.clock - from >= LASTS;
        if (!over) T.more = true;
        return over;
      };
    for (const g of this.groups)
      if (g.came !== undefined) {
        T.tell(g.lo, g.hi);
        if (done(g.came)) {
          g.came = undefined;
          this.letGo(g);
        }
      }
    if (this.leaving.length)
      this.leaving = this.leaving.filter(g => {
        T.tell(g.lo, g.hi);
        if (!done(g.left)) return true;
        this.letGo(g);
        this.unnumber(g.pieces);
        return false;
      });
  }
  // For the eye only: the sun has them, or hasn't, from the first.
  draw(M, rect, kind, least, mixed) {
    const T = this.town,
      { g } = T,
      gl = g.gl;
    for (const L of [this.groups, this.leaving])
      for (const G of L) {
        const from = G.came ?? G.left;
        if (from === undefined || !meets(G, M, rect)) continue;
        for (const m of new Set(G.pieces.map(p => p.m))) {
          const q = T.plants[m];
          if (q.size < least) continue;
          const l = q.weights ? Math.round(q.stand ?? 0) : undefined,
            mesh = l === undefined ? (kind !== 'near' && q.crown) || q[kind] : weights(q)[l];
          let c = G.herds.get(mesh);
          if (!c) {
            const P = G.pieces.filter(p => p.m === m);
            G.herds.set(mesh, (c = T.herd(mesh, mesh.n, true)));
            gl.bindBuffer(gl.ARRAY_BUFFER, c.at);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P.flatMap(p => p.spot)), gl.STATIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, c.ids);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              Uint32Array.from(P, p => p.no ?? this.blank()),
              gl.STATIC_DRAW,
            );
            c.count = P.length;
          }
          c.level = l;
          T.part(c);
          mixed.push({
            m: c,
            first: q.first,
            side: G.came === undefined ? -1 : 1,
            way: Math.max(0, Math.min(1, (T.clock - from) / LASTS)),
          });
        }
      }
  }
  close() {
    for (const g of [...this.groups, ...this.leaving]) this.letGo(g);
    this.groups = [];
    this.leaving = [];
  }
}
