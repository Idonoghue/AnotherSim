// The world of a region as it was made, before its first day, and what the page knows of it while it is played in.
//   await land(game, region, tell, leave)     the page is ready for that region: its world has been fetched, and what
//   was
//   drawn
//                 of another is gone. region: as it stands in a world, and nothing for the first
//                 (contracts/world.d.ts).
//                 A large one the server makes only when somebody asks for it, and that may take minutes:
//                 tell(sentence) hears meanwhile how far it has got. leave() is called when another was open in 3D
// What it leaves in the game: first, where each plot began, and baked, how each building looked when the places were
// drawn up, so that only what has changed since is drawn anew. text: the world itself, to begin in.
import { mark } from '../../view/index.mjs';
import { ask } from './regions.mjs';

const kept = new Map(),
  nap = ms => new Promise(r => setTimeout(r, ms));

async function fetched(region, tell) {
  for (;;) {
    const r = await fetch('/world' + ask(region)),
      text = await r.text();
    if (r.ok) return text;
    if (r.status !== 503) throw Error(text);
    tell(text);
    await nap(500);
  }
}
export async function land(game, region = '', tell = () => {}, leave = () => {}) {
  if (region === 'marrable') region = '';
  if (!kept.has(region)) {
    const text = await fetched(region, tell),
      w = JSON.parse(text);
    kept.set(region, {
      text,
      first: Object.fromEntries(Object.values(w.plots).map(p => [p.id, String(p.poly[0])])),
      baked: new Map(Object.values(w.buildings).map(b => [b.id, mark(b)])),
    });
  }
  const { text, first, baked } = kept.get(region);
  if (game.region !== undefined && game.region !== region) {
    // Its places go by the same names, so nothing that was drawn of the other may stay
    const old = game.view;
    leave();
    game.server = game.view = null;
    old?.close();
  }
  Object.assign(game, { region, first, baked });
  return text;
}
