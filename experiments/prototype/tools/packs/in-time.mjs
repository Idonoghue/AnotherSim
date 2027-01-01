// The part of tools/packs-check.mjs that is about time: does the one way of choosing choose as the game of today does,
// and do clocks, freezes, breaks and timelines do what contracts/time.d.ts says?
import * as R from '../../record.mjs';
import * as S from '../../sim/index.mjs';
import * as T from '../../core/time.mjs';
import { load } from '../../core/packs.mjs';
import { events } from '../../core/events.mjs';
import { due, post } from '../../trade/offers.mjs';
import { opinion } from '../../trade/garside.mjs';
import { docket } from '../../trade/letters.mjs';
import { inspect } from '../../page/inspect.mjs';
import { show } from '../../page/words.mjs';
import { raise } from '../../raise.mjs';
import { remember } from '../../core/looks.mjs';
import { ADDED } from '../../kits/index.mjs';
import { ADD as HOMES } from '../../kits/homes.mjs';
import { signNo, SIGNS } from '../../kits/signs.mjs';
import { usual, SURFACES } from '../../kits/land-ground.mjs';
import { STREET, srgb } from '../../../buildings/shade.mjs';
import { pick, pickStyle, signOf, SURFACE } from './as-it-was.mjs';
import { door, quote } from '../../sim/handed.mjs';
import { play } from './economy.mjs';
import { run, holes } from './years.mjs';
import { tryKit } from './kits.mjs';
import { pour } from './pour.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
const short = id => id.split(':').at(-1);
// A world that is nothing but a date
const day = (year, seed = 1) => ({ seed, t: 0, firms: {}, starts: [year, 1] });

export function inTime({ head, ok, alike, base, MODS, raw, w, triangles }) {
  const B = load([base], { scenario: '1904' });
  const ALL = load([base, ...Object.values(MODS)], { scenario: '1904' });
  const TAR = load([base, MODS['tar-roads']], { scenario: '1904' });
  const BREAK = load([base, MODS['great-break']], { scenario: '1904' });
  const say = text => console.log(`        ${text}`);

  // ---- The base pack alone
  head('One way of choosing, and the base pack in it');
  {
    const off = {};
    let n = 0,
      early = 0;
    for (const [id, k] of Object.entries(ADDED)) {
      if (!B.kits[id]) continue;
      const first = Math.min(...Object.values(k.styles).map(s => s.built[0]));
      for (let y = first; y <= 1960; y += 3)
        for (const [a, b] of [
          [1, 1],
          [0.7, 0.7],
          [1.2, 1.2],
        ])
          for (let i = 0; i < 25; i++) {
            const t = (i + 0.37) / 25,
              [W, D] = [k.W * a, k.D * b],
              today =
                id in HOMES
                  ? pick(() => t, k.styles, { built: y }, W)
                  : pickStyle(() => t, k.styles, { built: y }, W, D),
              mine = T.pick(B, day(y), B.kits[id].styles, 'x', {
                strand: 'building',
                throw: t,
                fits: s => W >= (B.kits[id].styles[s].front ?? 0) && D >= (B.kits[id].styles[s].deep ?? 0),
              });
            n++;
            if (mine?.id !== today) (off[id] ??= []).push(`${y} ${t} ${today} not ${mine?.id}`);
          }
    }
    for (const b of Object.values(raw.buildings))
      if (ADDED[b.kit] && b.built < Math.min(...Object.values(ADDED[b.kit].styles).map(s => s.built[0]))) early++;
    ok(
      `the look of ${Object.keys(ADDED).length} kits, ${n.toLocaleString('en-GB')} times from their first year to 1960`,
      !Object.keys(off).length,
      Object.entries(off)
        .map(([k, L]) => `${k} ${L.length}: ${L[0]}`)
        .join('; ') || (early ? `${early} buildings of the first day are older than any look of theirs` : ''),
    );
  }
  {
    // Written down when it goes up, and drawn from what is written. On the first day, before anything is renewed
    const w = raw;
    const standing = R.buildingsIn(w),
      bare = standing.filter(b => !b.made?.whole.look || b.style);
    ok(
      `each of ${standing.length} buildings says what it looks like`,
      !bare.length,
      bare
        .slice(0, 3)
        .map(b => b.id)
        .join(', '),
    );
    // As an older save has it: nothing written down but a style here and there. What is worked out is what was written
    const GIVEN = ['terrace', 'farmyard', 'common', 'cottage'],
      old = copy(w);
    for (const b of Object.values(old.buildings)) {
      if (GIVEN.includes(b.kit)) b.style = b.made.whole.look;
      delete b.made;
    }
    const same = Object.keys(ADDED).flatMap(k => standing.filter(b => b.kit === k).slice(0, 2)),
      undrawn = same.filter(b => triangles(raise(old, b.id)) !== triangles(raise(w, b.id)));
    ok(
      'one of an older save is drawn as it always was',
      !undrawn.length && same.length > 15,
      undrawn.map(b => b.kit).join(', ') || `${same.length} buildings`,
    );
    remember(old);
    const off = Object.values(w.buildings).filter(b => R.mark(old.buildings[b.id]) !== R.mark(b));
    ok(
      'and when it is opened it gets the very same looks and signs',
      !off.length,
      off
        .slice(0, 3)
        .map(b => `${b.id}: ${R.mark(old.buildings[b.id])} for ${R.mark(b)}`)
        .join('; '),
    );
  }
  {
    const w = raw,
      L = Object.values(w.buildings).filter(b => b.gone == null),
      off = L.filter(b => signNo(b.made.sign?.look) !== signOf(w, b));
    ok(
      `the sign on each of ${L.filter(b => b.made.sign).length} walls, none twice in a street`,
      !off.length && Object.keys(B.signs).length === SIGNS.length,
      off.map(b => b.id).join(', '),
    );
  }
  {
    const off = Object.keys(SURFACE).filter(
      c => T.choose(B, w, c, 'x')?.id !== SURFACE[c] || (c !== 'hard road' && usual({ cls: c }).surface !== SURFACE[c]),
    );
    ok('what a road, a hard road, a street, a lane, steps and a path are laid with', !off.length, off.join(', '));
    const like = ['cinder', 'setts', 'gravel'].filter(s => T.choose(B, w, 'street', 'x', { like: s }).id !== s);
    ok('a new street is laid as the one beside it', !like.length, like.join(', '));
    const rows = Object.entries(B.surfaces).filter(
      ([id, s], i) =>
        Object.keys(STREET)[i] !== id ||
        s.look.pattern !== STREET[id].type ||
        srgb(parseInt(s.look.colour.slice(1), 16)).some((v, k) => Math.abs(v - STREET[id].c[k]) > 0.004),
    );
    ok(
      `${Object.keys(B.surfaces).length} surfaces are the rows of the table that the shader has`,
      !rows.length && !!SURFACES,
      rows.map(q => q[0]).join(', '),
    );
  }
  {
    // Landlords go by the money, as in sim/index.mjs
    const off = [];
    let n = 0;
    for (const p of Object.values(w.plots).filter(
      p => p.gone == null && !p.building && ['home', 'shop'].includes(p.use),
    )) {
      const worth = k => {
        const homes = S.homesOn(w, p, k);
        return homes ? S.back(w, p.place, k, homes, p.price ?? 0) : -1;
      };
      const kits = ['terrace', 'cottage'],
        today = kits.filter(k => worth(k) > 0).sort((a, b) => worth(b) - worth(a))[0],
        mine = T.choose(B, w, 'home', p.id, { fits: k => kits.includes(k) && worth(k) > 0, worth });
      n++;
      if (mine?.id !== today) off.push(`${p.id}: ${mine?.id} for ${today}`);
    }
    ok(`the house that pays best, on ${n} free plots`, !off.length && n > 20, off.slice(0, 3).join('; '));
    const rows = Object.values(w.buildings).filter(
      b => b.kit === 'terrace' && b.gone == null && R.neighbour(w, b.plot, 'terrace'),
    );
    ok(
      'a row that joins another is built to match it, in fashion or not',
      rows.length > 3 &&
        rows.every(b => {
          const like = R.neighbour(w, b.plot, 'terrace');
          return [1904, 1950].every(
            y => T.pick(B, day(y), B.kits.terrace.styles, b.id, { strand: 'building', like }).id === like,
          );
        }),
      `${rows.length} rows`,
    );
  }
  {
    // The whole month with time in it, against the month without
    const [a, b] = [S.start(copy(raw)), S.start(copy(raw))],
      g = door(b, B),
      told = [];
    let slumps = 0;
    for (let i = 0; i < 60; i++) {
      S.month(a, { due });
      S.month(b, {
        due: w => {
          due(w);
          told.push(...events(w, g, B));
        },
      });
      T.tick(B, b);
      if (
        /ordering less|Buyers Outside/.test(
          a.econ.news
            .filter(e => e.t === a.t)
            .map(e => e.text)
            .join(),
        )
      )
        slumps++;
    }
    const { events: _, ...rest } = b;
    ok(
      'an ordinary world has no table for time, and five years go on exactly as today',
      b.time === undefined && JSON.stringify(rest) === JSON.stringify(a),
      `${told.length} things told${slumps ? `, ${slumps} of them a slump` : ''}`,
    );
  }

  // ---- Clocks
  head('Clocks');
  {
    const x = copy(raw);
    x.starts = [1930, 9];
    S.start(x);
    show(x);
    const first = R.date(x);
    for (let i = 0; i < 40; i++) S.month(x, { due: post });
    const said = [
        ...x.trade.letters.flatMap(l => [l.text, opinion(x, l), docket(x, l, l.to)]),
        ...x.econ.news.map(e => e.text),
        ...x.econ.issues.map(q => JSON.stringify(q)),
        ...Object.keys(x.firms).map(firm => inspect(x, { firm })),
      ].join(' '),
      years = [...said.matchAll(/\b19\d\d\b/g)].map(m => +m[0]);
    show({});
    ok(
      'a game may begin in September 1930, and nobody in it takes it for 1904',
      first.year === 1930 && first.month === 8 && years.length > 2 && years.every(y => y >= 1930 && y <= 1934),
      `${years.length} years named in ${Math.round(said.length / 1000)} thousand letters, from ${Math.min(...years)} to ${Math.max(...years)}`,
    );
  }
  {
    const x = day(1904),
      g = door(x, TAR),
      art = s => +T.art(TAR, x, s).toFixed(2);
    const months = n => {
      for (let i = 0; i < n; i++) {
        T.tick(TAR, x);
        x.t++;
      }
    };
    quote(TAR, 'freeze', x, { year: 1912 }, g);
    TAR.acts.freeze.plan(x, { year: 1912 }, g).do();
    months(12 * 46);
    const frozen = [g.year, art('streets'), art('building')];
    T.bend(TAR, x, 'war', { pace: 0, strands: ['streets'], months: 24 });
    TAR.acts['let-go'].plan(x, {}, g).do();
    const then = art('streets');
    months(1);
    const still = [art('streets'), art('building')];
    months(12 * 5 - 1);
    alike(
      'frozen at 1912 the calendar goes on to 1950; let go, it moves on from there, but for what somebody else holds',
      [frozen, then, still, [art('streets'), art('building')]],
      [[1950, 1912, 1912], 1912, [1912, 1912.08], [1915, 1917]],
    );
    const y = day(1904);
    T.bend(TAR, y, 'player', { at: 1912 });
    for (let i = 0; i < 400; i++) (T.tick(TAR, y), y.t++);
    const again = copy(y);
    for (const q of [y, again]) for (let i = 0; i < 50; i++) (T.tick(TAR, q), q.t++);
    alike('a saved game goes on with the same clocks', T.art(TAR, again, 'goods'), T.art(TAR, y, 'goods'));
    const roads = y =>
      Array.from({ length: 300 }, (_, i) => T.choose(TAR, day(y), 'road', `r${i}`).id === 'tar-roads:tar');
    const L = [1907, 1908, 1912, 1916, 1920, 1925, 1935, 1950].map(roads);
    ok(
      'tar grows more usual, and no road goes back to gravel for it',
      L.every((q, i) => !i || q.every((on, k) => on || !L[i - 1][k])) &&
        !L[0].some(Boolean) &&
        L.at(-1).filter(Boolean).length > 260 /* 12 of 13 */,
      `in the hundred, 1907 to 1950: ${L.map(q => Math.round(q.filter(Boolean).length / 3)).join(', ')}`,
    );
    const other = Object.keys(ALL.jobs).filter(j => B[ALL.jobs[j].from] && Object.keys(T.forJob(B, j)).length);
    const turned = other.flatMap(j =>
      Array.from({ length: 60 }, (_, i) => [
        T.choose(B, day(1925), j, `t${i}`).id,
        T.choose(ALL, day(1925), j, `t${i}`).id,
      ]).filter(([a, b]) => a !== b && !b.includes(':')),
    );
    ok("a mod that is added turns things only to what is the mod's own", !turned.length, turned.slice(0, 3).join('; '));
  }

  // ---- Timelines
  head('Timelines');
  {
    const pack = (id, x = {}) => ({
      manifest: { id, name: id, version: '1.0.0', needs: { base: '1' }, ...x },
      scripts: {},
      words: { en: { say: { [`${id}`]: `It is ${id}` } } },
    });
    const turn = (id, parents, years, more = {}) =>
      pack(id, {
        timelines: { [`${id}land`]: {} },
        events: {
          [`to-${id}`]: {
            ...(parents ? { parents } : {}),
            ...(parents && parents[0] !== 'history' ? { timeline: parents[0] } : {}),
            years,
            chance: 0.03,
            once: true,
            tells: id,
            does: [{ divert: `${id}land` }],
          },
        },
        ...more,
      });
    const wrong = (what, p, re) => {
      const q = load([base, ...p]).told.map(q => q.text);
      ok(
        what,
        q.some(t => re.test(t)),
        q[0] ?? 'nothing was said',
      );
    };
    wrong(
      'an event that diverts and names no parents',
      [turn('ash', null, { from: 1910 })],
      /events\.to-ash\.parents.*expected the timelines from which/,
    );
    wrong(
      'or one that nobody defines',
      [turn('ash', ['histroy'], { from: 1910 })],
      /parents.*"histroy".*Did you mean "history"/,
    );
    // Played for sixty years by the dice of six games, each in both orders of loading
    const paths = L => {
      const G = load([base, ...L]);
      if (G.packs.length !== L.length + 1) throw Error(G.told.map(q => q.text).join('\n'));
      return [1, 2, 3, 4, 5, 6].map(seed => {
        const x = day(1904, seed),
          mine = { ...G, events: Object.fromEntries(Object.entries(G.events).filter(([k]) => k.includes(':'))) };
        x.econ = { news: [] };
        const g = door(x, G);
        let told = 0;
        for (; x.t < 720; x.t++) {
          told += events(x, g, mine).length;
          T.tick(G, x);
        }
        // Whoever has no turn is not told of either
        if (told !== (x.time?.path.length ?? 1) - 1)
          throw Error(`${told} told, and the path is ${JSON.stringify(x.time?.path)}`);
        return (x.time?.path ?? [{ on: 'history' }]).map(q => short(q.on)).join(' > ');
      });
    };
    const both = (what, a, b, right) => {
      const [p, q] = [paths([a, b]), paths([b, a])];
      ok(what, JSON.stringify(p) === JSON.stringify(q) && p.every(right), [...new Set([...p, ...q])].join(' | '));
    };
    const ash = turn('ash', ['history'], { from: 1910, usual: 1911 });
    both(
      'a mod that builds on another: its turn comes only once the first has',
      ash,
      turn('oak', ['ash:ashland'], { from: 3, usual: 4 }, { needs: { base: '1', ash: '1' } }),
      p => !/oak/.test(p) || /ashland > oakland/.test(p),
    );
    both(
      "two that don't know of each other, both from history: one comes, and the other never",
      ash,
      turn('elm', ['history'], { from: 1910, usual: 1911 }),
      p => p.split(' > ').length === 2,
    );
  }
  {
    // What was to come in two years, and a freeze, when the world turns another way in the meantime
    const x = day(1904);
    T.bend(BREAK, x, 'late', { in: 24, divert: 'great-break:salvage' }, ['history']);
    T.bend(BREAK, x, 'player', { at: 1905, strands: ['streets'] });
    T.bend(BREAK, x, 'player', { at: 1912, strands: ['goods'] });
    for (; x.t < 18; x.t++) T.tick(BREAK, x);
    const G = { ...BREAK, timelines: { ...BREAK.timelines, other: {} } };
    T.divert(G, x, 'other');
    for (; x.t < 18 + 24; x.t++) T.tick(G, x);
    alike(
      'a turn that was still to come from history has no effect on another timeline, and a frozen strand stays frozen there',
      [x.time.path.map(q => q.on), T.art(G, x, 'streets'), T.art(G, x, 'goods')],
      [['history', 'other'], 0, 2],
    );
  }
  {
    const q = run(BREAK, { from: 1892, to: 1962, fork: { at: 1912, event: 'great-break:break' } });
    const on = (id, a, b) => (q.chosen[id] || []).filter(c => c.date >= a && c.date < b).length;
    const heard = q.told.filter(e => /^harvest/.test(e.event) && e.on !== 'history');
    ok(
      'the great break: nothing of its own on the day, no terraces while there is no glass, and they come back',
      on('great-break:patched house', 1912, 1913) === 0 &&
        on('terrace', 1912, 1921) === 0 &&
        on('villa', 1912, 1921) === 0 &&
        on('terrace', 1921, 1962) > 0 &&
        on('great-break:rubble', 1912, 1962) > 20 &&
        !q.chosen['great-break:motor-body house'],
    );
    ok(
      'and the paper goes on in the old words for ten years at least',
      heard.length > 3 &&
        heard.filter(e => e.year < 10).every(e => /^The harvest was/.test(e.text)) &&
        heard.some(e => /^Thin/.test(e.text)),
      heard.find(e => /^Thin/.test(e.text))?.text,
    );
    const late = run(BREAK, { from: 1920, to: 1962, fork: { at: 1940, event: 'great-break:break' } });
    ok(
      'diverted in 1940 there are motor bodies to live in',
      (late.chosen['great-break:motor-body house'] || []).length > 5,
    );
    // How a scenario may begin, and what a timeline leaves behind
    const own = load([
      base,
      {
        manifest: {
          id: 'own',
          name: 'own',
          version: '1.0.0',
          needs: { base: '1' },
          timelines: { moon: { alone: true }, isle: { carries: ['streets'], strands: { paper: null, speech: 5 } } },
          surfaces: {
            glass: { timeline: 'moon', for: ['road'], look: { pattern: 'flags', colour: '#445566' } },
            shell: {
              timeline: 'any',
              years: { from: 1950, usual: 1950 },
              for: ['path'],
              look: { pattern: 'macadam', colour: '#c8c0b0' },
            },
          },
        },
        scripts: {},
        words: {},
      },
    ]);
    const m = day(1904),
      i = day(1904),
      f = day(1930);
    T.begin(own, m, { on: 'own:moon', year: 30, behind: { streets: 4 } });
    T.divert(own, i, 'own:isle');
    const z = day(1904);
    T.divert(own, z, 'own:moon');
    i.t = 48;
    const four = T.shows(own, i, 'speech');
    i.t = 120;
    T.begin(own, f, { frozen: { building: 1912 } });
    T.tick(own, f);
    f.t++;
    alike(
      'a scenario on a timeline of its own, one that is behind, one frozen; what is carried over, and what shows later or never',
      [
        [
          T.on(m),
          T.art(own, m, 'goods'),
          T.art(own, m, 'streets'),
          T.choose(own, m, 'road', 'x')?.id,
          T.choose(own, m, 'lamp', 'x'),
        ],
        [T.choose(own, i, 'road', 'x')?.id, T.choose(own, i, 'lamp', 'x')?.id, T.choose(own, i, 'home', 'x')],
        T.choose(own, z, 'lamp', 'x'),
        [four, T.shows(own, i, 'speech'), T.shows(own, i, 'paper'), T.art(own, i, 'paper'), T.art(own, i, 'speech')],
        [T.art(own, f, 'building'), +T.art(own, f, 'goods').toFixed(2)],
        [
          'own:shell' === T.choose(own, day(1951), 'path', 'y7')?.id ||
            'own:shell' === T.choose(own, day(1951), 'path', 'y8')?.id,
          T.choose(own, day(1949), 'path', 'y7')?.id,
        ],
      ],
      [
        ['own:moon', 30, 26, 'own:glass', null],
        ['gravel', 'gas', null],
        null,
        ['history', 'own:isle', 'history', 1904, 10],
        [1912, 1930.08],
        [true, 'earth'],
      ],
    );
    // Real history can go on where it was left
    const x = day(1912);
    T.divert(BREAK, x, 'great-break:salvage');
    x.t = 300;
    const back = T.divert(BREAK, x, 'history', { from: ['great-break:salvage'] });
    alike(
      'taken up again after 25 years, history goes on from 1912',
      [back, T.art(BREAK, x, 'goods'), Math.floor(T.calendar(x))],
      [true, 1912, 1937],
    );
    const rubble = () => +T.stands(BREAK, x, 'streets', BREAK.surfaces['great-break:rubble']).w.toFixed(2);
    const goes = [rubble()];
    for (const t of [360, 600]) goes.push(((x.t = t), rubble()));
    alike('and what was learnt on the way round goes out by and by', goes, [1, 0.67, 0.04]);
  }

  // ---- Does the check find what it is for?
  head('What the check of a mod finds');
  {
    const pack = x => ({
      manifest: { id: 'bad', name: 'bad', version: '1.0.0', needs: { base: '1' }, ...x },
      scripts: {},
      words: {},
      dir: 'bad',
    });
    const gone = load([base, pack({ changes: { 'surfaces/setts': { years: { until: 1920 }, needs: ['stone'] } } })]);
    const h = holes(gone, 'history', { cut: true });
    ok(
      'a job with nothing to choose',
      h.some(q => q.job === 'main' && q.none.length > 50),
      h.map(q => `${q.job} ${q.none.length} years`).join(', '),
    );
    const step = pack({});
    step.scripts['steps/paint'] = {
      after: 'letters',
      writes: ['buildings'],
      run: w => {
        if (w.t === 15) Object.values(w.buildings).find(b => b.kit === 'cottage').kit = 'villa';
      },
    };
    const q = play(load([base, step], { scenario: '1904' }), ['bad'], { months: 24 });
    ok(
      'a house that a step turned into another overnight',
      q.wrong.some(t => /turned from cottage .* to villa .* without having been made anew/.test(t)),
      q.wrong[0],
    );
    const kit = pack({ kits: { shed: { size: [12, 12] } } });
    kit.scripts['drawings/shed'] = (s, r, W, D, st) => (st.year > 1920 ? 5 : 4);
    const K = load([base, kit]),
      undo = pour(K, ['bad']),
      t = tryKit(K, 'bad:shed');
    undo();
    ok(
      "a drawing that asks for today's year",
      t.wrong.some(x => /isn't told st\.year/.test(x)),
      t.wrong[0],
    );
  }
}
