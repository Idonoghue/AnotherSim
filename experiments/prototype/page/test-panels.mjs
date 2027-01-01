// The goods web and the offers, mounted in the page; and new streets.   node ../gpu.mjs node test-panels.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const PORT = 1995,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
process.on('exit', () => srv.kill());
await nap(900);
const d = await drive(
  `http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?at=holm${process.argv.includes('old') ? '&paper=0' : ''}`,
  { limit: 200, quiet: true },
);
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 90000);
  await d.key('3', { code: 'Digit3' });
  await nap(7000);
  await d.key('0', { code: 'Digit0' });
  await d.run(() => document.querySelector('[data-open=goods]').click());
  await nap(900);
  await d.shot('panel-1-goods');
  await d.key('Escape');
  await nap(200);
  console.log('goods shut by Esc', await d.run(() => document.querySelector('#goods').hidden));
  await d.run(() => document.querySelector('[data-open=offers]').click());
  await nap(900);
  await d.shot('panel-2-offers');
  await d.key('Escape');
  await d.run(() => game.desk.jump({ firm: 'pallister' }));
  await nap(1500);
  await d.run(() => document.querySelector('#side [data-offer]').click());
  await nap(900);
  await d.shot('panel-3-pallister');
  console.log(
    'while an offer is open a month takes',
    await d.run(async () => {
      const sim = await import('../sim/index.mjs');
      const t = performance.now();
      sim.month(game.world);
      game.desk.changed();
      return Math.round(performance.now() - t);
    }),
    'ms',
  );
  await d.key('Escape');
  await d.run(() => {
    game.desk.close();
    game.desk.open('build');
    document.querySelector('[data-tab=streets]').click();
  });
  await nap(300);
  const at = await d.run(() => {
    for (let x = 380; x < innerWidth - 400; x += 40)
      for (let y = 80; y < innerHeight - 160; y += 40) {
        if (
          !document
            .elementFromPoint(x, y + document.querySelector('#stage').getBoundingClientRect().top)
            ?.closest('#stage')
        )
          continue;
        /* the row of layers lies there */ const h = game.view.pick(x, y);
        if (!h.plot && !h.building && !h.loose)
          return [x, y + document.querySelector('#stage').getBoundingClientRect().top];
      }
  });
  await d.click(...at);
  await nap(500);
  await d.shot('panel-4-streets');
  console.log(await d.run(() => document.querySelector('#side').innerText.replace(/\n+/g, ' | ')));
  const n = await d.run(() => Object.keys(game.world.plots).length);
  const t = await d.run(() => {
    const b = document.querySelector('[data-press=yes]'),
      t = performance.now();
    if (b.disabled) return null;
    b.click();
    return Math.round(performance.now() - t);
  });
  await nap(800);
  console.log('laid out in', t, 'ms, new plots', await d.run(n => Object.keys(game.world.plots).length - n, n));
  await d.until(() => !game.view.busy, 20000);
  await nap(1500);
  await d.shot('panel-5-laid');
  await d.key('Escape');
  await d.key('3', { code: 'Digit3' });
  await nap(16000);
  await d.key('0', { code: 'Digit0' });
  await d.run(() => {
    game.desk.open('build');
    document.querySelector('[data-tab=homes]').click();
    document.querySelector('[data-kit=cottage]').click();
  });
  await nap(900);
  await d.shot('panel-6-open');
  console.log(
    'waiting',
    await d.run(
      () =>
        game.world.econ.sites
          .filter(s => s.kind === 'streets')
          .map(s => `${s.work.toFixed(1)} of ${s.workAll.toFixed(1)} months left`)
          .join() || 'none',
    ),
  );
  console.log('problems', JSON.stringify(await d.run(() => game.problems)).slice(0, 2500));
} catch (e) {
  console.error(e.message);
  await d.shot('panel-error');
  console.log(JSON.stringify(await d.run(() => window.game?.problems)).slice(0, 2500));
}
await d.close();
srv.kill();
process.exit(0);
