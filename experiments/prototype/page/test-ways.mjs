// What if a piece can't be had? The desk without its engraver of maps, and the page without its desk.
//   node tools/test.mjs ways
import { alone } from '../tools/test/kit.mjs';
export const test = {
  flat: true,
  async run(t) {
    const { d, ok, calm } = t,
      go = async (q, block) => {
        await d.ask('Network.enable');
        await d.ask('Network.setCacheDisabled', { cacheDisabled: true });
        await d.ask('Network.setBlockedURLs', { urls: block });
        await t.open(q);
        await calm();
      };
    await go('go=marrable', []);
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
    await go('go=marrable&paper=0', []);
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
      await go('go=marrable', []);
      await d.run(() => {
        document.querySelector('#tomap').click();
      });
      await d.until(() => !!game.map.failed && game.map.boxes.length > 0 && game.map.paper?.width > 600, 30000);
      await calm();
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
      ['its code', ['*page/paper/index.mjs*']],
      ['a piece of it', ['*paper/furniture.mjs*']],
      ['its style sheet', ['*paper/paper.css*']],
    ]) {
      await go('at=holm', block);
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
  },
};
await alone(import.meta, test);
