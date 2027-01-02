// Do the carts of Marrable keep out of each other, without a page?   node life/check-carts.mjs [starts] [minutes]
// [first]
// In the page no two runs are alike, for Life goes by the clock on the wall: one line is laid for each frame that is
// drawn, people are set out for four milliseconds at a time, and a yard or a door is there when a worker has found it.
// Here all of that follows from the number of the start, so that whatever goes wrong goes wrong again:
//   node life/check-carts.mjs 1 6 5         the fifth start alone, six minutes of it
//   node life/check-carts.mjs 10 6 1 all    and everybody who got into somebody
// What counts as being in each other is the same as in test-life.mjs.
import '../fake.mjs';
import { rng } from '../../buildings/core.mjs';
import { marketPlan } from '../kits/market-plan.mjs';
import { month, start } from '../sim/index.mjs';
import { load } from '../world/make.mjs';
import * as G from '../world/region.mjs';
import { slice } from './bench.mjs';
import { Carts } from './carts.mjs';
import { Life, STEP } from './crowd.mjs';
import { way } from './doors.mjs';
import { Gangs } from './gangs.mjs';
import { groundOf } from './ground.mjs';
import { People } from './people.mjs';
import { Net, mix } from './roads.mjs';
import { ready } from './site-work.mjs';
import { KITS, LEAVE } from './works.mjs';

const [starts = 6, minutes = 4, first = 1] = process.argv.slice(2).map(Number),
  PLACE = 'marrable',
  EYE = { x: 5590, y: 4022, ppm: 6 };
const w = start(JSON.parse(JSON.stringify(await load(1))));
for (let i = 0; i < 2; i++) month(w);
const at = w.places[PLACE].at,
  height = (x, y) => G.height(x + at[0], y + at[1]);

// The ways to the doors and into the yards, from the buildings themselves, as the workers find them
const ways = new Map(),
  yards = [];
for (const b of Object.values(w.buildings)) {
  const p = w.plots[b.plot];
  if (b.place !== PLACE || b.gone != null) continue;
  const works = KITS.has(b.kit) && !p.far,
    d = ready({
      ...slice(w, { id: PLACE, at, town: { height } }, b),
      ...{ whole: true, ...(works ? { leave: LEAVE } : {}) },
    }),
    door = way(
      { full: d.m.buf },
      p.poly.map(([x, y]) => [x - at[0], y - at[1]]),
      p.street,
    );
  if (door) ways.set(b.id, door);
  if (works && d.yard) yards.push([b, d.yard]);
}

// The stalls of the market, which a worker lays out as well (site-work.mjs). Here they are there at once
const plans = new Map(),
  market = ({ market: m }) => {
    const key = JSON.stringify(m);
    if (!plans.has(key)) {
      const plan = marketPlan(m.outline, m.street, m.seed);
      plans.set(key, { plan, ground: groundOf(plan, m.outline, m.street) });
    }
    return { then: f => void f(plans.get(key)) };
  };
// Life, as far as the traffic needs it, and how the page would have gone about it in this start
function begin(k) {
  const life = Object.assign(Object.create(Life.prototype), {
      ...{ world: w, net: new Net(w), place: PLACE, ox: at[0], oy: at[1], town: { height } },
      ...{ hour: 9, season: 5, dusk: 19.5, dawn: 5.5, dark: 0, now: 0, r: rng(w.seed * 3 + 1) },
      ...{ spots: new Map(), doors: new Map(), yards: new Map(), tint: x => x },
      ...{ fresh: true, bench: { ask: market } },
      eye: {
        ...{ x: EYE.x, y: EYE.y, z: G.height(EYE.x, EYE.y), rx: 1, ry: 0, ux: 0, uy: 0.6, uz: 0.8, rise: 48 },
        ...{ w: 640 / EYE.ppm + 1, h: 360 / EYE.ppm + 1 },
      },
    }),
    doors = new Map();
  life.door = b => {
    if (!doors.has(b.id)) {
      const q = ways.get(b.id),
        path = q?.path.map(([x, y]) => [x + at[0], y + at[1]]),
        spot = path && life.net.near(...path[0], { place: b.place });
      doors.set(b.id, spot && spot.d <= 25 ? { ...q, path, spot } : null);
    }
    return doors.get(b.id);
  };
  const C = (life.carts = new Carts(life)),
    P = (life.people = new People(life));
  life.gangs = new Gangs(life);
  C.plan();
  P.enter(PLACE);
  life.gangs.plan();
  C.settle(true);
  life.fresh = false;
  const frames = (12 + Math.floor(48 * mix(k, 2))) * STEP,
    people = 3 + Math.floor(20 * mix(k, 3)),
    found = yards.map(([b, y], i) => [Math.floor((1.5 + i * 1.5 + 12 * mix(k, 4, i)) / STEP), b, y]);
  let early = 90,
    steps = 0,
    due = 0;
  const frame = () => {
    if (C.lay()) C.settle(early-- > 0 && steps < 10);
    if (!P.fresh) return;
    // muster() looks at the clock after each of them
    const clock = performance.now;
    let n = 0;
    performance.now = () => (n++ > people ? 1e9 : 0);
    try {
      P.muster(true);
    } finally {
      performance.now = clock;
    }
  };
  return {
    C,
    go() {
      for (due += frames; due >= 1; due--) frame();
      for (const [t, b, y] of found)
        if (t === steps)
          life.enter(
            b,
            y.map(q => Object.assign([q[0], q[1]], q.stop ? { stop: true } : {})),
          );
      steps++;
      life.now += STEP;
      C.step(STEP);
      P.step(STEP);
    },
  };
}
const inEach = (p, q) => {
    const x = q.x - p.x,
      y = q.y - p.y;
    if (Math.abs(x) >= 2.6 || Math.abs(y) >= 2.6) return false;
    return (
      Math.abs(x * Math.cos(p.a) + y * Math.sin(p.a)) < 2.4 && Math.abs(y * Math.cos(p.a) - x * Math.sin(p.a)) < 0.75
    );
  },
  name = c => `${c.key} ${c.i}`;

let bad = 0,
  pace = 0,
  n = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
};
const close = [],
  stuck = [],
  jumped = [];
let most = 0,
  out = 0;
for (let k = first; k < first + starts; k++) {
  const { C, go } = begin(k),
    was = new Map();
  let seconds = 0;
  for (let i = 0; i < (minutes * 60) / STEP; i++) {
    go();
    for (const c of C.list) {
      const q = was.get(c);
      if (q && i > 10 / STEP && Math.hypot(c.x - q.x, c.y - q.y) > 1.2)
        jumped.push(`start ${k}, step ${i}, ${name(c)}`);
      was.set(c, { x: c.x, y: c.y });
      if (c.held > 40) stuck.push(`start ${k}, ${name(c)} at ${c.x.toFixed()},${c.y.toFixed()}`);
      if (c.wait <= 0) {
        pace += c.v;
        n++;
      }
    }
    // Once a second, and not before the town has come to rest
    if (i < 10 / STEP || i % (1 / STEP)) continue;
    const L = C.list;
    for (let a = 0; a < L.length; a++)
      for (let b = a + 1; b < L.length; b++)
        if (inEach(L[a], L[b])) {
          seconds++;
          close.push(`start ${k}, step ${i} at ${L[a].x.toFixed()},${L[a].y.toFixed()}: ${name(L[a])}, ${name(L[b])}`);
        }
  }
  most = Math.max(most, seconds);
  out = C.list.length;
}
console.log(`${starts} starts of ${minutes} minutes, ${out} carts`);
if (process.argv[5] === 'all') console.log(close.join('\n'));
// For a second or so two may touch who come to the same spot at once. Until 1 January 2027 it was up to 16
ok(
  'carts keep clear of each other',
  most <= 3,
  `${most} seconds at most in one start. ${close.slice(0, 3).join('; ')}`,
);
ok('nobody is stuck', !stuck.length, [...new Set(stuck)].slice(0, 3).join('; '));
ok('nobody jumps', !jumped.length, [...new Set(jumped)].slice(0, 3).join('; '));
ok('and they get on', pace / n > 1.8, `${(pace / n).toFixed(2)} metres a second under way`);
console.log(bad ? `${bad} WRONG` : 'All good');
process.exit(bad ? 1 : 0);
