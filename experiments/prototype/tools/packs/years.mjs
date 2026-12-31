// The years played through quickly, without the economy: every road, street, house, shop, sign, lamp and form of the
// region is made anew when its life is over, with whatever is right by then (core/time.mjs). For tools/mod.mjs and
// tools/packs-check.mjs.
//   run(game, { from, to, seed, cut: [year, year], fork: { at, event | to } }) -> what was chosen when, what stood,
//     what there was nothing for, what was told
//   says(game, mod, forks) -> { says: [[tag, text], ...], told }      what tools/mod.mjs says of a mod's years
import { raw } from './economy.mjs';
import { events, likely } from '../../core/events.mjs';
import * as T from '../../core/time.mjs';
import { tradeOf } from '../../kits/homes-shop.mjs';
import { door } from './door.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
const HOMES = ['cottage', 'terrace', 'villa'];
// Does it fit the plot, and does anybody live in it? The village pump stands on a plot for homes too
const room = (G, { job, plot }, id) =>
  G.jobs[job].from !== 'kits' ||
  ((job !== 'home' || !!G.kits[id].homes) &&
    (!plot || G.kits[id].size.every((v, i) => v * (G.kits[id].stretch?.[0] ?? 0.75) <= plot[i] + 0.01)));
// Whose strand is asked for what can be chosen. null: that of its job
const CHOSEN = {
  goods: 'goods',
  trades: 'works',
  kits: null,
  surfaces: null,
  materials: null,
  signs: null,
  lamps: null,
  forms: null,
  events: 'events',
};
const strandOf = (G, kind, e) => CHOSEN[kind] ?? G.jobs[[e.for ?? 'works'].flat()[0]]?.strand ?? 'building';
// An entry, and the styles on its card
const looks = (id, e) => [[id, e], ...Object.entries(e.styles || {}).map(([n, q]) => [`${id}/${n}`, q])];
const diverts = e => (e.does || []).some(d => d.divert || d.short || d.pace != null || d.at != null);

export function run(G, { from = 1890, to = 1960, seed = 1, cut, fork } = {}) {
  const w = copy(raw);
  w.seed = seed;
  w.starts = [from, 1];
  w.t = 0;
  w.econ = { harvest: 1, slump: { left: 0 }, sites: [], news: [], at: {} };
  // What turns the world is done when it is asked for, so that each course is played by itself
  const quiet = { ...G, events: Object.fromEntries(Object.entries(G.events).filter(([, e]) => !diverts(e))) };
  const g = door(w, quiet);
  const chosen = {}, // id: [{ year of its own, on which timeline, which job }]
    gaps = {},
    open = new Set(), // what could have been chosen at some time
    told = [],
    stood = [],
    mute = new Set();
  const surfaces = G.surfaces,
    filled = Object.fromEntries(Object.keys(G.jobs).map(j => [j, G[G.jobs[j].from] ? T.forJob(G, j) : {}]));

  // ---- What there is on the first day
  const things = [];
  const add = (key, job, more = {}) => {
    const q = { key, job, n: 0, ...more };
    // It was made some time ago, by its own life
    const [, b] = G.jobs[job].lasts;
    q.due = Math.round(12 * (q.first ?? T.throwOf(seed, 'first', key) * Math.min(b, T.life(G, w, job, key))));
    things.push(q);
    return q;
  };
  for (const r of Object.values(w.roads)) add(r.id, 'road', { look: 'gravel', km: r.km });
  for (const s of Object.values(w.streets)) {
    if (s.road || s.gone != null) continue;
    const km =
      s.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - s.pts[i - 1][0], p[1] - s.pts[i - 1][1]) : 0), 0) / 1000;
    add(s.id, s.cls === 'road' ? 'main' : s.cls, { look: s.surface, km });
  }
  for (const b of Object.values(w.buildings)) {
    const job = HOMES.includes(b.kit) ? 'home' : ['shop', 'inn'].includes(b.kit) ? b.kit : null;
    if (!job) continue;
    const plot = G.kits[b.kit].size;
    add(b.id, job, {
      look: b.kit,
      plot,
      first: Math.max(b.built + T.life(G, w, job, b.id) - from, 30 * T.throwOf(seed, 'old', b.id)),
    });
    for (const part in G.jobs)
      if (G.jobs[part].part && part !== 'sign' && Object.keys(filled[part]).length)
        add(`${b.id} ${part}`, part, { look: 'as the kit draws it' });
    if (b.kit === 'shop') add(`${b.id} sign`, 'sign', { kind: tradeOf(b.seed) });
  }
  for (let i = 0; i < 20; i++) add(`lamp ${i}`, 'lamp', { look: 'gas' });
  for (const job of ['letter', 'agreement', 'editor', 'clerk']) add(job, job);
  for (const job in G.jobs) if (job.includes(':')) for (let i = 0; i < 10; i++) add(`${job} ${i}`, job);

  const own = s => T.art(G, w, s);
  const note = (id, job, s) => {
    const on = T.shows(G, w, s),
      leg = (w.time?.path ?? [{ on }]).findLastIndex(q => q.on === on); // it may be on one of them twice
    (chosen[id] ??= []).push({ year: own(s), on, leg, job, date: T.calendar(w) });
  };
  const renew = q => {
    const J = G.jobs[q.job],
      s = J.strand;
    q.n++;
    let lasts = T.life(G, w, q.job, q.key, q.n);
    if (J.from === 'words') {
      q.made = T.made(G, w, s);
      if (q.job === 'editor') (w.office ??= {}).editor = q.made;
    } else {
      const got =
        q.job === 'works'
          ? T.stands(G, w, s, G.kits[q.kit])?.w
            ? { id: q.kit }
            : null
          : q.job === 'sign'
            ? T.pick(
                G,
                w,
                Object.fromEntries(Object.entries(G.signs).filter(([, e]) => e.for.includes(q.kind) && !e.owner)),
                q.key,
                { strand: s },
              )
            : T.choose(G, w, q.job, q.key, { fits: id => room(G, q, id) });
      if (!got) (gaps[q.job] ??= []).push({ year: own(s), on: T.shows(G, w, s), cut: !!w.time?.short.length });
      else {
        q.look = got.id;
        q.made = T.made(G, w, s, got.id);
        note(got.id, q.job, s);
        if (got.why === 'given up') q.again = true;
        lasts /= surfaces[got.id]?.wears && J.from === 'surfaces' ? surfaces[got.id].wears : 1;
        const styles = J.from === 'kits' && G.kits[got.id].styles;
        const style = styles && T.pick(G, w, styles, q.key, { strand: s });
        if (style) {
          q.style = style.id;
          note(`${got.id}/${style.id}`, q.job, s);
        }
      }
    }
    q.due = w.t + Math.max(1, Math.round(lasts * 12));
  };

  // What is told, and in which of its wordings
  const hear = e => {
    const L = G.words.say[e.tells],
      which = Array.isArray(L)
        ? T.wording(
            G,
            w,
            'editor',
            w.office?.editor ?? { at: from },
          )(
            e.tells,
            L.map((q, i) => ({ ...q, say: i })),
          )
        : 0;
    told.push({
      ...e,
      which,
      date: T.calendar(w),
      year: T.yearOn(G, w, 'events', T.on(w)),
      on: T.on(w),
      text: g.say({ say: e.tells, ...e.facts }),
    });
  };

  // ---- Month by month
  let made = 0,
    forked = false;
  for (; T.calendar(w) < to;) {
    const year = T.calendar(w),
      first = w.t % 12 === 0;
    if (first)
      for (const kind in CHOSEN)
        for (const id in G[kind])
          for (const [k, x] of looks(id, G[kind][id]))
            if (kind === 'events' ? likely(G, w, id, x) : T.stands(G, w, strandOf(G, kind, G[kind][id]), x)?.w)
              open.add(`${kind} ${k}`);
    // Which wordings somebody who learnt to write this year might use
    if (first)
      for (const [key, L] of Object.entries(G.words.say))
        if (Array.isArray(L))
          for (let i = 0; i < 5; i++)
            open.add(
              `words ${key} ${T.wording(
                G,
                w,
                `${year} ${i}`,
                T.made(G, w, 'speech'),
              )(
                key,
                L.map((_, i) => ({ ..._, say: i })),
              )}`,
            );
    if (first) {
      w.econ.harvest = 0.78 + 0.4 * T.throwOf(seed, 'harvest', Math.floor(year));
      w.econ.slump.left = T.throwOf(seed, 'slump', Math.floor(year)) < 0.12 ? 12 : 0;
      for (let i = 0; i < 4; i++) {
        const q = add(`new ${made++}`, 'home', {
          plot: [
            [12, 26],
            [24, 25],
            [24, 25],
            [18, 30],
          ][i],
          first: 0,
        });
        q.due = w.t;
      }
    }
    // A works a year of each trade that the mods bring. Which look it gets is all that is asked here
    if (first)
      for (const id of Object.keys(G.trades).filter(k => k.includes(':')))
        if (T.throwOf(seed, 'built', id, year) < (T.stands(G, w, 'works', G.trades[id])?.w ?? 0))
          add(`${id} of ${year}`, 'works', { kit: G.trades[id].kit, first: 0 }).due = w.t;
    if (cut && first && Math.floor(year) === cut[0])
      T.bend(G, w, 'cut', { short: 'all', months: 12 * (cut[1] - cut[0]) });
    if (fork?.via && !w.time && year >= 1912 && !forked) T.divert(G, w, fork.via);
    if (fork && !forked && year >= fork.at) {
      forked = true;
      const e = G.events[fork.event];
      if (e) {
        hear({ event: fork.event, from: e.from, tells: e.tells, facts: {} });
        for (const deed of e.does) T.bend(G, w, fork.event, deed, e.parents);
      } else T.divert(G, w, fork.to);
    }
    for (const q of things) if (q.due <= w.t) renew(q);
    for (const id in quiet.events) {
      // One at a time, so that an event which asks the economy doesn't silence the others
      if (mute.has(id)) continue;
      try {
        for (const e of events(w, g, { ...quiet, events: { [id]: quiet.events[id] } }, true)) hear(e);
      } catch {
        mute.add(id);
      }
    }
    if (w.t % 60 === 0) {
      const at = {};
      for (const q of things) {
        const o = (at[q.job] ??= {});
        o[q.look] = (o[q.look] || 0) + (q.job === 'road' ? q.km : 1);
      }
      stood.push({
        date: Math.round(year),
        on: T.on(w),
        year: T.yearOn(G, w, 'streets', T.on(w)),
        at,
        short: !!w.time?.short.length,
      });
    }
    T.tick(G, w);
    w.t++;
  }
  return { w, things, chosen, open, gaps, told, stood };
}

// For every job that has entries: the years in which there is nothing for it, or only what had been given up
export function holes(G, timeline = 'history', { from = 1890, to = 1960, branch = 1931, cut = false } = {}) {
  const out = [];
  for (const job in G.jobs) {
    if (!G[G.jobs[job].from] || !Object.keys(T.forJob(G, job)).length) continue;
    const bad = { none: [], old: {} };
    for (let y = from; y <= to; y++) {
      const w = { seed: 1, t: 0, firms: raw.firms, starts: [timeline === 'history' ? y : branch, 1] };
      if (timeline !== 'history') {
        T.divert(G, w, timeline);
        w.t = y * 12;
      }
      if (cut) T.bend(G, w, 'cut', { short: 'all' });
      const got = T.choose(G, w, job, 'x', { fits: id => room(G, { job }, id) });
      if (!got) bad.none.push(y);
      else if (got.why === 'given up') (bad.old[got.id] ??= []).push(y);
    }
    if (bad.none.length || Object.keys(bad.old).length) out.push({ job, ...bad });
  }
  return out;
}
export const spans = L => {
  // 1912, 1913, 1914, 1920 -> 1912 to 1914, 1920
  const out = [];
  for (const y of L) out.length && out.at(-1)[1] === y - 1 ? (out.at(-1)[1] = y) : out.push([y, y]);
  return out.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)).join(', ');
};
// How often each was chosen, job by job, by the years of whatever timeline it was on: 1910 1920 | 0 10 20
// rows: { job: [ids] }
export function table(q, rows, step = 10) {
  const at = c => `${c.leg}|${c.on}|${Math.floor(c.year / step) * step}`,
    of = (job, id) => (q.chosen[id] || []).filter(c => c.job === job),
    all = Object.entries(rows).flatMap(([job, ids]) => ids.flatMap(id => of(job, id)));
  if (!all.length) return [];
  const cols = [...new Set(all.map(at))].map(k => k.split('|'));
  cols.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  const on = [...new Set(cols.map(c => `${c[0]}|${short(c[1])}`))].map(k => k.split('|')[1]),
    wide = Math.max(...Object.values(rows).flatMap(ids => ids.map(id => id.length + 2)), on.join(' | ').length),
    line = (name, L) =>
      name.padEnd(wide) +
      L.map((x, i) => (i && cols[i][0] !== cols[i - 1][0] ? '  |' : '') + String(x).padStart(5)).join('');
  return [
    line(
      on.join(' | '),
      cols.map(c => c[2]),
    ),
    ...Object.entries(rows).flatMap(([job, ids]) =>
      ids.some(id => of(job, id).length)
        ? [
            job,
            ...ids.map(id =>
              line(
                `  ${id}`,
                cols.map(c => of(job, id).filter(x => at(x) === c.join('|')).length || '·'),
              ),
            ),
          ]
        : [],
    ),
  ];
}
const short = id => id.split(':').at(-1);
const count = L => L.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {});
const most = L =>
  Object.entries(count(L))
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${n} ${short(k)}`)
    .join(', ') || 'none';
// Kinds whose entries are chosen in these runs
const PLOTS = [
  [12, 26],
  [24, 25],
  [18, 30],
];
const JOBBED = ['kits', 'surfaces', 'materials', 'signs', 'lamps', 'forms'];

// p: the mod, as read() has it
export function says(G, p, forks = []) {
  const out = [],
    runs = [],
    say = (tag, text) => out.push([tag, text]),
    mod = p.manifest.id,
    ours = id => id.split(':')[0] === mod && id.includes(':'),
    // A style that came along with `like` isn't the mod's own
    own = k => {
      const [id, style] = k.split('/'),
        e = p.manifest.kits?.[short(id)] ?? p.scripts.kits?.[short(id)] ?? p.scripts[`kits/${short(id)}`];
      return !style || !!e?.styles?.[style];
    },
    // The only look a kit has needs no line beside the kit's
    several = k => Object.keys(G.kits[k.split('/')[0]].styles).length > 1,
    changed = new Set(Object.keys(G.changed).map(k => k.replace(/^[^/]+\//, '').split('.')[0])),
    // The jobs that something of the mod's has to do with
    jobs = Object.keys(G.jobs).filter(
      j => G[G.jobs[j].from] && (ours(j) || Object.keys(T.forJob(G, j)).some(id => ours(id) || changed.has(id))),
    ),
    go = how => {
      const q = run(G, how);
      runs.push(q);
      return q;
    },
    show = q => {
      const rows = {};
      for (const j of jobs)
        rows[j] = Object.keys(q.chosen)
          .filter(
            id => q.chosen[id].some(c => c.job === j) && (!id.includes('/') || (ours(id) && own(id) && several(id))),
          )
          .sort((a, b) => +ours(a) - +ours(b));
      for (const l of table(q, rows)) say('plain', l);
    },
    // What part of all there is, of a job, is the mod's by such a year
    standing = q => {
      for (const j of jobs) {
        const part = s => {
          const at = Object.entries(s.at[j] ?? {}),
            all = at.reduce((n, [, x]) => n + x, 0);
          return all ? Math.round((100 * at.filter(([id]) => ours(id)).reduce((n, [, x]) => n + x, 0)) / all) : 0;
        };
        const L = q.stood.filter(s => s.date % 10 === 0).map(s => [s.date, part(s)]);
        if (L.some(([, n]) => n) && j !== 'works')
          say('plain', `${j}, of all there are, in the hundred: ${L.map(([y, n]) => `${y} ${n}`).join(', ')}`);
      }
    },
    // Usual, and still seldom chosen
    seldom = (kind, id) => {
      const e = G[kind][id],
        found = {},
        { from, usual } = T.corners(e.years);
      if (!Number.isFinite(from) || !Number.isFinite(usual)) return;
      for (const job of jobs.filter(
        j => G.jobs[j].from === kind && [e.for ?? 'works'].flat().includes(j) && j !== 'works',
      )) {
        const own = (e.timeline ?? 'history') !== 'history' && e.timeline !== 'any',
          w = { seed: 1, t: 0, firms: raw.firms, starts: [own ? 1935 : Math.ceil(usual) + 1, 1] };
        if (own) {
          T.divert(G, w, e.timeline);
          w.t = 12 * (Math.ceil(usual) + 1);
        }
        const L = Array.from(
            { length: 300 },
            (_, i) =>
              T.choose(G, w, job, `s${i}`, { fits: x => room(G, { job, plot: PLOTS[i % PLOTS.length] }, x) })?.id,
          ),
          share = L.filter(x => x === id).length / L.length;
        if (!share || share >= 0.5) continue;
        const often = Math.ceil((9 * (e.often ?? 1) * (1 - share)) / share),
          others = most(L.filter(x => x !== id)).replace(/\d+ /g, n => `${Math.round(+n / 3)} `);
        (found[`${Math.round(100 * share)} in the hundred choose it, beside ${others}`] ??= {
          often,
          jobs: [],
        }).jobs.push(job);
      }
      for (const [what, { often, jobs }] of Object.entries(found))
        // Among many it is right that each is chosen now and then
        say(
          what.split(',').length > 3 ? 'plain' : 'see',
          `${jobs.join(', ')}: in the year after ${short(id)} is usual, ${what}. If it should be the rule, set "often": ${often}`,
        );
    },
    gaps = (L, where) => {
      for (const { job, none, old } of L) {
        if (none.length) say('no', `${where}: there is nothing for the job ${job} in ${spans(none)}`);
        if (jobs.includes(job))
          for (const [id, y] of Object.entries(old))
            say('plain', `${where}, ${job}: in ${spans(y)} only ${short(id)} is left, which had been given up`);
      }
    },
    // What was chosen for each job before, meanwhile and afterwards
    phases = (q, a, b) => {
      for (const j of jobs.filter(j => !G.jobs[j].part)) {
        const L = Object.entries(q.chosen)
            .filter(([id]) => !id.includes('/'))
            .flatMap(([id, C]) => C.filter(c => c.job === j).map(c => [id, c.date])),
          of = (u, v) => most(L.filter(([, y]) => y >= u && y < v).map(x => x[0]));
        if (L.length)
          say('plain', `${j}: ${of(a - (b - a), a)} before; ${of(a, b)} while it lasts; ${of(b, b + (b - a))} after`);
      }
    };

  // ---- History as it went
  const q = go({});
  const played = j => q.things.some(x => x.job === j);
  // What is there only for jobs that nobody does in these runs
  for (const k of JOBBED)
    for (const id of Object.keys(G[k]).filter(ours)) {
      const own = [G[k][id].for ?? 'works'].flat();
      if (!own.some(j => played(j) || G.jobs[j]?.part))
        say(
          'see',
          `${short(id)} is for ${own.join(' and ')}, and none is made new in these runs. Nothing was tried of its years`,
        );
    }
  if (!jobs.some(played)) say('ok', 'nothing of it is chosen when a house, a road or a sheet is made new');
  else {
    say(
      'ok',
      `history from 1890 to 1960: ${q.things.length} things were made new ${q.things.reduce((s, x) => s + x.n, 0).toLocaleString('en-GB')} times. How often each was chosen, by the job:`,
    );
    show(q);
    standing(q);
    for (const k of JOBBED) for (const id of Object.keys(G[k]).filter(ours)) seldom(k, id);
    gaps(holes(G), 'in history');

    // ---- Trade cut off
    const c = go({ cut: [1914, 1924] });
    say('ok', 'history with trade cut off from 1914 to 1924:');
    phases(c, 1914, 1924);
    gaps(holes(G, 'history', { cut: true }), 'in history, if trade were cut off for ever');
  }

  // ---- Every turn that the mod can give to history, and every timeline of its own
  const turns = Object.keys(G.events)
    .filter(ours)
    .flatMap(id => (G.events[id].does ?? []).filter(d => d.divert).map(d => ({ id, to: d.divert })));
  for (const to of Object.keys(G.timelines).filter(ours))
    if (!Object.values(G.events).some(e => e.does?.some(d => d.divert === to))) {
      if (Object.values(G.scenarios).some(s => s.time?.on === to)) turns.push({ id: null, to });
      else say('no', `no event diverts to ${short(to)}, and no scenario begins on it`);
    }
  for (const { id, to } of turns) {
    // If it doesn't branch from history, its parent comes first, in 1912, and its years are the parent's
    const e = G.events[id],
      { from = 0, usual, until } = T.corners(e?.years),
      via = e?.parents && !e.parents.includes('history') ? e.parents[0] : null,
      years = via
        ? [1912 + (Number.isFinite(usual) ? usual : 1)]
        : forks.length
          ? forks
          : [usual, until].map((y, i) => (Number.isFinite(y) ? y : [1912, 1940][i]));
    for (const at of new Set(years)) {
      const f = go({ from: Math.min(1890, at - 20), to: at + 50, fork: { at, event: id, to, via } }),
        lasts = e?.does.find(d => d.short)?.months;
      say(
        'ok',
        `${id ? `had ${short(id)} come in ${at}` : `${short(to)} from ${at}`}${via ? `, after ${at - 1912} years of ${short(via)}` : at < from ? `, though it waits until ${from}` : ''}: fifty years on ${short(to)} beside the years before`,
      );
      show(f);
      if (lasts) phases(f, at, at + lasts / 12);
      const [then, since] = [false, true].map(late =>
          count(f.told.filter(x => x.date > at === late).map(x => x.event)),
        ),
        heard = [...new Set([...Object.keys(since), ...Object.keys(then)])].filter(
          k => k !== id && (ours(k) || G.timelines[to].chances?.[k] != null),
        );
      if (heard.length)
        say(
          'plain',
          `told in the ${at - Math.min(1890, at - 20)} years before and the 50 after: ${heard.map(k => `${short(k)} ${then[k] ?? 0} and ${since[k] ?? 0}`).join(', ')}`,
        );
      if (ours(to)) gaps(holes(G, to, { from: 0, to: 60, branch: at }), `on ${short(to)}`);
    }
  }

  // ---- What is written differently as time goes on
  for (const [key, mine] of Object.entries(p.words?.en?.say || {}))
    if (Array.isArray(mine))
      for (const [i, x] of G.words.say[key].entries()) {
        const e = runs.flatMap(q => q.told).find(e => e.tells === key && e.which === i);
        if (e) say('plain', `${key}, first in the year ${Math.floor(e.year)} of ${short(e.on)}: ${e.text}`);
        else if (mine.some(q => q.say === x.say) && !runs.some(q => q.open.has(`words ${key} ${i}`)))
          say('see', `words/en.json: say.${key}, "${x.say}" would never be used`);
      }

  // ---- Windows that nobody ever sees
  for (const kind in CHOSEN)
    for (const id of Object.keys(G[kind]).filter(ours))
      for (const [k] of looks(id, G[kind][id]).filter(([k]) => own(k))) {
        // What had gone out by 1890 is there for what stood on the first day
        if (T.corners((k === id ? G[kind][id] : G[kind][id].styles[k.slice(id.length + 1)]).years).until < 1890)
          continue;
        if (!runs.some(q => q.open.has(`${kind} ${k}`)))
          say('see', `${kind}/${short(k)} never comes: its years, or what it asks of another timeline, are never met`);
        else if (
          JOBBED.includes(kind) &&
          [G[kind][id].for ?? 'works'].flat().some(j => runs[0].things.some(q => q.job === j)) &&
          !runs.some(q => q.chosen[k])
        )
          say(
            'see',
            `${kind}/${short(k)} was never chosen. ${T.needs(G[kind][id]).length ? `Can ${T.needs(G[kind][id]).join(' and ')} be had? ` : ''}Does it fit a plot here, and is it often enough?`,
          );
      }
  return { says: out, told: runs.flatMap(q => q.told) };
}
