// While the camera pans, most of the last picture is still right: the camera has no perspective, so the land only
// slides. This part decides, frame by frame, what is kept and what is drawn again.
// It reckons and never draws: stage.mjs asks it twice a frame and does what it says. view/test-keep.mjs plays it in
// Node, without a graphics card.
//   move(town, cam, vw, vh, w, h)   where the window is now, whether what is kept has to be moved on, and whether the
//   whole picture must be drawn
//   changed(lo, hi)                 something in this box of the place's frame looks different now
//   choose()                        the areas to draw in this frame, and how much of the old picture stays in each part
//   of them. Each area counts its own samples (area.sample): the small shifts of the picture and the turns of the dot
//   patterns go by that number, and only if a spot gets one after the other do they average out
//
// How it works. The targets are larger than the window (margin) and stand still on the land. The window slides over
// them in whole pixels; the part of a pixel that is left over is made up for when the picture is put on the canvas.
// `valid` is the rectangle that holds a picture. When the window comes near its edge, a strip is added in front of it,
// wider than the next step needs, so that it is drawn `times` over and smooth before anybody sees it, and so that there
// is one strip in a frame and not two or three.
// When a strip no longer fits into the targets, everything kept is copied once into the second set of them, further
// back.
// A band of rows that walks up the picture draws all of it again little by little: whatever nobody told us about gets
// in that way.
// Depths are counted from a plane that stays where it is while the camera slides, or every kept depth would be wrong
// after a step up or down the picture. It comes along whenever the picture is moved on, and all kept depths are put
// right then (sink): further off they would be too coarse, and people and land are looked for near the middle of that
// plane.
//
// All rectangles are x0, y0, x1, y1 in pixels, y upwards, counted from the corner of the window as it was when the
// picture was begun.

// TO BE TUNED ON EACH CARD, all of it here. page/measure.mjs pan compares other numbers with --ways
// whole,kept,band=9/areas=3, and the page takes them with ?keep=band:9,areas:3
export const KEPT = {
  margin: 80, // pixels the targets are larger than the window, on every side. Every 16 cost 11 MB at 1080p
  band: 11, // the band is one part in so many of the window's height
  hurried: 5, // the same while the light changes, or after something changed everywhere
  every: 1, // a band in one of so many frames, and as many times higher
  // areas in a frame, the band among them. Only the first drawing of a new strip goes beyond that. With 1 the band and
  // the strips take turns, and while the band hurries a strip is drawn only `soon` times, for the band comes by at
  // once. Every area costs a draw for each kind of tree, however small it is
  areas: 1,
  // in how many frames a new strip is drawn, each with its own small shift, so that it is averaged like the rest
  times: 8,
  soon: 5, // and in how many while the band hurries, if areas is 1
  lasts: 16, // a strip is made as wide as the camera goes in so many frames
  least: 24, // and at least so many pixels
  // begun so many frames before the window gets there. Drawn once in the frame in which it is begun, so that nothing
  // that counts as kept is ever bare
  early: 10,
  share: 0.2, // strips may cover so much of the window in a frame before the oldest are left at fewer than `times`
  patch: 0.12, // a patch larger than this part of the window is cut up, and its pieces take turns
  again: 8, // how often a patch is drawn after the last time something changed in it
  holds: 0.9,
  drifts: 0.72,
  // how much of the old picture stays when a band goes over it, while the light creeps (index.mjs says so), and when it
  // hurries
  lets: 0.7,
  wet: 0.45, // how much of the water is new in every frame
  rest: 10, // frames without movement until the picture is drawn whole again, to settle
};
export const tuned = text =>
  Object.fromEntries(
    String(text || '')
      .split(',')
      .map(q => q.split(/[:=]/))
      .filter(([k, v]) => k in KEPT && Number.isFinite(+v))
      .map(([k, v]) => [k, +v]),
  );

// RIM: pixels drawn beyond the window, for the sharp filters look so far. BACK: kept behind a moving window, for a hand
// that trembles
const RIM = 3,
  BACK = 8;
const cut = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])],
  some = r => r[2] > r[0] && r[3] > r[1],
  grow = (r, n) => [r[0] - n, r[1] - n, r[2] + n, r[3] + n],
  span = L => [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...L.map(r => r[i]))),
  area = r => (some(r) ? (r[2] - r[0]) * (r[3] - r[1]) : 0);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Keep {
  constructor(T = {}) {
    this.T = { ...KEPT, ...T };
    this.frame = 0;
    this.sample = { band: 0, strips: 0, patches: 0 };
    this.drop();
  }
  // Nothing is kept any more: other targets, another place. The next two pictures are whole, so that both sets of
  // targets have been used before anything is copied from one to the other.
  drop() {
    this.from = null;
    this.whole = true;
    this.fresh = 2;
    this.samples = 0;
    this.begin();
  }
  begin() {
    this.at = [0, 0];
    this.p = [0, 0];
    this.speed = [0, 0];
    this.rest = 0;
    this.strips = [];
    this.patches = [];
    this.news = [];
    this.asked = [];
    this.all = false;
    this.urgent = 0;
    this.row = null;
    this.missed = 0;
    this.moves = false;
  }
  // Something changed everywhere, a little: the band goes over all of it so many times, faster.
  hurry(times = 3) {
    this.urgent = Math.max(this.urgent, times);
  }
  // Does the light creep, so that a band at its usual pace is enough, if only it takes over more of what is new?
  creeps = false;
  // Did the camera slide when it last moved, rather than zoom or turn?
  slid = false;
  // Something changed everywhere, and plainly: the next picture is whole.
  renew() {
    this.all = true;
  }
  changed(lo, hi) {
    if (this.whole || this.all) return;
    this.news.push([lo, hi]);
    if (this.news.length > 300) this.renew();
  }

  // The same for a part of the window, in its pixels, y upwards; it may reach beyond the edge.
  redraw(r) {
    if (!this.whole && !this.all) this.asked.push(r);
  }

  move(town, cam, vw, vh, w, h) {
    const { T, from: F } = this,
      m = (w - vw) >> 1,
      { right, up, fwd, ppm, mid } = cam;
    this.frame++;
    let go =
        !!F &&
        F.town === town &&
        F.vw === vw &&
        F.vh === vh &&
        F.w === w &&
        F.h === h &&
        Math.abs(F.ppm / ppm - 1) < 1e-9 &&
        same(F.fwd, fwd) &&
        same(F.right, right),
      p = [0, 0];
    if (go) {
      const off = mid.map((v, i) => v - F.mid[i]);
      p = [dot(right, off) * ppm, dot(up, off) * ppm].map(v =>
        Math.abs(v - Math.round(v)) < 1e-4 ? Math.round(v) : v,
      );
    }
    const still = go && p[0] === this.p[0] && p[1] === this.p[1],
      at = p.map(Math.round),
      d = [0, 1].map(k => p[k] - this.p[k]);
    this.rest = still ? this.rest + 1 : 0;
    this.samples = Math.min(16, (still ? this.samples : Math.min(this.samples, 3)) + 1);
    if (
      !go ||
      this.all ||
      this.fresh > 0 ||
      (still && (this.whole || this.rest >= T.rest)) ||
      Math.abs(at[0] - this.at[0]) > vw / 2 ||
      Math.abs(at[1] - this.at[1]) > vh / 2
    ) {
      // Whole, and the window in the middle of the targets again, exactly where the camera is.
      if (!still) this.slid = false;
      if (this.fresh) this.fresh--;
      const rest = this.rest;
      this.begin();
      this.rest = rest;
      this.whole = true;
      if (!still || p[0] || p[1])
        this.from = { town, fwd: [...fwd], right: [...right], up: [...up], ppm, mid: [...mid], vw, vh, w, h };
      this.O = [-m, -m];
      this.window = [0, 0, vw, vh];
      this.valid = m ? grow(this.window, RIM) : [...this.window];
      return { whole: true, moved: null, slip: [0, 0] };
    }
    if (this.whole && this.samples < 8) this.hurry();
    this.whole = false;
    if (!still) this.slid = true;
    this.p = p;
    this.at = at;
    this.speed = this.speed.map((v, k) => (Math.abs(v) < 0.3 ? d[k] : v * 0.75 + d[k] * 0.25));
    const win = (this.window = [at[0], at[1], at[0] + vw, at[1] + vh]),
      need = grow(win, RIM),
      size = [w, h],
      old = (this.before = [...this.valid]);
    let V = this.valid,
      moved = null;
    // What lies where the camera isn't going is given up but for a little, or it would be drawn again for nothing, or
    // be old by the time the camera turns round.
    V = cut(
      V,
      [0, 1, 2, 3].map(i => {
        const k = i % 2,
          s = i < 2 ? -1 : 1;
        return this.speed[k] * s > 0.3 ? s * 1e9 : need[i] + s * T.least;
      }),
    );
    // Which sides want a strip, and how far it should reach.
    const lead = [0, 1].map(k =>
      clamp(Math.ceil(Math.abs(this.speed[k]) * T.lasts), T.least, size[k] - (need[k + 2] - need[k]) - BACK),
    );
    let sides = [];
    for (const k of [0, 1])
      for (const s of [1, -1]) {
        const v = s * this.speed[k],
          gap = s > 0 ? V[k + 2] - need[k + 2] : need[k] - V[k];
        if (gap < (v > 0.01 ? Math.min(v * T.early, lead[k] / 2) : 0)) sides.push([k, s, gap / Math.max(0.01, v)]);
      }
    if (sides.length > 1) {
      sides.sort((a, b) => a[2] - b[2]);
      sides = sides.filter((q, i) => !i || q[2] < 1.5);
    } // one new strip in a frame, if the other can wait another frame
    if (sides.length) {
      const room = ([k, s]) => (s > 0 ? this.O[k] + size[k] - need[k + 2] : need[k] - this.O[k]);
      if (sides.some(q => room(q) < lead[q[0]] / 2)) {
        // on to the other set, with nearly all of the margin ahead
        const O = [0, 1].map(k => {
            const v = this.speed[k],
              spare = size[k] - (need[k + 2] - need[k]);
            return Math.abs(v) < 0.3 ? need[k] - (spare >> 1) : v > 0 ? need[k] - BACK : need[k] - spare + BACK;
          }),
          all = [O[0], O[1], O[0] + w, O[1] + h],
          r = cut(V, all);
        moved = { from: this.O, to: O, rect: [...r] };
        this.O = O;
        V = r;
        this.strips = this.strips.filter(q => some((q.r = cut(q.r, r))));
      }
      for (const [k, s] of sides) {
        const i = s > 0 ? k + 2 : k,
          end = s > 0 ? Math.min(need[i] + lead[k], this.O[k] + size[k]) : Math.max(need[i] - lead[k], this.O[k]),
          r = [...V];
        if (s > 0) {
          r[k] = V[i];
          r[i] = end;
        } else {
          r[k + 2] = V[i];
          r[i] = end;
        }
        if (!some(r)) continue;
        V[i] = end;
        this.strips.push({ r, n: 0, k, s });
      }
    }
    this.strips = this.strips.filter(q => some((q.r = cut(q.r, V))));
    this.patches = this.patches.filter(q => some((q.r = cut(q.r, V))));
    // Will everything be moved on in the next frame, if the camera goes on like this? index.mjs makes no light in it.
    this.moves = [0, 1].some(k => {
      const v = Math.abs(this.speed[k]),
        s = this.speed[k] > 0;
      return (
        v > 0.3 &&
        (s ? V[k + 2] - need[k + 2] : need[k] - V[k]) - v < Math.min(v * T.early, lead[k] / 2) &&
        (s ? this.O[k] + size[k] - need[k + 2] : need[k] - this.O[k]) - v < lead[k] / 2
      );
    });
    this.moved = !!moved;
    this.valid = V;
    const slip = [p[0] - at[0], p[1] - at[1]];
    if (moved) {
      // from here on everything is counted from where the camera is now
      const base = mid.map((v, i) => v - (right[i] * slip[0] + up[i] * slip[1]) / ppm),
        go = r => [r[0] - at[0], r[1] - at[1], r[2] - at[0], r[3] - at[1]];
      moved.sink = dot(
        fwd,
        base.map((v, i) => v - F.mid[i]),
      );
      moved.base = at;
      this.from = { ...F, mid: base };
      this.O = [this.O[0] - at[0], this.O[1] - at[1]];
      this.at = [0, 0];
      this.p = [...slip];
      this.window = go(win);
      this.valid = go(V);
      this.before = go(old);
      for (const q of this.strips) q.r = go(q.r);
      for (const q of this.patches) q.r = go(q.r);
      if (this.row !== null) this.row -= at[1];
    }
    return { whole: false, moved, slip };
  }
  // What is kept reaches so many pixels beyond the window: left, below, right, above.
  get beyond() {
    const v = this.valid,
      w = this.window;
    return [w[0] - v[0], w[1] - v[1], v[2] - w[2], v[3] - w[3]].map(q => Math.max(0, q));
  }
  // Where a box of the place's frame shows.
  shown([lo, hi]) {
    const F = this.from,
      r = [];
    for (const [k, a, half] of [
      [0, F.right, F.vw / 2],
      [1, F.up, F.vh / 2],
    ]) {
      let c = half,
        e = 0;
      for (let i = 0; i < 3; i++) {
        c += a[i] * ((lo[i] + hi[i]) / 2 - F.mid[i]) * F.ppm;
        e += ((Math.abs(a[i]) * (hi[i] - lo[i])) / 2) * F.ppm;
      }
      r[k] = Math.floor(c - e) - 2;
      r[k + 2] = Math.ceil(c + e) + 2;
    }
    return r;
  }

  // seam: how many pixels away something may stand that darkens a spot. What was drawn last at the edge of the old
  // picture couldn't see it.
  choose(seam = 8) {
    const { T, valid: V, window: win } = this,
      need = grow(win, RIM),
      all = area(win),
      out = [],
      parts = [],
      whole = [this.O[0], this.O[1], this.O[0] + this.from.w, this.O[1] + this.from.h];
    // The list of patches. Only what was there before this frame can be out of date: the strips are drawn after the
    // news.
    for (const box of this.news.splice(0)) {
      const r = cut(cut(this.shown(box), this.before), V);
      if (some(r)) this.patch(r, all * T.patch);
    }
    for (const q of this.asked.splice(0)) {
      const r = cut(
        q.map((v, i) => Math.round(v) + win[i % 2]),
        cut(this.before, V),
      );
      if (some(r)) this.patch(r, all * T.patch);
    }
    // turn: this frame is the band's alone. It lets a new strip have its first samples in a row, for that may be in the
    // window soon
    const fast = this.urgent > 0,
      one = T.areas < 2,
      times = one && fast ? T.soon : T.times,
      turn = one && !fast && this.missed > (this.strips.some(q => q.n < 3) ? 1 : 0);
    const groups = [];
    for (const k of [0, 1])
      for (const s of [1, -1]) {
        let L = this.strips.filter(q => q.k === k && q.s === s && q.n < times);
        if (!L.length) continue;
        while (L.length > 1 && area(span(L.map(q => q.r))) > all * T.share && L[0].n > 1) L.shift().n = T.times;
        const u = span(L.map(q => q.r)),
          r = [...u];
        if (s > 0) r[k] -= seam;
        else r[k + 2] += seam;
        groups.push({
          r: cut(r, V),
          bare: L.some(q => !q.n),
          wait: Math.max(...L.map(q => this.frame - (q.last ?? this.frame - 99))),
          seam: [cut(r, V), T.holds],
          parts: L.map(q => [q.r, q.n / (q.n + 1)]),
          done: () => {
            for (const q of L) {
              q.n++;
              q.last = this.frame;
            }
          },
        });
      }
    // Patches that lie close together are drawn as one, the least finished first.
    const P = this.patches.sort((a, b) => a.n - b.n || (a.last ?? 0) - (b.last ?? 0));
    if (P.length) {
      const L = [P[0]];
      let u = P[0].r;
      for (const q of P.slice(1)) {
        const v = span([u, q.r]);
        if (area(v) <= all * T.patch && area(v) <= 1.5 * (area(u) + area(q.r))) {
          u = v;
          L.push(q);
        }
      }
      groups.push({
        r: u,
        bare: false,
        wait: this.frame - (P[0].last ?? this.frame - 50),
        patches: L.map(q => [q.r, Math.min(T.holds, (q.n + 1) / (q.n + 2))]),
        done: () => {
          for (const q of L) {
            q.n++;
            q.last = this.frame;
          }
        },
      });
    }
    const first = groups.filter(q => q.bare),
      more = groups.filter(q => !q.bare).sort((a, b) => b.wait - a.wait),
      slots = Math.max(1, T.areas - 1),
      take = [...first, ...(turn ? [] : more.slice(0, Math.max(0, slots - first.length)))];
    for (const q of take) {
      out.push(Object.assign([...q.r], { sample: this.sample[q.patches ? 'patches' : 'strips']++ }));
      q.done();
    }
    this.patches = this.patches.filter(q => q.n < T.again);
    this.strips = this.strips.filter(q => q.n < T.times);
    // The band. It stands back when more than its share has to be drawn at once, or everything was moved on, but not
    // for long.
    if (this.frame % T.every === 0) {
      const reach = cut(grow(win, T.least + RIM), V);
      /* and what waits just outside the window, for in a slow pan it waits long */ if (
        (first.length > slots || this.moved || (one && (first.length || (!fast && take.length)))) &&
        (!one || fast ? this.missed < (first.length || this.moved ? 2 : 1) : first.length || this.moved || !turn)
      )
        this.missed++;
      else {
        this.missed = 0;
        const tall = Math.ceil((reach[3] - reach[1]) / (fast ? T.hurried : T.band)) * T.every;
        // the camera runs along with the band
        const flees = this.row !== null && (this.down ? -1 : 1) * this.speed[1] > tall / 4 / T.every;
        if (this.row === null || flees || (this.down ? this.row <= reach[1] : this.row >= reach[3])) {
          if (this.row !== null && this.urgent && !flees) this.urgent--;
          this.sample.band++;
          this.down = this.speed[1] > 0.3;
          this.row = reach[this.down ? 3 : 1];
        } // it walks against the camera, or it would never reach the end of the window
        const y = this.down ? Math.min(this.row, reach[3]) - tall : Math.max(this.row, reach[1]),
          r = [reach[0], Math.max(reach[1], y), reach[2], Math.min(reach[3], y + tall)];
        this.row = this.down ? y : y + tall;
        out.push(Object.assign(r, { sample: this.sample.band }));
        parts.push([r, fast ? T.lets : this.creeps ? T.drifts : T.holds]);
      }
    }
    // the last one counts where two lie over each other, so what is new comes last
    for (const k of ['seam', 'patches', 'parts'])
      for (const q of take) if (q[k]) parts.push(...(k === 'seam' ? [q[k]] : q[k]));
    // a pixel more all round: the average looks at the neighbours
    const [x, y] = this.O,
      here = r => [r[0] - x, r[1] - y, r[2] - x, r[3] - y],
      areas = out.filter(some).map(r => Object.assign(here(cut(grow(r, 1), whole)), { sample: r.sample }));
    const what =
      [
        ...take.map(q => (q.patches ? 'patch' : q.bare ? 'new strip' : 'strip')),
        ...(out.length > take.length ? [fast ? 'quick band' : 'band'] : []),
      ].join(' + ') || 'nothing'; // for measuring
    return {
      what,
      areas,
      parts: parts.filter(q => some(q[0])).map(([r, k]) => [here(r), k]),
      share: areas.reduce((a, r) => a + area(r), 0) / all,
    };
  }
  patch(r, most) {
    const n = Math.ceil(area(r) / most);
    if (n > 1) {
      const tall = Math.ceil((r[3] - r[1]) / n);
      for (let y = r[1]; y < r[3]; y += tall) this.piece([r[0], y, r[2], Math.min(r[3], y + tall)], most);
      return;
    }
    this.piece(r, most);
  }
  piece(r, most) {
    for (const q of this.patches) {
      const u = span([q.r, r]);
      if (area(u) <= Math.max(area(q.r), Math.min(most, Math.max(area(q.r), area(r)) * 1.3))) {
        /* inside it, or so close that the two are hardly larger: but never larger than a patch may be, or neighbours
         * joined one after another cover everything */
        q.r = u;
        q.n = Math.min(q.n, 1);
        return;
      }
    }
    this.patches.push({ r, n: 0 });
  }
  // The same in the targets.
  get inside() {
    const [x, y] = this.O;
    return {
      window: [this.window[0] - x, this.window[1] - y, this.window[2] - x, this.window[3] - y],
      valid: [this.valid[0] - x, this.valid[1] - y, this.valid[2] - x, this.valid[3] - y],
    };
  }
  // Where the targets hold something from before this frame.
  get kept() {
    const [x, y] = this.O,
      r = cut(this.before, this.valid);
    return [r[0] - x, r[1] - y, r[2] - x, r[3] - y];
  }
  // The most a strip can reach beyond the window, in pixels: light, ground and models have to be there before the
  // window is.
  get ahead() {
    return 2 * this.T.margin - 2 * RIM - BACK;
  }
  // How far the middle of the targets lies from where the camera was when the picture was begun, in pixels.
  get middle() {
    const F = this.from;
    return [this.O[0] + F.w / 2 - F.vw / 2, this.O[1] + F.h / 2 - F.vh / 2];
  }
}
