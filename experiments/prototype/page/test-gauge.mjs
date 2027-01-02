// The panel of frame times: opened by its key and by ?dev=1, it measures, sets the scale of the picture, and is gone
// when it is closed.
//   node tools/test.mjs gauge     PICTURES=1: out/gauge-*.png
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable&dev=1',
  w: 1280,
  h: 720,
  async run(t) {
    const { d, ok, rest, problems } = t,
      key = () => d.key('`', { code: 'Backquote' }),
      text = () => d.run(() => document.querySelector('#gauge')?.innerText ?? '');
    await rest();
    await d.until(() => +document.querySelector('#gauge b')?.textContent > 0, 20000);
    const s = await text();
    for (const line of ['frames a second', 'Graphics card', 'Drawn at', 'triangles', 'Region'])
      ok(`it tells: ${line}`, s.includes(line), s);
    await d.shot('gauge-1');
    await d.run(() => document.querySelector('#gauge [data-scale="0.5"]').click());
    await d.until(() => game.view.scale === 0.5, 5000);
    ok('half the scale', true);
    await d.run(() => document.querySelector('#gauge [data-scale="0"]').click());
    await d.until(() => game.view.scale !== 0.5, 5000);
    ok('and by itself again', true);
    ok('a press on it is no press on the game', await d.run(() => !game.desk.what && game.cam.mode === '3d'));
    await key();
    await d.until(() => document.querySelector('#gauge').hidden, 5000);
    ok('the key closes it', true);
    await key();
    await d.until(() => !document.querySelector('#gauge').hidden, 5000);
    ok('and opens it', true);
    ok('no faults', !(await problems()).length, JSON.stringify(await problems()));
  },
};
await alone(import.meta, test);
