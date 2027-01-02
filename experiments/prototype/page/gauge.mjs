// How fast the game runs here, for whoever builds it. The key left of 1 (`) opens and closes it, and ?dev=1 opens it at
// the start. It is only fetched then, and measures only while it is open. It is a tool and no part of the game's desk,
// so
// it looks like one.
//   const g = new Gauge(game);  g.toggle()
//   g.card(f)                 does f, with the graphics card's own clock round it, and gives back what f gives
//   g.frame(gap, spent)       once a frame: milliseconds since the last one, and what this one was busy with
//   g.report()                everything it knows, as Copy puts it on the clipboard: to set two machines side by side
// A frame that comes late was held up by the one before it, so each gap is put down to what was done before the gap.
import { totals } from '../record.mjs';

const KEEP = 18000, // frames, five minutes of them
  SHOWN = 300, // in the picture of the last frames
  SLOW = [25, 50], // milliseconds: a beat missed at 60 a second, and a stutter anybody sees
  SCALES = [0, 1, 0.75, 0.5];
const r1 = v => (v == null || Number.isNaN(v) ? '-' : v.toFixed(1)),
  whole = v => Math.round(v).toLocaleString('en-GB'),
  at = (L, p) => (L.length ? L[Math.min(L.length - 1, Math.floor(L.length * p))] : NaN),
  sorted = L => Float64Array.from(L).sort();

const CSS = `
#gauge { position: fixed; z-index: 90; right: 8px; top: 8px; width: 316px; box-sizing: border-box; padding: 8px 8px 6px;
  background: rgba(16, 18, 20, .9); color: #d9dee2; font: 11px/1.5 ui-monospace, Menlo, Consolas, monospace; border-radius: 4px; }
#gauge[hidden] { display: none; }
#gauge canvas { display: block; width: 300px; height: 60px; margin: 4px 0; background: #0c0e0f; }
#gauge table { width: 100%; border-collapse: collapse; }
#gauge td { padding: 0; vertical-align: top; }
#gauge td:first-child { color: #93a0a8; white-space: nowrap; padding-right: 10px; }
#gauge .top { cursor: move; touch-action: none; user-select: none; }
#gauge b { font: inherit; font-size: 20px; line-height: 1.2; color: #fff; }
#gauge button { font: inherit; color: inherit; background: #2b3135; border: 0; border-radius: 3px; padding: 2px 7px; margin: 4px 4px 0 0; cursor: pointer; }
#gauge button[aria-pressed=true] { background: #2f6f92; color: #fff; }
#gauge button:focus-visible { outline: 2px solid #8cc4e0; }`;

export class Gauge {
  constructor(game) {
    Object.assign(this, { game, on: false, drawn: 0, written: 0, asked: [], before: {} });
    this.reset();
    const css = document.createElement('style'),
      box = (this.box = document.createElement('section'));
    css.textContent = CSS;
    document.head.append(css);
    Object.assign(box, { id: 'gauge', hidden: true });
    box.setAttribute('aria-label', 'Frame times');
    box.innerHTML = `<div class="top"></div><canvas width="600" height="120" aria-hidden="true"></canvas><table></table><div>${SCALES.map(s => `<button type="button" data-scale="${s}">${s ? s * 100 + '%' : 'Auto'}</button>`).join('')}</div><div><button type="button" data-do="reset">Start again</button><button type="button" data-do="copy">Copy</button></div>`;
    // By its top it can be drawn to where it isn't in the way
    const top = box.firstChild;
    top.addEventListener('pointerdown', e => {
      const b = box.getBoundingClientRect();
      this.grip = [e.clientX - b.left, e.clientY - b.top];
      top.setPointerCapture(e.pointerId);
    });
    top.addEventListener('pointermove', e => {
      if (!top.hasPointerCapture(e.pointerId)) return;
      const [x, y] = [e.clientX - this.grip[0], e.clientY - this.grip[1]],
        in_ = (v, most) => Math.max(0, Math.min(most, v)) + 'px';
      box.style.left = in_(x, innerWidth - box.offsetWidth);
      box.style.top = in_(y, innerHeight - 40);
    });
    for (const t of ['click', 'pointerdown', 'wheel']) box.addEventListener(t, e => e.stopPropagation());
    box.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      b.blur(); // the keys belong to the game
      if (b.dataset.scale !== undefined) {
        this.forced = +b.dataset.scale;
        this.reset();
      } else if (b.dataset.do === 'reset') this.reset();
      else
        navigator.clipboard.writeText(JSON.stringify(this.report(), null, 1)).then(
          () => (b.textContent = 'Copied'),
          () => (b.textContent = 'Not allowed'),
        );
      setTimeout(() => (box.querySelector('[data-do=copy]').textContent = 'Copy'), 1500);
      this.write();
    });
    document.body.append(box);
  }
  reset() {
    Object.assign(this, { gaps: [], busy: [], cards: [], since: performance.now(), frames: 0 });
  }
  toggle() {
    this.on = !this.on;
    this.box.hidden = !this.on;
    this.reset();
    if (this.on && this.game.ready) this.write();
  }

  // ---- Measuring
  card(f) {
    const gl = this.game.view?.gpu?.gl;
    this.clock ??= gl?.getExtension('EXT_disjoint_timer_query_webgl2') ?? false;
    for (const q of this.asked.splice(0)) {
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
        this.asked.push(q);
        continue;
      }
      const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(q);
      if (!gl.getParameter(this.clock.GPU_DISJOINT_EXT) && ms > 0) this.cards.push(ms);
      if (this.cards.length > KEEP) this.cards.shift();
    }
    // Not one for every frame: where the answers are slow to come they would pile up
    const q = this.clock && this.asked.length < 8 ? gl.createQuery() : null;
    if (!q) return this.count(f());
    gl.beginQuery(this.clock.TIME_ELAPSED_EXT, q);
    try {
      return this.count(f());
    } finally {
      gl.endQuery(this.clock.TIME_ELAPSED_EXT);
      this.asked.push(q);
    }
  }
  count(drew) {
    if (drew) this.frames++;
    return drew;
  }
  frame(gap, spent) {
    const was = this.before;
    this.before = spent;
    const { view } = this.game;
    if (view && this.forced !== undefined) {
      view.scale = this.forced;
      this.forced = undefined;
    }
    // Before there is a game it is only loading. And a second without a frame is a window that nobody looked at
    if (!this.game.ready || gap > 1000 || document.hidden) return;
    this.gaps.push(gap);
    this.busy.push(was);
    if (this.gaps.length > KEEP) for (const L of [this.gaps, this.busy]) L.shift();
    const now = performance.now();
    if (now - this.drawn > 60) {
      this.drawn = now;
      this.draw();
    }
    if (now - this.written > 400) this.write();
  }

  // ---- What it says
  report() {
    const { game } = this,
      { view, world: w } = game,
      s = view?.stats ?? {},
      G = sorted(this.gaps),
      C = sorted(this.cards),
      P = sorted(this.busy.map(b => b.picture).filter(v => v != null)),
      gl = view?.gpu?.gl,
      name = gl?.getExtension('WEBGL_debug_renderer_info'),
      n = totals(w),
      secs = this.gaps.reduce((a, b) => a + b, 0) / 1000;
    return {
      seconds: +secs.toFixed(1),
      frames: {
        'a second': +(G.length / secs).toFixed(1),
        median: +r1(at(G, 0.5)),
        '95 in 100 under': +r1(at(G, 0.95)),
        '99 in 100 under': +r1(at(G, 0.99)),
        worst: +r1(G.at(-1)),
        ...Object.fromEntries(SLOW.map(v => [`over ${v} ms`, G.filter(g => g > v).length])),
      },
      'drawn a second': +(this.frames / secs).toFixed(1),
      'card, ms': C.length ? { median: +r1(at(C, 0.5)), '95 in 100 under': +r1(at(C, 0.95)) } : null,
      'picture in script, ms': P.length ? { median: +r1(at(P, 0.5)), '95 in 100 under': +r1(at(P, 0.95)) } : null,
      'last month, ms': game.monthMs ? Math.round(game.monthMs) : null,
      picture: {
        mode: game.cam.mode,
        place: view?.here ?? null,
        ppm: +game.cam.ppm?.toFixed(2),
        scale: view?.scale ?? null,
        size: s.size,
        triangles: s.tris,
        buildings: s.buildings,
        'on the card, MB': s.bytes ? Math.round(s.bytes / 1048576) : null,
        kept: !!view?.stage?.keep,
      },
      'script memory, MB': performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
      region: {
        name: w.name ?? null,
        people: n.people,
        buildings: Object.keys(w.buildings).length,
        places: Object.keys(w.places).length,
        month: w.t,
        speed: game.speed,
      },
      machine: {
        card: name ? gl.getParameter(name.UNMASKED_RENDERER_WEBGL) : null,
        window: [innerWidth, innerHeight],
        'pixel ratio': devicePixelRatio,
        cores: navigator.hardwareConcurrency,
        browser: navigator.userAgent.match(/(Firefox|Edg|Chrome|Version)\/[\d.]+/)?.[0] ?? null,
      },
      // The worst frames that the page has kept, and what each was busy with
      slowest: [...game.long].sort((a, b) => b.gap - a.gap).slice(0, 8),
    };
  }
  write() {
    this.written = performance.now();
    const q = this.report(),
      // The last second, as the eye has it
      last = [];
    for (let i = this.gaps.length - 1, t = 0; i >= 0 && t < 1000; i--) t += last[last.push(this.gaps[i]) - 1];
    const fps = last.length ? (1000 * last.length) / last.reduce((a, b) => a + b, 0) : 0,
      f = q.frames,
      p = q.picture,
      card = q['card, ms'],
      script = q['picture in script, ms'],
      rows = [
        ['Frame', `${r1(f.median)} ms, 99 in 100 under ${r1(f['99 in 100 under'])}`],
        ['Worst', `${r1(f.worst)} ms in ${whole(q.seconds)} s`],
        ['Late', SLOW.map(v => `${f[`over ${v} ms`]} over ${v} ms`).join(', ')],
        ['Graphics card', card ? `${r1(card.median)} ms, 95 in 100 under ${r1(card['95 in 100 under'])}` : 'not told'],
        ['Script', script ? `${r1(script.median)} ms, 95 in 100 under ${r1(script['95 in 100 under'])}` : '-'],
        ['Month', q['last month, ms'] == null ? '-' : `${q['last month, ms']} ms`],
        ['Drawn at', p.size && p.mode === '3d' ? `${p.size.join(' x ')} (${Math.round(p.scale * 100)}%)` : 'map'],
        [
          'In the picture',
          p.triangles ? `${(p.triangles / 1e6).toFixed(2)} M triangles, ${p.buildings} buildings` : '-',
        ],
        [
          'Memory',
          [
            p['on the card, MB'] && `card ${whole(p['on the card, MB'])} MB`,
            q['script memory, MB'] && `script ${whole(q['script memory, MB'])} MB`,
          ]
            .filter(Boolean)
            .join(', ') || '-',
        ],
        ['Region', `${whole(q.region.people)} people, ${whole(q.region.buildings)} buildings`],
      ];
    this.box.querySelector('.top').innerHTML =
      `<b>${Math.round(fps)}</b> frames a second, ${Math.round(q['drawn a second'])} drawn`;
    this.box.querySelector('table').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
    const forced = this.forced ?? (SCALES.includes(this.set) ? this.set : 0);
    this.set = forced;
    for (const b of this.box.querySelectorAll('[data-scale]'))
      b.setAttribute('aria-pressed', +b.dataset.scale === forced);
  }
  // The last frames, one line each: the lower part is what the page itself was busy with
  draw() {
    const c = this.box.querySelector('canvas'),
      x = c.getContext('2d'),
      { width: W, height: H } = c,
      Y = ms => H - Math.min(1, ms / 60) * H,
      G = this.gaps.slice(-SHOWN),
      B = this.busy.slice(-SHOWN),
      k = W / SHOWN;
    x.clearRect(0, 0, W, H);
    G.forEach((g, i) => {
      const at = W - (G.length - i) * k,
        own = Object.values(B[i]).reduce((a, b) => a + b, 0);
      x.fillStyle = g > SLOW[1] ? '#e2583e' : g > SLOW[0] ? '#e0a63a' : '#4f7f5f';
      x.fillRect(at, Y(g), k, H);
      x.fillStyle = 'rgba(255, 255, 255, .45)';
      x.fillRect(at, Y(own), k, H);
    });
    x.fillStyle = 'rgba(255, 255, 255, .35)';
    x.font = '18px ui-monospace, Menlo, monospace';
    for (const ms of [1000 / 60, 1000 / 30]) {
      x.fillRect(0, Y(ms), W, 1);
      x.fillText(Math.round(1000 / ms), 4, Y(ms) - 4);
    }
  }
}
