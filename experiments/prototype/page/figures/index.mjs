// A town's sheet: how it is doing for work, homes, trade and services, a tab each, and where on the ground.
// town(world, place) is its html, for inspect.mjs. wire(game, side) is called once by main.mjs: it draws the charts when the sheet has been written, and a figure pointed at is lit on the land through game.layers; pressed, it stays lit.
// What a figure says is worked out in read.mjs, and how a chart looks in ../paper/playfair.mjs.
import { TABS, people } from './read.mjs'; import { lines, bar, within } from '../paper/playfair.mjs'; import { esc, num, count, when } from '../words.mjs';
let game = null, tab = 'work', now = null; // now: what the sheet on the desk was written from

const tag = q => q.go ? `data-fig="${esc(q.id)}" data-go="${esc(q.go)}"` : q.show && q.n ? `data-fig="${esc(q.id)}" aria-pressed="false"` : '', el = q => tag(q) ? 'button type="button"' : 'div', end = q => tag(q) ? 'button' : 'div';
const figure = q => `<${el(q)} class="fg${q.big ? ' lead' : ''}${q.wide ? ' wide' : ''}" ${tag(q)} data-says="${esc(q.id)}"><span>${esc(q.name)}</span><b>${esc(q.value)}</b>${q.note ? `<small>${esc(q.note)}</small>` : ''}</${end(q)}>`;
const row = q => `<${el(q)} class="fg hands" ${tag(q)} data-says="${esc(q.id)}"><span>${esc(q.name)}</span><canvas data-bar="${esc(q.id)}" aria-hidden="true"></canvas><b>${esc(q.value)}</b></${end(q)}>`;
export function town(w, place) {
  const P = people(w, place), T = TABS[tab](w, place), asking = !!game?.desk?.q, C = T.chart, L = C.rows; now = { w, place, T };
  return `<h2>${esc(w.places[place].name)}</h2><p class="sub">${count(P.now, 'person', 'people')}${P.d == null ? '' : P.d ? `, ${P.d > 0 ? '+' : '−'}${num(Math.abs(P.d))} ${P.since}` : `, no change ${P.since}`}</p>
    <div class="figures" data-figures="${esc(place)}.${T.id}"><div class="tabs">${Object.entries({ work: 'Work', homes: 'Homes', trade: 'Trade', services: 'Services' }).map(([k, t]) => `<button type="button" data-figtab="${k}" data-keep="figtab-${k}" aria-pressed="${k === T.id}" class="${k === T.id ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${figure(T.figures[0])}${L.length > 1 ? `<figure class="years" role="img" aria-label="${esc(C.lines.map(l => `${l.name}: ${l.end}`).join(', '))}, month by month since ${when(L[0].t)}"><canvas></canvas><div class="chart"></div></figure>` : `<p class="none">Chart from ${when(Math.max(w.t, 0) + 2 - L.length)}</p>`}
    <div class="few">${T.figures.slice(1).map(figure).join('')}</div>${T.bars?.rows.length ? `<h3>${esc(T.bars.name)}</h3>${T.bars.rows.map(row).join('')}` : ''}
    ${asking ? '<div data-slot="place"></div>' : T.does.map(q => `<button type="button" class="go" data-does="${q.id}">${esc(q.name)}</button><p class="what">${esc(q.what)}</p>`).join('')}</div>`;
}

// What the buttons open. Each is a question with its price, or a sheet to choose on: none of them pays
const DOES = {
  relief(desk, w, place) { const idle = Math.max(5, Math.round(w.econ.at[place]?.idle || 0)); desk.ask({ act: 'relief', args: { place, hands: Math.min(20, idle), months: 6 }, title: `Relief work around ${w.places[place].name}`, go: 'Begin', fields: [{ key: 'hands', label: 'People', lo: 1, hi: Math.max(40, idle * 2), step: 1, show: num }, { key: 'months', label: 'For', lo: 1, hi: 24, step: 1, show: v => count(v, 'month') }] }); },
  works: desk => sheet(desk, 'works'), homes: desk => sheet(desk, 'homes'), streets: desk => sheet(desk, 'streets'), offer: (desk, w, place) => desk.open('offers', 'shops:' + place), dues: desk => desk.press({ dataset: { press: 'dues' } }), roads: desk => desk.press({ dataset: { press: 'roads' } }),
};
const sheet = (desk, tab) => { desk.tab = tab; desk.kit = desk.way = null; desk.open('build'); };

export function wire(g, side) {
  game = g; const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('./figures.css', import.meta.url); document.head.append(css);
  let pin = null, over = null, on = '', put = null; const layers = () => game.layers, find = id => [...now.T.figures, ...(now.T.bars?.rows || [])].find(q => q.id === id && q.show), root = () => side.hidden ? null : side.querySelector('[data-figures]');
  const light = () => { const q = now && find(over || pin); if (q) layers().show(...q.show); else if (layers().lit) layers().clear(); for (const b of side.querySelectorAll('[data-fig][aria-pressed]')) b.setAttribute('aria-pressed', b.dataset.fig === pin); };
  const mine = id => { if (put && layers().on === put) layers().set(null); put = id; if (id) layers().set(id); }; // the layer a tab has put on goes with the tab, unless the player has chosen another since
  // The sheet has been written, again or for the first time, or put away
  const settle = () => { const r = root(), key = r?.dataset.figures || ''; if (key !== on) { const was = !!on; if (was && put && key.split('.')[0] !== on.split('.')[0]) mine(null); on = key; pin = over = null; if (was && layers()) light(); } if (!r) return; draw(r); if (pin || over) light(); };
  new MutationObserver(settle).observe(side, { childList: true, attributes: true, attributeFilter: ['hidden'] }); document.fonts?.ready.then(() => { const r = root(); if (r) draw(r); });
  const at = e => e.target.closest?.('[data-fig]')?.dataset.fig || null, point = id => { if (id !== over) { over = id; light(); } };
  side.addEventListener('pointerover', e => { if (on) point(at(e)); }); side.addEventListener('pointerleave', () => { if (on) point(null); }); side.addEventListener('focusin', e => { if (on && e.target.matches(':focus-visible')) point(at(e)); }); side.addEventListener('focusout', () => { if (on) point(null); });
  side.addEventListener('click', e => { const b = e.target.closest('button'); if (!on || !b) return; const d = b.dataset; if (d.figtab) { tab = d.figtab; game.desk.q = null; mine(TABS[tab](game.world, now.place).layer); game.desk.paperwork(true); } else if (d.does) DOES[d.does](game.desk, game.world, now.place); else if (d.fig && !d.go) { pin = pin === d.fig ? null : d.fig; light(); if (pin) reach(); } });
  // Pressed, and some of it out of sight: stand back far enough to see it all
  function reach() {
    const { cam, layers: { now: L } } = game, S = L?.shapes || []; if (!S.length || cam.mode !== '3d' || game.place !== now.place) return; const X = S.map(s => s.mid[0]), Y = S.map(s => s.mid[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y), wide = side.offsetLeft, seen = S.every(s => { const [x, y] = game.view.project(s.mid); return x > 20 && y > 20 && x < wide && y < innerHeight - 110; });
    if (!seen) { const ppm = Math.max(1.1, Math.min(cam.spot().ppm, wide * .8 / (b - a + 40), innerHeight * .6 / (d - c + 40))); cam.fly({ x: (a + b) / 2 + (innerWidth - wide) / 2 / ppm * Math.cos(cam.heading || 0), y: (c + d) / 2, ppm }); }
  }
  // A month pointed at on the chart
  side.addEventListener('pointermove', e => { const f = e.target.closest?.('.years'), t = f && f.querySelector('.chart'); if (!t || !f.box) { const o = side.querySelector('.years .chart'); if (o?.firstChild) o.textContent = ''; return; } const B = f.getBoundingClientRect(), C = now.T.chart, i = within(f.box, (e.clientX - B.left) * f.offsetWidth / B.width), x = f.box.x(i), q = C.rows[i]; t.innerHTML = `<i style="left:${x}px;top:${f.box.T}px;height:${f.box.B - f.box.T}px"></i><b class="${x > f.offsetWidth * .55 ? 'l' : ''}" style="left:${x}px;top:${f.box.T + 3}px">${when(q.t, true)}: ${esc(q.v.map(C.says).join(', '))}</b>`; });
}
function draw(root) {
  const T = now?.T; if (!T) return; const d = Math.min(2, Math.max(1, devicePixelRatio || 1)), f = root.querySelector('.years'); try {
    if (f) { const [w, h] = [f.clientWidth, f.clientHeight], P = lines({ ...T.chart, w, h, seed: now.place + T.id }, d); P.canvas.setAttribute('aria-hidden', 'true'); f.querySelector('canvas').replaceWith(P.canvas); f.box = P.box; }
    const most = Math.max(...(T.bars?.rows || []).map(q => q.of || q.v), 1e-6); for (const c of root.querySelectorAll('canvas[data-bar]')) { const q = T.bars.rows.find(q => q.id === c.dataset.bar); bar(c, c.clientWidth, c.clientHeight, q.v / most, d, q.id); }
  } catch (e) { console.warn('Figures: ' + e.stack); }
}
