// What the core needs to know of every kit to choose among them and among their styles: what each is for, and in which
// years each style was usual. Entered in the registry (core/game.mjs) as soon as this is loaded, and so are the jobs
// and
// what streets are laid with.
// A style's years stand in its table as `built: [from, to]`. Two tables mean two things by it, as those who wrote them
// chose: a house may come three years sooner or later and all are equally likely meanwhile; a works' style comes and
// goes, a quarter as likely at both ends. As windows (Years in contracts/time.d.ts) they are these.
import { enter } from '../core/game.mjs';
import { ADD as homes } from './homes.mjs';
import { ADD as works } from './works.mjs';
import { JOBS } from './jobs.mjs';
import { LAID } from './land-ground.mjs';

const years = (id, [a, b], nth) => {
  // Once all of them are over, the first in the list of those that ended last comes back. Hence the thousandths
  if (homes[id]) {
    const end = b + 3 + (9 - nth) / 1000;
    return { from: a - 3, usual: a - 3, fading: end, until: end };
  }
  const soft = Math.max(4, (b - a) * 0.2);
  return { from: a, usual: a + soft, fading: b - soft, until: b, seldom: 0.25 };
};
export const CARDS = Object.fromEntries(
  Object.entries({ ...homes, ...works }).map(([id, k]) => [
    id,
    {
      for: k.uses[0],
      // one for so many metres of front: a row, which goes on as its neighbour is
      ...(k.homes ? { homes: id === 'terrace' ? { each: 4.9 } : 1 } : {}),
      styles: Object.fromEntries(
        Object.entries(k.styles).map(([n, q], i) => [
          n,
          {
            years: years(id, q.built, i),
            often: q.odds ?? q.w ?? 1,
            ...(q.min ? { front: q.min } : {}),
            // in a house's table `deep` is how deep the house is, and not what it needs
            ...(q.deep && !homes[id] ? { deep: q.deep } : {}),
          },
        ]),
      ),
    },
  ]),
);
enter('kits', CARDS);
enter('jobs', JOBS);
enter('surfaces', LAID);
