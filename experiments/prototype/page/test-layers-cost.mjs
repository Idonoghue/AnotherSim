// What a layer costs: under 2 ms a frame. And, only told, how smoothly the map goes with one.
//   node tools/test.mjs layers-cost
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable',
  async run(t) {
    const { d, calm, still } = t;
    await d.run(() => game.layers.ready);
    await still();
    // What it costs: the 3D picture turned a little in every frame, every other frame with the layer on, waiting for
    // the
    // card each time
    {
      await d.run(() => game.desk.jump({ place: 'marrable' }));
      await d.until(() => game.cam.mode === '3d' && game.place === 'marrable', 60000);
      await still();
      await d.run(() => {
        const s = document.querySelector('#side');
        game.desk.close();
      });
      for (const id of ['ownership', 'roads'])
        for (const ppm of [1, 2.6, 7]) {
          await t.judge(`${id} at ${ppm} px a metre costs under 2 ms`, async () => {
            const r = await d.run(
              async (id, ppm) => {
                const L = game.layers,
                  v = game.view,
                  mid = game.world.places.marrable.centre,
                  o = document.querySelector('#over').getContext('2d'),
                  [W, H] = game.cam.size();
                L.set(id);
                v.look({ x: mid[0], y: mid[1], ppm });
                game.cam.want.ppm = ppm;
                await T.rest();
                const took = [[], []],
                  O = [];
                v.scale = 1;
                let turn = v.cam.turn;
                for (let i = 0; i < 80; i++) {
                  const on = i % 4 < 2;
                  L.land.on = on;
                  turn += 0.002;
                  v.about(W / 2, H / 2, { turn });
                  v.gpu.sync();
                  const t = performance.now();
                  v.frame(t);
                  v.gpu.sync();
                  took[+on].push(performance.now() - t);
                  const u = performance.now();
                  L.over(o, W, H, true);
                  O.push(performance.now() - u);
                }
                L.land.on = true;
                v.scale = 0;
                game.cam.want.turn = turn;
                const med = a => a.sort((x, y) => x - y)[a.length >> 1];
                return {
                  without: +med(took[0]).toFixed(2),
                  with: +med(took[1]).toFixed(2),
                  lettering: +med(O).toFixed(2),
                };
              },
              id,
              ppm,
            );
            return {
              yes: r.with - r.without + r.lettering < 2,
              more: JSON.stringify({ more: +(r.with - r.without + r.lettering).toFixed(2), ...r }),
            };
          });
        }
    }
    // As a player feels it: the time between frames while the sheet is pushed about
    for (const id of [null, 'ownership'])
      for (const ppm of [0.3, 0.9]) {
        await d.run(
          (id, ppm) => {
            game.layers.set(id);
            game.cam.toMap(5600, 4000, ppm);
          },
          id,
          ppm,
        );
        await calm();
        await d.run(() => {
          window.gaps = [];
          let l = 0;
          window.tick = t => {
            if (l) gaps.push(t - l);
            l = t;
            if (window.tick) requestAnimationFrame(window.tick);
          };
          requestAnimationFrame(window.tick);
        });
        await d.drag(900, 450, 600, 330, { steps: 60 });
        const g = await d.run(() => {
          window.tick = null;
          const a = gaps.sort((x, y) => x - y);
          return { median: +a[a.length >> 1].toFixed(1), p95: +a[Math.floor(a.length * 0.95)].toFixed(1) };
        });
        console.log(`dragging the map, ${id || 'no layer'}, ${ppm} px a metre, ms between frames`, JSON.stringify(g));
      }
    console.log(
      'drawing the map, calls only, ms',
      JSON.stringify(
        await d.run(async () => {
          const o = {},
            c = game.cam,
            m = game.map;
          for (const id of [null, 'ownership'])
            for (const ppm of [c.fit(), 0.3, 0.9]) {
              game.layers.set(id);
              c.toMap(5600, 4000, ppm);
              await T.calm();
              const took = [];
              for (let i = 0; i < 20; i++) {
                const t = performance.now();
                m.draw(game.world);
                took.push(performance.now() - t);
              }
              o[`${id || 'none'} ${ppm.toFixed(2)}`] = +took.sort((a, b) => a - b)[10].toFixed(1);
            }
          return o;
        }),
      ),
    );
  },
};
await alone(import.meta, test);
