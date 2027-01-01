// A town's sheet: how it is doing for work, homes, trade and services, a tab each, and where on the ground.
// town(world, place) is its html, for inspect.mjs. wire(game, side) is called once by main.mjs: it draws the charts
// when the sheet has been written, and a figure pointed at is lit on the land through game.layers; pressed, it stays
// lit.
// What a figure says is worked out in read.mjs, and how a chart looks in ../paper/playfair.mjs.
import { people } from './read.mjs';
import { tabs } from './tabs.mjs';
import { lines, bar, within } from '../paper/playfair.mjs';
import { dateAt, esc, num, count, when } from '../words.mjs';
let game = null,
  tab = 'work',
  now = null; // now: what the sheet on the desk was written from

const tag = q =>
    q.go
      ? `data-fig="${esc(q.id)}" data-go="${esc(q.go)}"`
      : q.show && q.n
        ? `data-fig="${esc(q.id)}" aria-pressed="false"`
        : '',
  el = q => (tag(q) ? 'button type="button"' : 'div'),
  end = q => (tag(q) ? 'button' : 'div');
const figure = q =>
  `<${el(q)} class="fg${q.big ? ' lead' : ''}${q.wide ? ' wide' : ''}" ${tag(q)} data-says="${esc(q.id)}"><span>${esc(q.name)}</span><b>${esc(q.value)}</b>${q.note ? `<small>${esc(q.note)}</small>` : ''}</${end(q)}>`;
const row = q =>
  `<${el(q)} class="fg hands" ${tag(q)} data-says="${esc(q.id)}"><span>${esc(q.name)}</span><canvas data-bar="${esc(q.id)}" aria-hidden="true"></canvas><b>${esc(q.value)}</b></${end(q)}>`;
export function town(w, place) {
  const P = people(w, place),
    TABS = tabs(game),
    T = (TABS[tab] ?? TABS.work).read(w, place),
    asking = !!game?.desk?.q,
    C = T.chart,
    L = C?.rows;
  now = { w, place, T };
  return `<h2>${esc(w.places[place].name)}</h2><p class="sub">${count(P.now, 'person', 'people')}${P.d == null ? '' : P.d ? `, ${P.d > 0 ? '+' : '−'}${num(Math.abs(P.d))} ${P.since}` : `, no change ${P.since}`}</p>
    <div class="figures" data-figures="${esc(place)}.${T.id}"><div class="tabs">${Object.entries(TABS)
      .map(
        ([k, { name: t }]) =>
          `<button type="button" data-figtab="${k}" data-keep="figtab-${k}" aria-pressed="${k === T.id}" class="${k === T.id ? 'on' : ''}">${t}</button>`,
      )
      .join('')}</div>
    ${figure(T.figures[0])}${!C ? '' : L.length > 1 ? `<figure class="years" role="img" aria-label="${esc(C.lines.map(l => `${l.name}: ${l.end}`).join(', '))}, month by month since ${when(L[0].t)}"><canvas></canvas><div class="chart"></div></figure>` : `<p class="none">Chart from ${when(Math.max(w.t, 0) + 2 - L.length)}</p>`}
    <div class="few">${T.figures.slice(1).map(figure).join('')}</div>${T.bars?.rows.length ? `<h3>${esc(T.bars.name)}</h3>${T.bars.rows.map(row).join('')}` : ''}
    ${asking ? '<div data-slot="place"></div>' : T.does.map(q => `<button type="button" class="go" data-does="${q.id}">${esc(q.name)}</button><p class="what">${esc(q.what)}</p>`).join('')}</div>`;
}

// What the buttons open. Each is a question with its price, or a sheet to choose on: none of them pays
const DOES = {
  relief(desk, w, place) {
    const idle = Math.max(5, Math.round(w.econ.at[place]?.idle || 0));
    desk.ask({
      act: 'relief',
      args: { place, hands: Math.min(20, idle), months: 6 },
      title: `Relief work around ${w.places[place].name}`,
      go: 'Begin',
      fields: [
        { key: 'hands', label: 'People', lo: 1, hi: Math.max(40, idle * 2), step: 1, show: num },
        { key: 'months', label: 'For', lo: 1, hi: 24, step: 1, show: v => count(v, 'month') },
      ],
    });
  },
  works: desk => sheet(desk, 'works'),
  homes: desk => sheet(desk, 'homes'),
  streets: desk => sheet(desk, 'streets'),
  offer: (desk, w, place) => desk.open('offers', 'shops:' + place),
  dues: desk => desk.press({ dataset: { press: 'dues' } }),
  roads: desk => desk.press({ dataset: { press: 'roads' } }),
};
const sheet = (desk, tab) => {
  desk.tab = tab;
  desk.kit = desk.way = null;
  desk.open('build');
};

export function wire(g, side) {
  game = g;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./figures.css', import.meta.url);
  document.head.append(css);
  let pin = null,
    over = null,
    on = '',
    put = null;
  const layers = () => game.layers,
    find = id => [...now.T.figures, ...(now.T.bars?.rows || [])].find(q => q.id === id && q.show),
    root = () => (side.hidden ? null : side.querySelector('[data-figures]'));
  const light = () => {
    const q = now && find(over || pin);
    if (q) layers().show(...q.show);
    else if (layers().lit) layers().clear();
    for (const b of side.querySelectorAll('[data-fig][aria-pressed]'))
      b.setAttribute('aria-pressed', b.dataset.fig === pin);
  };
  const mine = id => {
    if (put && layers().on === put) layers().set(null);
    put = id;
    if (id) layers().set(id);
  }; // the layer a tab has put on goes with the tab, unless the player has chosen another since
  // The sheet has been written, again or for the first time, or put away
  const settle = () => {
    const r = root(),
      key = r?.dataset.figures || '';
    if (key !== on) {
      const was = !!on;
      if (was && !key) mine(null);
      on = key;
      pin = over = null;
      if (was && layers()) light();
    }
    if (!r) return;
    draw(r);
    if (pin || over) light();
  };
  new MutationObserver(settle).observe(side, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  document.fonts?.ready.then(() => {
    const r = root();
    if (r) draw(r);
  });
  const at = e => e.target.closest?.('[data-fig]')?.dataset.fig || null,
    point = id => {
      if (id !== over) {
        over = id;
        light();
      }
    };
  side.addEventListener('pointerover', e => {
    if (on) point(at(e));
  });
  side.addEventListener('pointerleave', () => {
    if (on) point(null);
  });
  side.addEventListener('focusin', e => {
    if (on && e.target.matches(':focus-visible')) point(at(e));
  });
  side.addEventListener('focusout', () => {
    if (on) point(null);
  });
  side.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !root()) return;
    const d = b.dataset;
    if (d.figtab) {
      tab = d.figtab;
      game.desk.q = null;
      mine(tabs(game)[tab].read(game.world, now.place).layer);
      game.desk.paperwork(true);
    } else if (d.does) DOES[d.does](game.desk, game.world, now.place);
    else if (d.fig && !d.go) {
      pin = pin === d.fig ? null : d.fig;
      light();
      if (pin) reach();
    }
  });
  // Pressed, and some of it out of sight: stand back and to the side until what is lit lies clear of the sheet. A farm
  // or two far out in the fields may stay out of the picture
  function reach() {
    const {
        cam,
        view,
        layers: { now: L },
      } = game,
      S = (L?.shapes || []).map(s => s.mid);
    if (!S.length || cam.mode !== '3d' || game.place !== now.place) return;
    const wide = side.offsetLeft,
      high = innerHeight - 110;
    if (
      S.every(p => {
        const [x, y] = view.project(p);
        return x > 20 && y > 20 && x < wide && y < high;
      })
    )
      return;
    const half = i => S.map(p => p[i]).sort((a, b) => a - b)[S.length >> 1],
      m = [half(0), half(1)],
      far = p => Math.hypot(p[0] - m[0], p[1] - m[1]),
      P = S.sort((a, b) => far(a) - far(b)).slice(0, Math.ceil(S.length * 0.85)),
      ppm = cam.spot().ppm;
    // How a metre east and a metre north lie on the screen as it is turned and tilted now
    const o = view.project(m),
      e = view.project([m[0] + 10, m[1]]),
      n = view.project([m[0], m[1] + 10]),
      [a, b, c, d] = [(e[0] - o[0]) / 10, (n[0] - o[0]) / 10, (e[1] - o[1]) / 10, (n[1] - o[1]) / 10],
      on = p => [a * (p[0] - m[0]) + b * (p[1] - m[1]), c * (p[0] - m[0]) + d * (p[1] - m[1])],
      Q = P.map(on),
      X = Q.map(q => q[0]),
      Y = Q.map(q => q[1]),
      [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
    const k = Math.min(1, (wide * 0.84) / (x1 - x0 + 1), (high * 0.8) / (y1 - y0 + 1)),
      to = Math.max(0.9, ppm * k),
      f = ppm / to,
      u = (x0 + x1) / 2 + ((innerWidth - wide) / 2) * f,
      v = (y0 + y1) / 2 + ((innerHeight - high) / 2) * f,
      D = a * d - b * c;
    if (Math.abs(D) > 1e-6) cam.fly({ x: m[0] + (d * u - b * v) / D, y: m[1] + (a * v - c * u) / D, ppm: to });
  }
  // A month pointed at on the chart
  side.addEventListener('pointermove', e => {
    const f = e.target.closest?.('.years'),
      t = f && f.querySelector('.chart');
    if (!t || !f.box) {
      const o = side.querySelector('.years .chart');
      if (o?.firstChild) o.textContent = '';
      return;
    }
    const B = f.getBoundingClientRect(),
      C = now.T.chart,
      i = within(f.box, ((e.clientX - B.left) * f.offsetWidth) / B.width),
      x = f.box.x(i),
      q = C.rows[i];
    t.innerHTML = `<i style="left:${x}px;top:${f.box.T}px;height:${f.box.B - f.box.T}px"></i><b class="${x > f.offsetWidth * 0.55 ? 'l' : ''}" style="left:${x}px;top:${f.box.T + 3}px">${when(q.t, true)}: ${esc(q.v.map(C.says).join(', '))}</b>`;
  });
}
function draw(root) {
  const T = now?.T;
  if (!T) return;
  const d = Math.min(2, Math.max(1, devicePixelRatio || 1)),
    f = root.querySelector('.years');
  try {
    if (f) {
      const [w, h] = [f.clientWidth, f.clientHeight],
        rows = T.chart.rows.map(q => ({ ...q, ...dateAt(q.t) })),
        P = lines({ ...T.chart, rows, w, h, seed: now.place + T.id }, d);
      P.canvas.setAttribute('aria-hidden', 'true');
      f.querySelector('canvas').replaceWith(P.canvas);
      f.box = P.box;
    }
    const most = Math.max(...(T.bars?.rows || []).map(q => q.of || q.v), 1e-6);
    for (const c of root.querySelectorAll('canvas[data-bar]')) {
      const q = T.bars.rows.find(q => q.id === c.dataset.bar);
      bar(c, c.clientWidth, c.clientHeight, q.v / most, d, q.id);
    }
  } catch (e) {
    console.warn('Figures: ' + e.stack);
  }
}
