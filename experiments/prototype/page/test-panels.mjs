// The goods web and the offers, mounted in the page; and new streets.   node tools/test.mjs panels
// The streets are laid on the map here; test-build.mjs lays them in the 3D picture.
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'at=holm',
  flat: true,
  async run(t) {
    const { d, ok, calm, months } = t,
      hidden = q => d.run(q => document.querySelector(q).hidden, q);
    await months(5);
    await calm();
    await d.run(() => document.querySelector('[data-open=goods]').click());
    await calm();
    ok('the goods open', !(await hidden('#goods')));
    await d.shot('panel-1-goods');
    await d.key('Escape');
    await calm();
    ok('goods shut by Esc', await hidden('#goods'));
    await d.run(() => document.querySelector('[data-open=offers]').click());
    await calm();
    ok('the letters open', !(await hidden('#offers')));
    await d.key('Escape');
    await d.run(() => game.desk.jump({ firm: 'pallister' }));
    await calm();
    await d.run(() => document.querySelector('#side [data-offer]').click());
    await calm();
    ok('and from a works its owner can be written to', !(await hidden('#offers')));
    console.log(
      'while an offer is open a month takes',
      await d.run(async () => {
        const sim = await import('../sim/index.mjs');
        const t = performance.now();
        sim.month(game.world);
        game.desk.changed();
        return Math.round(performance.now() - t);
      }),
      'ms',
    );
    await d.key('Escape');
    await d.run(() => {
      game.desk.close();
      const [x, y] = game.world.places.holm.centre;
      game.cam.toMap(x, y, 1.1);
      game.desk.open('build');
      document.querySelector('[data-tab=streets]').click();
    });
    await calm();
    // Bare ground in sight, beside the papers
    const at = await d.run(() => {
      const top = document.querySelector('#stage').getBoundingClientRect().top,
        P = Object.values(game.world.plots).filter(p => p.gone == null && p.place === 'holm'),
        inn = (P, x, y) => {
          let c = false;
          for (let i = 0, j = P.length - 1; i < P.length; j = i++)
            if (
              P[i][1] > y !== P[j][1] > y &&
              x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]
            )
              c = !c;
          return c;
        };
      for (let x = 380; x < innerWidth - 400; x += 40)
        for (let y = 80; y < innerHeight - 160; y += 40) {
          if (!document.elementFromPoint(x, y + top)?.closest('#stage')) continue; // the row of layers lies there
          const q = game.cam.toFlat(x, y);
          if (!P.some(p => inn(p.poly, ...q))) return [x, y + top];
        }
    });
    await d.click(...at);
    await d.until(() => game.desk.plans.right(), 30000);
    await calm();
    await d.shot('panel-4-streets');
    console.log(await d.run(() => document.querySelector('#side').innerText.replace(/\n+/g, ' | ')));
    const n = await d.run(() => Object.keys(game.world.plots).length);
    ok(
      'streets can be laid out there',
      await d.run(() => {
        const b = document.querySelector('[data-press=yes]');
        if (b.disabled) return false;
        b.click();
        return true;
      }),
    );
    await calm();
    const more = await d.run(n => Object.keys(game.world.plots).length - n, n);
    ok('and there are new plots', more > 0, String(more));
    await d.key('Escape');
    await months(12);
    await d.run(() => {
      game.desk.open('build');
      document.querySelector('[data-tab=homes]').click();
      document.querySelector('[data-kit=cottage]').click();
    });
    await calm();
    await d.shot('panel-6-open');
    const left = await d.run(() =>
      game.world.econ.sites
        .filter(s => s.kind === 'streets')
        .map(s => `${s.work.toFixed(1)} of ${s.workAll.toFixed(1)} months left`)
        .join(),
    );
    ok('a year later the streets are made', !left, left);
    await t.noProblems();
  },
};
await alone(import.meta, test);
