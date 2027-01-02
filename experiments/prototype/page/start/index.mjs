// Getting into a game. The start page lies on the same table as the map. With a saved game the first thing is to go on
// with it; a new one begins with what is taken over (taking.mjs). ?go=marrable (or ?at=) leaves it out and begins in
// that place, for tests, and ?profile= says in which region (regions.mjs).
import { esc, when } from '../words.mjs';
import { link } from './link.mjs';
import { begun, keep, opened, packs, post, shown, trouble } from './keep.mjs';
import { REGIONS } from './regions.mjs';
import { bring, has, land, stand } from './worlds.mjs';
import { facts } from './facts.mjs';
import { both, cards, fit, layout } from './layout.mjs';
import { taking, whole as file } from './taking.mjs';
import { draw, settle } from './charts.mjs';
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
    town = q.get('go') || q.get('at');
  // The sheets are measured as soon as they are written, and for that their styles have to be there
  const styled = Promise.all(
    ['start.css', 'taking.css'].map(
      name =>
        new Promise(there => {
          const css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = new URL(name, import.meta.url);
          css.onload = css.onerror = there;
          document.head.append(css);
        }),
    ),
  );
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
  await packs.open();
  game.due = post;
  trouble((id, e) => {
    console.error(e);
    desk.notice(`${packs.nameOf(id)} has stopped: ${e.message}`, 12000);
  });
  let region;
  const newborn = new WeakSet();
  const modded = () => {
    game.mods = shown();
    game.layers.add(game.mods.layers);
  };
  // text: the world of a region as it was made. A new game from the desk begins in the same region again
  const begins = ({ id }, text) => {
    region = REGIONS.find(r => r.id === id);
    game.fresh = () => {
      const w = begun(text, id);
      modded();
      newborn.add(w);
      return w;
    };
  };
  // Its world has been fetched (bring): the page made ready for it, as it is on its first day. What is begun says which
  // numbers hold (packs.begin), so it is begun again each time it is chosen
  function settleIn(r) {
    const was = region;
    begins(r, stand(game, r.region, leave3d));
    try {
      return game.fresh();
    } catch (e) {
      region = was;
      throw e;
    }
  }
  // told: what the game says once it is open
  game.open = async text => {
    try {
      const { world, told, scenario } = await opened(text, async w => {
        const text = await land(game, w.region, say => desk.notice(say, 0), leave3d);
        return { text, first: game.first };
      });
      const r = REGIONS.find(r => r.id === scenario.id);
      if (r) begins(r, scenario.text);
      modded();
      if (told.length) setTimeout(() => desk.notice(told.map(q => `${q.text}.`).join(' '), 12000), 700);
      return world;
    } catch (e) {
      await land(game, game.world?.region); // what is being played goes on
      throw e;
    }
  };
  const whole = () => cam.toMap(5500, 4100, cam.fit());
  // Another region: back to the map, for what was drawn is gone
  function leave3d() {
    if (cam.mode !== '3d') return;
    whole();
    document.body.classList.remove('three');
    wayfind();
  }
  const wanted = REGIONS.find(r => r.id === q.get('profile')) ?? REGIONS[0];
  await bring(wanted.region, says => cover(says, 0.3));
  await nap(30);
  let w = settleIn(wanted);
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
  await styled;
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
  // The mods there are. Nobody who has none hears of them, and the others have one short line until they ask. Each says
  // what it brings, and of one with code that it can do whatever the game can; what is wrong with one stands under it,
  // and the game goes without
  const mods = () => {
      const on = packs.all.filter(q => q.played).length;
      return packs.all.length
        ? `<button type="button" class="do" data-mods="">Mods${on ? `, ${on} on` : ''}</button>`
        : '';
    },
    switched = () => (packs.all.length ? `<p class="links">${mods()}</p>` : ''),
    mod = (q, i) =>
      `<li class="${q.on ? 'on' : ''}"><b>${q.on ? `${i + 1}. ` : ''}${esc(q.name)}</b><span class="does">${q.on && i ? `<button type="button" class="do" data-up="${esc(q.folder)}" aria-label="Move ${esc(q.name)} up">Up</button>` : ''}<button type="button" class="do" data-mod="${esc(q.folder)}" aria-pressed="${q.on}">${q.on ? 'Switch off' : sure === q.folder ? 'Switch on all the same' : 'Switch on'}</button></span><p>${esc(q.brings).replace(/(\d) /g, '$1\u00a0')}</p>${q.code ? `<p class="code${sure === q.folder ? ' sure' : ''}">Has code, which can do whatever the game can do.</p>` : ''}${q.wrong
        .slice(0, 3)
        .map(t => `<p class="wrong" role="alert">${esc(t)}.</p>`)
        .join('')}${q.wrong.length > 3 ? `<p class="wrong">And ${q.wrong.length - 3} more.</p>` : ''}</li>`;
  // Those that are on first, and ours that only show what can be done last
  const listed = (f, head) => {
    const L = packs.all.filter(f);
    return L.length
      ? `${head ? `<h3>${head}</h3>` : ''}<ol class="mods">${L.map(q => mod(q, packs.all.indexOf(q))).join('')}</ol>`
      : '';
  };
  let sure = null, // the one with code that is to be switched on, and has been asked about once
    from = page, // where the list of mods was opened
    turned = false;
  const saved = (s, i) =>
    `<button type="button" class="bundle" data-open="${i}" data-paper="bundle:${i}.start"><b>${i ? esc(s.name.replace(/^Autosave, .*/, 'Autosave')) : 'Go on'}</b><span>${[!i && !s.self ? esc(s.name) : '', s.t != null ? when(s.t) : ''].filter(Boolean).join(', ')}</span><small>${laid(s.at)}</small></button>`;
  // A new game: what one takes over. What is worked out of a world is worked out once
  let tab = 'region', // which folder lies on top, where there is no room for both
    open = null, // whose personnel file lies over it
    making = null; // { region, says }: another one that isn't ready yet
  const known = new WeakMap(),
    of = w => known.get(w) ?? known.set(w, facts(w)).get(w),
    told = () => (note ? `<p class="note" role="alert" data-paper="memo:start">${esc(note)}</p>` : ''),
    sheet = {
      games: () =>
        `${saved(L[0], 0)}<section class="new" data-paper="index:new"><button type="button" class="do" data-new="">New game</button></section>${
          L.length > 1
            ? `<div class="bundles" role="group" aria-label="Saved games">${L.slice(1)
                .map((s, i) => saved(s, i + 1))
                .join('')}</div>`
            : ''
        }${packs.all.length ? `<section class="new few" data-paper="index:mods">${switched()}</section>` : ''}`,
      mods: () =>
        `<section class="office" data-paper="office:mods.start"><h2>Mods</h2>${listed(q => q.on || !q.example)}${listed(q => !q.on && q.example, 'Examples')}<div class="end"><button type="button" class="do" data-close="">Back</button></div></section>`,
    },
    table = (top = tab) =>
      taking({
        ...{ w, f: of(w), regions: REGIONS, at: region, tab: top, both: both(), making, back: L.length > 0, signed },
        ...{ note: told(), mods: mods(), k: cards() },
      });
  const lay = ({ quiet } = {}) => {
    const fresh = page === 'region',
      f = fresh && of(w);
    body.classList.toggle('taking', fresh);
    box.classList.toggle('taking', fresh);
    box.style.fontSize = '';
    box.innerHTML = fresh ? table() : `<div class="column ${page}">${told()}${sheet[page]()}</div>`;
    if (fresh) {
      box.classList.toggle('both', both());
      layout(box);
      settle(box, f);
    }
    whole();
    paper?.dress(box, game.world);
    // The first time the charts come when the sheets lie, so that nothing waits for them
    if (fresh)
      quiet ? draw(box, f, true) : requestAnimationFrame(() => setTimeout(() => page === 'region' && draw(box, of(w))));
    if (open) look(open);
    else if (!quiet) box.querySelector('[data-open], [data-begin]')?.focus({ preventScroll: true });
  };
  // Somebody's personnel file, over everything else, or none
  const look = id => {
    const was = open;
    open = id;
    box.querySelector('.st-over')?.remove();
    for (const e of box.children) e.inert = !!id;
    if (!id) return box.querySelector(`[data-who="${was}"]`)?.focus({ preventScroll: true });
    box.insertAdjacentHTML('beforeend', file(w, id));
    const e = box.querySelector('.st-over');
    fit(e);
    paper?.dress(e, game.world);
    e.querySelector('[data-put]').focus({ preventScroll: true });
  };
  // The other folder is laid out where nobody sees it, and its papers are drawn: then it is there at once
  const ahead = () => {
    if (page !== 'region' || both() || !paper || making) return;
    const e = document.createElement('div');
    e.className = 'ahead';
    e.inert = true;
    e.innerHTML = table(tab === 'region' ? 'staff' : 'region');
    box.append(e);
    layout(e);
    settle(e, of(w));
    paper.dress(e.querySelector('.st-folders'), game.world);
    e.remove();
  };
  // Another region: it may have to be made first, and meanwhile everything else can still be pressed
  const choose = async r => {
    if (r.id === (making?.region ?? region).id) return;
    note = '';
    making = r.id === region.id ? null : { region: r, says: '' };
    if (!making) return lay();
    const mine = making,
      // One that comes at once is shown at once, without a word about it
      slow = setTimeout(() => making === mine && page === 'region' && lay(), has(r.region) ? 0 : 250);
    try {
      await bring(r.region, says => {
        if (making !== mine || mine.says === says) return;
        mine.says = says;
        if (page === 'region') lay();
      });
      await nap(40); // so that the page shows what it is about before the region is begun
      if (making !== mine) return;
      again(r);
      making = null;
    } catch (e) {
      if (making !== mine) return;
      making = null;
      note = `${r.name} can’t be begun: ${e.message}`;
    } finally {
      clearTimeout(slow);
    }
    if (page === 'region') lay();
  };
  // Begins it, or if that fails the one there was
  const again = r => {
    try {
      w = settleIn(r);
    } catch (e) {
      if (r !== region) w = settleIn(region);
      throw e;
    } finally {
      adopt(w);
    }
  };
  box.classList.add('still');
  const keys = e => {
    box.classList.remove('still');
    if (e.key === 'Escape' && page === 'mods') box.querySelector('[data-close]').click();
    else if (e.key === 'Escape' && open) box.querySelector('[data-put]').click();
    else if (/^Arrow(Left|Right)$/.test(e.key) && e.target.matches?.('[data-tab]'))
      box.querySelector(`[data-tab]:not([data-tab="${tab}"])`).click();
    else if (e.key === 'Escape' && page === 'region' && L.length) {
      page = 'games';
      lay();
    }
    if (!link.away || !e.target.closest?.('#away')) e.stopPropagation();
  };
  addEventListener('keydown', keys, true); // the game's own keys wait until there is a game
  let calm = 0;
  const resized = () => {
    whole();
    clearTimeout(calm);
    if (page !== 'region') return;
    calm = setTimeout(() => {
      lay({ quiet: true });
      if (!open) box.querySelector('[data-begin]').focus({ preventScroll: true });
    }, 140);
  };
  addEventListener('resize', resized);
  // A place pointed at in a list is pointed at on the map
  const point = id => {
    if (!game.map || (game.map.hot ?? null) === id) return;
    game.map.hot = id;
    cam.dirty = true;
  };
  box.addEventListener('pointerover', e => point(e.target.closest?.('[data-at]')?.dataset.at ?? null));
  box.addEventListener('pointerleave', () => point(null));
  await new Promise(done => {
    const leave = (w, how) => {
      making = null; // whatever is still being made comes too late
      removeEventListener('keydown', keys, true);
      removeEventListener('resize', resized);
      clearTimeout(calm);
      point(null);
      box.remove();
      body.classList.remove('starting', 'taking');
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
      if (d.region) return choose(REGIONS[d.region]);
      busy = true;
      note = '';
      try {
        if (d.new !== undefined) {
          page = 'region';
          lay();
          setTimeout(ahead, 700);
        } else if (d.back !== undefined) {
          page = 'games';
          lay();
        } else if (d.mods !== undefined) {
          from = page;
          page = 'mods';
          lay();
        } else if (d.close !== undefined) {
          // The region as it is with them
          // (and one that came with a mod may be gone with it)
          if (turned) {
            const r = REGIONS.find(r => r.id === region.id) ?? REGIONS[0];
            await bring(r.region);
            again(r);
          }
          turned = false;
          sure = null;
          page = from;
          lay();
        } else if (d.mod || d.up) {
          const on = packs.all.filter(q => q.on).map(q => q.folder),
            q = packs.all.find(q => q.folder === (d.mod || d.up)),
            i = on.indexOf(q.folder);
          if (d.mod && !q.on && q.code && sure !== q.folder) sure = q.folder;
          else {
            if (d.up) on.splice(i - 1, 2, on[i], on[i - 1]);
            else if (q.on) on.splice(i, 1);
            else on.push(q.folder);
            sure = null;
            await packs.choose(on);
            turned = true;
          }
          lay();
          box.querySelector(`[data-mod="${q.folder}"]`)?.focus({ preventScroll: true });
        } else if (d.tab) {
          tab = d.tab;
          lay({ quiet: true });
          box.querySelector(`[data-tab="${tab}"]`)?.focus({ preventScroll: true });
        } else if (d.who) look(d.who);
        else if (d.put !== undefined) look(null);
        else if (d.begin !== undefined) {
          if (!making) leave(w, { fresh: true });
        } else if (d.open) {
          const s = L[d.open],
            v = await game.open(await keep.text(s));
          game.saveName = s.self ? null : s.name;
          adopt(v);
          leave(v, { going: s.self && !L.some(o => o.run === s.run && o.at > s.at) ? s.run : null });
        }
      } catch (e) {
        note = `${d.open ? 'It can’t be opened: ' : ''}${e.message}`;
        if (d.open) again(region);
        lay();
      } finally {
        busy = false;
      }
    });
    lay();
    uncover();
    setTimeout(() => (window.requestIdleCallback || setTimeout)(ahead), 900);
  });
}
