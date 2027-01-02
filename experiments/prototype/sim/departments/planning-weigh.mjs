// What the head of Economic Planning thinks will come of a project, asked of them for its sheet, and again when the
// player
// has left out a step or wants more homes. They look at it as on the day on which they laid it before us, with the
// prices of today. Nothing here decides anything.
//   weigh(w, me, paper) -> { brings, worth, after?, say?, why?, expects? } or null, if no money comes of it
// paper, and what comes of it, are in contracts/departments.d.ts (Entry, weigh).
import { drawnAs } from '../acts.mjs';
import { costOf, homesOn, houseCost, suited } from '../index.mjs';
import { sum } from '../money.mjs';
import { RAISES, REF } from './change.mjs';
import { buyOf, hopes, sayOf, whyOf, worksIdea } from './planning-ideas.mjs';
import { worthOfHomes } from './planning-land.mjs';
import { homeBrings, look } from './planning-look.mjs';

export function weigh(w, me, { act, args, key, months }) {
  if (!w.econ.history.length) return null;
  const whole = act === 'project',
    steps = whole ? args.steps : [{ act, args }],
    x = look(w, me),
    drawn = steps.map(s => (s.act === 'layOut' ? drawnAs(w, s.args) : null)),
    rows = [];
  let works = null,
    place;
  for (const s of steps) {
    if (s.act !== 'build') continue;
    const ref = REF.exec(s.args.plot),
      plot = ref ? drawn[ref[1]]?.plots[ref[2]] : w.plots[s.args.plot],
      { way, kit, size } = s.args;
    if (!plot) return null;
    ({ place } = plot);
    if (way) {
      works = { way, size, plot: ref ? null : s.args.plot };
      continue;
    }
    const homes = ref ? drawn[ref[1]].each[ref[2]]?.homes : homesOn(w, plot, kit);
    if (homes) rows.push({ plot: s.args.plot, kit, homes, cost: costOf(kit) ? houseCost(w, place, kit, homes) : 0 });
  }
  const f = whole && w.firms[steps.find(s => s.act === 'buyWorks')?.args.firm],
    homes = sum(rows.map(r => r.homes)),
    cost = sum(rows.map(r => r.cost));
  let o = null;
  if (works?.size) {
    const hands = works.size * suited(w, works.way, place).work;
    o = worksIdea(x, works.way, place, works.plot, hands, rows);
  } else if (f) o = buyOf(x, f);
  else if (homes)
    o = {
      ...{ what: 'homes', key: `quarter:${place}`, place, rows, homes, cost },
      ...{ brings: homes * homeBrings(x, place), worth: worthOfHomes(x, place, homes, cost) },
    };
  else if (act === 'buyLand') {
    const q = me.quote(act, args);
    return q['rent a year'] ? { brings: q['rent a year'] / 12, worth: 0.8 * q.cost, after: 1 } : null;
  }
  if (!o) return null;
  const after = o.what === 'buy' ? o.after : months || o.after,
    v = { brings: me.guess(key + ':brings', o.brings, { rosy: 1 }) };
  return {
    ...{ brings: o.brings, worth: o.worth, after },
    ...(whole
      ? {
          say: sayOf(x, o),
          why: whyOf(x, o, steps.find(s => RAISES.has(s.act))?.args),
          expects: hopes(x, { ...o, after }, v),
        }
      : {}),
  };
}
