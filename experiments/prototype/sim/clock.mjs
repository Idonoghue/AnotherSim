// Holding the years back, and letting them go: what a player does to the state of the art (docs/design/35-time.md). The
// calendar goes on, people grow older and things wear out, but what is made anew is made as it was done in that year.
//   freeze { year?, strands? }    nothing gets further than this year; left out, than today. Of all strands, or some
//   letGo {}                      it goes on from where it stands. Nothing jumps
// What somebody else holds back, a catastrophe or a scenario, the player can't let go. Through the door, like every
// act.
import { acts } from '../core/door.mjs';
import { G } from '../core/game.mjs';
import { art, bend, strandsOf, unbend } from '../core/time.mjs';

const ME = 'player';
const plans = {
  freeze(w, { year, strands } = {}) {
    const all = strandsOf(G),
      odd = (strands ?? []).find(s => !all.includes(s));
    if (year != null && !(year > 0)) return { ok: false, why: 'Say at which year it is to stop' };
    if (odd) return { ok: false, why: `Nobody knows of ${odd}. There are ${all.join(', ')}` };
    return {
      ok: true,
      why: year
        ? `Nothing will be made in a way that came after ${Math.floor(year)}`
        : 'Everything will go on being made as it is made today',
      do() {
        unbend(w, ME);
        for (const s of strands ?? all) bend(G, w, ME, { strands: [s], at: year ?? art(G, w, s) });
      },
    };
  },
  letGo: w => ({ ok: true, why: 'What is new will come in again, from where it stands', do: () => unbend(w, ME) }),
};
acts(
  Object.fromEntries(
    Object.entries(plans).map(([k, plan]) => [
      k,
      {
        quote: (w, args) => ({ ...plan(w, args), do: undefined }),
        does(w, args) {
          const { do: go, ...q } = plan(w, args);
          go?.();
          return q;
        },
      },
    ]),
  ),
);
