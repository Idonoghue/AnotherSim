// Builds a house by hand, lets it go up, pulls one down, borrows, saves and loads, and looks at every sheet.   node
// ../gpu.mjs node test-act.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const PORT = 1992,
  srv = spawn(
    process.execPath,
    [
      path.join(import.meta.dirname, 'serve.mjs'),
      '--trial',
      '--port',
      String(PORT),
      ...(process.argv.includes('fresh') ? [] : ['--keep']),
    ],
    { stdio: 'ignore' },
  );
process.on('exit', () => srv.kill());
await nap(900);
const d = await drive(
    `http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?at=cray${process.argv.includes('old') ? '&paper=0' : ''}`,
    { limit: 260, quiet: true },
  ),
  press = async sel => {
    const r = await d.run(s => {
      const e = [...document.querySelectorAll(s)].find(e => e.offsetParent && !e.disabled);
      if (!e) return null;
      e.scrollIntoView({ block: 'nearest' });
      const b = e.getBoundingClientRect();
      return [b.x + b.width / 2, Math.min(b.y + b.height / 2, innerHeight - 8)];
    }, sel);
    if (!r) throw Error('no button ' + sel);
    await d.click(...r);
    await nap(250);
  },
  text = () => d.run(() => document.querySelector('#side').innerText.replace(/\n+/g, ' | ').slice(0, 700));
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 200000);
  await nap(1500);
  // Does the cursor find the building that is drawn there? Every building in the place whose middle is on screen.
  console.log(
    'picking',
    JSON.stringify(
      await d.run(() => {
        const v = game.view,
          w = game.world,
          s = v.sites.get(game.place);
        let right = 0,
          other = 0,
          bad = [];
        for (const b of s.town.order) {
          const r = w.buildings[b.id];
          if (!r) continue;
          const mid = [0, 1, 2].map(i => (b.lo[i] + b.hi[i]) / 2),
            q = v.project([mid[0] + s.at[0], mid[1] + s.at[1], b.hi[2] - 0.5 * (b.hi[2] - b.lo[2])]);
          if (q[0] < 5 || q[1] < 5 || q[0] > innerWidth - 5 || q[1] > innerHeight - 60) continue;
          const h = v.pick(...q);
          if (h.building === b.id) right++;
          else {
            other++;
            bad.push(b.id + '>' + h.building);
          }
          const P = w.plots[r.plot].poly;
        }
        return { right, other, bad: bad.slice(0, 8) };
      }),
    ),
  );
  await press('[data-open=build]');
  await press('[data-kit=cottage]');
  await nap(1500);
  await d.shot('act-1-choose');
  console.log(await text());
  const pt = await d.run(() => {
    const w = game.world;
    for (const id of game.desk.plots(game.place)) {
      const p = w.plots[id],
        m = p.poly.reduce((a, q) => [a[0] + q[0] / p.poly.length, a[1] + q[1] / p.poly.length], [0, 0]),
        q = game.view.project(m);
      if (q[0] > 340 && q[0] < innerWidth - 380 && q[1] > 60 && q[1] < innerHeight - 200)
        return [q[0], q[1] + document.querySelector('#stage').getBoundingClientRect().top, id];
    }
    return null;
  });
  console.log('plot', JSON.stringify(pt));
  if (!pt) throw Error('no plot in sight');
  await d.click(pt[0], pt[1]);
  await nap(500);
  await d.shot('act-2-quote');
  console.log(await text());
  await press('[data-press=yes]');
  await nap(600);
  console.log(
    'sites',
    await d.run(() => game.world.econ.sites.length),
    await d.run(() => document.querySelector('#notice').textContent),
  );
  await d.key('Escape');
  await d.key('Escape');
  await d.run(id => game.desk.jump({ plot: id }), pt[2]);
  await nap(1500);
  await d.shot('act-3-begun');
  await d.key('3', { code: 'Digit3' });
  await d.until(id => game.world.plots[id].building, 60000, pt[2]);
  await d.key('0', { code: 'Digit0' });
  const b = await d.run(id => game.world.plots[id].building, pt[2]);
  const t = Date.now();
  await d.until(b => game.view.sites.get(game.place).town.items.has(b), 20000, b);
  console.log(
    'stands',
    Date.now() - t,
    'ms after the record said so, in',
    await d.run(() => document.querySelector('#date').textContent),
  );
  await d.key('Escape');
  await d.run(b => game.desk.jump({ building: b }), b);
  await nap(1500);
  await d.shot('act-4-built');
  console.log(await text());
  if (await d.run(b => game.world.buildings[b].people, b))
    console.log('somebody has moved in, so it cannot be pulled down');
  console.log('choices', await d.run(() => game.desk.list?.map(c => c[0]).join(', ')));
  await d.run(b => {
    const q = game.world.buildings[b];
    q.people = 0;
    game.desk.paperwork(true);
  }, b);
  const i = await d.run(() => game.desk.list.findIndex(c => /Pull/.test(c[0])));
  await press(`[data-choice="${i}"]`);
  console.log(await text());
  await press('[data-press=yes]');
  const t2 = Date.now();
  await d.until(b => !game.view.sites.get(game.place).town.items.has(b), 20000, b);
  console.log('gone after', Date.now() - t2, 'ms');
  await nap(1200);
  await d.shot('act-5-gone');
  await d.key('Escape');
  await d.run(() => document.querySelector('#purse').click());
  await nap(300);
  await d.shot('act-6-money');
  console.log(await text());
  await press('[data-press=outside]');
  console.log(await text());
  await d.shot('act-7-borrow');
  await press('[data-press=yes]');
  console.log(await d.run(() => document.querySelector('#purse').textContent));
  for (const [tab, n] of [
    ['works', 8],
    ['roads', 9],
    ['streets', 10],
  ]) {
    await d.run(() => {
      if (game.desk.what !== 'build') game.desk.open('build');
    });
    await press(`[data-tab=${tab}]`);
    await nap(300);
    await d.shot(`act-${n}-${tab}`);
  }
  await press('[data-open=games]');
  await nap(400);
  await press('form button');
  await nap(700);
  await d.shot('act-11-games');
  const before = await d.run(() => JSON.stringify(game.world).length);
  await d.key('Escape');
  await d.key('3', { code: 'Digit3' });
  await nap(4500);
  await d.key('0', { code: 'Digit0' });
  await press('[data-open=games]');
  await nap(400);
  await press('[data-load]');
  await press('[data-load]');
  await nap(1500);
  console.log(
    'loaded the same',
    before === (await d.run(() => JSON.stringify(game.world).length)),
    await d.run(() => document.querySelector('#date').textContent),
  );
  console.log('problems', JSON.stringify(await d.run(() => game.problems)).slice(0, 2500));
} catch (e) {
  console.error(e.message);
  await d.shot('act-error');
  console.log(await text());
  console.log(JSON.stringify(await d.run(() => window.game?.problems)).slice(0, 2500));
}
await d.close();
srv.kill();
process.exit(0);
