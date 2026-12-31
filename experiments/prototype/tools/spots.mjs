// Coordinator's: pictures of spots in a cold copy's game.   node spots.mjs <prototype folder> <out folder>
// name:place:x,y,ppm[,month] ...
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const [P, OUT, ...S] = process.argv.slice(2),
  { drive, nap } = await import(P + '/page/drive.mjs'),
  PORT = 1991,
  srv = spawn(process.execPath, [P + '/page/serve.mjs', '--trial', '--port', String(PORT)], { stdio: 'inherit' });
fs.mkdirSync(OUT, { recursive: true });
let d;
try {
  for (let i = 0; i < 400; i++) {
    try {
      const s = await (await fetch(`http://127.0.0.1:${PORT}/state`)).json();
      if (Object.values(s.places || {}).length === 6 && Object.values(s.places).every(v => v === 'ready')) break;
    } catch {}
    await nap(1000);
  }
  d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?go=marrable&paper=0`, {
    w: 1280,
    h: 720,
    quiet: true,
    limit: 400,
  });
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 120000);
  for (const q of S) {
    const [name, place, at] = q.split(':'),
      [x, y, ppm, month] = at.split(',').map(Number);
    await d.run(
      async (place, x, y, ppm, month) => {
        const v = game.view;
        if (Number.isFinite(month) && v.sky) v.sky({ season: month, hour: 11.5 });
        if (v.here !== place) await v.show(place, { x, y, ppm });
        game.cam.toPlace(v, { x, y, ppm });
        game.cam.want.ppm = ppm;
      },
      place,
      x,
      y,
      ppm,
      month,
    );
    await nap(6000);
    const f = await d.shot('spot-' + name);
    fs.copyFileSync(f, path.join(OUT, name + '.png'));
    console.log(name, await d.run(() => [game.view.here, game.view.cam.ppm, game.view.busy]));
  }
} catch (e) {
  console.error(e.stack || e);
}
if (d) {
  console.log(await d.run(() => game.problems));
  await d.close();
}
srv.kill();
process.exit(0);
