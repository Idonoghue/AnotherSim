// Plays a saved game again, from its seed and the list of what was done in it, and says whether it comes out the same.
//   node tools/replay.mjs <save>             from the first day
//   node tools/replay.mjs <save> <earlier>   from an earlier save of the same game: for one whose list begins later, or
//                                            to find out between which two saves it went another way
//   list                                     what was done, month by month, and nothing played
//   --mods <folder>                          where the mods lie that it was played with. Left out: mods/
// What was given while the month turned, by a department or a mod's step, isn't given again: it has to come about by
// itself, and is held against the list.
// Where it differs there is either something that changes the world without going through the door (core/door.mjs), or
// the save was made by other code than this. It says what differs, and the first month that does. Exit 1 if anything.
import fs from 'node:fs';
import path from 'node:path';
import '../fake.mjs';
import { act, begin, list } from '../core/door.mjs';
import { G } from '../core/game.mjs';
import { load as loadPacks } from '../core/packs.mjs';
import { FORMAT, open, reopen, write } from '../core/save.mjs';
import { mend } from '../core/sums.mjs';
import { date } from '../core/time.mjs';
import { month, ready } from '../sim/index.mjs';
import '../sim/clock.mjs';
import { first } from '../sim/newcomers.mjs'; // and with it sim/acts.mjs
import '../sim/departments/all.mjs';
import { post } from '../trade/offers.mjs';
import { load } from '../world/make.mjs';
import { pour } from './packs/pour.mjs';
import { read } from './packs/read.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
const PROTO = path.join(import.meta.dirname, '..'),
  OURS = { ...G };
// The base game with these mods, as the page loads them, and as this scenario
async function played(ids, folder, scenario = '1904') {
  if (!ids.length && scenario === '1904') return OURS;
  mend(); // a mod writes Math.exp and means the game's. The page's server sees to that in the page
  const packs = [await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true, bare: true })];
  for (const id of ids) packs.push(await read(path.join(folder, id), { bare: true }));
  const game = loadPacks(packs, { scenario }),
    gone = ids.filter(id => !game.packs.some(p => p.id === id));
  if (gone.length)
    throw Error(
      `${gone.join(', ')} can't be played with from ${folder}: ${game.told.find(q => gone.includes(q.pack))?.text}`,
    );
  return game;
}
const mods = L => (L ?? []).map(p => p.id).filter(id => id !== 'base');
// save, earlier: as open() gives them. due(w): what the month does with the post, and whoever else decides in it.
// folder: where the mods lie
/** @param {any} save @param {any} [earlier] @param {(w: any) => void} [due] @param {string} [folder] */
export async function replay(save, earlier, due = post, folder = path.join(PROTO, 'mods')) {
  const began = save.commands[0],
    at = [...(earlier?.commands ?? [])].reverse().find(c => c.act === 'packs')?.args.packs;
  let undo = () => {};
  const playing = game => {
    undo();
    undo = pour(game);
  };
  try {
    const as = save.scenario;
    let w = copy(earlier ? earlier.world : await load(save.world.seed, false, false, save.world.region));
    const odd = [];
    if (earlier) {
      playing(reopen(earlier, await played(mods(at ?? earlier.packs), folder, as)).game);
      ready(w, earlier.format);
      begin(w, copy({ since: earlier.since, commands: earlier.commands }));
    } else {
      playing(
        await played(began?.act === 'packs' && !began.t && !began.args.new ? mods(began.args.packs) : [], folder, as),
      );
      if (save.world.starts) w.starts = save.world.starts;
      first(w);
    }
    const skip = list(w).commands.length;
    const on = t => {
      while (w.t < t) month(w, { due });
    };
    for (const c of save.commands.slice(skip).filter(c => !c.inside)) {
      on(c.t);
      let why;
      if (c.act === 'packs') {
        // It was closed, and opened again with other mods
        const now = open(write(w));
        playing(reopen(now, await played(mods(c.args.packs), folder, as)).game);
        w = now.world;
        ready(w, now.format);
        begin(w, now);
      }
      try {
        const r = act(w, c.act, c.args, c.by);
        why = r?.ok === false ? r.why || 'refused' : null;
      } catch (e) {
        why = e.message;
      }
      if (!!why !== !!c.no) odd.push({ ...c, why });
    }
    on(save.world.t);
    // What came about in the months, in the order in which it did. Only the first that is otherwise says anything
    const [was, is] = [save.commands.slice(skip), list(w).commands.slice(skip)].map(L => L.filter(c => c.inside)),
      i = was.findIndex((c, i) => JSON.stringify(c) !== JSON.stringify(is[i]));
    if (i >= 0 || is.length > was.length) {
      const c = was[i] ?? is[was.length];
      odd.push({ ...c, why: was[i] ? 'not decided so again' : 'decided now, and not then' });
    }
    return { w: copy(w), commands: list(w).commands, odd };
  } finally {
    undo();
  }
}

// Where two worlds part: [{ at, was, is }], a few of each table
export function parted(a, b, at = '', out = [], most = 3) {
  if (a === b) return out;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    out.push({ at, was: a, is: b });
    return out;
  }
  const from = out.length;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (at && out.length - from >= most) break;
    parted(a[k], b[k], at ? `${at}.${k}` : k, out, most);
  }
  return out;
}
// The first month whose line in the books is otherwise
const since = (a, b) => {
  const [A, B] = [a, b].map(w => w.econ.history),
    i = A.findIndex((h, i) => JSON.stringify(h) !== JSON.stringify(B[i]));
  return i < 0 ? null : A[i].t;
};

if (path.resolve(process.argv[1] || '') === import.meta.filename) {
  const i = process.argv.indexOf('--mods'),
    folder = i > 0 ? path.resolve(process.argv[i + 1]) : undefined,
    files = process.argv.slice(2).filter((a, k) => a !== 'list' && (i < 0 || (k + 2 !== i && k + 2 !== i + 1))),
    [save, earlier] = files.map(f => open(fs.readFileSync(f, 'utf8')));
  if (!save) {
    console.log('node tools/replay.mjs <save> [<earlier save>] [list]');
    process.exit(1);
  }
  const w = save.world,
    when = t => {
      const d = date(w, t);
      return `${'Jan Feb Mar Apr May June July Aug Sept Oct Nov Dec'.split(' ')[d.month]} ${d.year} (month ${t})`;
    };
  const said = c =>
    `${when(c.t)}: ${c.by ? `${c.by}: ` : ''}${c.act} ${JSON.stringify(c.args).slice(0, 160)}${c.no ? '   refused' : ''}`;
  console.log(
    `Seed ${w.seed}, ${when(w.t)}. ${save.commands.length} things done since ${when(save.since)}. Packs: ${save.packs.map(p => `${p.id} ${p.version}`).join(', ') || 'not written down'}`,
  );
  if (process.argv.includes('list')) {
    for (const c of save.commands) console.log('  ' + said(c));
    process.exit(0);
  }
  if (save.format !== FORMAT)
    console.log(`It was saved in shape ${save.format ?? 'of before they had numbers'}, and today's is ${FORMAT}`);
  if (!earlier && save.since > 0) {
    console.log(
      `Its list begins with ${when(save.since)}, so it can't be played from the first day. Give an earlier save`,
    );
    process.exit(1);
  }
  if (earlier && JSON.stringify(save.commands.slice(0, earlier.commands.length)) !== JSON.stringify(earlier.commands)) {
    console.log('The second is no earlier save of the same game: another list');
    process.exit(1);
  }
  const t0 = performance.now(),
    { w: again, odd } = await replay(save, earlier, undefined, folder),
    L = parted(w, again);
  console.log(`Played again in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  for (const c of odd.slice(0, 5))
    console.log(`  Otherwise: ${said(c)}, and now ${c.inside ? c.why : c.why ? `refused: ${c.why}` : 'done'}`);
  const from = since(w, again);
  if (from != null) console.log(`  The books differ from ${when(from)} on`);
  for (const d of L.slice(0, 20))
    console.log(
      `  ${d.at}: ${JSON.stringify(d.was)?.slice(0, 90)} in the save, ${JSON.stringify(d.is)?.slice(0, 90)} now`,
    );
  if (L.length > 20) console.log(`  and ${L.length - 20} more`);
  console.log(L.length || odd.length ? 'ANOTHER GAME' : 'The same game, to the last penny');
  process.exit(L.length || odd.length ? 1 : 0);
}
