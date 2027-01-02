// One place on the graphics card: its ground, buildings and plants, in the place's own frame. It draws them for the
// eye, the sun and the sky alike, and lets buildings come and go.
// Grew out of buildings/orbit-town.mjs. CHANGES TO MERGE:
//  1  Buildings are kept by record id, can be added and removed, and have three meshes: near (as made), far (no
//  slivers, a third of the leaves) and block (hides the sky, and is what the cursor hits).
//     Only near meshes round the camera are on the card; see want().
//  2  Plants are sorted into 32 m squares, and whole squares are tested against the view instead of each plant. draw()
//  takes any matrix and any part of it, so one function serves the eye, the sun and the sky.
//  3  The place table comes first in the material texture and the materials after it, with free rows, so both can
//  change.
//  4  The ground is cut into 64 m squares at two steps, 1 m and 4 m. The Town class from town-gl.mjs isn't used.
//  6  The trees and bushes of buildings/greenery.mjs come in four weights, by name; the country round about has the
//  same ones, by the same rules.
//  9  Nothing changes its model between one frame and the next. A tree goes over from one weight to the next dot by
//  dot, each model of tree at a zoom of its own; so does a building when its full model comes or goes, or when it is
//  put in or taken out. See HOW IT CHANGES.
//  5  townData() isn't used, only readPack(): it uploads every plant a second time.
import { readPack } from '../../buildings/town-data.mjs';
import { YARD } from '../../buildings/biome.mjs';
import { GW } from '../../buildings/ground-gl.mjs';
import { TYPES } from '../../buildings/glsl.mjs';
import { corners } from './fields.mjs';
import { distantBuildings, headOf, thin, REG_STEP } from './distant.mjs';
import { lookOf, mark as markOf } from '../record.mjs';
import { hire } from '../core/game.mjs';
import { letterRows } from '../kits/signs.mjs';
// LAND: the material number that marks a pixel of ground. TABLE: rows for where things stand, 1020 to a row, and after
// them for the letters of the signs
export const LAND = 0xffffff,
  TILE = 32,
  CELL = 64,
  MOST = 65535,
  TABLE = 66;

// Does a box show in part of a projection? rect: x0, y0, x1, y1, where the whole is -1 to 1.
export const meets = ({ lo, hi }, M, r) => {
  for (let i = 0; i < 2; i++) {
    let a = M[12 + i],
      b = a;
    for (let j = 0; j < 3; j++) {
      const s = M[j * 4 + i],
        x = s * lo[j],
        y = s * hi[j];
      if (x < y) {
        a += x;
        b += y;
      } else {
        a += y;
        b += x;
      }
    }
    if (a > r[i + 2] || b < r[i]) return false;
  }
  return true;
};
export const spanOf = (boxes, M) => {
  const r = [1e9, 1e9, -1e9, -1e9];
  for (const { lo, hi } of boxes)
    for (let i = 0; i < 2; i++) {
      let a = M[12 + i],
        b = a;
      for (let j = 0; j < 3; j++) {
        const x = M[j * 4 + i] * lo[j],
          y = M[j * 4 + i] * hi[j];
        a += Math.min(x, y);
        b += Math.max(x, y);
      }
      r[i] = Math.min(r[i], a);
      r[i + 2] = Math.max(r[i + 2], b);
    }
  return r;
};
// Arrays to fill and send to the card, kept and used again: making new ones every frame gives the browser rubbish to
// collect, and that shows.
let pad = new Float32Array(4096),
  padIds = new Uint32Array(1024);
const scratch = n => (n <= pad.length ? pad : (pad = new Float32Array(Math.ceil(n * 1.4)))),
  scratchIds = n => (n <= padIds.length ? padIds : (padIds = new Uint32Array(Math.ceil(n * 1.4))));
// How much of a tree to draw. For the eye it goes by the zoom, see zoomed(); the sun does with less, and the sky with
// least.
const falls = sort => sort === 0 || sort === 6 || sort === 7; // SORTS in leaf.mjs: leaf, early, late
const BIGGEST = 1.42,
  weights = q => [q.few || q.crown, q.canopy, q.far, q.near],
  weigh = (q, kind) => (kind === 'near' ? q.canopy : kind === 'far' ? q.crown : q.size > 3 ? q.block : null);
// HOW IT CHANGES. STEPS: at how many pixels a metre a tree takes its next heavier model, on average (the last: before
// that its tufts are three pixels large, and glitter). Hardly any does so below 1.3, 3 and 6.2, where they once all did
// at once: a heavier model any earlier cost up to 8 ms a frame in the woods of Stennet.
// All of a wood at once would show. There are some fifty models of trees and bushes, five of the oak alone, and each
// has its own moment, within SPREAD of that on either side as a power of e. So a wood changes by a fiftieth at a time,
// and however long the camera stays between two weights, every tree is drawn once.
// It was once every tree by itself, those in between drawn with both models all the time: four times as many draws at
// 1.4 pixels a metre, and on an Adreno under Direct3D it is the number of draws that costs, up to 6 ms a frame.
// When its moment comes a model takes MELTS milliseconds, and only so long are both drawn: each dot of the picture
// shows one of them, another in every frame, and some trees go before others. See MORPH in buildings/orbit-shaders.mjs.
// RUSH: how much of that time one tree takes, against the time by which the first goes before the last.
const STEPS = [1.4, 3.2, 6.6].map(Math.log),
  SPREAD = 0.13,
  RUSH = 1,
  MELTS = 500,
  QUICK = 2,
  LASTS = 400; // LASTS: milliseconds a building takes
// neighbours on the list, such as two oaks, lie far apart
const momentOf = i => ((i * 0.618034 + 0.5) % 1) * 2 - 1,
  levelAt = (u, moment) => STEPS.filter(s => u > s + moment * SPREAD).length;
// Side by side the lighter and the heavier model of the same trees are not quite equally bright: a wood would light up
// as it changes. EVEN: how much brighter the heavier one is at each step, leaves in June and bare twigs in January, by
// the mean colour of a wood drawn wholly with one and wholly with the other. As a step comes near, both go half of the
// way to meet, and are themselves again a little further on.
const EVEN = [
    [0.932, 0.94],
    [1.12, 0.944],
    [1.062, 1.02],
  ],
  evenAt = u =>
    [0, 1, 2, 3].map(l =>
      [0, 1].map(k => {
        let g = 1;
        for (const [i, side] of [
          [l - 1, -0.5],
          [l, 0.5],
        ])
          if (EVEN[i]) {
            const x = Math.max(0, Math.min(1, (Math.abs(u - STEPS[i]) - SPREAD) / 0.3));
            g *= EVEN[i][k] ** (side * (1 - x * x * (3 - 2 * x)));
          }
        return g;
      }),
    );
const forOne = f => (f * RUSH + 0.5) / (1 + RUSH); // a building isn't turned: its moment is .5
const WATER = TYPES.indexOf('water'),
  watery = a => {
    for (let i = 3; i < a.length; i += 12) if (a[i] === WATER) return true;
    return false;
  };
// Windows and marks on walls know their own corner in the place's frame; the shader counts from the spot in the
// building's row.
const GLASS = TYPES.indexOf('glass'),
  IRON = TYPES.indexOf('corr'),
  centred = (a, [x, y]) => {
    a = a.slice();
    for (let i = 0; i < a.length; i += 12)
      if (
        a[i + 3] === GLASS
          ? a[i + 5] >= 1
          : a[i + 3] < 14 && a[i + 3] !== IRON && (a[i + 6] >= 8 || (a[i + 6] >= 5 && a[i + 6] < 6))
      ) {
        a[i + 8] -= x;
        a[i + 9] -= y;
      }
    return a;
  };
export { LASTS, weights };
export const ALL = [-1, -1, 1, 1],
  DRIFT = [85, 145]; // DRIFT: how far a full plume is blown, for leaving out those that can't show
const segs = (p, a, b) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};
export const within = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};

const round = L => {
  const left = L.sort((a, b) => a[0] - b[0]),
    out = left.splice(0, 1);
  while (left.length) {
    const p = out.at(-1);
    let b = 0,
      d = 1e9;
    left.forEach((l, i) => {
      const e = (l[0] - p[0]) ** 2 + (l[1] - p[1]) ** 2;
      if (e < d) {
        d = e;
        b = i;
      }
    });
    out.push(left.splice(b, 1)[0]);
  }
  return out;
};
// Who lives behind a pane of glass, in the place of the material's `occ` where that isn't 0: see the lit windows in
// buildings/orbit-shaders.mjs. 1 a house, 2 a villa, 3 a shop, 4 an inn, 5 a works, 6 dark at night.
const WHO = { cottage: 1, terrace: 1, villa: 2, shop: 3, inn: 4, church: 6, school: 6, station: 6, market: 6 },
  peopled = (mats, kit) => {
    const who = kit ? (WHO[kit] ?? 5) : 1;
    for (let i = 0; i + 11 < mats.length; i += 12) if (mats[i + 3] === 15 && mats[i + 6] > 0) mats[i + 6] = who;
  };
// A building's own number, from its id: moss, tint, stains and the hours of its lamps hang on it. The slot on the card
// won't do, for a farm gets another when its full model takes over from the light one.
// in the table where a plant has its turn, whose whole circles say its size: eight at most, so never more than 51
const ownNumber = id => {
    let h = 17;
    for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return 1 + (((h ^ (h >>> 15)) >>> 0) % 4093);
  },
  OWN = 100;
export class Town {
  // made: what the worker's load() gave back. gone: is this building of the bake no longer in the record?
  // slowly: leave the work in this.filling, a generator that yields the bytes it has just sent, so a journey isn't held
  // up.
  constructor(g, made, gone = () => false, slowly = false, kitOf = () => null) {
    this.g = g;
    this.kitOf = kitOf;
    this.cells = [];
    this.plants = [];
    this.order = [];
    this.items = new Map();
    this.geometryBytes = 0;
    const it = this.fill(made, gone);
    if (slowly) this.filling = it;
    else for (const _ of it);
  }
  *fill(made, gone) {
    const g = this.g,
      G = g.gl,
      { D, raw } = readPack(made.pack);
    Object.assign(this, { D, paving: made.paving, mid: D.mid, free: [], freeRows: [], version: 0 });
    const F = raw(D.ground.F, Float32Array),
      U = raw(D.ground.U, Uint32Array),
      M = raw(D.ground.M);
    this.ground = { ...D.ground, F, U, M };
    this.maps = corners(yield* g.groundMapsSlowly(this.ground), F);
    const { GI, GR } = D.ground,
      at = (r, x, y) => {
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
    this.height = (x, y) => at(x > 2 && y > 2 && x < GI[0] - 2 && y < GI[1] - 2 ? 0 : 1, x, y); // as townData() does it
    this.inner = [0, 0, GI[0] - 1, GI[1] - 1];
    // the planned land, and the land round it
    this.outer = [GR[4], GR[5], GR[4] + (GI[3] - 1) * GR[6], GR[5] + (GI[4] - 1) * GR[6]];

    const rows = D.buildings.concat(D.plants).reduce((n, m) => n + m.mats[1] / 16320, 0);
    this.next = TABLE;
    this.rows = TABLE + Math.ceil(rows * 1.3) + 160;
    this.mats = g.tex(1020, this.rows, G.RGBA32F);
    this.table = new Float32Array(TABLE * 4080);
    {
      const L = letterRows();
      if (65536 + L.length / 4 > TABLE * 1020) throw Error('no room for the letters of the signs');
      this.table.set(L, 65536 * 4);
    }
    /* no object has a number that high */ this.count = 0;
    // Plants: every copy in one table, sorted by square, model by model.
    const squares = new Map();
    this.squares = squares;
    for (const [m, p] of D.plants.entries()) {
      const full = raw(p.at, Float32Array),
        n = full.length / 4,
        key = i => Math.floor(full[i * 4] / TILE) * 4096 + Math.floor(full[i * 4 + 1] / TILE),
        ids = Array.from({ length: n }, (_, i) => i).sort((a, b) => key(a) - key(b) || a - b),
        spots = new Float32Array(n * 4),
        base = this.count,
        R = Math.max(...[0, 1].map(k => Math.max(Math.abs(p.lo[k]), Math.abs(p.hi[k])))) * 1.42 * (p.mid ? BIGGEST : 1),
        tall = p.hi[2] * (p.mid ? BIGGEST : 1);
      if (base + n > MOST - 4096) throw Error('more plants in this place than the renderer can number');
      ids.forEach((q, i) => {
        spots.set(full.subarray(q * 4, q * 4 + 4), i * 4);
        const k = key(q),
          s = squares.get(k) || { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], runs: new Map() },
          x = spots[i * 4],
          y = spots[i * 4 + 1],
          z = spots[i * 4 + 2];
        squares.set(k, s);
        const run = s.runs.get(m);
        run ? run[1]++ : s.runs.set(m, [i, 1]);
        s.lo = [Math.min(s.lo[0], x - R), Math.min(s.lo[1], y - R), Math.min(s.lo[2], z + p.lo[2])];
        s.hi = [Math.max(s.hi[0], x + R), Math.max(s.hi[1], y + R), Math.max(s.hi[2], z + tall)];
      });
      this.count += n;
      this.table.set(spots, base * 4);
      const first = this.paint(raw(p.mats, Float32Array)),
        mesh = (buf, n) => {
          this.allocate(buf.byteLength);
          const s = p.mid ? this.sorted(buf) : { buf },
            c = this.herd(g.uploadPacked({ ...p, buf: s.buf, n, mats: null }), n);
          c.cut = s.cut;
          return c;
        };
      const { crown, canopy, few, far } = made.plants[m],
        before = this.geometryBytes; // both light copies were made by the worker
      this.plants.push({
        kind: p.kind,
        weights: !!p.mid,
        crown: crown && mesh(crown, crown.length / 5),
        canopy: canopy && mesh(canopy, canopy.length / 5),
        few: few && mesh(few, few.length / 5),
        spots,
        base,
        first,
        n,
        size: Math.max(p.hi[2] - p.lo[2], R),
        near: mesh(raw(p.buf), p.n),
        far: mesh(far, far.length / 5),
        block: mesh(raw(p.low.buf), p.low.n),
      });
      yield this.geometryBytes - before + n * 40;
    }
    this.runsOf();
    this.plain = this.count; // building numbers start here
    for (const [i, b] of D.buildings.entries()) {
      if (!gone(b.id ?? 'bake' + i))
        this.add(
          this.make(b.id ?? 'bake' + i, {
            buf: raw(b.buf),
            n: b.n,
            mats: raw(b.mats, Float32Array),
            lo: b.lo,
            hi: b.hi,
            F: b.F,
            ...made.buildings[i],
            smoke: b.smoke,
          }),
        );
      yield made.buildings[i].far.byteLength + made.buildings[i].block.byteLength;
    }
    G.bindTexture(G.TEXTURE_2D, this.mats.tex);
    this.g.send(0, 0, 1020, TABLE, G.RGBA, G.FLOAT, this.table);
    // The ground, in squares.
    const [x0, y0, x1, y1] = this.outer;
    for (let x = Math.floor(x0 / CELL) * CELL; x < x1; x += CELL, yield 4e5)
      for (let y = Math.floor(y0 / CELL) * CELL; y < y1; y += CELL) this.cells.push({ x, y, ...this.sheet(x, y, 4) });
    this.low = Math.min(...this.cells.map(c => c.lo[2]));
    this.top = () =>
      Math.max(
        ...this.cells.map(c => c.hi[2]),
        ...[...this.items.values()].map(b => b.hi[2]),
        ...[...squares.values()].map(s => s.hi[2]),
      );
    G.vertexAttribI4ui(4, 0, 0, 0, 0); // the ground has no numbers of its own
  }
  // What stands in each square, once more as one flat list: which model, the first of them and how many. Asking every
  // square about every model took 5 ms a drawing.
  runsOf() {
    const L = [];
    for (const s of this.squares.values()) {
      s.from = L.length;
      for (const [m, [a, n]] of s.runs) L.push(m, a, n);
      s.to = L.length;
    }
    this.flat = new Uint32Array(L);
    this.many = new Uint32Array(this.plants.length);
    this.where = new Uint32Array(this.plants.length);
  }
  allocate(n) {
    this.g.geometry(n);
    this.geometryBytes += n;
  }
  get bytes() {
    return (
      this.geometryBytes +
      (this.country?.bytes || 0) +
      this.rows * 16320 +
      this.ground.F.byteLength +
      this.ground.U.byteLength +
      this.ground.M.byteLength
    );
  }

  // The page calls this before lighting a real place, and again when it changes to another record. The place is on show
  // at
  // once by itself; the country joins it at the start of a frame, as soon as its worker is done. Keep outer local: it
  // sizes
  // the fixed light. Only the camera uses the wider bounds.
  region(world, place) {
    if (!this.D.place || !world.places[place] || !world.roads) return;
    this.place = place;
    this.origin = world.places[place].at;
    const g = this.g;
    g.country ??= new Country(g);
    g.country.middle ??= this.origin;
    g.country.home ??= place;
    g.country.follow(world);
    if (g.country.data) this.join();
  }
  // What looks different since the last picture, as boxes in this place's frame, for whoever keeps pictures: see
  // keep.mjs. Nobody listens before the first picture of the place.
  news = null;
  tell(lo, hi) {
    this.news?.push([lo, hi]);
    if (this.news?.length > 400) this.news.length = 400;
  }
  // Once a frame, drawn or not. Says whether there is something new to see.
  hung = 0;
  settle() {
    this.hung = 0;
    if (this.more) {
      this.more = false;
      this.settle();
      return true;
    }
    const c = this.origin && this.g.country;
    if (!c) return false;
    c.home = this.place;
    /* the one being drawn, not one that is still coming */ c.look();
    if (c.data && c.data !== this.country) this.join();
    if (!this.country || this.known === c.version) return false;
    this.census();
    return true;
  }
  join() {
    const { g, origin } = this,
      gl = g.gl,
      again = !!this.country,
      country = (this.country = g.country.data);
    if (again) {
      this.known = -1;
      return;
    }
    this.bounds = country.bounds.map((x, i) => x - origin[i % 2]);
    this.tiles = new Map();
    this.distant = [];
    // Hand over to the country grid at a common row of vertices. Feather the
    // last 48 metres of baked heights into that grid on the way out.
    const box = (this.countryBox = this.outer.map((v, i) => (i < 2 ? Math.ceil : Math.floor)(v / PATCH) * PATCH));
    const local = this.height;
    this.height = (x, y) => {
      const d = Math.min(x - box[0], y - box[1], box[2] - x, box[3] - y);
      if (d >= 48) return local(x, y);
      const h = country.height(x + origin[0], y + origin[1]);
      return d <= 0 ? h : h + ((local(x, y) - h) * d) / 48;
    };
    this.cells = this.cells.filter(c => {
      const d = Math.min(c.x - box[0], c.y - box[1], box[2] - c.x - CELL, box[3] - c.y - CELL);
      if (d >= 48) return true;
      for (const k of ['near', 'far'])
        if (c[k]) {
          gl.deleteVertexArray(c[k].vao);
          gl.deleteBuffer(c[k].vbo);
          this.allocate(-c[k].bytes);
          c[k] = null;
        }
      if (d < 0) return false;
      Object.assign(c, this.sheet(c.x, c.y, 4));
      return true;
    });
  }
  // What stands outside this place, from the shared list. Meshes go to the card when they first show, and once for all
  // places.
  census() {
    const { g, country, origin, place, countryBox: box } = this,
      gl = g.gl,
      was = new Map(this.distant.map(b => [b.m, b]));
    this.known = g.country.version;
    if (this.rows0 === undefined || country.count !== this.colours) {
      if (this.rows0 !== undefined) this.freeRows.push([this.rows0 / 340, this.painted]);
      this.rows0 = this.paint(country.mats);
      this.painted = country.mats.length / 4080;
      this.colours = country.count;
      for (const b of this.distant) b.first = this.rows0;
    }
    this.distant = [];
    for (const m of country.meshes) {
      if (m.place === place && !m.far) continue;
      const old = was.get(m);
      if (old) {
        was.delete(m);
        this.distant.push(old);
        continue;
      }
      const pos = [m.offset[0] - origin[0], m.offset[1] - origin[1], m.offset[2], 0],
        shift = a => a.map((v, i) => v + pos[i]),
        lo = shift(m.lo),
        hi = shift(m.hi),
        out = (x, y) => x < box[0] || x > box[2] || y < box[1] || y > box[3];
      let runs = null;
      if (m.parts) {
        if (!(
          out(lo[0], lo[1]) &&
          out(hi[0], hi[1]) &&
          (hi[0] < box[0] || lo[0] > box[2] || hi[1] < box[1] || lo[1] > box[3])
        )) {
          runs = [];
          for (const [first, n, x, y] of m.parts)
            if (out(x - origin[0], y - origin[1])) {
              const r = runs.at(-1);
              r && r[0] + r[1] === first ? (r[1] += n) : runs.push([first, n]);
            }
          if (!runs.length) continue;
        }
      } else if (!m.place && !out((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2)) continue;
      const no = this.free.pop() ?? this.count++;
      if (no >= MOST) throw Error('Too many objects for region');
      this.table.set([pos[0], pos[1], pos[2], m.id ? OWN + ownNumber(m.id) : 0], no * 4);
      this.distant.push({ m, lo, hi, no, pos, runs, first: this.rows0, mesh: null });
      this.tell(lo, hi);
    }
    for (const b of was.values()) {
      this.tell(b.lo, b.hi);
      this.unhang(b);
      this.free.push(b.no);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.mats.tex);
    this.g.send(0, 0, 1020, TABLE, gl.RGBA, gl.FLOAT, this.table);
  }
  // A few of them a frame, or the first sight of the country holds up the picture.
  hang(b, all) {
    if (!all && this.hung++ > 14) {
      this.more = true;
      this.tell(b.lo, b.hi);
      return null;
    }
    const { g } = this,
      gl = g.gl,
      m = b.m;
    m.gpu ||= g.country.upload(m);
    const c = this.herd(m.gpu, m.gpu.n, true);
    gl.bindBuffer(gl.ARRAY_BUFFER, c.at);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.pos), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, c.ids);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array([b.no]), gl.STATIC_DRAW);
    c.count = 1;
    return (b.mesh = c);
  }
  unhang(b) {
    const c = b.mesh,
      gl = this.g.gl;
    if (!c) return;
    gl.deleteBuffer(c.at);
    gl.deleteBuffer(c.ids);
    gl.deleteVertexArray(c.vao);
    b.mesh = null;
  }

  // Outside the bake use 128 m patches. The cap is independent of distance
  // travelled. The light only needs terrain near its own volume.
  // The ground, with the simple program.
  onBare(b, p, M, look) {
    const G = this.g.gl;
    G.useProgram(b);
    if (b !== p) {
      G.uniform3fv(b.u.midst.l, this.midst);
      G.uniformMatrix4fv(b.u.M.l, false, M);
      G.uniform1fv(b.u.show.l, this.g.show);
      G.uniform3fv(b.u.look.l, look);
    }
    G.uniform1i(b.u.first.l, LAND);
  }
  countryside(M, rect, p, around, ppm, kind, bare, look) {
    const { g, countryBox: box, bounds, tiles } = this,
      gl = g.gl;
    let tris = 0;
    const [x, y, r] = around;
    if (p) this.onBare(bare || p, p, M, look);
    for (let X = Math.floor(Math.max(x - r, bounds[0]) / PATCH) * PATCH; X < Math.min(x + r, bounds[2]); X += PATCH)
      for (let Y = Math.floor(Math.max(y - r, bounds[1]) / PATCH) * PATCH; Y < Math.min(y + r, bounds[3]); Y += PATCH) {
        if (X >= box[0] && Y >= box[1] && X < box[2] && Y < box[3]) continue;
        const key = X * 32768 + Y;
        let m = tiles.get(key);
        if (!meets(m || { lo: [X - 1, Y - 1, -10], hi: [X + PATCH + 1, Y + PATCH + 1, 400] }, M, rect)) continue;
        if (m) tiles.delete(key);
        else {
          m = this.sheet(X, Y, REG_STEP, PATCH).far;
          if (tiles.size >= 768) {
            const first = tiles.keys().next().value,
              old = tiles.get(first);
            gl.deleteBuffer(old.vbo);
            gl.deleteVertexArray(old.vao);
            this.allocate(-old.bytes);
            tiles.delete(first);
          }
        }
        tiles.set(key, m);
        g.draw(m);
        tris += m.n / 3;
      }
    if (p) gl.useProgram(p);
    for (const b of this.distant)
      if (b.hi[0] >= x - r && b.lo[0] <= x + r && b.hi[1] >= y - r && b.lo[1] <= y + r && meets(b, M, rect)) {
        if (p) gl.uniform1i(p.u.first.l, b.first);
        const c = b.mesh || this.hang(b, !p);
        if (!c) continue;
        if (!b.runs) {
          g.draw(c);
          tris += c.n / 3;
        } else {
          gl.bindVertexArray(c.vao);
          for (const [first, n] of b.runs) {
            gl.drawArraysInstanced(gl.TRIANGLES, first, n, 1);
            tris += n / 3;
          }
        }
      }
    return tris + this.woods(M, rect, p, around, ppm, kind, bare, look);
  }
  // What grows beyond the place's own drawing: the country says what stands where, and this place's models of the same
  // names stand there. They need no numbers of their own, for nothing about a leaf depends on which tree it is on.
  woods(M, rect, p, [x, y, r], ppm, kind, bare, look) {
    const { g, country, origin, countryBox: box } = this,
      gl = g.gl;
    const wild = country.woods;
    if (!wild?.squares.length) return 0;
    const kinds = (this.kinds ||= new Map(this.plants.filter(q => q.weights).map(q => [q.kind, q])));
    if (!kinds.size) return 0;
    if (this.still === undefined) {
      this.still = this.free.pop() ?? this.count++;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.mats.tex);
      this.g.send(this.still % 1020, (this.still / 1020) | 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4));
      this.table.fill(0, this.still * 4, this.still * 4 + 4);
    }
    // The lists stay in region metres and the matrix is moved instead, so nothing is copied but what goes to the card,
    // and that into one array that is used again and again.
    const { squares, cells, runs, spots, names } = wild,
      [ox, oy] = origin,
      [x0, y0, x1, y1] = [box[0] + ox, box[1] + oy, box[2] + ox, box[3] + oy],
      N = names.length,
      many = new Uint32Array(N),
      found = (this.found ||= []),
      list = [],
      mixed = [];
    let F = 0;
    const seen = (X, Y, z0, z1, size) =>
      !(X > x + r || Y > y + r || X + size < x - r || Y + size < y - r) &&
      meets({ lo: [X - 10, Y - 10, z0], hi: [X + size + 10, Y + size + 10, z1 + 27] }, M, rect);
    for (let a = 0; a < squares.length; a += 6)
      if (seen(squares[a] - ox, squares[a + 1] - oy, squares[a + 2], squares[a + 3], HEDGE))
        for (let c = squares[a + 4] * 6, end = c + squares[a + 5] * 6; c < end; c += 6) {
          const X = cells[c],
            Y = cells[c + 1];
          if (
            (X >= x0 && Y >= y0 && X + GROVE <= x1 && Y + GROVE <= y1) ||
            !seen(X - ox, Y - oy, cells[c + 2], cells[c + 3], GROVE)
          )
            continue;
          found[F++] = c;
          for (let q = cells[c + 4] * 3, last = q + cells[c + 5] * 3; q < last; q += 3) many[runs[q]] += runs[q + 2];
        }
    if (!F) return 0;
    const from = new Uint32Array(N),
      end = new Uint32Array(N);
    let all = 0;
    for (let k = 0; k < N; k++) {
      from[k] = end[k] = all;
      all += many[k];
    }
    const S = scratch(all);
    for (let f = 0; f < F; f++) {
      const c = found[f],
        X = cells[c],
        Y = cells[c + 1],
        part = !(X > x1 || Y > y1 || X + GROVE < x0 || Y + GROVE < y0);
      for (let q = cells[c + 4] * 3, last = q + cells[c + 5] * 3; q < last; q += 3) {
        let o = end[runs[q]];
        for (let i = runs[q + 1], z = i + runs[q + 2]; i < z; i += 4) {
          const u = spots[i],
            v = spots[i + 1];
          if (part && u > x0 && u < x1 && v > y0 && v < y1) continue;
          S[o] = u;
          S[o + 1] = v;
          S[o + 2] = spots[i + 2];
          S[o + 3] = spots[i + 3];
          o += 4;
        }
        end[runs[q]] = o;
      }
    }
    const moved = [...M];
    for (let i = 0; i < 4; i++) moved[12 + i] -= M[i] * ox + M[4 + i] * oy;
    const prog = p || g.depthP;
    gl.uniformMatrix4fv(prog.u.M.l, false, moved);
    for (let k = 0; k < N; k++) {
      const n = (end[k] - from[k]) / 4,
        q = n && kinds.get(names[k]);
      if (!q || (ppm && q.size < 1.1 / ppm)) continue;
      if (p) {
        this.plant(q, S.subarray(from[k], end[k]), scratchIds(n).fill(this.still, 0, n).subarray(0, n), list, mixed);
        continue;
      }
      const m = weigh(q, kind);
      if (!m) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.at);
      gl.bufferData(gl.ARRAY_BUFFER, S.subarray(from[k], end[k]), gl.STREAM_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.ids);
      gl.bufferData(gl.ARRAY_BUFFER, n * 4, gl.STREAM_DRAW);
      m.count = n;
      this.part(m);
      list.push(m, q.first);
    }
    const tris = this.grown(list, p, bare, moved, look) + this.changing(mixed, p);
    gl.uniformMatrix4fv(prog.u.M.l, false, M);
    return tris;
  }

  // Is a hand zooming so quickly that nobody sees a tree change? Then the models change at once, for most of them would
  // come due together, and drawn twice they hold up the end of the zoom. true from QUICK on, as a power of e a second,
  // and for a quarter of a second after.
  // The speed is the camera's own (g.country.eye). Not that of ppm, which counts the pixels of the picture as it is
  // drawn: that leaps by a third when a movement begins and the picture is drawn smaller, and a whole wood would flip
  // at a step nobody zoomed through.
  hurried(ppm) {
    const u = Math.log(this.g.country?.eye?.[2] ?? ppm),
      ms = Math.max(1, Math.min(50, this.clock - (this.zoomAt ?? -1e9))),
      now = this.clock !== this.zoomAt;
    if (now) {
      this.pace =
        (this.pace || 0) +
        (((u - (this.zoom ?? u)) / ms) * 1000 - (this.pace || 0)) *
          (1 - Math.exp(-ms / 25)); /* one notch of a wheel stays below QUICK */
      this.zoom = u;
      this.zoomAt = this.clock;
      if (Math.abs(this.pace) > QUICK) this.quickAt = this.clock;
    }
    return this.clock - (this.quickAt ?? -1e9) < 250;
  }
  // Which weight each model of tree is drawn with, once a frame. stand: 0 to 3, a whole number but while it changes.
  // Whoever is far behind, after a quick zoom, hurries, or heavy trees would be drawn from far off.
  // astir: some model stands elsewhere than in the picture before, or is still on its way. Its trees are all over the
  // picture, so whoever keeps pictures draws this one whole: see work() in stage.mjs.
  zoomed(ppm) {
    const u = Math.log(ppm),
      hurry = this.hurried(ppm);
    this.evens = evenAt(u);
    this.astir = false;
    let i = 0;
    for (const q of this.plants) {
      if (!q.weights) continue;
      const to = this.forced ?? levelAt(u, momentOf(i++));
      if (q.stand === undefined || this.forced !== undefined) q.stand = to;
      const d = to - q.stand;
      if (!d) continue;
      this.astir = true;
      if (hurry) {
        q.stand = to;
        this.more = true;
        continue;
      }
      const step = (this.beat / MELTS) * Math.max(1, Math.abs(d));
      q.stand = Math.abs(d) > 1.3 ? to - 1.3 * Math.sign(d) : Math.abs(d) <= step ? to : q.stand + Math.sign(d) * step;
      this.more = true;
    }
  }
  // The trees of one model, n of them from the given place in the lists: on the list as ever, or, while they change,
  // among the mixed with both weights.
  plant(q, at, ids, list, mixed) {
    const gl = this.g.gl,
      W = weights(q),
      l = Math.floor(q.stand),
      way = q.stand - l,
      send = (m, level) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.at);
        gl.bufferData(gl.ARRAY_BUFFER, at, gl.STREAM_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.ids);
        gl.bufferData(gl.ARRAY_BUFFER, ids, gl.STREAM_DRAW);
        m.count = ids.length;
        m.level = level;
        this.part(m);
      };
    if (way && W[l] !== W[l + 1])
      for (const [k, side] of [
        [l, -1],
        [l + 1, 1],
      ]) {
        send(W[k], k);
        mixed.push({ m: W[k], first: q.first, side, way });
      }
    else {
      const m = W[l];
      send(m, l);
      list.push(m, q.first);
    }
  }
  // After everything that stands still, and the solid parts of them all before any leaves, as in grown(): what is drawn
  // first spares an Adreno most of the work behind it. Trees drawn before ground and houses took it three times as
  // long.
  changing(mixed, p) {
    if (!mixed.length) return 0;
    const gl = this.g.gl;
    let tris = 0;
    for (const leaves of [false, true])
      for (const { m, first: mats, side, way } of mixed) {
        const [first, n] = !m.cut ? [0, leaves ? 0 : m.n] : leaves ? m.cards : m.solid;
        if (!n) continue;
        this.evenly(p, m);
        gl.uniform1i(p.u.first.l, mats);
        gl.uniform3f(p.u.morph.l, way, side, RUSH);
        gl.bindVertexArray(m.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, first, n, m.count);
        tris += (n / 3) * m.count;
      }
    gl.uniform3f(p.u.morph.l, 0, 0, 1);
    return tris;
  }

  sheet(x, y, step, width = CELL) {
    const n = width / step,
      p = new Float32Array((n + 1) ** 2 * 3),
      at = q => q * step + (q === 0 ? -0.5 : q === n ? 0.5 : 0);
    let i = 0,
      a = 1e9,
      b = -1e9;
    for (let w = 0; w <= n; w++)
      for (let q = 0; q <= n; q++) {
        const X = x + at(q),
          Y = y + at(w),
          z = this.height(X, Y);
        p[i++] = X;
        p[i++] = Y;
        p[i++] = z;
        a = Math.min(a, z);
        b = Math.max(b, z);
      }
    const lo = [x - 1, y - 1, a - 1],
      hi = [x + width + 1, y + width + 1, b + 1],
      m = this.g.terrain(p, n, lo, hi);
    m.bytes = p.byteLength;
    this.allocate(p.byteLength);
    return step === 1 ? m : { lo, hi, far: m };
  }

  // Materials: whole rows, handed out and taken back.
  paint(mats) {
    const G = this.g.gl,
      h = mats.length / 4080,
      k = this.freeRows.findIndex(r => r[1] === h);
    let row;
    if (k >= 0) row = this.freeRows.splice(k, 1)[0][0];
    else {
      row = this.next;
      this.next += h;
      if (this.next > this.rows)
        try {
          this.stretch();
        } catch (e) {
          this.next -= h;
          throw e;
        }
    }
    G.activeTexture(G.TEXTURE0);
    G.bindTexture(G.TEXTURE_2D, this.mats.tex);
    this.g.send(0, row, 1020, h, G.RGBA, G.FLOAT, mats);
    return row * 340;
  }
  // This may come in the middle of a picture, when something new is hung up or darkened: the copy lets go of what is
  // being drawn into, so it is taken up again.
  stretch() {
    const g = this.g,
      into = g.gl.getParameter(g.gl.FRAMEBUFFER_BINDING),
      old = this.mats,
      was = this.rows,
      rows = Math.ceil(this.next * 1.4) + 100;
    this.mats = g.tex(1020, rows, g.gl.RGBA32F);
    this.rows = rows;
    /* only once there was room for it */ g.blit(old, this.mats, [0, 0, 1020, was], [0, 0]);
    g.free(old);
    g.gl.bindFramebuffer(g.gl.FRAMEBUFFER, into);
  }
  // A mesh drawn many times at once: positions and numbers are filled in for each drawing.
  // A plant's triangles, sorted so that a season sends only what it shows, and so that what is solid lies apart from
  // the cards with holes in them:
  // bare twigs, leaves that stay (ivy, berries, needles), leaves that fall; then the dark insides of the falling and of
  // the staying ones, and the wood.
  sorted(buf) {
    const f = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength >> 2),
      from = new Uint32Array(buf.buffer, buf.byteOffset, f.length),
      to = new Uint32Array(f.length),
      n = f.length / 15,
      of = new Uint8Array(n),
      many = [0, 0, 0, 0, 0, 0],
      has = [0, 0]; // has: the sorts of leaf among the staying and the falling
    for (let i = 0; i < n; i++) {
      const c = f[i * 15 + 3] >= 0 ? -1 : Math.floor(-f[i * 15 + 3]),
        sort = (c >> 12) & 15,
        solid = c < 0 || sort === 11 || c & 65536;
      let k = c < 0 || sort === 11 ? 5 : sort === 2 ? (solid ? 5 : 0) : falls(sort) ? (solid ? 3 : 2) : solid ? 4 : 1;
      if (k > 0 && k < 5) has[+falls(sort)] |= 1 << sort;
      of[i] = k;
      many[k]++;
    }
    const at = [];
    let sum = 0;
    for (const k of many) {
      at.push(sum);
      sum += k;
    }
    const cut = at.map(a => a * 3).concat(n * 3);
    for (let i = 0; i < n; i++) to.set(from.subarray(i * 15, i * 15 + 15), at[of[i]]++ * 15);
    return { buf: new Float32Array(to.buffer), cut: { at: cut, has } };
  }
  // What of it to send now. cards and solid: each a first corner and how many.
  part(m) {
    const c = m.cut;
    if (!c) return;
    const { show } = this.g,
      a = c.at,
      any = sorts => {
        for (let k = 0; k < 12; k++) if ((sorts >> k) & 1 && show[k] > 0) return true;
        return false;
      },
      stay = any(c.has[0]),
      fall = any(c.has[1]),
      first = show[2] > 0 ? 0 : stay ? a[1] : a[2],
      end = fall ? a[3] : stay ? a[2] : a[1],
      wood = fall ? a[3] : stay ? a[4] : a[5];
    m.cards = [first, Math.max(0, end - first)];
    m.solid = [wood, a[6] - wood];
  }
  // Draw the plants on the list, as mesh and materials in turn. For the camera, bare: the solid parts of them all
  // first, with the shader that has no holes to cut: then the card can skip the leaves behind them, as it can't behind
  // other leaves.
  evenly(p, m) {
    this.g.gl.uniform2fv(p.u.even.l, m.level === undefined ? [1, 1] : this.evens[m.level]);
  }
  grown(list, p, bare, M, look) {
    const { g } = this,
      gl = g.gl;
    let tris = 0;
    const piece = (m, [first, n]) => {
      if (!n) return;
      gl.bindVertexArray(m.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, first, n, m.count);
      tris += (n / 3) * m.count;
    };
    if (p && bare) {
      this.onBare(bare, p, M, look);
      for (let i = 0; i < list.length; i += 2)
        if (list[i].cut) {
          this.evenly(bare, list[i]);
          gl.uniform1i(bare.u.first.l, list[i + 1]);
          piece(list[i], list[i].solid);
        }
      gl.useProgram(p);
    }
    for (let i = 0; i < list.length; i += 2) {
      const m = list[i];
      if (p) {
        this.evenly(p, m);
        gl.uniform1i(p.u.first.l, list[i + 1]);
      }
      if (!m.cut) {
        g.draw(m);
        tris += (m.n / 3) * m.count;
      } else if (p && bare) piece(m, m.cards);
      else if (m.cards[0] + m.cards[1] === m.solid[0]) piece(m, [m.cards[0], m.cards[1] + m.solid[1]]);
      else {
        piece(m, m.cards);
        piece(m, m.solid);
      }
    }
    return tris;
  }
  herd(m, n, shared) {
    const G = this.g.gl,
      c = this.g.copies(m, new Float32Array(4));
    if (!shared) G.deleteVertexArray(m.vao);
    c.n = n;
    c.ids = G.createBuffer();
    G.bindBuffer(G.ARRAY_BUFFER, c.ids);
    G.enableVertexAttribArray(4);
    G.vertexAttribIPointer(4, 1, G.UNSIGNED_INT, 4, 0);
    G.vertexAttribDivisor(4, 1);
    G.bindVertexArray(null);
    return c;
  }
  one(buf, item) {
    this.allocate(buf.byteLength);
    /* throws if there is no room */ const n = buf.byteLength / 20,
      c = this.herd(this.g.uploadPacked({ buf, n, mats: null, lo: item.lo, hi: item.hi }), n),
      G = this.g.gl;
    G.bindBuffer(G.ARRAY_BUFFER, c.at);
    G.bufferData(G.ARRAY_BUFFER, new Float32Array(item.pos || [0, 0, item.F, 0]), G.STATIC_DRAW);
    G.bindBuffer(G.ARRAY_BUFFER, c.ids);
    G.bufferData(G.ARRAY_BUFFER, new Uint32Array([item.no]), G.STATIC_DRAW);
    c.count = 1;
    c.bytes = buf.byteLength;
    return c;
  }
  scrap(m) {
    const G = this.g.gl;
    G.deleteBuffer(m.vbo);
    G.deleteBuffer(m.at);
    G.deleteBuffer(m.ids);
    G.deleteVertexArray(m.vao);
    this.allocate(-(m.bytes || 0));
  }

  // A building: made ready first, and only then put in or taken out, which costs nothing.
  make(id, m) {
    peopled(m.mats, this.kitOf(id));
    const no = this.free.pop() ?? this.count++;
    if (no >= MOST) throw Error('more buildings in this place than the renderer can number');
    const b = {
        id,
        no,
        F: m.F,
        lo: [m.lo[0], m.lo[1], m.lo[2] + m.F],
        hi: [m.hi[0], m.hi[1], m.hi[2] + m.F],
        full: m.buf,
        tris: m.n / 3,
        shape: m.block,
        smoke: m.smoke || [],
        wet: watery(m.mats),
        foot: m.foot,
        slabs: m.slabs,
        stand: m.stand,
        near: null,
        used: 0,
      },
      p = [
        ...[0, 1].map(k => Math.round((m.lo[k] + m.hi[k]) / 16) * 8),
        m.F,
        id == null ? 0 : OWN + ownNumber(id),
      ] /* the table says where its patterns are counted from: a spot near its middle, not the place's corner, or courses of brick would blur. The mesh itself stands at 0, 0, F */,
      G = this.g.gl;
    try {
      b.first = this.paint(centred(m.mats, p));
    } catch (e) {
      this.free.push(no);
      throw e;
    }
    b.rows = m.mats.length / 4080;
    this.table.set(p, no * 4);
    G.bindTexture(G.TEXTURE_2D, this.mats.tex);
    this.g.send(no % 1020, (no / 1020) | 0, 1, 1, G.RGBA, G.FLOAT, new Float32Array(p));
    try {
      b.far = this.one(m.far, b);
      b.block = this.one(m.block, b);
    } catch (e) {
      this.drop(b);
      throw e;
    }
    return b;
  }
  add(b) {
    this.tell(b.lo, b.hi);
    this.items.set(b.id, b);
    this.order.push(b);
    this.version++;
  }
  remove(b) {
    this.tell(b.lo, b.hi);
    const i = this.order.indexOf(b);
    if (this.items.get(b.id) === b) this.items.delete(b.id);
    if (i >= 0) this.order.splice(i, 1);
    /* -1 would take out the last one, whichever that is */ this.version++;
  }
  // Taken out of the record's list, but still going out of the picture. now: when the picture was drawn that showed it
  // last.
  leaving = [];
  leave(b, now) {
    b.left = now;
    this.leaving.push(b);
    this.more = true;
  }
  // Once a picture, before anything is drawn for the eye, however many areas it is drawn in. least: metres that can
  // just be seen.
  tick(least) {
    this.beat = Math.max(0, Math.min(100, (this.clock || 0) - (this.drawnAt ?? this.clock ?? 0)));
    /* the page's frames and our own go by clocks a few milliseconds apart: a step back would send a tree below its
     * first level */
    this.drawnAt = this.clock;
    this.zoomed(1.1 / least);
    this.cut?.tick();
    if (this.leaving.length)
      this.leaving = this.leaving.filter(b => {
        if (this.clock - b.left < LASTS) return true;
        this.tell(b.lo, b.hi);
        this.drop(b);
        return false;
      });
  }
  // The buildings in sight that are on their way from one model to another, or in or out: how far each has got now.
  going(M, kind) {
    for (const L of [this.order, this.leaving])
      for (const b of L) {
        if ((!b.near && !b.fineness && b.came === undefined && b.left === undefined) || !meets(b, M, ALL)) continue;
        const was = b.fineness,
          f = this.fine(b, kind),
          young = b.left !== undefined || (b.came !== undefined && this.clock - b.came < LASTS);
        if (young) this.more = true;
        if (young || b.came !== undefined || (was !== undefined && was !== f)) this.tell(b.lo, b.hi);
        if (!young) b.came = undefined;
      }
  }
  // How much of a building's full model shows, 0 to 1: it follows what there is and what is wanted.
  fine(b, kind) {
    const to = kind === 'near' && b.near ? 1 : 0;
    if (b.fineness === undefined || !b.near) return (b.fineness = to);
    if (b.fineness !== to) {
      const d = this.beat / LASTS;
      b.fineness = to ? Math.min(1, b.fineness + d) : Math.max(0, b.fineness - d);
      this.more = true;
    }
    return b.fineness;
  }
  drop(b) {
    for (const k of ['near', 'far', 'block']) if (b[k]) this.scrap(b[k]);
    this.free.push(b.no);
    this.freeRows.push([b.first / 340, b.rows]);
  }

  // Full detail within r metres of a point: put a few on the card each time, nearest first, and let go of the ones
  // longest unused. Says whether all of it is there.
  want(x, y, r, most = 3, now = performance.now()) {
    // Reserve the closest full buildings first. Excess lots always have a
    // far mesh. Keep a small warm cache behind the camera within the same cap.
    const cap = 128 * 1024 * 1024;
    const wanted = [],
      cold = [];
    let used = 0,
      held = 0,
      ready = true;
    for (const b of this.order) {
      const d = Math.hypot(Math.max(b.lo[0] - x, 0, x - b.hi[0]), Math.max(b.lo[1] - y, 0, y - b.hi[1]));
      if (d <= r) {
        b.used = now;
        wanted.push([d, b]);
      } else if (b.near) cold.push(b);
      if (b.near) held += b.near.bytes;
    }
    wanted.sort((a, b) => a[0] - b[0]);
    const upload = [];
    for (const [, b] of wanted) {
      if (used + b.full.byteLength > cap) {
        if (b.near) cold.push(b);
        continue;
      }
      used += b.full.byteLength;
      if (!b.near) upload.push(b);
    }
    if (held + upload.reduce((n, b) => n + b.full.byteLength, 0) > cap) {
      for (const b of cold.sort((a, b) => a.used - b.used)) {
        if (b.fineness) this.tell(b.lo, b.hi);
        this.scrap(b.near);
        b.near = null;
      }
    }
    for (const b of upload) {
      if (most-- <= 0) {
        ready = false;
        break;
      }
      if (b.full.byteLength + 64e6 < this.g.available) b.near = this.one(b.full, b);
      else this.tight = true; // index.mjs says so
    }
    for (const c of this.cells) {
      if (c.lo[0] < x + r && c.hi[0] > x - r && c.lo[1] < y + r && c.hi[1] > y - r) {
        c.used = now;
        if (!c.near) {
          if (most-- <= 0) {
            ready = false;
            break;
          }
          c.near = this.sheet(c.x, c.y, 1);
          this.tell(c.lo, c.hi);
        }
      } else if (c.near && now - c.used > 3000) {
        this.g.gl.deleteVertexArray(c.near.vao);
        this.g.gl.deleteBuffer(c.near.vbo);
        this.allocate(-c.near.bytes);
        c.near = null;
      }
    }
    return ready;
  }
  // From far off nobody needs the full buildings: hand back the room they take, a few a frame, for the wide rings of
  // ground want it.
  unwant(most = 10) {
    for (const b of this.order)
      if (b.near) {
        if (b.fineness) this.tell(b.lo, b.hi);
        this.scrap(b.near);
        b.near = null;
        if (--most <= 0) return;
      }
  }
  // Draw all that shows in part of a projection. kind: near, far or block. p: a program that wants material numbers, or
  // none for depth alone. swap: { out, put }, buildings to leave out or add, for light worked out before a change is
  // made.
  draw(M, rect, kind, { p, swap, least = 0, only, around, look, still = 0, bare, mid = [0, 0, 0] } = {}) {
    const g = this.g,
      G = g.gl,
      prog = p || g.depthP;
    G.useProgram(prog);
    G.uniformMatrix4fv(prog.u.M.l, false, M);
    G.uniform1fv(prog.u.show.l, g.show);
    if (!p) G.uniform2fv(prog.u.grain.l, M.grain);
    if (look) {
      G.uniform3fv(prog.u.midst.l, (this.midst = mid));
      G.uniform3fv(prog.u.look.l, look);
      G.uniform1f(prog.u.still.l, still);
    }
    G.activeTexture(G.TEXTURE15);
    G.bindTexture(G.TEXTURE_2D, g.cluster.tex);
    G.uniform1i(prog.u.clusterT.l, 15);
    G.activeTexture(G.TEXTURE0);
    let tris = 0,
      buildings = 0;
    const one = (m, f, side) => {
      if (side) G.uniform3f(p.u.morph.l, forOne(f), side, RUSH);
      g.draw(m);
      tris += m.n / 3;
    };
    const house = b => {
      buildings++;
      if (!p) return one(b[kind] || b.far);
      G.uniform1i(p.u.first.l, b.first);
      const f = b.fineness ?? (kind === 'near' && b.near ? 1 : 0),
        age =
          b.left !== undefined
            ? 1 - (this.clock - b.left) / LASTS
            : b.came === undefined
              ? 1
              : (this.clock - b.came) / LASTS;
      if (age < 1)
        one(f > 0.5 ? b.near : b.far, Math.max(0, b.left !== undefined ? 1 - age : age), b.left !== undefined ? -1 : 1);
      else if (f > 0 && f < 1) {
        one(b.far, f, -1);
        one(b.near, f, 1);
      } else return one(f ? b.near : b.far);
      G.uniform3f(p.u.morph.l, 0, 0, 1);
    };
    if (p) {
      G.uniform3f(p.u.morph.l, 0, 0, 1);
      G.uniform2f(p.u.even.l, 1, 1);
      if (only !== 'plants') for (const b of this.leaving) if (meets(b, M, rect)) house(b);
    }
    if (only !== 'plants') {
      for (const b of this.order) if (!swap?.out?.includes(b) && meets(b, M, rect)) house(b);
      for (const b of swap?.put || []) if (meets(b, M, rect)) house(b);
      if (p) this.onBare(bare || p, prog, M, look);
      for (const c of this.cells)
        if (meets(c, M, rect)) {
          const m = (kind === 'near' && c.near) || c.far;
          g.draw(m);
          tris += m.n / 3;
        }
      if (p) G.useProgram(prog);
    }
    if (this.country && around && only !== 'plants')
      tris += this.countryside(M, rect, p, around, least ? 1.1 / least : 0, kind, bare, look);
    const seen = [],
      list = [],
      mixed = [];
    for (const s of this.squares.values()) if ((!p || s.came === undefined) && meets(s, M, rect)) seen.push(s);
    if (p) this.cut?.draw(M, rect, kind, least, mixed);
    /* hedges that are just coming, or going: cut.mjs */ if (look) {
      const near = s => (s.lo[0] + s.hi[0]) * look[0] + (s.lo[1] + s.hi[1]) * look[1];
      seen.sort((a, b) => near(a) - near(b));
    } // nearest first, so that what is behind is left out early
    // Counted first, then all set out in one array, model by model, each in the order of the squares.
    const { plants, flat, many, where } = this,
      N = plants.length;
    many.fill(0);
    for (const s of seen) for (let k = s.from; k < s.to; k += 3) many[flat[k]] += flat[k + 2];
    let all = 0;
    for (let i = 0; i < N; i++) {
      const q = plants[i];
      if (q.size < least || (q.weights && kind === 'block' && !p && q.size <= 3)) many[i] = 0;
      where[i] = all;
      all += many[i];
    }
    const at = scratch(all * 4),
      ids = p && scratchIds(all);
    for (const s of seen)
      for (let k = s.from; k < s.to; k += 3) {
        const i = flat[k];
        if (!many[i]) continue;
        const { spots: sp, base, n, more } = plants[i],
          r = flat[k + 1],
          c = flat[k + 2],
          w = where[i];
        for (let a = r * 4, z = a + c * 4, o = w * 4; a < z;) at[o++] = sp[a++];
        if (p) for (let j = 0; j < c; j++) ids[w + j] = r < n ? base + r + j : more[r - n + j];
        where[i] = w + c;
      }
    for (let i = 0; i < N; i++) {
      const n = many[i],
        q = plants[i],
        w = where[i] - n;
      if (!n) continue;
      if (q.weights && p) {
        this.plant(q, at.subarray(w * 4, (w + n) * 4), ids.subarray(w, w + n), list, mixed);
        continue;
      }
      const m = q.weights ? weigh(q, kind) : (kind !== 'near' && q.crown) || q[kind];
      G.bindBuffer(G.ARRAY_BUFFER, m.at);
      G.bufferData(G.ARRAY_BUFFER, at.subarray(w * 4, (w + n) * 4), G.STREAM_DRAW);
      G.bindBuffer(G.ARRAY_BUFFER, m.ids);
      G.bufferData(G.ARRAY_BUFFER, ids ? ids.subarray(w, w + n) : n * 4, G.STREAM_DRAW);
      m.count = n;
      this.part(m);
      list.push(m, q.first);
    }
    return { tris: tris + this.grown(list, p, bare, M, look) + this.changing(mixed, p), buildings };
  }

  // Street lamps, as x, y, the ground they stand on and how bright.
  // In the order the lamplighter comes to them: from the westernmost always on to the nearest one still dark.
  lamps() {
    return (this.lit ||= round(
      this.plants
        .filter(q => q.kind === 'lamp')
        .flatMap(q =>
          Array.from({ length: q.n }, (_, i) => [q.spots[i * 4], q.spots[i * 4 + 1], q.spots[i * 4 + 2], 1]),
        )
        .filter(l => l[2] > -5000),
    ));
  }
  // Is any water in sight?
  wet(M) {
    for (const b of this.order) if (b.wet && meets(b, M, ALL)) return true;
    for (const b of this.distant || []) if (b.m.wet && meets(b, M, ALL)) return true;
    return false;
  }
  // Every chimney with smoke that shows in a projection, as x, y, z and how much, in this place's frame; less than
  // nothing means steam. Far places keep theirs too.
  // A fifth number 1 in the record's list says steam. Without one, the lesser outlets of a works that has a stack are
  // taken for it: engine houses, coppers, vents.
  chimneys(M) {
    const out = [],
      ask = (x, y, z, much, steam) => {
        if (
          much > 0.02 &&
          meets(
            { lo: [x - 12, y - 12, z - 2], hi: [x + DRIFT[0] * much + 12, y + DRIFT[1] * much + 12, z + 30] },
            M,
            ALL,
          )
        )
          out.push(x, y, z, steam ? -much : much);
      };
    const all = (list, X, Y, Z) => {
      if (!list?.length) return;
      const top = Math.max(...list.map(q => q[3]));
      for (const [x, y, z, much, kind] of list)
        ask(x + X, y + Y, z + Z, much, kind ?? (top > 0.3 && much < top * 0.6 ? 1 : 0));
    };
    for (const b of this.order) all(b.smoke, 0, 0, b.F);
    for (const b of this.distant || []) all(b.m.smoke, ...b.pos);
    return out;
  }

  // Hide or bring back the plants inside a shape: nobody builds round a hedge. They sink out of sight, so nothing has
  // to be sorted again.
  clearPlants(poly, hide) {
    const G = this.g.gl;
    let n = 0,
      low = 1e9,
      top = -1e9;
    const felled = [],
      X = poly.map(p => p[0]),
      Y = poly.map(p => p[1]),
      x0 = Math.min(...X),
      x1 = Math.max(...X),
      y0 = Math.min(...Y),
      y1 = Math.max(...Y);
    for (const s of this.squares.values()) {
      if (s.lo[0] > x1 || s.hi[0] < x0 || s.lo[1] > y1 || s.hi[1] < y0) continue;
      for (const [m, [from, count]] of s.runs) {
        const q = this.plants[m];
        for (let i = from; i < from + count; i++) {
          const x = q.spots[i * 4],
            y = q.spots[i * 4 + 1],
            z = q.spots[i * 4 + 2],
            down = z < -5000;
          if (down === hide || !within(poly, x, y)) continue;
          this.lit = null;
          low = Math.min(low, down ? z + 1e4 : z);
          top = Math.max(top, (down ? z + 1e4 : z) + q.size * BIGGEST);
          if (hide && i < q.n) felled.push({ m, spot: [x, y, z, q.spots[i * 4 + 3]], no: q.base + i });
          q.spots[i * 4 + 2] = z + (hide ? -1e4 : 1e4);
          n++;
        }
      }
    }
    if (n && this.cut) {
      this.cut.fell(felled);
      if (!hide) this.cut.news = true;
    }
    if (n) {
      this.version++;
      this.tell([x0 - 8, y0 - 8, low - 1], [x1 + 8, y1 + 8, top]);
    }
    return n;
  }
  // Change what the ground is used for inside a plot: 25 cm uses, and the 1 m distance to the nearest wall. Returns the
  // box that changed.
  plough(poly, { use, foot, slabs } = {}) {
    const { GI, GX, M, F, mw, mh } = this.ground,
      g = this.g,
      G = g.gl,
      X = poly.map(p => p[0]),
      Y = poly.map(p => p[1]),
      pad = foot ? 6 : 1,
      box = [Math.min(...X) - pad, Math.min(...Y) - pad, Math.max(...X) + pad, Math.max(...Y) + pad],
      q = GX[3];
    const x0 = Math.max(0, Math.floor(box[0] * q)),
      y0 = Math.max(0, Math.floor(box[1] * q)),
      x1 = Math.min(mw, Math.ceil(box[2] * q)),
      y1 = Math.min(mh, Math.ceil(box[3] * q));
    if (x1 <= x0 || y1 <= y0) return null;
    const fill = (P, v) => {
      let lo = 1e9,
        hi = -1e9;
      for (const p of P) {
        lo = Math.min(lo, p[1]);
        hi = Math.max(hi, p[1]);
      }
      for (let j = Math.max(y0, Math.floor(lo * q)); j < Math.min(y1, Math.ceil(hi * q)); j++) {
        const y = (j + 0.5) / q,
          cuts = [];
        for (let i = 0, k = P.length - 1; i < P.length; k = i++)
          if (P[i][1] > y !== P[k][1] > y)
            cuts.push(((P[k][0] - P[i][0]) * (y - P[i][1])) / (P[k][1] - P[i][1]) + P[i][0]);
        cuts.sort((a, b) => a - b);
        for (let k = 1; k < cuts.length; k += 2) {
          const a = Math.max(x0, Math.ceil(cuts[k - 1] * q - 0.5)),
            b = Math.min(x1, Math.ceil(cuts[k] * q - 0.5));
          if (b > a) M.fill(v, j * mw + a, j * mw + b);
        }
      }
    };
    if (use) fill(poly, YARD[use]);
    for (const s of slabs || []) {
      const v = this.shade(s);
      if (v >= 0) fill(s.p, 20 + v);
    }
    const w = x1 - x0,
      h = y1 - y0,
      part = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) part.set(M.subarray((y0 + j) * mw + x0, (y0 + j) * mw + x1), j * w);
    G.activeTexture(G.TEXTURE0);
    G.pixelStorei(G.UNPACK_ALIGNMENT, 1);
    G.bindTexture(G.TEXTURE_2D, this.maps.GM.tex);
    this.g.send(x0, y0, w, h, G.RED_INTEGER, G.UNSIGNED_BYTE, part);
    G.pixelStorei(G.UNPACK_ALIGNMENT, 4);
    const nx = GI[15],
      ny = GI[16],
      o = GI[17],
      a = Math.max(0, Math.floor(box[0])),
      b = Math.min(nx - 1, Math.ceil(box[2])),
      c = Math.max(0, Math.floor(box[1])),
      d = Math.min(ny - 1, Math.ceil(box[3]));
    G.bindTexture(G.TEXTURE_2D, this.maps.GF.tex);
    for (let j = c; j <= d; j++) {
      for (let i = a; i <= b; i++) {
        const k = o + j * nx + i;
        if (foot) {
          let m = 14;
          for (const f of foot) {
            if (within(f, i, j)) {
              m = 0;
              break;
            }
            f.forEach((p, n) => (m = Math.min(m, segs([i, j], p, f[(n + 1) % f.length]))));
          }
          F[k] = Math.min(F[k], m);
        } else if (within(poly, i, j)) F[k] = 14;
      }
      for (let k = o + j * nx + a, end = o + j * nx + b + 1; k < end;) {
        const n = Math.min(end - k, GW - (k % GW));
        this.g.send(k % GW, (k / GW) | 0, n, 1, G.RED, G.FLOAT, F.subarray(k, k + n));
        k += n;
      }
    }
    return box;
  }
  // The painter has a fixed list of paving colours. Find the nearest of the same kind.
  shade({ type, c }) {
    const known = (this.shades ||= new Map()),
      key = type + c.map(v => Math.round(v * 200));
    let v = known.get(key);
    if (v === undefined) known.set(key, (v = this.nearest({ type, c })));
    return v;
  }
  nearest({ type, c }) {
    const { GI, F, M } = this.ground,
      T = TYPES.indexOf(type),
      o = GI[24],
      n = (this.pal ??=
        this.paving ??
        (() => {
          let m = -1;
          for (let i = 0; i < M.length; i++) if (M[i] >= 20 && M[i] - 20 > m) m = M[i] - 20;
          return m + 1;
        })());
    let best = -1,
      bd = 1e9;
    for (let i = 0; i < n; i++) {
      const k = o + i * 4,
        d = Math.hypot(F[k] - c[0], F[k + 1] - c[1], F[k + 2] - c[2]) + (Math.round(F[k + 3]) === T ? 0 : 0.5);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  // Where a line of sight first meets a building or the ground. from, dir: metres in this place's frame, dir pointing
  // away from the eye.
  hit(from, dir) {
    let best = { t: 1e9, id: null };
    const inv = dir.map(v => 1 / (v || 1e-12));
    for (const b of this.order) {
      let a = -1e9,
        z = 1e9;
      for (let i = 0; i < 3; i++) {
        const p = (b.lo[i] - from[i]) * inv[i],
          q = (b.hi[i] - from[i]) * inv[i];
        a = Math.max(a, Math.min(p, q));
        z = Math.min(z, Math.max(p, q));
      }
      if (a > z || a > best.t) continue;
      const f = b.shape,
        oz = from[2] - b.F;
      for (let i = 0; i < f.length; i += 15) {
        const ax = f[i + 5] - f[i],
          ay = f[i + 6] - f[i + 1],
          az = f[i + 7] - f[i + 2],
          bx = f[i + 10] - f[i],
          by = f[i + 11] - f[i + 1],
          bz = f[i + 12] - f[i + 2],
          px = dir[1] * bz - dir[2] * by,
          py = dir[2] * bx - dir[0] * bz,
          pz = dir[0] * by - dir[1] * bx,
          det = ax * px + ay * py + az * pz;
        if (Math.abs(det) < 1e-9) continue;
        const sx = from[0] - f[i],
          sy = from[1] - f[i + 1],
          sz = oz - f[i + 2],
          u = (sx * px + sy * py + sz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = sy * az - sz * ay,
          qy = sz * ax - sx * az,
          qz = sx * ay - sy * ax,
          v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const t = (bx * qx + by * qy + bz * qz) / det;
        if (t < best.t) best = { t, id: b.id };
      }
    }
    const land = this.onLand(from, dir);
    if (best.t > land.t + 0.2) best = land;
    return { ...best, at: from.map((v, i) => v + dir[i] * best.t) };
  }
  onLand(from, dir) {
    const over = t => from[2] + dir[2] * t - this.height(from[0] + dir[0] * t, from[1] + dir[1] * t);
    let a = ((this.country ? 400 : this.high()) + 1 - from[2]) / dir[2];
    const end = ((this.country ? -10 : this.low) - 1 - from[2]) / dir[2];
    for (let t = a; t <= end + 2; t += 2) {
      if (over(t) <= 0) {
        let lo = a,
          hi = t;
        for (let i = 0; i < 14; i++) {
          const m = (lo + hi) / 2;
          over(m) > 0 ? (lo = m) : (hi = m);
        }
        return { t: hi, id: null };
      }
      a = t;
    }
    return { t: end, id: null };
  }
  high() {
    return (this.peak ??= Math.max(...this.cells.map(c => c.hi[2])));
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const G = this.g.gl;
    this.cut?.close();
    for (const m of this.tiles?.values() || []) {
      G.deleteBuffer(m.vbo);
      G.deleteVertexArray(m.vao);
    }
    for (const b of this.distant || []) this.unhang(b);
    this.tiles?.clear();
    this.distant = null;
    this.country = null;
    for (const b of this.order.concat(this.leaving))
      for (const k of ['near', 'far', 'block']) if (b[k]) this.scrap(b[k]);
    this.leaving = [];
    for (const q of this.plants)
      for (const k of ['near', 'far', 'block', 'crown', 'canopy', 'few']) if (q[k]) this.scrap(q[k]);
    for (const c of this.cells)
      for (const m of [c.near, c.far])
        if (m) {
          G.deleteBuffer(m.vbo);
          G.deleteVertexArray(m.vao);
        }
    this.g.free(this.mats, this.maps?.GF, this.maps?.GU, this.maps?.GM);
    this.allocate(-this.geometryBytes);
    this.order = [];
    this.items.clear();
  }
}

// The country shared by every place: its rasters and the distant geometry, built
// in a worker. Only the current place needs a full bake. Coordinates in this
// pack are region metres, so changing active places doesn't move a road or field.
// The land and its hedges come first. Buildings, seen only from afar, follow in batches, and again when the record
// changes them.
// GROVE: trees are kept by squares of this size, and those by squares of HEDGE. LOT: how many far models are asked for
// at a time, and FEW: how many when nothing is missing and they are only made again, so that whatever is built next
// needn't wait long
const PATCH = 128,
  HEDGE = 256,
  GROVE = 64,
  LOT = 12,
  FEW = 4;
async function countryData(world, roadsOnly) {
  const [G, { dress, line, SURFACES }, { packGround }, { h2 }, { packMesh }, things, { raise }] = await Promise.all([
    import('../world/region.mjs'),
    import('../kits/land.mjs'),
    import('../../buildings/ground-gl.mjs'),
    import('../../buildings/biome.mjs'),
    import('../../buildings/gpu-worker.mjs'),
    import('../world/things.mjs'),
    import('../raise.mjs'),
  ]);
  const [, , W, D] = G.BOUNDS;
  const raster = (c, sample) => {
    const nx = Math.ceil(W / c) + 1,
      ny = Math.ceil(D / c) + 1,
      a = new Float32Array(nx * ny);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) a[y * nx + x] = sample(x * c, y * c);
    return { x0: 0, y0: 0, c, nx, ny, a };
  };
  const { landOf, yardStrips } = await import('../world/level.mjs'),
    lie = landOf(world),
    zo = raster(REG_STEP, lie),
    { green, woodsAnd, gateIn } = await import('../world/green.mjs'),
    { Scene } = await import('../../buildings/core.mjs'),
    wood = raster(32, woodsAnd);
  const wet = raster(32, (x, y) =>
    Math.min(1, 0.8 * G.marsh(x, y) + Math.exp(-Math.max(0, Math.min(G.RIVER.d(x, y) - G.HALF, G.BROOK.d(x, y))) / 34)),
  );
  const flat = v => ({ x0: 0, y0: 0, c: W, nx: 2, ny: 2, a: new Float32Array(4).fill(v) });
  const grid = { x0: 0, y0: 0, c: 32, nx: Math.ceil(W / 32), ny: Math.ceil(D / 32) };
  const cells = Array.from({ length: grid.nx * grid.ny }, () => []),
    seg = [],
    roads = [];
  for (const r of [...Object.values(world.roads), ...Object.values(world.streets), ...yardStrips(world)]) {
    if (r.gone != null || r.bridge || !r.pts?.length) continue;
    const lengths = [0];
    for (let i = 1; i < r.pts.length; i++)
      lengths.push(lengths.at(-1) + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    if (!lengths.at(-1)) continue;
    roads.push(r);
    const radius = (r.w ?? 7) / 2,
      walk = r.walk ?? 1.6,
      pad = radius + walk + 3;
    for (let i = 1; i < r.pts.length; i++) {
      if (lengths[i] === lengths[i - 1]) continue;
      const [x, y] = r.pts[i - 1],
        [u, v] = r.pts[i],
        id = seg.length / 14;
      seg.push(x, y, u, v, radius, walk, 0, lengths[i - 1], lengths.at(-1), 0, 0, 0, 0, 0);
      for (
        let j = Math.max(0, Math.floor((Math.min(y, v) - pad) / grid.c));
        j < grid.ny && j * grid.c <= Math.max(y, v) + pad;
        j++
      )
        for (
          let k = Math.max(0, Math.floor((Math.min(x, u) - pad) / grid.c));
          k < grid.nx && k * grid.c <= Math.max(x, u) + pad;
          k++
        )
          cells[j * grid.nx + k].push(id);
    }
  }
  const start = [0],
    items = [];
  for (const c of cells) {
    items.push(...c);
    start.push(items.length);
  }
  const empty = { nx: 1, ny: 1, a: new Uint8Array(1) };
  const ground = {
    z: flat(0),
    zo,
    seg,
    grid,
    start,
    items,
    zone: empty,
    squares: [],
    brook: G.brook.flat(),
    secs: [null],
    bio: {
      climate: 'temperate',
      wood,
      wet,
      town: flat(60),
      foot: flat(14),
      uses: { ...empty, q: 4 },
      pal: [],
      nx: 1,
      ny: 1,
      block: [0],
      turn: [0],
    },
  };
  const fields = Object.values(world.fields)
    .filter(f => f.gone == null)
    .map(f => {
      const P = f.poly,
        stride = Math.max(1, P.length >> 2);
      let d = 0,
        dir = 0;
      for (let i = 0; i < P.length; i += stride) {
        const a = P[i],
          b = P[(i + stride) % P.length],
          x = b[0] - a[0],
          y = b[1] - a[1];
        if (Math.hypot(x, y) > d) {
          d = Math.hypot(x, y);
          dir = Math.atan2(y, x);
        }
      }
      return { ...f, dir, seed: Math.floor(h2(Math.round(P[0][0]), Math.round(P[0][1]), 9) * 1e4) };
    });
  dress(ground, {
    fields,
    month: 5,
    street: e => ({
      surface: SURFACES[roads[e.n]?.surface] ? roads[e.n].surface : 'gravel',
      wear: roads[e.n]?.wear ?? 0.3,
      pave: 'verge',
      kerb: 'none',
    }),
  });
  const pack = packGround(ground);
  if (roadsOnly) return { pack, bounds: G.BOUNDS };
  const meshes = [],
    add = (s, offset, more = {}) => {
      if (s.n) meshes.push({ ...thin(packMesh(s)), offset, ...more });
    };
  for (const { s } of things.river({ E: G.BOUNDS, loc: p => p })) add(s, [0, 0, 0]);
  for (const b of G.BRIDGES)
    if (b.kind === 'bridge') {
      const { s, F } = things.bridge([b.a, b.b], { w: 7, walk: 1.6, surface: 'gravel' }, G.height, G.water);
      add(s, [0, 0, F]);
    }
  // The hedges come with everything else that grows: see hedgerows() in world/green.mjs.
  // Sheepfolds have dry stone walls round them, few enough to be drawn in full. A place draws those in its own window.
  {
    const s = new Scene();
    for (const f of fields)
      if (f.kind === 'fold')
        f.poly.forEach((a, i) => {
          const b = f.poly[(i + 1) % f.poly.length];
          line(s, 'stone', [a, b], { h: lie, seed: i + 1, lod: 0, gaps: gateIn(f, a, b) });
        });
    add(s, [0, 0, 0]);
  }
  add(line(null, 'track', G.RAIL, { h: G.height, lod: 1 }).s, [0, 0, 0]);
  // Trees and bushes, by square and by name.
  const look = (g, x, y) => {
    const u = Math.max(0, Math.min(g.nx - 1.001, x / g.c)),
      v = Math.max(0, Math.min(g.ny - 1.001, y / g.c)),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = j * g.nx + i;
    return (g.a[k] * (1 - a) + g.a[k + 1] * a) * (1 - b) + (g.a[k + g.nx] * (1 - a) + g.a[k + g.nx + 1] * a) * b;
  };
  const woods = new Map();
  for (const [name, L] of green(world, [0, 0, W, D]))
    for (let i = 0; i < L.length; i += 3) {
      const x = L[i],
        y = L[i + 1],
        a = Math.floor(x / GROVE),
        b = Math.floor(y / GROVE),
        k = a * 1024 + b,
        z = look(zo, x, y) - 0.1;
      let q = woods.get(k);
      if (!q) woods.set(k, (q = { x: a * GROVE, y: b * GROVE, z0: 1e9, z1: -1e9, of: new Map() }));
      q.z0 = Math.min(q.z0, z);
      q.z1 = Math.max(q.z1, z);
      let at = q.of.get(name);
      if (!at) q.of.set(name, (at = []));
      at.push(x, y, z, L[i + 2]);
    }
  return { pack, meshes, bounds: G.BOUNDS, woods: packed([...woods.values()]) };
}
// Hundreds of thousands of plants in five flat lists: thousands of small arrays would hold up the page for a tenth of a
// second when they arrive.
// squares: x, y, lowest, highest, first cell, how many. cells: x, y, lowest, highest, first run, how many. runs: which
// name, where in spots, how many numbers.
function packed(parts) {
  const by = new Map(),
    names = [],
    no = new Map(),
    squares = [],
    cells = [],
    runs = [],
    spots = new Float32Array(
      parts.reduce((n, p) => {
        for (const a of p.of.values()) n += a.length;
        return n;
      }, 0),
    );
  let at = 0;
  for (const p of parts) {
    const k = Math.floor(p.x / HEDGE) * 1024 + Math.floor(p.y / HEDGE);
    (by.get(k) || by.set(k, []).get(k)).push(p);
  }
  for (const L of by.values()) {
    squares.push(
      Math.floor(L[0].x / HEDGE) * HEDGE,
      Math.floor(L[0].y / HEDGE) * HEDGE,
      Math.min(...L.map(p => p.z0)),
      Math.max(...L.map(p => p.z1)),
      cells.length / 6,
      L.length,
    );
    for (const p of L) {
      cells.push(p.x, p.y, p.z0, p.z1, runs.length / 3, p.of.size);
      for (const [name, a] of p.of) {
        if (!no.has(name)) no.set(name, names.push(name) - 1);
        runs.push(no.get(name), at, a.length);
        spots.set(a, at);
        at += a.length;
      }
    }
  }
  return {
    names,
    squares: new Float32Array(squares),
    cells: new Float32Array(cells),
    runs: new Uint32Array(runs),
    spots,
  };
}
if (typeof WorkerGlobalScope !== 'undefined' && new URL(import.meta.url).searchParams.has('country')) {
  const move = meshes => meshes.flatMap(m => [m.buf, m.mats.buffer]);
  // The light models as they were drawn up with the places, if this server has them: raising them all takes ten
  // seconds.
  let last, file, packs;
  const fetchKept = () => (file ||= fetchFar()),
    fetchFar = async () => {
      try {
        const r = await fetch('/far' + (last?.region ? `?region=${encodeURIComponent(last.region)}` : ''));
        return r.ok ? await r.arrayBuffer() : null;
      } catch {
        return null;
      }
    };
  // gpu-worker.mjs sets its own onmessage when it is imported, so this one listens beside it and takes that off again.
  addEventListener('message', async ({ data: { world, ids, roadsOnly, near, many, meanwhile, more } }) => {
    if (more) {
      packs = import('../raise.mjs').then(m => m.join(more));
      return;
    }
    try {
      await packs;
      await import('../../buildings/gpu-worker.mjs');
      onmessage = null;
      if (ids && world) last = world;
      // In a game some years old every kept model is a little out of date, and making them all again takes ten seconds
      // or more. Until then the old ones stand in: last year's house is better than bare ground.
      if (meanwhile?.length) {
        const all = await fetchKept();
        if (all)
          for (let L = standIns(all, last, meanwhile), i = 0; i < L.length; i += 40) {
            const m = L.slice(i, i + 40);
            postMessage({ meshes: m }, move(m));
          }
      }
      if (ids) {
        await distantBuildings(last, ids, meshes => postMessage({ meshes }, move(meshes)), {
          near,
          kept: near || (!many && ids.length < 40) ? null : await fetchKept(),
        });
        return postMessage({ done: true });
      }
      const r = await countryData(world, roadsOnly);
      postMessage({ data: r }, [
        r.pack.F.buffer,
        r.pack.M.buffer,
        r.pack.U.buffer,
        ...move(r.meshes || []),
        ...(r.woods ? [r.woods.squares, r.woods.cells, r.woods.runs, r.woods.spots].map(a => a.buffer) : []),
      ]);
      postMessage({ done: true });
    } catch (e) {
      postMessage({ error: e.stack || String(e) });
    }
  });
}

// Kept models of these buildings, whatever has happened to them since, as long as each is still the same house on the
// same spot.
function standIns(all, world, ids) {
  const [{ list }, from] = headOf(all),
    want = new Set(ids),
    same = m => {
      const b = world.buildings[m.id],
        [kit, style, seed] = JSON.parse(m.mark);
      return b && b.kit === kit && lookOf(b) === (style ?? undefined) && b.seed === seed;
    },
    cut = ([o, n]) => all.slice(from + o, from + o + n);
  return list
    .filter(m => want.has(m.id) && same(m))
    .map(m => ({ ...m, buf: cut(m.buf), mats: new Float32Array(cut(m.mats)) }));
}

class Country {
  constructor(g) {
    Object.assign(this, {
      g,
      world: null,
      read: 0,
      data: null,
      version: 0,
      maps: [],
      farms: [],
      owed: new Set(),
      lines: { land: {}, models: {} },
      have: new Map(),
      asked: new Map(),
      kinds: new Map(),
      stale: 0,
      trouble: null,
    });
    g.landscape = new Promise(yes => (this.landed = yes));
  }
  // Two lines of work, each with a worker of its own that is let go when there is nothing left to do: the land with its
  // roads, and the models of what stands on it. In one line a new house waited behind every road that was drawn again.
  // The models owed are one pool. A few of them go at a time, and each time those are chosen that are missing
  // altogether, then the nearest to the eye, and last what the place on show draws itself.
  ask(job) {
    if (!job.ids) this.maps.push(job);
    else if (job.near) this.farms.push(job);
    else for (const id of job.ids) this.owed.add(id);
    this.next();
  }
  get busy() {
    return this.lines.models.busy;
  }
  get jobs() {
    const { land, models } = this.lines;
    return [land, models].filter(l => l.busy).concat(this.maps, this.farms, this.owed.size ? [this.owed] : []);
  } // for whoever wants to know whether it is done
  next() {
    const { land, models } = this.lines;
    if (!land.busy) this.run(land, this.maps.shift());
    if (models.busy || !this.data) return; // the models wait for the land they are shown on
    const { buildings: B, plots: P } = this.world;
    for (const id of this.owed) if (!B[id] || B[id].gone != null) this.owed.delete(id);
    if (!this.owed.size) return this.run(models, this.farms.shift());
    const E = this.eye || this.middle || [0, 0],
      rank = id => {
        const p = P[B[id].plot],
          c = p.poly[0];
        return (
          Math.hypot(c[0] - E[0], c[1] - E[1]) +
          (B[id].place === this.home && !p.far ? 2e6 : 0) +
          (this.have.has(id) ? 1e6 : 0)
        );
      },
      L = [...this.owed].map(id => [rank(id), id]).sort((a, b) => a[0] - b[0]);
    if (L[0][0] >= 1e6 && this.farms.length) return this.run(models, this.farms.shift());
    const lack = L.filter(q => !this.have.has(q[1])),
      ids = (lack.length ? lack.slice(0, LOT) : L.slice(0, FEW)).map(q => q[1]),
      many = L.length > LOT,
      meanwhile = many && !this.stoodIn ? L.map(q => q[1]).filter(id => !this.have.has(id)) : null;
    if (many) this.stoodIn = true;
    for (const id of ids) this.owed.delete(id);
    this.run(models, { ids, many, meanwhile });
  }
  run(line, job) {
    if (!job) {
      if (line.worker)
        line.idle ??= setTimeout(() => {
          line.worker?.terminate();
          line.worker = line.idle = null;
        }, 4000);
      return;
    }
    clearTimeout(line.idle);
    line.idle = null;
    line.busy = true;
    const w = (line.worker ||= hire(new URL('./town.mjs?country', import.meta.url))),
      over = () => {
        line.busy = false;
        this.next();
      };
    w.onerror = e => {
      this.trouble = e.message || 'the country worker stopped';
      console.warn(this.trouble);
      w.terminate();
      line.worker = null;
      if (job.ids && !job.near && (this.stops = (this.stops || 0) + 1) < 4) for (const id of job.ids) this.owed.add(id);
      over();
    };
    w.onmessage = ({ data: d }) => {
      if (d.error) {
        this.trouble = d.error;
        console.warn('The country:', d.error);
        over();
      } else if (d.done) over();
      else if (d.data) this.land(d.data);
      else if (this.coming) (this.coming.later ||= []).push(d.meshes);
      else this.stand(d.meshes);
    };
    const { region, places, fields, streets, roads, buildings, plots, t, starts, log } = this.world,
      known = line.knows;
    if (job.ids) line.knows = [w, this.world, t, log.length];
    const same = job.ids && known && known.every((v, i) => v === line.knows[i]);
    /* the record only when it has changed: copying it takes three milliseconds */ w.postMessage(
      job.ids
        ? {
            near: job.near,
            many: job.many,
            meanwhile: job.meanwhile,
            ids: job.ids.filter(id => buildings[id] && buildings[id].gone == null),
            world: same ? null : { region, t, starts, places, plots, buildings },
          }
        : {
            roadsOnly: job.roadsOnly,
            world: {
              places,
              fields,
              streets,
              roads,
              t,
              plots,
              buildings: Object.fromEntries(
                Object.values(buildings)
                  .filter(b => b.gone == null)
                  .map(b => [b.id, { id: b.id, kit: b.kit, plot: b.plot, made: b.made, seed: b.seed }]),
              ),
            },
          },
    );
  }
  // Its maps go to the card a piece a frame: all at once they hold up the next picture by a tenth of a second.
  land(d) {
    const at = this;
    this.coming = {
      d,
      it: (function* () {
        const maps = corners(yield* at.g.groundMapsSlowly(d.pack), d.pack.F),
          old = at.data,
          dress = { mats: old?.mats || new Float32Array(4080), count: old?.count || 0 };
        let n = 0;
        for (const m of d.meshes || []) {
          m.wet = watery(m.mats);
          at.recolour(m, dress);
          if ((n += m.buf.byteLength) > 6e5) {
            n = 0;
            yield;
          }
        }
        d.dress = dress;
        return maps;
      })(),
    };
    const tick = () => {
      if (!this.coming) return;
      if (performance.now() - (this.brought || 0) > 120) this.bring();
      setTimeout(tick, 20);
    };
    tick();
  } // by itself if no frames are being drawn
  bring() {
    this.brought = performance.now();
    const c = this.coming,
      r = c?.it.next();
    if (r?.done) {
      this.coming = null;
      this.landMade(c.d, r.value);
      for (const m of c.later || []) this.stand(m);
    }
  }
  landMade({ pack, meshes, bounds, woods, dress }, maps) {
    const { F, GI } = pack,
      nx = GI[3],
      ny = GI[4],
      heights = F.slice(GI[5], GI[5] + nx * ny),
      height = (x, y) => {
        const u = Math.max(0, Math.min(nx - 1.001, x / REG_STEP)),
          v = Math.max(0, Math.min(ny - 1.001, y / REG_STEP)),
          i = u | 0,
          j = v | 0,
          a = u - i,
          b = v - j,
          k = j * nx + i;
        return (
          (heights[k] * (1 - a) + heights[k + 1] * a) * (1 - b) +
          (heights[k + nx] * (1 - a) + heights[k + nx + 1] * a) * b
        );
      };
    // The list of materials only grows, because meshes on the card hold numbers into it.
    const old = this.data,
      d = (this.data = {
        bounds,
        woods: woods || old?.woods,
        height,
        meshes: old?.meshes || [],
        ...dress,
        maps,
        bytes: pack.F.byteLength + pack.U.byteLength + pack.M.byteLength,
      });
    if (old) {
      const { g } = this;
      g.free(
        old.maps.GF,
        old.maps.GU,
        old.maps.GM,
        ...Object.values(old.far || {}),
        old.rough?.f,
        old.rough?.fw,
        old.rough?.fh,
        old.rough?.spare,
      );
      if (meshes) {
        for (const m of old.meshes) if (!m.id) this.discard(m);
        d.meshes = old.meshes.filter(m => m.id);
      }
    }
    this.put(meshes || [], true);
    this.landed(d);
    this.next();
  }
  // Every distant mesh shares one list of materials. Few differ, so it stays a few rows long.
  recolour(m, d = this.data) {
    const u = new Uint32Array(m.buf),
      map = [];
    for (let i = 0; i < m.mats.length; i += 12) {
      const row = m.mats.subarray(i, i + 12),
        key = row.join();
      let k = this.kinds.get(key);
      if (k === undefined) {
        k = d.count++;
        this.kinds.set(key, k);
        if (d.count * 12 > d.mats.length) {
          const n = new Float32Array(d.mats.length * 2);
          n.set(d.mats);
          d.mats = n;
        }
        d.mats.set(row, k * 12);
      }
      map.push(k);
    }
    for (let i = 4; i < u.length; i += 5) u[i] = map[u[i]];
  }
  put(meshes, done) {
    for (const m of meshes) {
      if (!done) {
        m.wet = watery(m.mats);
        this.recolour(m);
      }
      this.data.meshes.push(m);
      if (m.id) this.have.set(m.id, m);
    }
    this.data.stamp = ++this.version;
  }
  stand(meshes) {
    if (!this.data) return;
    const gone = new Set();
    for (const m of meshes) {
      const old = this.have.get(m.id);
      if (old) gone.add(old);
    }
    if (gone.size) this.data.meshes = this.data.meshes.filter(m => !gone.has(m));
    for (const m of gone) this.discard(m);
    this.put(meshes);
  }
  remove(id) {
    const m = this.have.get(id);
    if (!m) return;
    this.have.delete(id);
    this.data.meshes.splice(this.data.meshes.indexOf(m), 1);
    this.discard(m);
    this.version++;
  }
  upload(m) {
    const { g } = this,
      n = m.buf.byteLength / 20;
    g.geometry(m.buf.byteLength);
    m.bytes = m.buf.byteLength;
    const up = g.uploadPacked({ buf: m.buf, n, mats: null, lo: m.lo, hi: m.hi });
    m.buf = m.mats = null;
    return up;
  }
  discard(m) {
    if (!m.gpu) return;
    const { gl } = this.g;
    gl.deleteBuffer(m.gpu.vbo);
    gl.deleteVertexArray(m.gpu.vao);
    this.g.geometry(-m.bytes);
    m.gpu = null;
  }

  // The record: a first look at all of it, then only what its log names.
  follow(world) {
    if (this.world === world) return;
    const fresh = this.world;
    this.world = world;
    this.read = world.log.length;
    if (!fresh) this.ask({});
    else {
      this.stale = performance.now();
      this.fields = true;
    }
    this.compare(Object.keys(world.buildings).concat([...this.have.keys()]));
  }
  look() {
    if (this.coming) this.bring();
    this.approach();
    const w = this.world,
      log = w.log;
    if (this.read < log.length) {
      const ids = new Set();
      for (; this.read < log.length; this.read++) {
        const e = log[this.read];
        if (e.type === 'built' || e.type === 'altered' || e.type === 'cleared') ids.add(e.id);
        else if (/^field/.test(e.type)) {
          this.stale = performance.now();
          this.fields = true;
        } else if (/^(street|road)/.test(e.type)) this.stale = performance.now();
      }
      if (ids.size) this.compare([...ids]);
    }
    // Roads wear a little every month, and nobody logs it. Look when the month turns, and count only steps a player
    // could see.
    if (w.t !== this.month) {
      this.month = w.t;
      const worn = Object.values(w.roads)
        .map(r => r.id + Math.round((r.wear || 0) * 4) + r.surface)
        .join();
      if (this.worn && worn !== this.worn) this.stale = performance.now();
      this.worn = worn;
    }
    // Fields or roads have changed: draw the country again in the background, when they have stopped changing for a
    // while.
    if (
      this.stale &&
      this.data &&
      !this.lines.land.busy &&
      !this.maps.length &&
      performance.now() - this.stale > 2500
    ) {
      this.stale = 0;
      this.ask({ roadsOnly: !this.fields });
      this.fields = false;
      this.redrawn = (this.redrawn || 0) + 1;
    }
  }
  // Farms and cottages out in the country get their full model while the eye is close, and give it back when it has
  // gone.
  approach() {
    const E = this.eye,
      w = this.world;
    if (!E || this.busy || this.farms.length || !this.data || performance.now() - (this.came || 0) < 400) return;
    this.came = performance.now();
    this.farOnes ??= new Map();
    if (this.counted !== w.log.length) {
      this.counted = w.log.length;
      this.farOnes.clear();
      for (const b of Object.values(w.buildings)) {
        const p = w.plots[b.plot];
        if (b.gone == null && p.far) this.farOnes.set(b.id, p.poly[0]);
      }
    }
    const come = [],
      go = [];
    for (const [id, [x, y]] of this.farOnes) {
      const m = this.have.get(id);
      if (!m) continue;
      const d = Math.hypot(x - E[0], y - E[1]);
      if (!m.full && E[2] > 1.4 && d < 330) come.push([d, id]);
      else if (m.full && (d > 520 || E[2] < 1)) go.push(id);
    }
    if (come.length)
      this.ask({
        ids: come
          .sort((a, b) => a[0] - b[0])
          .slice(0, 12)
          .map(q => q[1]),
        near: true,
      });
    else if (go.length) this.ask({ ids: go });
  }
  compare(ids) {
    const { buildings } = this.world,
      want = [];
    for (const id of new Set(ids)) {
      const b = buildings[id],
        mark = b && b.gone == null ? markOf(b) : null;
      if (!mark) {
        this.asked.delete(id);
        if (this.data) this.remove(id);
      } else if (this.asked.get(id) !== mark) {
        this.asked.set(id, mark);
        want.push(id);
      }
    }
    if (want.length) this.ask({ ids: want });
  }
  // What was asked for and never came, because the worker stopped or a model failed: asked for again, three times at
  // the most.
  lost(now) {
    if (!this.data || this.coming || this.jobs.length || now - (this.searched || 0) < 2000) return null;
    this.searched = now;
    const L = [];
    this.sought ??= new Map();
    for (const b of Object.values(this.world.buildings)) {
      if (b.gone != null || this.have.has(b.id)) continue;
      const n = this.sought.get(b.id) || 0;
      if (n > 2) continue;
      this.sought.set(b.id, n + 1);
      this.asked.delete(b.id);
      L.push(b.id);
    }
    if (L.length) this.compare(L);
    return L;
  }
  close() {
    for (const l of Object.values(this.lines)) {
      clearTimeout(l.idle);
      l.worker?.terminate();
      l.worker = l.idle = null;
    }
    this.maps = [];
    this.farms = [];
    this.owed.clear();
  }
}

// Start on the country before any place has arrived. The place on show will join it when it is ready.
export function prepare(g, world) {
  if (!world.roads) return;
  g.country ??= new Country(g);
  g.country.follow(world);
}
