// A mod switched on in the list on the start page, and played.   node tools/test.mjs mods
// The cider press stands in Marrable, drawn by its own kit, and sells. The game is saved, opened without the mod, where
// it says so and looks plain, and with it again. At the end the whole of it is played again in Node. Then two mods with
// faults: one that can't be read, and one that fails in the middle of the month; and the press
// without its drawing.
import fs from 'node:fs';
import path from 'node:path';
import { alone } from '../tools/test/kit.mjs';
export const test = {
  async run(t) {
    const { d, ok, still, calm, server } = t;
    const first = () => d.until(() => document.querySelector('#start [data-begin], #start [data-open]'), 60000),
      press = async q => {
        await d.until(q => !!document.querySelector(q), 20000, q);
        await d.run(q => document.querySelector(q).click(), q);
        await calm();
      },
      on = (mod, yes) =>
        d.until(
          (mod, yes) =>
            document.querySelector(`#start [data-mod="${mod}"]`)?.getAttribute('aria-pressed') === String(yes),
          20000,
          mod,
          yes,
        ),
      words = () => d.run(() => document.querySelector('#start').innerText.replace(/\s+/g, ' '));
    await t.open('', { there: false });
    await first();
    await press('#start [data-mods]');
    ok('the list says what a mod brings', /Cider.*1 trade, 2 goods/.test(await words()), (await words()).slice(0, 200));
    // One with code is asked about first
    await press('#start [data-mod=cider]');
    const asked = await words();
    ok(
      'one with code says what that means before it is switched on',
      /Has code, which can do whatever the game can do/.test(asked) && /Switch on all the same/.test(asked),
    );
    await press('#start [data-mod=cider]');
    await on('cider', true);
    await press('#start [data-mod=pottery]');
    await on('pottery', true);
    await press('#start [data-up=pottery]');
    await d.until(() => /1\. A pottery/.test(document.querySelector('#start').innerText), 20000);
    ok('and they have an order', /1\. A pottery.*2\. Cider/.test(await words()));
    await d.shot('mods-1-list');
    await press('#start [data-mod=pottery]');
    await on('pottery', false);
    for (let i = 0; i < 2; i++) await press('#start [data-mod=walks]');
    await on('walks', true);
    await press('#start [data-close]');
    ok('the region has its works', /Hollis press/.test(await words()), await words());
    await press('#start [data-begin]');
    await d.until(() => game.ready && game.offers, 30000);

    const of = () =>
      d.run(() => {
        const b = Object.values(game.world.buildings).find(b => b.kit === 'cider:press' && b.gone == null),
          f = game.world.firms[b.firm],
          T = game.view?.sites.get(b.place)?.town;
        return {
          id: b.id,
          place: b.place,
          look: b.made.whole.look,
          tris: T?.items.get(b.id)?.tris ?? 0,
          sales: Math.round(f.books.slice(-6).reduce((s, q) => s + q.sales, 0)),
          cider: +(game.world.econ.made[f.place]?.['cider:cider'] ?? 0).toFixed(1),
        };
      });
    const go = async () => {
      const b = await of();
      await d.run(id => {
        game.desk.jump({ building: id });
      }, b.id);
      await d.until(p => game.cam.mode === '3d' && game.place === p, 90000, b.place);
      await still();
      return of();
    };
    let b = await go();
    const own = await d.run(async () => {
      // What its own drawing comes to, asked here beside the picture
      const { raise } = await import('/experiments/prototype/raise.mjs'),
        b = Object.values(game.world.buildings).find(b => b.kit === 'cider:press');
      return raise(game.world, b.id).s.n;
    });
    ok('the press stands in the country, drawn by its own kit', b.tris > 1000 && b.tris >= own, { ...b, own });
    await d.shot('mods-2-press');
    const drawn = b.tris;
    // A layer and a page of a mod, beside the game's own
    await d.run(() => document.querySelector('#where').click());
    await press('[data-figtab="walks:town"]');
    const walks = await d.run(() => ({
      on: game.layers.on,
      text: document.querySelector('#side').innerText.replace(/\s+/g, ' '),
    }));
    ok('the town has a page that a mod brings', /All within half a mile \d+ of \d+/.test(walks.text), walks.text);
    ok('and its layer is on the map with it', walks.on === 'walks:near', walks);
    await d.run(() => {
      game.desk.close?.();
      game.layers.set(null);
    });
    await t.months(8);
    await still();
    b = await of();
    ok('it makes cider and sells it', b.cider > 1 && b.sales > 100, b);
    await d.run(() => game.desk.save('Cider'));
    const file = path.join(server.saves, 'Cider.json'),
      save = () => JSON.parse(fs.readFileSync(file, 'utf8'));
    ok(
      'the save knows its mod, and the list begins with it',
      save().packs.length === 3 && save().commands[0].act === 'packs',
      JSON.stringify(save().packs),
    );

    // Switched off, and the game opened without it
    const again = async yes => {
      await t.open('', { there: false });
      await first();
      await press('#start [data-mods]');
      await press('#start [data-mod=cider]');
      if (yes) await press('#start [data-mod=cider]');
      await on('cider', yes);
      await press('#start [data-close]');
      const i = await d.run(() =>
        [...document.querySelectorAll('#start [data-open]')].findIndex(e => /Cider/.test(e.innerText)),
      );
      await press(`#start [data-open="${i}"]`);
      await d.until(() => game.ready && game.offers, 30000);
    };
    await again(false);
    await d.until(() => !document.querySelector('#notice').hidden, 5000);
    const said = await d.run(() => document.querySelector('#notice').textContent);
    ok('without it the game opens and says so', /The mod Cider is switched off/.test(said), said);
    b = await go();
    ok('and the press looks otherwise', b.tris > 100 && b.tris !== drawn, b);
    await t.months(2);
    await d.run(() => game.desk.save('Cider'));
    await again(true);
    b = await go();
    // The yard has more or fewer barrels in it by now
    ok('with it again it is as it was', Math.abs(b.tris - drawn) < drawn / 20, { ...b, drawn });
    await t.months(1);
    await t.replays();
    // A road laid anew is seen where it runs through the town. From here on the game can't be played again
    const road = await d.run(() => {
      const w = game.world,
        r = w.roads['marrable-holm'],
        T = game.view.sites.get('marrable').town,
        seen = () => {
          game.view.follow(w);
          return T.ways?.filter(q => q.id === r.id || w.streets[q.id]?.road === r.id).map(q => T.ground.F[q.k + 11]);
        },
        lay = (surface, made) => {
          for (const s of [r, ...Object.values(w.streets).filter(s => s.road === r.id)])
            Object.assign(s, { surface, made });
        };
      lay('dirt', { at: 1904, look: 'dirt' });
      const dirt = seen();
      lay('setts', { at: 1905, look: 'setts' });
      const setts = seen();
      return { pieces: dirt.length, other: dirt.filter((v, i) => v !== setts[i]).length };
    });
    ok('a road that is laid anew looks it in the town', road.pieces > 20 && road.other === road.pieces, road);
    await t.noProblems();

    // Two with faults in them, in a folder of their own
    const dir = path.join(server.saves, 'faulty');
    for (const [f, text] of Object.entries({
      'typo/pack.json': JSON.stringify({
        ...{ id: 'typo', name: 'Typo', version: '1.0.0', needs: { base: '1' } },
        goods: { ink: { name: 'Ink', unit: 'bottle', prise: 2 } },
      }),
      'stops/pack.json': JSON.stringify({ id: 'stops', name: 'Stops', version: '1.0.0', needs: { base: '1' } }),
      'stops/steps/fall.mjs':
        "export default { after: 'make', writes: [], run(world) { throw Error('no ladder at ' + world.t); } };\n",
    })) {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.writeFileSync(path.join(dir, f), text);
    }
    // And the cider once more, by its cards alone: nobody has drawn its press yet
    const CIDER = path.join(import.meta.dirname, '..', 'mods', 'cider');
    fs.cpSync(CIDER, path.join(dir, 'cider'), {
      recursive: true,
      filter: f => !/drawings/.test(path.relative(CIDER, f)),
    });
    await server.kill();
    await server.start(['--mods', dir]);
    await t.open('', { there: false });
    await first();
    if (!(await d.run(() => !!document.querySelector('#start [data-begin]')))) await press('#start [data-new]');
    await press('#start [data-mods]');
    await press('#start [data-mod=typo]');
    await on('typo', true);
    const wrong = await words();
    ok('a fault in a mod is told in words, under its name', /Typo.*prise.*Stops/.test(wrong), wrong);
    for (const mod of ['stops', 'cider']) {
      for (let i = 0; i < 2; i++) await press(`#start [data-mod=${mod}]`);
      await on(mod, true);
    }
    const card = await words();
    ok(
      'a building without a drawing is told of in one line',
      (card.match(/Cider has no drawing for press\. It stands in the picture as a plain \w+/g) ?? []).length === 1,
      card.match(/Cider has no drawing[^.]*\.[^.]{0,60}/)?.[0],
    );
    await press('#start [data-close]');
    await press('#start [data-begin]');
    await d.until(() => game.ready && game.offers, 30000);
    await d.run(() => (document.querySelector('#notice').hidden = true));
    await t.months(2);
    const stopped = await d.run(() => ({
      t: game.world.t,
      said: document.querySelector('#notice').textContent,
      ink: Object.keys(game.world.econ.outside ?? {}).filter(k => k.startsWith('typo')),
    }));
    ok(
      'the game goes on without either of them, and says which has stopped',
      stopped.t === 2 && /^Stops has stopped: no ladder at/.test(stopped.said) && !stopped.ink.length,
      stopped,
    );
    b = await go();
    await t.months(4);
    const sells = (await of()).cider;
    ok('and it stands in the picture, and works, all the same', b.tris > 1000 && b.tris !== drawn && sells > 1, {
      ...b,
      sells,
    });
    await d.shot('mods-3-plain');
  },
};
await alone(import.meta, test);
