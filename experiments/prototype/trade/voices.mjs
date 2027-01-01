// How the owners of a mod write: their voices out of words/ (contracts/play.d.ts, Voice), among those of the base game.
//   voices(game) -> undo()
//   castOf(voice, id)       a voice as trade/letters.mjs wants it
import { fill, holes } from '../core/words.mjs';
import { CAST } from './letters.mjs';

export function voices({ words }) {
  const mine = Object.entries(words?.voices ?? {}).filter(([id]) => id.includes(':') && !CAST[id]);
  for (const [id, v] of mine) CAST[id] = castOf(v, id);
  return () => {
    for (const [id] of mine) delete CAST[id];
  };
}
const REASONS = ['fall', 'short', 'road', 'idle', 'rates', 'plots', 'works', 'ahead'],
  LISTS = ['tale', 'end', 'aside', 'past', ...REASONS],
  SHORT = [[['ask']], [['ask', 'end']], [['past', 'ask']], [['ask', 'aside']], [['ask']]];
const line = (x, topic) => {
  const o = typeof x === 'string' ? { say: x } : { ...x };
  o.topic = [o.topic ?? topic].flat();
  if (typeof o.say === 'string') {
    const text = o.say,
      { needs } = holes(text);
    if (/enclose|other sheet/.test(text)) o.topic = [...o.topic, 'enclosed'];
    o.say = F => fill(text, F);
    o.when ??= F => needs.every(k => F[k]);
  }
  return o;
};
export function castOf(v, id) {
  const { first = {}, ...rest } = v,
    c = { minds: 0.4, shapes: SHORT, ...rest };
  for (const s of LISTS)
    c[s] = [
      ...(rest[s] || []).map(x => line(x, REASONS.includes(s) ? 'ask' : s)),
      ...[first[s] ?? []].flat().map(x => ({ ...line(x, 'ask'), first: true })),
    ].map((x, i) => ({ ...x, id: `${id}.${s}.${i}` }));
  return c;
}
