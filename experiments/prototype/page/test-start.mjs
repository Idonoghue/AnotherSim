// Getting into a game and staying in it: the start page, a new game over the map, the server killed in the middle, play
// going on, the server back, a town, and a reload into the same month. Before that what the start page says of a
// region,
// against the town's own sheet and against the first month as it is played, and whether all of it is in sight; and at
// the
// end several starts, one of which has to be made first and one of which fails.   node tools/test.mjs start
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
    ok('the region is shown', /4,299/.test(say) && /Holm Weir/.test(say) && /March 1904/.test(say));
    // The figures are those of the rest of the game
    const same = await d.run(async () => {
      const { TABS } = await import('/experiments/prototype/page/figures/read.mjs'),
        { facts } = await import('/experiments/prototype/page/start/facts.mjs'),
        sim = await import('/experiments/prototype/sim/index.mjs'),
        w = game.world,
        f = facts(w),
        shown = Object.fromEntries(
          [...document.querySelectorAll('.st-places tbody tr')].map(r => [r.dataset.at, r.cells[3].textContent]),
        ),
        hands = Object.fromEntries(
          [...document.querySelectorAll('.st-employers tbody tr')].map(r => [
            r.cells[0].textContent,
            r.cells[3].textContent,
          ]),
        ),
        T = Object.keys(w.places).map(id => [id, TABS.work(w, id)]),
        mill = T.flatMap(([, t]) => t.bars.rows).find(r => r.id === 'pallister'),
        all = T.flatMap(([, t]) => t.bars.rows).reduce((a, r) => a + r.v, 0),
        // A month of its own, in a copy: nobody has done anything in it
        c = JSON.parse(JSON.stringify(w));
      sim.month(c, {});
      const g = facts(c).money;
      return {
        places: T.every(([id, t]) => shown[id] === t.figures[0].value),
        mill: [hands[mill.name], mill.value],
        all: [f.employers.reduce((a, e) => a + e.hands, 0), all],
        money: [f.money.got, g.got, f.money.gave, g.gave].map(v => Math.round(v * 10) / 10),
        closed: [f.money.closed, g.closed],
        goods: Object.keys({ ...w.econ.sent, ...w.econ.brought }).length === f.goods.rows.length,
      };
    });
    ok('out of work as on each town’s own sheet', same.places, same);
    ok('hands as on each town’s own sheet', same.mill[0] === same.mill[1] && same.all[0] === same.all[1], same);
    ok(
      'what comes in and goes out a month is what the first month brings, to a pound or two',
      Math.abs(same.money[0] - same.money[1]) < 2 && Math.abs(same.money[2] - same.money[3]) < 2 && !same.closed[0],
      same.money,
    );
    ok('every good that crosses the edge of the region is on the chart', same.goods);
    // All of it in sight: nothing under the edge, nothing to scroll for
    const inSight = () =>
        d.run(() => {
          const out = [];
          for (const e of document.querySelectorAll(
            '#start :is(.st-begin, .signline, .st-start, .st-trials, .st-sheets > *, .st-head, .st-state > *)',
          )) {
            const b = e.getBoundingClientRect();
            if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
              out.push(`${e.className} ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`);
          }
          for (const e of document.querySelectorAll('#start .st-sheets'))
            if (e.parentNode.matches('.long')) out.push('there is more in it than fits');
          // Nothing written runs over the edge of its paper
          for (const e of document.querySelectorAll('#start .st-sheets section'))
            for (const q of e.querySelectorAll('h3, h4, td, th, dt, dd, span, p')) {
              const [a, b] = [e, q].map(e => e.getBoundingClientRect());
              if (
                b.width &&
                (b.right > a.right + 1 || q.scrollWidth > q.clientWidth + 1) &&
                !q.closest('.portrait, .st-field') &&
                getComputedStyle(q).display !== 'inline'
              )
                out.push(`${e.className}: ${q.textContent.slice(0, 30)} runs over`);
            }
          const s = document.querySelector('#start .signline').getBoundingClientRect();
          if (!document.elementFromPoint(s.left + s.width / 2, s.top + s.height / 2)?.closest('[data-begin]'))
            out.push('something lies over Begin');
          return out;
        }),
      resize = async (width, height) => {
        await d.ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        await d.until((w, h) => innerWidth === w && innerHeight === h, 5000, width, height);
        await nap(250);
        await calm();
      },
      seen = async what => {
        const out = await inSight();
        ok(`${what}: all of it in sight, and Begin`, !out.length, out);
      };
    await seen('the region at 1280 x 720');
    await press('#start [data-tab=staff]');
    await calm();
    await d.shot('start-1-staff');
    await seen('the Administration at 1280 x 720');
    ok(
      'its heads are there, each with a face',
      await d.run(
        () =>
          document.querySelectorAll('#start .st-head').length === Object.keys(game.world.departments.of).length &&
          [...document.querySelectorAll('#start .st-head .portrait')].every(e => e.classList.contains('there')),
      ),
    );
    await press('#start [data-who=finance]');
    await calm();
    await d.shot('start-1-file');
    ok(
      'a personnel file opens, traits apart from history',
      await d.run(() => {
        const e = document.querySelector('.st-over .dossier');
        return !!e?.querySelector('.traits') && !!e.querySelector('.life') && !e.querySelector('.life .traits');
      }),
    );
    await d.key('Escape');
    ok('and Escape puts it away', await d.run(() => !document.querySelector('.st-over') && !game.ready));
    await resize(1920, 1080);
    await d.shot('start-1-large');
    await seen('both folders at 1920 x 1080');
    ok('side by side', await d.run(() => document.querySelectorAll('#start .st-folder').length === 2));
    await resize(1280, 720);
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
    // Several starts. The list is made up here: one that the server is still making when it is asked for, one that
    // can't be made, and one for testing
    const asked = {},
      b64 = s => Buffer.from(s).toString('base64'),
      REGIONS = [
        { id: '1904', name: 'The Marrable Country', say: 'As it is.', region: 'marrable' },
        { id: '1904-hard', name: 'Hard times', say: 'More is owed here.', region: 'slow' },
        { id: 'none', name: 'Not to be had', say: 'This one fails.', region: 'none' },
        { id: 'try', name: 'For a trial', say: 'Not for play.', region: 'try', test: true },
      ],
      world = await (await fetch(t.url + 'world')).text();
    d.on('Fetch.requestPaused', ({ requestId, request }) => {
      const k = new URL(request.url).searchParams.get('region'),
        give = (responseCode, text, type = 'text/plain') =>
          d.ask('Fetch.fulfillRequest', {
            ...{ requestId, responseCode, body: b64(text) },
            responseHeaders: [{ name: 'content-type', value: type }],
          });
      if (/regions\.mjs/.test(request.url))
        give(
          200,
          `export const REGIONS = ${JSON.stringify(REGIONS)}, list = () => {}, ask = r => (r ? '?region=' + r : '');`,
          'text/javascript',
        );
      else if (k === 'none') give(500, 'There is no ground for it');
      else if ((asked[k] = (asked[k] ?? 0) + 1) < 3) give(503, 'Laying out the roads');
      else give(200, world, 'application/json');
    });
    await d.ask('Fetch.enable', { patterns: [{ urlPattern: '*/regions.mjs*' }, { urlPattern: '*/world\\?*' }] });
    await leave();
    await d.until(() => document.querySelector('#start [data-open="0"]'), 60000);
    ok(
      'with a saved game, going on with it is the first thing',
      await d.run(() => document.activeElement?.dataset.open === '0'),
    );
    await calm();
    await press('#start [data-new]');
    await calm();
    await d.shot('start-7-starts');
    await seen('four starts');
    ok(
      'those for testing stand apart',
      await d.run(
        () =>
          document.querySelectorAll('.st-start').length === 3 &&
          !!document.querySelector('.st-trials [data-region="3"]'),
      ),
    );
    await press('#start [data-region="1"]');
    await d.until(() => /Laying out the roads/.test(document.querySelector('.st-begin').textContent), 10000);
    ok(
      'while a region is being made it says so, and can’t be begun yet',
      await d.run(() => document.querySelector('#start [data-begin]').disabled),
    );
    await d.until(() => /£40,000/.test(document.querySelector('.st-begin').textContent), 30000);
    await calm();
    ok('then it is shown', /£7,000/.test(await words()) && /Hard times/.test(await words()));
    await press('#start [data-region="2"]');
    await d.until(() => /There is no ground for it/.test(document.body.innerText), 10000);
    ok(
      'one that can’t be made says why, and the one before stays',
      await d.run(
        () =>
          game.world.parties.administration.cash === 7000 && !document.querySelector('#start [data-begin]').disabled,
      ),
    );
    await calm();
    await press('#start [data-begin]');
    await d.until(() => game.ready, 20000);
    ok(
      'and the one that was chosen begins',
      await d.run(() => game.world.t === 0 && game.world.parties.administration.cash === 7000),
    );
    await d.ask('Fetch.disable');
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
