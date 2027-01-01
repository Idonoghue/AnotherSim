// The part of tools/packs-check.mjs about what agents were tripped up by when they wrote the first mods from the guide:
// borrowed drawings, lists that cost, a works that has shut, recipes that didn't work
import * as R from '../../record.mjs';
import { recipe } from '../../sim/goods.mjs';
import { ADDED } from '../../kits/index.mjs';
import { load } from '../../core/packs.mjs';
import * as T from '../../core/time.mjs';
import { door } from './door.mjs';
import { pour, styled } from './pour.mjs';
import { model, tryKit } from './kits.mjs';
import { letters, asMod } from './letters.mjs';
import { broken, play, reckoned } from './economy.mjs';
import { tryLayer } from './shown.mjs';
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
      plant = recipe(null, 'pottery:pottery').plant;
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

  {
    // A street in a layer, as today's page wants it
    const G = load([base, MODS.carts], { scenario: '1904' }),
      q = tryLayer(G, 'carts:streets', w, door(w, G)),
      bad = tryLayer(
        { layers: { 'x:y': { ...G.layers['carts:streets'], paint: () => [{ street: 'nowhere', tone: 'easy' }] } } },
        'x:y',
        w,
        door(w, G),
      );
    ok(
      'a layer paints streets, and is told of one that is not there',
      !q.wrong.length && /\d{3} things/.test(q.ok[0]) && /nowhere isn't in the record/.test(bad.wrong[0]),
      q.wrong[0] ?? q.ok[0],
    );
  }
  {
    // What a step is handed, what it may write, and how code learns of an event
    const mod = pack({});
    const seen = {};
    mod.scripts['steps/toll'] = {
      after: 'make',
      writes: ['mods.new'],
      run: (w, month, game) => {
        seen.places = month.places.marrable?.people;
        seen.told = game.told('new:toll');
        ((w.mods ??= {}).new ??= {}).n = w.t;
        game.pay('home:marrable', 'administration', 1, 'toll');
      },
    };
    mod.scripts['events/toll'] = { once: true, after: 2, when: w => w.mods?.new?.n >= 0 && {}, tells: 'harvest.poor' };
    const q = play(load([base, mod], { scenario: '1904' }), ['new'], { months: 9 });
    ok(
      'a step is handed the people of each place, and learns when an event was told',
      seen.places > 1000 && seen.told === q.told[0]?.t,
      `${seen.places} people, told in month ${seen.told}`,
    );
    ok(
      'and is told once of all the tables that its payments touch',
      q.wrong.length === 1 &&
        /'mods\.new', 'parties', 'econ\.at', 'econ\.flows', 'firms', 'econ\.pool'|'parties'.*'econ\.pool'/.test(
          q.wrong[0],
        ) &&
        !/writes to[^.]*mods/.test(q.wrong[0]),
      q.wrong[0],
    );
    let no = '';
    try {
      door(w, load([base])).told('harvst');
    } catch (e) {
      no = e.message;
    }
    ok('an event that nobody knows', /Did you mean "harvest"/.test(no), no);
  }
  {
    // Trade cut off for good, beside the same game without it
    const G = load([base, MODS['no-railway']], { scenario: '1904' }),
      q = broken(G, load([base], { scenario: '1904' }), ['no-railway'], 'no-railway:closed');
    ok(
      'the railway closed in the third year: its letters are told, and the game without it stands beside',
      new Set(q.told.map(e => e.event)).size === 5 && /4,\d{3} \/ 4,\d{3}/.test(q.lines[1]) && !q.wrong.length,
      q.lines[1].trim().replace(/ +/g, ' '),
    );
  }
}
