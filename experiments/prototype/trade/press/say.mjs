// Chooses words for the paper, and remembers what it has used. The tables are in packs/base-1904/paper/index.mjs, and
// whatever a mod adds to them.
//   const say = teller(w, P, mood)     P: what the paper remembers (w.econ.press). mood: what tempers() in mood.mjs
//   says
//   say(key, facts, how)   the words, or '' if there are none that fit and have rested. how: { least: months that they
//                          must have rested, must: take the one that has rested longest, if there is no other }
//   say.keep()             what has been said since the last keep() was printed, and is remembered.   say.drop() it
//   wasn't
// The same game says the same: the choice goes by the seed. What was written for the temper that the editor is in comes
// first, as soon as it has rested, for that is how he is heard to change; then whatever was never used.
import { G } from '../../core/game.mjs';
import { calendar, on, throwOf, weight } from '../../core/time.mjs';
import { fill } from '../../core/words.mjs';

export const REST = 14; // months before a wording may come again
const lists = new WeakMap(); // the tables of the game that is loaded, by key. Only a memory
export function wordings(key) {
  const T = G.words.say ?? {};
  let m = lists.get(T);
  if (!m) lists.set(T, (m = {}));
  const L = T[key];
  return (m[key] ??= L == null ? [] : typeof L === 'string' ? [{ say: L }] : L);
}
// Is it so? 'many !ours': a fact is there, or isn't
export const so = (cond, F) =>
  !cond ||
  cond.split(/\s+/).every(q => (q[0] === '!' ? !F[q.slice(1)] : F[q] != null && F[q] !== false && F[q] !== ''));

const TEMPER = /(?<!\S)(angry|cross|pleased|glad)(?!\S)/;
export function teller(w, P, mood = {}) {
  const used = (P.used ??= {});
  let said = [];
  const say = (key, facts = {}, { least = REST, must = false } = {}) => {
    const F = { ...mood, ...facts },
      year = calendar(w),
      just = said.filter(s => s[0] === key).map(s => s[1]),
      L = wordings(key)
        .map((q, i) => {
          if (!so(q.if, F)) return null;
          if (q.timeline && q.timeline !== 'any' && q.timeline !== on(w)) return null;
          if (q.years && weight(q.years, year).w <= throwOf(w.seed, 'learnt', key, i)) return null;
          // Firms are many: 'Messrs Tolley have'. One person, or the Administration, isn't spoken of so
          if (F.alone && key.startsWith('paper.') && !key.startsWith('paper.advert') && q.say.includes('{firm}'))
            return null;
          // 'Messrs Tolley are building on to the brewery', and not 'to Messrs Tolley's brewery'
          const twice = /\{firm\}[^]*\{works\}/.test(q.say) && F.works?.startsWith(F.firm),
            text = fill(q.say, twice ? { ...F, works: `the ${F.noun}` } : F, G.words.formats);
          // What has been written for just such a case goes before what always does
          return (
            text && {
              ...{ i, text, last: used[key]?.[i] ?? -1, by: throwOf(w.seed, 'paper', key, i) - (q.if ? 0.3 : 0) },
              temper: TEMPER.test(q.if ?? '') ? 1 : 0,
            }
          );
        })
        .filter(q => q && !just.includes(q.i)),
      rested = L.filter(q => q.last < 0 || w.t - q.last >= least),
      [q] = (rested.length || !must ? rested : L).sort((a, b) => b.temper - a.temper || a.last - b.last || a.by - b.by);
    if (!q) return '';
    said.push([key, q.i]);
    return q.text.trim();
  };
  say.keep = () => {
    for (const [key, i] of said) (used[key] ??= {})[i] = w.t;
    said = [];
  };
  say.drop = () => void (said = []);
  return say;
}
