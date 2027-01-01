// How soon a plan of new streets follows the slider: within half a second.   node tools/test.mjs plans
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable',
  async run(t) {
    const { d, calm } = t;
    await d.run(() => {
      const [x, y] = game.world.places.marrable.centre;
      game.cam.fly({ x: x - 250, y: y + 40, ppm: 3.2 });
      game.desk.open('build');
      document.querySelector('[data-tab=streets]').click();
    });
    await calm();
    const [x, y] = await d.run(() => {
      const [x, y] = game.world.places.marrable.centre,
        q = game.view.project([x - 250, y + 40]);
      return [q[0], q[1] + document.querySelector('#stage').getBoundingClientRect().top];
    });
    await d.move(x - 30, y);
    await calm();
    await d.move(x, y);
    await d.until(() => game.desk.plans.plan?.x.ok, 30000);
    await d.click(x, y);
    await d.until(() => game.desk.plans.right(), 30000);
    await calm();
    await t.judge('the plan follows within half a second', async () => {
      const T = await d.run(async () => {
        const e = document.querySelector('#side [data-field=homes]'),
          P = game.desk.plans,
          out = [];
        for (const v of [8, 12, 20, 24, 30, 36, 44, 52, 60, 40, 28, 18, 10]) {
          e.value = v;
          e.dispatchEvent(new Event('input', { bubbles: true }));
          const t = performance.now();
          while (!P.right()) await new Promise(r => setTimeout(r, 4));
          out.push([v, Math.round(performance.now() - t)]);
        }
        return out;
      });
      return { yes: T.every(t => t[1] < 500), more: 'ms, by homes: ' + T.map(t => t.join(': ')).join(', ') };
    });
  },
};
await alone(import.meta, test);
