// The cuttings, on the desk.   node ../gpu.mjs node test-news.mjs
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap, OUT } from './drive.mjs';
const PORT = 2417,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
await nap(900);
const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?at=holm`, {
  w: 1280,
  h: 720,
  dpr: 1,
  limit: 240,
  quiet: true,
});
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d' && game.offers, 60000);
  await d.run(() => {
    document.querySelector('#notice').hidden = true;
  });
  for (const n of [6, 7, 18]) {
    await d.run(n => {
      const g = window.game;
      for (let i = 0; i < n; i++) g.month ? g.month() : 0;
    }, n);
  }
  console.log(await d.run(() => Object.keys(window.game).join(' ')), await d.run(() => game.world.t));
  if ((await d.run(() => game.world.t)) < 5) {
    await d.run(async () => {
      const sim = await import('../sim/index.mjs'),
        O = await import('../trade/offers.mjs');
      for (let i = 0; i < 31; i++)
        sim.month(game.world, {
          due: w => {
            for (const e of O.due(w))
              w.econ.news.push({
                t: e.t,
                text: e.text,
                ...(e.letter ? { letter: e.letter } : {}),
                ...(e.bargain ? { bargain: e.bargain } : {}),
              });
          },
        });
    });
    await d.key(' ', { code: 'Space' });
    await nap(8000);
    await d.key(' ', { code: 'Space' });
  }
  await nap(1500);
  await d.shot('words-paper-few');
  await d.run(() => document.querySelector('#news [data-do=allnews]')?.click());
  await nap(1800);
  await d.shot('words-paper-all');
  console.log(await d.run(() => document.querySelector('#news').innerText.slice(0, 1800)));
} finally {
  d.close?.();
  srv.kill();
}
process.exit(0);
