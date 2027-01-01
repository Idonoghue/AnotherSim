// A town asked for while the server is gone opens by itself, in 3D, when it is back.   node tools/test.mjs back
import { alone } from '../tools/test/kit.mjs';
export const test = {
  async run(t) {
    const { d, ok, still, server } = t;
    await t.open('', { there: false });
    await d.until(() => document.querySelector('#start [data-begin]'), 60000);
    await d.run(() => document.querySelector('#start [data-begin]').click());
    await d.until(() => game.ready, 10000);
    await server.kill();
    await d.until(() => document.querySelector('#away'), 12000);
    await d.run(() => {
      game.desk.jump({ place: 'marrable' });
    });
    await d.until(() => /Marrable opens when it is back/.test(document.querySelector('#away').innerText), 10000);
    ok('the map serves meanwhile', await d.run(() => game.cam.mode === 'map'));
    await server.start();
    await d.until(() => !document.querySelector('#away'), 10000);
    await d.until(() => game.cam.mode === '3d' && game.place === 'marrable', 90000);
    await still();
    ok('Marrable opened by itself when the server was back', true);
    await d.shot('start-4-town');
    await t.noProblems();
  },
};
await alone(import.meta, test);
