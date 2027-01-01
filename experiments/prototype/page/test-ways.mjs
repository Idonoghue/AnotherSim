// What if a piece can't be had? The desk without its engraver of maps, and the page without its desk.   node ../gpu.mjs
// node test-ways.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const PORT = 1986,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--port', String(PORT), '--keep'],
    { stdio: 'ignore' },
  );
process.on('exit', () => srv.kill());
await nap(900);
let bad = 0;
const ok = (what, yes, more = '') => {
  if (!yes) bad++;
  console.log(yes ? 'ok   ' : 'WRONG', what, more);
};
const d = await drive('about:blank', { limit: 200, quiet: true }),
  go = async (q, block) => {
    await d.ask('Network.enable');
    await d.ask('Network.setCacheDisabled', { cacheDisabled: true });
    await d.ask('Network.setBlockedURLs', { urls: block });
    await d.ask('Page.navigate', { url: `http://127.0.0.1:${PORT}/${q}` });
    await nap(1500);
    await d.until(() => window.game?.ready, 60000);
    await nap(2500);
  };
try {
  await go('?go=marrable', []);
  ok(
    'the plain address is the desk',
    await d.run(
      () =>
        document.body.classList.contains('paper') &&
        !!document.querySelector('#rail') &&
        !document.querySelector('#nodesk'),
    ),
    await d.run(() => location.href),
  );
  await go('?go=marrable&paper=0', []);
  ok(
    '?paper=0 is the plain page, without a word about it',
    await d.run(
      () =>
        !document.body.classList.contains('paper') &&
        !!document.querySelector('#bar') &&
        !document.querySelector('#nodesk'),
    ),
    await d.run(() => location.search),
  );
  for (const [what, put] of [
    ['is not there', "'/nothing-here.mjs'"],
    ['breaks', "URL.createObjectURL(new Blob(['throw Error(1)'], { type: 'text/javascript' }))"],
  ]) {
    // Chrome's own block doesn't reach a worker, so it is exchanged in the page
    const { identifier } = await d.ask('Page.addScriptToEvaluateOnNewDocument', {
      source: `{ const W = Worker; window.Worker = class extends W { constructor(u, o) { super(/survey-work/.test(String(u)) ? ${put} : u, o); } }; }`,
    });
    await go('?go=marrable', []);
    await d.run(() => {
      document.querySelector('#tomap').click();
    });
    await nap(5000);
    const m = await d.run(() => {
      const m = game.map,
        c = m.canvas,
        seen = new Set(),
        p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < p.length; i += 4004) seen.add((p[i] >> 4) + ',' + (p[i + 1] >> 4) + ',' + (p[i + 2] >> 4));
      return {
        failed: !!m.failed,
        ground: m.paper?.width,
        colours: seen.size,
        desk: document.body.classList.contains('paper'),
        names: m.boxes.length,
      };
    });
    ok(
      'when the engraver ' + what + ', the plain map is drawn on the desk',
      m.failed && m.ground > 600 && m.colours > 12 && m.desk && m.names === 6,
      JSON.stringify(m),
    );
    await d.shot('ways-map');
    await d.ask('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  }
  for (const [what, block] of [
    ['its code', ['*paper/index.mjs*']],
    ['a piece of it', ['*paper/furniture.mjs*']],
    ['its style sheet', ['*paper/paper.css*']],
  ]) {
    await go('?at=holm', block);
    ok(
      'without ' + what + ' the plain page comes, and says so',
      await d.run(
        () =>
          !document.body.classList.contains('paper') &&
          !!document.querySelector('#bar') &&
          !!document.querySelector('#nodesk')?.textContent,
      ),
      await d.run(() => location.search),
    );
  }
  await d.shot('ways-plain');
} catch (e) {
  bad++;
  console.error(e.message);
  await d.shot('ways-error');
}
console.log(bad ? bad + ' wrong' : 'all good');
await d.close();
srv.kill();
process.exit(bad ? 1 : 0);
