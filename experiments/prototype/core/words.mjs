// From a key and facts to a sentence: contracts/words.d.ts. It knows no word of any language.
const HOLE = /\{(\w+)(?::(\w+))?\}/g;
const there = x => x != null && x !== false && x !== '' && x === x;
// The text with its facts, or null if one it needs isn't there
export function fill(text, facts, formats = {}, name = id => id) {
  let lost = false;
  const put = (part, bare) => {
    let gone = false;
    const out = part.replace(HOLE, (_, k, as, at, whole) => {
      const v = facts[k];
      if (!there(v)) {
        gone = true;
        return '';
      }
      if (as && !formats[as]) throw Error(`{${k}:${as}}: there is no way of writing called ${as}`);
      const s = as ? formats[as](v, name) : String(v);
      // a sentence that begins with a fact begins with a capital
      return /(^|[.?!] )$/.test(bare + whole.slice(0, at)) ? s.charAt(0).toUpperCase() + s.slice(1) : s;
    });
    return [out, gone];
  };
  let done = '';
  for (const [, inside, plain] of text.matchAll(/\[([^\]]*)\]|([^[]+)/g)) {
    const [s, gone] = put(inside ?? plain, done);
    if (!gone) done += s;
    else if (inside == null) lost = true;
  }
  return lost ? null : done;
}
// Which facts a text needs, and which it can do without. For tests, and for whoever translates
export const holes = text => ({
  needs: [...text.replace(/\[[^\]]*\]/g, '').matchAll(HOLE)].map(m => m[1]),
  may: [...text.matchAll(/\[([^\]]*)\]/g)].flatMap(m => [...m[1].matchAll(HOLE)].map(n => n[1])),
});
// words: the tables of a loaded game. name(id): what somebody is called in this world. wording(key, list): which of
// several wordings is used, where there are several; it goes by when the speaker learnt to write
export const speaker =
  (words, name, wording = (_, L) => L[0].say) =>
  ({ say, ...facts }) => {
    const some = words.say[say],
      text = Array.isArray(some) ? wording(say, some) : some;
    if (text == null) return `(${say})`; // a key without words shows itself rather than nothing
    return fill(text, facts, words.formats, name) ?? `(${say})`;
  };
