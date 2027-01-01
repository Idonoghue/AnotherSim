// Games saved by older code, brought up to the shape the world has now: one step for each time it changed. A save says
// by a number which shape it has (core/save.mjs). Until the 1st of January 2027 it was the bare world without one, and
// kindOf() goes by the first thing that is missing.
//   upTo(world, format)     mends it where it lies, from that number on
// A step looks at each thing by itself: an old game may have been opened by newer code and saved again, and then it has
// some of both. A step with nothing to do is here as well, so that every number can be looked up.
// Who changes the world's shape puts the number up in core/save.mjs, writes a step here, and keeps a save of the kind
// that was, made by the code that made it (sim/older-check.mjs).
import { FORMAT } from '../core/save.mjs';
import { begun, remember } from '../core/looks.mjs';
import { muster } from './builders.mjs';
import { muster as muster_ } from './gangs.mjs';
import { nameOf } from './money.mjs';

const sites = w => w.econ.sites.filter(s => s.kind === 'building' && !s.made);

export const STEPS = [
  {
    to: 2, // 4b299f0, 30 December 2026
    what: 'A letter says in a line what it is about, and a notice is read or not',
    lacks: w => (w.trade?.letters || []).some(l => !l.brief),
    up(w) {
      // All but the last month's count as read: nobody wants to be told the news of years again
      w.econ.readSince ??= w.t - 1;
      for (const l of w.trade.letters) l.brief ??= w.econ.news.find(e => e.letter === l.id)?.text ?? nameOf(w, l.to);
    },
  },
  {
    to: 3, // b66b18c
    what: 'The history counts the homes that stand empty, are full or in ruins, who wants work, and the roads',
    nothing: 'It was never counted, so those charts begin with the month in which the game is opened',
  },
  {
    to: 4, // cb26acf
    what: 'A field is divided: streets take what they need, and the rest goes on as a field',
    nothing: 'A field that was taken whole stays taken',
  },
  {
    to: 5, // 9c62448
    what: 'There are only so many builders, and they are somewhere',
    lacks: w => !w.econ.builders,
    up(w) {
      w.econ.builders = muster(w);
    },
  },
  {
    to: 6, // ba47793, 31 December
    what: 'What a building looks like is written down, for those going up too',
    lacks: w => Object.values(w.buildings).some(b => !b.made) || sites(w).length > 0,
    up(w) {
      remember(w);
      for (const s of sites(w)) {
        s.made = begun(w, s);
        s.style = undefined;
      }
    },
  },
  {
    to: 7, // 407adb4
    what: 'A road knows how much of it has been mended since it was laid',
    lacks: w => Object.values(w.roads).some(l => l.mended == null),
    up(w) {
      for (const l of Object.values(w.roads)) l.mended ??= 0;
    },
  },
  {
    to: 8, // 80066d7, 1 January 2027
    what: 'Works is made of gangs, and the money for the roads is how many there are',
    lacks: w => !w.econ.gangs,
    up(w) {
      const d = w.departments?.of.works;
      if (d) {
        // Its clerks are overhead from now on, and the gangs are the men its road money has paid all along
        d.office ??= Math.max(1, d.staff);
        delete d.fixed;
        delete d.sets.spend;
        if (d.set !== 'hand') d.sets.station ??= 'run';
        w.departments.proposals = w.departments.proposals.filter(p => p.act !== 'spend');
      }
      if (!w.econ.gangs) muster_(w);
      // What was dug by builders waits for a gang now, and has one next month
      for (const s of w.econ.sites) delete s.from;
    },
  },
];
export const kindOf = w => (STEPS.find(s => s.lacks?.(w))?.to ?? FORMAT + 1) - 1;
export function upTo(w, format = kindOf(w)) {
  for (const s of STEPS) if (s.to > format) s.up?.(w);
}
