// Letters: whose paper, whose pen. A correspondent keeps the same stationery and hand all their life; each letter has
// its own folds, marks and dog ears, seeded from its id.
// The words are the game's own. Only the greeting and the printed heading are added, and the heading says nothing the
// record doesn't.
import { hash, dice, ring, spill, thumb } from './stock.mjs';
import { millPlate, lace, pin } from './print.mjs';
import { dateAt, esc, when, told, MONTHS } from '../words.mjs';
const pick = (r, a) => a[(r() * a.length) | 0];

// Everything about a correspondent that shows. hand: a class in paper.css. head(w, firm) -> the printed heading, or
// nothing
const INK = { blueblack: '#23283f', iron: '#33291f', violet: '#46366f', brown: '#4d3420', black: '#22201d' };
const HOUSE = {
  works: {
    manner: 'firm',
    hand: 'legal',
    ink: 'blueblack',
    sheet: { base: '#f7f0df', laid: 1, edges: { all: 'cut' }, tan: 0.55, crumple: 0.32, fox: 0.3 },
    folds: { h: [0.335, 0.668] },
    plate: true,
  },
  coal: {
    hand: 'typed',
    ink: 'ribbon',
    sheet: { base: '#eeebe1', edges: { all: 'cut' }, tan: 0.5, crumple: 0.5, rag: 0.5, fox: 0.1 },
    folds: { h: [0.34, 0.67] },
    smut: [34, 32, 32],
  },
  foundry: {
    manner: 'heavy',
    hand: 'plain',
    ink: 'iron',
    sheet: { base: '#eedfc0', edges: { all: 'worn' }, tan: 0.9, crumple: 0.6, rag: 0.7, fox: 0.2, nicks: 2 },
    folds: { h: [0.5], v: [0.5] },
    smut: [40, 34, 28],
  },
  brickworks: {
    manner: 'heavy',
    hand: 'plain',
    ink: 'brown',
    sheet: { base: '#f0e2c6', edges: { all: 'worn' }, tan: 0.8, crumple: 0.55, rag: 0.8, fox: 0.3, nicks: 2 },
    folds: { h: [0.34, 0.67] },
    smut: [150, 78, 46],
  },
  brewery: {
    manner: 'clerk',
    hand: 'legal',
    ink: 'violet',
    sheet: { base: '#f5e9cd', laid: 0.7, edges: { all: 'cut' }, tan: 0.6, crumple: 0.35, fox: 0.3 },
    folds: { h: [0.5], v: [0.5] },
    wet: true,
  },
  farm: {
    manner: 'climbing',
    hand: 'school',
    ink: 'brown',
    sheet: {
      base: '#efe5ca',
      edges: { all: 'worn', l: 'torn' },
      tan: 1.15,
      crumple: 0.95,
      rag: 0.55,
      fox: 0.7,
      nicks: 5,
      tone: 0.5,
      tooth: 2.2,
    },
    folds: { h: [0.5], v: [0.5] },
    ruled: true,
    smut: [92, 66, 38],
    ear: 1,
    wet: true,
  },
  person: {
    manner: 'fine',
    hand: 'fine',
    ink: 'black',
    sheet: { base: '#fbf6ea', laid: 0.5, edges: { all: 'deckle' }, tan: 0.3, crumple: 0.18, fox: 0.15 },
    folds: { h: [0.5] },
  },
  agents: {
    manner: 'fine',
    hand: 'fine',
    ink: 'blueblack',
    sheet: { base: '#e3e7e2', core: '#eeefe8', laid: 1.1, edges: { all: 'cut' }, tan: 0.45, crumple: 0.25, fox: 0.3 },
    folds: { h: [0.25, 0.5, 0.75] },
    margin: true,
  },
  shops: {
    manner: 'climbing',
    hand: 'plain',
    ink: 'violet',
    sheet: { base: '#f3dfcb', edges: { all: 'worn' }, tan: 0.7, crumple: 0.5, rag: 0.4, fox: 0.2, nicks: 1 },
    folds: { h: [0.34, 0.67] },
  },
};
// The people who write to us (out/words/by-hand.md): each keeps their own pen, manner and paper. `hand` is a class in
// paper.css
const WHO = {
  pallister: { hand: 'legal', manner: 'firm' },
  broome: { sign: 'dawning' },
  ockenden: { hand: 'plain', manner: 'heavy', ink: 'black' },
  tolley: { hand: 'easy', manner: 'easy', ink: 'violet' },
  lorrimer: { hand: 'dawning', manner: 'exact', ink: 'iron' },
  averill: { hand: 'rouge', manner: 'old', ink: 'black' },
  landlords: { hand: 'copper', manner: 'fine', ink: 'blueblack' },
  'cray-farms': { hand: 'school', manner: 'shaky', ink: 'brown' },
  'holm-farms': {
    hand: 'plain',
    manner: 'firm',
    ink: 'iron',
    sheet: { base: '#f1ead6', edges: { all: 'cut', l: 'torn' }, crumple: 0.4, tan: 0.6, fox: 0.3 },
    ear: 0.3,
    wet: false,
    smut: null,
  },
  'marrable-farms': {
    hand: 'legal',
    manner: 'fine',
    ink: 'blueblack',
    ruled: false,
    sheet: { base: '#f4ecd8', laid: 0.8, edges: { all: 'cut' }, crumple: 0.35, tan: 0.5, fox: 0.25, rag: 0 },
    ear: 0.3,
    smut: null,
  },
  'lowmere-farms': { hand: 'school', manner: 'climbing', ink: 'iron' },
  'gant-farms': { hand: 'printed', manner: 'unused', ink: 'brown', ruled: false, sheet: { base: '#e4d9bd' } },
  'stennet-farms': { hand: 'printed', manner: 'climbing', ink: 'lead', sheet: { base: '#e9e0c6' } },
};
export function house(w, id, firm) {
  const H = stationery(w, id, firm),
    o = WHO[id];
  return o ? { ...H, ...o, sheet: { ...H.sheet, ...o.sheet } } : H;
}
function stationery(w, id, firm) {
  const f = firm && w.firms[firm],
    way = f?.way || '',
    p = w.parties[id];
  if (id.startsWith('shops:')) return HOUSE.shops;
  // A firm from Outside isn't in the record yet: each has a paper and a hand, by its number
  if (id.startsWith('caller-')) return HOUSE[['brewery', 'works', 'coal'][(dice(id)() * 3) | 0]];
  if (id === 'landlords') return HOUSE.agents;
  if (p?.kind === 'farm') return HOUSE.farm;
  if (p?.kind === 'person') return HOUSE.person;
  return HOUSE[way] || (/coal|ore|stone|clay|salt|sand/.test(way) ? HOUSE.coal : HOUSE.works);
}

// The words of a letter. Figures are marked, for the flag on their 1. One letter in six has a false start: the first
// letters of a word, struck out, and the word again. It is only drawn: nobody reads it out or copies it.
export function inked(text, seed, hand) {
  const r = dice('slip' + seed),
    L = text.split(/\s+/),
    at = hand !== 'typed' && L.length > 9 && r() < 0.17 ? 4 + Math.floor(r() * (L.length - 6)) : -1;
  return L.map(
    (s, i) =>
      (i === at && /^[a-z]{5,}/.test(s)
        ? `<span class="slipped" aria-hidden="true">${esc(s.slice(0, 2 + Math.floor(r() * 2)))}</span> `
        : '') +
      (/\d/.test(s)
        ? `<span class="fig">${esc(s).replace(/[¼½¾]/g, c => `<span class="fr">${{ '¼': '1/4', '½': '1/2', '¾': '3/4' }[c]}</span>`)}</span>`
        : hand === 'legal'
          ? esc(s).replace(/([bdfhklt])(&#39;|’)/g, '$1<span class="ap">$2</span>')
          : esc(s)),
  ).join(' ');
}
const FLOURISH = [
  ['M4 14C40 4 96 3 168 9 120 8 70 12 34 20'],
  ['M8 12C60 20 130 16 176 4 150 14 120 22 96 20 84 18 92 12 108 13'],
  ['M3 9C50 15 110 14 172 8'],
];

// A letter as it lies on the desk. l: the letter from trade/, or a later reply of theirs (`more`: which reply it is)
const month = t => when(t, true).toUpperCase();
// A letter that is over says so with a stamp and its date, whether or not anybody stamped it. Where it goes is found
// once the words are laid out: the emptiest part of the sheet
export const closing = (l, on) => {
  const word = { lapsed: 'LAPSED', declined: 'DECLINED' }[l?.state],
    L = l?.desk?.marks || [];
  return word && !L.some(m => m.word === word && !on === !m.on)
    ? [{ word, t: l.ended ?? l.until ?? l.t, x: 0.62, y: 0.62, a: -7, loose: true, ...(on ? { on } : {}) }]
    : [];
};
export const marks = l =>
  [...(l.desk?.marks || []), ...closing(l)]
    .filter(m => !m.on || l.id.endsWith('c'))
    .map(
      (m, i) =>
        `<i class="imprint${m.loose ? ' closing' : ''}" data-paper="mark:${esc(m.word)}.${month(m.t)}.${esc(l.id)}${i}" style="left:${m.x * 100}%;top:${m.y * 100}%;rotate:${m.a}deg" role="img" aria-label="Stamped ${esc(m.word)}, ${month(m.t)}"></i>`,
    )
    .join('');
// The sentence Garside means: where the writer asks, the last that names a sum
const meant = t => {
  const L = t.split(/(?<=[.!?])\s+(?=[A-Z])/),
    about = s =>
      (/\b(lend|loan|borrow|half|take|bear|towards|offer)/i.test(s) ? 2 : 0) + (/£|per cent|quarter/.test(s) ? 1 : 0),
    k = L.reduce((b, s, i) => (about(s) > about(L[b] || '') ? i : b), 0);
  return about(L[k]) > 1 ? L[k] : null;
};
export function letter(w, l, name, more = 0, docket = '') {
  const by = l.by || name,
    [who, ...rest] = by.split(', ');
  const o = l.offer,
    H = house(w, l.to, o.firm),
    f = o.firm && w.firms[o.firm],
    place = f?.place || w.parties[l.to]?.place || (l.to.startsWith('shops:') ? l.to.slice(6) : ''),
    at = place ? w.places[place].name : '',
    seed = l.id + '.' + more,
    r = dice('sig' + l.to);
  const head = more
    ? ''
    : l.head
      ? `<header class="lh ${H.plate ? 'plate' : ''}"><i class="gap"></i><b>${esc(name)}</b><span>${esc(l.head.trade)}</span><em>${esc(l.head.at)}</em></header>`
      : f && w.parties[l.to]?.kind === 'company'
        ? `<header class="lh ${H.plate ? 'plate' : ''}"><i class="gap"></i><b>${esc(name)}</b><span>${esc(f.way.replace(/^./, c => c.toUpperCase()))}</span><em>${esc(at)}</em></header>`
        : l.to === 'landlords'
          ? `<header class="lh agents"><b>${esc(name)}</b></header>`
          : l.to.startsWith('shops:')
            ? `<header class="lh"><b>${esc(name)}</b></header>`
            : '';
  const wait = '',
    note =
      l.docket ||
      (docket &&
        `${name}. ${docket.replace(/\.?$/, '.')}${l.state === 'open' && l.until != null ? ` Answer by ${MONTHS[dateAt(l.until).month]}.` : ''}`),
    { year, month: m } = dateAt(l.t);
  return `<article class="epistle ${H.hand} ${l.text.length > 430 ? 'long' : ''} ${more ? 'more' : ''} ${H.ruled ? 'ruled' : ''}" data-paper="letter:${esc(seed)}" style="--pen:${INK[H.ink] || '#2f2b3d'};--dye:${H.ink};--manner:${H.manner || 'clerk'}" aria-label="Letter from ${esc(name)}">${head}<p class="from">${more || !head ? '' : `<i class="stamp" data-paper="stamp:${month(l.t)}.${esc(l.id)}" aria-hidden="true"></i>${wait}`}${at && !head ? esc(at) + ', ' : ''}${MONTHS[m]} <span class="fig">${year}</span></p>${more ? '' : `<p class="sal">${inked(l.open || 'To the Administration,', seed + 's', H.hand)}</p>`}${told(
    l.text,
  )
    .split('\n')
    .map((t, i, P) => {
      const g = !more && l.desk?.garside && i === P.findIndex(p => meant(p)) && meant(t);
      if (g) {
        const [a, b] = t.split(g),
          n = a.match(/^(\d+\.) (.*)$/s);
        return `<p class="words${n ? ' point' : ''}">${n ? `<span class="nth">${n[1]}</span> ` : ''}${a && !(n && !n[2]) ? inked(n ? n[2] : a.trim(), seed + i, H.hand) + ' ' : ''}<span class="meant">${inked(g, seed + i + 'm', H.hand)}</span>${b.trim() ? ' ' + inked(b.trim(), seed + i + 'n', H.hand) : ''}</p>`;
      }
      const n = t.match(/^(\d+\.) (.*)$/s);
      return n
        ? `<p class="words point"><span class="nth">${n[1]}</span> ${inked(n[2], seed + i, H.hand)}</p>`
        : `<p class="words">${inked(t, seed + i, H.hand)}</p>`;
    })
    .join(
      '',
    )}${!more && l.close ? `<p class="leave">${inked(l.close, seed + 'c', H.hand)}</p>` : ''}<p class="sign ${H.sign || ''}">${more || head ? '' : `<i class="stamp" data-paper="stamp:${month(l.t)}.${esc(l.id)}" aria-hidden="true"></i>${wait}`}<b>${esc(who)}<svg viewBox="0 0 180 24" aria-hidden="true"><path d="${pick(r, FLOURISH)[0]}"/></svg></b>${rest.length ? `<span class="for">${esc(rest.join(', '))}</span>` : ''}</p>${more ? (note ? `<div class="foot"><p class="docket">${esc(told(note))}</p></div>` : '') : `<div class="foot">${note ? `<p class="docket">${esc(told(note))}</p>` : ''}<div class="minute">${l.desk?.garside ? `<p class="ours">Mr Garside?</p><p class="his">${esc(l.desk.garside.text)}</p>` : ''}</div></div>${marks(l)}<button type="button" class="corner" data-shut="" title="Close (Esc)">Close</button>`}</article>`;
}

// Over the page. The words that find no room (fits() says when they do) go to the back with the leave and the name; the
// docket stays in front, where it is looked for. Which side lies up is remembered until another letter is opened.
// Returns whether it is the back
const verso = new Set();
export const turnBack = e => {
  if (!e) return verso.clear();
  const id = e.dataset.paper;
  verso.has(id) ? verso.delete(id) : verso.add(id);
};
function sentences(e) {
  // each in a span of its own, whatever it is made of
  if (!e.querySelector('.st'))
    for (const p of e.querySelectorAll('.words')) {
      let now = null;
      for (const n of [...p.childNodes]) {
        if (n.nodeType !== 3 && n.matches('.nth')) continue;
        for (const part of n.nodeType === 3 ? n.data.split(/(?<=[.?!])(?=\s)/) : [n]) {
          if (!now || (/[.?!]\s*$/.test(now.textContent) && /^\s*[A-Z£]/.test(part.textContent ?? part))) {
            now = document.createElement('span');
            now.className = 'st';
            p.insertBefore(now, n);
          }
          now.append(part);
        }
        if (n.nodeType === 3) n.remove();
      }
    }
  return [...e.querySelectorAll('.st')];
}
export const whole = e => {
  if (!e.querySelector('.turn')) return;
  e.querySelector('.turn').remove();
  e.classList.remove('verso');
  for (const x of e.querySelectorAll('.st, .words, .lh, .from, .sal, .leave, .sign')) x.hidden = false;
};
export function overleaf(e, fits) {
  const S = sentences(e),
    up = verso.has(e.dataset.paper),
    tail = [...e.querySelectorAll('.leave, .sign')],
    head = [...e.querySelectorAll('.lh, .from, .sal')],
    show = (L, on) => {
      for (const x of L) x.hidden = !on;
    },
    turn = document.createElement('button');
  turn.type = 'button';
  turn.className = 'turn';
  turn.textContent = 'Over';
  e.querySelector('.foot').before(turn);
  show(head, true);
  show(tail, false);
  let n = S.length;
  do {
    show(S, false);
    show(S.slice(0, --n), true);
    for (const p of e.querySelectorAll('.words')) p.hidden = ![...p.querySelectorAll('.st')].some(s => !s.hidden);
  } while (n > 1 && !fits());
  if (up) {
    show(head, false);
    show(tail, true);
    S.forEach((s, i) => {
      s.hidden = i < n;
    });
    for (const p of e.querySelectorAll('.words')) p.hidden = ![...p.querySelectorAll('.st')].some(s => !s.hidden);
    turn.textContent = 'Front';
    e.classList.add('verso');
  }
  return up;
}

// What the sheet under it looks like
export function letterStock(w, l, seed, W, h, dpr) {
  const H = house(w, l.to, l.offer.firm),
    r = dice(seed),
    more = !seed.endsWith('.0'),
    age = Math.min(3, Math.floor((w.t - l.t) / 6)),
    marks = () => {
      // its own dice, and made only when the paper is: the ink asks for the folds alone
      const r = dice('marks' + seed),
        marks = [],
        smut = (n, dark) => {
          for (let i = 0; i < n; i++) {
            const e = (r() * 4) | 0,
              u = 0.12 + r() * 0.76;
            marks.push({
              img: thumb(seed + i, 20 + r() * 9, H.smut || [70, 50, 30], dark),
              x: e === 0 ? 16 + r() * 14 : e === 1 ? W - 16 - r() * 14 : u * W,
              y: e < 2 ? u * h : e === 2 ? 20 + r() * 10 : h - 22 - r() * 14,
              turn: r() * 6.28,
            });
          }
        };
      if (H.smut) smut(2 + ((r() * 3) | 0) + Math.min(2, age), 1.25);
      else if (r() < 0.5) smut(1, 0.6);
      const c = dice('cup' + seed);
      if (!more && c() < (H.wet ? 0.36 : 0.15)) {
        const R = W * (0.145 + c() * 0.03),
          x = W * (0.52 + c() * 0.46),
          y = h * (0.24 + c() * 0.34),
          dark = 0.85 + c() * 0.3;
        marks.push({ img: ring(seed, R, { k: dpr, dark }), x, y });
        if (c() < 0.3)
          marks.push({
            img: ring(seed + 'b', R, { k: dpr, dark: dark * 0.5 }),
            x: x - R * (0.3 + c() * 0.5),
            y: y + R * (c() - 0.4),
          });
      } else if (r() < 0.4)
        marks.push({
          img: spill(seed, 9 + r() * 13, { dark: 0.8 }),
          x: W * (0.12 + r() * 0.76),
          y: h * (0.7 + r() * 0.22),
        });
      return marks;
    };
  const F = H.folds,
    off = p => p + (r() - 0.5) * 0.014,
    dog = more ? null : { at: 'tr', size: 50 },
    leaves = more ? 1 : 2 + ((r() * 2) | 0),
    under = ['#dfe5df', '#eadfc2']; // the corner it is put away by
  return {
    w: W,
    h,
    seed,
    leaves,
    under,
    ...H.sheet,
    folds: more ? { h: [off(0.5)] } : { h: F.h.map(off), v: (F.v || []).map(off) },
    dog,
    marks,
    sun: (c => (c() < 0.3 ? { a: c() * 6.28, at: W * 0.16, k: 0.16 + c() * 0.2 } : null))(dice('sun' + seed)),
    worn: Math.min(1, (H.sheet.crumple || 0.4) + 0.12 * age),
    turn: (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.7),
    print: (x, a, b) => {
      if (H.ruled) {
        const g = 31 * (w.fit || 1),
          from = 26 + g;
        x.strokeStyle = 'rgba(74,104,150,.42)';
        x.lineWidth = 0.8;
        for (let y = from; y < b - 6; y += g) {
          x.beginPath();
          x.moveTo(-4, y);
          x.lineTo(a + 4, y + 0.8);
          x.stroke();
        }
        x.strokeStyle = 'rgba(178,58,48,.45)';
        for (const u of [44, 46.4]) {
          x.beginPath();
          x.moveTo(u, -4);
          x.lineTo(u + 0.5, b + 4);
          x.stroke();
        }
        x.fillStyle = 'rgba(48,32,14,.75)';
        for (const y of [0.13, 0.3, 0.5, 0.7, 0.87]) {
          x.beginPath();
          x.ellipse(8, y * b, 1.3, 1.9, 0, 0, 7);
          x.fill();
        }
      }
      if (H.margin) {
        x.strokeStyle = 'rgba(170,52,44,.5)';
        x.lineWidth = 0.8;
        for (const u of [50, 52.6]) {
          x.beginPath();
          x.moveTo(u, -4);
          x.lineTo(u, b + 4);
          x.stroke();
        }
      }
      if (H.plate && !more && !w.back) {
        const pw = Math.min(232, a * 0.425) * (w.tight ? 0.64 : 1);
        x.save();
        x.translate(26, w.tight ? 13 : 20);
        millPlate(x, pw, l.to, '#2a2a30', H.sheet.base);
        x.restore();
        x.strokeStyle = '#2a2a30';
      }
    },
  };
}

// Our own side: blue official foolscap, laced at the corner, and Garside's working paper pinned over it
export const officeStock = (id, w, h, d, seed = id.replace(/\.(turned|fold)/g, '')) => ({
  w,
  h,
  seed,
  leaves: 3,
  under: ['#e9dfc6', '#d5ddd7'],
  dog: [/\.fold/.test(id) && { at: 'tr', size: 50 }, /\.turned/.test(id) && { at: 'br', size: 50 }],
  base: '#dbe3de',
  core: '#eef0ea',
  laid: 1.2,
  edges: { all: 'cut' },
  tan: 0.5,
  crumple: 0.28,
  fox: 0.25,
  tone: 0.25,
  folds: /register/.test(id) ? { h: [0.36] } : {},
  worn: 0.1,
  turn: 0.5,
  print: (x, a, b, r) => {
    x.strokeStyle = 'rgba(168,54,46,.42)';
    x.lineWidth = 0.8;
    for (const u of [30, 32.6]) {
      x.beginPath();
      x.moveTo(u, -4);
      x.lineTo(u + 0.4, b + 4);
      x.stroke();
    }
    lace(x, 13, 14, r);
  },
});
export const cupped = (seed, H) => dice('cup' + seed)() < (H?.wet ? 0.36 : 0.15);
export const slipStock = (seed, w, h, dpr = 1) => ({
  w,
  h,
  seed,
  base: '#f3e5bd',
  edges: { all: 'cut', b: 'torn' },
  tan: 0.7,
  crumple: 0.5,
  rag: 0.6,
  fox: 0.2,
  worn: 0.3,
  turn: -1.1,
  marks: () => [
    { img: thumb(seed, 22, [60, 50, 60], 0.8), x: w - 28, y: h * 0.62, turn: 0.5 },
    ...(c =>
      c() < 0.2
        ? [
            {
              img: ring(seed, w * (0.17 + c() * 0.03), { k: dpr, dark: 0.8 + c() * 0.25 }),
              x: w * (0.72 + c() * 0.25),
              y: h * (0.72 + c() * 0.2),
            },
          ]
        : [])(dice('cup' + seed)),
  ],
  print: (x, a) => pin(x, a / 2 + 4, 13, -0.08),
});
export const answerStock = (seed, w, h) => ({
  w,
  h,
  seed,
  dog: { at: 'tr', size: 50 },
  base: '#e2e8e2',
  core: '#f0f2ec',
  laid: 1,
  edges: { all: 'cut', t: 'torn' },
  tan: 0.35,
  crumple: 0.22,
  turn: 0.8,
  shadow: 0.85,
  print: x => pin(x, 40, 14, -0.5, 34),
});
export { when };
