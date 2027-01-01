// A game played on the page, played again in Node: whatever the page changes goes through the door (core/door.mjs).
//   node tools/test.mjs replay
// Letters are read, asked about, haggled over and stamped, notices read, money and land moved, a street laid out and a
// house built, with the sheets a player uses. Then it is saved, opened from the start page, and played on.
import { alone } from '../tools/test/kit.mjs';
export const test = {
  page: 'go=marrable',
  flat: true,
  async run(t) {
    const { d, ok, calm } = t;
    const click = q =>
        d.run(q => {
          const e = document.querySelector(q);
          e?.click();
          return !!e;
        }, q),
      act = (name, args) => d.run((n, a) => game.desk.act(n, a), name, args),
      can = word =>
        d.run(
          word => document.querySelector(`#rack [data-act=${word}]`)?.getAttribute('aria-disabled') === 'false',
          word,
        ),
      stamp = async word => {
        await d.run(word => document.querySelector(`#rack [data-act=${word}]`).focus(), word);
        for (let i = 0; i < 2; i++) {
          await d.key('Enter');
          await calm();
        }
        await d.move(1276, 360);
        await calm();
      },
      letters = () => d.run(() => game.world.trade.letters.map(l => [l.id, l.state]));
    // Halves the figure that lies open, as its slider does
    const alter = () =>
      d.run(() => {
        const g = document.querySelector('#offers .figure.open');
        if (!g) return false;
        const { lo, hi, step, v } = Object.fromEntries(Object.entries(g.dataset).map(([k, x]) => [k, +x])),
          at = x => +(lo + Math.round((x - lo) / step) * step).toFixed(4),
          a = at(lo + (v - lo) * 0.5);
        g.dispatchEvent(
          new CustomEvent('altered', {
            bubbles: true,
            detail: { id: g.dataset.fig, v: a !== v ? a : at(v + (hi - v) * 0.3), done: true },
          }),
        );
        return true;
      });
    const haggle = async id => {
      await d.run(id => game.desk.open('offers', id), id);
      await calm();
      await click('#garside');
      await calm();
      await click('.draftpad');
      await calm();
      await alter();
      await calm();
      if (await click('#offers [data-more]')) {
        await calm();
        await click('#offers .choices [data-tick]');
        await calm();
      }
      // Put away with our terms on it, and taken out again
      await d.run(() => game.desk.close());
      await calm();
      await d.run(id => game.desk.open('offers', id), id);
      await calm();
      if (await can('terms')) await stamp('terms');
      if (await can('agree')) await stamp('agree');
      await d.run(() => game.desk.close());
      await calm();
    };

    // The first months: money, and a street
    ok('rates are set', (await act('rates', { rate: 0.3 })).ok);
    ok('money is borrowed', (await act('borrow', { amount: 4000, months: 240 })).ok);
    ok('and too much is refused', !(await act('borrow', { amount: 4e7, months: 240 })).ok);
    ok('a street is laid out', (await act('layOut', { place: 'marrable', homes: 8 })).ok);
    await t.months(3);
    await calm();
    const [first] = (await letters()).filter(l => l[1] === 'open');
    await haggle(first[0]);
    await d.run(() => [...document.querySelectorAll('#news .cuttings li')].at(-1)?.click());
    await calm();
    // Where we write first: begun, put away, and sent another month
    const own = async go => {
      await d.run(() => game.desk.open('offers'));
      await calm();
      await d.run(() => {
        const s = document.querySelector('#offers [data-owner]');
        s.value = 'lorrimer';
        s.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await calm();
      if (go && (await can('terms'))) await stamp('terms');
      else await alter();
      await calm();
      await d.run(() => game.desk.close());
      await calm();
    };
    await own();
    await t.months(2);
    await own(true);
    const plot = await d.run(
      async () =>
        Object.values(game.world.plots).find(
          p => p.gone == null && !p.building && game.desk.quote('build', { plot: p.id, kit: 'cottage' }).ok,
        ).id,
    );
    ok('a cottage is begun', (await act('build', { plot, kit: 'cottage', seed: 11 })).ok);
    await t.months(7);
    // One is declined, and the rest lie until they lapse
    let L = [];
    for (let i = 0; i < 12 && !L.length; i++) {
      await t.months(1);
      L = (await letters()).filter(l => l[1] === 'open');
    }
    await calm();
    await d.run(id => game.desk.open('offers', id), L[0][0]);
    await calm();
    await stamp('decline');
    await calm();
    const done = await d.run(async () => {
      const { list } = await import('/experiments/prototype/core/door.mjs');
      return Object.entries(list(game.world).commands.reduce((o, c) => ({ ...o, [c.act]: (o[c.act] || 0) + 1 }), {}));
    });
    ok(
      'all of it stands in the list',
      ['send', 'decline', 'read', 'desk', 'draft', 'layOut', 'build'].every(k => done.some(q => q[0] === k)),
      JSON.stringify(done),
    );
    await t.replays();

    // Closed, and opened again from the start page
    await d.run(() => game.desk.save('Replay'));
    await t.open('', { there: false });
    await d.until(() => document.querySelector('#start [data-open="0"]'), 60000);
    await click('#start [data-open="0"]');
    await d.until(() => game.ready && game.offers, 30000);
    await calm();
    ok('it goes on with its list', (await act('spend', { roads: 60 })).ok);
    await t.months(5);
    await calm();
    await t.replays();
    await t.noProblems();
  },
};
await alone(import.meta, test);
