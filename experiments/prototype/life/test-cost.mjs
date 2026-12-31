// What it costs to have people, carts and beasts about: script and drawing, on this machine only.
//   node tools/test.mjs life-cost
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'at=marrable&paper=0',
  async run(t) {
    const { d, look } = t;
    await d.run(async () => {
      if (!globalThis.life) (await import('/experiments/prototype/life/crowd.mjs')).live(game.view, () => game.world);
    });
    await d.run(async () => {
      const sim = await import('/experiments/prototype/sim/index.mjs');
      for (let i = 0; i < 2; i++) sim.month(game.world);
      game.view.follow(game.world);
    });
    await d.until(() => window.life?.people.list.length > 0, 30000);
    // ---- What it costs, with a wait that is one: on this machine only
    await look({ x: 5600, y: 4010, ppm: 4 });
    await t.judge('under 1 ms of script a frame', async () => {
      const script = await d.run(async () => {
        const S = game.view.stage,
          seen = { stage: S, ...S.seen };
        let sum = 0;
        for (let i = 0; i < 900; i++) {
          S.now += 1 / 60;
          for (const l of life.movers.lists.values()) l.n = 0;
          const t = performance.now();
          life.fill(seen);
          sum += performance.now() - t;
        }
        return sum / 900;
      });
      return { yes: script < 1, more: script.toFixed(2) + ' ms' };
    });
    await t.judge('under 2 ms to draw', async () => {
      const cost = await d.run(async () => {
        const v = game.view,
          S = v.stage,
          g = v.gpu,
          run = on => {
            S.movers = on ? life.movers : null;
            const a = [];
            for (let i = 0; i < 9; i++) {
              /* twelve frames at a time, or it is mostly the waiting that is measured */ const t = performance.now();
              for (let k = 0; k < 12; k++) {
                S.now += 0.033;
                S.breathe();
              }
              g.sync();
              a.push((performance.now() - t) / 12);
            }
            return a.sort((x, y) => x - y)[4];
          };
        run(true);
        const off = run(false),
          on = run(true),
          off2 = run(false),
          on2 = run(true);
        S.movers = life.movers;
        return { on: +((on + on2) / 2).toFixed(2), off: +((off + off2) / 2).toFixed(2), ...life.movers.stats };
      });
      return { yes: cost.on - cost.off < 2, more: (cost.on - cost.off).toFixed(2) + ' ms ' + JSON.stringify(cost) };
    });
  },
};
await alone(import.meta, test);
