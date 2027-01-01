// Economic Planning: land, homes, works of our own, aid to others, relief, firms from Outside, and the letters of the
// owners. The head thinks in projects: a works that the region lacks, with its ground, its homes and its loan, as one
// thing with one reason.
//
// WHAT IT INTENDS, for the page to pencil on the map before anything is begun or paid for:
//   w.departments.of.planning.notes.plans = [{
//     id: 'n4', t: 14,     its name for as long as it is intended, and since which month
//     what: 'works' | 'homes' | 'streets' | 'buy' | 'reopen' | 'firm',
//     place: 'marrable',
//     say: 'A clothing shed at Marrable, for forty hands',      a line for a label
//     why: 'All the clothes sold here are brought in. ...',     what it is for, as in a proposal
//     state: 'drawing'     it is being drawn up
//          | 'saving'      they think it sound, and wait until there is money enough
//          | 'asked'       it lies before the player: proposal says which, 'p12'
//          | 'waiting'     agreed and begun, but this part of it waits until its street is finished
//     cost: 13000,         pounds, as the head sees it
//     marks: [mark, ...],  where. May be empty: then only the place is known so far
//   }]
//   mark: { plot: 'p68', kit: 'mill', way?: 'clothing shed', homes?: 6 }      to stand on a plot there is already
//       | { outline: [[x, y], ...], kit?, way?, homes? }                      a plot not laid out yet, region metres
//       | { street: [[x, y], ...], w: 5.4 }                                   a street not laid out yet: middle, width
//       | { firm: 'pallister' }                                               a works there is, to be bought or opened
// A plan leaves the list when all of it is begun (what is built is in w.econ.sites from then on) or when it is given
// up.
import { plain } from './heads.mjs';
import { department } from './index.mjs';
import { aid, ours, relief, shut } from './planning-aid.mjs';
import { fields, homes, streets } from './planning-land.mjs';
import { callers, come } from './planning-firms.mjs';
import { think } from './planning-ideas.mjs';
import { look } from './planning-look.mjs';
import { answers } from './planning-post.mjs';
import { carryOn } from './planning-project.mjs';
import '../acts.mjs';

department('planning', {
  name: 'Economic Planning',
  clerks: 1.5,
  set: 'ask',
  sets: {},
  first: w => plain(w, 'planning'),
  decide(w, me) {
    if (!w.econ.history.length) return;
    // Signed for, or begun by whoever was here before: it goes on, whoever looks after it now
    carryOn(w);
    come(w);
    const x = look(w, me);
    x.saving = me.notes.plans?.some(p => p.state === 'saving');
    callers(x);
    think(x);
    answers(x);
    aid(x);
    ours(x);
    shut(x);
    relief(x);
    homes(x);
    streets(x);
    fields(x);
  },
});
