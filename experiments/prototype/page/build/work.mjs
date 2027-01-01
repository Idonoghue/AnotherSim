// The draughtsman: plans streets, fits buildings on plots and sketches them, away from the page. He has a copy of the
// world of his own, and works on a copy of that, so nothing he draws is ever in the real one.
import { extend } from '../../world/extend.mjs';
import { join, raise } from '../../raise.mjs';
import { fits, homesIn } from '../../core/room.mjs';
import { begun, remember } from '../../core/looks.mjs';
import * as R from '../../record.mjs';
import { sketch } from './sketch.mjs';
let world = null,
  packs = null, // other packs than the base game, as soon as they are here
  models = new Map();
const local = (w, p) => p.poly.map(([x, y]) => [x - w.places[p.place].at[0], y - w.places[p.place].at[1]]),
  region = (w, p, Q) => Q.map(([x, y]) => [x + w.places[p.place].at[0], y + w.places[p.place].at[1]]);

const jobs = {
  // Streets and plots. ask: as askOf() in sim/acts.mjs makes it
  streets({ ask }) {
    const w = structuredClone(world),
      x = extend(w, ask);
    return {
      x,
      plots: x.ok ? Object.fromEntries(x.plots.map(id => [id, w.plots[id]])) : {},
      streets: x.ok ? Object.fromEntries(x.streets.map(id => [id, w.streets[id]])) : {},
      fields: x.ok ? Object.fromEntries([...x.fields, ...x.left].map(id => [id, w.fields[id]])) : {},
    };
  },
  // Which of these plots take a building of this kind, and where on them it would stand
  fit({ kit, plots }) {
    return plots.map(id => {
      const p = world.plots[id];
      let f = null;
      try {
        f = fits(kit, local(world, p), p.street);
      } catch {
        /* it doesn't */
      }
      return [id, f && { Q: region(world, p, f.Q), homes: homesIn(kit, f.W, f.D) }];
    });
  },
  // The building as it would stand there. b: what the record would say of it. own: the plot itself, if it is only
  // proposed
  ghost({ plot, b, basis, k, own }) {
    const lot = own || world.plots[plot];
    const key = plot + JSON.stringify([b, own?.poly]);
    let m = models.get(key);
    if (!m) {
      const w = {
          ...world,
          next: 1e6,
          log: [],
          plots: { ...world.plots, [plot]: { ...lot, building: null } },
          buildings: { ...world.buildings },
        },
        q = R.build(w, plot, { ...b, id: undefined });
      // as site() in sim/index.mjs will choose it
      q.made = begun(w, q);
      remember(w, q);
      q.id = 'b1000000';
      m = raise(w, q.id);
      if (models.size > 24) models.delete(models.keys().next().value);
      models.set(key, m);
    }
    const from = [m.at[0], m.at[1], 0],
      o = sketch(m.s, basis, k, from);
    return (
      o && { ...o, at: region(world, lot, [from])[0], n: m.s.n, height: m.height, corners: region(world, lot, m.Q) }
    );
  },
};
if (typeof WorkerGlobalScope !== 'undefined')
  onmessage = async ({ data: q }) => {
    if (q.more) {
      packs = join(q.more);
      return;
    }
    await packs;
    if (q.job === 'world') {
      world = q.world;
      models.clear();
      return;
    }
    try {
      const r = jobs[q.job](q);
      if (r?.px) {
        r.img = await createImageBitmap(new ImageData(r.px, r.w, r.h));
        delete r.px;
        postMessage({ n: q.n, r }, [r.img]);
      } else postMessage({ n: q.n, r });
    } catch (e) {
      postMessage({ n: q.n, error: e.message, stack: e.stack });
    }
  };
export const draughtsman = {
  know: w => {
    world = w;
    models.clear();
  },
  ...jobs,
}; // for tests in Node
