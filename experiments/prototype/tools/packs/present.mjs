// The code of today with a few doors cut into it, for tools/packs-check.mjs alone. The files stay as they are: Node is
// given a changed copy of the text as it loads them. Import this before anything else of the game.
import { registerHooks } from 'node:module';
if (!registerHooks) throw Error(`This needs Node 22.15 or newer, and this is ${process.version}`);

const CUTS = {
  'sim/index.mjs': [[/$/, '\nexport { OLD };\n']],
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
