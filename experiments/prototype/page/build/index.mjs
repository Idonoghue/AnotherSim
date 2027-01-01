// Seeing it before paying: what a proposal would put on the ground, drawn over the picture and the map while the sheet
// asks its price.
// Streets: the plan for the spot pointed at, from the surveyor's own work on a copy. Building: every plot that would
// take it, and the building itself on the one in hand; over open ground beside a street, a new plot for it, and what
// would stay of the field.
// It never writes to the record. desk.mjs asks it for terms and prices, and main.mjs calls draw() once a time the lines
// over the picture are drawn.
import { askOf, remember } from '../../sim/acts.mjs';
import { G, hire } from '../../core/game.mjs';
import { row } from '../../core/looks.mjs';
import { initialled } from '../cabinet/words.mjs';
import { esc, pounds, count, middle, kitName, owner, when, US } from '../words.mjs';
import { acres } from '../units.mjs';
import { plotLines, street, pegs, fence, field, taken, here } from './pencil.mjs';
{
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = new URL('./build.css', import.meta.url);
  document.head.append(l);
}
// REST: milliseconds the hand has to lie still before streets are planned under it. NEAREST: metres it may drift
// meanwhile
const REST = 170,
  NEAREST = 5;
const numbers = [
    'no',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
  ],
  few = n => numbers[n] || String(n),
  stop = s => (!s || /[.?!]$/.test(s) ? s || '' : s + '.'),
  hash = s => {
    let a = 7;
    for (const c of s) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
    return Math.abs(a) % 99991;
  };
// The house that would be built there: always the same one for the same ground and kind, so that what is shown is what
// comes. plot: its id, or a plot that is only proposed
export const seedFor = (w, plot, kit) => hash(`${w.seed}/${(plot.poly ? plot : w.plots[plot]).poly[0]}/${kit}`);

export class Proposals {
  constructor(desk) {
    Object.assign(this, {
      desk,
      want: null,
      plan: null,
      spot: null,
      said: null,
      takes: new Map(),
      asking: new Set(),
      ghosts: new Map(),
      n: 0,
      wait: new Map(),
      known: '',
      stats: { plans: [] },
    });
    document.querySelector('#stage')?.addEventListener('pointermove', () => {
      if (desk.what === 'build' && !desk.q && (desk.tab === 'streets' || desk.kit || desk.way)) desk.stir();
    });
    this.slip = Object.assign(document.createElement('div'), { id: 'planned', hidden: true });
    document.body.append(this.slip);
  }
  get w() {
    return this.desk.w;
  }

  // ---- The draughtsman. He gets the world again whenever it has changed, just before he is asked something ----
  stamp() {
    const w = this.w;
    return `${(this.worlds ||= new WeakMap()).get(w) ?? (this.worlds.set(w, (this.many = (this.many || 0) + 1)), this.many)}|${w.t}|${w.log.length}`;
  }
  send(job, o) {
    if (!this.staff) {
      this.staff = hire(new URL('./work.mjs', import.meta.url));
      this.staff.onmessage = ({ data: d }) => {
        const q = this.wait.get(d.n);
        this.wait.delete(d.n);
        if (d.error) this.desk.problem(`Proposals: ${d.stack || d.error}`);
        q?.(d.error ? null : d.r);
      };
      this.staff.onerror = e => {
        this.desk.problem('Proposals: ' + (e.message || 'the worker could not start'));
        const L = [...this.wait.values()];
        this.wait.clear();
        this.staff = null;
        this.known = '';
        for (const q of L) q(null);
      };
    }
    const at = this.stamp(),
      w = this.w;
    if (this.known !== at) {
      this.known = at;
      const { seed, t, starts, time, next, places, plots, buildings, streets, fields, things, firms, roads, parties } =
        w;
      this.staff.postMessage({
        job: 'world',
        world: {
          seed,
          t,
          starts,
          time,
          next,
          places,
          plots,
          buildings,
          streets,
          fields,
          things,
          firms,
          roads,
          parties,
          log: [],
          econ: {},
        },
      });
    }
    return new Promise(yes => {
      this.wait.set(++this.n, yes);
      this.staff.postMessage({ job, n: this.n, ...o });
    });
  }

  // ---- Streets. One plan is drawn at a time, and always the latest that was asked for: so a slow answer can never
  // come after a quick one, or take its place ----
  ask(args) {
    this.want = args;
    this.pump();
  }
  right() {
    return !!this.want && this.plan?.key === JSON.stringify(askOf(this.want)) && this.plan.stamp === this.stamp();
  }
  async pump() {
    if (this.busy || !this.want || this.right()) return;
    this.busy = true;
    const args = this.want,
      key = JSON.stringify(askOf(args)),
      stamp = this.stamp(),
      t = performance.now(),
      r = await this.send('streets', { ask: askOf(args) });
    this.busy = false;
    this.stats.plans.push(Math.round(performance.now() - t));
    if (!this.want) return;
    if (r) {
      if (stamp === this.stamp()) remember(this.w, args, r);
      this.plan = { ...r, args, key, stamp };
    } else
      this.plan = {
        x: { ok: false, why: 'It could not be drawn' },
        plots: {},
        streets: {},
        fields: {},
        args,
        key,
        stamp,
      };
    this.desk.stir();
    this.desk.retell();
    this.pump();
  }
  clear() {
    this.slip.hidden = true;
    this.want = this.plan = this.said = this.spot = null;
    clearTimeout(this.rest);
  }
  // The terms for the sheet: the last ones stand, greyed, while a new plan is drawn
  quote(args) {
    if (!this.right() || JSON.stringify(askOf(args)) !== this.plan.key) {
      this.ask({ ...args });
      return { ...this.said, ok: false, pending: true };
    }
    return (this.said = this.desk.quote('layOut', { ...args, shown: this.plan.x.drawing }));
  }
  // The hand over open ground, before a spot is chosen: a plan for where it rests. what: { homes, few } or { kit }
  hovering(at, what) {
    if (!at) {
      clearTimeout(this.rest);
      this.spot = null;
      this.want = this.plan = null;
      return;
    }
    const p = at.slice(0, 2).map(v => Math.round(v * 10) / 10);
    if (this.spot && Math.hypot(p[0] - this.spot[0], p[1] - this.spot[1]) < NEAREST) return;
    this.spot = p;
    clearTimeout(this.rest);
    const place = this.placeAt(p);
    this.far = !place;
    if (!place) {
      this.want = this.plan = null;
      return;
    }
    this.rest = setTimeout(() => {
      if (this.spot === p && !this.desk.q) this.ask({ place, ...what, near: p, since: this.w.t });
    }, REST);
  }
  placeAt([x, y]) {
    const L = Object.values(this.w.places).filter(
      p => x > p.at[0] && y > p.at[1] && x < p.at[0] + p.W && y < p.at[1] + p.D,
    );
    return (L.find(p => p.id === this.desk.here) || L[0])?.id || null;
  }

  // ---- Buildings ----
  // What a kind of building asks of a plot, for every empty one of ours at once. null while the answer is on its way
  fits(kit, ids) {
    const miss = ids.filter(id => !this.takes.has(kit + id) && !this.asking.has(kit + id));
    if (miss.length) {
      for (const id of miss) this.asking.add(kit + id);
      this.send('fit', { kit, plots: miss }).then(L => {
        for (const id of miss) this.asking.delete(kit + id);
        for (const [id, f] of L || miss.map(id => [id, null])) this.takes.set(kit + id, f);
        this.desk.stir();
        this.desk.paperwork();
      });
    }
    return ids.filter(id => this.takes.get(kit + id));
  }
  take(plot) {
    return this.takes.get(this.desk.model() + plot);
  }
  empties(place) {
    const w = this.w;
    return Object.values(w.plots).filter(
      p => p.gone == null && !p.building && !p.far && p.use !== 'open' && (!place || p.place === place),
    );
  }
  // What would stand there, as the record would have it on the day it is finished
  // own: the plot itself and the ground the building takes on it, where it is only proposed
  record(plot, own) {
    const { desk, w } = this,
      f = own ? own.take : this.take(plot),
      kit = desk.model();
    if (!f) return null;
    return {
      kit,
      seed:
        desk.q?.args.plot === plot
          ? desk.q.args.seed
          : seedFor(w, own?.plot || plot, desk.way ? G.trades[desk.way].kit : kit),
      homes: f.homes,
      ...(desk.way ? { way: desk.way } : {}),
      use: desk.way ? 'works' : { shop: 'shop', inn: 'inn', church: 'civic', school: 'civic' }[kit] || 'home',
      ...row(own ? { ...w, plots: { ...w.plots, [plot]: own.plot } } : w, plot, kit),
      state: { empty: f.homes ? 0.1 : 0, settled: 0 },
    };
  }
  ghost(plot, eye, own) {
    const b = this.record(plot, own);
    if (!b) return null;
    const id = plot + JSON.stringify(b) + (own ? own.plot.poly[0] : ''),
      had = this.ghosts.get(id),
      view = [eye.basis.fwd, eye.basis.up].flat(),
      same =
        had?.img &&
        had.view.every((v, i) => Math.abs(v - view[i]) < 0.002) &&
        Math.abs(Math.log(had.asked / eye.k)) < 0.02;
    if (!same && !this.sketching) {
      this.sketching = true;
      this.send('ghost', { plot, b, basis: eye.basis, k: eye.k, ...(own ? { own: own.plot } : {}) }).then(r => {
        this.sketching = false;
        if (!r) {
          this.ghosts.set(id, { none: true, view, asked: eye.k });
          return;
        }
        had?.img?.close?.();
        this.ghosts.delete(id);
        this.ghosts.set(id, { ...r, view, asked: eye.k });
        while (this.ghosts.size > 12) {
          const [k, g] = this.ghosts.entries().next().value;
          g.img?.close?.();
          this.ghosts.delete(k);
        }
        this.desk.stir();
      });
    }
    // turned too far, it would stand askew: its outline on the ground does until the next drawing comes
    return had?.img && had.view.every((v, i) => Math.abs(v - view[i]) < 0.09) ? had : null;
  }
  // A few words beside the pointer
  tip(id) {
    const { desk, w } = this,
      p = w.plots[id];
    if (desk.what !== 'build' || !p) return '';
    if (desk.tab === 'streets') return '';
    if (!desk.model()) return '';
    if (p.owner !== US && p.lease?.to !== US) return `Belongs to ${owner(w, p.owner)}`;
    if (p.rough) return 'The street is not finished';
    const f = this.take(id);
    if (f === undefined) return '';
    if (!f) return 'Too small';
    if (desk.way) return 'Room enough';
    const q = desk.quote('build', { plot: id, kit: desk.kit });
    return `${kitName(desk.kit, f.homes)}${q.cost ? ', ' + pounds(q.cost) : ''}`;
  }

  // ---- On the sheet ----
  terms(t) {
    if (t.pending && !t.say) return '<p class="sub">Surveying</p>';
    const cash = this.w.parties[US].cash;
    if (!t.say) return `<p class="bad">${esc(stop(t.why))}</p>`;
    // the whole sum first, and then how it is paid, so that the parts come to the whole
    const n = Math.round(t.months - (t.begins || 0)),
      at = this.w.t,
      rest = t.cost - t.now,
      over = `over ${few(n)} month${n > 1 ? 's' : ''}`,
      each = `about ${pounds(t['a month'])} a month`;
    return `<div class="proposal${t.pending ? ' pending' : ''}"><p>${esc(stop(t.say))}</p>${t.note ? `<p>${esc(stop(t.note))}</p>` : ''}${t.taken ? `<p>${esc(stop(t.taken))}</p>` : ''}<p class="bill"><b>${pounds(t.cost)}</b>${n && t.now > 0.5 ? `: ${pounds(t.now)} now, then ${n > 1 ? `${each} for ${few(n)} months` : `${pounds(rest)} within the month`}` : !n ? ', paid at once' : n > 1 ? ` ${over}, ${each}` : ' within the month'}.${perhaps(t)}${cash < t.cost ? ` We have ${pounds(cash)}.` : ''}</p>${t.months ? `<p>${t.begins ? `${waits(t)} ${when(at + t.begins)}. ` : ''}Done ${when(at + t.months)}.</p>` : ''}${this.desk.q?.args.way ? hands(t.needs) : ''}${this.hidden() ? '<button class="go" data-press="frame">See all of it</button>' : ''}</div>`;
  }

  // ---- On the ground ----
  // o: { c, at, three, here, hover, hoverAt, W, H }: at([x, y, z?]) gives the point of the screen
  draw(o) {
    const { desk, w } = this;
    this.slip.hidden = true;
    if (desk.what !== 'build') return;
    const eye = this.eye(o);
    if (desk.tab === 'streets') {
      if (!desk.q) this.hovering(this.point(o), { homes: this.homes || 16, few: true });
      const p = this.plan,
        near = desk.q ? desk.near : this.spot;
      if (p?.x.ok) this.streets(o, eye, p, !desk.q);
      if (near) here(o, eye, near);
      return;
    }
    if (desk.tab === 'roads') return;
    const model = desk.model(),
      bare = model && !desk.q && !o.hover?.plot && !o.hover?.building;
    if (model && !desk.q) this.hovering(bare ? this.point(o) : null, { kit: model });
    const mine = new Set(desk.free(o.here).map(p => p.id)),
      good = model ? new Set(this.fits(model, [...mine])) : mine,
      shown = new Map(),
      over = o.hover?.plot,
      held = desk.plot;
    for (const p of this.empties(o.here)) {
      const kind = good.has(p.id) ? (model ? 'fits' : 'free') : 'other';
      if (fence(o, p.poly, kind === 'fits' && (p.id === held || p.id === over) ? 'held' : kind)) shown.set(p.id, kind);
    }
    pegs(
      o,
      eye,
      [...shown].filter(([, k]) => k !== 'other').flatMap(([id]) => w.plots[id].poly),
    );
    if (!model) return;
    // where on the plot it would stand
    for (const [id, k] of shown) if (k === 'fits' && id !== over && id !== held) plotLines(o, this.take(id).Q, 1, true);
    for (const id of new Set([held, over]))
      if (id && good.has(id)) {
        const g = this.ghost(id, eye);
        if (g) this.stand(o, eye, g, w.plots[id].floor, id === held || !held ? 1 : 0.7);
        else plotLines(o, this.take(id).Q, 1);
      }
    // A new plot for it, where the hand is or was put
    if (bare && this.spot && this.far) return this.beside(o, 'Too far from any place');
    const p = this.plan;
    if (!p?.args.kit || !(bare || desk.q?.act === 'layOut')) return;
    if (p.x.ok) {
      this.streets(o, eye, p, !desk.q);
      const id = p.x.plots[0],
        own = { plot: p.plots[id], take: p.x.each[0] },
        g = this.ghost(id, eye, own);
      if (g) this.stand(o, eye, g, own.plot.floor, desk.q ? 1 : 0.8);
      else plotLines(o, own.take.Q, 1);
    }
    if (desk.q) here(o, eye, desk.near);
    else if (this.right())
      this.beside(
        o,
        p.x.ok
          ? (t => (t.ok ? `${pounds(t.cost)} for the ground` : t.why))(
              desk.quote('layOut', { ...p.args, shown: p.x.drawing }),
            )
          : p.x.why,
      );
  }
  stand(o, eye, g, floor, strong) {
    const s = eye.k / g.k,
      [x, y] = o.at([...g.at, floor]),
      c = o.c;
    c.imageSmoothingQuality = 'high';
    c.globalAlpha = strong;
    c.drawImage(g.img, x + g.x * s, y + g.y * s, g.w * s, g.h * s);
    c.globalAlpha = 1;
  }
  // A few words where the hand is, over ground that is nobody's plot
  beside(o, text) {
    if (!o.hoverAt || !text) return;
    const s = this.slip,
      y = document.querySelector('#stage').getBoundingClientRect().top;
    s.textContent = text;
    s.hidden = false;
    s.style.left = Math.max(8, Math.min(this.room().x1 - s.offsetWidth, o.hoverAt[0])) + 'px';
    s.style.top = Math.min(innerHeight - s.offsetHeight - 24, o.hoverAt[1] + y) + 'px';
  }
  streets(o, eye, p, loose) {
    const { c } = o;
    c.save();
    if (loose) c.globalAlpha = 0.75;
    for (const id of p.x.fields) taken(o, p.fields[id].poly);
    for (const id of p.x.left) field(o, p.fields[id].poly, acres(p.fields[id].ha));
    for (const s of Object.values(p.streets)) street(o, s.pts, s.w / 2 + (s.walk || 0));
    const L = p.x.plots.map(id => p.plots[id].poly);
    L.forEach((q, i) => {
      fence(o, q, 'new');
      const e = p.x.each[i];
      if (e.homes > 1) plotLines(o, e.Q, e.homes);
    });
    c.restore();
    pegs(o, eye, L.flat());
  }
  // Is any of the plan off the screen, or under the sheet? And the camera to where all of it lies in the open
  room() {
    const el = document.querySelector('#stage'),
      W = el.clientWidth,
      H = el.clientHeight,
      side = document.querySelector('#side');
    return { W, H, x0: 24, x1: (side.hidden ? W : side.getBoundingClientRect().left) - 24, y0: 64, y1: H - 110 };
  }
  corners() {
    const p = this.plan;
    return this.desk.q?.act === 'layOut' && p?.x.ok
      ? [
          ...p.x.plots.flatMap(id => p.plots[id].poly),
          ...Object.values(p.streets).flatMap(s => s.pts.map(q => q.slice(0, 2))),
        ]
      : [];
  }
  spread(L) {
    const { game } = this.desk,
      S = L.map(q => (game.cam.mode === '3d' ? game.view.project(q) : game.cam.toScreen(...q))),
      X = S.map(q => q[0]),
      Y = S.map(q => q[1]);
    return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
  }
  hidden() {
    const L = this.corners();
    if (!L.length) return false;
    const r = this.room(),
      b = this.spread(L);
    return b[0] < r.x0 || b[1] < r.y0 || b[2] > r.x1 || b[3] > r.y1;
  }
  frame() {
    const L = this.corners(),
      { cam, view } = this.desk.game;
    if (!L.length) return;
    const r = this.room(),
      b = this.spread(L),
      at = cam.spot(),
      three = cam.mode === '3d',
      k = Math.max(
        three ? 0.9 : cam.fit(),
        Math.min(
          three ? 6 : 1.4,
          at.ppm * 0.9 * Math.min((r.x1 - r.x0) / (b[2] - b[0]), (r.y1 - r.y0) / (b[3] - b[1])),
        ),
      ); // how far the plan's middle is from the middle of the screen now, less how far it ought to be then
    const dx = ((b[0] + b[2]) / 2 - r.W / 2) / at.ppm - ((r.x0 + r.x1) / 2 - r.W / 2) / k,
      dy = ((b[1] + b[3]) / 2 - r.H / 2) / at.ppm - ((r.y0 + r.y1) / 2 - r.H / 2) / k;
    if (!three) return cam.fly({ x: at.x + dx, y: at.y - dy, ppm: k });
    const { right: u, fwd } = view.basis(),
      v = dy / Math.abs(fwd[2]);
    cam.fly({ x: at.x + u[0] * dx + u[1] * v, y: at.y + u[1] * dx - u[0] * v, ppm: k });
  }
  eye(o) {
    const g = this.desk.game;
    return o.three
      ? { basis: g.view.basis(), k: g.view.cam.ppm }
      : { basis: { fwd: [0, 0, -1], right: [1, 0, 0], up: [0, 1, 0] }, k: g.cam.ppm };
  }
  point(o) {
    if (!o.hoverAt) return null;
    if (!o.three) return this.desk.game.cam.ppm > 0.3 ? this.desk.game.cam.toFlat(...o.hoverAt) : null;
    const h = o.hover;
    return (
      h &&
      (h.land ||
        h.at ||
        (h.plot || h.building ? middle(this.w.plots[h.plot || this.w.buildings[h.building].plot]) : null))
    );
  }
}
// Whoever reckoned it isn't sure: what it may come to, and whose word that is
const SURE = 0.05; // out by less than that isn't worth a word
const perhaps = t => {
  const { more = 0, by } = t.reckoned ?? {};
  return more < SURE
    ? ''
    : ` <i class="perhaps">Perhaps ${pounds(tidy(t.cost * (1 + more)))}${by ? `, says ${esc(initialled(by))}` : ''}.</i>`;
};
const tidy = x => (x > 2000 ? Math.round(x / 50) * 50 : x > 200 ? Math.round(x / 10) * 10 : Math.round(x));
// Why nobody begins at once. The quote has it in a sentence (works() in sim/acts.mjs)
const waits = t =>
  /papers will not be ready/.test(t.why)
    ? 'The papers are ready in'
    : /Works has as much in hand/.test(t.why)
      ? 'Works is full until'
      : 'No builders until';
const hands = L => {
  const m = (L || []).filter(n => /^hands|a month$/.test(n.what));
  return m.length
    ? `<p class="sub">At full work: ${esc(m.map(n => (n.what.startsWith('hands') ? count(n.n, 'hand') : `${n.n < 10 ? +n.n.toFixed(1) : Math.round(n.n)} ${n.what}`)).join(', '))}.</p>`
    : '';
};
