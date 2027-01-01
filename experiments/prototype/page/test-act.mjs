// Builds a house by hand, lets it go up, pulls one down, borrows, saves and loads, and opens every sheet.
//   node tools/test.mjs act
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'at=cray',
  async run(t) {
    const { d, ok, calm, still, months } = t,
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
        await calm();
      },
      text = () => d.run(() => document.querySelector('#side').innerText.replace(/\n+/g, ' | ').slice(0, 700));
    await still();
    // Does the cursor find the building that is drawn there? Every building in the place whose middle is on screen.
    const picked = await d.run(() => {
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
      }
      return { right, other, bad: bad.slice(0, 8) };
    });
    ok('the pointer finds the building that is drawn there', picked.right > 20 && !picked.other, picked);
    await press('[data-open=build]');
    await press('[data-kit=cottage]');
    await calm();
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
    await calm();
    await d.shot('act-2-quote');
    console.log(await text());
    await press('[data-press=yes]');
    await calm();
    ok(
      'what was ordered is being built',
      await d.run(id => game.world.econ.sites.some(s => s.plot === id), pt[2]),
      await d.run(() => document.querySelector('#notice').textContent),
    );
    await d.key('Escape');
    await d.key('Escape');
    await d.run(id => game.desk.jump({ plot: id }), pt[2]);
    await calm();
    await d.shot('act-3-begun');
    for (let i = 0; i < 24 && !(await d.run(id => game.world.plots[id].building, pt[2])); i++) await months(1);
    const b = await d.run(id => game.world.plots[id].building, pt[2]);
    if (!b) throw Error('two years on, nothing stands there');
    const from = Date.now();
    await d.until(b => game.view.sites.get(game.place).town.items.has(b), 20000, b);
    console.log(
      'stands',
      Date.now() - from,
      'ms after the record said so, in',
      await d.run(() => document.querySelector('#date').textContent),
    );
    await d.key('Escape');
    await d.run(b => game.desk.jump({ building: b }), b);
    await calm();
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
    // It stands until a gang has been there
    for (let i = 0; i < 12 && (await d.run(b => game.world.buildings[b].gone == null, b)); i++) {
      await d.run(b => void (game.world.buildings[b].people = 0), b);
      await months(1);
    }
    const t2 = Date.now();
    await d.until(b => !game.view.sites.get(game.place).town.items.has(b), 20000, b);
    console.log('gone after', Date.now() - t2, 'ms');
    await calm();
    await d.shot('act-5-gone');
    await d.key('Escape');
    await d.run(() => document.querySelector('#purse').click());
    await calm();
    await d.shot('act-6-money');
    console.log(await text());
    const loans = await d.run(() => game.world.econ.loans.length);
    await press('[data-press=outside]');
    console.log(await text());
    await d.shot('act-7-borrow');
    await press('[data-press=yes]');
    ok(
      'what was borrowed is owed',
      (await d.run(() => game.world.econ.loans.length)) > loans,
      await d.run(() => document.querySelector('#purse').textContent),
    );
    for (const [tab, n] of [
      ['works', 8],
      ['roads', 9],
      ['streets', 10],
    ]) {
      await d.run(() => {
        if (game.desk.what !== 'build') game.desk.open('build');
      });
      await press(`[data-tab=${tab}]`);
      await calm();
      await d.shot(`act-${n}-${tab}`);
    }
    await press('[data-open=games]');
    await calm();
    await press('form button');
    await calm();
    await d.shot('act-11-games');
    const before = await d.run(() => JSON.stringify(game.world));
    await d.key('Escape');
    await months(3);
    await press('[data-open=games]');
    await calm();
    await press('[data-load]');
    await press('[data-load]');
    await calm();
    ok(
      'the game that was saved is the one that is loaded',
      before === (await d.run(() => JSON.stringify(game.world))),
      await d.run(() => document.querySelector('#date').textContent),
    );
    await t.replays();
    await t.noProblems();
  },
};
await alone(import.meta, test);
