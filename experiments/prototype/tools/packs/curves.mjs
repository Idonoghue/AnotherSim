// The part of tools/packs-check.mjs that is about numbers that go with the years while a game runs: sim/goods.mjs.
import { G, use } from '../../core/game.mjs';
import * as T from '../../core/time.mjs';
import * as S from '../../sim/index.mjs';
import * as A from '../../sim/acts.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
const each = (T, f) => Object.fromEntries(Object.entries(T).map(([id, e]) => [id, { ...e, ...f(e, id) }]));

export function curves({ head, ok, alike, raw }) {
  head('Numbers that go with the years');
  const play = (game, months, watch) => {
    const undo = game && use({ ...G, ...game });
    try {
      const w = S.start(copy(raw));
      for (let i = 0; i < months; i++) {
        S.month(w);
        watch?.(w);
      }
      return w;
    } finally {
      undo?.();
    }
  };
  {
    // Every number in the game as a curve that stays where it is
    const flat = n => (n == null ? {} : { 1904: n, 1950: n }),
      of = (e, L) => Object.fromEntries(L.filter(k => e[k] != null).map(k => [k, flat(e[k])])),
      all = {
        goods: each(G.goods, e => of(e, ['price', 'bought'])),
        trades: each(G.trades, e => of(e, ['work', 'hands'])),
        land: each(G.land, e => of(e, ['tonnes', 'work'])),
      };
    ok(
      `all ${Object.values(all).reduce((n, T) => n + Object.keys(T).length, 0)} entries as curves that don't move: the same three years`,
      JSON.stringify(play(all, 36)) === JSON.stringify(play(null, 36)),
    );
  }
  {
    const before = G.trades['linen mill'].work,
      game = {
        goods: each(G.goods, (e, id) => (id === 'cloth' ? { price: { 1904: 140, 1908: 90 } } : {})),
        trades: each(G.trades, (e, id) =>
          id === 'linen mill'
            ? { work: { 1904: before, 1908: before / 2 } }
            : id === 'cycle works'
              ? { years: { from: 1907, usual: 1908 } }
              : {},
        ),
      },
      seen = [],
      undo = use({ ...G, ...game });
    try {
      const w = S.start(copy(raw)),
        mill = Object.values(w.firms).find(f => f.way === 'linen mill'),
        had = [mill.use.flax, mill.work, mill.other],
        plot = Object.values(w.plots).find(
          p => !p.building && p.owner === 'administration' && A.quote(w, 'build', { plot: p.id, way: 'foundry' }).ok,
        ),
        can = () => A.quote(w, 'build', { plot: plot?.id, way: 'cycle works' }).why;
      seen.push(can());
      for (let i = 0; i < 58; i++) S.month(w);
      seen.push(can());
      ok(
        'the price Outside follows its curve, from 140 to 90 pounds in four years',
        Math.abs(w.econ.world.cloth / 90 - 1) < 0.2 && S.listed(w, 'cloth') === 90,
        `£${w.econ.world.cloth.toFixed(0)}`,
      );
      alike(
        'a mill that stands keeps the numbers it was built with, and a new one would need half the work',
        [[mill.use.flax, mill.work0, mill.other], +(S.recipe(w, 'linen mill').work / before).toFixed(3)],
        [had, 0.5],
      );
      ok(
        'nobody can begin a trade before its time',
        /knows how/.test(seen[0]) && !/knows how/.test(seen[1]),
        seen.map(s => s.slice(0, 60)).join(' | '),
      );
      // Held at 1906, the list goes back to that year and stays there; a player's freeze is one of these
      const x = { ...w, t: 10 };
      T.bend(G, x, 'player', { at: 1906 });
      for (let i = 0; i < 48; i++) (T.tick(G, x), x.t++);
      ok('and with the state of the art held at 1906 it stays at 115', Math.abs(S.listed(x, 'cloth') - 115) < 0.5);
    } finally {
      undo();
    }
  }
}

// A road is laid with what is usual on the day when as much of it has been mended as there is of it: sim/renewal.mjs
export function relaid({ head, ok, raw, TAR }) {
  head('Roads laid anew, in a game with tar roads');
  const undo = use(TAR);
  try {
    const play = (years, hold) => {
      const w = S.start(copy(raw)),
        // the mod leaves tracks as they are
        roads = Object.values(w.roads).filter(l => !['rail', 'track'].includes(l.mode)),
        seen = [];
      if (hold) T.bend(G, w, 'player', { at: hold, strands: ['streets'] });
      let wrong = '';
      for (let i = 0; i < years * 12; i++) {
        const was = roads.map(l => [l.surface, l.made?.at]);
        S.month(w);
        T.tick(G, w);
        roads.forEach((l, k) => {
          if (l.surface !== was[k][0] && l.made.at === was[k][1]) wrong ||= `${l.id} turned overnight`;
          if (l.surface !== was[k][0] && was[k][0] === TARRED) wrong ||= `${l.id} went back`;
        });
        if (i % 60 === 59) seen.push(roads.filter(l => l.surface === TARRED).length);
      }
      const inTown = Object.values(w.streets).filter(s => s.road && s.surface === TARRED).length;
      return { seen, wrong, inTown, all: roads.length };
    };
    const a = play(35),
      b = play(20, 1906);
    ok(
      'road by road from 1908, each when it is laid anew, and none goes back',
      !a.wrong && a.seen[0] === 0 && a.seen.at(-1) === a.all && a.seen.every((n, i) => !i || n >= a.seen[i - 1]),
      a.wrong ||
        `of ${a.all} roads every five years: ${a.seen.join(', ')}; ${a.inTown} stretches in the towns with them`,
    );
    ok('with streets held at 1906 none ever has tar', !b.wrong && b.seen.every(n => !n), b.seen.join(', '));
  } finally {
    undo();
  }
}
const TARRED = 'tar-roads:tar';
