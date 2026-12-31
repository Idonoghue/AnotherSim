// Programs [vertex text, fragment text] as lines: [a name, the text, the line for the list]. In the order of their
// hashes, for the order they are compiled in says nothing.
import { hash } from './common.mjs';

export const shaderLines = programs => {
  const all = new Map(
    programs.flatMap(([v, f]) =>
      [
        ['vertex', v],
        ['fragment', f],
      ].map(([kind, text]) => [hash(text), [kind, text]]),
    ),
  );
  return [...all]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([h, [kind, text]]) => {
      const L = text.split('\n');
      const parts = [];
      for (let i = 0; i < L.length; i += 40) parts.push(hash(L.slice(i, i + 40).join('\n')).slice(0, 5));
      return [`${kind}-${h}`, text, `${kind} ${h} ${text.length} characters, ${L.length} lines: ${parts.join(' ')}`];
    });
};
