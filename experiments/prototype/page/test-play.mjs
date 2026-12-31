// Plays the page as a hand would and takes pictures: panning, zooming, turning, the map, the inspector, time.   node
// ../gpu.mjs node test-play.mjs [w h]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const [w = 1280, h = 720] = process.argv
    .slice(2)
    .filter(a => a !== 'fresh')
    .map(Number),
  PORT = 1991,
  srv = spawn(
    process.execPath,
    [
      path.join(import.meta.dirname, 'serve.mjs'),
      '--trial',
      '--port',
      String(PORT),
      ...(process.argv.includes('fresh') ? [] : ['--keep']),
    ],
    { stdio: 'ignore' },
  );
await nap(900);
const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?go=marrable`, {
    w,
    h,
    limit: 420,
    quiet: true,
  }),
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
try {
  const t0 = Date.now();
  await d.until(() => window.game?.ready, 60000);
  console.log('ready after', Date.now() - t0, 'ms');
  await nap(1200);
  await d.shot('play-1-region');
  await d.until(() => game.cam.mode === '3d', 300000);
  console.log('Marrable in 3D after', Date.now() - t0, 'ms');
  await nap(2500);
  await d.shot('play-2-marrable');
  console.log(JSON.stringify(await spot()));
  await cost('sync 2.6 px/m');
  await pace('drag to pan', async () => {
    await d.drag(900, 500, 500, 300, { steps: 40 });
    await nap(600);
  });
  console.log(JSON.stringify(await spot()));
  await pace('wheel in at the cursor', async () => {
    for (let i = 0; i < 8; i++) {
      await d.wheel(500, 400, -120);
      await nap(60);
    }
    await nap(1500);
  });
  console.log(JSON.stringify(await spot()));
  await nap(1500);
  await d.shot('play-3-close');
  await cost('sync close');
  await pace('turn and tilt', async () => {
    await d.drag(640, 400, 900, 300, { button: 'right', steps: 40 });
    await nap(900);
  });
  console.log(JSON.stringify(await spot()));
  await nap(1200);
  await d.shot('play-4-turned');
  await pace('keys', async () => {
    await d.key('w', { ms: 900 });
    await d.key('d', { ms: 700 });
    await d.key('q', { ms: 600 });
    await nap(400);
  });
  console.log(JSON.stringify(await spot()));
  await d.move(700, 420);
  await nap(500);
  await d.shot('play-5-hover');
  await d.click(700, 420);
  await nap(600);
  await d.shot('play-6-click');
  console.log('picked', JSON.stringify(await d.run(() => game.sel)));
  await pace('wheel out to the map', async () => {
    for (let i = 0; i < 22; i++) {
      await d.wheel(640, 400, 120);
      await nap(50);
    }
    await nap(1200);
  });
  console.log(JSON.stringify(await spot()));
  await d.shot('play-7-map');
  const at = await d.run(() => {
    const s = game.cam.toScreen(...game.world.places.cray.centre);
    return [s[0], s[1] + document.querySelector('#stage').getBoundingClientRect().top];
  });
  await d.click(...at);
  await d.until(() => game.cam.mode === '3d' && game.place === 'cray', 60000);
  await nap(1800);
  await d.shot('play-8-cray');
  await d.key('3', { code: 'Digit3' });
  await pace('time, a year and a half', async () => {
    await nap(24000);
  });
  await d.key(' ', { code: 'Space' });
  await nap(300);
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
  console.log('problems', JSON.stringify(await d.run(() => game.problems)).slice(0, 1500));
} catch (e) {
  console.error(e.message);
  await d.shot('play-error');
  console.log(JSON.stringify(await d.run(() => window.game?.problems)).slice(0, 2000));
}
await d.close();
srv.kill();
process.exit(0);
