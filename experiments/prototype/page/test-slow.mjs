// Does the render scale give way when the card can't keep up? A window of 2560 x 1440 is more than an M1 can draw in
// full.   node ../gpu.mjs node test-slow.mjs [w h]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const [w = 2560, h = 1440] = process.argv.slice(2).map(Number),
  PORT = 1996,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
await nap(900);
const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?go=marrable&paper=0`, {
  w,
  h,
  limit: 150,
  quiet: true,
});
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 90000);
  for (let i = 0; i < 6; i++) {
    await d.run(() => {
      const G = (window.gaps = []);
      let l = 0;
      const tick = t => {
        if (l) G.push(t - l);
        l = t;
        if (window.gaps === G) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await d.drag(i % 2 ? 900 : 1500, 800, i % 2 ? 1500 : 900, 700, { steps: 120 });
    console.log(
      JSON.stringify(
        await d.run(() => {
          const G = window.gaps.sort((a, b) => a - b);
          window.gaps = null;
          return {
            median: +G[G.length >> 1].toFixed(1),
            p95: +G[Math.floor(G.length * 0.95)].toFixed(1),
            scale: game.view.scale,
            drawn: game.view.stats.size.join(' x '),
          };
        }),
      ),
    );
  }
  await nap(2500);
  console.log('at rest', await d.run(() => game.view.scale));
  await d.shot('slow-1');
  for (const s of [1, 0.6, 0.42])
    console.log(
      'scale',
      s,
      JSON.stringify(
        await d.run(s => {
          const v = game.view,
            a = [];
          v.scale = s;
          for (let i = 0; i < 30; i++) {
            v.wake();
            const t = performance.now();
            v.frame(t);
            v.gpu.sync();
            a.push(performance.now() - t);
          }
          a.sort((x, y) => x - y);
          return `${a[15].toFixed(1)} ms with a sync that waits, ${v.stats.size.join(' x ')}`;
        }, s),
      ),
    );
  await d.run(() => {
    game.view.scale = 0;
    game.desk.open('games');
  });
  await nap(600);
  await d.shot('slow-2-games');
} catch (e) {
  console.error(e.message);
}
await d.close();
srv.kill();
process.exit(0);
