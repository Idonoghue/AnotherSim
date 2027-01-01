// Telegrams: what cannot wait until the paper is out. THIS IS THE WHOLE LIST, and it is meant to stay short: only what
// a player would be angry to hear of three weeks late. They are handed in on the day, and stop the clock at any speed.
//   MAJOR[kind](m, c)   kind: a matter of rules.mjs. Gives the wire (words: wire.<wire> in packs/base-1904/paper), or
//                       nothing if it isn't grave enough
//   urgent(w, c, got, P, say)   those of this month, for econ.wires
// A mod sends one by saying so of its event: `urgent: true` in contracts/month.d.ts. Its words are those of wire.<the
// key that it tells>, and if there are none, what it tells. So a fire or a flood, which the base game doesn't have yet,
// comes by wire as soon as somebody brings one.
import { G } from '../../core/game.mjs';
import { throwOf } from '../../core/time.mjs';
import { books } from '../../sim/departments/judge.mjs';

const MANY = 15; // hands. A works with fewer can wait for the paper, unless it was ours
export const MAJOR = {
  shut: (m, c) => (c.number(m.hands) >= MANY || (m.ours && c.number(m.hands) > 7)) && 'shut',
  // While something can still be done for it
  asking: (m, c) => c.number(m.hands) >= 2 * MANY && 'asking',
  'head-dead': () => 'head-dead',
  'head-gone': () => 'head-gone',
  unpaid: () => 'unpaid',
  court: () => 'court',
  pumps: () => 'pumps',
  'schools-shut': () => 'schools',
  'bonds-unpaid': () => 'bonds',
  slump: () => 'slump',
};
const LOW = 3, // months that what we have will last
  AGAIN = 8; // months before we are told of that again

const capitals = F =>
  Object.fromEntries(
    Object.entries(F)
      .filter(([, v]) => typeof v === 'string')
      .map(([k, v]) => [k.toUpperCase(), v.toUpperCase().replace(/[^A-Z0-9£ ]/g, m => (m === '-' ? ' ' : ''))]),
  );
export function urgent(w, c, got, P, say) {
  const out = [],
    put = (kind, text, from, go, m) =>
      text &&
      out.push({
        t: w.t,
        kind,
        text,
        ...(from ? { from } : {}),
        clock: clock(w, kind, out.length),
        ...go,
        ...(m?.dept ? { dept: m.dept } : {}),
      });
  for (const m of got) {
    const kind = m.event && G.events[m.event]?.urgent ? 'event' : MAJOR[m.kind]?.(m, c);
    if (!kind) continue;
    const F = capitals({ ...m, payments: m.n }),
      own = kind === 'event' && say('wire.' + G.events[m.event].tells, F, { least: 0, must: true });
    put(
      m.event ?? m.kind,
      kind === 'event' ? own || capitals({ s: m.said }).S : say('wire.' + kind, F, { least: 6, must: true }),
      m.place ?? 'The Offices',
      m.go,
    );
  }
  // The money
  const B = books(w),
    short = B.outgo + B.service - B.income,
    left = short > 1 ? B.cash / short : Infinity;
  if (left < LOW && !w.econ.unpaid && w.t - (P.low ?? -99) > AGAIN) {
    P.low = w.t;
    const n = Math.floor(left),
      F = {
        cash: c.figure(Math.round(B.cash)),
        short: c.figure(Math.round(short)),
        long: n < 1 ? 'less than a month' : c.lasting(n),
      };
    put(
      'money-low',
      say('wire.money-low', capitals({ ...F, cash: '£' + F.cash, short: '£' + F.short }), { least: 6, must: true }),
      'The Offices',
      { money: 'x' },
    );
  } else if (left > 6) delete P.low;
  say.keep();
  return out;
}
const clock = (w, kind, n) => {
  const x = throwOf(w.seed, 'handed in', kind, w.t, n),
    min = Math.floor(8.2 * 60 + x * 10 * 60),
    h = Math.floor(min / 60);
  return `${h > 12 ? h - 12 : h}.${String(min % 60).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`;
};
