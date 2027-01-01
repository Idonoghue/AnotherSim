// The desk: every screen as an object that could lie on one in 1904, not a panel. The normal page; ?paper=0 is the
// plain one.
// main.mjs loads this, hands `offers` to the offers panel as opts.paper, and calls dress() after it writes a sheet. An
// element with data-paper="kind:id" gets its paper from here:
// drawn once for its size by a worker, kept, and put back when the words are written again. Until it comes, a sheet
// lies there plain, or in the last paper it had.
import { tiles, canvas, soft, dice, M } from './stock.mjs';
import { letter, marks, closing, house, overleaf, turnBack, whole } from './letters.mjs';
import { money, plateRows, readChart, ROW } from './ledger.mjs';
import { frame, signed, signing } from './cards.mjs';
import { chart as tradeNow, mountTrade } from './trade-panel.mjs';
import { build, leaf } from './rail.mjs';
import { wire, away, drop, onDesk, empty } from './stamps.mjs';
import { pile, turn, press as pressed, several, steady, later, by as answerBy, isNew } from './pile.mjs';
import { draw } from './draw.mjs';
import { quantity, listen, forget } from './scale.mjs';
import { contract, listenContract, says } from './contract.mjs';
import { gather } from './gather.mjs';
import { esc, sterling, told, when } from '../words.mjs';
import { line as whose } from '../cabinet/who.mjs';
import { outlook } from '../cabinet/ahead.mjs';
import { slip as minuted } from '../cabinet/index.mjs';
import { callers, envelope } from '../cabinet/caller.mjs';

const root = document.documentElement;
let world = null;
export const stats = { drawn: [] };
const FACES = [
  '400 16px "Old Standard"',
  '700 16px "Old Standard"',
  'italic 400 16px "Old Standard"',
  '16px Meddon',
  '16px "Belle Aurore"',
  '16px Cedarville',
  '16px "Meddon 1"',
  '16px "Cedarville 1"',
  '16px "Aurore 1"',
  '16px Dawning',
  '16px "Dawning 1"',
  '16px Rouge',
  '16px Pinyon',
  '16px "Square Peg"',
  '16px "Loved King"',
  '16px "Loved King 1"',
  '16px "Petit Formal"',
  '16px "Cutive Mono"',
];
export async function start() {
  await Promise.all(
    ['paper.css', 'contract.css'].map(
      name =>
        new Promise((yes, no) => {
          const l = document.createElement('link');
          l.rel = 'stylesheet';
          l.href = new URL('./' + name, import.meta.url);
          l.onload = yes;
          l.onerror = () => no(Error(name + ' is missing'));
          document.head.append(l);
        }),
    ),
  );
  document.body.classList.add('paper');
  await Promise.all(FACES.map(f => document.fonts.load(f, 'a1')));
  const t = performance.now();
  hire();
  tiles();
  pencil();
  listen({ dress, world: () => world });
  listenContract({ dress, world: () => world });
  stats.tiles = Math.round(performance.now() - t);
}

// The desk's edge, once the page is there. main.mjs calls sky() when a view opens and tick() as the days pass
let rail = null,
  play = null;
const POST = ['send', 'decline', 'leave']; // what is done with letters, and by whom it is looked after
export const desk = game => {
    play = game;
    rail = build(game, dress);
    steady(document.querySelector('#news'));
  },
  sky = () => rail?.sky(),
  tick = () => rail?.tick(),
  date = leaf;
// What waits and what is new, at the left (pile.mjs). line: how main.mjs writes a notice; fix: how it puts rates;
// again: to be called once a finger is up
export { turn, pressed, several };
export function news(el, w, line, fix, again) {
  if (!w || later(el, again)) return;
  const html = fix(pile(w, line)),
    top = el.querySelector('.cuttings ol')?.scrollTop || 0;
  if (el.was === html) return;
  el.was = html;
  el.innerHTML = html;
  el.classList.toggle('spread', !!el.querySelector('.clip[aria-expanded=true]'));
  for (
    let li;
    el.scrollHeight > el.clientHeight + 6 &&
    !el.classList.contains('spread') &&
    (li = el.querySelector('.cuttings li:not(:last-child)'));
  )
    li.remove();
  dress(el, w);
  const L = el.querySelector('.cuttings ol');
  if (L && top) L.scrollTop = top;
}
// ---- The pencil in the hand, over whatever can be moved ----
function pencil() {
  const c = canvas(32, 32),
    x = soft(c);
  x.translate(3, 29);
  x.rotate(-Math.PI / 4);
  const g = x.createLinearGradient(0, -3.4, 0, 3.4);
  for (const [t, k] of [
    [0, '#6b6457'],
    [0.3, '#a39a86'],
    [0.45, '#57503f'],
    [1, '#2b261c'],
  ])
    g.addColorStop(t, k);
  x.shadowColor = 'rgba(20,12,4,.5)';
  x.shadowBlur = 2;
  x.shadowOffsetY = 1.4;
  x.fillStyle = g;
  x.fillRect(9, -3.4, 25, 6.8);
  x.shadowColor = 'transparent';
  x.fillStyle = '#d9b98a';
  x.beginPath();
  x.moveTo(9.6, -3.4);
  x.lineTo(2.4, -0.9);
  x.lineTo(2.4, 0.9);
  x.lineTo(9.6, 3.4);
  x.closePath();
  x.fill();
  x.fillStyle = '#26241f';
  x.beginPath();
  x.moveTo(3.4, -1.2);
  x.lineTo(0, 0);
  x.lineTo(3.4, 1.2);
  x.fill();
  root.style.setProperty('--pencil-hand', `url(${c.toDataURL()}) 3 29`);
}

// ---- The draughtsmen: two workers, one sheet at a time each. What is on the desk goes first, and the second never
// draws ahead, so he is free when a sheet is wanted at once ----
let staff = [],
  n = 0;
const line = [],
  by = new URLSearchParams(location.search).get('paper');
function hire() {
  if (
    by === 'page' ||
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined' ||
    !OffscreenCanvas.prototype.transferToImageBitmap
  )
    return;
  try {
    for (let i = 0; i < 2; i++) {
      const m = {
        w: new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' }),
        job: null,
        spare: i > 0,
      };
      staff.push(m);
      m.w.onmessage = e => done(m, e.data);
      m.w.onerror = e => {
        e.preventDefault?.();
        fire(e.message);
      };
    }
  } catch (e) {
    fire(e.message);
  }
}
function fire(why) {
  console.warn('Paper is drawn in the page: ' + why);
  const was = staff;
  staff = [];
  for (const m of was) {
    m.w.terminate();
    if (m.job) line.unshift(m.job);
  }
  next();
} // a browser whose workers can't draw: do it here
function done(m, r) {
  const job = m.job;
  if (!job || r.n !== job.n) return;
  if (r.error) return fire(r.error);
  m.job = null;
  const hang = b => {
    if (!b) return null;
    const c = document.createElement('canvas');
    c.width = b.width;
    c.height = b.height;
    c.getContext('bitmaprenderer').transferFromImageBitmap(b);
    return c;
  };
  finish(job, { under: hang(r.under), over: hang(r.over), chart: r.chart, rows: r.rows }, r.ms);
  next();
}
const take = spare => {
  for (let i = line.length - 1; i >= 0; i--) {
    const j = line[i];
    if (!j.early && j.for.length && !j.for.some(e => e.isConnected)) {
      line.splice(i, 1);
      asked.delete(j.key);
    }
  } // nobody is looking at it any more
  const i = line.findIndex(j => !j.early);
  return i >= 0 ? line.splice(i, 1)[0] : spare ? null : line.shift();
};
let drawing = false;
function next() {
  if (staff.length) {
    for (const m of [...staff].reverse()) {
      if (m.job) continue;
      const j = take(m.spare);
      if (!j) continue;
      m.job = j;
      m.w.postMessage({ n: j.n, kind: j.kind, id: j.id, w: j.w, h: j.h, d: j.d, facts: j.facts });
    }
    return;
  }
  if (drawing || !line.length) return;
  const j = take(false),
    go = () => {
      const t = performance.now();
      try {
        finish(j, draw(j.kind, j.id, j.w, j.h, j.d, j.facts), performance.now() - t);
      } finally {
        drawing = false;
      }
      next();
    };
  drawing = true;
  j.early ? (window.requestIdleCallback || setTimeout)(go) : go();
}
function finish(job, s, ms) {
  for (const [c, cls] of [
    [s.under, job.kind === 'ink' ? 'ink' : 'stock'],
    [s.over, 'gloss'],
  ])
    if (c) {
      c.className = cls;
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `left:${-job.m}px;top:${-job.m}px;width:${job.w + 2 * job.m}px;height:${job.h + 2 * job.m}px`;
    }
  stats.drawn.push([job.kind, job.w, job.h, job.d, Math.round(ms), job.early ? 'ahead' : 'asked']);
  if (stats.drawn.length > 80) stats.drawn.shift();
  s.hand = job.facts?.hand;
  kept.set(job.key, s);
  s.name = job.name;
  asked.delete(job.key);
  let px = 0;
  for (const [k, q] of [...kept].reverse()) {
    px += (q.under.width * q.under.height + (q.over ? q.over.width * q.over.height : 0)) / 1e6;
    if (px > 40 && k !== job.key && !q.under.isConnected) kept.delete(k);
  }
  stats.mpx = +px.toFixed(1);
  for (const el of job.for)
    if (el.isConnected) {
      if (job.kind === 'ink') {
        if (el.dataset.wantInk === job.key) write(el, s, job.key);
      } else if (el.dataset.want === job.key) put(el, s, job.key);
    } // 40 megapixels are 160 MB, and what is on the desk besides
}

// ---- Paper for whatever has just been written ----
const kept = new Map(),
  asked = new Map(),
  watch = new ResizeObserver(L => {
    for (const { target } of L)
      if (target.isConnected) lay(target);
      else watch.unobserve(target);
  });
const bend = el => ({ fit: parseFloat(el.dataset.fit) || 1, dog: !!el.querySelector('.corner:not([hidden])') }),
  letterOf = seed => {
    const id = seed.split('.')[0],
      to = id.replace(/^own-/, '');
    return (
      world.trade.letters.find(l => l.id === id) || {
        id,
        t: world.t,
        to,
        offer: { firm: Object.values(world.firms).find(f => f.owner === to)?.id },
      }
    );
  }, // an answer to a contract of ours has no letter before it
  worn = l => Math.min(3, Math.floor((world.t - l.t) / 6));
function facts(kind, id) {
  // only what a sheet needs from the world
  // hand.plain: the same without its title, for a sheet that has said already what it is
  if (kind === 'plate' && /^hand\b/.test(id)) return { what: 'hand', plain: id !== 'hand', hand: outlook(world) };
  if (kind === 'plate') return { rows: plateRows(world, id), what: id.split('.')[0] };
  if (kind === 'plan') return plan(world, id);
  if (kind === 'trade') return { m: M, ...tradeNow };
  if (kind === 'desk' || kind === 'glass' || kind === 'drawer') return { vh: innerHeight, w: innerWidth, m: M };
  if (!world) return { m: room(kind) };
  if (kind !== 'letter') return { m: room(kind) };
  const {
      id: i,
      t,
      to,
      offer: { firm },
    } = letterOf(id),
    p = world.parties[to],
    f = world.firms[firm];
  return {
    t: world.t,
    letter: { id: i, t, to, offer: { firm } },
    parties: p ? { [to]: { kind: p.kind } } : {},
    firms: f ? { [firm]: { way: f.way } } : {},
  };
}
function put(el, s, key) {
  for (const c of [...el.children]) if (c.matches('.stock, .gloss, div.chart')) c.remove();
  el.prepend(s.under);
  if (s.over) el.append(s.over);
  el.classList.remove('unlaid');
  el.dataset.laid = key;
  if (s.chart) {
    const g = document.createElement('div');
    g.className = 'chart';
    g.innerHTML = s.chart.svg;
    el.append(g);
    readChart(el, s);
  }
}
function write(el, s, key) {
  for (const c of [...el.children]) if (c.classList.contains('ink')) c.remove();
  el.append(s.under);
  el.classList.add('inked');
  el.dataset.written = key;
}
// The words of a sheet, written into it. Its own text stays where it was, unseen, for the pointer, the keyboard and
// whoever has the page read out
function ink(el, early) {
  outfit(el);
  const name = el.dataset.paper,
    at = name.indexOf(':'),
    kind = name.slice(0, at),
    id = name.slice(at + 1),
    [w, h, d] = size(el, kind);
  if (!w || !h || kind === 'plate') return;
  const { runs, key: k } = gather(el),
    key = `ink|${name}|${w}|${h}|${d}|${k}`;
  if (el.dataset.written === key) return;
  // Nothing on it yet: it is written on once there is
  if (!runs.length) return void (el.dataset.blank = '');
  delete el.dataset.blank;
  const s = kept.get(key);
  if (s) {
    kept.delete(key);
    kept.set(key, s);
    if (!early) {
      el.dataset.wantInk = key;
      write(el, s, key);
    }
    return;
  }
  let job = asked.get(key);
  if (!job) {
    if (!early)
      for (let i = line.length - 1; i >= 0; i--)
        if (line[i].kind === 'ink' && line[i].name === name) asked.delete(line.splice(i, 1)[0].key);
    job = {
      n: ++n,
      key,
      name,
      kind: 'ink',
      id,
      w,
      h,
      d,
      m: room(kind),
      early: true,
      for: [],
      facts: { name, kind, runs, m: room(kind), facts: kind === 'contract' ? bend(el) : facts(kind, id) },
    };
    asked.set(key, job);
    line.push(job);
  }
  if (!early) {
    job.early = false;
    job.for.push(el);
    el.dataset.wantInk = key;
  }
  next();
}
// A button is a paper of its own on the sheet: which sort is said in paper.css by --as (coupon, label, tag)
const room = kind => (kind === 'btn' || kind === 'strip' ? 12 : M),
  outfit = el => {
    for (const b of el.querySelectorAll('.slip:not([data-paper])')) {
      const as = getComputedStyle(b).getPropertyValue('--as').trim() || 'coupon';
      const name = `btn:${as}.${b.textContent.trim()}`;
      let k = name,
        i = 1;
      while (el.querySelector(`[data-paper="${k.replace(/["\\]/g, '\\$&')}"]`)) k = `${name} ${++i}`;
      b.dataset.paper = k;
    }
  };
// A plot as a surveyor would draw it: its outline, its neighbours', and what is to stand on it
function plan(w, id) {
  const [plot, kit] = id.split('.'),
    p = w?.plots[plot];
  if (!p) return { m: 12 };
  const c = p.poly.reduce((a, q) => [a[0] + q[0] / p.poly.length, a[1] + q[1] / p.poly.length], [0, 0]),
    L = q => q.map(([x, y]) => [Math.round((x - c[0]) * 100) / 100, Math.round((y - c[1]) * 100) / 100]);
  return {
    m: 12,
    poly: L(p.poly),
    near: Object.values(w.plots)
      .filter(
        q =>
          q !== p && q.gone == null && q.place === p.place && Math.hypot(q.poly[0][0] - c[0], q.poly[0][1] - c[1]) < 90,
      )
      .slice(0, 14)
      .map(q => L(q.poly)),
  };
}
// How far the letter has to move to lie in the middle: worked out from the page, because its column depends on the
// window
const centre = box => {
  const e = box.querySelector('.letterdesk .post');
  if (e) e.parentNode.style.setProperty('--mid', Math.round(innerWidth / 2 - e.offsetLeft - e.offsetWidth / 2) + 'px');
};
addEventListener('resize', () => {
  const b = document.querySelector('#offers .talks');
  if (b) setTimeout(() => centre(b), 160);
});
// The stamps, and the ticket that asks Garside, come with a letter they can be used on and go with it
export function rackUp(on, garside) {
  const r = document.querySelector('#rack'),
    g = document.querySelector('#garside');
  if (!r) return;
  r.classList.toggle('ready', !!on);
  if (!on) {
    onDesk(null);
    drop();
    if (r.contains(document.activeElement)) document.activeElement.blur();
    for (const b of r.querySelectorAll('.block')) {
      b.setAttribute('aria-disabled', 'true');
      b.tabIndex = -1;
      b.title = '';
    }
  }
  const can = !!(on && garside);
  g.classList.toggle('ready', can);
  g.tabIndex = can ? 0 : -1;
  g.setAttribute('aria-hidden', !can);
  if (!can && document.activeElement === g) g.blur();
}
const wet = new Set();
let drying = 0;
const rewrite = el => {
  wet.add(el);
  drying ||= requestAnimationFrame(() => {
    drying = 0;
    const L = [...wet];
    wet.clear();
    for (const e of L)
      if (e.isConnected) {
        ink(e);
        for (const b of e.querySelectorAll('[data-paper^=btn]'))
          if (!b.dataset.wantInk) {
            lay(b);
            watch.observe(b);
            words.observe(b, { subtree: true, childList: true, characterData: true });
          }
      }
  });
};
const words = new MutationObserver(L => {
  for (const m of L) {
    const e = m.target.nodeType === 3 ? m.target.parentElement : m.target,
      el = e?.closest('[data-paper]');
    if (!el || (!el.dataset.written && !el.dataset.wantInk && el.dataset.blank == null)) continue;
    if (m.type === 'attributes' && e === el) continue;
    if (
      m.type === 'childList' &&
      [...m.addedNodes, ...m.removedNodes].every(n => n.matches?.('.stock, .gloss, .ink, div.chart'))
    )
      continue;
    rewrite(el);
  }
});
const size = (el, kind) => [
  el.offsetWidth,
  ['letter', 'office', 'answer', 'slip', 'order', 'card', 'contract', 'minute', 'objection'].includes(kind)
    ? Math.ceil(el.offsetHeight / 20) * 20
    : el.offsetHeight,
  Math.min(2, Math.max(1, devicePixelRatio || 1)),
];
// early: only see that the sheet is drawn; it goes to nobody yet
function lay(el, early) {
  const w = el.offsetWidth,
    name = el.dataset.paper,
    kind = name.slice(0, name.indexOf(':')),
    id = name.slice(name.indexOf(':') + 1),
    [, h, d] = size(el, kind);
  if (!w || !h) return;
  ink(el, early);
  el.style.setProperty('--tall', h + 'px');
  const key = `${name}|${w}|${h}|${d}|${kind === 'plate' ? world.t : kind === 'letter' ? worn(letterOf(id)) + (el.dataset.fit || '') : kind === 'contract' ? (el.dataset.fit || '') + !!el.querySelector('.corner:not([hidden])') : /^(desk|glass|drawer)$/.test(kind) ? innerWidth + 'x' + innerHeight : ''}`;
  if (el.dataset.laid === key) {
    el.dataset.want = key;
    return;
  }
  const s = kept.get(key);
  if (s) {
    kept.delete(key);
    kept.set(key, s);
    if (!early) {
      el.dataset.want = key;
      put(el, s, key);
    }
    return;
  } // an older drawing that is still to come is no longer wanted
  let job = asked.get(key);
  if (!job) {
    job = {
      n: ++n,
      key,
      name,
      kind,
      id,
      w,
      h,
      d,
      m: room(kind),
      early: true,
      for: [],
      facts:
        kind === 'letter'
          ? {
              ...facts(kind, id),
              fit: parseFloat(el.dataset.fit) || 1,
              tight: /t/.test(el.dataset.fit || ''),
              back: /b/.test(el.dataset.fit || ''),
            }
          : kind === 'contract'
            ? { m: M, ...bend(el) }
            : facts(kind, id),
    };
    asked.set(key, job);
    line.push(job);
  }
  if (!early) {
    job.early = false;
    job.for.push(el);
    el.dataset.want = key;
    if (!el.querySelector(':scope > .stock')) {
      const old = kind !== 'plate' && [...kept.values()].reverse().find(q => q.name === name && !q.under.isConnected);
      old
        ? put(el, old, '')
        : /^(letter|office|answer|slip|order|book|card|cutting|memo|contract|index|envelope|trade|current|bundle|minute|objection)$/.test(
            kind,
          ) && el.classList.add('unlaid');
    }
  }
  next();
}
export function dress(box, w) {
  world = w;
  if (box.classList?.contains('talks') && !box.closest('.ahead')) {
    wire({ dress, world: () => world });
    if (!box.querySelector('.epistle:not(.more), .contract.edit')) rackUp(false);
  }
  const spare = box.closest('.ahead');
  for (const el of box.querySelectorAll('[data-paper]')) outfit(el);
  for (const el of box.querySelectorAll('[data-paper]')) {
    lay(el, !!spare);
    if (!spare) {
      watch.observe(el);
      words.observe(el, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['class', 'disabled', 'hidden'],
      });
    }
  }
}

// Sheets are drawn before they are asked for: a new letter with its answer, terms and estimates, and the cash book. A
// second copy of the offers panel, never seen, lays them out to find how large they are.
let soon = 0,
  spare = null;
const seen = new WeakMap();
export function ahead(w, desk) {
  clearTimeout(soon);
  soon = setTimeout(
    () =>
      (window.requestIdleCallback || setTimeout)(() => scout(w, desk).catch(e => console.warn('Paper: ' + e.stack))),
    250,
  );
}
async function scout(w, desk) {
  spare ||= (async () => {
    const { mount } = await import('../../trade/offer-panel.mjs'),
      box = document.createElement('section'),
      host = document.createElement('section');
    for (const e of [box, host]) {
      e.className = 'big lying ahead';
      e.inert = true;
      e.hidden = true;
      document.body.append(e);
    }
    box.style.padding = '0';
    return { box, host, panel: mount(box, { world: w, paper: offers, onJump() {}, onGood() {}, quiet: true }) };
  })();
  const { box, host, panel } = await spare;
  if (document.hidden || desk.game.world !== w || document.querySelector('.lying:not(.ahead):not([hidden])')) return;
  world = w;
  const size = `${innerWidth}x${innerHeight}@${devicePixelRatio}${desk.game.speed > 2 ? '' : ' ' + w.t}`,
    l = (w.trade?.letters || [])
      .filter(l => l.state === 'open')
      .reverse()
      .slice(0, 3)
      .find(l => seen.get(l) !== size);
  if (l) {
    seen.set(l, size);
    const t = performance.now();
    panel.update(w);
    panel.open(l.id);
    panel.close();
    box.hidden = true;
    stats.scout = Math.max(stats.scout || 0, Math.round(performance.now() - t));
    (stats.scouts ||= []).push(Math.round(performance.now() - t));
    return ahead(w, desk);
  }
  if (desk.game.speed > 2) return;
  const q = desk.q,
    t = performance.now();
  desk.q = null;
  host.hidden = false;
  host.innerHTML = desk.money();
  desk.q = q;
  for (const el of host.querySelectorAll('[data-paper]')) lay(el, true);
  host.innerHTML = '';
  host.hidden = true;
  stats.scout = Math.max(stats.scout || 0, Math.round(performance.now() - t));
  (stats.scouts ||= []).push(Math.round(performance.now() - t));
}

// ---- The offers panel's pieces, laid out ----
const ended = l =>
  `${{ taken: 'Agreed', declined: 'Declined', lapsed: 'Lapsed' }[l.state] || l.state} ${when(l.ended ?? l.until)}`;
// The file: what is done with, the latest first. of: 'letters' or 'notices'. A letter opens again, a notice leads once
// more to what it was about
const filing = ({ of, letters, notices, page, pages }) => {
  const tab = (k, t, n) =>
      `<button type="button" class="link${of === k ? ' on' : ''}" data-file="${k}" aria-pressed="${of === k}">${t} (${n})</button>`,
    turn = (n, t) => (n >= 0 && n < pages ? `<button type="button" class="link" data-leaf="${n}">${t}</button>` : '');
  return `<h3>File</h3><p class="links filing">${tab('letters', 'Letters', letters.n)}${tab('notices', 'Notices', notices.n)}</p>${of === 'letters' ? (letters.L.length ? `<table class="filed"><tbody>${letters.L.map(q => `<tr><td><button type="button" class="link" data-open="${esc(q.id)}">${esc(q.name)}</button> ${esc(told(q.about))}</td><td class="${q.how}">${esc(q.state)}<br>${esc(q.when)}</td></tr>`).join('')}</tbody></table>` : '<p>None.</p>') : notices.L.length ? notices.L.map(q => `<p class="filed"><time>${esc(q.when)}</time> ${q.head ? `<b>${esc(q.head)}.</b> ` : ''}${esc(told(q.text))}${q.rows ? ' ' + q.rows.map(r => `${esc(r[0])} ${esc(r[1])}`).join(', ') + '.' : ''}${q.go ? ` <button type="button" class="link" data-lead="${esc(q.go)}">Show</button>` : ''}</p>`).join('') : '<p>None.</p>'}${pages > 1 ? `<p class="links">${turn(page + 1, 'Earlier')}${turn(page - 1, 'Later')}</p>` : ''}`;
};
const bare = html =>
  html.replace(/ class="(primary|link|bad|)"/g, (_, c) => (c === 'link' ? ' class="link"' : ` class="do ${c}"`));
// A letter has to lie whole above the desk, docket and all. A long one in a low window gets a smaller engraving and a
// slightly smaller hand, then the room kept for Garside, and what still doesn't fit goes on over the page
const SQUEEZE = [1, 0.96, 0.92, 0.88];
function squeeze(box) {
  const c = box.querySelector('.contract');
  if (!c) return;
  const top = Math.min(40, Math.max(0, c.offsetTop + 13)),
    room =
      innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk') || 90) - top - 6;
  for (const k of SQUEEZE) {
    c.style.setProperty('--fit', k);
    c.dataset.fit = k === 1 ? '' : k;
    if (c.offsetHeight <= room) break;
  }
  const S = c.getBoundingClientRect(),
    k = S.width / c.offsetWidth || 1;
  for (const o of c.querySelectorAll('.over')) {
    o.style.left = '0px';
    const out = o.getBoundingClientRect().right - S.right + 20 * k;
    if (out > 0) o.style.left = -Math.round(out / k) + 'px';
  }
}
const FIT = [[1], [0.96], [1, 't'], [0.95, 't'], [0.9, 't'], [1, 'ts'], [0.95, 'ts'], [0.9, 'ts']];
function fit(box) {
  const e = box.querySelector('.letterdesk .epistle:not(.more)');
  if (!e) return;
  whole(e);
  let top = 0;
  for (let q = e; q; q = q.offsetParent) top += q.offsetTop;
  const room =
    innerHeight -
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk') || 90) -
    Math.min(top, 60) -
    4; // where it will lie: it may still be sliding up
  const set = (k, t = '') => {
      e.style.setProperty('--fit', k);
      e.classList.toggle('tight', /t/.test(t));
      e.classList.toggle('snug', /s/.test(t));
      e.dataset.fit = k === 1 && !t ? '' : k + t;
      return e.offsetHeight <= room;
    },
    small = () => parseFloat(getComputedStyle(e.querySelector('.words')).fontSize) < 15.5;
  for (const [k, t] of FIT) if (set(k, t) && !(k < 1 && small())) return;
  e.classList.remove('long');
  set(0.95, 'ts');
  if (small()) set(1, 'ts');
  if (overleaf(e, () => e.offsetHeight <= room)) e.dataset.fit += 'b';
}
document.addEventListener(
  'click',
  e => {
    const b = e.target.closest?.('.epistle .turn');
    if (!b) return;
    e.stopPropagation();
    const box = b.closest('.talks'),
      l = b.closest('.epistle');
    turnBack(l);
    fit(box);
    dress(box, world);
    l.querySelector('.turn')?.focus({ preventScroll: true });
  },
  true,
);
export const goods = mountTrade((box, w) => dress(box, w));
export const offers = {
  dress(box, w) {
    fit(box);
    squeeze(box);
    for (const m of box.querySelectorAll('.imprint.closing')) {
      const e = m.parentNode,
        L = e.getBoundingClientRect(),
        at = L.width && empty(e, L);
      if (at) {
        m.style.left = ((at.x - L.left) / L.width) * 100 + '%';
        m.style.top = ((at.y - L.top) / L.height) * 100 + '%';
      }
    }
    const t = box.querySelector('.estimates table');
    if (t)
      for (const k of [1, 0.94, 0.88, 0.82]) {
        t.style.fontSize = k === 1 ? '' : k + 'em';
        t.classList.toggle('narrow', k < 1);
        if (t.scrollWidth <= t.parentNode.clientWidth + 1) break;
      }
    dress(box, w);
  },
  told,
  closing,
  price: sterling,
  put: () => rackUp(false),
  // The post: an envelope for each letter waiting, and a register of what was agreed
  inbox(w, { letters, bargains, file, owners }) {
    const row = b =>
        `<tr><td><button type="button" class="link" data-open="${esc(b.id)}">${esc(b.name)}</button></td><td>${b.when}</td><td>${esc(b.state)}</td><td>${b.net}</td></tr><tr class="said"><td colspan="4">${esc(told(b.said))}</td></tr>`,
      now = bargains.filter(b => b.state === 'running'),
      env = ({ l, name }) => {
        const from = (l.by || name).split(', ');
        return `<li class="envelope ${house(w, l.to, l.offer.firm).hand}" data-paper="envelope:${esc(l.id)}" style="--dye:${house(w, l.to, l.offer.firm).ink}"><button type="button" data-open="${esc(l.id)}"><b>The Administration</b><span>Marrable</span><small>From ${esc(from[0])}${from[1] ? ', ' + esc(from.slice(1).join(', ')) : ''}. <b class="by">${answerBy(l)}</b></small>${isNew(l) ? '<em class="fresh">New</em>' : ''}</button></li>`;
      };
    return `<div class="papers postdesk"><ul class="post" aria-label="To answer">${letters.map(env).join('')}${callers(
      w,
    )
      .map(c => envelope(w, c, house(w, 'caller-' + c.id)))
      .join(
        '',
      )}${minuted(w)}</ul><section class="office register" data-paper="office:register.fold" aria-label="Letters and bargains"><button type="button" class="corner" data-shut="" title="Close (Esc)">Close</button><p class="form">Administration of the Marrable Country</p><h2>Register of Letters and Bargains</h2><p class="sub">${letters.length + callers(w).length ? `${letters.length + callers(w).length} waiting for an answer` : 'No letters are waiting for an answer.'}</p><label class="row"><b>Write to</b><select data-owner aria-label="Write to"><option value="">an owner</option>${owners}</select></label>${now.length ? `<h3>Running</h3><table><tbody>${now.map(row).join('')}</tbody></table>` : '<h3>Running</h3><p>No promises outstanding.</p>'}${filing(file)}${whose(play.desk, POST)}</section></div>`;
  },
  // What another clause could be, on the empty line of the contract itself. of: { give: [{ k, name, which: [{ i, name
  // }] }], ask: [...] }; at: the kind whose places, roads or goods are to be chosen from, and then those alone
  choices(of, at) {
    const [side, k] = typeof at === 'string' ? at.split('-') : [],
      m = k && of[side].find(m => m.k === k);
    if (m)
      return `<div class="choices which"><h4>${esc(m.name)}</h4>${m.which.map(q => `<button type="button" data-tick="${side}-${q.i}">${esc(q.name)}</button>`).join('')}</div>`;
    const part = (k, t) =>
      of[k].length
        ? `<div><h4>${t}</h4>${of[k].map(m => `<button type="button" ${m.which.length > 1 ? `data-kind="${k}-${m.k}"` : `data-tick="${k}-${m.which[0].i}"`}>${esc(m.name)}${m.which.length === 1 && m.which[0].name ? ', ' + esc(m.which[0].name) : ''}</button>`).join('')}</div>`
        : '';
    return `<div class="choices">${part('give', 'We give')}${part('ask', 'They give')}</div>`;
  },
  forget(from) {
    forget(from);
    turnBack();
  },
  // The letter; behind it the contract, whose edge shows until it is drawn out; and on the right our own papers: the
  // owner's card, and the clerk's estimates
  talks(w, p) {
    const over = p.letter && !p.open;
    const { letter: l0, name, reply } = p,
      l = l0 || { id: 'own-' + p.to, t: w.t, to: p.to, offer: {}, state: 'fresh' },
      their = reply?.says
        ? letter(
            w,
            {
              ...l,
              offer: l.offer.firm ? l.offer : { firm: Object.values(w.firms).find(f => f.owner === l.to)?.id },
              by: l.by,
              t: reply.t ?? w.t,
              docket: reply.docket,
              text: reply.says + (reply.would ? '\n' + reply.would : ''),
            },
            name,
            reply.n || 1,
          )
        : '';
    return `<div class="papers letterdesk${l0 ? '' : ' unasked'}${over ? ' over' : ''}">${l0 ? `<div class="post">${letter(w, l, name, 0, p.docket)}${their ? `<div role="status">${their}</div>` : ''}</div>` : their ? `<div class="post"><div role="status">${their}</div></div>` : '<div class="post"></div>'}
      <div class="middle">${contract(w, p.contract)}${p.open && l0 ? '<button type="button" class="draftpad" data-draft="" data-paper="draft:x"><span>View terms</span></button>' : ''}${p.open && l0 ? `<section class="whoslip" data-paper="memo:who">${whose(play.desk, POST)}</section>` : ''}</div>
      <div class="right"><section class="indexcard" data-paper="index:${esc(p.to)}" aria-label="${esc(name)}, from our file"><h2>${esc(name)}</h2><p class="facts">${p.meta}${p.works}</p><p class="standing">${p.open ? `Answer by ${p.until}. ` : l0 ? `${ended(l0)}. ` : ''}${p.talk.left < 3 && !over ? `${p.talk.left ? `${p.talk.left === 1 ? 'One offer' : 'Two offers'} left.` : 'No offers left.'} ` : ''}We have ${p.purse}.</p><p class="hint" role="status"></p><p class="links">${p.trace}${p.live.join('')}${p.before.length ? `<button type="button" class="link" data-before="" aria-expanded="${!!p.showBefore}">Earlier letters (${p.before.length})</button>` : ''}<button type="button" class="link rub" data-rub="">Rub out all</button><button type="button" class="link" data-inbox="">Letters (${p.inbox})</button></p>${over ? '' : whose(play.desk, POST)}${p.showBefore ? `<ul class="before" aria-label="Earlier letters">${p.before.map(q => `<li>${q.id ? `<button type="button" class="link" data-open="${esc(q.id)}">${esc(q.when)}</button>, ${esc(q.state)}` : `<i>${esc(q.when)}</i> ${esc(told(q.says))}`}</li>`).join('')}</ul>` : ''}</section>
      ${over ? '' : `<section class="working" data-paper="slip:${esc(l.id)}" aria-label="What it might come to"><div class="estimates"></div></section>`}</div></div>`;
  },
  // A letter lies alone, in the middle, until a counterproposal is drafted. drafting(box, on) slides the letter across
  // and brings the terms and the estimates in, or sends them away
  drafting(box, on, w) {
    const g = box.querySelector('.letterdesk');
    box.classList.toggle('drafting', on);
    if (!g) return;
    centre(box);
    for (const e of g.querySelectorAll('.contract, .right')) e.inert = !on;
    const ear = g.querySelector('.contract .corner.undraft'),
      at = g.querySelector('.contract');
    if (ear && ear.hidden === on) {
      ear.hidden = !on;
      if (at.dataset.laid || at.dataset.want) lay(at, !!box.closest('.ahead'));
    }
    const b = box.querySelector('.draftpad');
    if (b) {
      b.tabIndex = on ? -1 : 0;
      b.setAttribute('aria-expanded', on);
    }
  },
  // Which stamps can be used, and whether there is a clean copy to turn back to
  // garside: whether he can be asked. A sheet beside the panel's own (cabinet/caller.mjs) does without him
  state(box, { open, altered, counter, valid, left, fresh, garside = true }) {
    wire({ dress, world: () => world });
    box.classList.toggle('altered', altered);
    if (box.closest('.ahead')) return;
    if (!open && !(fresh && (left > 0 || counter))) return rackUp(false);
    const can = fresh
      ? { agree: counter && !altered, terms: valid && left > 0 && (altered || !counter), decline: false }
      : { agree: open && !altered, terms: open && altered && valid && left > 0, decline: open };
    onDesk(box);
    const WHY = {
      agree: 'We have altered it. Rub that out to agree to theirs',
      terms: 'Alter the terms first',
      decline: '',
    };
    for (const b of document.querySelectorAll('#rack .block')) {
      const ok = can[b.dataset.act];
      b.hidden = !!fresh && b.dataset.act === 'decline';
      b.setAttribute('aria-disabled', !ok);
      b.tabIndex = ok ? 0 : -1;
      if (!ok && document.activeElement === b) b.blur();
      b.title = ok
        ? ''
        : b.dataset.act === 'terms' && altered
          ? left > 0
            ? 'These terms can’t be offered'
            : 'No offers left'
          : WHY[b.dataset.act];
    }
    rackUp(true, garside && open && !box.querySelector('.minute .his'));
  },
  imprint(box, l, w, on) {
    const e = box.querySelector(on ? '.contract' : '.epistle:not(.more)');
    if (!e) return;
    for (const m of e.querySelectorAll('.imprint')) m.remove();
    e.insertAdjacentHTML(
      'beforeend',
      marks({ ...l, id: l.id + (on ? 'c' : ''), desk: { marks: (l.desk?.marks || []).filter(m => !on === !m.on) } }),
    );
    dress(e, w);
  },
  away,
  // A bargain is its contract, signed by both and stamped, with the letter it came with, and how it has gone since on a
  // slip of ours
  bargain: (w, { letter: l, name, html, contract: c }) =>
    `<div class="papers letterdesk ${l ? '' : 'unasked'}"><div class="post">${l ? letter(w, l, name) : ''}</div><div class="middle">${contract(w, { ...c, close: l ? '' : 'data-shut=""' })}</div><div class="right"><section class="working kept" data-paper="slip:${esc(c.id)}" aria-label="How it has gone">${bare(html)}<p class="links"><button type="button" class="link" data-inbox="">Letters</button></p></section></div></div>`,
};
addEventListener('click', signing, true);
export { money, ROW, frame, quantity, signed };
// For a letter that isn't one of trade's
export const post = { letter, house, says };
export { survey, SHEET } from './survey.mjs';
export { records } from './records.mjs';
