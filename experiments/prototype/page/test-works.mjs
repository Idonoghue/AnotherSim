// A works that grows busier and slacker while the camera watches: no flash, no hitch.
//   node tools/test.mjs works
//   node page/test-works.mjs look     also reads the screen back every frame, to catch a flash, and so can't time
//   anything
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'at=holm',
  async run(t) {
    const { d, ok, still } = t;
    for (const [place, firm] of [
      ['holm', 'pallister'],
      ['stennet', 'broome'],
    ]) {
      await d.run(f => {
        game.desk.jump({ firm: f });
      }, firm);
      await d.until(p => game.cam.mode === '3d' && game.place === p, 60000, place);
      await still();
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
        ok(
          `${firm} at ${work}: its new state is in the picture`,
          r.swappedAfterFrames >= 0,
          r.swappedAfterFrames + ' frames',
        );
        await still();
        await d.shot(`works-${firm}-${String(work).replace('.', '')}`);
      }
      console.log(await d.run(() => document.querySelector('#side').innerText.replace(/\n+/g, ' | ').slice(0, 260)));
    }
    await t.noProblems();
  },
};
await alone(import.meta, test);
