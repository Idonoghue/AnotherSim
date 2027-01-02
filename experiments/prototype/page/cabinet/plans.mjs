// What is planned, on the map and over the ground, before anything is paid for: red for what waits for our signature,
// violet for what a department only intends. Work under way is drawn by the layers and by the builders themselves.
//   intends(w)           [{ id, label, cost, by, state, red, place, marks, go, say, why }] what is drawn while no paper
//                        lies open, from three places:
//                          - what a department has in mind: notes.plans, as at the head of sim/departments/planning.mjs
//                          - what waits for our signature, unless it is one of those plans
//                          - ground that is kept for a firm from Outside
//                        marks: as in steps.mjs. go: what it leads to when it is pressed
//   draw(o, w, paper)    over the picture, as desk.draw() has it. paper: { rows, numbers, off, lit, room } when one
//   lies
//                        beside the map (beside.mjs): then only what that one is about is drawn, with its numbers.
//                        Without w nothing is drawn
//   hit(x, y)            the plan whose label or mark is there, or null
//   colours()            which of the two are on the map now, for the key: { red, violet }, and where the labels lie
//   at(w, h)             what is intended for the plot, field or road under the hand, or for { plan }, in words
import { middle, pounds } from '../words.mjs';
import { departments, office } from './read.mjs';
import { centreOf, label, noted, spot, way } from './spots.mjs';
import { placeOf, told } from './words.mjs';
import { edge as round, ground, labels, quarter, RED, road } from './marks.mjs';
import { spot as square, spread, street, VIOLET, way as along } from './marks.mjs';

const MOST = 14, // more than that is no plan to be read. What waits for us goes first
  NEAR = 0.3, // pixels a metre: further off, the plans of a town stand in one square with one label
  OWN = 900; // metres from its town: as far away as that, a field has a square of its own
const cap = s => s && s[0].toUpperCase() + s.slice(1),
  STATE = {
    asked: 'Waits for you',
    drawing: 'Being drawn up',
    saving: 'Waits for money',
    waiting: 'Waits for its street',
    kept: 'Waits for an answer',
  },
  SHORT = { planning: 'Planning' },
  dept = id => SHORT[id] ?? departments()[id]?.name ?? id;

// New ground is drawn with the way to it
const reached = (w, place, marks, what) =>
  what === 'works' || marks.some(m => m.street) ? [...marks, ...way(w, place, marks)] : marks;
let was = {};
export function intends(w) {
  if (!w.departments) return [];
  const D = office(w),
    at = [w.seed, w.t, w.log.length, D.proposals.map(p => p.id).join()].join('|');
  if (was.at === at && was.w === w) return was.L;
  const L = [],
    asked = new Map(D.proposals.map(p => [p.id, p])),
    drawn = new Set();
  for (const [by, d] of Object.entries(D.of))
    for (const q of Array.isArray(d.notes.plans) ? d.notes.plans : []) {
      const red = asked.has(q.proposal);
      if (red) drawn.add(q.proposal);
      L.push({
        ...{
          id: `${by}.${q.id}`,
          by,
          place: q.place,
          state: red ? 'asked' : q.state === 'asked' ? 'drawing' : q.state,
        },
        ...{ red, label: cap((q.say ?? q.what).replace(/^(an?|the) /i, '').split(/ at |, /)[0]), cost: q.cost },
        ...{ say: q.say, why: q.why, go: red ? `proposal:${q.proposal}` : `dept:${by}` },
        marks: reached(
          w,
          q.place,
          (q.marks ?? []).flatMap(m => spot(w, m.firm ? 'buyWorks' : 'build', m)),
          q.what,
        ),
      });
    }
  for (const p of D.proposals) {
    if (drawn.has(p.id)) continue;
    const S = (p.args.steps ?? [p]).map(s => [s, spot(w, s.act, s.args)]).filter(([, m]) => m.length);
    if (!S.length) continue;
    const N = [...new Set(S.map(([s]) => label(w, s.act, s.args)))].map((n, i) => (i ? n.toLowerCase() : n));
    L.push({
      ...{ id: p.id, by: p.dept, place: placeOf(w, S[0][0].args), state: 'asked', red: true, go: `proposal:${p.id}` },
      ...{ label: N.length > 2 ? `${N.slice(0, 2).join(', ')}, ${N.length - 2} more` : N.join(', '), cost: p.cost },
      ...{ say: told(w, p.act, p.args).do, why: p.why, marks: S.flatMap(([, m]) => m) },
      ...(S.length === 1 ? { what: noted(w, S[0][0].act, S[0][0].args) } : {}),
    });
  }
  // A firm that has answered waits for us. One that was only written to keeps its ground meanwhile
  for (const [q, red] of [
    ...(w.econ.callers ?? []).map(c => [c, true]),
    ...(w.econ.asked ?? []).map(c => [c, false]),
  ]) {
    const marks = q.plot ? spot(w, 'build', { plot: q.plot }) : [];
    if (!marks.length || L.some(i => i.marks.some(m => m.plot === q.plot))) continue;
    L.push({
      ...{ id: `kept.${q.plot}`, by: 'planning', place: q.place, state: red ? 'asked' : 'kept', red, marks },
      ...{ label: cap(q.way), say: `A ${q.way} for ${q.name ?? 'a firm from Outside'}` },
      go: red ? `caller:${q.id}` : 'dept:planning',
    });
  }
  was = { at, w, L: L.sort((a, b) => b.red - a.red).slice(0, MOST) };
  return was.L;
}

const half = P => {
  const D = P.map((p, i) => (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)),
    all = D.reduce((a, b) => a + b, 0);
  let s = 0;
  for (let i = 1; i < P.length; i++) {
    if (s + D[i] >= all / 2) {
      const t = (all / 2 - s) / (D[i] || 1);
      return [0, 1].map(k => P[i - 1][k] + (P[i][k] - P[i - 1][k]) * t);
    }
    s += D[i];
  }
  return P[0].slice(0, 2);
};
// The middle of a mark, in metres
export const mid = (w, m) =>
  m.loose
    ? m.streets.length
      ? half(m.streets[0].pts)
      : middle({ poly: m.plots[0] })
    : m.poly || m.area
      ? middle({ poly: m.poly ?? m.area })
      : m.near
        ? m.near
        : m.town
          ? centreOf(w, m.town)
          : half(m.road ? w.roads[m.road].pts : (m.street ?? m.way));
// Every point of it, to find out how much room it needs
export const points = (w, m) =>
  m.poly ??
  m.area ??
  m.around ??
  m.street ??
  m.way ??
  (m.road ? w.roads[m.road].pts : [m.near ?? centreOf(w, m.town)].filter(Boolean));
const mean = L => [0, 1].map(k => L.reduce((s, p) => s + p[k], 0) / L.length);

// ---- Drawing
let seen = { boxes: [], red: false, violet: false };
export const hit = (x, y) => seen.boxes.findLast(([, a, b, e, f]) => x >= a && x <= e && y >= b && y <= f)?.[0] ?? null;
export const colours = () => seen;

const box = (Q, more = 0) => {
  const X = Q.map(q => q[0]),
    Y = Q.map(q => q[1]);
  return [Math.min(...X) - more, Math.min(...Y) - more, Math.max(...X) + more, Math.max(...Y) + more];
};
let streets = []; // drawn after everything else: homes stand along them, and would hide them
function marked(o, w, marks, how) {
  const many = marks.filter(m => m.poly).length > 3;
  for (const m of marks)
    if (m.way) along(o, m.way, how);
    else if (m.road) road(o, w.roads[m.road].pts, how);
    else if (m.area && quarter(o, m, how)) streets.push(...m.streets.map(s => [s.pts, s.w, how]));
  for (const m of marks)
    if (m.stands) round(o, m.poly, how);
    else if (m.poly) ground(o, m.poly, how, { faint: many });
    else if (m.near) spread(o, m.near, m.homes, how);
    else if (m.around) round(o, m.around, how, true);
    else if (m.town) square(o, o.at(centreOf(w, m.town)), how);
  for (const m of marks) if (m.street) streets.push([m.street, m.w, how]);
}
export function draw(o, w, paper) {
  seen = { boxes: [] };
  streets = [];
  if (!w) return;
  const a = o.at([0, 0]),
    b = o.at([1000, 0]),
    near = o.three || Math.hypot(b[0] - a[0], b[1] - a[1]) > NEAR * 1000,
    L = [], // labels
    hits = [], // [id, x0, y0, x1, y1]
    keep = (o.names ?? []).map(([, x, y, w, h]) => [x, y, x + w, y + h, 3]),
    seize = (id, Q) => {
      const q = box(Q, 4);
      // A whole field is pressed as the field it is
      if (paper || Math.max(q[2] - q[0], q[3] - q[1]) < 60) hits.push([id, ...q]);
      keep.push([...q, 1.2]);
      return q;
    },
    // Gives back how far they reach from where the label belongs
    onMarks = (i, marks, how) => {
      const at = anchor(marks);
      let edge = [4, 4];
      marked(o, w, marks, how);
      for (const m of marks) {
        const P = points(w, m);
        // A road is long and thin: its box would be half the map. And a label may well lie on a town
        if (m.around) keep.push([...box([o.at(mid(w, m))], 14), 1]);
        else if (m.road || m.street || m.way)
          for (let n = 0; n < P.length; n += Math.ceil(P.length / 24)) {
            const [x, y] = o.at(P[n]);
            keep.push([x - 9, y - 9, x + 9, y + 9, 0.25]);
          }
        else {
          const Q = P.map(p => o.at(p)),
            least = m.near ? 22 : 14,
            c = mean(Q),
            q = seize(i, [...Q, [c[0] - least, c[1] - least], [c[0] + least, c[1] + least]]);
          if (mid(w, m).join() === at.join())
            edge = m.loose ? [12, 12] : [q[2] - q[0], q[3] - q[1]].map(v => Math.min(64, v / 2));
        }
      }
      let p = o.at(at);
      // Of a road that is only partly in sight, the part that is
      const r = marks.find(m => m.road),
        inside = q => q[0] > 20 && q[1] > 20 && q[0] < o.W - 20 && q[1] < o.H - 20;
      if (r && !inside(p)) {
        const far = q => Math.hypot(q[0] - o.W / 2, q[1] - o.H / 2);
        p =
          points(w, r)
            .map(q => o.at(q.slice(0, 2)))
            .filter(inside)
            .sort((a, b) => far(a) - far(b))[0] ?? p;
      }
      return { at: p, edge };
    },
    // Of several, the one nearest to the middle of them all is where the label belongs
    anchor = marks => {
      const own = marks.filter(m => !m.way), // the way there is nothing by itself
        M = (own.some(m => m.stands) ? own.filter(m => m.stands) : own).map(m => mid(w, m)),
        c = mean(M);
      return M.sort((p, q) => Math.hypot(p[0] - c[0], p[1] - c[1]) - Math.hypot(q[0] - c[0], q[1] - c[1]))[0];
    },
    squares = []; // [{ id, p: in pixels, how }], moved apart before they are drawn
  const from = (id, p, how) => (squares.push({ id, p: [...p], how }), squares.at(-1));

  if (paper)
    for (const r of paper.rows) {
      if (!r.n) continue;
      const how = { col: RED, open: true, lit: paper.lit === r.n, off: !!paper.off?.has(r.id) },
        line = {
          ...(paper.numbers ? { n: String(r.n) } : {}),
          text: r.label + (r.cost > 0.5 ? `, ${pounds(r.cost)}` : ''),
        },
        t = { id: 'n' + r.n, lines: [line], sub: r.note, ...how },
        id = 'n' + r.n;
      if (r.gone?.length && near) marked(o, w, r.gone, { ...how, off: true });
      if (near || r.marks.some(m => m.road || m.around)) {
        L.push({ ...t, ...onMarks(id, r.marks, how) });
      } else L.push({ ...t, from: from(id, o.at(anchor(r.marks)), how) });
    }
  else {
    const towns = new Map(),
      lit = o.hover?.plan;
    // What waits for us is drawn last, over what is only intended for the same plot
    for (const i of intends(w).toReversed()) {
      const col = i.red ? RED : VIOLET,
        c = centreOf(w, i.place),
        at = i.marks.length ? anchor(i.marks) : c;
      if (!at) continue;
      const how = { col, lit: lit === i.id },
        t = {
          ...{ id: i.id, ...how, lines: [{ text: i.label + (i.cost > 0.5 ? `, ${pounds(i.cost)}` : '') }] },
          sub: `${i.what || dept(i.by)}. ${STATE[i.state] ?? cap(i.state)}`,
        };
      if (i.marks.some(m => m.road)) {
        L.push({ ...t, ...onMarks(i.id, i.marks, how) });
      } else if (near) {
        L.push({ ...t, ...(i.marks.length ? onMarks(i.id, i.marks, how) : { from: from(i.id, o.at(at), how) }) });
      } else if (!c || Math.hypot(at[0] - c[0], at[1] - c[1]) > OWN) L.push({ ...t, from: from(i.id, o.at(at), how) });
      else {
        const T = towns.get(i.place) ?? towns.set(i.place, []).get(i.place);
        T.push({ ...i, at, t });
      }
    }
    L.reverse(); // its label gets the better place
    for (const [place, T] of towns) {
      T.reverse();
      if (T.length === 1) {
        L.push({ ...T[0].t, from: from(T[0].id, o.at(T[0].at), T[0].t) });
        continue;
      }
      const id = `town.${place}`,
        lit2 = o.hover?.plan === id,
        lines = [],
        says = new Set(T.map(i => STATE[i.state])),
        by = [...new Set(T.map(i => dept(i.by)))];
      let f = null;
      for (const red of [true, false]) {
        const P = T.filter(i => i.red === red);
        if (!P.length) continue;
        const N = [...new Set(P.map(i => i.label))].map((n, i) => (i ? n.toLowerCase() : n)),
          cost = P.reduce((s, i) => s + (i.cost ?? 0), 0),
          col = red ? RED : VIOLET;
        f ??= from(id, o.at(mean(P.map(i => i.at))), { col, lit: lit2 });
        if (f.how.col !== col) from(id, o.at(mean(P.map(i => i.at))), { col, lit: lit2 });
        lines.push({
          ...{ col },
          text: `${N.length > 2 ? `${N.slice(0, 2).join(', ')}, ${N.length - 2} more` : N.join(', ')}${cost > 0.5 ? `, ${pounds(cost)}` : ''}`,
        });
      }
      L.push({
        ...{ id, col: f.how.col, lit: lit2, lines, from: f },
        sub: `${by.join(', ')}.${says.size === 1 ? ' ' + [...says][0] : ''}`,
      });
    }
  }
  for (const s of streets) street(o, ...s);
  // Two squares on one spot could not be told apart
  const apart = 27 * Math.max(0.8, Math.min(1.3, o.H / 938));
  for (let n = 0; n < 4; n++)
    squares.forEach((s, i) => {
      for (const q of squares.slice(0, i)) {
        const dx = s.p[0] - q.p[0],
          dy = s.p[1] - q.p[1],
          d = Math.hypot(dx, dy);
        if (d >= apart) continue;
        const u = d > 1 ? [dx / d, dy / d] : [1, 0];
        s.p = [0, 1].map(k => q.p[k] + u[k] * apart);
      }
    });
  // Nor does one hide the name of a town: it stands at the nearest edge of it
  for (const s of squares)
    for (const [, x, y, w, h] of o.names ?? []) {
      const [u, v] = s.p,
        r = apart / 2;
      if (u < x - r || u > x + w + r || v < y - r || v > y + h + r) continue;
      s.p = [
        [u, y - r],
        [u, y + h + r],
        [x - r, v],
        [x + w + r, v],
      ].sort((a, b) => Math.hypot(a[0] - u, a[1] - v) - Math.hypot(b[0] - u, b[1] - v))[0];
    }
  for (const { id, p, how } of squares) {
    square(o, p, how);
    seize(id, [
      [p[0] - 11, p[1] - 11],
      [p[0] + 11, p[1] + 11],
    ]);
  }
  for (const t of L) if (t.from) Object.assign(t, { at: t.from.p, edge: [14, 14] });
  labels(o, L, [...keep, ...(o.keep ?? [])], o.room ?? [6, 6, o.W - 6, o.H - 14]);
  for (const t of L) if (t.box) hits.push([t.id, ...t.box]);
  seen = {
    boxes: hits,
    labels: L.filter(t => t.box).map(t => t.box),
    red: L.some(t => t.box && (t.lines.some(l => l.col === RED) || t.col === RED)),
  };
  seen.violet = L.some(t => t.box && (t.lines.some(l => l.col === VIOLET) || t.col === VIOLET));
}

// ---- In words
export const planOf = (w, id) =>
  intends(w).find(i => i.id === id) ??
  (id?.startsWith('town.') ? intends(w).find(i => i.place === id.slice(5) && !i.marks.some(m => m.road)) : null);
const MORE = { drawing: 'It is being drawn up.', saving: 'It waits for money.', waiting: 'It waits for its street.' };
export const at = (w, h) => {
  const i = !h
    ? null
    : h.plan
      ? planOf(w, h.plan)
      : intends(w).find(i =>
          i.marks.some(
            m =>
              (h.road && m.road === h.road) ||
              (h.field && m.field === h.field) ||
              (m.plot && m.plot === (h.plot ?? w.buildings[h.building]?.plot)),
          ),
        );
  if (!i) return '';
  return `${i.red ? 'Waits for you' : 'Intended'}: ${i.say ?? i.label}. ${i.why ?? ''} ${MORE[i.state] ?? ''}`.trim();
};
