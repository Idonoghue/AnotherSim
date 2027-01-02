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
      text = q => d.run(q => document.querySelector(q)?.innerText.replace(/\s+/g, ' ') ?? '', q),
      shut = async () => {
        while (await state()) {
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

    // ---- At Fast it only lands
    await pace(3);
    for (let i = 0; i < 2; i++) {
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
    ok('none is lost', (await N(() => game.world.econ.issues.filter(q => q.read == null).length)) >= 2);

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
    await pace(2);
    await turn();
    await d.until(() => game.part > 0.5, 60000);
    ok('then it does not open by itself', (await speed()) === 2 && !(await state()));
    await pace(0);
    await N(() => localStorage.removeItem('anothersim.paper.opens'));

    // ---- A hand that is busy isn't disturbed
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

    // ---- Where a story leads, and back
    await months(8);
    // The last issue in which something is told of a house, a works, a road
    const lead = await N(() => {
      for (const q of [...game.world.econ.issues].reverse()) {
        game.news.open(q.t);
        const b = [...document.querySelectorAll('#press .newspaper [data-go]')].find(b =>
          /^(building|firm|plot|road|field)/.test(b.dataset.go),
        );
        if (b) return b.dataset.go;
      }
      return '';
    });
    await calm();
    await d.run(go => document.querySelector(`#press .newspaper [data-go="${go}"]`).click(), lead);
    ok('a story leads to what it is about', lead && (await N(() => !!game.sel)) && (await state()) === 'aside', lead);
    ok('and time stands while one looks', (await speed()) === 0);
    await calm();
    await N(() => document.querySelector('#side [data-do=shut]').click());
    await d.until(() => game.news.state === 'open', 30000);
    ok('its sheet put away, the paper is there again', true);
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
          U = asked(game.world, game.world.t)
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

    // ---- A telegram stops the clock, at Fast too
    await pace(3);
    await N(() => {
      const w = game.world,
        due = game.due;
      // As if the news of a works had come that night
      game.due = Object.assign(x => due(x), {
        paper: x => {
          due.paper(x);
          const f = Object.values(x.firms).find(f => f.way === 'linen mill');
          (x.econ.wires ??= []).push({
            t: x.t,
            kind: 'shut',
            text: 'MESSRS PALLISTERS MILL HOLM WEIR SHUT 211 HANDS DISCHARGED',
            from: 'Holm Weir',
            clock: '4.10 p.m.',
            firm: f.id,
          });
          game.due = due;
        },
      });
      game.part = 0.97;
      return w.t;
    });
    await d.until(() => game.news.state === 'wire', 60000);
    await calm();
    ok(
      'a telegram stops the clock at Fast',
      (await speed()) === 0 && /TELEGRAM/i.test(await text('#telegram')),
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
    await d.until(() => game.speed === 3, 30000);
    ok('then time goes on as it went', true);
    await pace(0);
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
              if (c && (r.right > c.right + 2 || r.left < c.left - 2))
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
