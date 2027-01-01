// The letters of the owners, answered by Economic Planning: signed, sent back with one figure altered, or declined.
//   answers(x)          one letter a month, and whatever has come back to an offer of ours
//   offer(x, o, why)    an offer of our own to an owner
//   gain(x, o) -> { ok, seen, low }    what an offer is worth to us, as this head sees it. seen: pounds on the whole,
//                       with the hands that are kept on; low: the most we should be out of pocket in a bad year
// What they would say to an offer only sending it tells, and there are three tries for a department as for the player.
// How far somebody can be pushed is what an able head knows. A poor one asks too much, and has lost a month, or signs
// what they were sent.
import { worksWorth } from '../owners.mjs';
import { plotPrice } from '../index.mjs';
import { bell, clamp, nameOf, sum } from '../money.mjs';
import { letters, reckon, talk } from '../../trade/offers.mjs';
import { picks, roadGain } from '../../trade/mind.mjs';
import { now } from '../../trade/books.mjs';
import { several } from '../../trade/terms.mjs';
import { about, feel, few, jobs, pays, roughly } from './planning-look.mjs';

const find = (o, side, k) => o[side].find(p => p.k === k);
const worth = (w, to, side, p) => sum(picks(w, to, side, p).map(q => plotPrice(w, q)));

// A works of ours: what it would fetch, or what it ought to bring in over ten years, if that is more. Somebody who
// can't pay the clerks next month looks at it otherwise
function worthToUs(x, f) {
  const { cash, income, outgo, service } = x.B;
  if (cash < 1.2 * x.month && income < outgo + service) return 0.7 * worksWorth(f);
  const y = feel(x, 'firm:' + f.id, pays(x, f.way, f.place, f.size, f.work, 0), 0.13);
  return Math.max(worksWorth(f), f.open ? 0.3 * f.plant + 7 * y * f.plant + f.cash : 0);
}
export function gain(x, o) {
  const { w, me } = x,
    T = reckon(w, o).table,
    d = 0.15 * me.leans.daring,
    keep = find(o, 'ask', 'keep'),
    f = w.firms[o.firm];
  // Money, over the years of it: in a bad time, a middling one and a good one
  let v = (0.33 - d) * T[0].us + 0.42 * T[1].us + (0.25 + d) * T[2].us,
    much = Math.abs(T[0].us) + 0.3 * Math.abs(T[2].us);
  for (const [side, by] of [
    ['give', -1],
    ['ask', 1],
  ])
    for (const p of o[side]) {
      if (p.k === 'plots') v += by * worth(w, o.to, side, p);
      if (p.k === 'works') v += by * worthToUs(x, w.firms[p.works]);
      if (p.k === 'now') much += p.amount * 0.5;
      if (p.k === 'lend' && side === 'ask') {
        // Money lent to us is worth what it would cost elsewhere, if there is a use for it
        const q = me.quote('borrow', { amount: p.amount, months: Math.max(12, o.months) }),
          use = x.saving || x.B.cash < 3 * x.month;
        if (use) v += (p.amount * (q.rate ?? w.econ.bank + 2.5) * 0.55 * o.months) / 1200;
      }
    }
  if (keep && f) {
    const L = f.books.slice(-3),
      bad = L.length > 2 && L.every(b => b.profit < 0),
      risk = !bad ? 0.05 : f.cash < 3 * f.books.at(-1).cost ? 0.65 : 0.35;
    v += jobs(x, f.place, keep.hands * risk) * (1 + 0.6 * me.leans.care);
  }
  const seen =
      v + (1 - me.able) * 0.4 * much * clamp(bell(w, 'gain', me.head?.id ?? 'clerk', o.to, Math.floor(w.t / 6)), -2, 2),
    low = Math.min(0, ...T.map(t => t.low));
  return { ok: seen > 0 && x.B.cash - x.B.left + low > x.want * x.month * 0.7, seen, low, v };
}

// ---- What the other side would still sign
// The one figure of each kind of letter that can be moved, and how, a little, more and a good deal
const by = (side, k, key, L, how) => ({ side, k, key, to: v => L.map(n => how(v, n)) }),
  times = (v, n) => Math.max(1, Math.round((v * n) / 5) * 5),
  part = (v, n) => Math.max(0.05, Math.round((v - n) * 20) / 20);
const LEVER = {
  fall: by('give', 'bear', 'share', [0.1, 0.2, 0.3], part),
  short: by('give', 'lend', 'rate', [0.5, 1, 2], (v, n) => Math.min(12, v + n)),
  rates: by('give', 'rates', 'share', [0.1, 0.25, 0.5], part),
  plots: by('ask', 'now', 'amount', [1.25, 1.6, 2.1], times),
  works: by('ask', 'now', 'amount', [1.15, 1.3, 1.5], times),
  road: by('ask', 'now', 'amount', [1.25, 1.6, 2.2], times),
  ahead: by('give', 'buy', 'price', [0.98, 0.95, 0.92], (v, n) => Math.round(v * n * 100) / 100),
  idle: by('ask', 'lend', 'rate', [0.25, 0.5, 1], (v, n) => Math.max(0.5, v - n)),
};
const altered = (o, l, v) => ({ ...o, [l.side]: o[l.side].map(p => (p.k === l.k ? { ...p, [l.key]: v } : p)) });
// Their letter with that figure as far our way as this head thinks they would go, or null
export function bargain(x, l) {
  const { w, me } = x,
    lever = LEVER[l.kind],
    p = lever && find(l.offer, lever.side, lever.k);
  if (!p) return null;
  const tries = lever
    .to(p[lever.key])
    .filter((v, i, L) => v !== p[lever.key] && L.indexOf(v) === i)
    .map(v => altered(l.offer, lever, v));
  let far = 0;
  while (far < tries.length && reckon(w, tries[far]).answer === 'yes') far++;
  const miss = (1 - me.able) * 1.6 * clamp(bell(w, 'pushes', me.head?.id ?? 'clerk', l.id), -2, 2);
  return tries[clamp(Math.round(far + miss), 0, tries.length) - 1] ?? null;
}

// ---- Words
const firmOf = (w, l) => w.firms[l.offer.firm],
  v = (x, l, one, more) => (several(x.w, l.to) ? more : one);
const WHY = {
  fall: (x, l, f) => `${nameOf(x.w, l.to)} ${v(x, l, 'wants', 'want')} us to bear a part of the loss. ${hands(x, f)}`,
  short: (x, l, f) => `${nameOf(x.w, l.to)} ${v(x, l, 'is', 'are')} short of money. ${hands(x, f)}`,
  rates: (x, l, f) => `${nameOf(x.w, l.to)} ${v(x, l, 'complains', 'complain')} of the rates. ${hands(x, f)}`,
  plots: (x, l) => `${nameOf(x.w, l.to)} would build houses for the hands if the ground were cheap.`,
  works: (x, l) =>
    `${nameOf(x.w, l.to)} would take ${x.w.firms[find(l.offer, 'give', 'works').works].name} off our hands.`,
  ahead: (x, l) => `${nameOf(x.w, l.to)} would sell to us ahead, at a price that suits us.`,
  idle: (x, l) =>
    `${nameOf(x.w, l.to)} ${v(x, l, 'has', 'have')} money lying idle and would lend it to us for less than lenders ask.`,
  road: (x, l) => `${nameOf(x.w, l.to)} would pay a part of the road.`,
};
const hands = (x, f) => (f ? `${about(f.hands)[0].toUpperCase() + about(f.hands).slice(1)} people work there.` : '');

const risks = g => (g.low < -20 ? ` It might cost us ${roughly(-g.low)}.` : ''),
  dear = (x, l, g) => `${nameOf(x.w, l.to)} ${v(x, l, 'asks', 'ask')} more than it is worth to us.${risks(g)}`,
  NOT = {
    ...{ fall: dear, short: dear, ahead: dear, road: dear },
    rates: (x, l) => `If ${nameOf(x.w, l.to)} ${v(x, l, 'is', 'are')} let off, the others will ask for the same.`,
    plots: (x, l) => `${nameOf(x.w, l.to)} ${v(x, l, 'offers', 'offer')} less than the ground would fetch.`,
    works: (x, l) => `${nameOf(x.w, l.to)} ${v(x, l, 'offers', 'offer')} less than it is worth.`,
    idle: (x, l) => `We have no use for the money that ${nameOf(x.w, l.to)} would lend us.`,
  };
const put = (x, o, about) => x.put('send', { offer: o }, about);
export function offer(x, o, why, g = gain(x, o), urgent = false) {
  const f = x.w.firms[o.firm];
  (x.N.deals ??= {})[o.to] = { t: x.w.t, firm: o.firm, why };
  return put(x, o, {
    ...{ why, key: 'owner:' + o.to, cost: Math.max(0, -g.low), urgent },
    expects: f ? `${f.name} keeps its hands for ${few(o.months / 12)} years.` : undefined,
  });
}

// An offer of ours came back with other terms: those, or nothing
function back(x) {
  const { w, N } = x;
  for (const [to, d] of Object.entries(N.deals ?? {})) {
    const k = talk(w, to, d.firm);
    if (w.t - d.t > 4 || !k.tries) {
      if (w.t - d.t > 1) delete N.deals[to];
      continue;
    }
    if (!k.terms) continue;
    delete N.deals[to];
    const g = gain(x, k.terms);
    if (!g.ok) continue;
    put(x, k.terms, {
      why: `${d.why} They would have it on the terms they have sent back.`,
      key: 'owner:' + to,
      cost: Math.max(0, -g.low),
    });
    return true;
  }
}

export function answers(x) {
  const { w, me, N } = x;
  if (me.setting('send') === 'hand' && me.setting('decline') === 'hand') return;
  if (back(x)) return;
  const wait = Math.min(2, Math.round(1 / me.strength) - 1),
    tried = (N.tried ??= {});
  for (const id in tried) if (w.t - tried[id].t > 6) delete tried[id];
  // The oldest first. With few clerks it lies for a month or two
  const l = letters(w).filter(
    l =>
      w.t - l.t > wait &&
      !me.ours('letter:' + l.id) &&
      !w.departments.proposals.some(p => p.key === 'letter:' + l.id) &&
      !tried[l.id]?.done,
  )[0];
  if (!l) return;
  const key = 'letter:' + l.id,
    f = firmOf(w, l),
    done = () => (tried[l.id] = { t: w.t, done: true });
  if (l.kind === 'road') return road(x, l, done);
  const g = gain(x, l.offer);
  // Their letter lies before the player in any case. Only what matters needs a paper of ours beside it
  if (me.setting('send') === 'ask' && Math.abs(g.v) < 100) return void done();
  // Somebody they can do without, or who asks too much of us, may still come down
  if (!tried[l.id] && Math.max(Math.abs(g.v), -g.low) > 25) {
    const better = bargain(x, l);
    if (better && gain(x, better).ok) {
      tried[l.id] = { t: w.t };
      const r = put(x, better, {
        ...{ why: WHY[l.kind]?.(x, l, f) ?? `${nameOf(w, l.to)} ${v(x, l, 'has', 'have')} written to us.`, key },
        ...{ expects: 'They asked for more, and ought to take this.', cost: Math.max(0, -g.low) },
      });
      if (r.ok || r.why !== 'it is not left to us') return;
    }
  }
  if (g.ok) {
    const r = put(x, l.offer, {
      ...{ why: WHY[l.kind]?.(x, l, f) ?? `${nameOf(w, l.to)} ${v(x, l, 'has', 'have')} written to us.`, key },
      cost: Math.max(0, -g.low),
    });
    if (r.ok) done();
    return;
  }
  done();
  x.put(
    'decline',
    { letter: l.id, ...(l.kind === 'works' ? { all: true } : {}) },
    {
      why:
        g.seen <= 0
          ? NOT[l.kind](x, l, g)
          : `We cannot spare what ${nameOf(w, l.to)} ${v(x, l, 'asks', 'ask')} for, as things are.`,
      key,
    },
  );
}

// A road is made by Works, and has to be there by the day. So it is promised only together with the work
function road(x, l, done) {
  const { w, me } = x,
    p = find(l.offer, 'give', 'road'),
    args = { road: p.road, mode: p.mode },
    on = find(l.offer, 'ask', 'now')?.amount ?? 0,
    f = firmOf(w, l),
    key = 'letter:' + l.id;
  done();
  const q = me.quote('road', args),
    saves = f ? roadGain(w, f, now(w, f), p).month : 0;
  // What others save by it counts as well: as much again, for most roads
  const sound =
    q.ok &&
    q.months < p.by - 1 &&
    me.sound({ key, cost: Math.max(0, q.cost - on), after: q.months, worth: saves * 2 * 60 + 200 });
  if (sound && sound.ok)
    return x.put(
      'project',
      {
        steps: [
          { act: 'send', args: { offer: l.offer } },
          { act: 'road', args },
        ],
      },
      {
        why: `${nameOf(w, l.to)} would pay ${roughly(on)} towards it, and ${v(x, l, 'is not the only one who uses', 'are not the only ones who use')} that road.`,
        expects: `A ton costs less to cart, for everybody along it.`,
        ...{ cost: q.cost - on, key },
      },
    );
  return x.put(
    'decline',
    { letter: l.id },
    {
      why: q.ok
        ? `The road would cost about ${roughly(q.cost)}, and ${nameOf(w, l.to)} ${v(x, l, 'offers', 'offer')} ${roughly(on)}.`
        : 'That road cannot be made at present.',
      key,
    },
  );
}
