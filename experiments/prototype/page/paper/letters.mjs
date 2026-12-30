// Letters: whose paper, whose pen. A correspondent keeps the same stationery and hand all their life; each letter has its own folds, marks and dog ears, seeded from its id.
// The words are the game's own. Only the greeting and the printed heading are added, and the heading says nothing the record doesn't.
import { hash, dice, ring, spill, thumb } from './stock.mjs'; import { millPlate, stamp, setDown, lace, pin } from './print.mjs';
import { esc, when, told, MONTHS } from '../words.mjs';
const pick = (r, a) => a[r() * a.length | 0];

// Everything about a correspondent that shows. hand: a class in paper.css. head(w, firm) -> the printed heading, or nothing
const INK = { blueblack: '#23283f', iron: '#33291f', violet: '#46366f', brown: '#4d3420', black: '#22201d' };
const HOUSE = {
  works: { hand: 'legal', ink: INK.blueblack, sheet: { base: '#f7f0df', laid: 1, edges: { all: 'cut' }, tan: .55, crumple: .32, fox: .3 }, folds: { h: [.335, .668] }, plate: true },
  coal: { hand: 'typed', ink: '#2f2b3d', sheet: { base: '#eeebe1', edges: { all: 'cut' }, tan: .5, crumple: .5, rag: .5, fox: .1 }, folds: { h: [.34, .67] }, smut: [34, 32, 32] },
  foundry: { hand: 'plain', ink: INK.iron, sheet: { base: '#eedfc0', edges: { all: 'worn' }, tan: .9, crumple: .6, rag: .7, fox: .2, nicks: 2 }, folds: { h: [.5], v: [.5] }, smut: [40, 34, 28] },
  brickworks: { hand: 'plain', ink: INK.brown, sheet: { base: '#f0e2c6', edges: { all: 'worn' }, tan: .8, crumple: .55, rag: .8, fox: .3, nicks: 2 }, folds: { h: [.34, .67] }, smut: [150, 78, 46] },
  brewery: { hand: 'legal', ink: INK.violet, sheet: { base: '#f5e9cd', laid: .7, edges: { all: 'cut' }, tan: .6, crumple: .35, fox: .3 }, folds: { h: [.5], v: [.5] }, wet: true },
  farm: { hand: 'school', ink: INK.brown, sheet: { base: '#efe5ca', edges: { all: 'worn', l: 'torn' }, tan: 1.15, crumple: .95, rag: .55, fox: .7, nicks: 5, tone: .5, tooth: 2.2 }, folds: { h: [.5], v: [.5] }, ruled: true, smut: [92, 66, 38], ear: 1, wet: true },
  person: { hand: 'fine', ink: INK.black, sheet: { base: '#fbf6ea', laid: .5, edges: { all: 'deckle' }, tan: .3, crumple: .18, fox: .15 }, folds: { h: [.5] } },
  agents: { hand: 'fine', ink: INK.blueblack, sheet: { base: '#e3e7e2', core: '#eeefe8', laid: 1.1, edges: { all: 'cut' }, tan: .45, crumple: .25, fox: .3 }, folds: { h: [.25, .5, .75] }, margin: true },
  shops: { hand: 'plain', ink: INK.violet, sheet: { base: '#f3dfcb', edges: { all: 'worn' }, tan: .7, crumple: .5, rag: .4, fox: .2, nicks: 1 }, folds: { h: [.34, .67] } },
};
export function house(w, id, firm) {
  const f = firm && w.firms[firm], way = f?.way || '', p = w.parties[id]; if (id.startsWith('shops:')) return HOUSE.shops; if (id === 'landlords') return HOUSE.agents; if (p?.kind === 'farm') return HOUSE.farm; if (p?.kind === 'person') return HOUSE.person;
  return HOUSE[way] || (/coal|ore|stone|clay|salt|sand/.test(way) ? HOUSE.coal : HOUSE.works);
}

// Words as they leave a pen. It is dipped, writes dark, and fades evenly along the line until it is dipped again: at the end of a sentence or a clause if it is getting dry, otherwise when it is empty.
// `left` carries the ink from one line of the letter to the next. A typewriter has a ribbon instead: every word much alike.
export function inked(text, seed, hand, left = { ink: 0 }) {
  const r = dice('ink' + seed), typed = hand === 'typed'; let holds = 64 + r() * 22; return text.split(/\s+/).map((s, i, L) => {
    const ends = /[.;:?!]$/.test(L[i - 1] || ''), pause = /,$/.test(L[i - 1] || ''), u = left.ink / holds; if (!typed && (u > 1 || (ends && u > .5) || (pause && u > .72))) { left.ink = 0; holds = 64 + r() * 22; }
    const at = typed ? .9 + (r() - .5) * .1 : 1 - .3 * Math.min(1, (left.ink + s.length / 2) / holds) ** 1.25; left.ink += s.length + .6; return `<span class="${/\d/.test(s) ? 'fig' : ''}" style="--i:${at.toFixed(3)};--y:${((r() - .5) * 1.7).toFixed(1)}px;--r:${((r() - .5) * 1.5).toFixed(2)}deg">${esc(s)}</span>`;
  }).join(' ');
}
const FLOURISH = [['M4 14C40 4 96 3 168 9 120 8 70 12 34 20'], ['M8 12C60 20 130 16 176 4 150 14 120 22 96 20 84 18 92 12 108 13'], ['M3 9C50 15 110 14 172 8']];

// A letter as it lies on the desk. l: the letter from trade/, or a later reply of theirs (`more`: which reply it is)
export function letter(w, l, name, more = 0) {
  const o = l.offer, H = house(w, l.to, o.firm), f = o.firm && w.firms[o.firm], place = f?.place || w.parties[l.to]?.place || (l.to.startsWith('shops:') ? l.to.slice(6) : ''), at = place ? w.places[place].name : '', seed = l.id + '.' + more, r = dice('sig' + l.to);
  const head = more ? '' : f && w.parties[l.to]?.kind === 'company' ? `<header class="lh ${H.plate ? 'plate' : ''}"><i class="gap"></i><b>${esc(name)}</b><span>${esc(f.way.replace(/^./, c => c.toUpperCase()))}</span><em>${esc(at)}</em></header>` : l.to === 'landlords' ? `<header class="lh agents"><b>${esc(name)}</b></header>` : l.to.startsWith('shops:') ? `<header class="lh"><b>${esc(name)}</b></header>` : '';
  const m = (l.t + 2) % 12, year = 1904 + Math.floor((l.t + 2) / 12); return `<article class="epistle ${H.hand} ${more ? 'more' : ''} ${H.ruled ? 'ruled' : ''}" data-paper="letter:${esc(seed)}" style="--pen:${H.ink}" aria-label="Letter from ${esc(name)}">${head}<p class="from">${at && !head ? esc(at) + ', ' : ''}${MONTHS[m]} <span class="fig">${year}</span></p>${more ? '' : `<p class="sal">${inked('To the Administration,', seed + 's', H.hand)}</p>`}<p class="words">${inked(told(l.text), seed, H.hand)}</p><p class="sign">${esc(name)}<svg viewBox="0 0 180 24" aria-hidden="true"><path d="${pick(r, FLOURISH)[0]}"/></svg></p></article>`;
}

// What the sheet under it looks like
export function letterStock(w, l, seed, W, h, dpr) {
  const H = house(w, l.to, l.offer.firm), r = dice(seed), more = !seed.endsWith('.0'), marks = [], age = Math.min(3, Math.floor((w.t - l.t) / 6)), smut = (n, dark) => { for (let i = 0; i < n; i++) { const e = r() * 4 | 0, u = .12 + r() * .76; marks.push({ img: thumb(seed + i, 20 + r() * 9, H.smut || [70, 50, 30], dark), x: e === 0 ? 16 + r() * 14 : e === 1 ? W - 16 - r() * 14 : u * W, y: e < 2 ? u * h : e === 2 ? 20 + r() * 10 : h - 22 - r() * 14, turn: r() * 6.28 }); } };
  if (H.smut) smut(2 + (r() * 3 | 0) + Math.min(2, age), 1.25); else if (r() < .5) smut(1, .6);
  const c = dice('cup' + seed); if (!more && c() < (H.wet ? .36 : .15)) { const R = W * (.145 + c() * .03), x = W * (.52 + c() * .46), y = h * (.24 + c() * .34), dark = .85 + c() * .3; marks.push({ img: ring(seed, R, { k: dpr, dark }), x, y }); if (c() < .3) marks.push({ img: ring(seed + 'b', R, { k: dpr, dark: dark * .5 }), x: x - R * (.3 + c() * .5), y: y + R * (c() - .4) }); } else if (r() < .4) marks.push({ img: spill(seed, 9 + r() * 13, { dark: .8 }), x: W * (.12 + r() * .76), y: h * (.7 + r() * .22) });
  const F = H.folds, off = p => p + (r() - .5) * .014, dog = !more && r() < (H.ear || .45) ? { at: r() < .6 ? 'tr' : 'br', size: H.ear ? 40 : 25 } : null;
  return { w: W, h, seed, ...H.sheet, folds: more ? { h: [off(.5)] } : { h: F.h.map(off), v: (F.v || []).map(off) }, dog, marks, worn: Math.min(1, (H.sheet.crumple || .4) + .12 * age), turn: (r() < .5 ? -1 : 1) * (.35 + r() * .7), print: (x, a, b) => {
    if (H.ruled) { const g = 31, from = 57; x.strokeStyle = 'rgba(74,104,150,.42)'; x.lineWidth = .8; for (let y = from; y < b - 6; y += g) { x.beginPath(); x.moveTo(-4, y); x.lineTo(a + 4, y + .8); x.stroke(); } x.strokeStyle = 'rgba(178,58,48,.45)'; for (const u of [44, 46.4]) { x.beginPath(); x.moveTo(u, -4); x.lineTo(u + .5, b + 4); x.stroke(); } x.fillStyle = 'rgba(48,32,14,.75)'; for (const y of [.13, .3, .5, .7, .87]) { x.beginPath(); x.ellipse(8, y * b, 1.3, 1.9, 0, 0, 7); x.fill(); } }
    if (H.margin) { x.strokeStyle = 'rgba(170,52,44,.5)'; x.lineWidth = .8; for (const u of [50, 52.6]) { x.beginPath(); x.moveTo(u, -4); x.lineTo(u, b + 4); x.stroke(); } }
    if (H.plate && !more) { const pw = Math.min(232, a * .425); x.save(); x.translate(26, 20); millPlate(x, pw, l.to, '#2a2a30', H.sheet.base); x.restore(); x.strokeStyle = '#2a2a30'; }
    if (!more) { const m = (l.t + 2) % 12, s = stamp([['ADMINISTRATION', 7.6, .24, .8], [`${MONTHS[m].slice(0, 3).toUpperCase()} ${1904 + Math.floor((l.t + 2) / 12)}`, 13, .5, 1.3], ['RECEIVED', 7.6, .77, 1.6]], l.id, { w: 110, h: 46, ink: '#6a3f8c', dpr: 2 }); setDown(x, s, a * .25 + r() * 16, H.plate || H.smut && !H.ruled ? (H.plate ? 156 : 142) + Math.max(0, a - 460) * .22 + r() * 5 : b * .56 + r() * 10, -.05 - r() * .15, .95); }
  } };
}

// Our own side: blue official foolscap, laced at the corner, and Garside's working paper pinned over it
export const officeStock = (seed, w, h) => ({ w, h, seed, base: '#dbe3de', core: '#eef0ea', laid: 1.2, edges: { all: 'cut' }, tan: .5, crumple: .28, fox: .25, tone: .25, folds: { h: [.36] }, worn: .1, turn: .5, print: (x, a, b, r) => { x.strokeStyle = 'rgba(168,54,46,.42)'; x.lineWidth = .8; for (const u of [30, 32.6]) { x.beginPath(); x.moveTo(u, -4); x.lineTo(u + .4, b + 4); x.stroke(); } lace(x, 13, 14, r); } });
export const cupped = (seed, H) => dice('cup' + seed)() < (H?.wet ? .36 : .15);
export const slipStock = (seed, w, h, dpr = 1) => ({ w, h, seed, base: '#f3e5bd', edges: { all: 'cut', b: 'torn' }, tan: .7, crumple: .5, rag: .6, fox: .2, worn: .3, turn: -1.1, marks: [{ img: thumb(seed, 22, [60, 50, 60], .8), x: w - 28, y: h * .62, turn: .5 }, ...(c => c() < .2 ? [{ img: ring(seed, w * (.17 + c() * .03), { k: dpr, dark: .8 + c() * .25 }), x: w * (.72 + c() * .25), y: h * (.72 + c() * .2) }] : [])(dice('cup' + seed))], print: (x, a) => pin(x, a / 2 + 4, 13, -.08) });
export const answerStock = (seed, w, h) => ({ w, h, seed, base: '#e2e8e2', core: '#f0f2ec', laid: 1, edges: { all: 'cut', t: 'torn' }, tan: .35, crumple: .22, turn: .8, shadow: .85, print: x => pin(x, 40, 14, -.5, 34) });
export { when };
