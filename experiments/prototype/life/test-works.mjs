// Works at work: is the swap of a works for one without its still wheels, wagons and sacks clean?   node
// tools/test.mjs life-works
import { alone } from '../tools/test/kit.mjs';
// After every frame: one item under the works' own id; and Life draws the wheels in just those frames in which the
// still ones are out.
const watch = d =>
  d.run(() => {
    const v = game.view,
      f = v.frame,
      at = () => v.sites.get(v.here);
    window.L = { frames: 0, items: new Set(), gap: 0, both: 0, whole: 0, sky: 0, plough: 0 };
    const s = at();
    for (const l of [s.whole, s.near])
      if (l && !l.told) {
        l.told = 1;
        const k = l.sky.bind(l);
        l.sky = (...a) => {
          if (a[3]) L.sky++;
          return k(...a);
        };
      }
    const p = s.town.plough.bind(s.town);
    s.town.plough = (...a) => {
      L.plough++;
      return p(...a);
    };
    v.frame = t => {
      const r = f(t),
        s = at(),
        T = s?.town;
      if (!r || !T || !window.pit) return r;
      const n = T.order.filter(i => i.id === pit).length;
      if (!n) return r;
      L.frames++;
      L.items.add(n);
      const left = !!life.works.left(T, pit),
        drawn = life.movers.lists.get('pitwheel')?.n || 0;
      if (!left) L.whole++;
      if (left && !drawn) L.gap++;
      if (!left && drawn) L.both++;
      return r;
    };
  });
const swappedIn =
  d =>
  (ms = 40000) =>
    d.until(
      () =>
        life?.works
          .list(game.world, game.view.here)
          .every(id => game.world.buildings[id].gone != null || life.works.left(life.town, id)) &&
        !game.view.sites.get(game.view.here).queue.size,
      ms,
    );
export const test = {
  page: 'at=marrable&paper=0',
  async run(t) {
    const { d, ok, look, nap } = t,
      swapped = swappedIn(d);
    await d.until(() => !!window.life?.works, 30000);
    await d.run(() => {
      game.view.run(true);
      window.realRun = game.view.run;
      game.view.run = () => {};
      window.pit = Object.values(game.world.buildings).find(b => b.kit === 'pit').id;
    });
    const c = await d.run(() => {
        const p = game.world.plots[game.world.buildings[pit].plot],
          X = p.poly.map(q => q[0]),
          Y = p.poly.map(q => q[1]);
        return [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2];
      }),
      there = { place: 'stennet', x: c[0], y: c[1], ppm: 7, turn: 0 };
    await d.run(async o => {
      await game.view.show('stennet', o);
      game.place = 'stennet';
    }, there);
    await watch(d);
    await look(there, 2500);
    await swapped();
    await nap(300);
    const a = await d.run(() => ({ ...L, items: [...L.items], swaps: life.works.stats.swaps }));
    ok(
      'one works at a time takes its place, under its own name',
      a.items.join() === '1' && a.swaps >= 2,
      JSON.stringify(a),
    );
    ok('no frame without wheels, none with both', !a.gap && !a.both);
    ok('the light and the yard are left alone', a.sky === 0 && a.plough === 0, `${a.sky} skies, ${a.plough} yards`);
    ok(
      'a click finds the pit',
      (await d.run(() => {
        const T = life.town,
          i = T.items.get(pit),
          s = game.view.sites.get('stennet'),
          q = game.view.project([(i.lo[0] + i.hi[0]) / 2 + s.at[0], (i.lo[1] + i.hi[1]) / 2 + s.at[1], i.F + 1]);
        return game.view.pick(q[0], q[1] - 20)?.building;
      })) === (await d.run(() => pit)),
    );
    ok('it still smokes', await d.run(() => life.town.items.get(pit).smoke.length > 0));
    // The record changes it three times in a moment
    await d.run(async () => {
      const R = await import('/experiments/prototype/record.mjs'),
        w = game.world;
      L.gap = L.both = L.whole = L.frames = 0;
      for (const k of [0.25, 1, 0.75]) {
        R.alter(w, pit, { work: k });
        game.view.follow(w);
        await new Promise(r => setTimeout(r, 60));
      }
    });
    await nap(400);
    await swapped();
    await nap(400);
    const b = await d.run(() => {
      const i = life.town.items.get(pit),
        b = game.world.buildings[pit];
      return {
        ...L,
        items: [...L.items],
        right: i.mark === JSON.stringify([b.kit, b.made.whole.look, b.seed, b.built, b.state, b.made.sign?.look]),
      };
    });
    ok('the newest state wins', b.right && b.items.join() === '1');
    ok(
      'and it never goes back to the whole one on the way',
      !b.whole && !b.gap && !b.both,
      JSON.stringify([b.whole, b.gap, b.both, b.frames]),
    );
    await d.run(async () => {
      const R = await import('/experiments/prototype/record.mjs');
      R.alter(game.world, pit, { work: 0 });
      game.view.follow(game.world);
    });
    await nap(500);
    await swapped();
    const turn = () =>
      d.run(() => {
        const l = life.movers.lists.get('pitwheel');
        return l ? Array.from({ length: l.n }, (_, i) => l.f[i * 12 + 4]).join() : 'none';
      });
    await nap(200);
    const w0 = await turn();
    await nap(600);
    ok('no work: the wheels are there and stand still', w0 !== 'none' && w0 === (await turn()), w0);
    await d.run(async () => {
      const R = await import('/experiments/prototype/record.mjs');
      R.alter(game.world, pit, { work: 1 });
      game.view.follow(game.world);
    });
    await nap(500);
    await swapped();
    const w1 = await turn();
    let turned = false;
    for (let i = 0; i < 100 && !turned; i++) {
      await nap(100);
      turned = (await turn()) !== w1;
    }
    ok('at work they turn', turned);
    await d.run(() => window.realRun(false));
    await nap(300);
    const w2 = await turn();
    await nap(600);
    ok('and stop in a pause', w2 === (await turn()));
    await d.run(() => window.realRun(true));
    await d.run(() => {
      L.gap = L.both = 0;
    });
    for (const ppm of [3, 1.6, 0.9, 5]) {
      await look({ ...there, ppm }, 1500);
      await nap(300);
    }
    const z = await d.run(() => [L.gap, L.both, L.frames]);
    ok('no gap at any zoom', !z[0] && !z[1], z.join());
    // Away and back, a loaded game, a lost card
    await d.run(async () => {
      await game.view.show('marrable');
      game.place = 'marrable';
    });
    await look(there, 2500);
    await swapped();
    ok('away and back', true);
    await d.run(() => {
      game.world = JSON.parse(JSON.stringify(game.world));
      game.view.follow(game.world);
    });
    await d.until(() => life.world === game.world, 20000);
    await swapped();
    ok('a loaded game', await d.run(() => life.world === game.world && !!life.works.left(life.town, pit)));
    await d.run(() => {
      window.oldView = game.view;
      game.view.gpu.gl.getExtension('WEBGL_lose_context').loseContext();
    });
    await d.until(() => game.view && game.view !== window.oldView && game.view.here && life.view === game.view, 90000);
    await d.run(() => game.view.run(true));
    await d.until(() => !game.view.busy, 30000).catch(() => {});
    await d.run(o => {
      game.view.look(o);
      game.cam.toPlace?.(game.view, game.view.look());
      game.setSpeed?.(1);
      game.speed = 1;
    }, there);
    await swapped(60000);
    ok('a lost card', await d.run(() => life.view === game.view));
    await d.run(() => {
      game.speed = 0;
    });
    const seen = await d.run(() => game.problems.filter(p => !/graphics card/i.test(p)));
    // Life stops: the still ones come back
    await d.run(() => {
      game.speed = 1;
      life.fill = () => {
        throw Error('stopped on purpose');
      };
      life.movers.fill = life.fill;
    });
    await d.until(() => {
      const T = game.view.sites.get(game.view.here).town,
        i = T.items.get(pit);
      return life.movers.active === false && i && !life.works.have.size && i.tris > 20000;
    }, 30000);
    ok(
      'if Life stops, the works are whole again',
      true,
      await d.run(() => game.view.sites.get(game.view.here).town.items.get(pit).tris),
    );
    ok('no problems', !seen.length, JSON.stringify(seen).slice(0, 500));
  },
};
await alone(import.meta, test);
