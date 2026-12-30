// The desk: screens as objects of 1904, not panels. For now two samples, a letter with our answer and the cash book, and only with ?paper=1.
// main.mjs loads this, hands `offers` to the offers panel as opts.paper, and calls dress() after it writes a sheet. An element with data-paper="kind:id" gets its paper from here:
// drawn once for its size by a worker, kept, and put back when the words are written again. Until it comes, a sheet lies there plain, or in the last paper it had.
import { tiles, canvas, soft, dice, M } from './stock.mjs'; import { letter } from './letters.mjs'; import { money, plateRows, readChart, ROW } from './ledger.mjs'; import { draw } from './draw.mjs';
import { esc, sterling, told } from '../words.mjs';

const root = document.documentElement; let world = null; export const stats = { drawn: [] };
const FACES = ['400 16px "Old Standard"', '700 16px "Old Standard"', 'italic 400 16px "Old Standard"', '16px Meddon', '16px "Belle Aurore"', '16px Cedarville', '16px "Meddon 1"', '16px "Cedarville 1"', '16px "Aurore 1"', '16px "Petit Formal"', '16px "Cutive Mono"'];
export async function start() {
  await new Promise((yes, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./paper.css', import.meta.url); l.onload = yes; l.onerror = () => no(Error('paper.css is missing')); document.head.append(l); }); document.body.classList.add('paper');
  await Promise.all(FACES.map(f => document.fonts.load(f, 'a1'))); const t = performance.now(); hire(); tiles(); buttons(); stats.tiles = Math.round(performance.now() - t);
}

// ---- Slips of card for buttons: drawn once in each state, stretched by border-image ----
const face = (name, c) => root.style.setProperty(name, `url(${c.toDataURL()})`);
function buttons() {
  const W = 132, H = 52, o = 7, k = 2, r0 = 'slip', t = tiles(); for (const [name, red] of [['slip', 0], ['seal', 1]]) for (const state of ['up', 'over', 'down', 'off']) {
    const c = canvas(W * k, H * k), x = soft(c), r = dice(r0 + name), w = W - o * 2, h = H - o * 2, y0 = state === 'down' ? 1 : state === 'over' ? -1 : 0; x.scale(k, k); x.translate(o, o + y0); const e = (n, a) => Array.from({ length: n }, () => (r() - .5) * a), T = e(12, .8), B = e(12, .9), path = () => { x.beginPath(); T.forEach((v, i) => x.lineTo(i / 11 * w, v)); B.forEach((v, i) => x.lineTo(w - i / 11 * w, h + v)); x.closePath(); };
    x.save(); x.fillStyle = '#fff'; for (const [b, y, a] of state === 'off' ? [[1.5, .5, .25]] : state === 'down' ? [[1.2, .4, .6]] : state === 'over' ? [[2, 1.4, .5], [8, 5, .42]] : [[1.6, 1, .55], [5, 2.6, .3]]) { x.shadowColor = `rgba(30,18,4,${a})`; x.shadowBlur = b * k; x.shadowOffsetX = y * .4 * k; x.shadowOffsetY = y * k; path(); x.fill(); } x.restore();
    x.save(); path(); x.clip(); x.fillStyle = state === 'off' ? '#ddd2b6' : state === 'down' ? '#e4d3a6' : state === 'over' ? '#fdf5df' : '#f6ebcf'; x.fillRect(-2, -2, w + 4, h + 4); x.globalCompositeOperation = 'multiply'; x.fillStyle = x.createPattern(t.tooth, 'repeat'); x.fillRect(-2, -2, w + 4, h + 4); x.globalCompositeOperation = 'source-over';
    if (red) { x.fillStyle = state === 'off' ? '#a98d79' : state === 'down' ? '#5f1a14' : state === 'over' ? '#9c3126' : '#842820'; x.fillRect(3, 3, w - 6, h - 6); x.fillStyle = 'rgba(246,235,207,.28)'; for (let i = 0; i < 130; i++) x.fillRect(3 + r() * (w - 6), 3 + r() * (h - 6), .5 + r() * .7, .5 + r() * .5); x.strokeStyle = 'rgba(250,238,210,.75)'; x.lineWidth = .8; x.strokeRect(5.6, 5.6, w - 11.2, h - 11.2); }
    else { x.strokeStyle = state === 'off' ? 'rgba(70,52,28,.35)' : 'rgba(52,36,18,.85)'; x.lineWidth = 1.2; x.strokeRect(3.4, 3.4, w - 6.8, h - 6.8); x.lineWidth = .45; x.strokeRect(5.8, 5.8, w - 11.6, h - 11.6); } if (state === 'down') { const g = x.createLinearGradient(0, 0, 0, 9); g.addColorStop(0, 'rgba(40,22,4,.4)'); g.addColorStop(1, 'rgba(40,22,4,0)'); x.fillStyle = g; x.fillRect(0, -1, w, 10); } else { x.strokeStyle = 'rgba(255,253,244,.8)'; x.lineWidth = .8; x.beginPath(); x.moveTo(0, .7); x.lineTo(w, .7); x.stroke(); } x.restore(); face(`--${name}-${state}`, c);
  }
  // A boxwood rule to slide along, and the brass cursor on it
  const c = canvas(400, 40), x = soft(c), r = dice('rule'); x.scale(2, 2); const g = x.createLinearGradient(0, 3, 0, 17); g.addColorStop(0, '#e9cf92'); g.addColorStop(.2, '#d9b870'); g.addColorStop(1, '#b08a48'); x.fillStyle = g; x.beginPath(); x.roundRect(.5, 3, 199, 14, 1.5); x.fill(); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(110,70,20,${.05 + r() * .13})`; x.lineWidth = .4 + r() * .5; const y = 4 + r() * 12, u = r() * 160; x.beginPath(); x.moveTo(u, y); x.lineTo(Math.min(199, u + 20 + r() * 80), y + (r() - .5)); x.stroke(); } x.strokeStyle = 'rgba(58,34,10,.85)'; for (let i = 0; i <= 40; i++) { x.lineWidth = i % 10 ? .6 : .9; const u = 4 + i * 4.8; x.beginPath(); x.moveTo(u, 3.4); x.lineTo(u, i % 10 === 0 ? 11 : i % 5 === 0 ? 9 : 7); x.stroke(); } x.strokeStyle = 'rgba(255,240,200,.6)'; x.lineWidth = .7; x.beginPath(); x.moveTo(1, 3.6); x.lineTo(199, 3.6); x.stroke(); x.strokeStyle = 'rgba(70,40,10,.7)'; x.beginPath(); x.moveTo(1, 16.8); x.lineTo(199, 16.8); x.stroke(); face('--rule-face', c);
  const b = canvas(36, 56), y = soft(b); y.scale(2, 2); y.shadowColor = 'rgba(30,16,2,.6)'; y.shadowBlur = 4; y.shadowOffsetY = 2.5; y.shadowOffsetX = 1.5; const q = y.createLinearGradient(2, 0, 16, 0); q.addColorStop(0, '#8a6726'); q.addColorStop(.25, '#f7e3a0'); q.addColorStop(.5, '#cfa64c'); q.addColorStop(1, '#7c5a1f'); y.fillStyle = q; y.beginPath(); y.moveTo(3, 3); y.lineTo(15, 3); y.lineTo(15, 19); y.lineTo(9, 25); y.lineTo(3, 19); y.closePath(); y.fill(); y.shadowColor = 'transparent'; y.strokeStyle = 'rgba(60,38,8,.9)'; y.lineWidth = .8; y.stroke(); y.strokeStyle = 'rgba(48,28,4,.9)'; y.beginPath(); y.moveTo(9, 8); y.lineTo(9, 24); y.stroke(); face('--cursor-face', b);
}

// ---- The draughtsmen: two workers, one sheet at a time each. What is on the desk goes first, and the second never draws ahead, so he is free when a sheet is wanted at once ----
let staff = [], n = 0; const line = [], by = new URLSearchParams(location.search).get('paper');
function hire() { if (by === 'page' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !OffscreenCanvas.prototype.transferToImageBitmap) return; try { for (let i = 0; i < 2; i++) { const m = { w: new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' }), job: null, spare: i > 0 }; staff.push(m); m.w.onmessage = e => done(m, e.data); m.w.onerror = e => { e.preventDefault?.(); fire(e.message); }; } } catch (e) { fire(e.message); } }
function fire(why) { console.warn('Paper is drawn in the page: ' + why); const was = staff; staff = []; for (const m of was) { m.w.terminate(); if (m.job) line.unshift(m.job); } next(); } // a browser whose workers can't draw: do it here
function done(m, r) { const job = m.job; if (!job || r.n !== job.n) return; if (r.error) return fire(r.error); m.job = null; const hang = b => { if (!b) return null; const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('bitmaprenderer').transferFromImageBitmap(b); return c; }; finish(job, { under: hang(r.under), over: hang(r.over), chart: r.chart, rows: r.rows }, r.ms); next(); }
const take = spare => { const i = line.findIndex(j => !j.early); return i >= 0 ? line.splice(i, 1)[0] : spare ? null : line.shift(); };
let drawing = false; function next() {
  if (staff.length) { for (const m of [...staff].reverse()) { if (m.job) continue; const j = take(m.spare); if (!j) continue; m.job = j; m.w.postMessage({ n: j.n, kind: j.kind, id: j.id, w: j.w, h: j.h, d: j.d, facts: j.facts }); } return; }
  if (drawing || !line.length) return; const j = take(false), go = () => { const t = performance.now(); try { finish(j, draw(j.kind, j.id, j.w, j.h, j.d, j.facts), performance.now() - t); } finally { drawing = false; } next(); }; drawing = true; j.early ? (window.requestIdleCallback || setTimeout)(go) : go();
}
function finish(job, s, ms) {
  for (const [c, cls] of [[s.under, 'stock'], [s.over, 'gloss']]) if (c) { c.className = cls; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${-M}px;top:${-M}px;width:${job.w + 2 * M}px;height:${job.h + 2 * M}px`; } stats.drawn.push([job.kind, job.w, job.h, job.d, Math.round(ms), job.early ? 'ahead' : 'asked']); if (stats.drawn.length > 80) stats.drawn.shift(); kept.set(job.key, s); s.name = job.name; asked.delete(job.key); let px = 0;
  for (const [k, q] of [...kept].reverse()) { px += (q.under.width * q.under.height + (q.over ? q.over.width * q.over.height : 0)) / 1e6; if (px > 28 && k !== job.key && !q.under.isConnected) kept.delete(k); } stats.mpx = +px.toFixed(1); for (const el of job.for) if (el.isConnected && el.dataset.want === job.key) put(el, s, job.key); // 28 megapixels are 110 MB, and what is on the desk besides
}

// ---- Paper for whatever has just been written ----
const kept = new Map(), asked = new Map(), watch = new ResizeObserver(L => { for (const { target } of L) if (target.isConnected) lay(target); else watch.unobserve(target); });
const letterOf = seed => world.trade.letters.find(l => l.id === seed.split('.')[0]), worn = l => Math.min(3, Math.floor((world.t - l.t) / 6));
function facts(kind, id) { // only what a sheet needs from the world
  if (kind === 'plate') return { rows: plateRows(world) }; if (kind !== 'letter') return {}; const { id: i, t, to, offer: { firm } } = letterOf(id), p = world.parties[to], f = world.firms[firm]; return { t: world.t, letter: { id: i, t, to, offer: { firm } }, parties: p ? { [to]: { kind: p.kind } } : {}, firms: f ? { [firm]: { way: f.way } } : {} };
}
function put(el, s, key) { for (const c of [...el.children]) if (c.matches('.stock, .gloss, .chart')) c.remove(); el.prepend(s.under); if (s.over) el.append(s.over); el.classList.remove('unlaid'); el.dataset.laid = key; if (s.chart) { const g = document.createElement('div'); g.className = 'chart'; g.innerHTML = s.chart.svg; el.append(g); readChart(el, s); } }
// early: only see that the sheet is drawn; it goes to nobody yet
function lay(el, early) {
  const w = el.offsetWidth, name = el.dataset.paper, kind = name.slice(0, name.indexOf(':')), id = name.slice(name.indexOf(':') + 1), whole = kind === 'book' || kind === 'plate', h = whole ? el.offsetHeight : Math.ceil(el.offsetHeight / 20) * 20, d = Math.min(2, Math.max(1, devicePixelRatio || 1)); if (!w || !h) return;
  const key = `${name}|${w}|${h}|${d}|${kind === 'plate' ? world.t : kind === 'letter' ? worn(letterOf(id)) : ''}`; if (el.dataset.laid === key) return; const s = kept.get(key); if (s) { kept.delete(key); kept.set(key, s); if (!early) put(el, s, key); return; }
  let job = asked.get(key); if (!job) { job = { n: ++n, key, name, kind, id, w, h, d, early: true, for: [], facts: facts(kind, id) }; asked.set(key, job); line.push(job); } if (!early) { job.early = false; job.for.push(el); el.dataset.want = key; if (!el.querySelector(':scope > .stock')) { const old = kind !== 'plate' && [...kept.values()].reverse().find(q => q.name === name && !q.under.isConnected); old ? put(el, old, '') : el.classList.add('unlaid'); } } next();
}
export function dress(box, w) { world = w; const spare = box.closest('.ahead'); for (const el of box.querySelectorAll('[data-paper]')) { lay(el, !!spare); if (!spare) watch.observe(el); } }

// Sheets are drawn before they are asked for: a new letter with its answer, terms and estimates, and the cash book. A second copy of the offers panel, never seen, lays them out to find how large they are.
let soon = 0, spare = null; const seen = new WeakMap(); export function ahead(w, desk) { clearTimeout(soon); soon = setTimeout(() => (window.requestIdleCallback || setTimeout)(() => scout(w, desk).catch(e => console.warn('Paper: ' + e.stack))), 250); }
async function scout(w, desk) {
  spare ||= (async () => { const { mount } = await import('../../trade/offer-panel.mjs'), box = document.createElement('section'), host = document.createElement('section'); for (const e of [box, host]) { e.className = 'big lying ahead'; e.inert = true; e.hidden = true; document.body.append(e); } box.style.padding = '0'; return { box, host, panel: mount(box, { world: w, paper: offers, onJump() {}, onGood() {} }) }; })(); const { box, host, panel } = await spare; if (document.hidden || desk.game.world !== w || document.querySelector('.lying:not(.ahead):not([hidden])')) return; world = w;
  const size = `${innerWidth}x${innerHeight}@${devicePixelRatio}${desk.game.speed > 2 ? '' : ' ' + w.t}`, l = (w.trade?.letters || []).filter(l => l.state === 'open').reverse().slice(0, 3).find(l => seen.get(l) !== size); if (l) { seen.set(l, size); const t = performance.now(); panel.update(w); panel.open(l.id); panel.close(); box.hidden = true; stats.scout = Math.max(stats.scout || 0, Math.round(performance.now() - t)); return ahead(w, desk); }
  if (desk.game.speed > 2 || !desk.acts) return; const q = desk.q, t = performance.now(); desk.q = null; host.hidden = false; host.innerHTML = desk.money(); desk.q = q; for (const el of host.querySelectorAll('[data-paper]')) lay(el, true); host.innerHTML = ''; host.hidden = true; stats.scout = Math.max(stats.scout || 0, Math.round(performance.now() - t));
}

// ---- The offers panel's pieces, laid out ----
const bare = html => html.replace(/ class="(primary|link|bad|)"/g, (_, c) => c === 'link' ? ' class="link"' : ` class="slip ${c === 'primary' ? 'seal' : c}"`);
export const offers = {
  dress, told, price: sterling,
  talks(w, p) {
    const { letter: l, name, reply } = p, their = reply?.says ? letter(w, { ...l, t: w.t, text: reply.says + (reply.would ? ' ' + reply.would : '') }, name, p.earlier.length) : '';
    return `<div class="papers"><div class="post">${letter(w, l, name)}${their ? `<div role="status">${their}</div>` : ''}
        <section class="answer" data-paper="answer:${esc(l.id)}" aria-label="Our answer"><p class="sentence"></p><p class="hint" role="status"></p><div class="advice">${p.advice ? esc(p.advice) : ''}</div>
        <div class="row actions">${reply?.terms ? `<button type="button" class="slip" data-take="${esc(l.to)}">Use their terms</button>` : ''}<button type="button" class="slip seal" data-send="${esc(l.to)}">Send &amp; sign if agreed</button><button type="button" class="slip" data-advice="${esc(l.to)}">Ask Garside first</button>${p.open ? `<button type="button" class="slip" data-decline="${esc(l.id)}">Decline</button>` : ''}</div>
        <p class="muted">${p.left}${p.open ? ` They want an answer by ${p.until}.` : ''}</p></section></div>
      <section class="office" data-paper="office:${esc(l.id)}" aria-label="The terms"><button type="button" class="slip shut" data-shut="" title="Close (Esc)">Put away</button>
        <p class="form">Administration of the Marrable Country</p><h2>Terms with ${esc(name)}</h2><p class="meta">${p.meta}</p>${p.works}
        ${p.open ? '' : '<p class="bad">That letter is closed. These would be fresh terms.</p>'}<div class="deal"><div class="side">${p.give}</div><div class="side">${p.ask}</div>${p.duration}</div>
        <p class="links">${p.open ? `<button type="button" class="link" data-original="${esc(l.id)}">Restore their terms</button>` : ''}${p.trace}${p.live.join('')}<button type="button" class="link" data-inbox="">All letters (${p.inbox}) and bargains</button></p></section>
      <section class="working" data-paper="slip:${esc(l.id)}" aria-label="What it might come to"><div class="estimates"></div></section></div>`;
  },
  bargain: (w, { letter: l, name, html }) => `<div class="papers"><div class="post">${letter(w, l, name)}</div><section class="office signed" data-paper="office:${esc(l.id)}" aria-label="The bargain"><button type="button" class="slip shut" data-shut="" title="Close (Esc)">Put away</button><p class="form">Administration of the Marrable Country</p>${bare(html)}<p class="links"><button type="button" class="link" data-inbox="">All letters and bargains</button></p></section></div>`,
};
export { money, ROW };
