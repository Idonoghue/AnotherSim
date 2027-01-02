// The newspaper, what wants an answer beside it, and telegrams: how they come at each pace, what they do to the clock,
// where a story leads and how one comes back from there, old issues, the keyboard, and that everything can be read in a
// small window and a large one.
//   node tools/test.mjs news      PICTURES=1 node page/test-news.mjs     pictures into out/news-*.png
import { alone } from '../tools/test/kit.mjs';

export const test = {
  page: 'at=holm',
  flat: true,
  w: 1280,
  h: 720,
  async run(t) {
    const { d, ok, calm } = t,
      N = f => d.run(f),
      speed = () => N(() => game.speed),
      state = () => N(() => game.news.state),
      key = (k, o) => d.key(k, o),
      pace = n => key(String(n), { code: 'Digit' + n }),
      // To the last day of the month, and over it at the pace that is set
      turn = async () => {
        const was = await N(() => ((game.part = 0.97), game.world.t));
        await d.until(t => game.world.t > t, 60000, was);
      },
      months = n =>
        d.run(async n => {
          const sim = await import('../sim/index.mjs');
          for (let i = 0; i < n; i++) sim.month(game.world, { due: game.due });
          game.part = 0;
          game.desk.changed(true);
        }, n),
      // To the month before the next issue: one turn more, and it is out
      before = () =>
        d.run(async () => {
          const sim = await import('../sim/index.mjs'),
            { next } = await import('../core/press.mjs'),
            w = game.world;
          for (const t = next(w); w.t < t - 1;) sim.month(w, { due: game.due });
          for (const x of w.econ.wires ?? []) x.read ??= 0; // none of them is what is asked here
          game.part = 0;
          game.desk.changed(true);
        }),
      text = q => d.run(q => document.querySelector(q)?.innerText.replace(/\s+/g, ' ') ?? '', q),
      shut = async () => {
        while (await state()) {
          await N(() => game.sel && game.desk.select(null));
          await key('Escape');
          await calm();
        }
      };
    await N(() => {
      localStorage.removeItem('anothersim.paper.opens');
      document.querySelector('#notice').hidden = true;
    });

    // ---- At Play it opens by itself on the first Monday, and the clock stands
    await pace(2);
    await turn();
    await d.until(() => game.news.state === 'open', 60000);
    await calm();
    const day = await N(() => [
      game.world.econ.issues.at(-1).day[2],
      document.querySelector('#date').textContent,
      game.speed,
    ]);
    ok('the first paper opens by itself on the first Monday', day[0] === 4 && /Mon/i.test(day[1]), JSON.stringify(day));
    ok('and time stands', day[2] === 0);
    ok(
      'it says what it is',
      /^The Marrable Advertiser/.test(await N(() => document.querySelector('#press').getAttribute('aria-label'))),
    );
    await d.shot('news-first');
    await key('Escape');
    await calm();
    ok('put away, time goes on as it went', (await speed()) === 2 && !(await state()));
    ok(
      'and it lies on the desk, folded',
      /The Marrable Advertiser April 1904/i.test(await text('#news')),
      await text('#news'),
    );
    await pace(0);
    ok(
      'of all this the record only knows that it was read',
      await N(async () => {
        const { list } = await import('../core/door.mjs');
        return list(game.world).commands.filter(c => c.act === 'read' && c.args.issue === 0).length === 1;
      }),
    );

    // ---- It comes once a quarter, and the months between go by without a stop
    await pace(2);
    for (let i = 0; i < 2; i++) await turn();
    await d.until(() => game.part > 0.4, 60000);
    ok(
      'May and June bring no issue, and nothing stops',
      (await speed()) === 2 && !(await state()) && (await N(() => game.world.econ.issues.length)) === 1,
      await text('#date'),
    );
    ok('the one on the desk is still that of April', /April 1904/.test(await text('#news')), await text('#news'));

    // ---- At Fast it only lands
    await pace(3);
    {
      await turn();
      await calm();
      // A telegram may come in any month, and does stop the clock. It isn't what is asked here
      for (let n = 0; n < 9 && (await state()) === 'wire'; n++) {
        await N(() => document.querySelector('#telegram [data-news=heard]').click());
        await calm();
      }
    }
    ok('at Fast nothing opens and nothing stops', (await speed()) === 3 && !(await state()));
    await pace(0);
    ok('the newest lies on top, and is new', /New/.test(await text('#news')), await text('#news'));
    // With much else going on more than one month may have gone by
    ok(
      'every issue is of January, April, July or October',
      await N(() => {
        const L = game.world.econ.issues;
        return L.length > 1 && L.every((q, i) => [0, 3, 6, 9].includes(q.day[1]) && (!i || q.t - L[i - 1].t === 3));
      }),
    );

    // ---- The setting on the paper
    await key('j', { code: 'KeyJ' });
    await calm();
    ok('J opens it', (await state()) === 'open');
    await N(() => document.querySelector('#press [data-news=auto]').click());
    await calm();
    ok(
      'the box on the paper is empty',
      (await N(() => document.querySelector('#press [data-news=auto]').getAttribute('aria-checked'))) === 'false',
    );
    await shut();
    await before();
    await pace(2);
    await turn();
    await d.until(() => game.part > 0.5, 60000);
    ok('then it does not open by itself', (await speed()) === 2 && !(await state()));
    await pace(0);
    await N(() => localStorage.removeItem('anothersim.paper.opens'));

    // ---- A hand that is busy isn't disturbed
    await before();
    await N(() => game.desk.open('build'));
    await pace(2);
    await turn();
    await d.until(() => game.part > 0.4, 60000);
    ok('it waits while somebody is building', !(await state()));
    await N(() => game.desk.close());
    await d.until(() => game.news.state === 'open', 60000);
    ok('and opens once they have done', true);
    await shut();
    await pace(0);

    // ---- Old issues
    await N(() => game.news.open());
    await calm();
    const no = () => N(() => document.querySelector('.dateline').innerText.match(/No\. (\d+)/)[1]);
    const last = await no();
    await key('ArrowLeft');
    await calm();
    ok('the arrow leafs back', +(await no()) === last - 1, await no());
    ok('beside an old one nothing waits for an answer', !(await N(() => document.querySelector('#press .ask'))));
    await key('ArrowRight');
    await calm();
    ok('and forward', (await no()) === last);
    await shut();
    await N(() => game.desk.open('offers'));
    await calm();
    await N(() => document.querySelector('#offers [data-file=notices]').click());
    await calm();
    await N(() => [...document.querySelectorAll('#offers [data-lead^=issue]')].at(-1).click());
    await calm();
    ok(
      'the file in the drawer of letters opens them as well',
      (await state()) === 'open' && +(await no()) < last,
      await no(),
    );
    await shut();

    // ---- What is told of a place leads there, and the paper lies beside it
    await months(21);
    const PLACES = '^(building|firm|plot|road|field|place|site|several)',
      // The last issue in which something is told of two places at least
      opened = () =>
        d.run(re => {
          for (const q of [...game.world.econ.issues].reverse()) {
            game.news.open(q.t);
            const B = [...document.querySelectorAll('#press .newspaper [data-go]')].filter(b =>
              new RegExp(re).test(b.dataset.go),
            );
            if (new Set(B.map(b => b.dataset.go)).size > 1) return B.length;
          }
          return 0;
        }, PLACES),
      // but: not what leads there
      press = but =>
        d.run(
          (but, re) => {
            const b = [...document.querySelectorAll('#press .newspaper [data-go]')].find(
              b => new RegExp(re).test(b.dataset.go) && b.dataset.go !== but,
            );
            b.scrollIntoView({ block: 'nearest' });
            const top = b.getBoundingClientRect().top;
            b.click();
            return { go: b.dataset.go, nth: b.dataset.nth, top };
          },
          but ?? '',
          PLACES,
        ),
      // Where the paper lies, and where the middle of what was marked is in the window
      lie = () =>
        N(async () => {
          const { place } = await import('./news/way.mjs'),
            { points } = await import('./cabinet/plans.mjs'),
            p = document.querySelector('#press .newspaper').getBoundingClientRect(),
            e = document.querySelector('#press .followed [data-go], #press .followed[data-go]'),
            P = e && place(game.world, e.dataset.go, e.dataset.plots?.split(',')),
            Q = (P?.marks ?? []).flatMap(m => points(game.world, m)).map(q => game.cam.toScreen(q[0], q[1])),
            mid = i => (Math.min(...Q.map(q => q[i])) + Math.max(...Q.map(q => q[i]))) / 2,
            side = document.querySelector('#side');
          return {
            ...{ left: p.left, right: p.right, top: p.top, scroll: document.querySelector('#press').scrollTop },
            ...{ nth: e?.dataset.nth, at: e?.getBoundingClientRect().top, x: mid(0), y: mid(1) },
            level:
              new Set(
                [...document.querySelectorAll('#press .col')].map(c =>
                  Math.round(c.firstElementChild.getBoundingClientRect().top),
                ),
              ).size === 1,
            ...{ details: !side.hidden, edge: side.hidden ? innerWidth : side.getBoundingClientRect().left },
          };
        }),
      still = () => d.until(() => !game.cam.glide, 30000);
    for (const [W, H] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      const wide = W > 1500;
      await d.ask('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
      await calm();
      const n = await opened();
      await calm();
      const first = await press();
      await still();
      await calm();
      const a = await lie();
      ok(
        `at ${W} a story leads to its place, and the paper stays open at the side`,
        n > 1 && (await state()) === 'beside' && a.left >= 0 && a.right < W * 0.45 && a.nth === first.nth,
        JSON.stringify({ n, first, a }),
      );
      ok('its columns begin at the same height', a.level);
      ok(
        'the place lies in the part left free',
        a.x > a.right && a.x < a.edge && a.y > 0 && a.y < H,
        JSON.stringify(a),
      );
      ok(
        wide ? 'its details lie at the right, for there is room' : 'its details wait, for there is no room',
        a.details === wide || /^several/.test(first.go),
      );
      ok('and time stands while one looks', (await speed()) === 0);
      const before = await lie(),
        next = await press(first.go);
      await still();
      await calm();
      const b = await lie();
      ok(
        'the next one leads on from there, and the paper does not stir',
        next.go !== first.go &&
          (await state()) === 'beside' &&
          b.nth === next.nth &&
          b.left === before.left &&
          b.right === before.right &&
          Math.abs(b.at - next.top) < 2 &&
          b.x > b.right &&
          b.x < b.edge,
        JSON.stringify({ next, b }),
      );
      if (wide) await d.shot('news-beside');
      if (!wide) {
        await d.run(() => {
          const p = Object.values(game.world.plots).find(p => p.building && p.gone == null);
          game.desk.select({ building: p.building });
        });
        await calm();
        ok('pressed on the map, something shows its details beside the paper', (await lie()).details);
      }
      await key('Escape');
      await calm();
      const e = await lie();
      ok('Esc puts the details away first', (await state()) === 'beside' && !e.details);
      await N(() => document.querySelector('#press [data-news=whole]').click());
      await calm();
      ok(
        'one press and it is the full page again, with that story on it',
        (await state()) === 'open' &&
          (await d.run(n => !!document.querySelector(`#press [data-nth="${n}"]`), next.nth)) &&
          (await N(() => game.cam.want.cover.join())) === '0,0',
      );
      await press();
      await calm();
      await key('j', { code: 'KeyJ' });
      await calm();
      ok('J does the same', (await state()) === 'open');
      await press();
      await calm();
      if (await N(() => !!game.sel)) await key('Escape');
      await key('Escape');
      await calm();
      ok(
        'and Esc puts it away from the side',
        !(await state()) && (await N(() => !game.about && game.cam.want.cover.join() === '0,0')),
      );
    }
    await d.ask('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await calm();

    // ---- A sheet of its own comes to lie on it there as well, and it is at the side again afterwards
    await opened();
    await calm();
    await press();
    await still();
    await N(() => game.desk.open('money'));
    await d.until(() => game.news.state === 'aside', 30000);
    await key('Escape');
    await d.until(() => game.news.state === 'beside', 30000);
    ok('the cash book put away, the paper is at the side again', true);
    await shut();

    // ---- What wants an answer
    const asks = () =>
      N(() => [...document.querySelectorAll('#press .ask')].map(e => e.innerText.replace(/\s+/g, ' ')));
    await d.run(async () => {
      const T = await import('./cabinet/test-trial.mjs');
      T.trial(game.world);
      for (const dept of ['staff', 'finance', 'works', 'planning'])
        (await import('../core/door.mjs')).act(game.world, 'leaveTo', { dept, set: 'ask' });
      T.lay(game.world);
      game.desk.changed(true);
    });
    await N(() => game.news.open());
    await calm();
    const L = await asks();
    ok(
      'every proposal lies there with its department, its head, its date',
      L.length >= 4 && L.every(s => /Answer by [A-Z]/.test(s)),
      L.join(' | '),
    );
    ok(
      'the soonest to lapse first',
      await N(async () => {
        const { asked } = await import('./news/answer.mjs'),
          U = asked(game.world)
            .filter(q => !q.again)
            .map(q => q.until);
        return U.length > 1 && U.every((u, i) => !i || u >= U[i - 1]);
      }),
    );
    ok(
      'with a picture of whoever asks',
      (await N(() => document.querySelectorAll('#press .ask .portrait').length)) >= 3,
    );
    await d.shot('news-answers');
    await d.run(() => game.world.departments.proposals.forEach(p => (p.t = game.world.econ.issues.at(-1).t + 1)));
    await N(() => game.news.update());
    ok('also what has come since the paper did', (await asks()).length === L.length);
    await N(() => document.querySelector('#press .ask.paper button').click());
    await calm();
    ok('pressed, its sheet opens', await N(() => !!document.querySelector('#side .minute')));
    await key('Escape');
    await d.until(() => game.news.state === 'open', 30000);
    await key('p', { code: 'KeyP' });
    await calm();
    ok(
      'P brings the next proposal from the paper as well',
      (await N(() => !!document.querySelector('#side .minute'))) && (await state()) === 'aside',
    );
    await key('Escape');
    await d.until(() => game.news.state === 'open', 30000);
    await pace(1);
    ok('whoever sets the clock going has done with the paper', (await speed()) === 1 && !(await state()));
    await pace(0);

    // ---- A telegram stops the clock, at Fast too. Two come on one day, and meanwhile the paper and the telegrams of
    // the
    // rules are left out, or one of those would stop it as well
    await N(() => {
      const due = game.due;
      let sent = false;
      game.due = Object.assign(x => due(x), {
        due,
        paper: x => {
          if (sent) return;
          sent = true;
          const f = Object.values(x.firms).find(f => f.way === 'linen mill'),
            wire = { t: x.t, from: 'Holm Weir', clock: '4.10 p.m.' };
          (x.econ.wires ??= []).push(
            {
              ...{ ...wire, kind: 'shut', firm: f.id },
              text: 'MESSRS PALLISTERS MILL HOLM WEIR SHUT 211 HANDS DISCHARGED',
            },
            { ...wire, kind: 'unpaid', from: 'The Offices', text: 'COULD NOT PAY ALL WAGES PLEASE INSTRUCT' },
          );
        },
      });
      game.part = 0.97;
    });
    await pace(3);
    await d.until(() => game.news.state === 'wire', 60000);
    await calm();
    ok(
      'a telegram stops the clock at Fast, and says that there is another',
      (await speed()) === 0 && /TELEGRAM.*PALLISTERS.*Next \(1\)/i.test(await text('#telegram')),
      await text('#telegram'),
    );
    await d.shot('news-wire');
    await N(() => document.querySelector('#telegram [data-news=led]').click());
    await calm();
    ok(
      'it leads to the works, and time still stands',
      (await N(() => game.sel?.firm)) === 'pallister' && (await speed()) === 0,
    );
    await N(() => document.querySelector('#side [data-do=shut]').click());
    await d.until(() => /INSTRUCT/.test(document.querySelector('#telegram').textContent), 30000);
    ok('back from there, the other one is handed in, and time still stands', (await speed()) === 0);
    await N(() => document.querySelector('#telegram [data-news=heard]').click());
    await d.until(() => game.speed === 3, 30000);
    ok('then time goes on as it went', !(await state()));
    await pace(0);
    ok('and both have been read', await N(() => game.world.econ.wires.slice(-2).every(x => x.read != null)));
    await N(() => (game.due = game.due.due));
    await shut();

    // ---- Nothing is cut off, in either window
    for (const [W, H] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      await d.ask('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
      await calm();
      const bad = await d.run(async () => {
        const out = [];
        for (const q of game.world.econ.issues) {
          game.news.open(q.t);
          for (let page = 0; page < 3; page++) {
            const box = document.querySelector('#press').getBoundingClientRect(),
              p = document.querySelector('.newspaper'),
              b = p.getBoundingClientRect();
            if (b.bottom > box.bottom + 1 || b.right > innerWidth)
              out.push(`${q.t}: under the edge by ${Math.round(b.bottom - box.bottom)}`);
            for (const e of p.querySelectorAll('article, h1, h3, td, li')) {
              const r = e.getBoundingClientRect(),
                c = e.closest('.col, .across, header')?.getBoundingClientRect();
              if (c && r.width && (r.right > c.right + 2 || r.left < c.left - 2))
                out.push(`${q.t}: ${e.innerText.slice(0, 40)} sticks out`);
            }
            const cols = [...p.querySelectorAll('.col')].map(
              c => c.lastElementChild?.getBoundingClientRect().bottom ?? 0,
            );
            if (Math.max(...cols) > p.querySelector('footer').getBoundingClientRect().top + 2)
              out.push(`${q.t}: runs into the foot`);
            const turn = p.querySelector('.turn');
            if (turn.hidden || turn.textContent !== 'Turn over') break;
            turn.click();
          }
          const f = parseFloat(getComputedStyle(document.querySelector('.newspaper')).fontSize);
          if (f < 13) out.push(`print of ${f} px`);
        }
        return out;
      });
      ok(
        `every issue can be read whole at ${await N(() => innerWidth + ' x ' + innerHeight)}`,
        !bad.length,
        bad.slice(0, 6).join('; '),
      );
      await shut();
    }
    await t.noProblems();
  },
};
await alone(import.meta, test);
