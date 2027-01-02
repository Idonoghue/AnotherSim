// game.layers: which layer is on, its answer for the world as it is now, the buttons with their legend, and the names
// of the towns over the 3D picture. main.mjs makes one and calls over() whenever it draws over the picture.
import { BUILT_IN, load, answer, tally, passes } from '../index.mjs';
import { shapes } from './shapes.mjs';
import { sort, lay, swatch } from './on-paper.mjs';
import { OnLand } from './on-land.mjs';
import { read } from './washes.mjs';
import { esc, num } from '../../words.mjs';
// three quarters of a mile is not nothing
const few = n => (n > 0 && n < 0.875 ? ['¼', '¼', '½', '¾'][Math.round(n * 4)] : num(n));
const FACE = '"Old Standard", "Iowan Old Style", Georgia, serif',
  MILE = 1609.34;

export class Layers {
  // names: a promise of the files in page/layers/, or of nothing if nobody can say. stir(): draw map and picture's
  // lettering again
  constructor(game, { names, sheets, stir, problem }) {
    Object.assign(this, {
      game,
      sheets,
      stir,
      problem,
      all: [],
      on: null,
      lit: null,
      land: null,
      told: new Set(),
      now: null,
    });
    this.box = document.createElement('nav');
    this.box.id = 'layers';
    this.box.setAttribute('aria-label', 'Layers');
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('../layers.css', import.meta.url);
    document.head.append(css);
    document.body.append(this.box);
    this.box.addEventListener('click', e => {
      const b = e.target.closest('[data-layer]'),
        s = e.target.closest('[data-switch]'),
        q = s && this.game.switches[s.dataset.switch];
      if (q) {
        q.set(!q.on());
        this.box.querySelector(`[data-switch="${s.dataset.switch}"]`)?.focus();
      }
      if (b) this.set(b.dataset.layer === this.on ? null : b.dataset.layer);
    });
    addEventListener('keydown', e => {
      if (
        e.code !== 'KeyL' ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target.closest('input, textarea, select, .big')
      )
        return;
      const i = this.all.findIndex(q => q.id === this.on) + (e.shiftKey ? -1 : 1);
      this.set(this.all[i < -1 ? this.all.length - 1 : i]?.id ?? null);
    });
    this.ready = Promise.resolve(names)
      .catch(() => null)
      .then(L => load(Array.isArray(L) && L.length ? L : BUILT_IN, m => this.fault(m)))
      .then(L => {
        this.all = L;
        this.panel();
        this.stir();
        return L;
      });
  }
  // Those of mods, behind the page's own. With other mods there are others
  add(more) {
    return this.ready.then(L => {
      this.all = [...L, ...more];
      if (this.on && !this.get(this.on)) this.set(null);
      this.panel();
      return this.all;
    });
  }
  fault(m) {
    if (!this.told.has(m)) {
      this.told.add(m);
      this.problem(m);
    }
  }
  get(id) {
    return this.all.find(q => q.id === id) || null;
  }
  // The player's own choice. The same again takes it off
  set(id) {
    id = id && this.get(id) ? id : null;
    if (id === this.on) return;
    this.on = id;
    this.change();
  }
  // For a moment, over whatever is on: a layer, or the part of it that passes the filter. Returns how many it lit
  show(id, filter) {
    const q = this.get(id);
    if (!q) return 0;
    this.lit = { id, filter: filter || null };
    this.change();
    return this.now?.items.filter(a => a.tone != null).reduce((s, a) => s + a.n, 0) || 0;
  }
  clear() {
    if (!this.lit) return;
    this.lit = null;
    this.change();
  }
  change() {
    this.now = null;
    this.read();
    this.panel();
    this.stir();
    this.game.view?.wake(2);
  }
  // The answer for the world as it is, asked again only when something in the record has moved
  read() {
    const w = this.game.world,
      q = w && this.get((this.lit || { id: this.on }).id);
    if (!q) {
      this.now = null;
      this.sheet();
      return null;
    }
    const at = [w.t, w.log.length, w.next, w.econ?.sites?.length].join();
    if (this.now?.w === w && this.now.at === at && this.now.q === q) return this.now;
    const same = this.now?.q === q && this.now.w === w ? this.now : null;
    try {
      const { items: all, bad } = answer(q, w),
        ok = passes(this.lit?.filter),
        items = all.filter(a => (this.lit?.filter ? a.tone != null && ok(a) : true));
      if (bad.length)
        this.fault(
          `Layer ${q.id}: ${bad.slice(0, 3).join('; ')}${bad.length > 3 ? ` and ${bad.length - 3} more` : ''}`,
        );
      const key = items.map(a => a.id + a.tone).join();
      this.now = {
        q,
        w,
        at,
        items,
        all,
        key,
        lit: !!this.lit?.filter,
        says: Object.fromEntries(items.filter(a => a.kind === 'place' && a.says).map(a => [a.id, a.says])),
      };
      if (same?.key === key) Object.assign(this.now, { shapes: same.shapes, groups: same.groups });
      else {
        this.now.shapes = shapes(q, items, w);
        this.now.groups = sort(this.now.shapes);
      }
      const S = new Map(this.now.items.map(a => [a.kind + a.id + a.tone, a]));
      for (const s of this.now.shapes) s.item = S.get(s.item.kind + s.item.id + s.item.tone) || s.item;
    } catch (e) {
      this.fault(`Layer ${q.id}: ${e.message}`);
      if (this.lit) this.lit = null;
      else this.on = null;
      this.now = null;
      this.panel();
    }
    this.figures();
    this.sheet();
    return this.now;
  }
  sheet() {
    const m = this.game.map;
    if (!m) return;
    m.says = this.now?.says || null;
    m.layer = this.now
      ? (c, o) => {
          if (this.read()) lay(c, this.now.groups, { ...o, lit: this.now.lit });
        }
      : null; /* the map may be drawn before anybody else has seen that the month has turned */
  }

  // ---- The buttons, and under them what the washes mean ----
  panel() {
    const q = this.get((this.lit || { id: this.on }).id);
    this.box.innerHTML = `<div class="row">${this.all.map(l => `<button type="button" data-layer="${esc(l.id)}" aria-pressed="${l.id === this.on}" title="${esc(l.name)} (L)">${esc(l.name)}</button>`).join('')}</div>${this.switches()}${q ? `<dl>${q.legend.map(t => `<dt><canvas></canvas>${esc(t.name)}</dt><dd data-tone="${esc(t.tone)}"></dd>`).join('')}${q.unit ? `<dt class="unit"></dt><dd class="unit">${esc(q.unit)}</dd>` : ''}</dl>` : ''}`;
    this.box.hidden = !this.all.length;
    const road = q && this.now?.shapes?.some(s => s.kind === 'road');
    [...this.box.querySelectorAll('dt canvas')].forEach((c, i) => swatch(c, read(q.legend[i].wash), road));
    this.figures();
  }
  // What lies on the map besides, whichever layer is on. game.switches: [{ name, on(), set(on) }]
  switches() {
    const S = this.game.switches ?? [];
    return S.length
      ? `<div class="row switch">${S.map((s, i) => `<button type="button" role="switch" data-switch="${i}" aria-checked="${s.on()}"><i aria-hidden="true"></i>${esc(s.name)}</button>`).join('')}</div>`
      : '';
  }
  get here() {
    return this.game.cam.mode === '3d' ? this.game.place : null;
  }
  // Counted for the place whose name is on the card: one town in 3D, the whole region on the map
  figures() {
    const { now } = this;
    if (!now) return;
    const n = tally(now.q, now.all, this.here);
    /* the whole layer, though only a part of it be lit */ this.counts = n;
    for (const d of this.box.querySelectorAll('[data-tone]')) {
      const s = few(n[d.dataset.tone]);
      if (d.textContent !== s) d.textContent = s;
    }
  }

  // ---- Over the picture: called by drawOver() in main.mjs, whenever map or camera have moved ----
  over(c, W, H, three) {
    const { game } = this,
      v = game.view;
    if (this.land && (this.land.view !== v || !v)) {
      if (v) this.land.close();
      this.land = null;
    }
    this.read();
    if (this.seenAt !== this.here) {
      this.seenAt = this.here;
      this.figures();
    }
    if (three && v) {
      if (this.now && !this.land)
        try {
          this.land = new OnLand(v);
        } catch (e) {
          this.fault('Layers in 3D: ' + e.message);
          this.land = { view: v, set() {}, close() {} };
        }
      if (this.land && this.land.of !== this.now?.shapes) {
        this.land.of = this.now?.shapes;
        this.land.set(this.now?.shapes, this.now?.lit);
      }
      this.names(c, W, H, v);
    }
    if (this.now)
      this.says(
        c,
        W,
        H,
        three ? p => v.project(p) : p => game.cam.toScreen(...p),
        three ? v.cam.ppm : game.cam.ppm * 2.2,
        three,
      );
  }
  letter(c, s, x, y, size, o = {}) {
    c.font = `${o.style || ''} ${o.weight || 400} ${size}px ${FACE}`;
    c.textAlign = o.align || 'center';
    c.lineJoin = 'round';
    c.lineWidth = o.paper ? 3.4 : 3;
    c.strokeStyle = o.paper ? 'rgba(243,234,210,.88)' : 'rgba(24,17,8,.62)';
    c.strokeText(s, x, y);
    c.fillStyle = o.paper ? '#33291d' : '#fbf5e4';
    c.fillText(s, x, y);
    return c.measureText(s).width;
  }
  // The few words beside a thing, once there is room for them. Two that would lie on each other: the first stays
  says(c, W, H, at, ppm, three) {
    if (ppm < 1.1) return;
    const put = [];
    c.save();
    for (const s of this.now.shapes) {
      if (!s.item.says) continue;
      const [x, y] = at(s.mid);
      if (
        x < -40 ||
        y < -10 ||
        x > W + 40 ||
        y > H + 10 ||
        put.some(q => Math.abs(q[0] - x) < 90 && Math.abs(q[1] - y) < 18)
      )
        continue;
      put.push([x, y]);
      this.letter(c, s.item.says, x, y + 5, 15, { style: 'italic', paper: !three });
    }
    c.restore();
  }
  // From far off, the towns by name; those out of sight stand at the edge of the picture they lie beyond, with the
  // miles to them
  names(c, W, H, v) {
    const a = Math.max(0, Math.min(1, (1.9 - v.cam.ppm) / 0.5));
    if (!a) return;
    const side = document.querySelector('#side'),
      R = side.hidden || side.classList.contains('lying') ? W : side.offsetLeft; /* free of the open sheet */
    const w = this.game.world,
      me = v.look(),
      put = [];
    c.save();
    c.globalAlpha = a;
    for (const [km, p, at] of Object.values(w.places)
      .map(p => {
        const at = p.centre || [p.at[0] + p.W / 2, p.at[1] + p.D / 2];
        return [Math.hypot(at[0] - me.x, at[1] - me.y), p, at];
      })
      .sort((a, b) => a[0] - b[0])) {
      const [x, y] = v.project(at),
        big = p.id === w.econ?.main;
      if (x > 40 && x < W - 40 && y > 30 && y < H - 20) {
        c.letterSpacing = big ? '3px' : '.5px';
        this.letter(c, big ? p.name.toUpperCase() : p.name, x, y - 4, big ? 25 : 22, { weight: 700 });
        c.letterSpacing = '0px';
        if (this.now?.says[p.id]) this.letter(c, this.now.says[p.id], x, y + 15, 15, { style: 'italic' });
        continue;
      }
      const dx = x - W / 2,
        dy = y - H / 2,
        k = Math.min(
          ((dx > 0 ? R - W / 2 : W / 2) - 78) / Math.abs(dx || 1e-6),
          (H / 2 - (dy > 0 ? 62 : 34)) / Math.abs(dy || 1e-6),
        ),
        X = W / 2 + dx * k,
        Y = H / 2 + dy * k;
      if (
        put.length >= 5 ||
        put.some(q => Math.abs(q[0] - X) < 130 && Math.abs(q[1] - Y) < 40) ||
        (X < 420 && Y < 200) ||
        (X < 330 && Y > H - 210)
      )
        continue;
      put.push([X, Y]);
      this.letter(c, p.name, X, Y, 16, { weight: 700 });
      const m = Math.round((km / MILE) * 2) / 2;
      this.letter(c, `${Math.floor(m) || ''}${m % 1 ? '½' : ''} ${m <= 1 ? 'mile' : 'miles'}`, X, Y + 15, 13.5, {
        style: 'italic',
      });
      const t = Math.atan2(dy, dx),
        r = 11;
      c.save();
      c.translate(
        X + Math.cos(t) * (Math.abs(Math.cos(t)) * 58 + 14),
        Y - 2 + Math.sin(t) * (Math.abs(Math.sin(t)) * 8 + 16),
      );
      c.rotate(t);
      c.beginPath();
      c.moveTo(r * 0.6, 0);
      c.lineTo(-r * 0.3, -r * 0.45);
      c.lineTo(-r * 0.3, r * 0.45);
      c.closePath();
      c.strokeStyle = 'rgba(24,17,8,.62)';
      c.lineWidth = 2.4;
      c.stroke();
      c.fillStyle = '#fbf5e4';
      c.fill();
      c.restore();
    }
    c.restore();
  }
}
