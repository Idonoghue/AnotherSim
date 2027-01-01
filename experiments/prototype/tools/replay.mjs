// Plays a saved game again, from its seed and the list of what was done in it, and says whether it comes out the same.
//   node tools/replay.mjs <save>             from the first day
//   node tools/replay.mjs <save> <earlier>   from an earlier save of the same game: for one whose list begins later, or
//                                            to find out between which two saves it went another way
//   list                                     what was done, month by month, and nothing played
// Where it differs there is either something that changes the world without going through the door (core/door.mjs), or
// the save was made by other code than this. It says what differs, and the first month that does. Exit 1 if anything.
import fs from 'node:fs';
import path from 'node:path';
import '../fake.mjs';
import { act, begin, list } from '../core/door.mjs';
import { G } from '../core/game.mjs';
import { FORMAT, open, reopen } from '../core/save.mjs';
import { date } from '../core/time.mjs';
import { play } from '../kits/index.mjs';
import { month, ready, start } from '../sim/index.mjs';
import '../sim/newcomers.mjs'; // and with it sim/acts.mjs
import { post } from '../trade/offers.mjs';
import { load } from '../world/make.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
// save, earlier: as open() gives them. each(w): after every month, for whoever wants to look
/** @param {any} save @param {any} [earlier] @param {(w: any) => void} [each] */
export async function replay(save, earlier, each) {
  const undo = Object.keys(save.lent).length ? play(reopen(save, { ...G }).game) : () => {};
  try {
    const w = earlier ? copy(earlier.world) : copy(await load(save.world.seed)),
      skip = earlier ? earlier.commands.length : 0,
      odd = [];
    if (earlier) {
      ready(w, earlier.format);
      begin(w, copy({ since: earlier.since, commands: earlier.commands }));
    } else {
      if (save.world.starts) w.starts = save.world.starts;
      start(w);
      begin(w);
    }
    const on = t => {
      while (w.t < t) {
        month(w, { due: post });
        each?.(w);
      }
    };
    for (const c of save.commands.slice(skip)) {
      on(c.t);
      let why;
      try {
        const r = act(w, c.act, c.args);
        why = r?.ok === false ? r.why || 'refused' : null;
      } catch (e) {
        why = e.message;
      }
      if (!!why !== !!c.no) odd.push({ ...c, why });
    }
    on(save.world.t);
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
  const files = process.argv.slice(2).filter(a => a !== 'list'),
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
  const said = c => `${when(c.t)}: ${c.act} ${JSON.stringify(c.args).slice(0, 160)}${c.no ? '   refused' : ''}`;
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
    { w: again, odd } = await replay(save, earlier),
    L = parted(w, again);
  console.log(`Played again in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  for (const c of odd.slice(0, 5))
    console.log(`  Another answer: ${said(c)}, and now ${c.why ? `refused: ${c.why}` : 'done'}`);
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
