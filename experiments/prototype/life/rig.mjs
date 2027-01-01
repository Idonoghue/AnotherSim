// LIFE_TREE: another copy of experiments/prototype to run, while this one is being changed.
// desk: with the desk along the foot of the window, as it is played; without it the whole window is the picture.
// For Life's own tests and pictures: opens the real game in headless Chrome, and takes strips of frames a fraction of a
// second apart.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { drive, nap, OUT } from '../page/drive.mjs';
// What it gives the page: rig.go, rig.still, rig.strip
export const RIG = () => {
  document.querySelector('#notice').hidden = true;
  const S = () => game.view.stage;
  window.rig = {
    // Look somewhere and wait until the picture has settled.
    async go(o, ms = 9000) {
      const v = game.view;
      if (o.place && o.place !== v.here) {
        await v.show(o.place);
        game.place = o.place;
      }
      v.look(o);
      game.cam.toPlace?.(v, v.look());
      v.wake();
      const t = performance.now();
      await new Promise(r => setTimeout(r, 600));
      while (performance.now() - t < ms && (v.busy || S().painting || (v.stats.near === 0 && o.ppm > 2)))
        await new Promise(r => setTimeout(r, 100));
      await new Promise(r => setTimeout(r, 1200));
      return { ...v.look(), near: v.stats.near };
    },
    // The clock at a chosen second, drawn over the settled picture.
    still(now) {
      S().now = now;
      S().breathe();
      const c = game.view.gpu.gl.canvas;
      S().present(c.width, c.height);
    },
    // n frames, dt seconds apart, of a piece of the canvas, side by side (cols to a row), enlarged k times.
    strip(from, n, dt, [x, y, w, h], k = 1, cols = n) {
      const o = document.createElement('canvas'),
        c = game.view.gpu.gl.canvas;
      o.width = cols * w * k;
      o.height = Math.ceil(n / cols) * h * k;
      const q = o.getContext('2d');
      q.imageSmoothingEnabled = k < 1;
      for (let i = 0; i < n; i++) {
        rig.still(from + i * dt);
        q.drawImage(c, x, y, w, h, (i % cols) * w * k, Math.floor(i / cols) * h * k, w * k, h * k);
        q.strokeStyle = '#fff8';
        q.strokeRect((i % cols) * w * k + 0.5, Math.floor(i / cols) * h * k + 0.5, w * k - 1, h * k - 1);
      }
      return o.toDataURL('image/png').slice(22);
    },
  };
};
export const stripOf =
  d =>
  async (name, ...a) => {
    const f = path.join(OUT, name + '.png');
    fs.writeFileSync(f, Buffer.from(await d.run((...a) => rig.strip(...a), ...a), 'base64'));
    return f;
  };
export async function rig({ port = 1961, at = 'marrable', limit = 240, w = 1280, h = 720, desk = false } = {}) {
  const srv = spawn(
    process.execPath,
    [
      path.join(process.env.LIFE_TREE || path.join(import.meta.dirname, '..'), 'page', 'serve.mjs'),
      '--trial',
      '--keep',
      '--port',
      String(port),
    ],
    { stdio: 'ignore' },
  );
  await nap(900);
  const d = await drive(
      `http://127.0.0.1:${port}/experiments/prototype/page/index.html?at=${at}${desk ? '' : '&paper=0'}`,
      { quiet: true, limit, w, h },
    ),
    end = async code => {
      await d.close();
      srv.kill();
      process.exit(code);
    };
  try {
    await d.until(() => window.game?.ready && game.cam.mode === '3d', 150000);
  } catch (e) {
    console.error(e.message, d.log.slice(-5));
    await end(1);
  }
  await d.run(RIG);
  const strip = stripOf(d);
  return { d, strip, end, nap, OUT, go: (o, ms) => d.run((o, ms) => rig.go(o, ms), o, ms) };
}
