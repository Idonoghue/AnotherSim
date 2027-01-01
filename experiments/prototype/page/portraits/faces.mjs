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
import { find } from '../../sim/departments/heads.mjs';
import { departments } from '../../sim/departments/index.mjs';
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
  const D = w.departments,
    face = new Map();
  if (!D || !pool.length) return face;
  const sits = {}, // chair: name
    about = new Map(), // name: [the chair they could be had for, until which month, in which half year they were asked]
    clerks = {}, // chair: { k, t }, the how-manieth is next in line, and since when
    asked = new Set(),
    // The world as it was then, as far as heads.mjs looks at it. A copy: nothing here may touch the record
    then = (t, dept) => {
      const staff = D.of.staff ?? {},
        notes = { ...staff.notes, clerks: { [dept]: clerks[dept] } };
      return { ...w, t, departments: { ...D, of: { ...D.of, staff: { ...staff, notes } } } };
    };
  const take = (p, t) => {
    if (!p || face.has(p.name)) return;
    const { year } = date(w, t),
      sex = sexOf(p),
      old = p.born == null ? 45 : (t - p.born) / 12,
      here = new Set(Object.values(sits)),
      held = {};
    for (const [n, f] of face) {
      const [dept, until, r] = about.get(n) ?? [],
        seen = here.has(n) || (until > t && !sits[dept] && (r ?? half(t)) === half(t));
      if (seen || until > t) held[f] = (held[f] ?? 0) + (seen ? 1000 : 120);
    }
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
    face.set(p.name, best.id);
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
      if (q) about.set(q.name, [dept, (r + 2) * ROUND, r]);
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

  for (const dept in D.of) {
    const p = departments()[dept]?.first?.({ ...w, t: 0 });
    if (!p) continue;
    take(p, 0);
    sits[dept] = p.name;
  }
  const E = w.econ.news.filter(n => n.who === 'administration' && n.dept in D.of);
  for (let t = 0, i = 0; t <= w.t; t++) {
    for (const dept in D.of) if (!sits[dept]) hear(dept, t);
    for (; i < E.length && E[i].t <= t; i++) {
      const { dept, text } = E[i],
        name = text.match(/^(\S+ \S+) (?:has done the work of .* and )?is now /)?.[1];
      if (name) {
        const next = clerks[dept] && clerk(dept, t);
        sit(dept, name, t);
        take(heads().find(([, h]) => h.name === name)?.[1], t);
        if (next?.name === name) {
          about.delete(name);
          clerks[dept] = { k: clerks[dept].k + 1, t };
        }
      } else if (sits[dept] && text.startsWith(sits[dept])) {
        delete sits[dept];
        hear(dept, t);
      }
    }
  }
  // Whoever is here and wasn't in the news: put there by a tool, or out of the houses after a catastrophe
  for (const [dept, h] of heads().sort(([, a], [, b]) => a.since - b.since)) {
    sits[dept] = h.name;
    take(h, w.t);
  }
  for (const p of Object.values(D.of.staff?.notes?.drawn ?? {})) {
    take(p, w.t);
    about.set(p.name, ['', Infinity]);
  }
  return face;
}
