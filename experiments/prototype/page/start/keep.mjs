// The game saves itself: to the server, in a folder apart from the games the player named, and in this browser
// (IndexedDB) as well, so that it is still there when the server is gone.
// A few saves go round (rounds.mjs): one for each half year of play, the newest always as it was a moment ago.
import { act, begin } from '../../core/door.mjs';
import { G } from '../../core/game.mjs';
import { open, reopen, write } from '../../core/save.mjs';
import { play } from '../../kits/index.mjs';
import { ready, start } from '../../sim/index.mjs';
import '../../sim/clock.mjs'; // what can be done: to time, and when packs come and go
import '../../sim/newcomers.mjs';
import '../../sim/departments/all.mjs';
import { link } from './link.mjs';
import { stale, slot } from './rounds.mjs';

// ---- Beginning a game, and opening one
const mine = { ...G }; // what the player has switched on
let other = null;
const playing = game => {
  other?.();
  other = game ? play(game) : null;
};
// The text of a region as it is on its first day -> its world
export function begun(text) {
  playing(null);
  const w = JSON.parse(text);
  start(w);
  begin(w);
  return w;
}
// The text of a saved game -> { world, told }, ready to go on. told: what the player should know of its mods.
// first: where each plot of this region begins. An Error says why it can't be opened
export function opened(text, first) {
  const save = open(text),
    w = save.world;
  if (Object.entries(first).some(([id, at]) => String(w.plots[id]?.poly[0]) !== at))
    throw Error('it belongs to an older map');
  const { game, told } = reopen(save, mine);
  playing(save.packs.length > 1 ? game : null);
  ready(w, save.format);
  begin(w, save);
  // Packs that have come or gone since it was last played are part of how it was played
  const packs = L => L.map(({ id, version }) => ({ id, version })),
    was = save.commands.findLast(c => c.act === 'packs')?.args.packs ?? packs(save.packs),
    is = packs(mine.packs);
  if (was.length && JSON.stringify(was) !== JSON.stringify(is))
    act(w, 'packs', { packs: is, new: told.filter(q => q.kind === 'new').map(q => q.pack) });
  return { world: w, told };
}

// ---- Saving it
const mint = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join(''),
  wish = r =>
    new Promise((yes, no) => {
      r.onsuccess = () => yes(r.result);
      r.onerror = () => no(r.error);
    });
let db = null,
  world = () => null,
  run = null,
  last = '',
  at = 0,
  t = 0,
  first = '';
const unsent = new Map(); // unsent: what the server hasn't got yet, by key

const heads = async () => {
  if (!db) return [];
  try {
    return await wish(db.transaction('heads').objectStore('heads').getAll());
  } catch {
    return [];
  }
};
// The page may be closing, and then nothing it still wants to do with an answer is done: so the game itself goes in and
// is committed at once, and the old ones are cleared out after that
function store(head, text) {
  if (!db) return;
  const open = () => {
    const x = db.transaction(['heads', 'texts'], 'readwrite');
    x.onabort = () => console.warn('Not kept in this browser: ' + x.error?.message);
    return [x, x.objectStore('heads'), x.objectStore('texts')];
  };
  try {
    {
      const [x, H, T] = open();
      H.put(head);
      T.put(text, head.key);
      x.commit?.();
    }
    {
      const [x, H, T] = open();
      H.getAll().onsuccess = e => {
        for (const s of stale(e.target.result, head.run)) {
          H.delete(s.key);
          T.delete(s.key);
        }
        x.commit?.();
      };
    }
  } catch (e) {
    console.warn('Not kept in this browser: ' + e.message);
  }
}
async function send() {
  if (link.away) return;
  for (const [key, s] of [...unsent])
    try {
      const r = await fetch('/self/' + key, {
        method: 'PUT',
        body: s.text,
        headers: { 'x-anothersim': '1', 'x-at': String(s.at) },
      });
      if (r.ok ? unsent.get(key) === s : r.status < 500) unsent.delete(key);
    } catch {
      return;
    }
}

export const keep = {
  async open(name) {
    try {
      const q = indexedDB.open('anothersim-' + name, 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore('heads', { keyPath: 'key' });
        q.result.createObjectStore('texts');
      };
      db = await Promise.race([wish(q), new Promise((_, no) => setTimeout(() => no(Error('it does not open')), 3000))]);
      link.keeps = true;
    } catch (e) {
      console.warn('Nothing can be kept in this browser: ' + e.message);
    }
  },
  // A game has begun, or was opened. going: the run it goes on with; without it this is a game of its own from here.
  // fresh: nothing has happened in it yet, so there is nothing to save
  began(w, { going, fresh } = {}) {
    run = going || mint();
    last = '';
    at = performance.now();
    t = w.t;
    first = fresh ? signs(w) : '';
  },
  now() {
    const w = world();
    if (!w || !run || (first && first === signs(w))) return;
    at = performance.now();
    t = w.t;
    let text;
    try {
      text = write(w);
    } catch (e) {
      console.warn('Not saved: ' + e.message);
      return;
    }
    if (text === last) return;
    last = text;
    first = '';
    const head = { key: slot(run, w.t), run, t: w.t, at: Date.now() };
    store(head, text);
    unsent.set(head.key, { text, at: head.at });
    if (unsent.size > 3) unsent.delete(unsent.keys().next().value);
    send();
  },
  start(f) {
    world = f;
    const gone = () => {
      if (document.hidden) keep.now();
    };
    document.addEventListener('visibilitychange', gone);
    addEventListener('pagehide', () => keep.now());
    link.on('lost', () => keep.now());
    link.on('back', () => {
      keep.now();
      send();
    });
    setInterval(() => {
      const w = world(),
        ago = performance.now() - at;
      if (w && (ago > 60000 || (ago > 15000 && w.t - t >= 3)))
        (window.requestIdleCallback || setTimeout)(() => keep.now());
    }, 2000);
  },
  // Every game that can be opened, newest first: { name, at, t, self?, here? }. What only this browser has, or has
  // newer, is `here`, and is sent on to the server
  async list() {
    let L = [];
    try {
      L = await (await fetch('/saves')).json();
    } catch {}
    const mine = await heads();
    for (const h of mine) {
      const s = L.find(s => s.self === h.key);
      // Its clock is the file's, and that may be a little off. But a month ahead is a month ahead
      if (s && s.at >= h.at - 1500 && s.t >= h.t) continue;
      if (s) L.splice(L.indexOf(s), 1);
      L.push({ name: 'Autosave', at: h.at, t: h.t, self: h.key, run: h.run, here: true });
      wish(db.transaction('texts').objectStore('texts').get(h.key)).then(
        text => {
          if (text) {
            unsent.set(h.key, { text, at: h.at });
            send();
          }
        },
        () => {},
      );
    }
    return L.sort((a, b) => b.at - a.at);
  },
  async text(s) {
    if (s.here) return wish(db.transaction('texts').objectStore('texts').get(s.self));
    const r = await fetch(s.self ? '/self/' + s.self : '/saves/' + encodeURIComponent(s.name));
    if (!r.ok) throw Error(await r.text());
    return r.text();
  },
};
// Whether anything has happened at all
const signs = w =>
  [w.t, w.next, w.log.length, w.parties.administration.cash, w.econ.loans.length, w.econ.sites.length].join();
