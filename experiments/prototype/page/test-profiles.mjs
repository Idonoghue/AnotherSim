// Several beginnings (packs/base-1904/scenarios.mjs).   node tools/test.mjs profiles
// The list for the start page has them all with what it needs to say. ?profile= begins in one. A saved game remembers
// which one it was, and opens as that one wherever it is opened from; one from before there were several is the first.
import { alone } from '../tools/test/kit.mjs';
const HARD = '1904-hard';
export const test = {
  flat: true,
  async run(t) {
    const { d, ok, calm } = t,
      playing = () => d.until(() => window.game?.ready && game.world, 60000),
      at = () =>
        d.run(async () => {
          const { G } = await import('/experiments/prototype/core/game.mjs'),
            w = game.world;
          return {
            scenario: G.scenario,
            people: Object.values(w.buildings).reduce((n, b) => n + (b.gone == null ? b.people || 0 : 0), 0),
            cash: w.parties.administration.cash,
            mill: w.firms.pallister.open,
            t: w.t,
          };
        });
    await t.open('go=marrable', { there: false });
    await playing();
    const L = await d.run(async () => (await import('/experiments/prototype/page/start/regions.mjs')).REGIONS);
    ok(
      'the list says of each what it is called, what it is like and where it is read',
      L.length > 1 &&
        L[0].id === '1904' &&
        L.every(r => r.id && r.name && /^[A-Z].{20,160}\.$/.test(r.say) && /^\/world/.test(r.from)) &&
        new Set(L.map(r => r.name)).size === L.length,
      L.map(r => `${r.id}${r.test ? ' (test)' : ''}: ${r.name}`).join('; '),
    );
    ok(
      'the server knows no other regions than those',
      await d.run(async () => {
        const [a, b] = await Promise.all(['/world?region=atlantis', '/state?region=atlantis'].map(u => fetch(u)));
        return a.status === 404 && b.status === 404 && (await fetch('/world')).ok;
      }),
    );
    const usual = await at();
    ok('without a word it is the first', usual.scenario === '1904' && usual.cash === 14500 && usual.mill, usual);

    await t.open(`profile=${HARD}&go=marrable`, { there: false });
    await playing();
    const hard = await at();
    ok(
      'the hard times are hard',
      hard.scenario === HARD && hard.people < usual.people - 300 && hard.cash < 8000 && !hard.mill,
      hard,
    );
    await t.months(1);
    const text = await d.run(async () => (await import('/experiments/prototype/core/save.mjs')).write(game.world));
    ok('a saved game says which it was', JSON.parse(text).scenario === HARD);

    await t.open('go=marrable', { there: false });
    await playing();
    await calm();
    await d.run(async text => game.desk.adopt(await game.open(text)), text);
    const again = await at();
    ok('and opens as that from another', again.scenario === HARD && again.t === 1 && !again.mill, again);
    const old = JSON.parse(text);
    delete old.scenario;
    delete old.world.scenario;
    const was = await d.run(async text => {
      const before = game.world,
        next = await game.open(text),
        { write } = await import('/experiments/prototype/core/save.mjs'),
        said = [before, next].map(w => JSON.parse(write(w)).scenario);
      game.desk.adopt(next);
      return said;
    }, JSON.stringify(old));
    ok('one that says nothing is the first', (await at()).scenario === '1904');
    ok('and what was played before is still saved as what it was', was.join() === `${HARD},1904`, was);
    const begin = async () => {
      await d.run(() => game.desk.adopt(game.fresh()));
      return at();
    };
    const fresh = await begin();
    ok('a new game from the desk begins as the one that lay open', fresh.scenario === '1904' && fresh.cash === 14500);
    await d.run(async text => game.desk.adopt(await game.open(text)), text);
    const over = await begin();
    ok('whichever that was', over.scenario === HARD && over.t === 0 && !over.mill, over);
  },
};
await alone(import.meta, test);
