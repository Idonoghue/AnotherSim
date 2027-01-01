// Two more things that can be done about roads and building, by the player or by Works.
//   relay { road }    a worn road laid afresh, as the kind of road it is and with what is usual by now. Dearer the
//   worse
//                     it has got
//   station { gang, road | place | site }    a gang of ours to a road, to the streets of a place (or its relief work,
//   if
//                     there is any), or to a job. It stays for a year, or until the job is done. Without a place to go
//                     to: it goes by the head of Works again
//   giveUp { site }   a job of ours that stands still, or that nobody has begun, is given up for good. What is standing
//                     by then decides what is left and what it costs: see `leave` below
// Written as plans, like everything in sim/acts.mjs.
import * as R from '../../record.mjs';
import { acts } from '../../core/door.mjs';
import { remember } from '../../core/looks.mjs';
import { ours, planned, works } from '../acts.mjs';
import { OVER } from '../builders.mjs';
import { LEAD, digs, toPay, words } from '../gangs.mjs';
import { costOf, houseCost, site } from '../index.mjs';
import { clamp, news, pay, r2 } from '../money.mjs';
import { jobOf, usually } from '../renewal.mjs';

const US = 'administration',
  WORTH = 0.35, // less wear than this, and nobody would lay it again
  WALLS = 0.6, // from so much of the work on, the walls of a house are up
  pounds = x => '£' + Math.round(x).toLocaleString('en-GB'),
  Cap = s => s[0].toUpperCase() + s.slice(1),
  no = why => ({ why, no: true });

// Months of work and pounds of stone for each km of it, if nothing of it were any good
const AFRESH = { track: [10, 4], marsh: [30, 45], road: [22, 40], metalled: [26, 90] };
export const laying = l => {
  const [work, other] = AFRESH[l.mode] ?? AFRESH.road,
    k = l.km * (0.35 + 0.65 * (l.wear || 0));
  return { work: work * k, brick: 0, other: other * k };
};

function relay(w, { road } = {}) {
  const l = w.roads[road];
  if (!l) return no('There is no such road');
  if (l.mode === 'rail') return no('That belongs to the railway');
  if (w.econ.sites.some(s => s.road === road)) return no('Work is already going on there');
  if (!(l.wear >= WORTH)) return no('There is little wrong with it');
  const h = laying(l),
    pace = Math.max(12, h.work / 6);
  return works(
    w,
    toPay(h.work, pace) * w.econ.wage * OVER + h.other,
    { kind: 'road', payer: US, place: l.a, road, work: h.work, pace },
    `The road from ${w.places[l.a].name} to ${w.places[l.b].name} to be laid afresh`,
    [
      { what: 'months of work', n: Math.round(h.work) },
      { what: 'pounds of stone from Outside', n: Math.round(h.other) },
    ],
    () => ({
      site: site(w, {
        kind: 'road',
        payer: US,
        place: l.a,
        road,
        to: { wear: 0.05, mended: 0 },
        afresh: usually(w, l)?.id ?? l.surface,
        ...h,
        pace,
        what: `the road to ${w.places[l.b].name}`,
      }).id,
    }),
  );
}

// ---- A gang sent somewhere
function station(w, { gang, road, place, site: id } = {}) {
  const E = w.econ,
    g = E.gangs?.find(g => g.id === gang);
  if (!g) return no('There is no such gang');
  const s = id && E.sites.find(s => s.id === id),
    at = s
      ? { kind: 'job', site: s.id, ...(s.road ? { road: s.road } : { place: s.place }) }
      : road
        ? { kind: 'road', road }
        : place
          ? { kind: E.relief.some(r => r.place === place && r.until > w.t) ? 'relief' : 'streets', place }
          : null,
    who = `${g.foreman} and his men`;
  if (id && !s) return no('That job is no longer in hand');
  if (s && !digs(s)) return no('That is for builders, and not for a gang');
  if (s?.held) return no('The work there is stopped');
  if (road && (!w.roads[road] || w.roads[road].mode === 'rail')) return no('There is no such road');
  if (place && !w.places[place]) return no('There is no such place');
  if (!at) {
    if (g.sent == null) return no('They go by the head of Works already');
    return {
      ...{ cost: 0, gang: g.id },
      why: `${who} go where the head of Works wants them`,
      do: () => void delete g.sent,
    };
  }
  if (road && E.sites.some(s => s.road === road && s.work < s.workAll))
    return no('That road is dug up. Send them to the job');
  const alone = g.at && E.gangs.filter(o => o !== g && JSON.stringify(o.at) === JSON.stringify(g.at)).length === 0,
    leaves = words(w, g.at).replace(/^(Mending|Leading|Laying|Pulling down) /, ''),
    months = s ? Math.ceil(s.work / Math.min(s.pace, LEAD)) : 12;
  return {
    ...{ cost: 0, gang: g.id, men: g.men, months },
    why: `${who}: ${words(w, at).replace(/^./, c => c.toLowerCase())}, ${s ? `about ${months} month${months > 1 ? 's' : ''}` : 'for a year, or until they are wanted elsewhere'}${alone && g.at.kind !== 'job' ? `. Nobody is then at ${leaves}` : alone ? `. The job they leave waits for another gang` : ''}`,
    do() {
      Object.assign(g, { at, sent: w.t, since: w.t, doing: words(w, at) });
      return { ...(road ? { road } : {}), ...(s ? { site: s.id } : {}) };
    },
  };
}

// { cost, stands, do } for a job of which the part `done` is done
const leave = {
  // Walls that are up stay, as a shell: it can be put in repair one day, or pulled down. Less than that is cleared
  // away,
  // and the plot is free again. A works that never opened is struck off
  building(w, s, done) {
    const house = costOf(s.kit),
      strike = () => {
        if (s.firm && w.firms[s.firm] && !w.firms[s.firm].open && !w.firms[s.firm].building) delete w.firms[s.firm];
      };
    if (done < 0.02) return { cost: 0, stands: 'Nothing stands there yet, and the plot is free again', do: strike };
    if (house && done >= WALLS)
      return {
        cost: 0,
        stands: 'The walls stay as they are. They can be put in repair one day, or pulled down',
        do() {
          const b = R.build(
            w,
            s.plot,
            {
              ...{ kit: s.kit, seed: s.seed, homes: s.homes || 0, use: s.use, made: s.made },
              ...(s.name ? { name: s.name } : {}),
              state: { empty: 0.1, vac: true, ruin: 2, settled: 0 },
            },
            'left unfinished',
          );
          remember(w, b);
          b.cost = Math.round(s.paid);
        },
      };
    const cost =
      done *
      (house ? houseCost(w, s.place, s.kit, s.homes || undefined) * 0.04 : (w.firms[s.firm]?.plant || 4000) * 0.01);
    return {
      cost,
      stands: 'What there is of it is cleared away, and the plot is free again',
      do() {
        pay(w, US, 'home:' + s.place, cost, 'pulling down');
        strike();
      },
    };
  },
  // A road is as good as it has got by then, and has to be made fit for carts where it is dug up
  road(w, s, done) {
    const l = w.roads[s.road],
      cost = done < 0.02 ? 0 : l.km * 4 * w.econ.wage * OVER,
      to = w.trade?.bargains?.find(
        b => b.state === 'running' && b.give.some(p => p.k === 'road' && p.road === l.id && !p.done),
      )?.to;
    return {
      cost,
      stands: `${done < 0.02 ? 'The road stays as it is' : 'The road is filled in where it is dug up, and is a little better for it'}${to && w.parties[to] ? `. It is promised to ${w.parties[to].name}` : ''}`,
      do() {
        pay(w, US, 'home:' + s.place, cost, 'filling in a road');
        l.wear = clamp(l.wear + (s.to.wear - l.wear) * done * 0.8);
      },
    };
  },
  // As many plots as the street has reached can be built on. The others go back to rough ground
  streets(w, s, done) {
    const n = Math.floor(done * s.plots.length + 1e-6),
      N = s.plots.length;
    return {
      cost: 0,
      stands: n
        ? `The street is made as far as ${n} of the ${N} plots. The others go back to rough ground`
        : 'No plot can be reached yet, and the ground stays rough',
      do() {
        s.plots.forEach((id, i) => {
          const p = w.plots[id];
          delete p.rough;
          if (i >= n && !p.building && p.gone == null) R.retirePlot(w, id, 'the street was never finished');
        });
      },
    };
  },
  down: () => ({ cost: 0, stands: 'It stays standing', do() {} }),
  mend(w, s, done) {
    const b = w.buildings[s.building],
      half = done >= 0.5 && b?.state.ruin > 0;
    return {
      cost: 0,
      stands: half ? 'It is better than it was, and not yet sound' : 'It stays as it is',
      do: () => void (half && R.alter(w, b.id, { ruin: b.state.ruin - 1 }, 'half repaired')),
    };
  },
};
const PART = [
  [0.02, 'not yet begun'],
  [0.2, 'hardly begun'],
  [0.4, 'a third done'],
  [0.6, 'half done'],
  [0.85, 'three quarters done'],
  [2, 'nearly done'],
];
function giveUp(w, { site: id } = {}) {
  const s = ours(w, id);
  if (s.no) return s;
  const done = clamp(1 - s.work / (s.workAll || s.work || 1));
  if (!s.held && done >= 0.02) return no('The men are at it. Stop the work first');
  if (!leave[s.kind]) return no('That has to be finished');
  const { cost, stands, do: go } = leave[s.kind](w, s, done),
    have = w.parties[US].cash,
    what = jobOf(w, s);
  if (have < cost) return no(`It would cost ${pounds(cost)} to leave it safe, and we have ${pounds(have)}`);
  return {
    cost: r2(cost),
    spent: r2(s.paid),
    stands,
    why: `${Cap(what)}, ${PART.find(p => done < p[0])[1]}, to be given up. ${stands}${cost >= 1 ? `. That costs ${pounds(cost)}` : ''}${s.paid >= 1 ? `. ${pounds(s.paid)} has been spent on it` : ''}`,
    do() {
      w.econ.sites = w.econ.sites.filter(o => o !== s);
      go();
      if (done >= 0.02)
        news(w, `The Administration has given up ${what}. ${stands}`, {
          place: s.place,
          ...(s.road ? { road: s.road } : s.plot ? { plot: s.plot } : {}),
        });
      return {};
    },
  };
}
acts({ relay: planned('works', relay), giveUp: planned('works', giveUp), station: planned('works', station) });
