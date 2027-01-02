// The page's line to its little server. When nobody answers it says so on a slip, with the command that starts the
// server, looks again every two seconds, and lets whatever was waiting go on when it is back.
// Importing this also gives the page's own fetch a plain word for a server that is gone, wherever in the page it was
// asked, in place of the browser's "Failed to fetch".
import { ask as where } from './regions.mjs';

const real = window.fetch.bind(window),
  nap = ms => new Promise(r => setTimeout(r, ms)),
  SILENT = 'No answer from the server';
let game = null,
  paper = null,
  away = false,
  command = 'node experiments/prototype/page/serve.mjs --stay',
  misses = 0,
  slip = null,
  asking = null;
const heard = { lost: [], back: [] };

// What the server says of itself, or null. A busy one gets a second chance; one that isn't there is known at once.
const ask = () =>
  (asking ||= (async () => {
    try {
      const r = await real('/state' + where(game?.region), { signal: AbortSignal.timeout(5000) }),
        s = await r.json();
      if (!s.places || !s.kept) throw Error('somebody else is there');
      misses = 0;
      command = s.command || command;
      if (game) game.server = s;
      if (away) back();
      return s;
    } catch (e) {
      if (e.name === 'TimeoutError' && ++misses < 3) return null;
      lost();
      return null;
    } finally {
      asking = null;
    }
  })());
const lost = () => {
  if (away) return;
  away = true;
  if (game) game.server = { world: 'away', places: {}, say: '' };
  show();
  for (const f of heard.lost) f();
};
const back = () => {
  away = false;
  slip?.remove();
  slip = null;
  for (const f of heard.back) f();
};

window.fetch = async (u, o) => {
  try {
    return await real(u, o);
  } catch (e) {
    if (o?.signal?.aborted || new URL(u.url || u, location).origin !== location.origin) throw e;
    await ask();
    throw Error(SILENT);
  }
};

function show(place) {
  if (!slip) {
    slip = document.createElement('div');
    slip.id = 'away';
    slip.innerHTML = `<aside role="status"${paper ? ' data-paper="wire:away"' : ''}><p>The game’s server has stopped. You can play on over the map${link.keeps ? '; this browser keeps the game' : ''}. To start it again, paste this into a terminal:</p><p><code></code></p><p class="then" hidden></p><button type="button">Copy</button></aside>`;
    const code = slip.querySelector('code'),
      b = slip.querySelector('button');
    code.textContent = command;
    b.onclick = async e => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(command);
      } catch {
        getSelection().selectAllChildren(code);
        if (!document.execCommand('copy')) return;
      }
      b.textContent = 'Copied';
    };
    document.body.append(slip);
    paper?.dress(slip, game?.world);
  }
  if (place) {
    const p = slip.querySelector('.then');
    p.hidden = false;
    p.textContent = `${place} opens when it is back.`;
  }
}

export const link = {
  keeps: false, // whether keep.mjs can keep games in this browser
  get away() {
    return away;
  },
  on: (what, f) => heard[what].push(f),
  here: async () => !!(await ask()) || !away,
  // is it worth trying the same thing again? Yes if it was the server; once, if it was only cut off
  again: async (e, o) => !(await link.here()) || (!o.again && /fetch|network|No answer/.test(e.message)),
  watch(g, p) {
    game = g;
    paper = p;
    const look = async () => {
      if (away || !document.hidden) await ask();
      setTimeout(look, away ? 2000 : 5000);
    };
    look();
  },
  // The server's state. While it is away this waits, and gives null when the one who asked no longer wants it: `wanted`
  // says no, or the map has been moved on from where it was
  async state(wanted = () => true, place) {
    const at = () => (game?.cam?.mode === 'map' ? [...game.cam.flat, game.cam.ppm] : null),
      from = at(),
      moved = () => {
        const a = at();
        return (
          from &&
          a &&
          (Math.hypot(a[0] - from[0], a[1] - from[1]) * a[2] > 200 || Math.abs(Math.log(a[2] / from[2])) > 0.7)
        );
      };
    for (;;) {
      const s = await ask();
      if (s) return s;
      if (away) show(place);
      await nap(away ? 700 : 200);
      if (!wanted() || moved()) return null;
    }
  },
};
