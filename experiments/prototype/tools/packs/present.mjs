// The code of today with a few doors cut into it, for tools/packs-check.mjs alone. The files stay as they are: Node is
// given a changed copy of the text as it loads them. Import this before anything else of the game.
//   globalThis.SHORT(good), if it is there, says what the Outside neither sends nor takes
//   globalThis.HIRE, if it is there, hires in place of hireAll() in sim/index.mjs
//   recipe() remembers what it has worked out once; `made` lets a mod's change make it forget
//   A mod's owner is called cider:hollis, and nameOf() takes every colon for an account such as home:cray
import { registerHooks } from 'node:module';
if (!registerHooks) throw Error(`This needs Node 22.15 or newer, and this is ${process.version}`);

const CUTS = {
  'sim/index.mjs': [
    ['  hireAll(w, D, C, offers);', '  (globalThis.HIRE ?? hireAll)(w, D, C, offers);'],
    [
      "      if (q > 1e-6 && kind !== 'local') {",
      "      if (q > 1e-6 && kind !== 'local' && !globalThis.SHORT?.(g)) {",
    ],
    ['      if (n < 1e-6 || net <= 0 ||', '      if (globalThis.SHORT?.(g) || n < 1e-6 || net <= 0 ||'],
    [/$/, '\nexport { BASKET, TOWNONLY, EXTRA, CYCLE, OLD };\n'],
  ],
  'sim/money.mjs': [
    [
      "  id === 'pool'\n    ? 'the savings bank'",
      "  w.parties[id] ? w.parties[id].name : id === 'pool'\n    ? 'the savings bank'",
    ],
    [/$/, '\nexport { made };\n'],
  ],
  'sim/owners.mjs': [[/$/, '\nexport { AGE };\n']],
  'world/make.mjs': [[/$/, '\nexport { OWNERS };\n']],
};
registerHooks({
  load(url, context, next) {
    const r = next(url, context),
      name = Object.keys(CUTS).find(f => url.endsWith('/prototype/' + f));
    if (!name) return r;
    let text = String(r.source);
    for (const [what, by] of CUTS[name]) {
      if (typeof what === 'string' && text.split(what).length !== 2) throw Error(`${name} has changed: ${what}`);
      text = text.replace(what, by);
    }
    return { ...r, source: text };
  },
});
