// Getting into a game and staying in it: the start page, a new game over the map, the server killed in the middle, play
// going on, the server back, a town in 3D, and a reload into the same month.   node ../gpu.mjs node test-start.mjs
// [old: the plain page]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { drive, nap, OUT } from './drive.mjs';
const PORT = 1970,
  TRIAL = path.join(OUT, 'saves-trial'),
  MINE = path.join(TRIAL, 'Start test.json'),
  old = process.argv.includes('old'),
  URL_ = `http://127.0.0.1:${PORT}/${old ? '?paper=0' : ''}`;
// Trial games left by other tests are laid aside and put back at the end: this one needs an empty shelf
const ASIDE = TRIAL + '-aside',
  gone = f => fs.rmSync(f, { recursive: true, force: true });
if (fs.existsSync(ASIDE)) gone(TRIAL);
else if (fs.existsSync(TRIAL)) fs.renameSync(TRIAL, ASIDE);
process.on('exit', () => {
  try {
    gone(TRIAL);
    if (fs.existsSync(ASIDE)) fs.renameSync(ASIDE, TRIAL);
  } catch (e) {
    console.log('Trial games are still in ' + ASIDE + ': ' + e.message);
  }
});
let srv;
const serve = async () => {
    srv = spawn(
      process.execPath,
      [path.join(import.meta.dirname, 'serve.mjs'), '--trial', '--keep', '--port', String(PORT)],
      { stdio: 'ignore' },
    );
    await nap(700);
  },
  kill = async () => {
    srv.kill('SIGKILL');
    await nap(200);
  };
let bad = 0;
const want = (what, ok, more = '') => {
  if (!ok) bad++;
  console.log(
    `${ok ? 'ok ' : 'BAD'} ${what}${more === '' ? '' : ': ' + (typeof more === 'string' ? more : JSON.stringify(more))}`,
  );
  return ok;
};
const self = () => {
  try {
    return fs.readdirSync(path.join(TRIAL, 'self')).filter(f => f.endsWith('.json'));
  } catch {
    return [];
  }
};
await serve();
const d = await drive('about:blank', { limit: 240, quiet: true });
const words = () => d.run(() => document.body.innerText),
  press = async s => {
    const at = await d.run(s => {
      const e = document.querySelector(s);
      if (!e) return null;
      e.scrollIntoView({ block: 'nearest' });
      const b = e.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    }, s);
    if (!at) throw Error('nothing to press: ' + s);
    await d.click(...at);
  };
const state = () => d.run(() => ({ t: game.world.t, mode: game.cam.mode, speed: game.speed, place: game.place })),
  quiet = async () => want('no "Failed to fetch" on the page', !/failed to fetch|network error/i.test(await words()));
try {
  // A first visit: the region, read from its world
  await d.ask('Page.navigate', { url: URL_ });
  await d.until(() => document.querySelector('#start [data-begin]'), 60000);
  await nap(2500);
  await d.shot('start-1-region');
  const say = await words();
  want('the region is shown', /4,299 people/.test(say) && /Holm Weir/.test(say) && /March 1904/.test(say));
  await d.key('3', { code: 'Digit3' });
  want('time cannot be started from the start page', (await state()).speed === 0);
  await press('#start [data-begin]');
  await d.until(() => game.ready, 10000);
  await nap(700);
  const s0 = await state();
  want(
    'a new game begins over the map, standing still',
    s0.t === 0 &&
      s0.mode === 'map' &&
      s0.speed === 0 &&
      (await d.run(() => Math.abs(game.cam.ppm / game.cam.fit() - 1) < 0.01)),
    s0,
  );
  await nap(1500);
  await d.shot('start-2-map');
  // It saves itself, and leaves a game with a name alone
  await d.run(() => game.desk.save('Start test'));
  const named = fs.readFileSync(MINE, 'utf8');
  await d.key('3', { code: 'Digit3' });
  await d.until(() => game.world.t >= 7, 60000);
  await nap(18000);
  want('saved by itself, in a folder apart', self().length > 0, self());
  want('the named game is as it was', fs.readFileSync(MINE, 'utf8') === named);
  // The server goes
  const t1 = (await state()).t;
  await kill();
  await d.until(() => document.querySelector('#away'), 12000);
  await nap(2500);
  want('the page says so, with the command', (await words()).includes('serve.mjs" --port 1970'));
  const t2 = (await state()).t;
  await nap(4000);
  await d.key('0', { code: 'Digit0' });
  want('the game goes on', (await state()).t > t2 && t2 >= t1, [t1, t2, (await state()).t]);
  await d.run(() => {
    game.desk.jump({ place: 'marrable' });
  });
  await nap(1500);
  want('the map serves meanwhile', (await state()).mode === 'map');
  await quiet();
  await d.run(() => game.desk.save('Start test'));
  await d.run(() => game.desk.open('games'));
  await nap(900);
  await quiet();
  await d.run(() => game.desk.close());
  await nap(500);
  await d.shot('start-3-away');
  // and comes back
  await serve();
  await d.until(() => !document.querySelector('#away'), 10000);
  await d.until(() => game.cam.mode === '3d' && game.place === 'marrable', 90000);
  await nap(1500);
  want('Marrable opened by itself when the server was back', true);
  await d.shot('start-4-town');
  const t3 = (await state()).t;
  await nap(1500);
  want(
    'what was played meanwhile is on the server',
    self().some(f => JSON.parse(fs.readFileSync(path.join(TRIAL, 'self', f), 'utf8')).t === t3),
    t3,
  );
  // One month more, and at once a reload: only leaving the page can have saved it
  await d.key('3', { code: 'Digit3' });
  await d.until(t => game.world.t > t, 20000, t3);
  await d.key('0', { code: 'Digit0' });
  const t4 = (await state()).t;
  await d.ask('Page.reload');
  await nap(1500);
  await d.until(() => document.querySelector('#start [data-open="0"]'), 60000);
  await nap(2500);
  await d.shot('start-5-games');
  await press('#start [data-open="0"]');
  await d.until(() => game.ready, 20000);
  await nap(500);
  const s4 = await state();
  want('a reload, and on in the same month', s4.t === t4 && s4.mode === 'map', [t4, s4]);
  want(
    'an autosave opens from the desk by its name',
    await d.run(async () => {
      const L = await (await fetch('/saves')).json(),
        s = L.find(s => s.self);
      return (await fetch('/saves/' + encodeURIComponent(s.name))).ok;
    }),
  );
  // A new game from the desk also begins over the map, and the old one is kept
  const n = self().length;
  await d.run(() => {
    game.desk.adopt(game.fresh());
  });
  await nap(2500);
  const s5 = await state();
  want('a new game from the desk', s5.t === 0 && s5.mode === 'map' && self().length >= n, s5);
  // Loaded while the server is gone
  await kill();
  await d.ask('Page.reload');
  await nap(1800);
  await d.shot('start-6-gone');
  want(
    'a reload without the server tells what to do',
    /server has stopped/.test(await words()) && (await words()).includes('serve.mjs'),
  );
  await serve();
  await d.until(() => document.querySelector('#start [data-open="0"]'), 60000);
  want('and goes to the start page when it is back', true);
  await nap(1500);
  want(
    'the last game is the one that was played',
    (await d.run(() => document.querySelector('#start [data-open="0"]').textContent)).includes('190'),
    await d.run(() => document.querySelector('#start [data-open="0"]').textContent),
  );
  want('the named game is still as it was', fs.readFileSync(MINE, 'utf8') === named);
  console.log(
    'page said',
    JSON.stringify([...new Set(d.log.filter(l => !/ERR_CONNECTION|WebGL|GL Driver/.test(l)))].slice(0, 12)).slice(
      0,
      1800,
    ),
  );
  console.log('problems', JSON.stringify(await d.run(() => game.problems)).slice(0, 800));
} catch (e) {
  bad++;
  console.error('BAD ' + e.message);
  await d.shot('start-error');
  console.log(
    JSON.stringify(await d.run(() => window.game?.problems)).slice(0, 1500),
    JSON.stringify(d.log.slice(-8)).slice(0, 1500),
  );
}
await d.close();
srv.kill();
console.log(bad ? `${bad} BAD` : 'all well');
process.exit(bad ? 1 : 0);
