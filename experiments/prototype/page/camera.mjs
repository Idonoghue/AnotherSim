// One camera for the 3D picture and the flat map. Hands move targets, update() eases towards them, and neither can be led off the land.
// In 3D the view itself holds the spot (it knows the ground). On the map this file does: `flat` is the middle in region metres and `ppm` the pixels a metre.
import { FURTHEST, NEAREST } from '../view/index.mjs';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
export const LEAVE = .62, ENTER = 1.05, CLOSEST = 1.4; // LEAVE: below this the map takes over from 3D. ENTER: above this 3D takes over from the map. CLOSEST: as near as the map goes by itself
const PAN = 900, TILT = [-26, 18];

export class Camera {
  // hooks: { size() -> [w, h], bounds, leave(x, y, ppm), enter(x, y, ppm, px, py) -> bool, click(px, py), hover(px, py), stir() }
  constructor(el, hooks) {
    Object.assign(this, { el, hooks, view: null, mode: 'map', flat: [5600, 4000], ppm: .1, want: { ppm: .1, turn: 0, tilt: 0 }, at: [0, 0], push: [0, 0], keys: new Set(), glide: null, grab: null, dirty: true });
    const on = (t, f, o) => el.addEventListener(t, f, o);
    on('pointerdown', e => { if (this.grab) return; el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true }); this.glide = null; this.push = [0, 0]; this.grab = { id: e.pointerId, turn: e.button === 2 || e.button === 1 || e.shiftKey, x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY], moved: 0, t: e.timeStamp, v: [0, 0] }; e.preventDefault(); });
    on('pointermove', e => { const g = this.grab; if (!g || g.id !== e.pointerId) { if (e.pointerType === 'mouse') hooks.hover(e.offsetX, e.offsetY); return; } const dx = e.clientX - g.x, dy = e.clientY - g.y, dt = Math.max(1, e.timeStamp - g.t); g.x = e.clientX; g.y = e.clientY; g.t = e.timeStamp; g.moved = Math.max(g.moved, Math.hypot(g.x - g.from[0], g.y - g.from[1])); if (g.moved < 5) return;
      if (!g.on) { g.on = true; el.classList.add(g.turn ? 'turning' : 'dragging'); hooks.hover(-1, -1); }
      if (g.turn) { this.want.turn += dx * .0035; this.want.tilt = clamp(this.want.tilt - dy * .12, ...TILT); } else { this.slide(dx, dy); const k = Math.min(1, dt / 60); g.v = [g.v[0] * (1 - k) + dx / dt * 1000 * k, g.v[1] * (1 - k) + dy / dt * 1000 * k]; } });
    const up = e => { const g = this.grab; if (!g || g.id !== e.pointerId) return; this.grab = null; el.classList.remove('dragging', 'turning'); if (e.type === 'pointerup' && g.moved < 5 && !g.turn) hooks.click(e.offsetX, e.offsetY); else if (g.on && !g.turn && e.timeStamp - g.t < 60) this.push = g.v.map(v => clamp(v, -2600, 2600)); };
    on('pointerup', up); on('pointercancel', up); on('contextmenu', e => e.preventDefault()); on('pointerleave', () => hooks.hover(-1, -1));
    on('wheel', e => { e.preventDefault(); const d = e.deltaY * [1, 16, 400][e.deltaMode]; this.zoom(Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .009 : .0022)), e.offsetX, e.offsetY); }, { passive: false });
    addEventListener('blur', () => this.keys.clear());
  }
  key(code, down) { if (!MOVES[code]) return false; if (down) { this.keys.add(code); this.glide = null; } else this.keys.delete(code); return true; }
  size() { return this.hooks.size(); }
  fit() { const [w, h] = this.size(), b = this.hooks.bounds; return Math.min(w / (b[2] - b[0]), (h - 24) / (b[3] - b[1])); } // the whole region just fits the window
  zoom(k, px, py) { this.glide = null; const [w, h] = this.size(); this.at = [px ?? w / 2, py ?? h / 2]; this.want.ppm = clamp(this.want.ppm * k, this.mode === 'map' ? this.fit() : LEAVE * .9, this.mode === 'map' ? 1.6 : NEAREST); }
  turnBy(q) { this.glide = null; this.want.turn += q; }
  north() { this.want.turn = Math.round((this.want.turn + .25)) - .25; this.want.tilt = 0; }

  slide(dx, dy) { if (!dx && !dy) return; if (this.mode === 'map') { this.flat = [this.flat[0] - dx / this.ppm, this.flat[1] + dy / this.ppm]; this.hold(); } else this.view?.slide(dx, dy); this.dirty = true; }
  hold() { const [w, h] = this.size(), b = this.hooks.bounds, u = w / 2 / this.ppm, v = h / 2 / this.ppm; this.flat = [u * 2 > b[2] - b[0] ? (b[0] + b[2]) / 2 : clamp(this.flat[0], b[0] + u, b[2] - u), v * 2 > b[3] - b[1] ? (b[1] + b[3]) / 2 : clamp(this.flat[1], b[1] + v, b[3] - v)]; }
  spot() { if (this.mode === 'map') return { x: this.flat[0], y: this.flat[1], ppm: this.ppm }; const l = this.view.look(); return l; }
  toFlat(px, py) { const [w, h] = this.size(); return [this.flat[0] + (px - w / 2) / this.ppm, this.flat[1] - (py - h / 2) / this.ppm]; }
  toScreen(x, y) { const [w, h] = this.size(); return [w / 2 + (x - this.flat[0]) * this.ppm, h / 2 - (y - this.flat[1]) * this.ppm]; }

  toMap(x, y, ppm) { this.mode = 'map'; this.flat = [x, y]; this.ppm = clamp(ppm, this.fit(), CLOSEST); this.want.ppm = this.ppm; this.push = [0, 0]; this.glide = null; this.hold(); this.dirty = true; }
  toPlace(view, o = {}) { this.view = view; this.mode = '3d'; const l = view.look({ turn: this.want.turn, tilt: this.want.tilt, ...o }); this.want.ppm = l.ppm; this.push = [0, 0]; this.glide = null; this.dirty = true; }
  // Travel to a spot in what is being shown now.
  fly({ x, y, ppm }, ms = 800) { const a = this.spot(), far = Math.hypot(x - a.x, y - a.y) * a.ppm; ppm = ppm ?? a.ppm; if (this.mode === 'map') ppm = clamp(ppm, this.fit(), CLOSEST); else ppm = clamp(ppm, FURTHEST, NEAREST); this.push = [0, 0]; this.want.ppm = ppm; this.glide = { a, b: { x, y, ppm }, t: 0, ms: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : clamp(300 + far * .5, 300, ms), dip: clamp(far / 4000, 0, .5) }; }

  update(dt) {
    dt = Math.min(dt, 60); const k = 1 - Math.exp(-dt / 85); if (this.glide) { const g = this.glide; g.t = Math.min(1, g.t + dt / g.ms); const t = ease(g.t), x = g.a.x + (g.b.x - g.a.x) * t, y = g.a.y + (g.b.y - g.a.y) * t, ppm = Math.exp(Math.log(g.a.ppm) * (1 - t) + Math.log(g.b.ppm) * t - g.dip * Math.sin(Math.PI * t)); if (this.mode === 'map') { this.ppm = Math.max(this.fit(), ppm); this.flat = [x, y]; this.hold(); } else this.view?.look({ x, y, ppm }); this.dirty = true; if (g.t >= 1) this.glide = null; }
    // keys
    let kx = 0, ky = 0; for (const c of this.keys) { const m = MOVES[c]; if (m.pan) { kx += m.pan[0]; ky += m.pan[1]; } if (m.turn) this.want.turn += m.turn * dt * .0007; if (m.tilt) this.want.tilt = clamp(this.want.tilt + m.tilt * dt * .03, ...TILT); if (m.zoom) this.zoom(Math.exp(m.zoom * dt * .0016)); }
    if (kx || ky) { const l = Math.hypot(kx, ky); this.push = [this.push[0] + (kx / l * PAN - this.push[0]) * k, this.push[1] + (ky / l * PAN - this.push[1]) * k]; } else if (!this.grab) { const d = Math.exp(-dt / 170); this.push = this.push.map(v => Math.abs(v * d) < 6 ? 0 : v * d); }
    if (!this.grab && (this.push[0] || this.push[1])) this.slide(this.push[0] * dt / 1000, this.push[1] * dt / 1000); if (this.glide) return;
    if (this.mode === 'map') {
      const d = Math.log(this.want.ppm / this.ppm); if (Math.abs(d) > .0015) { const p = this.toFlat(...this.at), [w, h] = this.size(); this.ppm *= Math.exp(d * k); this.flat = [p[0] - (this.at[0] - w / 2) / this.ppm, p[1] + (this.at[1] - h / 2) / this.ppm]; this.hold(); this.dirty = true; }
      if (this.want.ppm > ENTER && this.ppm > ENTER * .9) { const p = this.toFlat(...this.at); if (!this.hooks.enter(...p, this.want.ppm, ...this.at)) this.want.ppm = Math.min(this.want.ppm, CLOSEST); }
    } else if (this.view) {
      const c = this.view.cam, d = Math.log(Math.max(this.want.ppm, FURTHEST) / c.ppm), [w, h] = this.size(); if (Math.abs(d) > .0015) { this.view.about(...this.at, { ppm: c.ppm * Math.exp(d * k) }); this.dirty = true; }
      const q = this.want.turn - c.turn, r = this.want.tilt - c.tilt; if (Math.abs(q) > .0004 || Math.abs(r) > .03) { this.view.about(w / 2, h / 2, { turn: c.turn + q * k, tilt: c.tilt + r * k }); this.dirty = true; }
      if (this.want.ppm < LEAVE && c.ppm < FURTHEST * 1.04) { const l = this.view.look(); this.hooks.leave(l.x, l.y, LEAVE * .93); }
    }
  }
}
// Physical keys, so WASD is in the same place on every keyboard.
export const MOVES = { KeyW: { pan: [0, 1] }, ArrowUp: { pan: [0, 1] }, KeyS: { pan: [0, -1] }, ArrowDown: { pan: [0, -1] }, KeyA: { pan: [1, 0] }, ArrowLeft: { pan: [1, 0] }, KeyD: { pan: [-1, 0] }, ArrowRight: { pan: [-1, 0] }, KeyQ: { turn: 1 }, KeyE: { turn: -1 }, KeyR: { tilt: 1 }, KeyF: { tilt: -1 }, Equal: { zoom: 1 }, NumpadAdd: { zoom: 1 }, Minus: { zoom: -1 }, NumpadSubtract: { zoom: -1 } };
