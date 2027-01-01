// Plays the page as a hand would: panning, zooming, turning, the map, the inspector, time. How smoothly is only told.
//   node tools/test.mjs play
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable',
  async run(t) {
    const { d, ok, still, months, nap } = t,
      spot = () =>
        d.run(() => {
          const s = game.cam.spot();
          return {
            mode: game.cam.mode,
            x: +s.x.toFixed(1),
            y: +s.y.toFixed(1),
            ppm: +s.ppm.toFixed(2),
            turn: +(s.turn || 0).toFixed(2),
            tilt: +(s.tilt || 0).toFixed(1),
          };
        });
    // Time between frames while something goes on, as a player sees it
    const pace = async (name, f) => {
      await d.run(() => {
        window.gaps = [];
        let l = 0;
        window.tick = t => {
          if (l) gaps.push(t - l);
          l = t;
          if (window.tick) requestAnimationFrame(window.tick);
        };
        requestAnimationFrame(window.tick);
      });
      await f();
      const g = await d.run(() => {
        window.tick = null;
        const a = gaps.sort((x, y) => x - y);
        return {
          frames: a.length,
          median: +a[a.length >> 1].toFixed(1),
          p95: +a[Math.floor(a.length * 0.95)].toFixed(1),
          worst: +a.at(-1).toFixed(1),
          scale: game.view?.scale,
          long: game.long
            .splice(0)
            .map(l => JSON.stringify(l))
            .join(' '),
        };
      });
      console.log(name.padEnd(26), JSON.stringify(g));
    };
    // Cost of a frame with a sync that waits for the card
    const cost = async name =>
      console.log(
        name.padEnd(26),
        JSON.stringify(
          await d.run(() => {
            const v = game.view,
              a = [];
            for (let i = 0; i < 40; i++) {
              v.wake();
              const t = performance.now();
              v.frame(t);
              v.gpu.sync();
              a.push(performance.now() - t);
            }
            a.sort((x, y) => x - y);
            return {
              median: +a[20].toFixed(1),
              p95: +a[37].toFixed(1),
              size: v.stats.size,
              tris: v.stats.tris,
              buildings: v.stats.buildings,
              near: v.stats.near,
              MB: Math.round(v.stats.bytes / 1e6),
            };
          }),
        ),
      );
    await still();
    await d.shot('play-2-marrable');
    const a = await spot();
    await cost('sync 2.6 px/m');
    await pace('drag to pan', async () => {
      await d.drag(900, 500, 500, 300, { steps: 40 });
      await still();
    });
    const b = await spot();
    ok('dragged, the land goes along', b.x > a.x + 50 && Math.hypot(b.x - a.x, b.y - a.y) < 400, [a, b]);
    await pace('wheel in at the cursor', async () => {
      for (let i = 0; i < 8; i++) {
        await d.wheel(500, 400, -120);
        await nap(60);
      }
      await still();
    });
    const c = await spot();
    ok('eight turns of the wheel go in to 15 pixels a metre', Math.abs(c.ppm - 15) < 0.3, c);
    await d.shot('play-3-close');
    await cost('sync close');
    await pace('turn and tilt', async () => {
      await d.drag(640, 400, 900, 300, { button: 'right', steps: 40 });
      await still();
    });
    const e = await spot();
    ok('the other button turns and tilts', Math.abs(e.turn - c.turn) > 0.5 && e.tilt - c.tilt > 5, e);
    await d.shot('play-4-turned');
    await pace('keys', async () => {
      await d.key('w', { ms: 900 });
      await d.key('d', { ms: 700 });
      await d.key('q', { ms: 600 });
      await still();
    });
    const f = await spot();
    ok('the keys go and turn', Math.hypot(f.x - e.x, f.y - e.y) > 10 && Math.abs(f.turn - e.turn) > 0.1, f);
    await d.move(700, 420);
    await still();
    await d.shot('play-5-hover');
    await d.click(700, 420);
    await still();
    await d.shot('play-6-click');
    ok('a press chooses what is there', await d.run(() => !!game.sel), await d.run(() => game.sel));
    await pace('wheel out to the map', async () => {
      for (let i = 0; i < 22; i++) {
        await d.wheel(640, 400, 120);
        await nap(50);
      }
      await still();
    });
    ok('the wheel goes out to the map', (await spot()).mode === 'map', await spot());
    await d.shot('play-7-map');
    const at = await d.run(() => {
      const s = game.cam.toScreen(...game.world.places.cray.centre);
      return [s[0], s[1] + document.querySelector('#stage').getBoundingClientRect().top];
    });
    await d.click(...at);
    await d.until(() => game.cam.mode === '3d' && game.place === 'cray', 60000);
    await still();
    await d.shot('play-8-cray');
    await d.key('3', { code: 'Digit3' });
    await pace('time, a quarter', async () => {
      await nap(4000);
    });
    await d.key(' ', { code: 'Space' });
    ok('the bar stops time', (await d.run(() => game.speed)) === 0);
    await months(15);
    await still();
    await d.shot('play-9-time');
    console.log(
      JSON.stringify(
        await d.run(() => ({
          t: game.world.t,
          monthMs: +game.monthMs.toFixed(1),
          stats: game.view.stats,
          news: game.world.econ.news.length,
        })),
      ),
    );
    await t.replays();
    await t.noProblems();
  },
};
await alone(import.meta, test);
