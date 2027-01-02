// The game saves itself: to the server, in a folder apart from the games the player named, and in this browser
// (IndexedDB) as well, so that it is still there when the server is gone.
// A few saves go round (rounds.mjs): one for each half year of play, the newest always as it was a moment ago.
import { act, begin } from '../../core/door.mjs';
import { G } from '../../core/game.mjs';
import { open, reopen, write } from '../../core/save.mjs';
import { play } from '../../kits/index.mjs';
import { ready } from '../../sim/index.mjs';
import { doorOf, trouble } from '../../sim/mods.mjs';
import '../../sim/clock.mjs'; // what can be done: to time, and when packs come and go
import { first as firstDay } from '../../sim/newcomers.mjs';
import '../../sim/departments/all.mjs';
import { post } from '../../trade/offers.mjs';
import { voices } from '../../trade/voices.mjs';
import { link } from './link.mjs';
import { packs } from './packs.mjs';
export { packs, post, trouble };
import { stale, slot } from './rounds.mjs';

// ---- Beginning a game, and opening one
let leave = [];
const playing = game => {
  for (const f of leave.reverse()) f();
  leave = [play(game), voices(game)];
};
// The text of a region as it was made, and the scenario that is played in it -> its world on the first day
export function begun(text, scenario) {
  packs.begin(scenario);
  playing(packs.game);
  const w = JSON.parse(text);
  return firstDay(w);
}
// The text of a saved game -> { world, told, scenario }, ready to go on. told: what the player should know of its mods.
// made(world) -> { text, first }: its region as it was made, and where each plot of it began (worlds.mjs). scenario:
// { id, text }, what it began as. An Error says why it can't be opened
export async function opened(text, made) {
  const save = open(text),
    w = save.world,
    id = save.scenario ?? '1904',
    { text: region, first } = await made(w);
  if (Object.entries(first).some(([id, at]) => String(w.plots[id]?.poly[0]) !== at))
    throw Error('it belongs to an older map');
  packs.begin(id); // for the numbers that hold in that one only
  if (id !== '1904') w.scenario = id;
  const off = packs.all.filter(q => !q.on).map(q => q.id),
    { game, told } = reopen(save, packs.game, off);
  playing(game);
  ready(w, save.format);
  begin(w, save);
  // Packs that have come or gone since it was last played are part of how it was played
  const these = L => L.map(({ id, version }) => ({ id, version })),
    was = save.commands.findLast(c => c.act === 'packs')?.args.packs ?? these(save.packs),
    is = these(packs.game.packs);
  if (was.length && JSON.stringify(was) !== JSON.stringify(is))
    act(w, 'packs', { packs: is, new: told.filter(q => q.kind === 'new').map(q => q.pack) });
  return { world: w, told, scenario: { id, text: region } };
}

// What the page shows of the mods it is played with, as it has its own: layers, and tabs of a town's sheet
export function shown() {
  const mine = Object.entries(G.layers).filter(([id]) => id.includes(':'));
  return {
    layers: mine.map(([id, L]) => ({ ...L, id, paint: w => L.paint(w, doorOf(w)) })),
    tabs: Object.entries(G.sheets)
      .filter(([id, S]) => id.includes(':') && S.of === 'place')
      .map(([id, S]) => ({
        ...{ id, name: S.name, layer: S.layer },
        layerOf: name => mine.find(q => q[0] === `${id.split(':')[0]}:${name}`)?.[0] ?? name.replace(/^base:/, ''),
        read: (w, place) => S.read(w, place, doorOf(w)),
      })),
  };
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
