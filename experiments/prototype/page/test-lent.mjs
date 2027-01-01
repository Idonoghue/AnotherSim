// A game that was played with three mods opens where there are none: it says so, what the mods built stands and is
// drawn, and the game goes on and can be saved.   node tools/test.mjs lent
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { alone } from '../tools/test/kit.mjs';
const NAME = 'With three mods',
  MAKE = path.join(import.meta.dirname, '..', 'tools', 'packs', 'lent-save.mjs');
export const test = {
  async run(t) {
    const { d, ok, still, server } = t,
      file = path.join(server.saves, NAME + '.json');
    execFileSync(process.execPath, [MAKE, file], { stdio: 'inherit' });
    await t.open('', { there: false });
    await d.until(() => document.querySelector('#start [data-open="0"]'), 60000);
    await d.run(() => document.querySelector('#start [data-open="0"]').click());
    await d.until(() => game.ready, 30000);
    await d.until(() => !document.querySelector('#notice').hidden, 5000);
    const said = await d.run(() => document.querySelector('#notice').textContent);
    ok(
      'it says which mods are missing',
      ['Cider', 'Concrete streets', 'The great break'].every(n => said.includes(n)),
      said,
    );
    await d.run(() => {
      game.desk.jump({ place: 'marrable' });
    });
    await d.until(() => game.cam.mode === '3d' && game.place === 'marrable', 90000);
    await still();
    const drawn = () =>
      d.run(() => {
        const T = game.view.sites.get('marrable').town;
        return Object.values(game.world.buildings)
          .filter(b => b.gone == null && b.place === 'marrable' && b.kit.includes(':'))
          .map(b => [b.kit, T.items.get(b.id)?.tris ?? 0]);
      });
    const L = await drawn();
    ok('what the mods built is drawn', L.length > 3 && L.every(q => q[1] > 100), JSON.stringify(L));
    await d.run(() => {
      const b = Object.values(game.world.buildings).find(b => b.place === 'marrable' && b.kit === 'cider:press');
      game.desk.jump({ building: b.id });
    });
    await still();
    await d.shot('lent-1-press');
    // A month on
    const t0 = await d.run(() => game.world.t);
    await d.key('3', { code: 'Digit3' });
    await d.until(t => game.world.t > t + 1, 60000, t0);
    await d.key('0', { code: 'Digit0' });
    await still();
    ok(
      'the game goes on',
      (await drawn()).every(q => q[1] > 100),
    );
    await d.run(n => game.desk.save(n), NAME + ' again');
    const save = JSON.parse(fs.readFileSync(path.join(server.saves, NAME + ' again.json'), 'utf8'));
    ok(
      'saved again it still knows its mods, and lends what they brought',
      save.packs.length === 4 && !!save.lent.kits['cider:press'] && !!save.lent.surfaces['concrete:concrete'],
      JSON.stringify(save.packs),
    );
    await t.noProblems();
  },
};
await alone(import.meta, test);
