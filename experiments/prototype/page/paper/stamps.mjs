// Deciding by stamp. The office's rubber stamps come to the desk with a letter that can still be decided, and go with
// it; one is picked up, goes where the hand goes, and comes down on the paper for good.
//   Pointer: press a stamp and it lifts over the letter; press the letter and it lands there. Take it off the letter,
//   press anywhere else, or press Escape, and it goes back.
//   Keyboard: Enter lifts it, Enter again brings it down, Escape puts it back. No question is asked: the lifted stamp
//   is the question.
// When one has landed, box hears 'stamped' with { act, mark: { word, x, y, a } }, x and y as parts of the letter's
// width and height. offer-panel.mjs does the rest.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  nap = ms => new Promise(r => setTimeout(r, ms));
let held = null;

let desk = null; // the letter's sheets, while one is out
const sheetOf = b =>
  b.classList.contains('drafting') || !b.querySelector('.epistle:not(.more)') ? '.contract' : '.epistle:not(.more)';
export const onDesk = box => {
  desk = box;
};
export function wire({ dress, world }) {
  const rack = document.querySelector('#rack');
  if (!rack || rack.dataset.stamps) return;
  rack.dataset.stamps = 1;
  const say = document.createElement('p');
  say.className = 'unseen';
  say.setAttribute('role', 'status');
  document.body.append(say);
  rack.addEventListener('click', e => {
    const b = e.target.closest('.block');
    if (!b) return;
    e.stopPropagation();
    if (b.getAttribute('aria-disabled') === 'true') {
      say.textContent = b.title;
      return;
    }
    if (held?.from === b) return land();
    drop();
    if (rack.classList.contains('ready') && desk?.querySelector(sheetOf(desk))?.getClientRects().length)
      lift(b, e.detail === 0, e);
  });
  function lift(b, keys, e) {
    const box = desk,
      paper = box.querySelector(sheetOf(box)),
      L = paper.getBoundingClientRect(),
      from = b.getBoundingClientRect(),
      g = b.cloneNode(true);
    g.removeAttribute('id');
    g.tabIndex = -1;
    g.setAttribute('aria-hidden', 'true');
    g.className = 'block held';
    g.removeAttribute('aria-disabled');
    for (const c of g.querySelectorAll('canvas')) c.remove();
    g.classList.remove('inked');
    delete g.dataset.written;
    delete g.dataset.laid;
    delete g.dataset.wantInk;
    delete g.dataset.want;
    g.dataset.paper = `block:${b.dataset.word}.held`;
    g.style.cssText = 'left:0;top:0;width:82px;height:104px';
    document.body.append(g);
    dress(g.parentNode === document.body ? wrap(g) : g, world());
    b.classList.add('gone');
    const foot = 88,
      at = empty(paper, L);
    held = {
      g,
      from: b,
      paper,
      box,
      x: from.left + from.width / 2,
      y: from.top + foot,
      to: at,
      over: false,
      act: b.dataset.act,
      word: b.dataset.word,
      foot,
      w: 82,
      a: -9 + Math.random() * 15,
      up: 0,
      last: performance.now(),
    };
    say.textContent = `The ${b.dataset.word} stamp is over the paper. Press Enter to bring it down, Escape to put it back.`;
    if (!keys && inside(L, e.clientX, e.clientY)) held.to = { x: e.clientX, y: e.clientY };
    requestAnimationFrame(move);
    addEventListener('pointermove', follow, true);
    addEventListener('pointerdown', press, true);
    addEventListener('keydown', key, true);
  }
  function wrap(g) {
    return { closest: () => null, querySelectorAll: s => (s.includes('data-paper') ? [g] : []) };
  }
}
// The emptiest place on a sheet, for a stamp
export function empty(paper, L) {
  const k = paper.matches('.contract') ? 0.8 : 1,
    W = 206 * k * 0.94,
    H = 84 * k,
    R = document.createRange(),
    words = [],
    walk = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode())
    if (/\S/.test(n.data) && !n.parentElement.closest('[hidden], .corner, .imprint')) {
      R.selectNodeContents(n);
      words.push(...[...R.getClientRects()].filter(b => b.width > 2));
    }
  const near = paper.parentNode.querySelector('.addslip');
  if (near) words.push(near.getBoundingClientRect());
  const old = [...paper.querySelectorAll('.imprint, .stamp')].map(e => e.getBoundingClientRect()),
    hit = (b, x, y) =>
      Math.max(0, Math.min(b.right, x + W / 2) - Math.max(b.left, x - W / 2)) *
      Math.max(0, Math.min(b.bottom, y + H / 2) - Math.max(b.top, y - H / 2));
  let best = null;
  for (let y = L.top + H * 0.7; y < Math.min(innerHeight - 120, L.bottom - H * 0.55); y += 9)
    for (let x = L.left + W * 0.62; x < L.right - W * 0.6; x += 14) {
      const cost =
        words.reduce((s, b) => s + hit(b, x, y), 0) +
        0.05 * old.reduce((s, b) => s + hit(b, x, y), 0) +
        (Math.abs(x - (L.left + L.width * 0.72)) * 1.2 + (L.bottom - y) * 0.5);
      if (!best || cost < best.cost) best = { cost, x, y };
    }
  return best ? { x: best.x, y: best.y } : { x: L.left + L.width * 0.56, y: L.top + L.height * 0.5 };
}
const inside = (r, x, y, m = 0) =>
  x > r.left - m &&
  x < r.right + m &&
  y > r.top - m &&
  y < r.bottom + m &&
  !document.querySelector('#rail').matches(':hover');
function follow(e) {
  const h = held;
  if (!h || h.down) return;
  const L = h.paper.getBoundingClientRect();
  if (inside(L, e.clientX, e.clientY)) {
    h.over = true;
    h.to = { x: e.clientX, y: e.clientY };
  } else if (h.over && !inside(L, e.clientX, e.clientY, 46)) drop();
}
function press(e) {
  const h = held;
  if (!h || h.down || e.button) return;
  const L = h.paper.getBoundingClientRect();
  e.preventDefault();
  if (inside(L, e.clientX, e.clientY)) {
    e.stopPropagation();
    h.to = { x: e.clientX, y: e.clientY };
    h.x = h.to.x;
    h.y = h.to.y;
    land();
  } else if (!e.target.closest('.block')) {
    drop();
    if (e.target.closest('#stage')) e.stopPropagation();
  }
} // that press has put the stamp back, and does no more
function key(e) {
  if (!held) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    drop();
  } else if (e.key === 'Enter' && !e.target.closest('.block')) {
    e.preventDefault();
    land();
  }
}
const place = h => {
  const k = 1 + 0.32 * h.up;
  h.g.style.transform = `translate(${h.x - h.w / 2}px, ${h.y - h.foot - 34 * h.up}px) rotate(${h.a * 0.5 * h.up}deg) scale(${k})`;
  h.g.style.setProperty('--up', h.up);
};
function move(now) {
  const h = held;
  if (!h || h.down) return;
  const dt = Math.min(50, now - h.last);
  h.last = now;
  const k = calm() ? 1 : 1 - Math.exp(-dt / 55);
  h.x += (h.to.x - h.x) * k;
  h.y += (h.to.y - h.y) * k;
  h.up += (1 - h.up) * k;
  place(h);
  requestAnimationFrame(move);
}
function free() {
  removeEventListener('pointermove', follow, true);
  removeEventListener('pointerdown', press, true);
  removeEventListener('keydown', key, true);
}
// Back to its place: nothing has happened
export function drop() {
  const h = held;
  if (!h || h.down) return;
  held = null;
  free();
  const b = h.from,
    back = () => {
      h.g.remove();
      b.classList.remove('gone');
    };
  if (!b.isConnected || calm()) return back();
  const r = b.getBoundingClientRect();
  h.g.animate(
    [
      { transform: h.g.style.transform },
      { transform: `translate(${r.left + r.width / 2 - 41}px, ${r.top - 30}px) scale(.8)` },
    ],
    { duration: 170, easing: 'ease-out' },
  ).onfinish = back;
}
// Down with its weight, a moment on the paper, and up: the word stays
async function land() {
  const h = held;
  if (!h || h.down) return;
  h.down = true;
  free();
  const L = h.paper.getBoundingClientRect(),
    mark = {
      word: h.word,
      x: Math.round(((h.x - L.left) / L.width) * 1000) / 1000,
      y: Math.round(((h.y - L.top) / L.height) * 1000) / 1000,
      a: Math.round((h.a * 0.8 - 2) * 10) / 10,
      ...(h.paper.matches('.contract') ? { on: 'contract' } : {}),
    };
  mark.x = Math.max(0.24, Math.min(0.76, mark.x));
  mark.y = Math.max(0.09, Math.min(0.93, mark.y));
  h.x = L.left + mark.x * L.width;
  h.y = L.top + mark.y * L.height;
  const at = up =>
    `translate(${h.x - h.w / 2}px, ${h.y - h.foot - 34 * up}px) rotate(${mark.a * 0.4}deg) scale(${1 + 0.32 * up})`;
  if (!calm()) {
    await h.g.animate(
      [
        { transform: h.g.style.transform },
        { transform: at(1.25), offset: 0.35, easing: 'cubic-bezier(.7,0,1,.6)' },
        { transform: at(0) },
      ],
      { duration: 210, fill: 'forwards' },
    ).finished;
    h.paper.animate([{ translate: '0 0' }, { translate: '.6px 1.6px', offset: 0.3 }, { translate: '0 0' }], {
      duration: 130,
    });
  }
  h.box.dispatchEvent(new CustomEvent('inked', { detail: { act: h.act, mark } }));
  if (!calm()) {
    await nap(110);
    await h.g.animate(
      [{ transform: at(0) }, { transform: at(1.1), opacity: 1, offset: 0.5 }, { transform: at(1.6), opacity: 0 }],
      { duration: 300, fill: 'forwards', easing: 'ease-in-out' },
    ).finished;
  }
  h.g.remove();
  h.from.classList.remove('gone');
  held = null;
  await nap(calm() ? 60 : 420);
  h.box.dispatchEvent(new CustomEvent('stamped', { detail: { act: h.act, mark } }));
}
// A letter dealt with goes back to the drawer it came from
export async function away(box) {
  if (calm()) return;
  const L = [...box.querySelectorAll('.papers > *')];
  await Promise.all(
    L.map(
      (e, i) =>
        e.animate(
          [
            { transform: 'none', opacity: 1 },
            { transform: `translateY(${60 + i * 20}px)`, opacity: 1, offset: 0.3 },
            { transform: 'translateY(105vh)', opacity: 0.9 },
          ],
          { duration: 430, delay: i * 45, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' },
        ).finished,
    ),
  );
}
