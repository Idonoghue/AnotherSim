// One of every kind of proposal, opened on the map: the map goes to its place, all of it in the part that no paper
// covers and large enough to be seen, and it is drawn there. What has no place leaves the map alone. What kinds there
// are, and that none is forgotten: cabinet/spots-check.mjs, which needs no page.
//   node tools/test.mjs places
//   PICTURES=1 node page/test-places.mjs [w h] [name]        a picture of each, or of those with this name
import { alone } from '../tools/test/kit.mjs';
const mine = process.argv[1] === import.meta.filename ? process.argv.slice(2) : [],
  [w = 1280, h = 720] = mine.filter(a => /^\d+$/.test(a)).map(Number),
  name = mine.find(a => !/^\d+$/.test(a)) ?? '';
export const test = {
  page: 'at=holm',
  flat: true,
  w,
  h,
  async run(t) {
    const { d, ok, calm } = t;
    const L = await d.run(async name => {
      const K = await import('./cabinet/test-kinds.mjs'),
        { act } = await import('../core/door.mjs'),
        sim = await import('../sim/index.mjs'),
        w = game.world;
      for (const dept of ['staff', 'finance', 'works', 'planning']) act(w, 'leaveTo', { dept, set: 'hand' });
      for (let i = 0; i < 2; i++) sim.month(w, { due: game.due });
      act(w, 'dismiss', { dept: 'works' }); // or there is no chair to be filled
      // Nobody has to wait for the camera here
      const was = matchMedia.bind(window);
      window.matchMedia = q => (/reduced-motion/.test(q) ? { matches: true, addEventListener() {} } : was(q));
      const L = K.kinds(w).filter(k => k.args && k.name.startsWith(name));
      return L.map(k => ({ name: k.name, nowhere: k.nowhere, id: K.before(w, k) }));
    }, name);
    await d.run(() => {
      game.desk.changed(true);
      game.cam.toMap(5500, 4000, 0.2);
    });
    await calm();
    const stand = () =>
        d.run(() => Object.values((({ x, y, ppm }) => ({ x: Math.round(x), y: Math.round(y), ppm }))(game.cam.spot()))),
      home = await stand(),
      like = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 4 && Math.abs(a[2] / b[2] - 1) < 0.02;
    for (const k of L) {
      await d.run(id => game.desk.open('cabinet', id), k.id);
      await calm();
      const at = await stand(),
        q = await d.run(async () => {
          const { points, colours } = await import('./cabinet/plans.mjs'),
            { cam, world } = game,
            { beside } = game.desk.cabinet,
            [W, H] = cam.size(),
            [left, foot] = cam.cover,
            M = beside.aims.flatMap(r => r.marks),
            P = M.flatMap(m => points(world, m)).map(p => cam.toScreen(p[0], p[1])),
            span = i => Math.max(...P.map(p => p[i])) - Math.min(...P.map(p => p[i]));
          return {
            sheet: !!document.querySelector('#side .minute'),
            free: P.every(([x, y]) => x > left && x < W && y > 0 && y < H - foot),
            large: P.length ? Math.round(Math.max(span(0) / (W - left), span(1) / (H - foot)) * 100) : 0,
            long: M.some(m => m.road || m.around),
            stands: M.length > 0 && M.every(m => m.stands),
            drawn: colours().boxes.some(b => /^n\d/.test(b[0])),
            names: [...new Set(beside.placed.map(r => r.label))].join(', '),
          };
        });
      if (process.env.PICTURES) await d.shot(`places-${k.name.replace(/\W+/g, '-')}-${w}`);
      if (k.nowhere)
        ok(
          `${k.name}: the map stays where it is`,
          q.sheet && like(home, at) && !q.drawn,
          like(home, at) ? q.names : at,
        );
      else
        ok(
          `${k.name}: ${q.names}`,
          q.sheet &&
            !like(home, at) &&
            q.free &&
            q.drawn &&
            (!q.long || q.large > 50 || at[2] > 1) &&
            (!q.stands || at[2] > 0.7),
          q.sheet && q.free && q.drawn ? `${q.large}% of the free part, ${at[2].toFixed(2)}` : JSON.stringify(q),
        );
      await d.run(() => game.desk.close());
      await calm();
    }
    ok('and afterwards the map is where it was', like(home, await stand()), [home, await stand()]);
    await t.noProblems();
  },
};
await alone(import.meta, test);
