// Slow time: do the days go by one at a time, does a pause keep the day, and does the month turn once?   node
// ../gpu.mjs node test-days.mjs
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { drive, nap } from './drive.mjs';
const PORT = 1997,
  srv = spawn(
    process.execPath,
    [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--keep', '--port', String(PORT)],
    { stdio: 'ignore' },
  );
process.on('exit', () => srv.kill());
await nap(900);
const d = await drive(
  `http://127.0.0.1:${PORT}/experiments/prototype/page/index.html?go=marrable${process.argv.includes('old') ? '&paper=0' : ''}`,
  { quiet: true, limit: 200 },
);
let bad = 0;
const ok = (what, yes, more = '') => {
  if (!yes) bad++;
  console.log(yes ? 'ok   ' : 'WRONG', what, more);
};
const date = () => d.run(() => document.querySelector('#date').textContent),
  key = n => d.key(String(n), { code: 'Digit' + n });
try {
  await d.until(() => window.game?.ready && game.cam.mode === '3d', 120000);
  ok('starts on the first', (await date()) === 'Tue 1 March 1904', await date());
  await d.run(() => {
    window.seen = [];
    new MutationObserver(() => seen.push(document.querySelector('#date').textContent)).observe(
      document.querySelector('#date'),
      { childList: true, characterData: true, subtree: true },
    );
  });
  await key(1);
  await nap(8000);
  await d.shot('days-1-slow');
  await key(0);
  const a = await date(),
    t = await d.run(() => game.part);
  await nap(2500);
  ok('a pause keeps the day', a === (await date()) && t === (await d.run(() => game.part)), a);
  const seen = await d.run(() => seen.filter((s, i) => s !== seen[i - 1]));
  ok(
    'one day at a time',
    seen.every((s, i) => +s.split(' ')[1] === i + 2),
    seen.map(s => s.split(' ')[1]).join(' '),
  );
  ok('about 45 s a month', Math.abs(t - 8 / 45) < 0.05, t.toFixed(3));
  await key(1);
  await nap(400);
  ok('goes on from there', (await d.run(() => game.part)) > t);
  await key(2);
  await nap(500);
  ok('no days when they fly past', (await date()) === 'March 1904', await date());
  await d.run(() => {
    game.part = 0.97;
  });
  await key(1);
  await d.until(() => game.world.t === 1, 8000);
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
      out.push(fs.readFileSync(await d.shot(`days-${name}-${i}`)));
      await nap(1200);
    }
    return out[0].equals(out[1]);
  };
  await d.run(() => {
    const n = document.querySelector('#notice');
    n.hidden = true;
  });
  // In a pause the picture still sharpens itself, for longer on a busy machine: that isn't movement. It has to come to
  // rest, though, and then stay the same.
  const rest = async () => {
      let last = -1,
        since = Date.now();
      const t = Date.now();
      while (Date.now() - t < 40000) {
        const [n, busy] = await d.run(() => [game.view.stats.frame, game.view.busy]);
        if (n !== last || busy) {
          last = n;
          since = Date.now();
        }
        if (Date.now() - since > 1500) return ((Date.now() - t) / 1000).toFixed(1) + ' s';
        await nap(200);
      }
      return null;
    },
    rested = await rest();
  ok(
    'the picture comes to rest',
    rested,
    rested ||
      JSON.stringify(await d.run(() => [game.view.stats, game.view.busy, game.view.stage.painting])).slice(0, 400),
  );
  ok('a pause stops everything', (await d.run(() => game.view.stage.pots > 0)) && (await pics('paused')));
  const n0 = await d.run(() => game.view.stage.now);
  await nap(500);
  ok('and its clock', n0 === (await d.run(() => game.view.stage.now)));
  await key(1);
  await nap(300);
  ok('play starts it again', !(await pics('running')) && (await d.run(() => game.view.stage.now)) > n0);
  await key(0);
  ok(
    'no problems',
    !(await d.run(() => game.problems)).length,
    JSON.stringify(await d.run(() => game.problems)).slice(0, 300),
  );
} catch (e) {
  bad++;
  console.error(e.message);
}
await d.close();
srv.kill();
console.log(bad ? bad + ' wrong' : 'all good');
process.exit(bad ? 1 : 0);
