// Puts the period kits beside the old ones, without editing the old files. Import this before building anything.
//   play(game) -> undo()    plays with other packs: their entries, and a drawing for each of their kits and styles
//   await join(more)        the same for a worker, which has only the base game (hire() in core/game.mjs)
import { KITS, TABLES, make as draw } from '../../buildings/kits.mjs';
import { G, use } from '../core/game.mjs';
import { dated } from '../core/time.mjs';
import { kindOf, styleFor } from '../core/looks.mjs';
import { homesIn } from '../core/room.mjs';
import { ADD as homes } from './homes.mjs';
import { ADD as works } from './works.mjs';
import { paveWith } from './land-ground.mjs';
import { hang } from './signs.mjs';
import { TOOLS, looks } from './tools.mjs';
import '../packs/base-1904/index.mjs';
// Each drawing with its size and stretch from its card
export const ADDED = {};
for (const [from, set] of Object.entries({ homes, works }))
  for (const [k, v] of Object.entries(set)) {
    if (KITS[k]) throw Error(`two kits are called ${k} (one from ${from})`);
    if (!G.kits[k]) throw Error(`${k} is drawn and has no card in packs/base-1904/kits.mjs`);
    const { size, stretch } = G.kits[k],
      [W, D] = size;
    ADDED[k] = { ...v, W, D, stretch };
    KITS[k] = [v.make, W, D];
    TABLES[k] = v.styles;
  }
export { KITS, TABLES };

// Draws a kit. Whoever has no building behind it, a sheet to look at, needn't say in which style. How many homes a row
// of that length has, where the rails lie and what a shop sells, says its card
export const make = (s, kit, seed, state = {}, W, D) =>
  draw(
    s,
    kit,
    seed,
    !ADDED[kit]
      ? state
      : {
          homes: homesIn(kit, W ?? KITS[kit][1]),
          ...(G.kits[kit]?.rails ? { rails: G.kits[kit].rails } : {}),
          ...(G.kits[kit]?.kinds ? { kind: kindOf({ kit, seed, made: state.made }) } : {}),
          ...state,
          style:
            state.style ||
            styleFor(dated(state.built ?? 1904), { kit, seed, room: () => [W ?? KITS[kit][1], D ?? KITS[kit][2]] }),
        },
    W,
    D,
  );

// ---- Other packs
// A kit of a mod may have another's drawing, by its card (`like`) or because its own isn't here. And a drawing knows
// its styles by name: only a 'bottle' kiln has bottles. So a style of another name, or with other numbers, is drawn as
// the one it is like, with its numbers put in the place of that one's for as long as it takes.
const BORN = Object.fromEntries(Object.entries(ADDED).map(([k, x]) => [k, new Set(Object.keys(x.styles))])),
  HOME = { ...G };
// "#9c5a44" as the drawings want it
const numbers = x =>
  typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)
    ? parseInt(x.slice(1), 16)
    : Array.isArray(x)
      ? x.map(numbers)
      : x && typeof x === 'object'
        ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, numbers(v)]))
        : x;
// What a style of a card comes to: { like: a style that the drawing has, numbers }
function resolved(game, id, name, seen = []) {
  const from = game.drawn[id] ?? id,
    q = game.kits[id].styles?.[name],
    born = BORN[from] ?? new Set(Object.keys(game.kits[from]?.styles || {}));
  if (!q || seen.includes(name) || game.plain?.[id]) return { like: born.has(name) ? name : [...born][0], numbers: {} };
  const under =
    q.like && q.like !== name && game.kits[id].styles[q.like]
      ? resolved(game, id, q.like, [...seen, name])
      : { like: born.has(q.like) ? q.like : born.has(name) ? name : [...born][0], numbers: {} };
  return { like: under.like, numbers: { ...under.numbers, ...numbers(q.numbers ?? {}) } };
}
// own(from, numbers): what draws a mod's own kit
function dressed(game, id, own) {
  const from = game.drawn[id] ?? id;
  return (s, r, W, D, st) => {
    const is = game.plain?.[id] || game.kits[id].styles?.[st.style] ? resolved(game, id, st.style) : null,
      was = st.style;
    if (from.includes(':')) {
      if (is) st.style = is.like;
      const h = own(from, is?.numbers)(s, r, W, D, st);
      st.style = was;
      if (s.info && is) s.info.name = was;
      return h;
    }
    // One of ours is told what it always was
    const { make, styles: T } = ADDED[from];
    if (!is) return make(s, r, W, D, st);
    const row = T[is.like];
    try {
      T[is.like] = { ...row, ...is.numbers };
      st.style = is.like;
      return make(s, r, W, D, st);
    } finally {
      T[is.like] = row;
      st.style = was;
      if (s.info) s.info.name = was;
    }
  };
}
// A mod's own drawing is told what the contract says and handed its tools (tools.mjs)
const byMod = game => (from, numbers) => (s, r, W, D, st) => game.drawings[from](s, r, W, D, looks(st, numbers), TOOLS);
/** @param {any} game */
export function play(game) {
  const own = byMod(game);
  // Undone from the last to the first: when the registries are as they were, what is made of them is made again
  const back = [
    () => {
      paveWith(G);
      hang(G.signs);
    },
    use(game),
  ];
  paveWith(game);
  hang(game.signs);
  const put = (T, k, v) => {
    const was = T[k];
    T[k] = v;
    back.push(() => (was === undefined ? delete T[k] : (T[k] = was)));
  };
  for (const [id, c] of Object.entries(game.kits)) {
    if (!id.includes(':')) continue;
    const make = dressed(game, id, own);
    put(KITS, id, [make, ...c.size]);
    put(ADDED, id, { ...(game.drawn[id].includes(':') ? {} : { ...ADDED[game.drawn[id]], styles: {} }), make });
    put(TABLES, id, {});
  }
  // And what the mods have changed about our own
  for (const id of new Set(
    Object.keys(game.changed)
      .filter(k => k.startsWith('kits/'))
      .map(k => k.slice(5).split('.')[0]),
  )) {
    const c = game.kits[id];
    if (!KITS[id] || id.includes(':')) continue;
    const other = Object.values(c.styles ?? {}).some(q => q.numbers || q.like);
    put(KITS, id, [other ? dressed(game, id, own) : KITS[id][0], ...c.size]);
  }
  return () => back.reverse().forEach(f => f());
}
let leave = null,
  joined = Promise.resolve();
async function joinNow(more) {
  const drawings = {};
  for (const [id, [url, one]] of Object.entries(more.files ?? {})) {
    const { default: d } = await import(url);
    drawings[id] = one ? d[one] : d;
  }
  leave?.();
  const game = { ...more, drawings };
  for (const k of ['goods', 'land', 'trades', 'kits', 'signs', 'surfaces', 'jobs', 'timelines', 'owners'])
    game[k] = { ...HOME[k], ...more[k] };
  leave = play(game);
}
// One after the other, as they were sent
export const join = more => (joined = joined.then(() => joinNow(more)));
