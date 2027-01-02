// Who has which face. Nothing of it is written down: it is worked out again from the record whenever somebody asks, and
// comes out the same each time.
//   settle(w, pool) -> Map    name -> the id of a picture, of everybody who has sat in a chair here or could be had for
//                             one. pool: [{ id, sex, age, years? }], in a fixed order
//   sexOf(person)             'man' or 'woman'. A head's record doesn't say, so it goes by their first name
// The rule: whoever is heard of first chooses first, and keeps what they have for good. They take the picture of their
// sex that is nearest to their age at the time, among those that nobody has who is about: in another chair, asked for
// one at the same time, or next in line as a clerk. If there are too few, they share with somebody who isn't seen just
// now, and only then with one who is.
// For that it has to be known who sat here at the time, long after they have gone. The news has every coming and going
// with its month, so the whole game is gone through once, which takes a few milliseconds. Who could be had comes from
// the seed (find() in heads.mjs), and is asked of each half year in which a chair stood empty.
import { date } from '../../core/time.mjs';
import { drawn, find, plain } from '../../sim/departments/heads.mjs';
import { nameFor } from '../../sim/departments/staff-lives.mjs';
import { unit } from '../../sim/money.mjs';

const ROUND = 6, // as in heads.mjs: for so many months the same people can be had, and for as many again on request
  MOST = 5, // and so many of them at the most
  OLD = 64, // a clerk beyond that is next in line no longer
  half = t => Math.floor(t / ROUND),
  first = name => name.split(' ')[0],
  WOMEN = new Set(Array.from({ length: 99 }, (_, n) => first(nameFor(n, true))));
export const sexOf = p => p.sex ?? (WOMEN.has(first(p.name)) ? 'woman' : 'man');

export function settle(w, pool) {
  const D = w.departments;
  if (!D || !pool.length) return new Map();
  // After a catastrophe people are drawn out of the houses. In which month stands in their id. Of one who has gone
  // since
  // the news has only the name, and once their month is known all is gone through again
  const folk = [...Object.values(D.of).map(d => d.head), ...Object.values(D.of.staff?.notes?.drawn ?? {})],
    months = new Set(folk.flatMap(p => (p?.id?.startsWith('d:') ? [+p.id.split(':').at(-1)] : []))),
    { face, lost } = through(w, pool, new Set(months));
  return lost.length ? through(w, pool, new Set([...months, ...lost])).face : face;
}
// The whole game, from the first day on. months: in which somebody was drawn. lost: others in which somebody must have
// been drawn
function through(w, pool, months) {
  const D = w.departments,
    face = new Map(),
    lost = [];
  const sits = {}, // chair: name
    // name: [the chair they could be had for, until which month, in which half year they were asked, as the
    // how-manieth]
    about = new Map(),
    clerks = {}, // chair: { k, t }, the how-manieth is next in line, and since when
    asked = new Set(),
    // The world as it was then, as far as heads.mjs looks at it. A copy: nothing here may touch the record
    then = (t, dept) => {
      const staff = D.of.staff ?? {},
        notes = { ...staff.notes, clerks: { [dept]: clerks[dept] }, drawn: {} };
      return { ...w, t, departments: { ...D, of: { ...D.of, staff: { ...staff, notes } } } };
    };
  const choose = (p, t, also = []) => {
    const { year } = date(w, t),
      sex = sexOf(p),
      old = p.born == null ? 45 : (t - p.born) / 12,
      here = new Set(Object.values(sits)),
      held = {};
    for (const [n, f] of face) {
      const [dept, until, r, i = 0] = about.get(n) ?? [],
        seen = here.has(n) || (until > t && !sits[dept] && (r ?? half(t)) === half(t));
      // The last on a list of candidates are seen only if the Chief of Staff is a good one
      if (seen || until > t) held[f] = (held[f] ?? 0) + (seen ? 1000 - 150 * i : 120);
    }
    for (const f of also) held[f] = (held[f] ?? 0) + 1000;
    const far = f =>
      (f.sex === sex ? 0 : 1e6) +
      (held[f.id] ?? 0) +
      (year < (f.years?.from ?? -Infinity) || year > (f.years?.until ?? Infinity) ? 60 : 0) +
      Math.abs(f.age - old) +
      // and a little by chance, or everybody of forty would look the same in every game
      3 * unit(w, 'face', p.name, f.id);
    let best = pool[0],
      least = Infinity;
    for (const f of pool) {
      const x = far(f);
      if (x < least) [best, least] = [f, x];
    }
    return best.id;
  };
  const ids = new Map(), // name: id
    take = (p, t) => {
      if (!p || face.has(p.name)) return;
      face.set(p.name, choose(p, t));
      ids.set(p.name, p.id ?? '');
    };
  // The clerk who is next in line. They keep their face for as long as they are
  const clerk = (dept, t) => {
    clerks[dept] ??= { k: 0, t: 0 };
    for (;;) {
      const c = clerks[dept];
      if (!('p' in c)) {
        c.p = find(then(t, dept), `in:${dept}:${c.k}`);
        // In which January they will be too old for it
        c.until = c.t + 1;
        while (c.p && !(date(w, c.until).month === 0 && Math.floor((c.until - c.p.born) / 12) > OLD)) c.until++;
      }
      if (!c.p || t < c.until) return c.p;
      about.delete(c.p.name);
      clerks[dept] = { k: c.k + 1, t: c.until };
    }
  };
  // A chair stands empty, and people are asked
  const hear = (dept, t) => {
    const p = clerk(dept, t),
      r = half(t);
    take(p, t);
    if (p) about.set(p.name, [dept, Infinity]);
    if (asked.has(`${dept}:${r}`)) return;
    asked.add(`${dept}:${r}`);
    for (let i = 0; i < MOST; i++) {
      const q = find(then(t, dept), `c:${dept}:${r}:${i}`);
      take(q, t);
      if (q) about.set(q.name, [dept, (r + 2) * ROUND, r, i]);
    }
  };
  const heads = () => Object.entries(D.of).flatMap(([id, d]) => (d.head ? [[id, d.head]] : [])),
    // They may have sat in another one, which is empty now
    sit = (dept, name, t) => {
      const was = Object.keys(sits).filter(k => sits[k] === name && k !== dept);
      sits[dept] = name;
      for (const k of was) delete sits[k];
      for (const k of was) hear(k, t);
    };

  // Ours are there from the first day, and a mod's from the month in which the news tells of it
  const begins = dept =>
      w.econ.news.find(n => n.dept === dept && n.text.startsWith('The Administration has set up'))?.t ?? 0,
    from = Object.fromEntries(Object.keys(D.of).map(k => [k, begins(k)])),
    begin = t => {
      for (const dept in D.of) {
        if (from[dept] !== t) continue;
        // A mod may have brought somebody of its own. As long as they sit there they are known
        const h = D.of[dept].head,
          p = h && !w.econ.news.some(n => n.dept === dept && / is now /.test(n.text)) ? h : plain({ ...w, t }, dept);
        take(p, t);
        sits[dept] = p.name;
      }
    };
  // Who would be drawn for a chair in that month, whether or not anybody was. Which house they come from doesn't matter
  const home = Object.entries(w.buildings).find(([, b]) => b.gone == null && b.people > 0),
    whom = (dept, t) => (home ? drawn({ ...then(t, dept), buildings: Object.fromEntries([home]) }, dept) : null),
    since = (dept, name, t) => {
      for (let m = t; m >= Math.max(0, t - 48); m--) if (whom(dept, m)?.name === name) return m;
    },
    // They choose after everybody else, and nobody has to make way for them before they sit in a chair: most never do,
    // and are forgotten
    theirs = new Map(),
    called = t => {
      if (!months.delete(t)) return;
      const also = [];
      for (const dept in D.of) {
        const p = whom(dept, t);
        if (!p || face.has(p.name)) continue;
        theirs.set(p.name, choose(p, t, also));
        also.push(theirs.get(p.name));
      }
    };
  const E = w.econ.news.filter(n => n.who === 'administration' && n.dept in D.of);
  for (let t = 0, i = 0; t <= w.t; t++) {
    begin(t);
    for (const dept in D.of) if (!sits[dept] && from[dept] <= t) hear(dept, t);
    for (; i < E.length && E[i].t <= t; i++) {
      const { dept, text } = E[i],
        name = text.match(/^(\S+ \S+) (?:has done the work of .* and )?is now /)?.[1];
      if (name) {
        sit(dept, name, t);
        if (!face.has(name)) called(t);
        if (!face.has(name) && theirs.has(name)) face.set(name, theirs.get(name));
        take(heads().find(([, h]) => h.name === name)?.[1], t);
        const m = face.has(name) ? null : since(dept, name, t);
        if (m != null) lost.push(m);
        // As seat() does it: whoever was once a clerk, here or in another office, and the next one here counts on from
        // them. Names come again after many years, so whoever was next in line here goes before a namesake
        const next = clerks[dept]?.p?.name,
          id = next === name ? `in:${dept}:${clerks[dept].k}` : (ids.get(name) ?? '');
        if (id.startsWith('in:')) {
          if (next) about.delete(next);
          about.delete(name);
          clerks[dept] = { k: +id.split(':').at(-1) + 1, t };
        }
      } else if (sits[dept] && text.startsWith(sits[dept])) {
        delete sits[dept];
        hear(dept, t);
      }
    }
    called(t);
  }
  // Whoever is here and wasn't in the news: put there by a tool
  for (const [dept, h] of heads().sort(([, a], [, b]) => a.since - b.since)) {
    sits[dept] = h.name;
    take(h, w.t);
  }
  for (const [name, f] of theirs) if (!face.has(name)) face.set(name, f);
  return { face, lost };
}
