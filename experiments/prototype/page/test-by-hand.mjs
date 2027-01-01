// What departments brought and a player can do by hand: bonds, a loan settled anew, the limits on a loan sheet, the
// forecast on the chart of money, a firm from Outside from the invitation to the signature, a job given up, a road laid
// afresh, and estimates that may be out.   node tools/test.mjs by-hand
import { alone } from '../tools/test/kit.mjs';

export const test = {
  page: 'at=holm',
  flat: true,
  async run(t) {
    const { d, ok, calm } = t,
      press = async q => {
        const p = await d.run(q => {
          const e = [...document.querySelectorAll(q)].find(e => e.getClientRects().length);
          if (!e) return null;
          e.scrollIntoView({ block: 'nearest' });
          const b = e.getBoundingClientRect();
          return [b.x + b.width / 2, b.y + b.height / 2];
        }, q);
        if (!p) throw Error('nothing to press: ' + q);
        await d.click(...p);
        await calm();
      },
      text = q => d.run(q => document.querySelector(q)?.textContent.replace(/\s+/g, ' ').trim() ?? '', q),
      slide = async (key, v) => {
        await d.run(
          (key, v) => {
            const r = document.querySelector(`#side [data-field="${key}"]`);
            r.value = v;
            for (const k of ['input', 'change']) r.dispatchEvent(new Event(k, { bubbles: true }));
          },
          key,
          v,
        );
        await calm();
      },
      E = f => d.run(`(${f})(game.world.econ, game.world)`),
      act = (name, args) =>
        d.run(
          async (name, args) => {
            const r = (await import('../core/door.mjs')).act(game.world, name, args);
            game.desk.changed(true);
            return r;
          },
          name,
          args,
        ),
      months = n =>
        d.run(async n => {
          const sim = await import('../sim/index.mjs');
          for (let i = 0; i < n; i++) sim.month(game.world, { due: game.due });
          game.desk.changed(true);
        }, n);
    await d.run(async () => {
      const { act } = await import('../core/door.mjs');
      for (const dept in game.world.departments.of) act(game.world, 'leaveTo', { dept, set: 'hand' });
    });

    // ---- Money
    await d.run(() => game.desk.open('money'));
    await calm();
    await press('#side [data-press=outside]');
    const made = await d.run(() =>
        [...document.querySelectorAll('.loan .dear span b')].reduce(
          (s, b) => s + parseFloat(b.textContent.replace('−', '-')),
          0,
        ),
      ),
      rate = parseFloat(await text('.loan .dear p > b'));
    ok('a loan says what its interest is made of', Math.abs(made - rate) < 0.16, `${made}, ${rate}`);
    await press('#side [data-press=no]');
    await press('#side [data-press=bond]');
    ok(
      'bonds say what falls due at the end, and when',
      /£5,000 in March 1919/.test(await text('.loan .dues')),
      await text('.loan'),
    );
    await slide('amount', 40000);
    ok(
      'too much: how much could be had, and who could move that',
      /No more than £/.test(await text('.loan')) &&
        /clerk/.test(await text('.loan')) &&
        (await d.run(() => document.querySelector('#side .signline').disabled)),
      await text('.loan'),
    );
    await slide('amount', 3000);
    await slide('months', 36);
    await press('#side .signline');
    await d.until(() => game.world.econ.loans.some(l => l.due), 8000);
    await calm();
    ok(
      'issued, they are one line in the book, and can’t be repaid before the day',
      await d.run(() => {
        const L = [...document.querySelectorAll('.loans tbody tr')].filter(r => /Bonds/.test(r.textContent));
        return L.length === 1 && /£3,000/.test(L[0].textContent) && !L[0].querySelector('button');
      }),
      await text('.loans'),
    );
    // As if money had been dear when it was lent
    await d.run(() => (game.world.econ.loans.find(l => l.to === 'administration' && !l.due).rate = 7));
    await press('#side [data-anew]');
    ok(
      'settled anew: how it is now beside how it would be',
      /Now7 per cent.*Then\d/.test(await text('.loan .dues')) && /Solicitors £/.test(await text('.loan')),
      await text('#side [data-terms]'),
    );
    await press('#side .signline');
    await d.until(() => game.world.econ.loans.find(l => l.to === 'administration' && !l.due).rate < 7, 8000);
    await d.run(() => game.desk.close());
    await months(26);
    await d.run(() => game.desk.open('money'));
    await calm();
    await press('#side [data-face=hand]');
    const F = await d.run(async () => {
      const o = (await import('./cabinet/ahead.mjs')).outlook(game.world),
        f = game.world.departments.of.finance.notes.forecast;
      return {
        past: o.past.at(-1),
        first: o.ahead[0],
        said: o.said,
        dates: o.dates,
        t: game.world.t,
        f: f.rows.at(-1).cash,
        last: o.ahead.at(-1),
        chart: !!document.querySelector('.plate .pf-at'),
      };
    });
    ok(
      'the chart goes on into the years ahead, as Finance has it',
      F.chart && F.first.t > F.past.t && F.last.mid === F.f[1] && F.last.lo === F.f[0],
      JSON.stringify(F.last),
    );
    ok(
      'what was foreseen stands beside what came',
      F.said.length > 0 && F.said.every(q => q.lo <= q.hi && q.v != null),
      JSON.stringify(F.said),
    );
    await d.run(() => document.querySelector('.plate').focus());
    await d.key('End');
    ok(
      'read month by month, by the arrows as well',
      /Likeliest £/.test(await text('#side .read')),
      await text('#side .read'),
    );
    await d.run(() => game.desk.close());

    // ---- A full month in the cash book: whatever can be pressed can be reached
    const covered = () =>
      d.run(() => {
        const edge = document.querySelector('#rail').getBoundingClientRect().top;
        return [...document.querySelectorAll('.book button, .book input')]
          .filter(b => {
            const r = b.getBoundingClientRect(),
              e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            // The sheet that is asked on lies over the chart's own switch, and is meant to
            return r.width && !b.closest('.faces') && (r.bottom > edge || !(b.contains(e) || e?.contains(b)));
          })
          .map(b => b.getAttribute('aria-label') || b.textContent.trim() || b.dataset.field);
      });
    const flows = await d.run(() => {
      const E = game.world.econ,
        was = JSON.stringify([E.flows, E.loans]),
        l = E.loans.find(l => l.to === 'administration');
      for (let i = 0; i < 9; i++) {
        E.flows[`administration>outside>matter ${i}`] = 20 + i * 7;
        E.flows[`outside>administration>gain ${i}`] = 15 + i * 5;
        if (i < 5) E.loans.push({ ...l, id: 'x' + i, left: 900, each: 5 });
      }
      game.desk.changed(true);
      game.desk.open('money');
      return was;
    });
    await calm();
    const T = await d.run(() => {
      const n = s => +s.replace(/[^\d]/g, ''),
        L = [...document.querySelectorAll('.page.r table')].slice(0, 2);
      return L.map(t => {
        const R = [...t.querySelectorAll('tr')].map(r => [r.cells[0].textContent, n(r.cells[1].textContent), r.title]);
        return { sum: R.slice(0, -1).reduce((s, r) => s + r[1], 0), total: R.at(-1)[1], other: R.at(-2) };
      });
    });
    ok(
      'the smallest entries stand together as Other, and the sums are the same',
      T.every(q => Math.abs(q.sum - q.total) <= 4) && T.some(q => q.other[0] === 'Other' && /£/.test(q.other[2])),
      JSON.stringify(T),
    );
    ok(
      'a full month and eight loans: nothing that can be pressed is covered',
      !(await covered()).length,
      await covered(),
    );
    for (const q of ['outside', 'bond', 'rates', 'roads', 'dues']) {
      await d.run(q => game.desk.press({ dataset: { press: q } }), q);
      await calm();
      ok(`nor while it asks: ${q}`, !(await covered()).length, await covered());
    }
    await press('#side [data-press=no]');
    await press('#side .stand [data-press=rates]');
    ok('a figure is set from its own line', (await d.run(() => game.desk.q?.act)) === 'rates');
    await d.run(was => {
      [game.world.econ.flows, game.world.econ.loans] = JSON.parse(was);
      game.desk.close();
    }, flows);

    // ---- A firm from Outside
    await d.run(() => {
      game.desk.open('build');
      game.desk.press({ dataset: { tab: 'works' } });
    });
    await calm();
    await press('#side [data-way="boot works"]');
    await d.run(() => (document.querySelector('#side').scrollTop = 0));
    await press('#side [data-invite=marrable]');
    await press('#side .signline');
    await d.until(() => !!game.world.econ.asked, 8000);
    ok('invited by hand', (await E(E => E.asked[0].way)) === 'boot works');
    await d.run(() => game.desk.close());
    for (let i = 0; i < 12 && !(await E(E => E.callers?.length)); i++) {
      if (!(await E(E => E.asked?.length))) await act('invite', { way: 'boot works', place: 'marrable' });
      await months(1);
    }
    // So that they want more than they say at first: what they would come for is theirs to know
    await d.run(() => (game.world.econ.callers[0].least = 1e6));
    await calm();
    await d.run(() => document.querySelector('#clock [data-speed="1"]').click());
    await d.run(() => game.news.open());
    await calm();
    await press('#press [data-go^=caller]');
    ok(
      'their letter opens from beside the paper, and time stands still',
      (await d.run(() => !!document.querySelector('.caller .epistle') && game.speed)) === 0,
    );
    ok(
      'what they would really come for is nowhere on it',
      !/1,000,000|1000000|least/.test(await d.run(() => document.querySelector('#side').innerHTML)),
    );
    const stamp = word =>
      d.run(word => document.querySelector(`#rack [data-act=${word}]`).getAttribute('aria-disabled') === 'false', word);
    ok(
      'unaltered it can be agreed to or declined',
      (await stamp('agree')) && (await stamp('decline')) && !(await stamp('terms')),
    );
    await d.run(() => document.querySelector('.figure[data-fig=years]').focus());
    await d.key('ArrowLeft');
    await calm();
    ok(
      'altered in pencil, our terms can be sent',
      (await stamp('terms')) && !(await stamp('agree')) && !!(await text('.caller .figure .our')),
    );
    const down = async word => {
      await d.run(word => document.querySelector(`#rack [data-act=${word}]`).focus(), word);
      await d.key('Enter');
      await d.nap(250);
      await d.key('Enter');
    };
    await down('terms');
    await d.until(() => game.world.econ.callers?.[0]?.tries === 1, 15000);
    await d.until(() => !!document.querySelector('.caller .answer'), 15000);
    await calm();
    ok(
      'they want more, and two offers are left',
      /Two offers left/.test(await text('.caller .standing')) && /more/.test(await text('.caller .answer')),
      await text('.caller .answer'),
    );
    await d.run(() => (game.world.econ.callers[0].least = 0));
    const firms = await d.run(() => Object.keys(game.world.firms).length);
    await down('terms');
    await d.until(() => !game.world.econ.callers, 15000);
    await d.until(() => document.querySelector('#side').hidden, 15000);
    await calm();
    ok(
      'agreed, the firm comes, and the sheets and stamps go',
      (await d.run(() => Object.keys(game.world.firms).length)) === firms + 1 &&
        (await d.run(() => !document.querySelector('#rack.ready'))),
    );
    await d.run(() => document.querySelector('#clock [data-speed="0"]').click());

    // ---- Work in hand, and roads
    await d.run(async () => {
      const { act, quote } = await import('../core/door.mjs'),
        w = game.world;
      w.departments.of.works.head.able.works = 0.1;
      const p = Object.values(w.plots).find(
        p =>
          p.owner === 'administration' &&
          !p.building &&
          !p.rough &&
          p.gone == null &&
          quote(w, 'build', { plot: p.id, kit: 'terrace' }).ok,
      );
      window.plot = p.id;
      game.desk.open('build');
      game.desk.press({ dataset: { tab: 'homes' } });
      game.desk.press({ dataset: { kit: 'terrace' } });
      game.desk.choose(p.id);
    });
    await calm();
    ok(
      'an estimate that may be out says so, and whose it is',
      /Perhaps £[\d,]+, says [A-Z]\./.test(await text('#side .bill')),
      await text('#side .bill'),
    );
    const site = (await act('build', { plot: await d.run(() => window.plot), kit: 'terrace' })).site;
    await act('stopWork', { site });
    await d.run(() => game.desk.press({ dataset: { tab: 'hand' } }));
    await calm();
    await press(`#side [data-leave="${site}"]`);
    ok(
      'giving up says what is left of it',
      /plot is free again/.test(await text('#side [data-terms]')),
      await text('#side [data-terms]'),
    );
    await press('#side .signline');
    await d.until(id => !game.world.econ.sites.some(s => s.id === id), 8000, site);
    const said = await d.run(async () => {
      const { still } = await import('./build/hand.mjs'),
        w = game.world;
      return ['held', 'money', 'bricks', 'builders', 'papers', 'clerks'].map(why =>
        still(w, { why, site: { ready: w.t + 3 } }),
      );
    });
    ok('a job that stands still has a reason in words, whichever it is', said.every(Boolean), said.join(', '));
    await d.run(() => {
      game.world.roads['marrable-cray'].wear = 0.7;
      game.desk.press({ dataset: { tab: 'roads' } });
    });
    await calm();
    await press('#side [data-road=marrable-cray]');
    await press('#side .ways .choice:last-child');
    await press('#side .signline');
    await d.until(() => game.world.econ.sites.some(s => s.road === 'marrable-cray'), 8000);
    ok('a worn road is laid afresh', await E(E => E.sites.find(s => s.road === 'marrable-cray').to.mode === undefined));
    await t.noProblems();
  },
};
await alone(import.meta, test);
