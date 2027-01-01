// Getting into a game and staying in it: the start page, a new game over the map, the server killed in the middle, play
// going on, the server back, a town, and a reload into the same month.   node tools/test.mjs start
// That the town then opens in 3D by itself is in test-act.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { alone } from '../tools/test/kit.mjs';
export const test = {
  flat: true,
  async run(t) {
    const { d, ok, calm, months, server, nap } = t,
      MINE = path.join(server.saves, 'Start test.json'),
      self = () => {
        try {
          return fs.readdirSync(path.join(server.saves, 'self')).filter(f => f.endsWith('.json'));
        } catch {
          return [];
        }
      },
      words = () => d.run(() => document.body.innerText),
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
      },
      state = () => d.run(() => ({ t: game.world.t, mode: game.cam.mode, speed: game.speed, place: game.place })),
      // Reloads, and comes back when the old page is gone
      leave = async () => {
        await d.run(() => (window.old = true));
        await d.ask('Page.reload');
        await d.until(() => !window.old, 30000);
      },
      quiet = async () => ok('no "Failed to fetch" on the page', !/failed to fetch|network error/i.test(await words()));
    // A first visit: the region, read from its world
    await t.open('', { there: false });
    await d.until(() => document.querySelector('#start [data-begin]'), 60000);
    await calm();
    await d.shot('start-1-region');
    const say = await words();
    ok(
      'the base game comes out of its pack, by the loader that mods come through',
      await d.run(async () => {
        const { G } = await import('/experiments/prototype/core/game.mjs');
        return G.packs.length === 1 && G.from['goods/coal'] === 'base' && G.drawn.terrace === 'terrace';
      }),
    );
    ok('the region is shown', /4,299 people/.test(say) && /Holm Weir/.test(say) && /March 1904/.test(say));
    await d.key('3', { code: 'Digit3' });
    ok('time cannot be started from the start page', (await state()).speed === 0);
    await press('#start [data-begin]');
    await d.until(() => game.ready, 10000);
    await calm();
    const s0 = await state();
    ok(
      'a new game begins over the map, standing still',
      s0.t === 0 &&
        s0.mode === 'map' &&
        s0.speed === 0 &&
        (await d.run(() => Math.abs(game.cam.ppm / game.cam.fit() - 1) < 0.01)),
      s0,
    );
    await d.shot('start-2-map');
    // It saves itself, and leaves a game with a name alone
    await d.run(() => game.desk.save('Start test'));
    const named = fs.readFileSync(MINE, 'utf8');
    await d.key('3', { code: 'Digit3' });
    await months(7);
    await d.run(() => {
      T.on(16000); // it saves after a quarter of a minute, if three months have gone by, and looks every two seconds
      T.ticks(2000, 1);
    });
    for (let i = 0; i < 100 && !self().length; i++) await nap(50);
    ok('saved by itself, in a folder apart', self().length > 0, self());
    ok('the named game is as it was', fs.readFileSync(MINE, 'utf8') === named);
    // The server goes
    const t1 = (await state()).t;
    await server.kill();
    await d.until(() => document.querySelector('#away'), 12000);
    await calm();
    ok('the page says so, with the command', (await words()).includes('serve.mjs" --port ' + server.port));
    const t2 = (await state()).t;
    // By itself, at its own pace. A telegram would stop it, and is put away
    await d.until(
      t => {
        document.querySelector('#telegram [data-news=heard]')?.click();
        return game.world.t > t;
      },
      30000,
      t2,
    );
    await d.key('0', { code: 'Digit0' });
    ok('the game goes on', (await state()).t > t2 && t2 >= t1, [t1, t2, (await state()).t]);
    await d.run(() => {
      game.desk.jump({ place: 'marrable' });
    });
    await calm();
    ok('the map serves meanwhile', (await state()).mode === 'map');
    await quiet();
    await d.run(() => game.desk.save('Start test'));
    await d.run(() => game.desk.open('games'));
    await calm();
    await quiet();
    await d.run(() => game.desk.close());
    await calm();
    await d.shot('start-3-away');
    // and comes back
    await server.start();
    await d.until(() => !document.querySelector('#away'), 10000);
    // Marrable was waited for, and is asked for again by itself. Here there is no 3D to open it in: test-back.mjs has
    // it
    await d.until(() => !!game.noView, 60000);
    await calm();
    const t3 = (await state()).t,
      kept = () => self().some(f => JSON.parse(fs.readFileSync(path.join(server.saves, 'self', f), 'utf8')).t === t3);
    for (let i = 0; i < 100 && !kept(); i++) await nap(50);
    ok('what was played meanwhile is on the server', kept(), t3);
    // One month more, and at once a reload: only leaving the page can have saved it
    await d.key('3', { code: 'Digit3' });
    await months(1);
    await d.key('0', { code: 'Digit0' });
    const t4 = (await state()).t;
    await leave();
    await d.until(() => document.querySelector('#start [data-open="0"]'), 60000);
    await calm();
    await d.shot('start-5-games');
    await press('#start [data-open="0"]');
    await d.until(() => game.ready, 20000);
    await calm();
    const s4 = await state();
    ok('a reload, and on in the same month', s4.t === t4 && s4.mode === 'map', [t4, s4]);
    ok(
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
    await calm();
    const s5 = await state();
    ok('a new game from the desk', s5.t === 0 && s5.mode === 'map' && self().length >= n, s5);
    // Loaded while the server is gone
    await server.kill();
    await leave();
    await d.until(() => /server has stopped/.test(document.body?.innerText), 20000);
    await d.shot('start-6-gone');
    ok(
      'a reload without the server tells what to do',
      /server has stopped/.test(await words()) && (await words()).includes('serve.mjs'),
    );
    await server.start();
    await d.until(() => document.querySelector('#start [data-open="0"]'), 60000);
    ok('and goes to the start page when it is back', true);
    await calm();
    ok(
      'the last game is the one that was played',
      (await d.run(() => document.querySelector('#start [data-open="0"]').textContent)).includes(
        String(1904 + Math.floor((t4 + 2) / 12)),
      ),
      await d.run(() => document.querySelector('#start [data-open="0"]').textContent),
    );
    ok('the named game is still as it was', fs.readFileSync(MINE, 'utf8') === named);
    console.log(
      'page said',
      JSON.stringify([...new Set(d.log.filter(l => !/ERR_CONNECTION|WebGL|GL Driver/.test(l)))].slice(0, 12)).slice(
        0,
        1800,
      ),
    );
    console.log('problems', JSON.stringify(await d.run(() => game.problems)).slice(0, 800));
  },
};
await alone(import.meta, test);
