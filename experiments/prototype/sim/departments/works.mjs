// Works: roads, repairs, and the building that is under way.
// Its terms, which count whoever gives the order, are in works-terms.mjs, and two acts of its own in works-acts.mjs.
// What its head decides, once a month and in this order:
//   purse      is there money to go on with what is under way? If not, one job is stopped, and later taken up again or
//              given up. An able head sees it coming, a poor one when nobody can be paid
//   spending   pounds a month for the road men: what bad roads cost the carters against what the men cost
//   renewals   roads that will be worn out, as far ahead as this head sees. An able one lays them one after another, a
//              poor one is surprised and has them all dug up at once
//   better     which road is made up next, and whether it pays. What we have promised somebody comes first
//   mending    once a year, in spring, all of it in one order; and what is past mending comes down
//   turns      a job that can't wait goes before one that can
// What a road costs the carters is read off the roads and what was carted on them. Nobody is paid it back: it is what a
// road is worth to the region, and how much that counts is for the head's leanings.
import { can } from '../../core/door.mjs';
import { date } from '../../core/time.mjs';
import { making, repair } from '../acts.mjs';
import { allot, OVER } from '../builders.mjs';
import { costOf, FREIGHT, ROAD, rough } from '../index.mjs';
import { clamp, sum } from '../money.mjs';
import { foresee, jobOf, usually, wears } from '../renewal.mjs';
import { wouldRaise } from './finance.mjs';
import { plain } from './heads.mjs';
import { department } from './index.mjs';
import { books } from './judge.mjs';
import { laying } from './works-acts.mjs';
import { load, terms } from './works-terms.mjs';

const US = 'administration',
  // what a bad road costs besides the carting that is paid for: horses, carts, and everybody else who uses it
  HARM = 1.5,
  WALK = 0.012, // pounds a month to each who lives at the smaller end, between mud and a sound road
  TOWN = 0.018, // and what a hard road is worth to each of them against gravel: custom, neighbours, and works that come
  MONTHS = [
    ...['January', 'February', 'March', 'April', 'May', 'June', 'July'],
    ...['August', 'September', 'October', 'November', 'December'],
  ],
  pounds = x => '£' + Math.round(x).toLocaleString('en-GB'),
  few = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n),
  Cap = s => s[0].toUpperCase() + s.slice(1),
  list = L => (L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L.at(-1) : L[0]),
  tons = t => `${Math.round(t / 10) * 10 || 'a few'} tons`,
  when = (w, t) => (d => `${MONTHS[d.month]} ${d.year}`)(date(w, t)),
  rest = (w, s) => s.work * w.econ.wage * OVER + (s.other || 0) + (s.brick || 0) * (w.econ.prices[s.place]?.brick ?? 0),
  done = s => 1 - s.work / (s.workAll || s.work || 1);

// ---- How things stand
function look(w, me) {
  const E = w.econ,
    B = books(w),
    T = terms(w),
    H = E.history.slice(-12),
    folk = H.at(-1)?.places ?? {},
    month = Math.max(1, B.outgo + B.service),
    jobs = E.sites.filter(s => s.payer === US),
    name = l => `the road from ${w.places[l.a].name} to ${w.places[l.b].name}`;
  return {
    ...{ B, T, month, jobs },
    spare: B.income - B.outgo - B.service,
    // What the head takes their own men's work for. A poor one doesn't know that it is poor
    craft: me.able >= 0.5 ? T.craft : 1,
    keep: clamp(3 - 2.5 * me.leans.daring, 0.5, 5.5) * month,
    roads: Object.values(w.roads)
      .filter(l => l.mode !== 'rail' && !l.shut)
      .map(l => ({
        ...{ l, key: 'road:' + l.id, name: name(l) },
        // as the head has it: nobody stands at the roadside and counts
        tonnes: H.length ? me.guess(`road:${l.id}:tons`, sum(H.map(h => h.links[l.id] ?? 0)) / H.length) : 0,
        ...(([id, folk]) => ({ end: id, folk }))(
          [l.a, l.b].map(p => [p, folk[p]?.people ?? 0]).sort((a, b) => a[1] - b[1])[0], // the smaller end
        ),
        busy: E.sites.some(s => s.road === l.id),
      })),
  };
}

// Brings a thing forward, and what nobody signed only once a year
function bring(w, me, act, args, about) {
  const asked = (me.notes.asked ??= {}),
    k = `${act} ${about.key}`;
  for (const q in asked) if (w.t - asked[q] >= 12) delete asked[q];
  if (k in asked) return { ok: false };
  const r = me.put(act, args, about);
  if (r.asked) asked[k] = w.t;
  return r;
}
// Did the player order this job, or settle something about it, within the year? Then it is left as it is
const theirs = (me, s) =>
  ['site:' + s.id, 'road:' + s.road, 'plot:' + s.plot, 'building:' + s.building, s.plots && 'place:' + s.place].some(
    k => k && me.ours(k),
  );
// Of what can wait, one paper of ours at a time
const waits = (w, me, act) => me.setting(act) === 'ask' && w.departments.proposals.some(p => p.dept === me.id);

// ---- What a road costs the region in a month, in the state it is in
const harm = (r, mode, wear) => {
  const [hand, far] = FREIGHT[mode] ?? FREIGHT.road,
    wet = mode === 'marsh' || mode === 'track' ? 1.15 : 1; // four bad months in twelve
  return (
    HARM * r.tonnes * (hand + far * r.l.km) * rough({ mode, wear }) * wet +
    WALK * r.folk * wear +
    TOWN * r.folk * (1 - (ROAD[mode] ?? 0))
  );
};
// Where its wear settles if so much is spent on it from now on
const YEAR = (5 * 1.6 + 7 * 0.6) / 12 / 1.6; // an average month, as a part of one in winter
const settles = (w, r, roads, craft, more) =>
  clamp(
    (wears(w, { ...r.l, ...more }, { tonnes: r.tonnes, month: 0, ...(more ? { sound: craft } : {}) }) * YEAR) /
      Math.max(0.002, 0.04 * clamp(roads / w.econ.roadsNeed, 0, 3) * craft),
  );

// ---- The purse
function purse(w, me, V) {
  const { jobs, B, month, spare } = V,
    held = (me.notes.held ??= {});
  for (const id in held) if (!jobs.some(s => s.id === id)) delete held[id];
  const live = jobs.filter(s => !s.held),
    left = sum(live.map(s => rest(w, s)));
  V.left = left;
  // What they take in a month, as the builders stand
  const Q = live.length ? (V.at = allot(w, { hold: V.T.hold })) : new Map(),
    draws = sum(live.map(s => (s.work > 0 ? (rest(w, s) * Math.max(Q.get(s).t, 0)) / s.work : 0))),
    sees = me.able >= 0.7 ? 6 : me.able >= 0.4 ? 3 : 1,
    then = B.cash + sees * spare - Math.min(left, sees * draws);
  V.short = me.able >= 0.4 ? then < 0.5 * month : !!w.econ.broke || B.cash < draws;
  if (V.short) me.notes.short = w.t;
  if (V.short && left > 0.5 * month) {
    const may = live.filter(s => !theirs(me, s) && done(s) < 0.85 && !promised(w, s.road));
    // What has hardly been begun and brings nothing stops first. A poor head stops what takes the most
    may.sort((a, b) =>
      me.able >= 0.4
        ? (done(a) > 0.02) - (done(b) > 0.02) || brings(a) - brings(b) || done(a) - done(b)
        : rest(w, b) - rest(w, a),
    );
    const s = may[0];
    if (s) {
      const r = bring(
        w,
        me,
        'stopWork',
        { site: s.id },
        {
          key: 'site:' + s.id,
          why: `There is not the money for ${jobOf(w, s)} and for everything else we have to pay. What is done stays done.`,
          expects: 'It can be taken up again when there is money.',
        },
      );
      if (r.done) held[s.id] = w.t;
    }
    return;
  }
  if (V.short) return;
  // What is soonest finished is taken up first
  const still = jobs.filter(s => s.held && !me.ours('site:' + s.id)).sort((a, b) => rest(w, a) - rest(w, b)),
    hand = month * clamp(1 - 0.7 * me.leans.daring, 0.3, 2);
  for (const s of still) {
    const since = (held[s.id] ??= w.t),
      need = rest(w, s);
    if (w.t - since < 6) continue; // or the men would be sent for and sent home by turns
    // An able head makes sure that it can be finished this time
    if (me.able >= 0.4 ? B.cash + 3 * spare - left - need > hand : B.cash > 2 * month) {
      const r = bring(
        w,
        me,
        'goOn',
        { site: s.id },
        { key: 'site:' + s.id, why: `There is money again for ${jobOf(w, s)}, and it is a pity to let it stand.` },
      );
      if (r.done) delete held[s.id];
      return;
    }
    // Only what we could not pay for with all we have, and with all that two more years would leave us
    if (w.t - since >= 24 && need > Math.max(0, spare) * 24 + B.cash && w.t - (me.notes.gave ?? -99) >= 12) {
      const r = bring(
        w,
        me,
        'giveUp',
        { site: s.id },
        {
          key: 'site:' + s.id,
          why: `${Cap(jobOf(w, s))} has stood still for two years, and there is no money for it in sight.`,
        },
      );
      if (r.ok) me.notes.gave = w.t;
      return;
    }
  }
}
// What a job is good for when money or men are short
const brings = s =>
  s.firm
    ? 3
    : s.kind === 'mend'
      ? 2.5
      : s.kind === 'building'
        ? s.homes || s.use === 'shop'
          ? 2
          : 1
        : s.kind === 'road'
          ? 1.2
          : 1;
const promised = (w, road) =>
  road &&
  (w.trade?.bargains ?? [])
    .filter(b => b.state === 'running')
    .flatMap(b => b.give.filter(p => p.k === 'road' && p.road === road && !p.done).map(p => ({ ...p, to: b.to })))[0];

// ---- The road men
function spending(w, me, V) {
  if (me.setting('spend') === 'hand' || me.ours('spend')) return;
  const E = w.econ,
    need = E.roadsNeed,
    now = E.budget.roads,
    { notes } = me,
    ago = w.t - (notes.spent ?? -99),
    put = (roads, about) => {
      const r = bring(w, me, 'spend', { roads }, { key: 'spend', ...about });
      if (r.ok) notes.spent = w.t;
    };
  if (V.short) {
    if (now > 0.55 * need && ago >= 3)
      put(Math.round((0.5 * need) / 5) * 5, {
        why: 'There is not the money for more. The roads will have to wait.',
        expects: 'They will get worse, and carting will cost more.',
      });
    return;
  }
  const wary = me.guess('harm of bad roads', 1, { spread: 0.35 }) * (1 + 0.5 * me.leans.care + 0.2 * me.leans.public),
    thrift = 1 - 0.3 * me.leans.daring,
    at = roads => roads * thrift + wary * sum(V.roads.map(r => harm(r, r.l.mode, settles(w, r, roads, V.craft))));
  let best = now;
  for (let x = 0.5; x <= 2.01; x += 0.1) {
    const roads = Math.round((x * need) / 5) * 5;
    if (at(roads) < at(best) - 0.01) best = roads;
  }
  const worst = V.roads.reduce((a, r) => (!a || r.l.wear > a.l.wear ? r : a), null),
    bad = worst?.l.wear > 0.5;
  if (best > now && V.B.cash < V.keep && !bad) return;
  // Not for a trifle, and not every year: the men have to live by it
  if (Math.abs(best - now) < 15 || at(now) - at(best) < 0.05 * need || ago < (bad && best > now ? 6 : 30)) return;
  if (best > now) {
    const r = V.roads.reduce((a, r) => (harm(r, r.l.mode, r.l.wear) > harm(a, a.l.mode, a.l.wear) ? r : a));
    put(best, {
      why: `${Cap(r.name)} has ${tons(r.tonnes)} on it every month, and every rut in it is paid for. The road men should have ${pounds(best)} a month.`,
      expects: 'Better roads by degrees, over two or three years.',
    });
  } else {
    // Hard roads want little, and able men get through more of it. Otherwise it is paid for in ruts
    const hard = V.roads.filter(r => r.l.mode === 'metalled').length > 1,
      able = V.craft > 1.05;
    put(best, {
      why: hard
        ? `Roads of hard stone want less mending. ${pounds(best)} a month is enough for all of them now.`
        : able
          ? `The men get through more than they did, and ${pounds(best)} a month will keep the roads as they are.`
          : `The roads can do with less. ${pounds(best)} a month will keep carts moving.`,
      expects: hard || able ? 'The roads hold, and we have the difference.' : 'They will be a little rougher for it.',
    });
  }
}

// ---- Roads that will be worn out
const LIMIT = me => clamp(0.56 - 0.1 * me.leans.care - 0.04 * me.leans.public, 0.42, 0.66),
  // how far ahead this head sees, in months: nothing at all below .15, two years at .9
  AHEAD = me => clamp(Math.round(32 * (me.able - 0.15)), 0, 24),
  // and how many roads they have dug up at once
  ONCE = me => (me.able >= 0.45 ? 1 : 4);
function wornOut(w, me, V) {
  const limit = LIMIT(me),
    ahead = AHEAD(me);
  return V.roads
    .filter(r => !r.busy && !me.ours(r.key) && r.l.wear >= 0.36)
    .map(r => {
      const rate = me.guess(r.key + ':wears', 1, { spread: 0.3 }),
        wear = foresee(w, r.l, { months: 36, tonnes: r.tonnes, craft: V.craft, rate }),
        at = [r.l.wear, ...wear].findIndex(x => x >= limit); // in how many months
      return { ...r, wear, at: at < 0 ? Infinity : at };
    })
    .filter(r => r.at <= ahead)
    .sort((a, b) => a.at - b.at || b.tonnes - a.tonnes);
}
// What it saves in three years to have it laid now
function saves(w, r, V) {
  const anew = foresee(w, { ...r.l, wear: 0.05 }, { months: 36, tonnes: r.tonnes, craft: V.craft });
  return sum(r.wear.map((x, i) => Math.max(0, harm(r, r.l.mode, x) - harm(r, r.l.mode, anew[i]))));
}
const cost = (w, h) => h.work * w.econ.wage * OVER + h.other,
  digging = V => V.jobs.filter(s => s.kind === 'road' && !s.held).length;
function renewals(w, me, V) {
  if (me.setting('relay') === 'hand' || V.short) return;
  const due = wornOut(w, me, V),
    once = ONCE(me);
  if (!due.length || digging(V) >= once || waits(w, me, 'relay')) return;
  const together = due.filter(r => r.at <= due[0].at + 8),
    // Men and carts are to be had in summer. It is begun then, if it can wait; and the more there is of it, the sooner
    summer = [2, 3, 4, 5, 6, 7].includes(date(w).month);
  if (due[0].at > 0 && (!summer || due[0].at > 6 + 6 * (together.length - 1))) return;
  let n = digging(V);
  const dear = [];
  for (const r of due) {
    if (n >= once) break;
    const c = cost(w, laying(r.l)),
      worth = saves(w, r, V),
      v = me.sound({ key: r.key, cost: c, worth, after: 5 });
    if (!v.ok) {
      if (v.why === 'bare' || v.why === 'dear') dear.push({ act: 'relay', args: { road: r.l.id }, cost: c, worth, r });
      continue;
    }
    const others = together.length - 1,
      a = bring(
        w,
        me,
        'relay',
        { road: r.l.id },
        {
          key: r.key,
          why: r.at
            ? `${Cap(r.name)} will not last ${r.at > 12 ? 'two winters more' : 'another winter'}.${others > 0 ? ` ${Cap(few(others))} more ${others > 1 ? 'are' : 'is'} going the same way, and they cannot all be dug up at once.` : ''}`
            : `${Cap(r.name)} is worn out. Every load on it costs more than it should.`,
          expects: 'A sound road, and no more than the usual mending for some years.',
        },
      );
    if (a.ok) n++;
  }
  if (dear.length > 1)
    large(
      w,
      me,
      V,
      dear,
      `${Cap(few(dear.length))} of our roads are going at the same time, and we cannot pay for them out of hand.`,
    );
}

// ---- Which road is made up next
const NEXT = { track: ['road', 'metalled'], marsh: ['road', 'metalled'], road: ['metalled'] };
function choices(w, me, V) {
  const keep = me.brief?.aim === 'keep' ? me.brief.place : null,
    // how many years of what it saves the region they reckon it is worth
    years = clamp(5 + 4 * me.leans.daring + 3 * me.leans.care + 2 * me.leans.public, 1, 14),
    out = [];
  for (const r of V.roads) {
    if (r.busy || me.ours(r.key)) continue;
    const was = harm(r, r.l.mode, settles(w, r, w.econ.budget.roads, V.craft));
    for (const mode of NEXT[r.l.mode] ?? []) {
      const laid = usually(w, r.l, mode)?.id;
      if (!laid) continue;
      const after = harm(r, mode, settles(w, r, w.econ.budget.roads, V.craft, { mode, surface: laid })),
        each = was - after,
        c = cost(w, making(r.l, mode)),
        love = keep && (r.l.a === keep || r.l.b === keep) ? 1.6 : 1;
      if (each > 0) out.push({ ...r, mode, each, cost: c, worth: each * 12 * years * love });
    }
  }
  return out.sort((a, b) => b.worth / b.cost - a.worth / a.cost);
}
function better(w, me, V) {
  if (me.setting('road') === 'hand') return;
  // A promise first. An able head orders it in good time; a poor one when they think that it will just do
  for (const r of V.roads) {
    const p = promised(w, r.l.id);
    if (!p || r.busy || me.ours(r.key)) continue;
    const q = me.quote('road', { road: r.l.id, mode: p.mode });
    if (!q.ok || (me.able < 0.4 && p.due - w.t > q.months)) continue;
    bring(
      w,
      me,
      'road',
      { road: r.l.id, mode: p.mode },
      {
        key: r.key,
        why: `We have promised it to ${w.parties[p.to]?.name ?? 'them'} by ${when(w, p.due)}.`,
        expects: p.due - w.t >= q.months ? 'Done in time.' : 'It will hardly be done in time.',
      },
    );
    return;
  }
  const bold = me.leans.daring > 0.4;
  // Economic Planning has a works on its drawing board. Somebody able hears of that, and waits to see what it leaves
  if (me.able >= 0.4 && w.departments.of.planning?.notes.plans?.some(p => p.state === 'drawing' && p.what === 'works'))
    return;
  if (V.short || digging(V) >= (bold ? 2 : 1) || waits(w, me, 'road')) return;
  // They look about them first, and then there is some time between one road and the next
  if (w.t < 4 || w.t - (me.notes.made ?? -99) < 9 || me.brief?.aim === 'debt') return;
  // Whoever could not pay the road men last winter orders no new road this summer
  if (w.t - (me.notes.short ?? -99) < (bold ? 9 : 18)) return;
  const all = choices(w, me, V).filter(c => c.worth * (1 + 0.6 * me.leans.care) > c.cost),
    one = all.filter((c, i) => all.findIndex(o => o.l === c.l) === i); // each road once, the best way of making it
  // A bold head has them all made up at once, with borrowed money
  if (bold && one.length > 2 && !digging(V)) {
    const L = one.map(c => ({ act: 'road', args: { road: c.l.id, mode: c.mode }, cost: c.cost, worth: c.worth, r: c })),
      why = 'The region will not grow on roads like these. They should be made up together, and not one in two years.';
    if (large(w, me, V, L, why, [0.6, 0.4, 0.2])) return void (me.notes.made = w.t);
  }
  for (const c of one.slice(0, 3)) {
    const v = me.sound({ key: c.key + c.mode, cost: c.cost, worth: c.worth, after: 12 });
    if (v.ok) {
      const r = bring(
        w,
        me,
        'road',
        { road: c.l.id, mode: c.mode },
        {
          key: c.key,
          why: grounds(w, me, c),
          expects: `Worth its cost in about ${few(Math.max(1, Math.round(c.cost / c.each / 12)))} year${c.cost / c.each / 12 < 1.5 ? '' : 's'}, by what is saved on carting and in horses.`,
        },
      );
      if (r.ok) me.notes.made = w.t;
      return;
    }
  }
}
// Why this road: what it is now, and what this head looks at first
function grounds(w, me, c) {
  const at = w.places[c.end].name,
    load = Cap(tons(c.tonnes)),
    hard = c.mode === 'metalled';
  if (me.leans.care > 0.4 && c.folk > 50)
    return `${Math.round(c.folk / 10) * 10} people at ${at} have to come and go by ${c.name}${c.l.mode === 'marsh' ? ', and half the winter it is under water' : c.l.mode === 'track' ? ', which is no more than a track' : ''}. ${hard ? 'It should have hard stone' : 'It should be a made road'}.`;
  if (c.l.mode === 'marsh')
    return `${load} a month are dragged through the wet on ${c.name}. ${hard ? 'It should be raised and laid with hard stone' : 'It should be raised and made up'}.`;
  if (c.l.mode === 'track')
    return `${Cap(c.name)} is no more than a track, and ${load.toLowerCase()} go over it every month.`;
  return `${load} go over ${c.name} every month, and gravel does not stand it. Hard stone would.`;
}

// Several roads in one project, with the loan as its first step. Finance judges it again.
// shares: how much of it they would borrow, though we had the money. They ask for the most first, and for less if
// lenders or Finance won't have it
function large(w, me, V, L, why, shares = [0]) {
  if (!can().some(a => a.name === 'project') || w.t - (me.notes.large ?? -99) < 24) return false;
  const c = sum(L.map(x => x.cost)),
    worth = sum(L.map(x => x.worth)),
    lacks = 1.1 * c - Math.max(0, V.B.cash - V.left - V.keep),
    months = 240,
    key = 'project:roads';
  if (me.ours(key)) return false;
  const plans = shares
    .map(s => Math.ceil(Math.max(s * c, lacks) / 250) * 250)
    .filter((x, i, A) => x >= 500 && A.indexOf(x) === i)
    .map(amount => ({ amount, q: me.quote('borrow', { amount, months }) }))
    .filter(
      ({ amount, q }) =>
        q.ok && me.sound({ key, cost: c, worth, after: 14, loan: { amount, months, rate: q.rate } }).ok,
    )
    .map(p => ({ ...p, says: wouldRaise(w, { key, cost: c, brings: 0, worth, after: 14, amount: p.amount, months }) }));
  const { amount, says } = plans.find(p => p.says.ok) ?? plans[0] ?? {};
  if (!amount) return false;
  me.notes.large = w.t;
  // Finance won't have any of it. It is laid before the player with what they say, or left
  if (!says.ok && me.setting('project', amount) !== 'ask') return false;
  // Finance says how the money is best raised. If they won't, it is an ordinary loan that the player may sign for
  const steps = [
      says.step ?? { act: 'borrow', args: { amount, months } },
      ...L.map(({ act, args }) => ({ act, args })),
    ],
    say = `${Cap(few(L.length))} roads to be ${L.every(x => x.act === 'relay') ? 'laid afresh' : 'made up'}`,
    against = says.ok ? {} : { against: { dept: 'finance', why: `${OBJECT[says.why] ?? 'It is not sound'}.` } };
  return bring(
    w,
    me,
    'project',
    { steps, say, ...against },
    {
      key,
      cost: c,
      why: `${why} ${Cap(list(L.map(x => x.r.name)))}.`,
      expects: `${pounds(amount)} of it borrowed, and paid off in ${few(months / 12)} years.`,
    },
  ).ok;
}
const OBJECT = {
  lenders: 'Nobody will lend us so much',
  dear: 'We should run out of money before it was done',
  poor: 'It will never be worth what it costs',
  bare: 'It would leave us with too little in hand',
  pinched: 'Too much of what comes in would go to lenders',
};

// ---- Mending
function mending(w, me, V) {
  const { month } = date(w);
  // In April for the year; and before the winter whatever has a bad roof over somebody's head
  if (![3, 8].includes(month) || V.short) return;
  const E = w.econ,
    L = Object.values(w.buildings).filter(
      b => b.owner === US && b.gone == null && (b.state.vac || b.state.ruin > 0) && !me.ours('building:' + b.id),
    );
  if (!L.length) return;
  const H = E.history.at(-1)?.places ?? {},
    // Would anybody live there? A poor head may be quite wrong about it
    wanted = b =>
      !!b.people ||
      !b.homes ||
      (H[b.place]?.empty ?? 0) / Math.max(1, H[b.place]?.homes ?? 1) <
        0.05 * me.guess('wanted:' + b.place, 1, { spread: 0.8 }) * (1 + 0.5 * me.leans.care);
  if (me.setting('mend') !== 'hand') {
    let purse = V.B.cash - V.left - V.keep / 2;
    const now = L.filter(b => wanted(b) && (month === 3 || (b.people && b.state.ruin >= 1)))
        .map(b => ({ b, ...repair(w, b.id) }))
        .filter(x => !x.no)
        .sort(
          (x, y) =>
            (y.b.people > 0) - (x.b.people > 0) || y.b.state.ruin - x.b.state.ruin || (x.b.id < y.b.id ? -1 : 1),
        ),
      take = [];
    let n = sum(V.jobs.map(load));
    for (const x of now) {
      if (x.cost > purse || n + 0.25 > V.T.hold || take.length >= 24) continue;
      purse -= x.cost;
      n += 0.25;
      take.push(x);
    }
    if (take.length) {
      const at = {};
      for (const { b } of take) at[b.place] = (at[b.place] || 0) + 1;
      bring(
        w,
        me,
        'mend',
        { buildings: take.map(x => x.b.id) },
        {
          key: 'mend',
          why: `${month === 3 ? "The year's mending" : 'Roofs that will not keep the winter out'}: ${list(Object.entries(at).map(([p, n], i) => `${few(n)}${i ? '' : n > 1 ? ' buildings' : ' building'} at ${w.places[p].name}`))}.`,
          expects: month === 3 ? 'All sound before the winter.' : 'Dry by Christmas.',
        },
      );
    }
  }
  if (me.setting('demolish') === 'hand' || month !== 3 || waits(w, me, 'demolish')) return;
  // Past mending, and nobody wants it: one a year comes down. A head who lets things go leaves it standing
  const down =
    me.leans.care < -0.4 ? null : L.find(b => b.state.ruin >= 2 && !b.people && !b.firm && costOf(b.kit) && !wanted(b));
  if (down)
    bring(
      w,
      me,
      'demolish',
      { building: down.id },
      {
        key: 'building:' + down.id,
        why: 'Nobody has lived there for years, and it is past mending. The ground can be used again.',
      },
    );
}

// ---- Whose turn it is
function turns(w, me, V) {
  if (me.able < 0.3 || me.setting('putFirst') === 'hand' || V.jobs.length < 2 || V.short) return;
  const Q = V.at ?? allot(w, { hold: V.T.hold }),
    live = V.jobs.filter(s => !s.held && s.work > 0),
    press = s => {
      const p = promised(w, s.road);
      return p ? 6 - clamp((p.due - w.t) / 12, 0, 3) : brings(s);
    },
    // it stands waiting, and has for two months
    stuck = live.filter(s => ['builders', 'clerks'].includes(Q.get(s)?.why) && (s.stopped || 0) >= 2);
  for (const s of stuck) {
    const before = live.find(o => live.indexOf(o) < live.indexOf(s) && press(s) - press(o) >= 1 && done(o) < 0.6);
    if (!before || me.ours('site:' + s.id) || theirs(me, before)) continue;
    const p = promised(w, s.road);
    bring(
      w,
      me,
      'putFirst',
      { site: s.id, before: before.id },
      {
        key: 'site:' + s.id,
        why: p
          ? `It is promised by ${when(w, p.due)}. ${Cap(jobOf(w, before))} can wait.`
          : `${Cap(jobOf(w, s))} is wanted sooner than ${jobOf(w, before)}.`,
      },
    );
    return;
  }
}

const busyWith = (w, V) => {
  const s = V.jobs.find(s => !s.held && s.at > 0) ?? V.jobs.find(s => !s.held),
    n = V.jobs.filter(s => !s.held).length - 1;
  if (!s) return V.jobs.length ? 'Waiting for money' : 'Keeping the roads up';
  return `${s.kind === 'mend' ? 'Mending' : Cap(jobOf(w, s))}${n > 0 ? `, and ${few(n)} more` : ''}`;
};

department('works', {
  name: 'Works',
  clerks: 1.6,
  set: 'ask',
  sets: { spend: 'run', mend: 'run' },
  first: w => plain(w, 'works'),
  decide(w, me) {
    const V = look(w, me);
    purse(w, me, V);
    spending(w, me, V);
    renewals(w, me, V);
    better(w, me, V);
    mending(w, me, V);
    turns(w, me, V);
    me.dept.doing = busyWith(w, V);
  },
});
