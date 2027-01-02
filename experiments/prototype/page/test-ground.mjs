// A proposal and its place where there is a 3D picture: down to the ground with the plan drawn there, back to the
// sheet,
// and home to the street where they were. What can be tried without one is in test-cabinet.mjs.
//   node tools/test.mjs ground
//   PICTURES=1 node gpu.mjs node page/test-ground.mjs [w h]
import { alone } from '../tools/test/kit.mjs';
const mine = process.argv[1] === import.meta.filename ? process.argv.slice(2) : [],
  [w = 1280, h = 720] = mine.map(Number);
export const test = {
  page: 'go=holm',
  w,
  h,
  async run(t) {
    const { d, ok } = t,
      shot = async n => (process.env.PICTURES ? (await t.rest(), d.shot(`ground-${n}-${w}`)) : null),
      open = act =>
        d.run(act => game.desk.open('cabinet', game.world.departments.proposals.find(p => p.act === act).id), act),
      at = () => d.run(() => [game.cam.mode, game.place, ...(({ x, y, ppm }) => [x, y, ppm])(game.cam.spot())]),
      like = (a, b) =>
        a[0] === b[0] && a[1] === b[1] && Math.hypot(a[2] - b[2], a[3] - b[3]) < 6 && Math.abs(a[4] / b[4] - 1) < 0.02,
      sheet = () => d.run(() => !!document.querySelector('#side .minute')),
      // Every plan of the paper, and whether it is in the window
      drawn = () =>
        d.run(async () => (await import('./cabinet/plans.mjs')).colours().boxes.filter(b => /^n\d/.test(b[0])).length);
    await d.run(async () => {
      const T = await import('./cabinet/test-trial.mjs'),
        w = game.world;
      T.trial(w);
      for (let i = 0; i < 4; i++) (await import('../sim/index.mjs')).month(w, { due: game.due });
      w.departments.proposals = [];
      window.laid = T.lay(w);
      game.desk.changed(true);
    });
    await t.calm();
    const home = await at();
    await shot('town');
    await open('build'); // at Stennet
    await d.until(() => game.cam.mode === 'map' && !game.cam.glide);
    await t.calm();
    ok('a place in another town is shown on the map', (await sheet()) && (await drawn()) > 0);
    await d.run(() => document.querySelector('[data-cab=visit]').click());
    await d.until(() => game.cam.mode === '3d' && game.place === 'stennet', 90000);
    await t.calm();
    ok('one can go down and look at it, drawn on the ground', !(await sheet()) && (await drawn()) > 0);
    await shot('visit');
    await d.key('Escape');
    await d.until(() => game.cam.mode === 'map' && !game.cam.glide);
    await t.calm();
    ok('Esc brings the sheet again', await sheet());
    await d.run(() => document.querySelector('[data-cab=visit]').click());
    await d.until(() => game.cam.mode === '3d', 90000);
    await t.calm();
    await d.key('m');
    await d.until(() => game.cam.mode === 'map' && !game.cam.glide);
    await t.calm();
    ok('and so does the map', await sheet());
    await d.key('Escape');
    await d.until(() => game.cam.mode === '3d' && game.place === 'holm', 90000);
    await t.calm();
    ok('put away, they stand where they stood', like(home, await at()), [home, await at()]);
    // One plot of the town they are in: they stay on the ground
    await d.run(async () => {
      const { handed } = await import('../sim/departments/index.mjs'),
        R = await import('../record.mjs'),
        { quote } = await import('../core/door.mjs'),
        w = game.world,
        plot = R.plotsIn(w, 'holm').find(p => quote(w, 'build', { plot: p.id, kit: 'cottage' }).ok).id;
      w.departments.proposals = [];
      w.departments.ours = {};
      handed(w, 'planning').put('build', { plot, kit: 'cottage' }, { why: 'Two families share one house.', months: 4 });
      game.desk.changed(true);
    });
    await open('build');
    await t.calm();
    ok(
      'about the town they are in, they stay on the ground',
      (await at())[0] === '3d' && (await sheet()) && (await drawn()) > 0,
      await at(),
    );
    await shot('beside');
    // The plans are put off and on here as on the map, while no paper lies open
    await d.key('Escape');
    await t.calm();
    const plans = () =>
        d.run(async () => (await import('./cabinet/plans.mjs')).colours().boxes.filter(b => !/^n\d/.test(b[0])).length),
      shown = await plans();
    await d.run(() => document.querySelector('#plankey').click());
    await t.calm();
    const off = await plans();
    await shot('off');
    await open('build');
    await t.calm();
    ok(
      'taken off the map they are off the ground as well, but for the paper that lies open',
      shown > 0 && !off && (await drawn()) > 0,
      [shown, off],
    );
    await d.key('Escape');
    await t.calm();
    await d.run(() => document.querySelector('#plankey').click());
    await t.calm();
    ok('and they come back', (await plans()) === shown);
    // Help for a works there: close enough to know it again, with its name
    await d.run(async () => {
      const { before } = await import('./cabinet/test-kinds.mjs');
      before(game.world, { act: 'lend', args: { firm: 'pallister', amount: 700, rate: 3, months: 60 } });
      game.desk.changed(true);
    });
    await open('lend');
    await t.calm();
    ok(
      'help for a works goes to its building',
      (await at())[0] === '3d' &&
        (await at())[4] > 1.8 &&
        (await d.run(() => game.desk.cabinet.beside.placed[0].label)) === 'Pallister linen mill',
      await at(),
    );
    await shot('works');
    await d.key('Escape');
    await t.calm();
    ok('and are set back again', like(home, await at()), [home, await at()]);
    await t.noProblems();
  },
};
await alone(import.meta, test);
