// The years played through quickly, without the economy: every road, street, house, shop, sign, lamp and form of the
// region is made anew when its life is over, with whatever is right by then (core/time.mjs). For tools/mod.mjs and
// tools/packs-check.mjs.
//   run(game, { from, to, seed, cut: [year, year], fork: { at, event | to } }) -> what was chosen when, what stood,
//   what there was nothing for, what changed without having been made anew, what was told
import { raw } from './economy.mjs';
import { events } from '../../core/events.mjs';
import * as T from '../../core/time.mjs';
import { tradeOf } from '../../kits/homes-shop.mjs';
import { door } from './door.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
const HOMES = ['cottage', 'terrace', 'villa'];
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
    popped = [],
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
  const note = (id, job, s) =>
    (chosen[id] ??= []).push({ year: own(s), on: T.shows(G, w, s), job, date: T.calendar(w) });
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
        q.job === 'sign'
          ? T.pick(
              G,
              w,
              Object.fromEntries(Object.entries(G.signs).filter(([, e]) => e.for.includes(q.kind) && !e.owner)),
              q.key,
              { strand: s },
            )
          : T.choose(G, w, q.job, q.key, {
              fits:
                q.plot &&
                (id => G.kits[id].size.every((v, i) => v * (G.kits[id].stretch?.[0] ?? 0.75) <= q.plot[i] + 0.01)),
            });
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
    q.renewed = w.t;
  };

  // ---- Month by month
  let made = 0;
  const seen = new Map(things.map(q => [q.key, `${q.look}/${q.style}`]));
  for (; T.calendar(w) < to;) {
    const year = T.calendar(w),
      first = w.t % 12 === 0;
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
    if (cut && first && Math.floor(year) === cut[0])
      T.bend(G, w, 'cut', { short: 'all', months: 12 * (cut[1] - cut[0]) });
    if (fork && !fork.done && year >= fork.at) {
      fork.done = true;
      const e = G.events[fork.event];
      if (e) for (const deed of e.does) T.bend(G, w, fork.event, deed, e.parents);
      else T.divert(G, w, fork.to);
    }
    for (const q of things) if (q.due <= w.t) renew(q);
    for (const q of things) {
      const now = `${q.look}/${q.style}`;
      if (seen.get(q.key) !== undefined && seen.get(q.key) !== now && q.renewed !== w.t)
        popped.push(`${q.key} from ${seen.get(q.key)} to ${now} in ${year.toFixed(1)}`);
      seen.set(q.key, now);
    }
    for (const id in quiet.events) {
      // One at a time, so that an event which asks the economy doesn't silence the others
      if (mute.has(id)) continue;
      try {
        for (const e of events(w, g, { ...quiet, events: { [id]: quiet.events[id] } }, true))
          told.push({
            ...e,
            date: year,
            year: T.yearOn(G, w, 'events', T.on(w)),
            on: T.on(w),
            text: g.say({ say: e.tells, ...e.facts }),
          });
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
  return { w, things, chosen, gaps, popped, told, stood, mute: [...mute], filled };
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
      const got = T.choose(G, w, job, 'x');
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
// Rows for a table: how often each of these was chosen, by five years of the timeline's own
export function table(q, ids, timeline, step = 10) {
  const all = ids.flatMap(id =>
    (q.chosen[id] || []).filter(c => c.on === timeline).map(c => Math.floor(c.year / step) * step),
  );
  if (!all.length) return null;
  const [a, b] = [Math.min(...all), Math.max(...all)],
    cols = [];
  for (let y = a; y <= b; y += step) cols.push(y);
  return {
    cols,
    rows: ids
      .filter(id => q.chosen[id]?.some(c => c.on === timeline))
      .map(id => [
        id,
        cols.map(y => q.chosen[id].filter(c => c.on === timeline && Math.floor(c.year / step) * step === y).length),
      ]),
  };
}
