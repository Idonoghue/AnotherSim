// The page. It holds the world, lets time pass, and shows it: the 3D picture of one place, the flat map of all six, and
// a few sheets of paper.
// The record is only ever changed by sim/, sim/acts.mjs and trade/. Everything here reads it.
import * as R from '../record.mjs';
import * as sim from '../sim/index.mjs';
import { open as openView } from '../view/index.mjs';
import { BOUNDS } from '../world/region.mjs';
import { Camera, ENTER } from './camera.mjs';
import { RegionMap } from './map.mjs';
import { inspect } from './inspect.mjs';
import { paper as printed, leads } from '../trade/gazette.mjs';
import { holding, putBy } from './pace.mjs';
import { Desk } from './desk.mjs';
import { callerOf, callers } from './cabinet/caller.mjs';
import { link } from './start/link.mjs';
import { begin } from './start/index.mjs';
import { ask as where } from './start/regions.mjs';
import { esc, num, pounds, show, when, dayOf, middle, buildingName, US } from './words.mjs';
import { Layers } from './layers/draw/layers.mjs';
import { wire } from './figures/index.mjs';
const $ = s => document.querySelector(s),
  stage = $('#stage'),
  over = $('#over'),
  octx = over.getContext('2d'),
  side = $('#side'),
  tip = $('#tip'),
  nap = ms => new Promise(r => setTimeout(r, ms));
const game = (window.game = {
  world: null,
  view: null,
  speed: 0,
  played: 2,
  part: 0,
  place: null,
  sel: null,
  baked: null,
  bare: new Set(),
  problems: [],
});
const SPEED = [0, 45000, 5200, 1300]; // milliseconds a month. The first is slow enough to watch the days go by.
const optional = async f => {
  try {
    return await import(f);
  } catch (e) {
    if (!/fetch|404|dynamically/.test(e.message)) problem(`${f}: ${e.message}`);
    return null;
  }
};
// The desk (page/paper/) is the page. ?paper=0 is the plain one, for tests; it also serves if the desk can't be laid
// out, and then says so. Opened afresh, so that nothing is left half built
const address = new URLSearchParams(location.search),
  plain = why => {
    console.warn('The desk: ' + (why?.stack || why));
    address.set('paper', '0');
    address.set('desk', 'failed');
    location.replace('?' + address);
    return new Promise(() => {});
  };
// The newspaper comes with the desk, and not without it
let press = null;
const paper =
  address.get('paper') === '0'
    ? null
    : await import('./paper/index.mjs')
        .then(async p => {
          await p.start();
          press = (await import('./news/index.mjs')).news;
          p.desk(game);
          return p;
        })
        .catch(plain);
if (address.get('desk') === 'failed') {
  const p = document.createElement('p');
  p.id = 'nodesk';
  p.setAttribute('role', 'status');
  p.textContent = 'The desk could not be laid out in this browser. This is the plain page.';
  p.onclick = () => p.remove();
  document.body.append(p);
}
function problem(m) {
  game.problems.push(m);
  if (game.problems.length > 60) game.problems.shift();
  console.warn(m);
}

// ---- Short messages along the top ----
let hush;
function notice(text, ms = 4200) {
  const n = $('#notice');
  clearTimeout(hush);
  n.hidden = !text;
  n.textContent = text || '';
  if (text && ms)
    hush = setTimeout(() => {
      n.hidden = true;
    }, ms);
}
const cover = (say, part) => {
  $('#covertext').textContent = say;
  if (part !== undefined) $('#progress i').style.width = Math.round(part * 100) + '%';
};

// ---- Camera, map and picture ----
const size = () => [stage.clientWidth, stage.clientHeight];
let mapDirty = true,
  overDirty = true,
  hover = null,
  lastHover = 0,
  hoverAt = null;
const cam = (game.cam = new Camera(stage, {
  size,
  bounds: paper?.SHEET || BOUNDS,
  leave: (x, y, ppm) => showMap(x, y, ppm),
  enter: (x, y, ppm, px, py) => tryEnter(x, y, ppm, px, py),
  click: (x, y) => click(x, y),
  hover: (x, y) => {
    hoverAt = x < 0 ? null : [x, y];
    tip.hidden ||= x < 0;
    if (!hoverAt) setHover(null);
  },
  stir: () => {},
}));
const map = (game.map = new (paper ? paper.survey(RegionMap) : RegionMap)($('#map'), cam, () => {
  mapDirty = true;
}));

// cover: what papers lie on meanwhile (camera.mjs)
function showMap(x, y, ppm, cover) {
  // From a visit to a place that is proposed, one comes back to the paper
  const { beside } = desk.cabinet;
  if (cam.mode === '3d' && beside.surfaced()) return;
  const l = cam.spot();
  cam.toMap(x ?? l.x, y ?? l.y, ppm ?? cam.fit(), cover ?? beside.cover ?? undefined);
  document.body.classList.remove('three');
  mapDirty = overDirty = true;
  setHover(null);
  wayfind();
}
let entering = null,
  entered = 0;
function tryEnter(x, y, ppm, px, py) {
  // zoomed in on the map: is there a place under the cursor that can be drawn?
  const w = game.world,
    near = Object.values(w.places)
      .map(p => [
        p,
        Math.hypot(Math.max(p.at[0] - x, 0, x - p.at[0] - p.W), Math.max(p.at[1] - y, 0, y - p.at[1] - p.D)),
      ])
      .sort((a, b) => a[1] - b[1])[0];
  if (!near || near[1] > 60) return false;
  if (entering?.id === near[0].id || performance.now() - entered < 600) return true;
  go(near[0].id, { x: cam.flat[0], y: cam.flat[1], ppm: Math.max(ppm, ENTER) });
  return true;
}
// Go to a place in 3D, drawing it first if it isn't ready. Without 3D, or while waiting, the map is what you see.
async function go(id, o = {}) {
  const p = game.world.places[id],
    mid = p.centre || [p.at[0] + p.W / 2, p.at[1] + p.D / 2],
    to = { x: o.x ?? mid[0], y: o.y ?? mid[1], ppm: o.ppm ?? 2.6 };
  if (cam.mode === '3d' && game.place === id) {
    cam.fly(to);
    return true;
  }
  const ask = (entering = { id }),
    hand = cam.hands,
    stray = () => cam.hands !== hand && !cam.over(p);
  const mine = () => entering === ask && !stray();
  /* whoever has gone elsewhere on the map meanwhile is not fetched back */ if (cam.mode === '3d')
    showMap(...(({ x, y }) => [x, y, 0.5])(cam.spot()));
  try {
    if (!game.view) {
      if (game.noView) {
        notice(game.noView);
        return false;
      }
      if (!(await link.state(mine, p.name))) return false;
      await startView();
    }
    for (let n = 0; ; n++) {
      const s = await link.state(mine, p.name);
      if (!s) return false;
      const st = s.places[id];
      if (st === 'ready') break;
      if (String(st).startsWith('failed')) {
        notice(`${p.name} can't be shown in 3D. ${st.slice(8)}`, 9000);
        return false;
      }
      if (n % 9 === 0) fetch('/want/' + id + where(game.region)).catch(() => {});
      if (mine()) notice(`${p.name} hasn't been drawn before. ${s.say}`, 0);
      await nap(700);
      if (!mine()) return false;
    }
    if (!mine()) return false;
    cam.fly({ x: to.x, y: to.y, ppm: 1.1 }, 1100);
    if (!game.view.sites.get(id)?.live) notice(`Opening ${p.name}`, 0);
    const view = game.view;
    await view.show(id, to);
    if (view !== game.view) return false;
    if (!mine()) return false;
    if (cam.hands !== hand) Object.assign(to, { x: cam.flat[0], y: cam.flat[1] });
    notice('');
    if (polyOf(game.sel) && polyOf(game.sel).place !== id) select(null);
    game.place = id;
    entered = performance.now();
    cam.toPlace(view, to);
    document.body.classList.add('three');
    overDirty = true;
    wayfind();
    return true;
  } catch (e) {
    problem(e.stack || e.message);
    if (mine() && (await link.again(e, o)) && mine()) {
      notice('');
      return go(id, { ...o, again: true });
    }
    if (mine()) notice(`${p.name} can't be shown in 3D: ${e.message}`, 9000);
    return false;
  } finally {
    if (entering === ask) {
      if (stray() && cam.mode === 'map') notice('');
      entering = null;
    }
  }
}
// The 3D view, on a canvas of its own. If the graphics card drops it, the canvas is thrown away and a new one is made.
let losses = 0,
  starting = null,
  asked = 0;
const startView = () =>
  (starting ||= (async () => {
    const c = document.createElement('canvas');
    $('#three').replaceChildren(c);
    c.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      if (game.view && c.isConnected) lost();
    });
    try {
      game.view = await openView(c, game.world, {
        baked: game.baked,
        can: id => {
          const s = game.server?.places[id];
          if (s !== 'ready' && performance.now() - asked > 3000) {
            asked = performance.now();
            fetch('/want/' + id + where(game.region))
              .then(() => fetch('/state' + where(game.region)))
              .then(r => r.json())
              .then(
                s => {
                  game.server = s;
                },
                () => {},
              );
          }
          return s === 'ready';
        },
        tell: m => {
          if (m.moved) {
            if (cam.mode === '3d') {
              game.place = m.moved;
              overDirty = true;
              wayfind();
            }
          } else if (m.problem) problem(m.problem);
          else if (m.say && entering?.id === m.place) notice(`${m.say} (${Math.round(m.part * 100)}%)`, 0);
        },
      });
    } catch (e) {
      if (await link.here()) game.noView = `No 3D in this browser. Map only. ${e.message.split('\n')[0]}`;
      throw e;
    } finally {
      starting = null;
    }
    // What moves in the picture. A fault in it is noted, and the page goes on without it.
    // game.life is what is running, or null.
    paper?.sky();
    game.life = null;
    try {
      Promise.resolve((await optional('../life/index.mjs'))?.live?.(game.view, () => game.world))
        .then(l => {
          game.life = l || null;
          overDirty = true;
        })
        .catch(e => problem('Life: ' + (e.stack || e)));
    } catch (e) {
      problem('Life: ' + (e.stack || e));
    }
    return game.view;
  })());
async function lost() {
  const id = game.place,
    was = cam.mode === '3d' ? { ...cam.spot() } : null,
    old = game.view;
  game.view = null;
  losses++;
  problem('The graphics card dropped the picture');
  if (was) showMap(was.x, was.y, 0.6);
  try {
    old.close();
  } catch {}
  if (losses > 4) {
    game.noView = 'The graphics card keeps stopping. Map only. Reload to try again.';
    notice(game.noView, 0);
    return;
  }
  notice('The graphics card stopped. Starting it again', 0);
  await nap(700);
  if (was && id) await go(id, { x: was.x, y: was.y, ppm: was.ppm });
}
const wayfind = () => {
  const three = cam.mode === '3d';
  $('#compass').hidden = false;
  $('#tomap').classList.toggle('on', !three);
  bar();
};

// ---- What is under the cursor ----
const polyOf = sel => {
  const w = game.world,
    p = sel?.field
      ? w.fields[sel.field]
      : sel?.building
        ? w.plots[w.buildings[sel.building]?.plot]
        : sel?.plot
          ? w.plots[sel.plot]
          : sel?.firm
            ? w.plots[w.buildings[w.firms[sel.firm]?.building]?.plot]
            : null;
  return p || null;
};
function under(px, py) {
  const plan = desk.cabinet.beside.over(px, py);
  if (plan) return plan;
  if (cam.mode === '3d') {
    const h = game.view?.pick(px, py);
    if (!h) return null;
    return h.building ? { building: h.building } : h.plot ? { plot: h.plot } : fieldAt(h.at) || { land: h.at };
  }
  if (cam.ppm > 0.3) {
    const [x, y] = cam.toFlat(px, py),
      p = plotNear(x, y);
    if (p) return p.building ? { building: p.building } : { plot: p.id };
  }
  const id = map.placeAt(px, py);
  if (id && cam.ppm < 0.3) return { place: id };
  const r = map.roadAt(px, py);
  if (r) return { road: r };
  return (cam.ppm > 0.16 && fieldAt(cam.toFlat(px, py))) || (id ? { place: id } : null);
}
const fieldAt = ([x, y]) => {
  for (const f of Object.values(game.world.fields))
    if (f.gone == null && Math.abs(f.poly[0][0] - x) < 500 && Math.abs(f.poly[0][1] - y) < 500 && inPoly(f.poly, x, y))
      return { field: f.id, at: [x, y] };
  return null;
};
let plotGrid = null,
  plotsAt = -1;
function plotNear(x, y) {
  const w = game.world;
  if (plotsAt !== w.next || plotGrid?.w !== w) {
    plotsAt = w.next;
    plotGrid = { w, m: new Map() };
    for (const p of R.plotsIn(w)) {
      const [a, b] = middle(p),
        k = Math.floor(a / 60) + ',' + Math.floor(b / 60);
      (plotGrid.m.get(k) || plotGrid.m.set(k, []).get(k)).push(p);
    }
  }
  const i = Math.floor(x / 60),
    j = Math.floor(y / 60);
  for (let a = -1; a < 2; a++)
    for (let b = -1; b < 2; b++)
      for (const p of plotGrid.m.get(i + a + ',' + (j + b)) || []) if (p.gone == null && inPoly(p.poly, x, y)) return p;
  return null;
}
const inPoly = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};
function setHover(h) {
  const w = game.world,
    was = hover;
  hover = h;
  const id = h && JSON.stringify(h);
  if (id !== (was && JSON.stringify(was))) {
    overDirty = true;
    if (map.hot !== (h?.place || null)) {
      map.hot = h?.place || null;
      mapDirty = true;
    }
  }
  let text = '';
  if (h && !h.land) {
    const job = desk.jobTip(h);
    if (job) text = job;
    else if (h.place) text = cam.ppm > 0.3 ? '' : `Go to ${w.places[h.place].name}`;
    else if (h.building) text = buildingName(w, w.buildings[h.building]);
    else if (h.plot) text = desk.plotTip(h.plot) || 'Empty plot';
    else if (h.road) text = `${w.places[w.roads[h.road].a].name} to ${w.places[w.roads[h.road].b].name}`;
  }
  stage.classList.toggle('can', !!h && !h.land && !h.field);
  tip.hidden = !text || !hoverAt;
  if (text && hoverAt) {
    tip.textContent = text;
    tip.style.left =
      Math.max(
        8,
        Math.min(
          (side.hidden || side.classList.contains('lying') ? innerWidth : side.offsetLeft) - tip.offsetWidth - 22,
          hoverAt[0],
        ),
      ) + 'px';
    tip.style.top = hoverAt[1] + stage.offsetTop + 'px';
  }
}
function click(px, py) {
  if (putBy(game)) return;
  const h = under(px, py);
  if (desk.click(h, px, py)) return;
  if (!h || h.land) return select(null);
  if (h.place) {
    go(h.place);
    return;
  }
  select(h);
}

// ---- The sheet on the right ----
function select(sel) {
  game.sel = sel;
  game.about = null;
  desk.q = null;
  if (sel) desk.close();
  map.road = sel?.road || null;
  map.mark(polyOf(sel)?.poly || null);
  overDirty = true;
  paperwork(true);
}
let shown = '',
  reading = false; // a paper of the cabinet lies open, and time stands still for it
function paperwork(fresh) {
  const html = desk?.page() ?? (game.sel ? inspect(game.world, game.sel) : null),
    lying = paper && ['money', 'games', 'cabinet'].includes(desk?.what);
  if (reading !== !!desk?.reading) pace.sheet((reading = !reading), 'cabinet');
  side.classList.toggle('lying', !!html && !!lying);
  if (!html) {
    side.hidden = true;
    shown = '';
    return;
  }
  if (html === shown && !fresh) return;
  const top = fresh ? 0 : side.scrollTop,
    had = document.activeElement?.closest?.('#side') && document.activeElement.dataset.keep;
  shown = html;
  if (paper && !lying) {
    const kind = desk.page() ? desk.what : Object.keys(game.sel)[0],
      b = kind === 'building' || kind === 'firm' ? w0(game.sel) : null,
      id = String(desk.page() ? kind : (b?.id ?? Object.values(game.sel)[0])),
      at = desk.page() ? desk.q?.args?.plot : kind === 'plot' ? id : null;
    side.innerHTML = paper.frame(b ? (b.firm ? 'works' : 'home') : kind, id, html, at);
    side.hidden = false;
    side.classList.add('cards');
    if (!desk.page()) desk.extras(side, game.sel);
    paper.dress(side, game.world);
    side.scrollTop = top;
    if (had) side.querySelector(`[data-keep="${had}"]`)?.focus();
    return;
  }
  side.classList.remove('cards');
  side.innerHTML = `${lying ? '' : '<button class="x" data-do="shut" title="Close (Esc)" aria-label="Close">×</button>'}${html}`;
  side.hidden = false;
  if (desk.what === 'cabinet') desk.cabinet.fit(side);
  if (lying) paper.dress(side, game.world);
  if (desk.what === 'cabinet') desk.cabinet.dressed(side);
  desk.drawn();
  if (!desk.page()) desk.extras(side, game.sel);
  side.scrollTop = top;
  if (had) side.querySelector(`[data-keep="${had}"]`)?.focus();
}
const w0 = sel => {
  const w = game.world,
    b = w.buildings[sel.building ?? w.firms[sel.firm]?.building];
  return b || { id: sel.firm, firm: sel.firm };
};
// Travel to something and open its sheet.
async function jump(o) {
  const w = game.world,
    sel =
      o.building && w.buildings[o.building]
        ? { building: o.building }
        : o.plot && w.plots[o.plot]
          ? { plot: o.plot }
          : o.firm && w.firms[o.firm]
            ? { firm: o.firm }
            : o.road && w.roads[o.road]
              ? { road: o.road }
              : o.field && w.fields[o.field]
                ? { field: o.field }
                : o.place
                  ? { place: o.place }
                  : null;
  if (!sel) return;
  if (sel.road) return select(sel);
  select(sel);
  await visit(sel);
}
// The camera alone. at: a spot in that place
async function visit(sel, at) {
  const p = polyOf(sel),
    place = p?.place || sel.place || (sel.firm && game.world.firms[sel.firm].place);
  if (!place) return;
  const [x, y] = at || (p ? middle(p) : []);
  await go(place, x != null ? { x, y, ppm: Math.max(at ? 2.6 : 4.4, cam.mode === '3d' ? cam.spot().ppm : 0) } : {});
}

// ---- The bar and the news ----
let homePlace;
function bar() {
  const w = game.world;
  if (!w) return;
  const id = cam.mode === '3d' ? game.place : null,
    T = R.totals(w, id || undefined),
    a = w.parties[US],
    debt = sim.owed(w, US);
  $('#where').innerHTML =
    `<strong>${esc(id ? w.places[id].name : 'The Marrable Country')}</strong><span>${num(T.people)} people</span>`;
  homePlace = id;
  today();
  $('#purse').innerHTML =
    `<strong class="${a.cash < 500 ? 'low' : ''}">${pounds(a.cash)}</strong><span>in hand</span><span>${debt > 1 ? `${pounds(debt)} owed` : 'No debt'}</span>`;
  for (const b of document.querySelectorAll('#clock button')) b.classList.toggle('on', +b.dataset.speed === game.speed);
  const n = (game.offers ? game.letters?.(w).length || 0 : 0) + (paper ? callers(w).length : 0);
  $('#letters').hidden = !n;
  $('#letters').textContent = n;
  $('#tools [data-open=cabinet]').dataset.n = game.desk?.cabinet.waiting ?? 0;
}
// On the desk the news is a paper of its own (news/index.mjs). The plain page has a list
let allNews = false;
const newsLine = e => `<li${e.kind || e.slip ? ` class="${e.kind || 'office-slip'}"` : ''}>${newsText(e)}</li>`,
  newsText = e => {
    const go = e.caller && callerOf(game.world, e.caller) ? `caller:${e.caller}` : leads(e, game.world);
    return `<button ${go ? `data-go="${esc(go)}"` : 'disabled'}><time>${when(e.t, true)}</time>${e.head ? `<b class="head">${esc(e.head)}.</b> ` : ''}${esc(e.text)}${e.rows ? `<table class="prices"><thead><tr>${e.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${e.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}</button>`;
  };
function news() {
  if (paper) return game.news.update();
  const L = printed(game.world),
    n = allNews ? 150 : innerHeight < 640 ? 2 : 3,
    html = `<header><h2>News</h2>${L.length > 3 ? `<button data-do="allnews">${allNews ? 'Show less' : 'Show more'}</button>` : ''}</header>${L.length ? `<ol>${L.slice(-n).reverse().map(newsLine).join('')}</ol>` : '<p>No news.</p>'}`,
    el = $('#news');
  if (el.dataset.was !== String(L.length) + allNews + L.at(-1)?.text) {
    const top = el.querySelector('ol')?.scrollTop || 0;
    el.innerHTML = html;
    el.dataset.was = String(L.length) + allNews + L.at(-1)?.text;
    if (allNews && top) el.querySelector('ol').scrollTop = top;
  }
}

// ---- Time ----
// game.part: how much of the month has gone, 0 to 1. A pause or a change of speed keeps it.
function setSpeed(n) {
  game.news?.paced(n);
  pace.theirs();
  setPace(n);
}
const setPace = n => {
    if (n) game.played = n;
    game.speed = n;
    bar();
  },
  pace = holding(game, setPace); // a letter stops time and lets it go on: pace.mjs
// The date, with the day when days go by slowly enough to read, or stand still.
let dated = '';
function today() {
  const s = game.speed > 1 ? when(game.world.t) : dayOf(game.world.t, game.part);
  if (s !== dated) {
    dated = s;
    paper ? ($('#date').innerHTML = paper.date(s)) : ($('#date').textContent = s);
  }
  paper?.tick();
}
let dueBroken = false;
const due = w => {
  if (!game.due || dueBroken) return;
  try {
    game.due(w);
  } catch (e) {
    dueBroken = true;
    problem('Bargains have stopped being carried out: ' + e.message);
    notice('Bargains have stopped. The game goes on.', 9000);
  }
};
// No month is lost for a fault in the newspaper
due.paper = w => {
  try {
    game.due?.paper(w);
  } catch (e) {
    problem('No newspaper this month: ' + e.stack);
  }
};
function month() {
  const w = game.world,
    t = performance.now();
  try {
    sim.month(w, { due });
  } catch (e) {
    setSpeed(0);
    problem(e.stack);
    notice(`The month could not be worked out: ${e.message}`, 0);
    return;
  }
  changed();
  if (paper) game.news.month();
  game.monthMs = performance.now() - t;
}
// The world has moved on, by a month or by something we did.
function changed(fresh) {
  const w = game.world;
  game.view?.follow(w);
  map.read(w);
  mapDirty = overDirty = true;
  paper?.ahead(w, desk);
  bar();
  news();
  if (
    !side.contains(document.activeElement) ||
    document.activeElement === document.body ||
    document.activeElement?.tagName !== 'INPUT'
  )
    paperwork(fresh);
  game.goods?.update(w);
  game.offers?.update(w);
}
function adopt(w) {
  game.world = w;
  show(w);
  game.sel = null;
  dueBroken = false;
  map.mark(null);
  game.part = 0;
  setSpeed(0);
  $('#news').dataset.was = '';
  game.news?.reset();
  mountPanels(w);
  changed(true);
}

// ---- Over the picture: the plot in hand, the one under the cursor, and what is being built ----
function drawOver() {
  const [W, H] = size(),
    d = Math.min(2, devicePixelRatio || 1);
  if (over.width !== Math.round(W * d) || over.height !== Math.round(H * d)) {
    over.width = Math.round(W * d);
    over.height = Math.round(H * d);
  }
  octx.setTransform(d, 0, 0, d, 0, 0);
  octx.clearRect(0, 0, W, H);
  const three = cam.mode === '3d';
  if (three && !game.view) return;
  const S = cam.sheet(), // as cam.toScreen(), but without asking how large the window is for every point
    at = three
      ? ([x, y]) => game.view.project([x, y])
      : ([x, y]) => [S[0] * x + S[2] * y + S[4], S[1] * x + S[3] * y + S[5]],
    trace = P => {
      const Q = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[i],
          b = P[(i + 1) % P.length],
          n = three ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)) : 1;
        for (let j = 0; j < n; j++) Q.push(at([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]));
      }
      if (!Q.some(q => q[0] > -50 && q[1] > -50 && q[0] < W + 50 && q[1] < H + 50)) return false;
      octx.beginPath();
      Q.forEach((q, i) => (i ? octx.lineTo(...q) : octx.moveTo(...q)));
      octx.closePath();
      return true;
    };
  const line = (P, col, wide, dash = []) => {
      if (!trace(P)) return;
      octx.setLineDash(dash);
      octx.lineJoin = 'round';
      octx.strokeStyle = 'rgba(30, 22, 10, .55)';
      octx.lineWidth = wide + 2.5;
      octx.stroke();
      octx.strokeStyle = col;
      octx.lineWidth = wide;
      octx.stroke();
    },
    w = game.world,
    here = three ? game.place : null;
  // Life shows a building going up in stages, so in 3D it needs no outline
  const drawn = three && game.life && game.view.stage.movers;
  if (three || cam.ppm > 0.3)
    for (const s of w.econ.sites || [])
      if ((!here || s.place === here) && !(drawn && s.kind === 'building'))
        for (const id of s.kind === 'building' ? [s.plot] : s.kind === 'streets' ? s.plots : [])
          if (w.plots[id]) line(w.plots[id].poly, '#f3d9a0', 1.6, [5, 4]);
  game.layers.over(octx, W, H, three);
  // several places one notice is about
  for (const id of game.about || []) if (w.plots[id]) line(w.plots[id].poly, '#fbf5e4', 3);
  const h = polyOf(hover),
    s = polyOf(game.sel);
  if (h && h !== s) line(h.poly, 'rgba(251, 245, 228, .95)', 1.6);
  if (s) line(s.poly, '#fbf5e4', 3);
  desk.draw({
    c: octx,
    at,
    three,
    here,
    hover,
    hoverAt,
    W,
    H,
    names: three ? [] : map.boxes,
    edge: three ? W : cam.toScreen(BOUNDS[2], 0)[0],
  });
}

// ---- One frame ----
// game.long keeps the last frames that took too long and what they were busy with, for finding out why.
let last = performance.now(),
  wasTurn,
  spent = {};
game.long = [];
const timed = (k, f) => {
  const t = performance.now(),
    r = f();
  spent[k] = performance.now() - t;
  return r;
};
function frame(now) {
  requestAnimationFrame(frame);
  const dt = now - last;
  last = now;
  if (!game.world) return;
  if (dt > 50) {
    const was = Object.entries(spent).map(([k, v]) => [k, Math.round(v)]);
    game.long.push({ gap: Math.round(dt), ...Object.fromEntries(was), note: game.view?.stats.did });
    if (game.long.length > 40) game.long.shift();
  }
  spent = {};
  try {
    timed('camera', () => cam.update(dt));
    const moving = cam.dirty;
    if (cam.dirty) {
      mapDirty = overDirty = true;
      cam.dirty = false;
    }
    if (hoverAt && !cam.grab && now - lastHover > 90 && (game.hoverWas !== hoverAt || moving)) {
      lastHover = now;
      game.hoverWas = hoverAt;
      timed('hover', () => setHover(under(...hoverAt)));
    }
    if (cam.mode === '3d') {
      if (game.view) {
        game.view.run(game.speed);
        const draw = () => game.view.frame(now);
        timed('picture', gauge?.on ? () => gauge.card(draw) : draw);
      }
    } else if (mapDirty) {
      mapDirty = false;
      timed('map', () => map.draw(game.world));
    }
    if (wasTurn !== cam.heading) {
      wasTurn = cam.heading;
      $('#compass :is(g, .rose)').style.transform = `rotate(${wasTurn}rad)`;
    }
    if (overDirty) {
      overDirty = false;
      drawOver();
    }
    if (paper) game.news.tick();
    if (game.speed && !document.hidden) {
      game.part += Math.min(dt, 200) / SPEED[game.speed];
      if (game.part >= 1) {
        game.part = 0;
        timed('month', month);
      } else today();
    }
  } catch (e) {
    if (game.problems.at(-1) !== e.stack) problem(e.stack);
  }
  if (gauge?.on) gauge.frame(dt, spent);
}
// Frame times, for whoever builds the game
let gauge = null;
const measure = async () => {
  gauge ??= new (await import('./gauge.mjs')).Gauge(game);
  gauge.toggle();
};
if (address.has('dev')) measure();

// ---- Hands ----
const jumpTo = s => {
    const [k, id] = [s.slice(0, s.indexOf(':')), s.slice(s.indexOf(':') + 1)];
    if (k === 'letter') return desk.open('offers', id);
    if (k === 'proposal' || k === 'dept') return desk.open('cabinet', id);
    if (k === 'caller') return desk.open('cabinet', s);
    if (k === 'money') return desk.open('money');
    if (k === 'site') return desk.goTo(id);
    if (k === 'goods') return desk.open('goods', id);
    if (k === 'issue') return paper && game.news.open(+id);
    if (k === 'road') return desk.turnTo({ road: id });
    jump({ [k]: id });
  },
  // Several places at once: all of them marked, and as much of the country as they need
  look = plots => {
    const all = paper.several(game.world, plots);
    if (!all) return null;
    desk.close();
    select(null);
    game.about = all.plots;
    if (all.place) go(all.place, all);
    else showMap(all.x, all.y, all.ppm);
    notice(all.say, 7000);
    return all;
  };
if (paper) game.news = press(game, { pace, look, dress: paper.dress, jump: jumpTo });
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  // The letters and the goods hear their own buttons, but for those that lead away from them
  if (!b || !b.isConnected || (b.closest('.big') && !b.dataset.go)) return;
  const d = b.dataset;
  if (d.news) return; // its own
  if (d.speed !== undefined) setSpeed(+d.speed);
  else if (d.go) b.closest('#press') ? game.news.follow(b) : jumpTo(d.go);
  else if (d.offer) desk.open('offers', d.offer);
  else if (d.open) desk.open(d.open);
  else if (d.do === 'map') {
    if (cam.mode === '3d') showMap();
    else go(game.place || 'marrable');
  } else if (d.do === 'shut') {
    desk.close();
    select(null);
  } else if (d.do === 'allnews') {
    allNews = !allNews;
    news();
  } else desk.press(b);
});
$('#where').onclick = () => {
  if (homePlace) {
    desk.close();
    select({ place: homePlace });
  }
};
$('#purse').onclick = () => desk.open('money');
$('#compass').onclick = () => cam.north();
side.addEventListener('input', e => desk.input(e.target));
side.addEventListener('change', e => {
  if (e.target.type === 'range') e.target.blur();
});
side.addEventListener('submit', e => {
  e.preventDefault();
  desk.submit(e.target);
});
addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (game.news?.key(e)) return e.preventDefault();
  if (e.key === 'Escape') {
    if (desk.cabinet.beside.back()) return;
    if (!desk.close()) select(null);
    return;
  }
  if (e.target.closest('.big')) return;
  if (cam.key(e.code, true)) {
    e.preventDefault();
    return;
  }
  const K = {
    Space: () => setSpeed(game.speed ? 0 : game.played),
    Digit0: () => setSpeed(0),
    Digit1: () => setSpeed(1),
    Digit2: () => setSpeed(2),
    Digit3: () => setSpeed(3),
    KeyM: () => $('#tomap').click(),
    KeyB: () => desk.open('build'),
    KeyG: () => desk.open('goods'),
    KeyO: () => desk.open('offers'),
    KeyC: () => desk.open('cabinet'),
    KeyP: () => desk.cabinet.next(),
    KeyN: () => cam.north(),
    Home: () => go('marrable'),
    Backquote: measure,
    IntlBackslash: measure,
  }[e.code];
  if (K && !e.repeat) {
    e.preventDefault();
    if (e.code === 'Space') document.activeElement?.blur?.();
    K();
  }
});
addEventListener('keyup', e => cam.key(e.code, false));
addEventListener('resize', () => {
  mapDirty = overDirty = true;
  if (cam.mode === 'map') {
    cam.want.ppm = Math.max(cam.want.ppm, cam.fit());
    cam.hold();
  }
  game.view?.wake();
  news();
});

const desk = (game.desk = new Desk({
  game,
  sheets: paper,
  select,
  jump,
  visit,
  go,
  stay: () => (entering = null), // wherever they were being taken
  showMap,
  changed,
  adopt,
  notice,
  problem,
  paperwork,
  stir: () => {
    overDirty = true;
  },
  optional,
}));
game.layers = new Layers(game, {
  names: fetch('/layers').then(r => (r.ok ? r.json() : null)),
  sheets: paper,
  stir: () => {
    mapDirty = overDirty = true;
  },
  problem,
});
wire(game, side);
let parts;
async function mountPanels(w) {
  parts ||= Promise.all([
    optional('../trade/web-panel.mjs'),
    optional('../trade/offer-panel.mjs'),
    optional('../trade/offers.mjs'),
  ]);
  const [web, offer, offers] = await parts;
  game.letters = offers?.letters;
  const onJump = o => {
      desk.close();
      jump(o);
    },
    onClose = () => {
      desk.lit();
      news();
    },
    onSheet = out => pace.sheet(out),
    onLead = go => {
      desk.close();
      jumpTo(go);
    };
  try {
    if (web && !game.goods)
      game.goods = web.mount($('#goods'), {
        world: w,
        paper: paper?.goods,
        onJump,
        onClose,
        onOffer: id => desk.open('offers', id),
      });
  } catch (e) {
    problem('Goods panel: ' + e.stack);
  }
  try {
    if (offer && !game.offers)
      game.offers = offer.mount($('#offers'), {
        world: w,
        paper: paper?.offers,
        onJump,
        onClose,
        onSheet,
        onLead,
        onChange: m => {
          if (m?.text && !(m.kind === 'refused' && $('#offers').classList.contains('lying'))) notice(m.text);
          changed();
        },
        onGood: g => desk.open('goods', g),
      });
  } catch (e) {
    problem('Offers panel: ' + e.stack);
  }
  game.goods?.update(w);
  game.offers?.update(w);
  bar();
  paper?.ahead(w, desk);
}

// ---- Begin ---- in start/index.mjs: the start page, or straight into a place with ?go=marrable. Saving by itself is
// in start/keep.mjs
try {
  await begin({ game, desk, cam, paper, adopt, go, wayfind, cover, frame });
} catch (e) {
  problem(e.stack);
  cover(`The game could not start. ${e.message}`);
}
