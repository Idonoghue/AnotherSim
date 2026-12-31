// Six years in Marrable at 1080p: which steps are ever slow, and does anything go wrong?   node tools/test.mjs years
// The clock is turned, a month as soon as the picture has taken in the one before, or a quarter of a second later.
// Every
// step that is timed runs as it does in play. How smoothly months fly is in test-hard.mjs.
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable',
  w: 1920,
  h: 1080,
  async run(t) {
    const { d, ok, still } = t;
    await still();
    await d.run(async () => {
      game.long.length = 0;
      game.view.stats.slow.length = 0;
      game.speed = 3;
      for (let i = 0; i < 72; i++) {
        await T.months(1);
        const from = performance.now();
        do await new Promise(requestAnimationFrame);
        while (game.view.busy && performance.now() - from < 250);
      }
      game.speed = 0;
    });
    await still();
    const r = await d.run(() => ({
      t: game.world.t,
      edits: game.view.stats.edits,
      scale: game.view.scale,
      waiting: game.view.stats.waiting,
      slow: game.view.stats.slow,
      long: game.long.map(l => JSON.stringify(l)).join(' '),
    }));
    console.log(JSON.stringify(r, null, 1));
    ok('six years went by, and were drawn', r.t === 72 && r.edits > 300, `${r.edits} changes to the picture`);
    await t.noProblems();
  },
};
await alone(import.meta, test);
