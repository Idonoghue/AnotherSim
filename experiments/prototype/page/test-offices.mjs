// A department that comes with a mod, in the cabinet.   node tools/test.mjs offices-page
// The Relief Office is switched on in the list on the start page. It has its tab, its head and its own act, asks for a
// signature like any other, and is signed for. Without its mod the room is empty, and the Chief of Staff's page says
// whose it is; with it again everybody is back. At the end it is all played again in Node.
import { alone } from '../tools/test/kit.mjs';
const ID = 'relief-office:office';
export const test = {
  flat: true,
  async run(t) {
    const { d, ok, calm } = t,
      first = () => d.until(() => document.querySelector('#start [data-begin], #start [data-open]'), 60000),
      press = async q => {
        await d.until(q => !!document.querySelector(q), 20000, q);
        await d.run(q => document.querySelector(q).click(), q);
        await calm();
      },
      on = yes =>
        d.until(
          yes =>
            document.querySelector('#start [data-mod=relief-office]')?.getAttribute('aria-pressed') === String(yes),
          20000,
          yes,
        ),
      text = q => d.run(q => document.querySelector(q)?.innerText.replace(/\s+/g, ' ').trim() ?? '', q),
      open = async at => {
        await d.run(at => {
          if (game.desk.what === 'cabinet') game.desk.close();
          game.desk.open('cabinet', at);
        }, at);
        await calm();
      },
      playing = () => d.until(() => game.ready && game.offers, 30000);
    await t.open('', { there: false });
    await first();
    await press('#start [data-mods]');
    const brings = await text('#start');
    ok(
      'the list says what it brings',
      /The Relief Office.{0,80}1 department, 1 action/.test(brings),
      brings.slice(0, 900),
    );
    for (let i = 0; i < 2; i++) await press('#start [data-mod=relief-office]'); // it has code, and is asked about first
    await on(true);
    await press('#start [data-close]');
    await press('#start [data-begin]');
    await playing();
    await t.months(1);

    await open('');
    ok('a fifth folder lies in the drawer', /Relief Office/.test(await text('#side')), await text('#side'));
    ok(
      'its two lines stand apart, though they share one',
      await d.run(() =>
        [...document.querySelectorAll('.folder .says')].every(e => !/[.a-z](£|[A-Z])/.test(e.textContent)),
      ),
    );
    await t.photo('offices-drawer');
    await open(ID);
    const page = await text('#side');
    ok(
      'it has its page, with its own act among its decisions',
      /Relief Office/.test(page) && /No applications|Hearing applications/.test(page) && /Coal for the poor/.test(page),
      page,
    );
    await t.photo('offices-page');
    await open('planning');
    ok('relief work is no longer with Economic Planning', !/Relief/.test(await text('.openfile .account')));

    // Somebody is out of work, and it has asked
    await d.run(async id => {
      const w = game.world,
        { handed } = await import('../sim/departments/index.mjs');
      w.econ.at.cray.idle = 30;
      handed(w, id).put(
        'relief-office:coals',
        { place: 'cray' },
        { why: 'Applications for coal have come in from Cray.', key: 'coals:cray' },
      );
      game.desk.changed(true);
    }, ID);
    await calm();
    await open(ID);
    await t.photo('offices-asks');
    const paper = await d.run(() => game.world.departments.proposals.find(p => p.act === 'relief-office:coals')?.id);
    ok('its paper lies before us', !!paper && /\d to sign/.test(await text('.openfile')), await text('.openfile'));
    await d.run(async id => (await import('../core/door.mjs')).act(game.world, 'sign', { id }), paper);
    ok(
      'signed, it is done and in the record',
      await d.run(() => game.world.departments.done.some(d => d.act === 'relief-office:coals' && d.signed)),
    );
    const head = await d.run(id => game.world.departments.of[id].head.name, ID);
    await d.run(() => game.desk.save('Relief'));

    const again = async yes => {
      await t.open('', { there: false });
      await first();
      await press('#start [data-mods]');
      await press('#start [data-mod=relief-office]');
      if (yes) await press('#start [data-mod=relief-office]');
      await on(yes);
      await press('#start [data-close]');
      const i = await d.run(() =>
        [...document.querySelectorAll('#start [data-open]')].findIndex(e => /Relief/.test(e.innerText)),
      );
      await press(`#start [data-open="${i}"]`);
      await playing();
    };
    await again(false);
    const said = await text('#notice');
    ok(
      'without its mod the game says so',
      /The Relief Office is switched off.*Its department does nothing/.test(said),
      said,
    );
    await open('staff');
    ok(
      'and the Chief of Staff has an empty room',
      /Relief Office\s*Its mod is missing/.test(await text('.openfile')),
      await text('.openfile'),
    );
    await t.photo('offices-missing');
    await t.months(1);
    await d.run(() => game.desk.save('Relief'));
    await again(true);
    ok(
      'with it again everybody is back',
      (await d.run(id => game.world.departments.of[id]?.head.name, ID)) === head &&
        !(await d.run(() => !!game.world.departments.away)),
      head,
    );
    await t.months(1);
    await t.noProblems();
  },
};
await alone(import.meta, test);
