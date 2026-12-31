// Six years in Marrable at 1080p: which steps are ever slow?   node ../gpu.mjs node test-years.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const PORT = 1998,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
await nap(900);
const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?go=marrable`, {
  w: 1920,
  h: 1080,
  limit: 200,
  quiet: true,
});
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 120000);
  await nap(2500);
  await d.run(() => {
    game.long.length = 0;
    game.view.stats.slow.length = 0;
  });
  await d.key('3', { code: 'Digit3' });
  await nap(94000);
  await d.key('0', { code: 'Digit0' });
  console.log(
    JSON.stringify(
      await d.run(() => ({
        t: game.world.t,
        edits: game.view.stats.edits,
        scale: game.view.scale,
        slow: game.view.stats.slow,
        long: game.long.map(l => JSON.stringify(l)).join(' '),
        problems: game.problems,
      })),
      null,
      1,
    ),
  );
} catch (e) {
  console.error(e.message);
}
await d.close();
srv.kill();
process.exit(0);
