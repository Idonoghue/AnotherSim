// For tools/packs-check.mjs: a game with a mod, saved, and opened without it, with it again, with a newer one, and with
// one it never had. Real games: a year and a half with the mod, and two years more in what the save lends.
import * as R from '../../record.mjs';
import { G as OURS } from '../../core/game.mjs';
import { load } from '../../core/packs.mjs';
import { open, reopen, write } from '../../core/save.mjs';
import { play as dress } from '../../kits/index.mjs';
import { raise } from '../../raise.mjs';
import { month, ready } from '../../sim/index.mjs';
import { allMoney } from '../../sim/money.mjs';
import { arrive } from '../../sim/newcomers.mjs';
import { due } from '../../trade/offers.mjs';
import { play } from './economy.mjs';
import { pour } from './pour.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
const BREAK = [{ short: 'all', months: 40 }, { pace: 0, months: 4 }, { divert: 'great-break:salvage' }];
// Which mods, and what has to come about for the world to name what they bring
const GAMES = {
  cider: {},
  pottery: {},
  saddler: {},
  vicar: {},
  concrete: { lay: 'concrete:concrete' },
  'tar-roads': { lay: 'tar-roads:tar' },
  'great-break': {
    deeds: { 3: ['great-break:break', BREAK, ['history']] },
    lay: 'great-break:rubble',
    house: ['great-break:patched house', 'patched'],
  },
};

export function lending({ head, ok, alike, base, MODS }) {
  head('Saved with a mod, and opened without it');
  const ours = { ...OURS };
  const faults = w => [
    ...R.check(w),
    ...(Math.abs(allMoney(w)) > 0.01 ? [`£${allMoney(w).toFixed(2)} from nowhere`] : []),
    ...(/:null/.test(JSON.stringify([w.firms, w.econ.prices, w.parties])) &&
    Object.values(w.firms).some(f => f.cash == null)
      ? ['a number is lost']
      : []),
  ];
  const on = (w, n) => {
    for (let i = 0; i < n; i++) month(w, { due });
  };
  const strangers = w => Object.values(w.buildings).filter(b => b.gone == null && b.kit.includes(':'));
  let pottery;
  for (const [id, { deeds, lay, house }] of Object.entries(GAMES)) {
    const G = load([base, MODS[id]], { scenario: '1904' }),
      { w, wrong } = play(G, [id], { months: 18, deeds });
    if (wrong.length) throw Error(wrong.join('; '));
    // As if a street had been laid and a house had gone up with what the mod has for it
    if (lay) {
      const s = Object.values(w.streets).find(s => s.gone == null);
      Object.assign(s, { surface: lay, made: { at: 1905.4, look: lay } });
    }
    if (house) {
      const b = Object.values(w.buildings).find(b => b.gone == null && b.kit === 'cottage');
      Object.assign(b, { kit: house[0], made: { whole: { at: 2, on: 'great-break:salvage', look: house[1] } } });
    }
    const text = write(w, G),
      save = open(text),
      { game, told } = reopen(save, ours),
      v = save.world,
      lent = Object.entries(save.lent).map(([k, T]) => `${Object.keys(T).length} ${k}`);
    const undo = dress(game);
    let bad, drawn;
    try {
      ready(v, save.format);
      drawn = strangers(v).map(b => raise(v, b.id));
      on(v, 24);
      bad = faults(v);
    } catch (e) {
      bad = [e.stack];
    } finally {
      undo();
    }
    ok(
      `${id}: it opens, says so, and goes on for two years`,
      !bad.length && told[0]?.kind === 'missing' && drawn.every(m => m.s.n > 100),
      bad[0] ??
        `${told[0].text}. Lent: ${lent.join(', ') || 'nothing'}, ${JSON.stringify(save.lent).length} characters`,
    );
    // Saved without it, and then it is there again
    const again = open(write(v, game)),
      back = reopen(again, G);
    ok(
      '    saved without it and opened with it, it is whole again',
      !back.told.length &&
        again.packs.some(p => p.id === id) &&
        JSON.stringify(back.game.kits) === JSON.stringify(G.kits) &&
        JSON.stringify(back.game.trades) === JSON.stringify(G.trades) &&
        JSON.stringify(again.world.mods) === JSON.stringify(w.mods),
      back.told.map(q => q.text).join(' | '),
    );
    const undoBack = pour(G, [id]);
    try {
      ready(again.world, again.format);
      on(again.world, 6);
      const wrong = faults(again.world);
      ok('    and goes on', !wrong.length, wrong[0]);
    } finally {
      undoBack();
    }
    if (id === 'pottery') pottery = { G, text, v };
  }

  // A mod of nothing but data: whether it is there or only lent comes to the same, to the last penny
  {
    const { G, text, v } = pottery,
      save = open(text),
      undo = pour(G, ['pottery']);
    try {
      ready(save.world, save.format);
      on(save.world, 24);
    } finally {
      undo();
    }
    const books = w => copy([w.firms, w.parties, w.buildings, w.econ.prices, w.econ.at, w.econ.history]);
    alike('pottery has no code, so two years without it are the two years with it', books(save.world), books(v));
  }

  // A style on one of our own kits
  {
    const tiled = { like: 'plain', numbers: { hex: ['#3c6a58', '#2d6a60'] } },
      manifest = { id: 'tiles', name: 'Tiles', version: '1.0.0', needs: { base: '1' } },
      pack = { manifest: { ...manifest, changes: { 'kits/terrace': { styles: { tiled } } } }, scripts: {}, words: {} },
      G = load([base, pack], { scenario: '1904' }),
      { w } = play(G, ['tiles'], { months: 1 }),
      b = Object.values(w.buildings).find(b => b.gone == null && b.kit === 'terrace');
    b.made = { whole: { at: 1904, look: 'tiled' } };
    const drawn = game => {
      const undo = game ? dress(game) : () => {};
      try {
        const { s } = raise(w, b.id);
        return JSON.stringify([s.n, s.mats]);
      } finally {
        undo();
      }
    };
    const save = open(write(w, G)),
      { game } = reopen(save, ours);
    ok(
      'a style that a mod has given one of our own houses is lent, and drawn as it was with the mod',
      drawn(game) === drawn(G) && drawn(null) !== drawn(G) && !!save.lent.kits.terrace.styles.tiled,
    );
  }

  head('With another version, and with one that is new to the game');
  const { cider, walks, pottery: potter } = MODS,
    G = load([base, cider], { scenario: '1904' }),
    text = write(play(G, ['cider'], { months: 3 }).w, G);
  const newer = copy(cider.manifest);
  Object.assign(newer, { version: '1.1.0', renamed: { press: 'cider mill' } });
  newer.trades = { 'cider mill': newer.trades.press };
  newer.owners.hollis.works.trade = 'cider mill';
  const change = m => ({ ...cider, manifest: m });
  {
    const save = open(text),
      { game, told } = reopen(save, load([base, change(newer)])),
      f = Object.values(save.world.firms).find(f => f.way.includes(':'));
    ok(
      'an entry that goes by another name now is found under it',
      f?.way === 'cider:cider mill' &&
        game.trades[f.way] === game.trades['cider:cider mill'] &&
        !game.trades['cider:press'],
      told.map(q => q.text).join(' | '),
    );
  }
  {
    const less = copy(newer);
    less.renamed = {};
    delete less.trades['cider mill'];
    delete less.owners;
    const save = open(text),
      { game, told } = reopen(
        save,
        load([base, { ...change(less), scripts: { 'drawings/press': cider.scripts['drawings/press'] }, words: {} }]),
      );
    ok(
      'one that is gone is lent by the save',
      !!game.trades['cider:press'] && told.some(q => /no press any more/.test(q.text)),
      told.map(q => q.text).join(' | '),
    );
  }
  {
    const save = open(text),
      more = load([base, cider, walks, potter], { scenario: '1904' }),
      { told } = reopen(save, more),
      fresh = told.filter(q => q.kind === 'new'),
      v = save.world,
      undo = pour(more, ['cider', 'walks', 'pottery']);
    try {
      ready(v, save.format);
      const came = fresh.flatMap(q => arrive(v, q.pack)),
        bare = v.econ.sites.find(s => s.firm === 'pottery:mawson');
      on(v, 30);
      const f = v.firms['pottery:mawson'],
        wrong = faults(v);
      ok(
        'two that were added since: one brings an owner, who has a works built and opens it',
        fresh.length === 2 && came.length === 1 && !!bare && f?.built >= 1904 && f.since > 3 && !wrong.length,
        wrong[0] ??
          `${told.map(q => q.text).join(' | ')}. ${v.econ.news.find(e => /Mawson has come/.test(e.text))?.text}, opened in month ${f.since}, ${f.open ? 'still open' : 'shut'} after ${v.t}`,
      );
    } finally {
      undo();
    }
  }
  ok(
    'and an ordinary game lends nothing',
    JSON.stringify(open(write(play(load([base]), [], { months: 1 }).w, ours)).lent) === '{}',
  );
}
