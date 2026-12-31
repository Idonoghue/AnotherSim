// The part of tools/packs-check.mjs about what agents were tripped up by when they wrote the first mods from the guide:
// borrowed drawings, lists that cost, a works that has shut, recipes that didn't work
import * as R from '../../record.mjs';
import * as M from '../../sim/money.mjs';
import { ADDED } from '../../kits/index.mjs';
import { load } from '../../core/packs.mjs';
import * as T from '../../core/time.mjs';
import { door } from './door.mjs';
import { pour, styled } from './pour.mjs';
import { model, tryKit } from './kits.mjs';
import { letters, asMod } from './letters.mjs';
import { play, reckoned } from './economy.mjs';
import { invented } from './check.mjs';
import { fill } from '../../core/words.mjs';

const copy = x => JSON.parse(JSON.stringify(x));

export function forAgents({ head, ok, base, MODS, w }) {
  head('What tripped up the first agents');
  const pack = (x, more = {}) => ({
    manifest: { id: 'new', name: 'new', version: '1.0.0', needs: { base: '1' }, ...x },
    scripts: {},
    words: {},
    dir: 'new',
    ...more,
  });
  {
    // What `list family` recommends, word for word, for every family
    const kits = Object.fromEntries(
      Object.keys(ADDED).map(k => [
        `${k} two`,
        {
          like: k,
          styles: {
            'a name': { like: Object.keys(ADDED[k].styles)[0], years: { from: 1919 } },
            another: { numbers: {} },
          },
        },
      ]),
    );
    const G = load([base, pack({ kits })]),
      off = G.told.filter(q => q.kind !== 'note').map(q => q.text),
      undo = pour(G, ['new'], { all: true });
    for (const k of Object.keys(kits))
      for (const s of ['a name', 'another'])
        try {
          const id = `new:${k}`,
            { s: m, height } = model(id, 3, ...G.kits[id].size, { style: styled(G, id, s) });
          if (!(height > 0) || m.n < 50 || !/new:/.test(m.info.name)) off.push(`${k}, ${s}: ${m.info.name}`);
        } catch (e) {
          off.push(`${k}, ${s}: ${e.message}`);
        }
    undo();
    ok(
      `a style of one's own on each of ${Object.keys(kits).length} borrowed drawings`,
      !off.length,
      off.slice(0, 3).join('; '),
    );
    const told = load([base, pack({ kits: { shed: { like: 'kiln', styles: { x: { like: 'botle' } } } } })]).told;
    ok(
      'a style that is like none',
      told.some(q => /styles\.x\.like: found "botle".*Did you mean "bottle"\?/.test(q.text)),
      told.find(q => q.kind === 'fault')?.text,
    );
    // A mod's own drawing, borrowed by another mod
    const C = load([
        base,
        MODS.cider,
        pack({
          needs: { base: '1', cider: '1' },
          kits: {
            barrels: {
              like: 'cider:press',
              size: [30, 30],
              styles: { dark: { like: 'brick', numbers: { hex: ['#443322'] } } },
            },
          },
        }),
      ]),
      back = pour(C, ['cider', 'new'], { all: true }),
      q = tryKit(C, 'new:barrels');
    back();
    ok("another mod's drawing with other numbers", !q.wrong.length && /dark/.test(q.says), q.wrong[0] ?? q.says);
  }
  {
    const x = copy(w),
      g = door(x, load([base])),
      [a, b] = [g.buildings(), g.buildings()],
      gone = a.find(q => q.kit === 'cottage').id;
    R.clear(x, gone);
    const c = g.buildings();
    ok(
      'game.buildings() is one list until something changes, and nobody can spoil it for the next',
      a === b &&
        Object.isFrozen(a) &&
        c !== a &&
        c.length === a.length - 1 &&
        g.buildings('cray').every(q => q.place === 'cray'),
    );
  }
  {
    const P = load([base, MODS.pottery], { scenario: '1904' }),
      q = play(P, ['pottery'], { months: 24 }),
      f = q.settled['pottery:mawson'].firm;
    const now = { ...q.w, firms: Object.fromEntries(Object.entries(q.w.firms).filter(([k]) => k !== f.id)) },
      undo = pour(P, ['pottery']),
      L = letters(P, now, 'pottery:mawson', { ...f, open: false });
    undo();
    ok(
      'a works that has shut: its letters are written all the same',
      L.length === 6 && !L.some(x => x.wrong),
      L[0].text,
    );
    const text = reckoned(q, f);
    ok(
      'and what a tonne took is told in figures',
      /a tonne sold for £\d.*0\.9 t of coal at £\d.*clay dug where it stands/.test(text),
      text,
    );
    const two = copy(MODS.pottery.manifest);
    two.trades.pottery.plant = 40;
    const Q = load([base, { ...MODS.pottery, manifest: two }]),
      back = pour(Q, ['pottery']),
      plant = M.recipe('pottery:pottery').plant;
    back();
    ok('plant is what the trade says', plant === 40, `£${plant}`);
  }
  {
    // A slow event, and what it is told
    const slow = pack({});
    slow.scripts['events/slow'] = {
      tells: 'harvest.poor',
      when: (w, game) => {
        const all = game.buildings();
        for (const b of all.slice(0, 40)) game.nearest(b, all);
        return null;
      },
    };
    const calls = {};
    play(load([base, slow], { scenario: '1904' }), ['new'], { months: 3, calls });
    const c = calls['new:slow'];
    ok(
      'which call costs the time',
      c?.of.nearest?.n === 120 && c.of.nearest.ms > 0.5 * c.ms,
      `nearest, ${c?.of.nearest?.n} times, ${Math.round((100 * c?.of.nearest?.ms) / c?.ms)} hundredths of it`,
    );
  }
  {
    const voices = Object.fromEntries(
        Object.entries(load([base]).words.voices).map(([k, v]) => [
          k.replace('-', ' '),
          asMod(v, load([base]).words.facts),
        ]),
      ),
      owners = Object.fromEntries(Object.keys(voices).map(k => [k, { name: k }])),
      told = load([base, pack({ owners }, { words: { en: { voices } } })]).told;
    ok(`${Object.keys(voices).length} voices of ours as a mod would write them`, !told.length, told[0]?.text);
    const G = load([base, MODS.vicar]);
    const off = Object.entries(G.words.say).filter(
      ([, t]) => typeof t === 'string' && fill(t, invented(t, w), G.words.formats, x => String(x)) === null,
    );
    ok('every sentence can be said with made-up facts', !off.length, off.map(q => q[0]).join(', '));
  }
  {
    const G = load([base, MODS.concrete]),
      in_ = y =>
        Array.from(
          { length: 400 },
          (_, i) => T.choose(G, { seed: 1, t: 0, firms: {}, starts: [y, 1] }, 'street', `s${i}`).id !== 'gravel',
        ).filter(Boolean).length / 4;
    const [first, usual] = [in_(1919), in_(1924)];
    ok(
      'often 20: the rule once it is usual, and seldom at first all the same',
      first < 8 && usual > 92,
      `${first} in the hundred in 1919, ${usual} in 1924`,
    );
  }
}
