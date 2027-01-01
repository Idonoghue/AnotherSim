// Getting into a game. The start page lies on the same table as the map: the region's own sheet on the left, the games
// on the right. ?go=marrable (or ?at=) leaves it out and begins in that place, for tests.
import { open } from '../../core/save.mjs';
import * as sim from '../../sim/index.mjs';
import { mark } from '../../view/index.mjs';
import { esc, when, num } from '../words.mjs';
import { link } from './link.mjs';
import { keep } from './keep.mjs';
import { REGIONS } from './regions.mjs';
import { facts } from './facts.mjs';
const nap = ms => new Promise(r => setTimeout(r, ms)),
  MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
const laid = at => {
  const d = new Date(at),
    days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
  return `saved ${days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${d.getDate()} ${MONTHS[d.getMonth()]}`}, ${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`;
};

// o: what main.mjs lends us: { game, desk, cam, paper, adopt, go, wayfind, cover, frame }
export async function begin({ game, desk, cam, paper, adopt, go, wayfind, cover, frame }) {
  const q = new URLSearchParams(location.search),
    town = q.get('go') || q.get('at'),
    css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./start.css', import.meta.url);
  document.head.append(css);
  link.watch(game, paper);
  for (;;) {
    const s = await link.state();
    if (s?.world === 'ready') break;
    if (s?.world === 'failed') throw Error(s.failed);
    cover(s?.say || 'Starting', 0.1);
    await nap(400);
  }
  navigator.serviceWorker
    ?.register('/away.js')
    .then(() => navigator.serviceWorker.ready)
    .then(r => r.active?.postMessage('take'))
    .catch(e => console.warn('No page for when the server is gone: ' + e.message));
  cover('Opening the books', 0.3);
  let region;
  const newborn = new WeakSet();
  async function survey(r) {
    // a region as it is on its first day, and the page made ready for it
    const a = await fetch(r.from);
    if (!a.ok) throw Error(await a.text());
    const text = await a.text(),
      w = JSON.parse(text);
    region = r;
    game.first = Object.fromEntries(Object.values(w.plots).map(p => [p.id, String(p.poly[0])]));
    game.baked = new Map(Object.values(w.buildings).map(b => [b.id, mark(b)]));
    game.fresh = () => {
      const w = JSON.parse(text);
      sim.start(w);
      newborn.add(w);
      return w;
    };
    await nap(30);
    return game.fresh();
  }
  // The text of a saved game -> its world, ready to go on. An Error says why not
  game.open = text => {
    const { world, format } = open(text);
    if (Object.entries(game.first).some(([id, at]) => String(world.plots[id]?.poly[0]) !== at))
      throw Error('it belongs to an older map');
    sim.ready(world, format);
    return world;
  };
  const whole = () => cam.toMap(5500, 4100, cam.fit());
  let w = await survey(REGIONS[0]);
  await desk.ready;
  await keep.open(game.server.kept);
  adopt(w);

  // A new game, or another opened, from the desk: what was being played is saved first, and a new one begins over the
  // whole map
  desk.adopt = w => {
    keep.now();
    if (/^Autosave, /.test(game.saveName || '')) game.saveName = null;
    adopt(w);
    keep.began(w, { fresh: newborn.has(w) });
    if (newborn.has(w)) {
      whole();
      document.body.classList.remove('three');
      wayfind();
    }
  };
  const uncover = () => {
      const c = document.querySelector('#cover');
      c.classList.add('gone');
      setTimeout(() => c.remove(), 600);
    },
    play = (w, how) => {
      keep.began(w, how);
      keep.start(() => game.world);
      game.ready = true;
    };
  if (town) {
    whole();
    requestAnimationFrame(frame);
    cover('Setting out Marrable', 0.6);
    wayfind();
    uncover();
    play(w, { fresh: true });
    await nap(250);
    await go(town);
    return;
  }

  // ---- The start page ----
  // not before: the page has to come up even when the desk doesn't
  const { signed } = paper ? await import('../paper/cards.mjs') : { signed: html => html };
  const body = document.body,
    box = document.createElement('section');
  body.classList.add('starting');
  box.id = 'start';
  box.className = 'lying';
  box.setAttribute('aria-label', 'Start');
  body.append(box);
  whole();
  requestAnimationFrame(frame);
  wayfind();
  let L = await keep.list(),
    page = L.length ? 'games' : 'region',
    note = '',
    busy = false;
  const saved = (s, i) =>
    `<button type="button" class="bundle" data-open="${i}" data-paper="bundle:${i}.start"><b>${i ? esc(s.name.replace(/^Autosave, .*/, 'Autosave')) : 'Go on'}</b><span>${[!i && !s.self ? esc(s.name) : '', s.t != null ? when(s.t) : ''].filter(Boolean).join(', ')}</span><small>${laid(s.at)}</small></button>`;
  const row = (a, b) => `<dt>${esc(a)}</dt><dd>${b}</dd>`,
    sheet = {
      games: () =>
        `${saved(L[0], 0)}<section class="new" data-paper="index:new"><button type="button" class="do" data-new="">New game</button></section>${
          L.length > 1
            ? `<div class="bundles" role="group" aria-label="Saved games">${L.slice(1)
                .map((s, i) => saved(s, i + 1))
                .join('')}</div>`
            : ''
        }`,
      region() {
        const f = facts(w);
        return `<section class="office" data-paper="office:region.start"><h2>${esc(region.name)}</h2><p class="sub">${f.date}. ${num(f.people)} people</p>${REGIONS.length > 1 ? `<p class="regions">${REGIONS.map((r, i) => `<button type="button" class="link" data-region="${i}" ${r === region ? 'aria-current="true"' : ''}>${esc(r.name)}</button>`).join(' ')}</p>` : ''}<h3>Places</h3><dl>${f.places.map(p => row(p.name, num(p.people))).join('')}</dl><h3>Work</h3><dl>${f.lives.map(x => row(x.name + (x.place ? ', ' + x.place : ''), `${num(x.hands)} hands`)).join('')}</dl>${f.sends.length ? `<h3>Sent out in a month</h3><dl>${f.sends.map(s => row(s.good, s.much)).join('')}</dl>` : ''}<div class="end">${L.length ? '<button type="button" class="do" data-back="">Back</button>' : '<span></span>'}${signed('<button class="go first" type="button" data-begin="">Begin</button>')}</div></section>`;
      },
    };
  const lay = () => {
    box.innerHTML = `<div class="column ${page}">${note ? `<p class="note" role="alert" data-paper="memo:start">${esc(note)}</p>` : ''}${sheet[page]()}</div>`;
    paper?.dress(box, game.world);
    box.querySelector('[data-open], [data-begin]')?.focus({ preventScroll: true });
  };
  const keys = e => {
    if (e.key === 'Escape' && page === 'region' && L.length) {
      page = 'games';
      lay();
    }
    if (!link.away || !e.target.closest?.('#away')) e.stopPropagation();
  };
  addEventListener('keydown', keys, true);
  addEventListener('resize', whole); // the game's own keys wait until there is a game
  await new Promise(done => {
    const leave = (w, how) => {
      removeEventListener('keydown', keys, true);
      removeEventListener('resize', whole);
      box.remove();
      body.classList.remove('starting');
      whole();
      dispatchEvent(new Event('resize'));
      play(w, how);
      done();
    };
    box.addEventListener('click', async e => {
      const b = e.target.closest('button'),
        d = b?.dataset;
      if (!b) return;
      e.stopPropagation();
      if (busy) return;
      busy = true;
      note = '';
      try {
        if (d.new !== undefined) {
          page = 'region';
          lay();
        } else if (d.back !== undefined) {
          page = 'games';
          lay();
        } else if (d.region) {
          w = await survey(REGIONS[d.region]);
          adopt(w);
          lay();
        } else if (d.begin !== undefined) leave(w, { fresh: true });
        else if (d.open) {
          const s = L[d.open],
            v = game.open(await keep.text(s));
          game.saveName = s.self ? null : s.name;
          adopt(v);
          leave(v, { going: s.self && !L.some(o => o.run === s.run && o.at > s.at) ? s.run : null });
        }
      } catch (e) {
        note = `It can’t be opened: ${e.message}`;
        lay();
      } finally {
        busy = false;
      }
    });
    lay();
    uncover();
  });
}
