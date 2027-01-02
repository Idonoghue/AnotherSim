// The news: every so many months the paper (core/press.mjs), with what wants an answer beside it, and in between only a
// telegram for what can't wait.
//   const n = news(game, o)       o: { pace, dress, jump(go), look(several places) }   game.news
//   n.month()                     a month has gone by: telegrams at once, and if an issue has come, that on its day
//   n.update()                    something has changed: what lies there is written again
//   n.tick()                      every frame. Opens the paper on its day, and brings it back when a sheet that was
//                                 opened from it has been put away
//   n.open(t)   n.away()          the issue of month t (the newest); put away. n.at: the issue that lies open, or null
//   n.follow(button)              a story, or something that wants an answer, was pressed
//   n.cover                       what the paper lies on while it is at the side, for the camera; else null
//   n.paced(speed)                somebody has set the clock: whoever starts it has done with the paper
//   n.key(event) -> true          a key that was meant for it.   n.reset()   another game
// At Slow and Play the paper opens by itself on the first Monday of its month and the clock stands until it is put
// away;
// then it goes on as it went. At Fast it only comes to lie on the desk. A telegram stops the clock at any speed.
// What is told of a place leads there, and the paper moves to the side meanwhile ('beside'), in two columns and all of
// it on one long sheet: the next story leads on from there. J makes it whole again, Esc puts it away.
// While a sheet of its own is open that was opened from the paper, such as a letter, the paper is only aside: it comes
// back as it was when that sheet goes.
// Nothing here changes the world but by the door: an issue or a telegram is read.
import { issues, leads, seen, title, wires } from '../../trade/gazette.mjs';
import { dayOf, esc, when } from '../words.mjs';
import { brief, column } from './answer.mjs';
import { front, html, lay, strip } from './sheet.mjs';
import { place, travel } from './way.mjs';

const KEY = 'anothersim.paper.opens';
const css = document.createElement('link');
css.rel = 'stylesheet';
css.href = new URL('./news.css', import.meta.url);
document.head.append(css);

// Pixels that the sheet of details needs at the right, and that must be left of the picture for it to open by itself
const DETAILS = 368,
  PICTURE = 480;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Whether it opens by itself is a wish of whoever sits here, and no part of a game
const wish = {
  get: () => {
    try {
      return localStorage.getItem(KEY) !== 'no';
    } catch {
      return true;
    }
  },
  set: on => {
    try {
      localStorage.setItem(KEY, on ? 'yes' : 'no');
    } catch {}
  },
};

export function news(game, { pace, dress, jump }) {
  const box = document.createElement('section'),
    wire = document.createElement('section'),
    folded = document.querySelector('#news');
  Object.assign(box, { id: 'press', hidden: true, tabIndex: -1 });
  Object.assign(wire, { id: 'telegram', hidden: true, tabIndex: -1 });
  for (const e of [box, wire]) e.setAttribute('role', 'dialog');
  wire.setAttribute('aria-label', 'Telegram');
  document.body.append(box, wire);
  let at = null, // the month of the issue that is out
    page = 0,
    pages = 1,
    // '' away, 'open', 'beside' what it has led to, 'aside' while a sheet lies over it, 'led' after a telegram has led
    // somewhere
    state = '',
    back = 'open', // what it is again after 'aside'
    trail = null, // the story that was followed last: how many-eth of those that lead somewhere
    edge = 0, // how far the paper reaches from the left while it is beside
    due = null, // the month of an issue that is to open on its day
    since = 0, // when it was put aside
    sel = null,
    fits = '',
    told = null, // the telegram that lies there
    from = null, // who had the keyboard before
    down = 0; // how far the long sheet was drawn up when something came to lie on it
  const w = () => game.world,
    newest = () => issues(w()).at(-1),
    lies = () => state === 'open' || state === 'beside',
    cover = () => (edge ? [edge, 0] : null),
    find = t => issues(w()).find(q => q.t === t),
    // Is anything else on the desk?
    other = () => !!(game.desk.what || game.desk.q || game.offers?.isOpen || game.goods?.isOpen),
    // In its place beside the picture it can lie next to anything at the right, but not under a sheet that takes the
    // desk
    over = () =>
      !!(game.offers?.isOpen || game.goods?.isOpen) || ['money', 'games', 'cabinet'].includes(game.desk.what),
    busy = () => other() || !!document.activeElement?.closest?.('input, select, textarea') || !!game.cam.grab;

  // ---- The paper
  function write(fresh) {
    const q = find(at);
    if (!q) return;
    const all = issues(w()),
      i = all.indexOf(q),
      last = i === all.length - 1,
      side = state === 'beside',
      notes = q.notes?.length
        ? `<section class="notes" data-paper="memo:notes.${q.t}" aria-label="From our own books"><h3>From our own books</h3><ul>${q.notes
            .map(e => {
              const go = leads(e, w());
              return `<li>${e.month ? `${e.month.slice(0, 3)}. ` : ''}${go ? `<button type="button" data-go="${esc(go)}">${esc(e.text)}</button>` : esc(e.text)}</li>`;
            })
            .join('')}</ul></section>`
        : '',
      top = box.scrollTop,
      had = box.contains(document.activeElement) && document.activeElement.dataset,
      key =
        had &&
        (had.news
          ? `[data-news="${had.news}"]`
          : had.nth
            ? `[data-nth="${had.nth}"]`
            : had.go
              ? `[data-go="${CSS.escape(had.go)}"]`
              : '');
    box.setAttribute('aria-label', `${title(w())}, ${when(q.t)}`);
    box.classList.toggle('beside', side);
    box.innerHTML =
      html(w(), q, { auto: wish.get(), first: i === 0, last, now: w().t }) +
      (side
        ? `${notes}<p class="ways"><button type="button" class="slip" data-paper="btn:coupon.Full page" data-news="whole" title="The full page (J)">Full page</button><button type="button" class="slip" data-paper="btn:coupon.Close" data-news="away" title="Close (Esc)">Close</button></p>`
        : last
          ? column(w(), notes)
          : notes
            ? `<section class="answers old">${notes}</section>`
            : '');
    // Told apart by their number, for a works may have a story and a line in the same issue
    box.querySelectorAll(':is(.newspaper, .notes) [data-go]').forEach((e, i) => (e.dataset.nth = i));
    if (side) strip(box);
    else {
      [page, pages] = lay(box, fresh === 'there' ? trail : null, page);
      const beside = box.querySelector('.answers');
      if (beside && beside.offsetHeight > box.clientHeight + 24) beside.classList.add('tight');
    }
    mark();
    fits = innerWidth + 'x' + innerHeight;
    dress(box, w());
    box.scrollTop = fresh ? 0 : top;
    if (key) box.querySelector(key)?.focus({ preventScroll: true });
  }
  // The one that was followed last
  const followed = () => (trail == null ? null : box.querySelector(`[data-nth="${trail}"]`)),
    whole = e => e.closest('[data-leads], .in, li') ?? e;
  function mark() {
    for (const e of box.querySelectorAll('.followed')) e.classList.remove('followed');
    const e = followed();
    if (e) whole(e).classList.add('followed');
  }
  function show(as = 'open', fresh = true) {
    state = as;
    box.hidden = false;
    document.body.classList.add('reading');
    write(fresh);
    sel = game.sel;
    const p = box.querySelector('.newspaper');
    edge = as === 'beside' ? p.offsetLeft + p.offsetWidth : 0;
  }
  function open(t = newest()?.t) {
    const q = find(t);
    if (!q) return;
    due = null;
    if (!from) from = document.activeElement;
    if (state !== 'open' || at !== t) page = 0;
    if (at !== t) trail = null;
    at = t;
    uncover();
    game.desk.close();
    pace.sheet(true, 'paper');
    show();
    box.focus({ preventScroll: true });
    seen(w(), q);
    fold();
    if (!calm())
      box.querySelector('.newspaper').animate(
        [
          { transform: 'translateY(26px)', opacity: 0.2 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 190, easing: 'ease-out' },
      );
  }
  const hide = () => {
    box.hidden = true;
    box.innerHTML = '';
    document.body.classList.remove('reading');
  };
  // Nothing lies on the picture any more, and it stays where it is
  function uncover() {
    if (!edge) return;
    edge = 0;
    game.cam.want.cover = [0, 0];
  }
  function away() {
    if (!state) return false;
    hide();
    if (state === 'beside' && !game.sel) game.desk.select(null); // what was marked
    uncover();
    state = '';
    at = trail = null;
    pace.sheet(false, 'paper');
    (from?.isConnected && from !== document.body ? from : folded.querySelector('button'))?.focus?.({
      preventScroll: true,
    });
    from = null;
    fold();
    return true;
  }
  function aside(to = 'aside') {
    down = box.scrollTop;
    hide();
    back = state === 'beside' ? state : 'open';
    state = to;
    since = performance.now();
    sel = game.sel;
  }
  // Somebody has brought it: it lies on the desk, folded
  function fold(landed) {
    if (!w()) return;
    const q = newest(),
      b = brief(w()),
      h = front(w(), q, b);
    if (folded.was === h) return;
    const held = folded.contains(document.activeElement);
    folded.was = h;
    folded.innerHTML = h;
    folded.setAttribute('aria-live', game.speed > 2 ? 'off' : 'polite');
    dress(folded, w());
    if (held) folded.querySelector('button').focus({ preventScroll: true });
    if (landed && !calm())
      folded.firstChild.animate(
        [
          { transform: 'translate(-26px, -46px)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 210, easing: 'cubic-bezier(.2,.7,.3,1)' },
      );
  }

  // ---- Telegrams, one on another
  const waiting = () => wires(w()).filter(x => x.read == null && x.t === w().t);
  function ring() {
    const [x] = waiting();
    if (!x) return shut();
    told = x;
    const go = leads(x, w()),
      more = waiting().length - 1;
    wire.innerHTML = `<div class="telegram" data-paper="wire:${x.t}.${esc(x.kind)}"><header><b>Telegram</b><span>${dayOf(x.t).split(' ').slice(1, 3).join(' ')}, ${esc(x.clock)}</span></header><p><span>${esc(x.text)}</span></p><p class="at">${esc(x.from ?? '')}</p><footer>${go ? `<button type="button" class="do" data-news="led" data-to="${esc(go)}">Show</button>` : ''}<button type="button" class="do" data-news="heard">${more ? `Next (${more})` : 'Close'}</button></footer></div>`;
    wire.hidden = false;
    pace.sheet(true, 'wire');
    dress(wire, w());
    wire.querySelector('[data-news=heard]').focus({ preventScroll: true });
  }
  function shut() {
    wire.hidden = true;
    wire.innerHTML = '';
    told = null;
    if (state !== 'led') pace.sheet(false, 'wire');
  }
  const heard = () => {
    seen(w(), told);
    ring();
  };

  // ---- Time
  function month() {
    const q = newest(),
      fast = game.speed > 2;
    due = !fast && game.speed && q?.t === w().t && q.read == null && wish.get() ? q.t : null;
    if (lies() && q) write();
    fold(q?.t === w().t);
    if (waiting().length) ring();
  }
  function tick() {
    if (!w()) return;
    // The first Monday has come, and nobody has anything in hand
    if (due != null && !state && !told) {
      const q = find(due);
      if (!q || q.read != null || w().t !== due || game.speed > 2) due = null;
      else if (+dayOf(due, game.part).split(' ')[1] >= q.day[2] && !busy()) open(due);
    }
    if (state === 'open' && (other() || game.sel !== sel)) aside();
    else if (state === 'beside' && over()) aside();
    else if (
      (state === 'aside' || state === 'led') &&
      performance.now() - since > 250 &&
      (back === 'beside' ? !over() : !other() && !game.sel && !game.about)
    ) {
      if (state === 'led') {
        state = '';
        // Another may have come the same day, and lay under the one that led away. ring() lets time go on if none has
        ring();
      } else if (back === 'beside') {
        // Whatever lay there may have moved the picture, and has moved it back
        show('beside', false);
        game.cam.want.cover = cover();
        box.scrollTop = down;
      } else show();
    }
  }
  function update() {
    if (!w()) return;
    if (state && at != null && !find(at)) away(); // another game
    if (lies()) write();
    fold();
  }

  // ---- Hands
  const DO = {
    open: () => open(),
    away,
    whole: () => unfold(),
    auto: () => {
      wish.set(!wish.get());
      write();
    },
    earlier: () => step(-1),
    later: () => step(1),
    turn: () => {
      page = (page + 1) % pages;
      write(true);
    },
    heard,
    led: b => {
      const go = b.dataset.to;
      seen(w(), told);
      wire.hidden = true;
      told = null;
      aside('led');
      jump(go);
      since = performance.now();
    },
  };
  box.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('.in[data-go]')) follow(e.target);
  });
  const step = n => {
    const L = issues(w()),
      q = L[L.findIndex(q => q.t === at) + n];
    if (!q) return;
    at = q.t;
    trail = null;
    page = 0;
    seen(w(), q);
    write(true);
    fold();
  };
  // A place: the paper goes to the side, and the picture there. Anything else has a sheet of its own
  function follow(b) {
    const P = place(w(), b.dataset.go, b.dataset.plots?.split(','));
    if (!P) {
      jump(b.dataset.go);
      return aside();
    }
    const was = b.getBoundingClientRect().top;
    trail = b.dataset.nth ?? null;
    if (state === 'beside') mark();
    else {
      // The story that was pressed stays at the height at which it was
      game.desk.close();
      show('beside');
      const e = followed();
      if (e) {
        const r = e.getBoundingClientRect(),
          room = box.getBoundingClientRect(),
          to = Math.min(was, room.bottom - Math.min(whole(e).offsetHeight, room.height * 0.7) - 20);
        box.scrollTop += r.top - Math.max(room.top + 20, to);
        e.focus({ preventScroll: true });
      }
    }
    const room = P.sel && innerWidth - edge - DETAILS >= PICTURE;
    game.desk.select(room ? P.sel : null);
    if (!room) {
      // Only marked. Its sheet opens when it is pressed
      game.about = P.about ?? null;
      game.map.road = P.road ?? null;
      game.cam.dirty = true;
    }
    sel = game.sel;
    travel(game, P, edge, room ? DETAILS : 0);
  }
  // Full size again, at the story that was followed
  const unfold = () => {
    if (game.sel || game.about || game.map.road) game.desk.select(null);
    game.desk.close();
    uncover();
    show('open', 'there');
    box.focus({ preventScroll: true });
  };
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-news]');
    if (b) return DO[b.dataset.news]?.(b);
    if (!box.contains(e.target)) return;
    const line = e.target.closest('.in[data-go]');
    if (line) return follow(line);
    // A story is a button all over; beside the papers a press puts them away
    const s = e.target.closest('[data-leads]');
    if (s && !e.target.closest('button') && !String(getSelection())) s.querySelector('[data-go]')?.click();
    else if (state === 'open' && (e.target === box || e.target.matches('.answers, .answers ol'))) away();
  });
  function key(e) {
    if (told) {
      if (e.key === 'Escape') return (heard(), true);
      return e.code !== 'Tab' && !e.target.closest?.('button');
    }
    if (state === 'beside') {
      // The sheet of details goes first. The arrows belong to the picture
      if (e.key === 'Escape' && !game.sel && !other()) return away();
      return e.code === 'KeyJ' && !e.repeat ? (unfold(), true) : false;
    }
    if (state !== 'open') return e.code === 'KeyJ' && !e.repeat ? (state ? aside('aside') : open(), true) : false;
    if (e.key === 'Escape' || e.code === 'KeyJ') return away();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return (step(e.key === 'ArrowLeft' ? -1 : 1), true);
    return false;
  }
  addEventListener('resize', () => {
    if (!lies() || fits === innerWidth + 'x' + innerHeight) return;
    if (state === 'open') return write();
    show('beside', false);
    game.cam.want.cover = cover();
  });
  return {
    ...{ month, update, tick, open, away, follow, key },
    // Another game lies on the desk
    reset() {
      hide();
      uncover();
      wire.hidden = true;
      state = '';
      told = at = trail = due = from = null;
      for (const who of ['paper', 'wire']) pace.sheet(false, who);
      folded.was = '';
    },
    get at() {
      return lies() ? at : null;
    },
    get cover() {
      return cover();
    },
    get state() {
      return told ? 'wire' : state;
    },
    // Whoever sets the clock going has done with the papers
    paced(n) {
      if (!n) return;
      if (told) {
        // What the others say stands in the paper as well
        for (const x of waiting()) seen(w(), x);
        wire.hidden = true;
        told = null;
        pace.sheet(false, 'wire');
      }
      if (lies()) away();
      else if (state) {
        uncover();
        state = '';
        at = from = null;
        pace.sheet(false, 'paper');
        pace.sheet(false, 'wire');
      }
    },
  };
}
