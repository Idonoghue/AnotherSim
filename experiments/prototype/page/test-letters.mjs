// Letters from opening to filing, March 1904 to January 1905: where they lie, the pause and its return, a press beside
// the
// papers, unsent changes, a letter that lapses, and the file. The newspaper itself is in test-news.mjs.
// node tools/test.mjs letters, or node test-letters.mjs [pictures]
import { alone } from '../tools/test/kit.mjs';
const pics = process.argv.includes('pictures');

export const test = {
  page: 'at=holm',
  flat: true,
  async run(t) {
    const { d, ok, calm, nap } = t,
      shot = n => (pics ? d.shot('letters-' + n) : null);
    // A month as the page makes it, but at once
    const to = t =>
      d.run(async t => {
        const sim = await import('../sim/index.mjs'),
          w = game.world;
        while (w.t < t) {
          sim.month(w, { due: game.due });
          game.desk.changed(true);
        }
      }, t);
    const mid = q =>
        d.run(q => {
          const e = document.querySelector(q);
          if (!e) return null;
          const b = e.getBoundingClientRect();
          return [b.x + b.width / 2, b.y + b.height / 2];
        }, q),
      press = async q => {
        const p = await mid(q);
        if (!p) throw Error('nothing to press: ' + q);
        await d.click(...p);
        await calm();
      },
      speed = () => d.run(() => game.speed),
      open = () =>
        d.run(
          () =>
            !document.querySelector('#offers').hidden &&
            !!document.querySelector('#offers .epistle, #offers .contract'),
        );
    // What wants an answer lies beside the newspaper
    const stack = () =>
        d.run(() => {
          game.news.open();
          return {
            letters: [...document.querySelectorAll('#press .ask.post')].map(e => e.innerText.replace(/\s+/g, ' ')),
          };
        }),
      away = () => d.run(() => game.news.away()),
      first = async () => {
        await stack();
        await calm();
        await press('#press .ask.post button');
        await calm();
      },
      letter = id =>
        d.run(id => {
          const l = game.world.trade.letters.find(l => l.id === id);
          return l && { state: l.state, read: l.read ?? null, draft: !!l.desk?.draft, ended: l.ended };
        }, id),
      key = n => d.key(String(n), { code: 'Digit' + n }),
      tools = () =>
        d.run(() => ['#rack', '#garside'].map(q => getComputedStyle(document.querySelector(q)).visibility).join());
    // Bare country beside the papers, where a building or a plot would be chosen if the press went through
    const beside = () =>
      d.run(() => {
        for (const [x, y] of [
          [60, 300],
          [40, 200],
          [90, 380],
          [1240, 300],
          [1200, 200],
        ]) {
          const e = document.elementFromPoint(x, y);
          if (e?.closest('#stage')) return [x, y];
        }
        return null;
      });
    ok(
      'no blue pencil, and no stamps over the open town',
      !(await d.run(() => document.querySelector('#blue'))) && (await tools()) === 'hidden,hidden',
      await tools(),
    );

    // New
    await to(2);
    await calm();
    let s = await stack();
    await shot('new');
    ok(
      'a letter that has come is new, and says by when',
      /Ockenden.*Answer by July/.test(s.letters[0]) && s.letters.every(t => /New/.test(t) && /Answer by/.test(t)),
      JSON.stringify(s),
    );
    await away();

    // Time stops and goes on
    await key(1);
    await d.until(() => game.part > 0, 20000);
    const part = await d.run(() => game.part);
    ok('time runs', (await speed()) === 1 && part > 0);
    await first();
    ok('pressed in the paper while time runs, the letter opens', await open());
    ok('opening it stops time', (await speed()) === 0);
    ok('the stamps and Garside come with it', (await tools()) === 'visible,visible', await tools());
    await shot('open');
    const p0 = await d.run(() => game.part);
    await nap(300);
    ok('and time stands', p0 === (await d.run(() => game.part)));
    await d.key('Escape');
    await d.until(() => game.news.state === 'open', 5000);
    await calm();
    ok('closed, the paper is there again, and time still stands', (await speed()) === 0 && !(await open()));
    ok('and the stamps are gone', (await tools()) === 'hidden,hidden', await tools());
    s = await stack();
    await d.key('Escape');
    await calm();
    ok('the paper put away, time goes on as it went', (await speed()) === 1);
    await key(0);
    ok(
      'read, it is no longer new but still wants an answer',
      !/New/.test(s.letters[0]) && /New/.test(s.letters[1]) && /Answer by July/.test(s.letters[0]),
      s.letters[0],
    );
    await key(2);
    await first();
    await key(1);
    ok('a pace set while it lies open', (await speed()) === 1);
    await d.key('Escape');
    await calm();
    ok(
      'stays after it is closed, and the paper is done with',
      (await speed()) === 1 && !(await d.run(() => game.news.state)),
    );
    await key(0);
    await first();
    await d.key('Escape');
    await d.until(() => game.news.state === 'open', 5000);
    await d.key('Escape');
    await calm();
    ok('and what stood still stands still', (await speed()) === 0);
    await to(3);

    // Beside the papers
    await first();
    await d.run(() => document.querySelector('.draftpad').click());
    await calm();
    await d.run(() => {
      const g = document.querySelector('#offers .figure.open');
      g.dispatchEvent(
        new CustomEvent('altered', { bubbles: true, detail: { id: g.dataset.fig, v: +g.dataset.lo, done: true } }),
      );
    });
    await calm();
    const mine = await d.run(() => document.querySelector('#offers .contract .our')?.innerText);
    await d.key('Escape');
    await calm();
    await d.key('Escape');
    await calm();
    await d.until(() => game.news.state === 'open', 5000);
    await first();
    const again = await d.run(() => document.querySelector('#offers .contract .our')?.innerText);
    ok('what we had written and not sent is still there', mine && mine === again, `${mine} / ${again}`);
    await d.key('Escape');
    await calm();
    const q = await beside();
    ok('there is country beside the papers', q, JSON.stringify(q));
    await d.run(() => game.desk.select(null));
    await d.click(...q);
    await calm();
    ok('a press beside the papers closes them', !(await open()));
    ok('and chooses nothing', await d.run(() => game.sel === null && document.querySelector('#side').hidden));
    ok('and what we wrote is kept', (await letter('l1')).draft);

    // Lapsed
    await to(4);
    await calm();
    s = await stack();
    ok(
      'in July it has lapsed and left the stack',
      (await letter('l1')).state === 'lapsed' && !s.letters.some(t => /Ockenden/.test(t)),
      JSON.stringify(s.letters),
    );
    await d.run(() => game.desk.open('offers', 'l1'));
    await calm();
    await shot('lapsed');
    ok(
      'it says so on the letter and on the contract, with the date',
      (await d.run(
        () =>
          [...document.querySelectorAll('#offers .imprint')].filter(e =>
            /LAPSED, JUL 1904/i.test(e.getAttribute('aria-label')),
          ).length,
      )) === 2,
      await d.run(() =>
        [...document.querySelectorAll('#offers .imprint')].map(e => e.getAttribute('aria-label')).join(),
      ),
    );
    ok(
      'and nothing on it can be altered',
      (await d.run(
        () =>
          !document.querySelector(
            '#offers .figure.open, #offers [data-strikeout], #offers .draftpad, #offers .adds, #offers .estimates',
          ),
      )) && (await tools()) === 'hidden,hidden',
    );
    await d.key('Escape');
    await calm();

    // Answered
    await to(7);
    await calm();
    const id = await d.run(() => game.world.trade.letters.findLast(l => l.state === 'open').id);
    await stack();
    await d.run(id => document.querySelector(`#press [data-go="letter:${id}"]`).click(), id);
    await calm();
    await d.run(() => document.querySelector('#rack [data-act=decline]').focus());
    await d.key('Enter');
    await calm();
    await d.key('Enter');
    await calm();
    ok(
      'a letter declined lies beside the paper no more, and takes the stamps with it',
      (await letter(id)).state === 'declined' &&
        !(await open()) &&
        (await tools()) === 'hidden,hidden' &&
        !(await stack()).letters.length,
      JSON.stringify([await stack(), await tools()]),
    );
    await away();

    // The file, January 1905
    await to(10);
    await calm();
    await d.run(() => game.desk.open('offers'));
    await calm();
    await shot('file');
    const file = () => d.run(() => document.querySelector('#offers .register').innerText.replace(/\s+/g, ' '));
    let f = await file();
    ok(
      'the file holds the lapsed and the declined',
      /Ockenden asks for help with losses Lapsed July 1904/.test(f) &&
        /Pallister asks for help with losses Declined/.test(f),
      f.slice(0, 420),
    );
    await d.run(() => document.querySelector('#offers [data-file=notices]').click());
    await calm();
    await shot('notices');
    f = await file();
    ok('and every newspaper, the last first', /January 1905.*December 1904.*November 1904/i.test(f), f.slice(0, 420));
    await d.run(() => document.querySelector('#offers [data-file=letters]').click());
    await calm();
    await d.run(() => document.querySelector('#offers table.filed [data-open=l1]').click());
    await calm();
    ok(
      'a letter opens again from it',
      (await open()) &&
        /LAPSED/i.test(
          await d.run(() => document.querySelector('#offers .imprint.closing')?.getAttribute('aria-label') || ''),
        ),
    );
    await d.key('Escape');
    ok(
      'a saved game keeps what was read',
      await d.run(() => {
        const w = JSON.parse(JSON.stringify(game.world));
        return w.trade.letters[0].read != null && w.econ.issues.some(q => q.read != null);
      }),
    );
    await t.replays();
    ok(
      'no problems',
      !(await d.run(() => game.problems)).length,
      JSON.stringify(await d.run(() => game.problems)).slice(0, 600),
    );
    const E = d.log.filter(s => /uncaught|error/i.test(s));
    ok('no errors on the page', !E.length, E.slice(0, 3).join(' | ').slice(0, 900));
  },
};
await alone(import.meta, test);
