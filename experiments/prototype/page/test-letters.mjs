// Letters and notices from opening to filing, March 1904 to January 1905: the three states, the pause and its return, a
// press beside the papers, unsent changes, a letter that lapses, the file, and a notice that leads to what it is about.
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
          sim.month(w, {
            due: w => {
              for (const e of game.due(w) || [])
                w.econ.news.push({
                  t: e.t,
                  text: e.text,
                  ...(e.letter ? { letter: e.letter } : {}),
                  ...(e.bargain ? { bargain: e.bargain } : {}),
                });
            },
          });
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
    const stack = () =>
        d.run(() => ({
          letters: [...document.querySelectorAll('#news .want')].map(e => e.innerText.replace(/\s+/g, ' ')),
          notices: [...document.querySelectorAll('#news .cuttings li')].map(e => e.innerText.replace(/\s+/g, ' ')),
        })),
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
    ok('a notice is new', s.notices.length > 0 && s.notices.every(t => /New/.test(t)));

    // Time stops and goes on
    await key(1);
    await d.until(() => game.part > 0, 20000);
    const part = await d.run(() => game.part);
    ok('time runs', (await speed()) === 1 && part > 0);
    await press('#news .want button');
    await calm();
    ok('pressed while time runs, the letter opens', await open());
    ok('opening it stops time', (await speed()) === 0);
    ok('the stamps and Garside come with it', (await tools()) === 'visible,visible', await tools());
    await shot('open');
    const p0 = await d.run(() => game.part);
    await nap(300);
    ok('and time stands', p0 === (await d.run(() => game.part)));
    await d.key('Escape');
    await calm();
    ok('closed, time goes on as it went', (await speed()) === 1 && !(await open()));
    ok('and the stamps are gone', (await tools()) === 'hidden,hidden', await tools());
    await key(0);
    s = await stack();
    ok(
      'read, it is no longer new but still wants an answer',
      !/New/.test(s.letters[0]) && /New/.test(s.letters[1]) && /Answer by July/.test(s.letters[0]),
      s.letters[0],
    );
    await key(2);
    await press('#news .want button');
    await key(1);
    ok('a pace set while it lies open', (await speed()) === 1);
    await d.key('Escape');
    await calm();
    ok('stays after it is closed', (await speed()) === 1);
    await key(0);
    await press('#news .want button');
    await d.key('Escape');
    await calm();
    ok('and what stood still stands still', (await speed()) === 0);
    {
      const q = await mid('#news .want button');
      await d.ask('Input.dispatchMouseEvent', { type: 'mouseMoved', x: q[0], y: q[1], button: 'none' });
      await d.ask('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: q[0],
        y: q[1],
        button: 'left',
        buttons: 1,
        clickCount: 1,
      });
      await to(3);
      await d.ask('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: q[0],
        y: q[1],
        button: 'left',
        clickCount: 1,
      });
      await calm();
      ok('a month that turns under the finger does not lose the letter', await open());
      await d.key('Escape');
      await calm();
    }

    // Beside the papers
    await press('#news .want button');
    await calm();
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
    await press('#news .want button');
    await calm();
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

    // The notice of five houses
    await to(6);
    await calm();
    s = await stack();
    await d.run(() => {
      const b = document.querySelector('#news .cuttings li:last-child [data-go]');
      if (!b || !/To be Sold/.test(b.innerText)) document.querySelector('#news .clip')?.click();
    });
    await calm();
    const lead = await d.run(() => {
      const b = [...document.querySelectorAll('#news .cuttings li')]
        .find(e => /To be Sold/.test(e.innerText))
        ?.querySelector('[data-go]');
      if (b) b.dataset.here = 1;
      return b?.dataset.go;
    });
    await press('#news [data-here]');
    await calm();
    const at = await d.run(() => {
      const b = game.world.buildings[game.sel?.building];
      return (
        b && {
          homes: b.homes,
          place: b.place,
          firm: b.firm ?? null,
          sale: game.world.econ.forSale.some(s => s.building === b.id),
        }
      );
    });
    await shot('for-sale');
    ok(
      'the notice of five houses leads to the five houses',
      at?.homes === 5 && at.place === 'holm' && !at.firm && at.sale,
      lead + ' ' + JSON.stringify(at),
    );
    ok(
      'and once pressed it has left the stack',
      !(await stack()).notices.some(t => /To be Sold/.test(t)),
      JSON.stringify((await stack()).notices),
    );
    await d.key('Escape');

    // Answered
    await to(7);
    await calm();
    const id = await d.run(() => game.world.trade.letters.findLast(l => l.state === 'open').id);
    await d.run(id => document.querySelector(`#news [data-go="letter:${id}"]`).click(), id);
    await calm();
    await d.run(() => document.querySelector('#rack [data-act=decline]').focus());
    await d.key('Enter');
    await calm();
    await d.key('Enter');
    await calm();
    ok(
      'a letter declined leaves the stack, and takes the stamps with it',
      (await letter(id)).state === 'declined' &&
        !(await open()) &&
        // What a department lays before us lies in the same stack, and stays there
        !(await stack()).letters.some(t => !/^(Chief of Staff|Finance|Economic Planning|Works) /.test(t)) &&
        (await tools()) === 'hidden,hidden',
      JSON.stringify([await stack(), await tools()]),
    );

    // Read, without a press
    {
      await d.run(() => {
        if (document.querySelector('#news .clip[aria-expanded=true]')) document.querySelector('#news .clip').click();
      });
      await calm();
      const top = await d.run(() => document.querySelector('#news .cuttings li:last-child')?.innerText);
      if (top) {
        await d.move(700, 300);
        await d.run(() => T.ticks(400, 24)); // looked at for ten seconds
        ok(
          'a notice that has been read stays while time stands',
          await d.run(t => document.querySelector('#news .cuttings li:last-child')?.innerText === t, top),
        );
        await to(8);
        await calm();
        ok(
          'and goes to the file when the month turns',
          !(await d.run(t => [...document.querySelectorAll('#news .cuttings li')].some(e => e.innerText === t), top)),
          top.replace(/\s+/g, ' ').slice(0, 60),
        );
      } else ok('there was a notice to read', false);
    }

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
    ok('and the notices that were read', /To be Sold/.test(f));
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
    await to(11);
    await calm();
    await d.run(() => {
      const b = [...document.querySelectorAll('#news .cuttings li')].find(e => /repair of houses/.test(e.innerText));
      if (!b) document.querySelector('#news .clip').click();
    });
    await calm();
    await shot('spread');
    await d.run(() =>
      [...document.querySelectorAll('#news .cuttings li')]
        .find(e => /repair of houses/.test(e.innerText))
        .querySelector('button')
        .click(),
    );
    await calm();
    await shot('several');
    {
      const q = await d.run(() => [game.about?.length, game.sel, document.querySelector('#notice').textContent]);
      ok(
        'a notice about several houses says so and marks them',
        q[0] === 4 && !q[1] && /Four places in Holm Weir/.test(q[2]),
        JSON.stringify(q),
      );
    }
    ok(
      'a saved game keeps what was read',
      await d.run(() => {
        const w = JSON.parse(JSON.stringify(game.world));
        return w.trade.letters[0].read != null && w.econ.cuttings.some(c => c.read != null);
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
