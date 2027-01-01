// Building work in the picture.   node tools/test.mjs life-build
// Does a site rise with its work; does the finished house take its place in one frame, never neither and never both;
// does a click find the plot; do sites come back after a loaded game; does a house come down; does a pause hold the
// men?
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'at=marrable&paper=0',
  async run(t) {
    const { d, ok, look, nap } = t;
    await d.until(() => !!window.life?.sites, 30000);
    const at = await d.run(async () => {
      const w = game.world,
        { fits } = await import('/experiments/prototype/core/room.mjs'),
        sim = await import('/experiments/prototype/sim/index.mjs'),
        o = w.places.marrable.at,
        P = Object.values(w.plots)
          .filter(
            p =>
              p.place === 'marrable' &&
              !p.building &&
              p.gone == null &&
              !w.econ.sites.some(s => s.plot === p.id) &&
              fits(
                'cottage',
                p.poly.map(q => [q[0] - o[0], q[1] - o[1]]),
                p.street,
              ),
          )
          .sort(
            (a, b) =>
              Math.hypot(a.poly[0][0] - 5600, a.poly[0][1] - 4000) -
              Math.hypot(b.poly[0][0] - 5600, b.poly[0][1] - 4000),
          )[0];
      window.P = P;
      window.S = sim.site(w, {
        kind: 'building',
        payer: 'administration',
        place: 'marrable',
        plot: P.id,
        kit: 'cottage',
        use: 'home',
        homes: 1,
        work: 100,
        what: 'a cottage',
      });
      S.at = 6;
      S.work = 95;
      const X = P.poly.map(q => q[0]),
        Y = P.poly.map(q => q[1]);
      return [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2];
    });
    await d.run(() => {
      game.view.run(true);
      window.keepRun = game.view.run;
      game.view.run = () => {};
    });
    await look({ x: at[0], y: at[1], ppm: 10 });
    const T = 'game.view.sites.get("marrable").town',
      top = () => d.run(`${T}.items.get('site:' + S.id)?.hi[2]`),
      wait = p =>
        d.until(
          p => Math.abs((life.sites.at.get(S.id)?.p ?? -1) - p) < 0.03 && !game.view.sites.get('marrable').queue.size,
          20000,
          p,
        );
    await wait(0.05);
    const a = await top();
    await d.run(() => {
      S.work = 50;
    });
    await wait(0.5);
    const b = await top();
    ok('it rises with the work', b > a + 1.5, `${a?.toFixed(1)} then ${b?.toFixed(1)} m`);
    ok('there are men at it', (await d.run(() => life.sites.stats.men)) > 2);
    const pick = await d.run(() => {
      const T = game.view.sites.get('marrable').town,
        it = T.items.get('site:' + S.id),
        o = game.world.places.marrable.at,
        q = game.view.project([(it.lo[0] + it.hi[0]) / 2 + o[0], (it.lo[1] + it.hi[1]) / 2 + o[1], it.lo[2] + 1.2]),
        h = game.view.pick(q[0], q[1]);
      return { ...h, plot0: P.id };
    });
    ok(
      'a click on it finds the plot, and no building',
      pick.building === null && pick.plot === pick.plot0,
      JSON.stringify([pick.building, pick.plot]),
    );
    // The pause
    await d.run(() => window.keepRun(false));
    await nap(300);
    const men = () =>
        d.run(() => {
          life.movers.lists.forEach(l => (l.n = 0));
          life.fill({ stage: game.view.stage, ...game.view.stage.seen });
          return ['man', 'hand', 'mower', 'muffled']
            .map(k => {
              const l = life.movers.lists.get(k);
              return l ? Array.from(l.f.slice(0, l.n * 12)).join() : '';
            })
            .join();
        }),
      m1 = await men();
    await nap(600);
    ok('a pause holds the men', m1 === (await men()));
    await d.run(() => window.keepRun(true));
    // Finished: the record says so, and the picture follows. Look after every frame.
    await d.run(() => {
      S.work = 2;
    });
    await wait(0.97);
    await d.run(async () => {
      const sim = await import('/experiments/prototype/sim/index.mjs');
      window.seen = [];
      const T = game.view.sites.get('marrable').town,
        f = game.view.frame;
      const see = () => {
        const b = game.world.plots[P.id].building,
          n = T.order.filter(i => i.id === 'site:' + S.id || (b && i.id === b));
        seen.push(
          n.length +
            (n[0]?.id.startsWith('site') ? 's' : 'b') +
            (n[0] &&
            b &&
            n[0].mark ===
              JSON.stringify([
                game.world.buildings[b].kit,
                game.world.buildings[b].made.whole.look,
                game.world.buildings[b].seed,
                game.world.buildings[b].built,
                game.world.buildings[b].state,
                game.world.buildings[b].made.sign?.look,
              ])
              ? '!'
              : ''),
        );
      };
      game.view.frame = t => {
        const r = f(t);
        see();
        return r;
      };
      S.work = 0;
      S.brick = 0;
      S.other = 0;
      sim.month(game.world);
      game.view.follow(game.world);
    });
    await d.until(() => seen.at(-1)?.endsWith('!'), 20000);
    await nap(300);
    const L = await d.run(() => seen.filter((s, i) => s !== seen[i - 1]));
    ok(
      'the house takes its place in one frame',
      L.every(s => s[0] === '1'),
      L.join(' '),
    );
    ok(
      'and is the house that rose',
      await d.run(() => game.world.buildings[game.world.plots[P.id].building].seed === S.seed),
    );
    // Down again
    await d.run(async () => {
      const R = await import('/experiments/prototype/record.mjs');
      window.B = game.world.plots[P.id].building;
      R.clear(game.world, B, 'test');
      window.downs = [];
      game.view.follow(game.world);
    });
    await d.until(() => game.view.sites.get('marrable').town.items.has('down:' + B), 20000);
    ok(
      'it stands when the pulling down begins',
      await d.run(
        () =>
          game.view.sites.get('marrable').town.items.has('down:' + B) &&
          !game.view.sites.get('marrable').town.items.has(B),
      ),
    );
    const h0 = await d.run(() => game.view.sites.get('marrable').town.items.get('down:' + B).hi[2]);
    await d.run(() => {
      life.sites.falls.get(B).from -= 48;
    });
    await d
      .until(h => (game.view.sites.get('marrable').town.items.get('down:' + B)?.hi[2] ?? h) < h - 0.6, 20000, h0)
      .catch(() => {});
    const h1 = await d.run(() => game.view.sites.get('marrable').town.items.get('down:' + B)?.hi[2]);
    ok('it comes down by stages', h1 < h0 - 0.6, `${h0?.toFixed(1)} then ${h1?.toFixed(1)}`);
    await d.run(() => {
      life.sites.falls.get(B).from -= 60;
    });
    await d
      .until(() => ![...game.view.sites.get('marrable').town.items.keys()].some(k => k.startsWith('down:')), 20000)
      .catch(() => {});
    ok(
      'and is gone',
      await d.run(() => ![...game.view.sites.get('marrable').town.items.keys()].some(k => k.startsWith('down:'))),
    );
    // A loaded game: the same world read from text, with a site half done
    await d.run(async () => {
      const sim = await import('/experiments/prototype/sim/index.mjs');
      window.S = sim.site(game.world, {
        kind: 'building',
        payer: 'administration',
        place: 'marrable',
        plot: P.id,
        kit: 'cottage',
        use: 'home',
        homes: 1,
        work: 100,
        what: 'a cottage',
      });
      S.work = 40;
      S.at = 6;
    });
    await wait(0.6);
    await d.run(() => {
      game.world = JSON.parse(JSON.stringify(game.world));
      game.view.follow(game.world);
    });
    await d.until(() => game.view.sites.get('marrable').town.order.some(i => i.id === 'site:' + S.id), 20000);
    await d.until(() => !game.view.busy, 20000);
    await nap(300);
    const n = await d.run(() => game.view.sites.get('marrable').town.order.filter(i => i.id === 'site:' + S.id).length);
    ok('a loaded game shows its sites again, once', n === 1, n);
    await t.noProblems();
    const L2 = d.log.filter(l => /Life/.test(l));
    ok('and Life has not complained', !L2.length, L2.slice(0, 2).join(' '));
  },
};
await alone(import.meta, test);
