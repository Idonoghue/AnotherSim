// The place beside the paper. While a proposal lies open at the left, the map itself glides until what it is about lies
// in the part that no paper covers, and it is drawn there with the numbers it has on the sheet. Put away, the map is as
// it was. A loan or a rate has no place, and leaves the map alone.
//   const b = new Beside(cabinet)
//   b.show(root)        once a sheet is in the page: finds out how much of the window it leaves free, and goes there
//   b.leave()           the cabinet's papers are put away
//   b.visit(place)      down to the ground, with the plan drawn there. page() is a slip of paper meanwhile
//   b.back()            the sheet again. False if nobody is on a visit. surfaced(): the same, for whoever comes up to
//                       the map by themselves
//   b.near(n)           closer to one of the places, and back to all of them
//   b.drawing(o)        what plans.mjs is to draw of the paper, or null if none lies there
//   b.click(h)          a press on the map. True if that is all it does
//   b.shown             whether what is planned lies on the map while no paper is open. b.set(on) puts it on and off,
//   and
//                       the browser remembers it. What an open paper is about is drawn all the same
// On the ground, in 3D, somebody who opens a paper about the same town stays there and glides along it: that town is
// what they are looking at, and the plan can be drawn on it as well as on the map. Anything further off is shown on the
// map, which comes up as it does with M, and they are set down again on the same spot afterwards: a street in the wrong
// town beside the sheet would say nothing. No paper opens by itself, so nobody is taken anywhere they haven't asked
// for.
import { esc } from '../words.mjs';
import { colours, draw, hit, intends, planOf, points } from './plans.mjs';
import { places, rows } from './steps.mjs';
import { told } from './words.mjs';

const $ = s => document.querySelector(s),
  GROUND = [1.1, 4.4], // pixels a metre, on a visit: for a whole quarter, and for one plot
  STANDS = [1.3, 2.4], // for what stands there already: near enough to know it again, on the map and on the ground
  KEY = 'anothersim.plans';

export class Beside {
  constructor(cabinet) {
    Object.assign(this, { cabinet, paper: '', from: null, visiting: null, closer: 0, lit: 0, was: '' });
    const side = $('#side'),
      point = e => {
        const n = +(e.target.closest?.('#side .proposal [data-n]')?.dataset.n ?? 0);
        if (n !== this.lit) this.light(n);
      };
    for (const t of ['pointerover', 'focusin']) side?.addEventListener(t, point);
    side?.addEventListener('pointerleave', () => this.light(0));
    side?.addEventListener('focusout', () => this.light(0));
    this.key();
  }
  get desk() {
    return this.cabinet.desk;
  }
  get cam() {
    return this.desk.game.cam;
  }
  // What the open paper is about, in rows with numbers, or none
  get rows() {
    const { proposal: p, clip: q, alter, w } = this.cabinet;
    return p ? rows(w, p, alter) : q ? places(w, q.items) : [];
  }
  get placed() {
    return this.rows.filter(r => r.n);
  }
  // What the map goes to. An owner who gives something towards a road may have their works at the other end of the
  // country: it has its number there, and a press on its line leads to it
  get aims() {
    const L = this.placed.filter(r => (this.closer ? r.n === this.closer : r.act !== 'send'));
    return L.length ? L : this.placed;
  }

  // ---- The camera
  show(root) {
    const { game } = this.desk,
      L = this.placed,
      sheet = root.querySelector('.cab.proposal > .minute'),
      id = L.length && sheet && this.desk.sheets ? this.cabinet.at : '';
    if (this.visiting) return;
    const stage = $('#stage').getBoundingClientRect(),
      slid = root.getBoundingClientRect().top - root.offsetTop; // it is still sliding in
    this.edge = sheet ? sheet.offsetLeft + sheet.offsetWidth : 0;
    // What else lies on the map, for the labels to keep clear of
    this.papers = [...root.querySelectorAll('.cab.proposal > .beside > :not(.slips)')].map(e => {
      const b = e.getBoundingClientRect();
      return [b.left - 6, b.top - slid - stage.top - 6, b.right + 6, b.bottom - slid - stage.top + 6, 6, true];
    });
    this.desk.stir();
    if (!id) return this.leave();
    const cover = [
        Math.round(sheet.offsetLeft + sheet.offsetWidth),
        // What lies at the foot, on the right: an objection, and the way down
        Math.round(
          Math.max(
            0,
            ...[...root.querySelectorAll('.beside > *')].map(e => stage.bottom - e.getBoundingClientRect().top + slid),
          ),
        ),
      ],
      size = `${innerWidth} ${innerHeight}`,
      at = [id, ...cover, size].join();
    if (at === this.was) return;
    // The same paper again, a line longer, or without the objection that was there: nobody wants to be moved for that,
    // unless something now lies over a place that was to be seen
    const same = id === this.paper && size === this.size && !this.again;
    this.was = at;
    this.size = size;
    if (same && !(this.sees(this.cover) && !this.sees(cover))) return;
    this.cover = cover;
    if (id !== this.paper) this.closer = 0;
    this.paper = id;
    this.again = false;
    this.from ??= { ...this.cam.spot(), three: this.cam.mode === '3d' ? game.place : null };
    this.go();
  }
  // Is every place that the paper is about in sight, with so much of the window covered?
  sees([l, foot]) {
    const { cam } = this,
      { view } = this.desk.game,
      [W, H] = cam.size();
    return this.aims.every(r =>
      r.marks.every(m =>
        points(this.desk.w, m).every(p => {
          const [x, y] = cam.mode === '3d' ? view.project([p[0], p[1]]) : cam.toScreen(p[0], p[1]);
          return x > l && x < W && y > 0 && y < H - foot;
        }),
      ),
    );
  }
  // How a paper is shown: on the ground if they stand there already, or on the map
  go() {
    const { cam } = this,
      { game } = this.desk,
      L = this.aims,
      stands = L.every(r => r.marks.length && r.marks.every(m => m.stands)),
      ground =
        cam.mode === '3d' &&
        game.place === this.from?.three &&
        L.every(r => r.place === game.place && !r.marks.some(m => m.road));
    this.desk.stir();
    if (ground) {
      // All of it has to lie in the free part there as well, or the map shows it better
      const to = this.frame(L, 0.8, [0, stands ? STANDS[1] : GROUND[1]]);
      if (to.ppm >= 0.9) return cam.fly({ ...to, cover: this.cover }, 1000);
    }
    const to = this.frame(L, 0.62, [0, this.closer || stands ? STANDS[0] : null]);
    if (cam.mode === '3d') {
      cam.want.ppm = Math.max(cam.want.ppm, 1); // not as if a hand had drawn back: toMap() would stay where that was
      return this.desk.showMap(to.x, to.y, to.ppm, this.cover);
    }
    cam.fly({ ...to, cover: this.cover }, 1100);
  }
  // Where the camera has to stand for all of it to lie in the free part, with room for the labels
  frame(L, part, [least, most]) {
    const { cam } = this,
      w = this.desk.w,
      [W, H] = cam.size(),
      [l, foot] = this.cover ?? [0, 0],
      P = L.flatMap(r => r.marks.flatMap(m => points(w, m))),
      free = [W - l, H - foot],
      // A road or a whole town may fill it, but for an edge: it is large enough as it is, and the nearer the better
      wide = L.some(r => r.marks.some(m => m.road || m.around)),
      room = free.map(v => (wide ? Math.max(v * part, v - 110) : v * part)),
      // The whole town stays in sight round a single plot. Streets have to be told from the homes along them, and a
      // town is the larger the better
      large = L.some(r => r.marks.some(m => m.around || m.street || m.streets?.length)),
      top = most ?? Math.max(0.42, Math.min(large ? 1.2 : 0.9, Math.min(...free) / (large ? 500 : 780)));
    let ppm = top,
      to;
    // How the sheet lies depends on how near it is, and so does how much room a thing takes on it
    for (let i = 0; i < 4; i++) {
      const a = ((cam.lie(ppm) + 0.25) * Math.PI) / 2,
        r = [Math.cos(a), Math.sin(a)],
        f = [-r[1], r[0]],
        U = P.map(p => p[0] * r[0] + p[1] * r[1]),
        V = P.map(p => p[0] * f[0] + p[1] * f[1]),
        span = Q => Math.max(...Q) - Math.min(...Q),
        mid = Q => (Math.max(...Q) + Math.min(...Q)) / 2,
        k = Math.min(top, room[0] / (span(U) + 30), room[1] / (span(V) + 30));
      to = { x: mid(U) * r[0] + mid(V) * f[0], y: mid(U) * r[1] + mid(V) * f[1] };
      ppm = Math.max(least, k);
    }
    return { ...to, ppm };
  }
  // Whoever goes elsewhere from here is taken there, for that journey begins after this one and takes its place
  leave() {
    const { from, cam } = this;
    if (!this.paper) return;
    Object.assign(this, { paper: '', from: null, visiting: null, closer: 0, lit: 0, was: '', cover: null });
    this.desk.stir();
    cam.want.cover = [0, 0];
    if (!from) return;
    const { x, y, ppm } = from;
    if (from.three && (cam.mode !== '3d' || this.desk.game.place !== from.three))
      this.desk.go(from.three, { x, y, ppm });
    else if (!from.three && cam.mode === '3d') this.desk.showMap(x, y, ppm);
    else cam.fly({ x, y, ppm, cover: [0, 0] }, 1000);
  }

  // ---- Down to the ground, and back
  // [[text, attributes]] for the slips beside the sheet. A road leads to two towns
  get ways() {
    if (this.desk.game.noView) return [];
    const w = this.desk.w,
      towns = new Set(
        this.placed.flatMap(r => r.marks.flatMap(m => (m.road ? [w.roads[m.road].a, w.roads[m.road].b] : [r.place]))),
      );
    return [...towns]
      .filter(id => w.places[id])
      .slice(0, 4)
      .map(id => [`Visit ${w.places[id].name}`, `data-cab="visit" data-place="${esc(id)}"`]);
  }
  async visit(id) {
    const { desk, cam } = this,
      w = desk.w,
      p = w.places[id],
      c = p.centre ?? [p.at[0] + p.W / 2, p.at[1] + p.D / 2],
      // Of a road, its first furlong out of the town
      near = m => (m.road ? points(w, m).filter(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < 420) : points(w, m)),
      L = this.placed
        .filter(r => r.place === id || r.marks.some(m => m.road))
        .map(r => ({ marks: [{ poly: r.marks.flatMap(near) }] }))
        .filter(r => r.marks[0].poly.length);
    this.visiting = id;
    cam.want.cover = [0, 0];
    desk.paperwork(true);
    desk.stir();
    const cover = this.cover;
    this.cover = [0, 0];
    const to = L.length ? this.frame(L, 0.5, GROUND) : { x: c[0], y: c[1], ppm: 2.6 };
    this.cover = cover;
    this.going = true; // the way there may lead over the map
    const there = await desk.go(id, to).finally(() => (this.going = false));
    if (!there && this.visiting === id) this.back();
  }
  surfaced() {
    return !this.going && this.back();
  }
  back() {
    if (!this.visiting) return false;
    if (this.going) this.desk.stay();
    this.visiting = null;
    this.was = '';
    this.again = true;
    // The sheet comes back, and show() goes to the place beside it
    this.desk.paperwork(true);
    return true;
  }
  // What lies on the table during a visit
  slip() {
    const { proposal: p, clip: q, w } = this.cabinet,
      s = p && told(w, p.act, p.args);
    return `<div class="cab proposal away"><aside class="beside"><section class="tray" data-paper="memo:visit"><p><b>${esc(p ? s.do : `${q.items.length} small matters`)}</b></p><button type="button" class="do" data-cab="back">Back</button></section></aside></div>`;
  }
  near(n) {
    this.closer = this.closer === n ? 0 : n;
    if (this.cover) this.go();
  }

  // ---- The hand
  light(n) {
    if (n === this.lit) return;
    this.lit = n;
    for (const e of document.querySelectorAll('#side .proposal li[data-n]'))
      e.classList.toggle('lit', +e.dataset.n === n);
    this.desk.stir();
  }
  drawing(o) {
    if (this.desk.what !== 'cabinet' || !this.placed.length) return null;
    // Pointed at on the map, its line on the sheet lights up. Only when the hand comes to it: one that rests there
    // doesn't take the light from the line that the keyboard is on
    const on = +(o.hover?.plan?.match(/^n(\d+)$/)?.[1] ?? 0);
    if (on !== (this.onMap ?? 0)) this.light(on);
    this.onMap = on;
    const [l, foot] = this.visiting ? [0, 70] : this.cam.cover;
    const numbers = !!this.cabinet.clip || this.cabinet.proposal?.act === 'project'; // where the sheet has a list
    return {
      rows: this.placed,
      numbers,
      lit: this.lit,
      off: this.cabinet.clip ? this.cabinet.off : new Set(this.placed.filter(r => r.out).map(r => r.id)),
      room: [l + 8, 8, o.W - 8, o.H - foot - 8],
    };
  }
  draw(o) {
    const w = this.desk.w,
      paper = this.drawing(o),
      R = this.keyBox,
      P = this.desk.what === 'cabinet' ? (this.papers ?? []) : [];
    draw(
      { ...o, room: paper?.room ?? this.room(o), keep: paper ? [] : [...P, ...(R ? [[...R, 6]] : [])] },
      this.hidden || (!paper && !this.shown) ? null : w,
      paper,
    );
    this.told(paper, colours());
  }
  // Under the cash book, a letter or the cabinet's own sheets there is no plan to be seen, only the ends of some
  get hidden() {
    const { desk, cabinet: c } = this,
      { goods, offers } = desk.game;
    if (!desk.sheets) return false;
    return (
      !!(goods?.isOpen || offers?.isOpen) ||
      ['money', 'games'].includes(desk.what) ||
      (desk.what === 'cabinet' && !c.proposal && !c.clip)
    );
  }
  // Where labels may lie while no paper has a place of its own: not under the slips at the left, or a sheet
  room(o) {
    const { desk } = this,
      left = desk.what === 'cabinet' ? this.edge + 8 : desk.sheets && !o.three ? 336 : 8,
      side = $('#side');
    return [left, 8, (side.hidden || side.classList.contains('lying') ? o.W : side.offsetLeft) - 8, o.H - 16];
  }
  click(h) {
    const { desk } = this,
      n = h?.plan?.match(/^n(\d+)$/);
    if (this.paper && !this.visiting) {
      if (n) this.near(+n[1]);
      return true;
    }
    // On a visit one may look at what is there. Then the paper waits, and they stay where they are
    if (this.visiting) {
      if (n || !h || h.land) return true;
      this.from = null;
      return false;
    }
    if (!h?.plan || desk.what === 'build') return false;
    const i = planOf(desk.w, h.plan);
    if (i) desk.open('cabinet', i.go.replace(/^(proposal|dept):/, ''));
    return true;
  }
  // While something is being built, the hand goes through the plans to the ground under them
  over(x, y) {
    const id = this.desk.what !== 'build' && hit(x, y);
    return id && { plan: id };
  }

  // ---- The key in the corner. It says what the colours mean, and puts the plans on and off. So does a line under the
  // layers, where the rest of what lies on the map is chosen
  key() {
    try {
      this.shown = localStorage.getItem(KEY) !== 'no';
    } catch {
      this.shown = true;
    }
    const e = (this.card = document.createElement('button')),
      line = (of, text) =>
        `<span data-of="${of}"><svg viewBox="0 0 54 10" aria-hidden="true"><path d="M2 5H52"/></svg>${text}</span>`;
    Object.assign(e, { id: 'plankey', type: 'button', hidden: true });
    e.setAttribute('role', 'switch');
    e.innerHTML = `<b><i aria-hidden="true"></i>Plans</b>${line('red', 'Waits for you')}${line('violet', 'Intended')}`;
    e.onclick = () => this.set(!this.shown);
    document.body.append(e);
    (this.desk.game.switches ??= []).push({ name: 'Plans', on: () => this.shown, set: on => this.set(on) });
    this.set(this.shown);
  }
  set(on) {
    this.shown = on;
    try {
      localStorage.setItem(KEY, on ? 'yes' : 'no');
    } catch {
      // Then it holds until the page is closed
    }
    this.card.setAttribute('aria-checked', on);
    this.card.title = on ? 'Take the plans off the map' : 'Put the plans on the map';
    this.lay = '';
    this.desk.game.layers?.panel();
    this.desk.stir();
  }
  told(paper, { red, violet }) {
    const off = !this.shown,
      none = !!paper || !(off ? intends(this.desk.w).length : red || violet),
      lie = [red, violet, none, off, $('#side').hidden].join();
    if (lie === this.lay) return;
    this.lay = lie;
    this.card.hidden = none;
    for (const s of this.card.querySelectorAll('span')) s.hidden = off || !{ red, violet }[s.dataset.of];
    const b = none ? null : this.card.getBoundingClientRect(),
      s = b && $('#stage').getBoundingClientRect();
    this.keyBox = b && [b.left - 6, b.top - s.top - 6, b.right + 6, b.bottom - s.top + 6];
    // Behind the plan of an open paper the map is paler
    $('#stage').classList.toggle('plans', !!paper);
    this.desk.stir(); // the labels keep clear of it
  }
}
