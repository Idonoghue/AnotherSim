// A works that grows busier and slacker while the camera watches: no flash, no hitch.   node ../gpu.mjs node
// test-works.mjs [look]     look also reads the screen back every frame, to catch a flash, and so can't time anything
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const PORT = 1997,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
await nap(900);
const d = await drive(`http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?at=holm`, {
  limit: 200,
  quiet: true,
});
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 120000);
  for (const [place, firm] of [
    ['holm', 'pallister'],
    ['stennet', 'broome'],
  ]) {
    await d.run(f => {
      game.desk.jump({ firm: f });
    }, firm);
    await d.until(p => game.cam.mode === '3d' && game.place === p, 60000, place);
    await nap(2500);
    for (const work of [1, 0.5, 0, 1]) {
      const r = await d.run(
        async (work, firm, look) => {
          const w = game.world,
            R = await import('../record.mjs'),
            v = game.view,
            gl = v.gpu.gl,
            b = w.firms[firm].building,
            T = v.sites.get(game.place).town,
            was = T.items.get(b);
          // Mean brightness of the middle of the picture, frame by frame, through the swap
          const bright = () => {
            const W = gl.drawingBufferWidth,
              H = gl.drawingBufferHeight,
              n = 200,
              px = new Uint8Array(n * n * 4);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.readPixels(W / 2 - n / 2, H / 2 - n / 2, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let s = 0;
            for (let i = 0; i < px.length; i += 4) s += px[i] + px[i + 1] + px[i + 2];
            return s / n / n / 3;
          };
          await new Promise(requestAnimationFrame);
          R.alter(w, b, { work }, 'test');
          v.follow(w);
          const seen = [],
            gaps = [];
          let last = performance.now(),
            at = -1;
          for (let i = 0; i < 240; i++) {
            await new Promise(requestAnimationFrame);
            const t = performance.now();
            gaps.push(t - last);
            last = t;
            if (at < 0 && T.items.get(b) !== was) at = i;
            if (at < 0 || i < at + 40) seen.push(look ? +bright().toFixed(1) : 0);
            if (at >= 0 && i > at + 60) break;
          }
          return {
            work,
            swappedAfterFrames: at,
            worstGap: Math.round(Math.max(...gaps)),
            brightness: seen.slice(Math.max(0, at - 2), at + 5).join(' '),
            settled: seen.at(-1),
            smoke: T.items.get(b)?.smoke?.length,
            tris: T.items.get(b)?.tris,
            slow: v.stats.slow.splice(0),
          };
        },
        work,
        firm,
        process.argv.includes('look'),
      );
      console.log(firm, JSON.stringify(r));
      await nap(900);
      await d.shot(`works-${firm}-${String(work).replace('.', '')}`);
    }
    console.log(await d.run(() => document.querySelector('#side').innerText.replace(/\n+/g, ' | ').slice(0, 260)));
  }
  console.log('problems', JSON.stringify(await d.run(() => game.problems)).slice(0, 1500));
} catch (e) {
  console.error(e.message);
  await d.shot('works-error');
  console.log(JSON.stringify(await d.run(() => window.game?.problems)).slice(0, 1500));
}
await d.close();
srv.kill();
process.exit(0);
