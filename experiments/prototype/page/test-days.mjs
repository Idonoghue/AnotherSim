// Slow time: do the days go by one at a time, does a pause keep the day, and does the month turn once?
//   node tools/test.mjs days
import fs from 'node:fs';
import { alone, REST } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable',
  async run(t) {
    const { d, ok, nap } = t,
      date = () => d.run(() => document.querySelector('#date').textContent),
      key = n => d.key(String(n), { code: 'Digit' + n });
    ok('starts on the first', (await date()) === 'Tue 1 March 1904', await date());
    await d.run(() => {
      window.seen = [];
      new MutationObserver(() => seen.push(document.querySelector('#date').textContent)).observe(
        document.querySelector('#date'),
        { childList: true, characterData: true, subtree: true },
      );
    });
    // By the page's own frames, for a busy machine shows fewer of them, and none counts for more than a fifth of a
    // second
    await d.run(() => {
      window.went = 0;
      let last = 0;
      const f = now => {
        if (last && game.speed === 1) went += Math.min(now - last, 200);
        last = now;
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await key(1);
    await d.until(() => game.part > 0.13, 60000);
    await d.shot('days-1-slow');
    await key(0);
    const a = await date(),
      part = await d.run(() => game.part),
      went = await d.run(() => window.went);
    await nap(1000);
    ok('a pause keeps the day', a === (await date()) && part === (await d.run(() => game.part)), a);
    const seen = await d.run(() => seen.filter((s, i) => s !== seen[i - 1]));
    ok(
      'one day at a time',
      seen.every((s, i) => +s.split(' ')[1] === i + 2),
      seen.map(s => s.split(' ')[1]).join(' '),
    );
    ok('about 45 s a month', Math.abs(part - went / 45000) < 0.01, `${part.toFixed(3)} in ${Math.round(went)} ms`);
    await key(1);
    await d.until(() => game.part > 0.14, 20000);
    ok('goes on from there', (await d.run(() => game.part)) < part + 0.05);
    await key(2);
    await nap(300);
    ok('no days when they fly past', (await date()) === 'March 1904', await date());
    await d.run(() => {
      game.part = 0.97;
    });
    await key(1);
    await d.until(() => game.world.t === 1, 20000);
    await nap(300);
    await key(0);
    ok(
      'the month turns once, to the first',
      (await date()) === 'Fri 1 April 1904' && (await d.run(() => game.world.t)) === 1,
      await date(),
    );
    // Smoke, and whatever else moves by itself: does it stop dead in a pause and go on after it?
    const pics = async name => {
      const out = [];
      for (const i of [1, 2]) {
        out.push(fs.readFileSync(await t.photo(`days-${name}-${i}`)));
        if (i < 2) await nap(1000);
      }
      return out[0].equals(out[1]);
    };
    await d.run(() => {
      const n = document.querySelector('#notice');
      n.hidden = true;
    });
    // In a pause the picture still sharpens itself, for longer on a busy machine: that isn't movement. It has to come
    // to
    // rest, though, and then stay the same.
    ok('the picture comes to rest', await d.run(REST, 1500, 60000));
    ok('a pause stops everything', (await d.run(() => game.view.stage.pots > 0)) && (await pics('paused')));
    const n0 = await d.run(() => game.view.stage.now);
    await nap(500);
    ok('and its clock', n0 === (await d.run(() => game.view.stage.now)));
    await key(1);
    await nap(300);
    ok('play starts it again', !(await pics('running')) && (await d.run(() => game.view.stage.now)) > n0);
    await key(0);
    await t.noProblems();
  },
};
await alone(import.meta, test);
