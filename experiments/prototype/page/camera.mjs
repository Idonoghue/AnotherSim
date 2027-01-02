// One camera for the 3D picture and the flat map. Hands move targets, update() eases towards them, and neither can be
// led off the land.
// In 3D the view itself holds the spot (it knows the ground). On the map this file does: `flat` is the middle in region
// metres, `ppm` the pixels a metre and `spin` how the sheet lies, in quarter turns as in 3D.
// There is one turn for both, want.turn. Close to, the sheet lies the way the town was seen, and the town is entered
// the way the sheet lies; as one draws back it is turned square to the desk, north up, because only so does the whole
// of it fit the window.
// Papers may lie on part of the window for as long as they are read: cover, [pixels from the left, from the foot]. What
// fly() is sent to then comes to the middle of what they leave free, and the sheet is held within that.
import { FURTHEST, NEAREST } from '../view/index.mjs';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
// LEAVE: below this the map takes over from 3D. ENTER: above this 3D takes over from the map. CLOSEST: as near as the
// map goes by itself
export const LEAVE = 0.62,
  ENTER = 1.05,
  CLOSEST = 1.4;
const PAN = 900,
  TILT = [-26, 18],
  SQUARE = 0.17,
  AS_SEEN = 0.5; // below SQUARE pixels a metre the sheet lies north up, above AS_SEEN as the town was last seen
// the turn nearest to this one that has north at the top
const northOf = turn => Math.round((turn + 0.25) / 4) * 4 - 0.25;

const BESIDE = 332; // pixels the place's name, the layers and the notices take up on the left
export class Camera {
  // hooks: { size() -> [w, h], bounds, leave(x, y, ppm), enter(x, y, ppm, px, py) -> bool, click(px, py), hover(px,
  // py), stir() }
  constructor(el, hooks) {
    Object.assign(this, {
      el,
      hooks,
      view: null,
      mode: 'map',
      flat: [5600, 4000],
      ppm: 0.1,
      want: { ppm: 0.1, turn: 0, tilt: 0, cover: [0, 0] },
      cover: [0, 0],
      at: [0, 0],
      push: [0, 0],
      spin: -0.25,
      hands: 0,
      zoomed: false,
      entry: null,
      keys: new Set(),
      glide: null,
      grab: null,
      dirty: true,
    });
    const on = (t, f, o) => el.addEventListener(t, f, o);
    on('pointerdown', e => {
      if (this.grab) return;
      el.setPointerCapture(e.pointerId);
      el.focus({ preventScroll: true });
      this.glide = null;
      this.push = [0, 0];
      this.grab = {
        id: e.pointerId,
        turn: e.button === 2 || e.button === 1 || e.shiftKey,
        x: e.clientX,
        y: e.clientY,
        from: [e.clientX, e.clientY],
        moved: 0,
        t: e.timeStamp,
        v: [0, 0],
      };
      e.preventDefault();
    });
    on('pointermove', e => {
      const g = this.grab;
      if (!g || g.id !== e.pointerId) {
        if (e.pointerType === 'mouse') hooks.hover(e.offsetX, e.offsetY);
        return;
      }
      const dx = e.clientX - g.x,
        dy = e.clientY - g.y,
        dt = Math.max(1, e.timeStamp - g.t);
      g.x = e.clientX;
      g.y = e.clientY;
      g.t = e.timeStamp;
      g.moved = Math.max(g.moved, Math.hypot(g.x - g.from[0], g.y - g.from[1]));
      if (g.moved < 5) return;
      if (!g.on) {
        g.on = true;
        this.hands++;
        el.classList.add(g.turn ? 'turning' : 'dragging');
        hooks.hover(-1, -1);
      }
      if (g.turn) {
        this.want.turn += dx * 0.0035;
        this.want.tilt = clamp(this.want.tilt - dy * 0.12, ...TILT);
      } else {
        this.slide(dx, dy);
        const k = Math.min(1, dt / 60);
        g.v = [g.v[0] * (1 - k) + (dx / dt) * 1000 * k, g.v[1] * (1 - k) + (dy / dt) * 1000 * k];
      }
    });
    const up = e => {
      const g = this.grab;
      if (!g || g.id !== e.pointerId) return;
      this.grab = null;
      el.classList.remove('dragging', 'turning');
      if (e.type === 'pointerup' && g.moved < 5 && !g.turn) hooks.click(e.offsetX, e.offsetY);
      else if (g.on && !g.turn && e.timeStamp - g.t < 60) this.push = g.v.map(v => clamp(v, -2600, 2600));
    };
    on('pointerup', up);
    on('pointercancel', up);
    on('contextmenu', e => e.preventDefault());
    on('pointerleave', () => hooks.hover(-1, -1));
    on(
      'wheel',
      e => {
        e.preventDefault();
        const d = e.deltaY * [1, 16, 400][e.deltaMode];
        this.zoom(Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? 0.009 : 0.0022)), e.offsetX, e.offsetY);
      },
      { passive: false },
    );
    addEventListener('blur', () => this.keys.clear());
  }
  key(code, down) {
    if (!MOVES[code]) return false;
    if (down) {
      this.keys.add(code);
      this.hands++;
      this.glide = null;
    } else this.keys.delete(code);
    return true;
  }
  size() {
    return this.hooks.size();
  }
  fit() {
    const [w, h] = this.size(),
      b = this.hooks.bounds;
    return Math.min(w / (b[2] - b[0]), (h - 24) / (b[3] - b[1]));
  } // the whole region just fits the window
  zoom(k, px, py) {
    this.glide = null;
    this.hands++;
    this.zoomed = true;
    this.at = [px ?? this.free[0], py ?? this.free[1]];
    this.want.ppm = clamp(
      this.want.ppm * k,
      this.mode === 'map' ? this.fit() : LEAVE * 0.9,
      this.mode === 'map' ? 1.6 : NEAREST,
    );
  }
  turnBy(q) {
    this.glide = null;
    this.want.turn += q;
  }
  north() {
    this.want.turn = northOf(this.want.turn);
    this.want.tilt = 0;
  }
  // The sheet: how it should lie at this size, which way its right and its top point in the region, and the same as a
  // transform for a canvas with d points to a pixel
  near(ppm) {
    const a = Math.min(0.36, Math.max(SQUARE, this.fit() * 1.1));
    return clamp(Math.log(ppm / a) / Math.log(AS_SEEN / a), 0, 1);
  }
  lie(ppm) {
    const t = this.near(ppm),
      n = northOf(this.want.turn);
    return n + (this.want.turn - n) * t * t * (3 - 2 * t);
  }
  get axes() {
    const a = ((this.spin + 0.25) * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a);
    return [
      [c, s],
      [-s, c],
    ];
  }
  sheet(d = 1) {
    const [w, h] = this.size(),
      [r, f] = this.axes,
      k = this.ppm,
      [x, y] = this.flat;
    return [
      d * k * r[0],
      -d * k * f[0],
      d * k * r[1],
      -d * k * f[1],
      d * (w / 2 - k * (x * r[0] + y * r[1])),
      d * (h / 2 + k * (x * f[0] + y * f[1])),
    ];
  }
  // What of the region can be in sight on the map: a box, larger than the window when the sheet lies askew
  sight() {
    const [w, h] = this.size(),
      C = [
        [0, 0],
        [w, 0],
        [0, h],
        [w, h],
      ].map(q => this.toFlat(...q));
    return [
      Math.min(...C.map(c => c[0])),
      Math.min(...C.map(c => c[1])),
      Math.max(...C.map(c => c[0])),
      Math.max(...C.map(c => c[1])),
    ];
  }
  // For the compass: the angle north stands at, clockwise from the top
  get heading() {
    return (((this.mode === '3d' && this.view ? this.view.cam.turn : this.spin) + 0.25) * Math.PI) / 2;
  }
  // Is the map still over this place, near enough to go down into it?
  over(p) {
    return (
      this.mode === 'map' &&
      this.want.ppm > AS_SEEN &&
      Math.hypot(
        Math.max(p.at[0] - this.flat[0], 0, this.flat[0] - p.at[0] - p.W),
        Math.max(p.at[1] - this.flat[1], 0, this.flat[1] - p.at[1] - p.D),
      ) < 800
    );
  }

  // The middle of what no paper lies on, in pixels of the window
  get free() {
    const [w, h] = this.size(),
      [l, foot] = this.cover;
    return [(w + l) / 2, (h - foot) / 2];
  }
  // From the spot in the middle of the window to the one in the middle of what is free, in metres
  get aside() {
    const [r, f] = this.axes,
      [l, foot] = this.cover.map(v => v / 2 / this.ppm);
    return [r[0] * l + f[0] * foot, r[1] * l + f[1] * foot];
  }
  slide(dx, dy) {
    if (!dx && !dy) return;
    if (this.mode === 'map') {
      const [r, f] = this.axes,
        u = dx / this.ppm,
        v = dy / this.ppm;
      this.flat = [this.flat[0] - r[0] * u + f[0] * v, this.flat[1] - r[1] * u + f[1] * v];
      this.hold();
    } else this.view?.slide(dx, dy);
    this.dirty = true;
  }
  hold() {
    const [w, h] = this.size(),
      [l, foot] = this.cover,
      [ax, ay] = this.aside,
      b = this.hooks.bounds,
      [r] = this.axes,
      near = this.near(this.ppm),
      U = (w - l) / 2 / this.ppm,
      V = (h - foot) / 2 / this.ppm,
      u = (Math.abs(r[0]) * U + Math.abs(r[1]) * V) * (1 - near),
      v = (Math.abs(r[1]) * U + Math.abs(r[0]) * V) * (1 - near);
    /* close to, any spot of the sheet may lie in the middle, as in 3D */ const left = u - (b[2] - b[0]) / 2,
      aside = clamp((BESIDE - l) / this.ppm - left, 0, left);
    /* where there is room, the whole sheet lies clear of the slips on the left */ this.flat = [
      (u * 2 > b[2] - b[0] ? (b[0] + b[2]) / 2 - aside : clamp(this.flat[0] + ax, b[0] + u, b[2] - u)) - ax,
      (v * 2 > b[3] - b[1] ? (b[1] + b[3]) / 2 : clamp(this.flat[1] + ay, b[1] + v, b[3] - v)) - ay,
    ];
  }
  spot() {
    if (this.mode === 'map') return { x: this.flat[0], y: this.flat[1], ppm: this.ppm };
    const l = this.view.look();
    return l;
  }
  // The spot in the middle of what is free
  seen() {
    if (this.mode === 'map') {
      const [x, y] = this.toFlat(...this.free);
      return { x, y, ppm: this.ppm };
    }
    const [l, foot] = this.cover;
    if (!l && !foot) return this.view.look();
    this.view.slide(-l / 2, foot / 2);
    const s = this.view.look();
    this.view.slide(l / 2, -foot / 2);
    return s;
  }
  toFlat(px, py) {
    const [w, h] = this.size(),
      [r, f] = this.axes,
      u = (px - w / 2) / this.ppm,
      v = (h / 2 - py) / this.ppm;
    return [this.flat[0] + r[0] * u + f[0] * v, this.flat[1] + r[1] * u + f[1] * v];
  }
  toScreen(x, y) {
    const [w, h] = this.size(),
      [r, f] = this.axes,
      a = x - this.flat[0],
      b = y - this.flat[1];
    return [w / 2 + (a * r[0] + b * r[1]) * this.ppm, h / 2 - (a * f[0] + b * f[1]) * this.ppm];
  }

  // From the 3D picture the map begins as large and as turned as that was, with what lay under the hand still there,
  // and draws back from it.
  toMap(x, y, ppm, cover = [0, 0]) {
    const c = this.mode === '3d' && this.view?.cam,
      l = c && this.view.look(),
      byHand = c && !this.glide && this.want.ppm < LEAVE && this.view.pick?.(...this.at);
    this.mode = 'map';
    this.push = [0, 0];
    this.glide = null;
    this.dirty = true;
    this.want.cover = cover;
    ppm = clamp(ppm, this.fit(), CLOSEST);
    if (!c) {
      this.cover = cover;
      this.flat = [x, y];
      this.ppm = this.want.ppm = ppm;
      this.spin = this.lie(ppm);
      this.hold();
      return;
    }
    this.want.turn = this.spin = c.turn;
    this.ppm = clamp(c.ppm, this.fit(), CLOSEST);
    this.flat = [l.x, l.y];
    if (byHand) {
      const q = this.toScreen(...byHand.at);
      this.slide(this.at[0] - q[0], this.at[1] - q[1]);
      this.want.ppm = ppm;
    } else {
      this.hold();
      this.fly({ x, y, ppm, cover }, 1100);
    }
  }
  toPlace(view, o = {}) {
    // Begins as the sheet lies, and as large if the two are not far apart; update() eases to what is wanted
    const was = this.mode === 'map',
      e = was && this.entry,
      // Led there, it lies in the middle of what papers leave free
      [ax, ay] = was && !e ? this.aside : [0, 0],
      near = was && Math.hypot(o.x - this.flat[0] - ax, o.y - this.flat[1] - ay) * this.ppm < 40,
      like = near && Math.abs(Math.log((o.ppm || 1) / this.ppm)) < 0.6;
    this.view = view;
    this.mode = '3d';
    this.entry = null;
    this.zoomed = false;
    const l = view.look({
      turn: was ? this.spin : this.want.turn,
      tilt: this.want.tilt,
      ...o,
      ...(like ? { ppm: this.ppm } : {}),
    });
    this.want.ppm = clamp(o.ppm || l.ppm, FURTHEST, NEAREST);
    if (e && near && view.project) {
      const q = view.project(e.p);
      view.slide(e.at[0] - q[0], e.at[1] - q[1]);
    } else {
      const [l, foot] = (this.cover = this.want.cover);
      if (l || foot) view.slide(l / 2, -foot / 2);
    }
    this.push = [0, 0];
    this.glide = null;
    this.dirty = true;
  }
  // Travel to a spot in what is being shown now. cover: what papers will lie on by then, if that changes
  fly({ x, y, ppm, cover = this.want.cover }, ms = 800) {
    const a = { ...this.seen(), cover: this.cover },
      far = Math.hypot(x - a.x, y - a.y) * a.ppm;
    ppm = ppm ?? a.ppm;
    if (this.mode === 'map') ppm = clamp(ppm, this.fit(), CLOSEST);
    else ppm = clamp(ppm, FURTHEST, NEAREST);
    this.push = [0, 0];
    this.zoomed = false;
    this.want.ppm = ppm;
    this.want.cover = cover;
    this.glide = {
      a,
      b: { x, y, ppm, cover },
      t: 0,
      ms: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 1
        : clamp(300 + far * 0.5 + 170 * Math.abs(Math.log(ppm / a.ppm)), 300, ms),
      dip: clamp(far / 4000, 0, 0.5),
    };
  }

  update(dt) {
    dt = Math.min(dt, 60);
    const k = 1 - Math.exp(-dt / 85);
    if (this.glide) {
      const g = this.glide;
      g.t = Math.min(1, g.t + dt / g.ms);
      const t = ease(g.t),
        x = g.a.x + (g.b.x - g.a.x) * t,
        y = g.a.y + (g.b.y - g.a.y) * t,
        ppm = Math.exp(Math.log(g.a.ppm) * (1 - t) + Math.log(g.b.ppm) * t - g.dip * Math.sin(Math.PI * t));
      this.cover = g.a.cover.map((v, i) => v + (g.b.cover[i] - v) * t);
      if (this.mode === 'map') {
        this.ppm = Math.max(this.fit(), ppm);
        this.spin += (this.lie(this.ppm) - this.spin) * Math.min(1, k * 1.6);
        const [ax, ay] = this.aside;
        this.flat = [x - ax, y - ay];
        this.hold();
      } else if (this.view) {
        this.view.look({ x, y, ppm });
        const [l, foot] = this.cover;
        if (l || foot) this.view.slide(l / 2, -foot / 2);
      }
      this.dirty = true;
      if (g.t >= 1) this.glide = null;
    }
    // keys
    let kx = 0,
      ky = 0;
    for (const c of this.keys) {
      const m = MOVES[c];
      if (m.pan) {
        kx += m.pan[0];
        ky += m.pan[1];
      }
      if (m.turn) this.want.turn += m.turn * dt * 0.0007;
      if (m.tilt) this.want.tilt = clamp(this.want.tilt + m.tilt * dt * 0.03, ...TILT);
      if (m.zoom) this.zoom(Math.exp(m.zoom * dt * 0.0016));
    }
    if (kx || ky) {
      const l = Math.hypot(kx, ky);
      this.push = [
        this.push[0] + ((kx / l) * PAN - this.push[0]) * k,
        this.push[1] + ((ky / l) * PAN - this.push[1]) * k,
      ];
    } else if (!this.grab) {
      const d = Math.exp(-dt / 170);
      this.push = this.push.map(v => (Math.abs(v * d) < 6 ? 0 : v * d));
    }
    if (!this.grab && (this.push[0] || this.push[1]))
      this.slide((this.push[0] * dt) / 1000, (this.push[1] * dt) / 1000);
    if (this.glide) return;
    // A hand has stopped a journey on which papers came or went
    if (this.cover.some((v, i) => v !== this.want.cover[i])) {
      this.cover = this.cover.map((v, i) => {
        const to = this.want.cover[i];
        return Math.abs(to - v) < 1 ? to : v + (to - v) * k;
      });
      if (this.mode === 'map') this.hold();
      this.dirty = true;
    }
    if (this.mode === 'map') {
      const d = Math.log(this.want.ppm / this.ppm),
        zooms = Math.abs(d) > 0.0015,
        [w, h] = this.size();
      if (!zooms) this.ppm = this.want.ppm;
      const q = this.lie(this.ppm) - this.spin;
      if (zooms || Math.abs(q) > 0.0004) {
        const at = zooms ? this.at : [w / 2, h / 2],
          p = this.toFlat(...at);
        if (zooms) this.ppm *= Math.exp(d * k);
        this.spin += q * k;
        const s = this.toScreen(...p);
        this.slide(at[0] - s[0], at[1] - s[1]);
        this.dirty = true;
      } // the spot under the hand stays under it
      if (this.zoomed && this.want.ppm > ENTER && this.ppm > ENTER * 0.9) {
        /* only when a hand zooms, and at the spot it zoomed at: not when a journey ends here, nor while the sheet is
         * dragged about */
        this.zoomed = false;
        const p = this.toFlat(...this.at);
        this.entry = { p, at: [...this.at] };
        if (!this.hooks.enter(...p, this.want.ppm, ...this.at)) this.want.ppm = Math.min(this.want.ppm, CLOSEST);
      }
    } else if (this.view) {
      const c = this.view.cam,
        d = Math.log(Math.max(this.want.ppm, FURTHEST) / c.ppm),
        [w, h] = this.size();
      if (Math.abs(d) > 0.0015) {
        this.view.about(...this.at, { ppm: c.ppm * Math.exp(d * k) });
        this.dirty = true;
      }
      const q = this.want.turn - c.turn,
        r = this.want.tilt - c.tilt;
      if (Math.abs(q) > 0.0004 || Math.abs(r) > 0.03) {
        this.view.about(w / 2, h / 2, { turn: c.turn + q * k, tilt: c.tilt + r * k });
        this.dirty = true;
      }
      if (this.want.ppm < LEAVE && c.ppm < FURTHEST * 1.04) {
        const l = this.view.look();
        this.hooks.leave(l.x, l.y, LEAVE * 0.93);
      }
    }
  }
}
// Physical keys, so WASD is in the same place on every keyboard.
export const MOVES = {
  KeyW: { pan: [0, 1] },
  ArrowUp: { pan: [0, 1] },
  KeyS: { pan: [0, -1] },
  ArrowDown: { pan: [0, -1] },
  KeyA: { pan: [1, 0] },
  ArrowLeft: { pan: [1, 0] },
  KeyD: { pan: [-1, 0] },
  ArrowRight: { pan: [-1, 0] },
  KeyQ: { turn: 1 },
  KeyE: { turn: -1 },
  KeyR: { tilt: 1 },
  KeyF: { tilt: -1 },
  Equal: { zoom: 1 },
  NumpadAdd: { zoom: 1 },
  Minus: { zoom: -1 },
  NumpadSubtract: { zoom: -1 },
};
