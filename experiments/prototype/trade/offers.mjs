// Offers and bargains between the Administration and any owner. This is the front door of the job: terms.mjs says what
// an offer can be, mind.mjs what they make of it, and here it is sent, signed, carried out month by month, broken, or
// brought to us in a letter.
import { sell } from '../record.mjs';
import { temper, wishes, given, handOver, worksWorth } from '../sim/owners.mjs';
import { low, many } from './goods.mjs';
import {
  US,
  RANK,
  clamp,
  sum,
  last,
  nameOf,
  owners,
  firmsOf,
  lastRow,
  inputs,
  bank,
  move,
  lendOut,
  callIn,
  loan,
  loanReceipts,
  hold,
  ground,
  freePlots,
  monthsDone,
  seen,
  price as costs,
} from './books.mjs';
import {
  when,
  say,
  exact,
  plural,
  share,
  tidy,
  Cap,
  trade,
  kept,
  live,
  about,
  several,
  plain,
  options,
  sentence,
  lasts,
  able,
  blocks,
  OWN,
  roadName,
  sure,
} from './terms.mjs';
import { books, weigh, least, three, running, mix, picks, roadGain, reckon, whole } from './mind.mjs';
import { write, docket, brief } from './letters.mjs';
import { roadBy } from './clauses.mjs';
import { answer } from './replies.mjs';
import { press } from './gazette.mjs';
import { acts } from '../core/door.mjs';
import { beside } from '../core/press.mjs';
export { when, parts, options, optionFor, sentence, habits, sure, plain, able, trade, roadName } from './terms.mjs';
export { reckon } from './mind.mjs';
export { owners } from './books.mjs';

// ---- Talking
// ------------------------------------------------------------------------------------------------------------------
// Three letters, and then they have other things to do. The answers are the same however often you ask, so without this
// you could creep up to the least they'd take.
const TRIES = 3,
  REST = 3,
  key = o => (o.firm ? `${o.to}|${o.firm}` : o.to),
  same = (a, b) =>
    a &&
    b &&
    a.to === b.to &&
    a.firm === b.firm &&
    a.months === b.months &&
    JSON.stringify([a.give, a.ask]) === JSON.stringify([b.give, b.ask]);
export function talk(w, to, firm) {
  const k = w.trade?.talks?.[key({ to, firm })];
  return k && w.t - k.t < REST
    ? { ...k, left: TRIES - k.tries, until: k.t + REST }
    : { t: w.t, tries: 0, best: null, terms: null, left: TRIES, until: w.t };
}
// Can it be sent at all? What they would say to it only sending tells
function sendable(w, offer) {
  const o = whole(structuredClone(offer)),
    a = able(w, o);
  if (!a.ok) return a;
  const k = talk(w, o.to, o.firm),
    theirs = same(o, k.terms);
  if (k.left <= 0 && !theirs && !letter(w, o))
    return {
      ok: false,
      why: `${nameOf(w, o.to)} will not hear any more about it before ${when(w, k.until - w.t)}.`,
      left: 0,
    };
  return { ok: true, o, k, theirs };
}
// Send it. Yes signs it there and then. Returns { ok, answer, bargain?, why?, left }.
export function send(w, offer) {
  const may = sendable(w, offer);
  if (!may.ok) return may;
  const { o, k, theirs } = may,
    T = trade(w),
    l = letter(w, o),
    r = reckon(w, o, theirs || l ? {} : k);
  if (r.answer === 'yes' || (l && r.why[0]?.part !== 'cannot')) {
    const m = sign(w, o, r);
    delete T.talks[key(o)];
    return { ...m, answer: { ...r, answer: 'yes', ...answer(w, o, { ...r, answer: 'yes' }) }, left: TRIES };
  }
  T.talks[key(o)] = {
    t: k.tries ? k.t : w.t,
    tries: k.tries + 1,
    best: Math.max(k.best ?? -Infinity, r.worth),
    terms: r.terms || null,
    from: o.from ?? null,
    gave: r.terms
      ? [...r.gave, ...(r.stands ? [] : [r.terms])]
      : (k.from ?? null) === (o.from ?? null)
        ? k.gave || []
        : [],
    price: r.quote ?? null,
  };
  return {
    ok: false,
    answer: { ...r, ...answer(w, o, r, { tries: k.tries, sure: sure(w, o.to) }) },
    left: TRIES - k.tries - 1,
  };
}
const letter = (w, o) => {
  const l = o.from && trade(w).letters.find(l => l.id === o.from && l.state === 'open');
  return l && same(o, whole(l.offer)) ? l : null;
}; // their own words, unchanged: they stand by them
// all: it is not for sale to anybody, and for three years nobody else need write about it
export function decline(w, id, all) {
  const l = trade(w).letters.find(l => l.id === id);
  if (l?.state === 'open') {
    const p = all && l.offer.give.find(p => p.k === 'works');
    if (p) (w.trade.notForSale ??= {})[p.works] = w.t + 36;
    l.state = 'declined';
    l.ended = w.t;
  }
  return l;
}

// ---- Making it, keeping it, breaking it
// ---------------------------------------------------------------------------------------
const note = (w, b, text, kind = 'paid') => {
    const e = { t: w.t, text, kind, bargain: b.id, to: b.to };
    b.log.push(e);
    if (b.log.length > 80) b.log.splice(1, 1);
    return e;
  },
  has = (w, id) => (several(w, id) ? 'have' : 'has'),
  firmOfB = (w, b) => (b.firm ? w.firms[b.firm] : null);
const pay = (w, b, from, amount, what) => {
  const x = move(w, from, from === US ? b.to : US, amount, firmOfB(w, b), what);
  if (from === US) b.paid.us += x;
  else b.paid.them += x;
  b.net = (b.net || 0) + (from === US ? x : -x);
  return x;
}; // net: what we have paid them on balance, loans apart
function holds(w) {
  for (const f of Object.values(w.firms)) {
    const B = live(w).filter(b => b.firm === f.id && b.ask.some(p => p.k === 'keep'));
    if (B.length || f.keep)
      hold(
        w,
        f,
        Math.max(0, ...B.flatMap(b => b.ask.filter(p => p.k === 'keep').map(p => p.hands))),
        Math.max(0, ...B.map(b => b.until)),
        last(B)?.id,
      );
  }
}
export function make(w, offer) {
  const o = whole(structuredClone(offer)),
    a = able(w, o);
  if (!a.ok) return a;
  const r = reckon(w, o);
  return r.answer === 'yes' ? { ...sign(w, o, r), answer: r } : { ok: false, why: r.says, answer: r };
}
function sign(w, o) {
  const T = trade(w),
    f = about(w, o),
    b = {
      id: `g${T.next++}`,
      to: o.to,
      firm: f?.open !== false ? f?.id : undefined,
      give: o.give,
      ask: o.ask,
      months: o.months,
      t: w.t,
      until: w.t + o.months,
      state: 'running',
      said: sentence(w, o),
      paid: { us: 0, them: 0 },
      owed: { us: 0, them: 0 },
      missed: { us: 0, them: 0 },
      log: [],
    },
    sides = [
      ['ask', b.to, US],
      ['give', US, b.to],
    ]; // theirs first, so our purse can carry ours
  // Select both parcels before either title passes.
  for (const [side] of sides)
    for (const p of b[side])
      if (p.k === 'plots' || p.k === 'let') {
        p.ids = picks(w, b.to, side, p).map(x => x.id);
        p.worth = sum(p.ids.map(i => ground(w, w.plots[i])));
      }
  for (const [side, payer] of sides) for (const p of b[side]) if (p.k === 'now') pay(w, b, payer, p.amount);
  for (const [side, payer, taker] of sides)
    for (const p of b[side]) {
      if (p.k === 'lend') {
        const l = lendOut(w, payer, taker, p.amount, p.rate, o.months, f);
        p.loan = l?.id;
        p.borrower = l?.to;
        p.lender = l?.from;
        p.left = l?.left || 0;
        b.paid[payer === US ? 'us' : 'them'] += p.left;
      }
      if (p.k === 'plots' || p.k === 'let') {
        for (const i of p.ids)
          if (p.k === 'plots') sell(w, i, taker, `bargain ${b.id}`);
          else w.plots[i].lease = { to: taker, until: b.until, bargain: b.id };
      }
      if (p.k === 'road') p.due = w.t + p.by;
      if (p.k === 'works') {
        p.worth = worksWorth(w.firms[p.works]);
        handOver(w, w.firms[p.works], b.to);
      }
    }
  T.bargains.push(b);
  const l = o.from && T.letters.find(l => l.id === o.from);
  if (l?.state === 'open' && l.to === b.to) {
    l.state = 'taken';
    l.bargain = b.id;
    if (l.kind === 'plots') given(w, b.to);
  }
  holds(w);
  note(w, b, `Signed. ${b.said}`, 'signed');
  if (!lasts(b)) {
    b.state = 'kept';
    b.ended = w.t;
  }
  return { ok: true, bargain: b };
}
const undo = (w, b) => {
  for (const p of [...b.give, ...b.ask])
    if (p.k === 'let') for (const i of p.ids) if (w.plots[i].lease?.bargain === b.id) delete w.plots[i].lease;
};
const owing = (w, b, side) => sum(b[side].filter(p => p.k === 'lend').map(p => loan(w, p.loan)?.left || 0));
// What a side would owe by walking away today: a tenth more than the worth of what it had still to do, at today's
// prices. They also give back what we have paid them on balance, since hands kept on have no price. Whoever borrowed
// pays the loan back at once.
export function toBreak(w, b, who = 'us') {
  const B = { ...books(w, b.to, b.firm), sure: 1 };
  const got = three(B, Math.max(1, b.until - w.t), running(w, b.to, b.firm));
  // Price guarantees can run either way. Repay the other side's cash at risk
  // or cover the outstanding financial promises, whichever is greater.
  // Keeping hands on is work, not cash owed to the Administration.
  const value = sum(
    [...b.give, ...b.ask].filter(p => !['lend', 'keep'].includes(p.k)).map(p => mix(B, i => got[i].got.get(p) || 0)),
  );
  const premium = 1.1 * value;
  // Arrears are collected separately. Count them towards any refund so
  // missing an instalment cannot pay the other side twice.
  const net = (b.net || 0) + b.owed.us - b.owed.them;
  return who === 'us'
    ? owing(w, b, 'ask') + Math.max(0, premium, -net)
    : owing(w, b, 'give') + Math.max(0, -premium, net);
}
function broke(w, b, who, why) {
  const mine = who === 'us',
    side = mine ? 'ask' : 'give',
    due_ = toBreak(w, b, who),
    fine = Math.max(0, due_ - owing(w, b, side)),
    payer = mine ? US : b.to,
    n = nameOf(w, b.to);
  b.state = mine ? 'we broke' : 'they broke';
  b.ended = w.t;
  undo(w, b);
  holds(w);
  let back = 0,
    lent = 0;
  const x = move(w, payer, mine ? b.to : US, fine, firmOfB(w, b), 'a broken bargain');
  for (const p of b[side])
    if (p.k === 'lend') {
      const l = loan(w, p.loan);
      if (l) {
        back += callIn(w, l);
        lent += l.left;
        p.left = l.left;
      }
    }
  b.owed[who] += fine - x;
  b.paid[who] += x + back;
  const paid = x + back,
    rest = b.owed[who] + lent;
  return note(
    w,
    b,
    `${why} ${paid + rest < 1 ? 'Nothing was owed.' : mine ? `We paid ${n} ${say(paid)} in damages${rest > 1 ? ` and still owe ${say(rest)}` : ''}.` : `${n} paid us ${say(paid)} in damages${rest > 1 ? ` and still ${several(w, b.to) ? 'owe' : 'owes'} ${say(rest)}` : ''}.`}${mine ? ' They will not forget it.' : ''}`,
    'broken',
  );
}
export function leave(w, id) {
  const b = kept(w).find(b => b.id === id && b.state === 'running');
  if (!b) return { ok: false, why: 'That bargain is over.' };
  return { ok: true, event: broke(w, b, 'us', `We broke our bargain with ${nameOf(w, b.to)}.`) };
}

// Once a month, after sim's month() or from inside it: carry out what is due, see who has kept their word, and hear
// from owners with something to ask. Returns what happened, newest last.
export function due(w, { mail = true } = {}) {
  const clock = w.t;
  w.t = monthsDone(w);
  try {
    return settle(w, mail);
  } finally {
    w.t = clock;
  }
}
// The same as the page and everybody else plays it: what happened stands among the news
export function post(w) {
  for (const e of due(w))
    w.econ.news.push({
      ...{ t: e.t, text: e.text },
      ...(e.letter ? { letter: e.letter } : {}),
      ...(e.bargain ? { bargain: e.bargain } : {}),
    });
}
// And when the month is over, the newspaper (sim/month.mjs, the step `paper`)
post.paper = w => press(w);
function settle(w, mail) {
  const T = trade(w),
    ev = [];
  if (T.done != null && T.done >= w.t) return ev;
  T.done = w.t;
  if (seen(w) === T.seen || !seen(w).length) {
    T.seen.push({ t: w.t - 1, world: { ...w.econ.world } });
    if (T.seen.length > 240) T.seen.shift();
  }
  const filled = new Map(),
    receipts = loanReceipts(w);
  for (const b of T.bargains) {
    const n = nameOf(w, b.to),
      was = { us: 0, them: 0 };
    for (const [who, from] of [
      ['us', US],
      ['them', b.to],
    ])
      if (b.owed[who] > 0.005) {
        const x = pay(w, b, from, b.owed[who], b.state === 'running' ? 'a bargain' : 'a broken bargain');
        b.owed[who] -= x;
        if (b.owed[who] <= 0.005)
          ev.push(
            note(
              w,
              b,
              who === 'us'
                ? `We have paid ${n} the last of what we owed.`
                : `${n} ${has(w, b.to)} paid the last of what was owed.`,
            ),
          );
      }
    if (b.t >= w.t) continue;
    // A loan in the sim can outlive the promises that went with it.
    let loss = 0;
    for (const [side, who] of [
      ['give', 'them'],
      ['ask', 'us'],
    ])
      for (const p of b[side]) {
        if (p.k !== 'lend' || !p.left) continue;
        const r = receipts(p);
        b.paid[who] += r.paid;
        p.left = r.left;
        loss += r.lost;
        was[who] = Math.max(was[who], r.late);
      }
    if (loss > 0.01) ev.push(note(w, b, `We lost ${say(loss)} on the loan to ${n}.`, 'loss'));
    if (b.state !== 'running') continue;
    const f = firmOfB(w, b),
      open = f && f.open !== false && (f.owner === b.to || (f.owner === 'outside' && 'firm:' + f.id === b.to));
    const r = open ? lastRow(f) : null;
    if (f && !open && (loss > 0.01 || [...b.give, ...b.ask].some(p => OWN.has(p.k)))) {
      ev.push(over(w, b));
      continue;
    }
    let ours = 0,
      theirs = 0;
    const bill = x => {
      if (x > 0) ours += x;
      else theirs -= x;
    };
    const quantity = (good, available, wanted) => {
      const key = f.id + ':' + good,
        used = filled.get(key) || 0;
      const q = Math.min(wanted, Math.max(0, available - used));
      filled.set(key, used + q);
      return q;
    };
    let late = null;
    for (const p of b.give) {
      if (p.k === 'month') bill(p.amount);
      if (p.k === 'buy' && r) {
        const q = quantity(p.good, r.sold ?? r.out, p.tonnes);
        bill((p.price - (r.sold ? r.sales / r.sold : r.price)) * q);
      }
      if (p.k === 'supply' && r)
        bill((costs(w, p.good, f.place) - p.price) * quantity(p.good, r.out * (inputs(w, f)[p.good] || 0), p.tonnes));
      if (p.k === 'bear' && r?.profit < 0) bill(-r.profit * p.share);
      if (p.k === 'rates') bill((r?.rates || 0) * p.share);
      if (p.k === 'road' && !p.done) {
        if (RANK[w.roads[p.road].mode] >= RANK[p.mode]) {
          p.done = w.t;
          ev.push(note(w, b, `The road for ${n} is ${w.t < p.due ? 'open early' : 'open'}, as we promised.`, 'done'));
        } else if (w.t >= p.due) late = p;
      }
    }
    for (const p of b.ask) {
      if (p.k === 'month') bill(-p.amount);
      if (p.k === 'share' && r?.profit > 0) bill(-r.profit * p.share);
    }
    if (late) {
      ev.push(broke(w, b, 'us', `${Cap(roadName(w, late.road))} is not the road we promised ${n}.`));
      continue;
    }
    // Each side's payments are set against each other, and the difference changes hands.
    const net = ours - theirs,
      who = net > 0 ? 'us' : 'them',
      x = pay(w, b, net > 0 ? US : b.to, Math.abs(net), 'a bargain'),
      short = Math.abs(net) - x;
    if (short > 0.005) {
      b.missed[who] += short;
      b.owed[who] += short;
      b.behind = b.lastShort === who ? b.behind + 1 : 1;
      b.lastShort = who;
      ev.push(
        note(
          w,
          b,
          who === 'us'
            ? `We are ${say(short)} short of what we owe ${n} this month.`
            : `${n} could not pay ${say(short)} of what was due to us this month.`,
          'missed',
        ),
      );
    } else b.behind = 0;
    const bad = b.behind >= 3 ? who : was.us >= 3 ? 'us' : was.them >= 3 ? 'them' : null;
    if (bad) {
      ev.push(
        broke(
          w,
          b,
          bad,
          bad === 'us' ? `We have missed three payments to ${n}.` : `${n} ${has(w, b.to)} missed three payments.`,
        ),
      );
      continue;
    }
    const k = b.ask.find(p => p.k === 'keep');
    if (k && r) {
      const tried = Math.max(r.hands, f.can && f.work ? f.can * f.work + (f.office || 0) : 0);
      if (tried < k.hands * 0.97 - 1 && w.t - b.t > 2) {
        b.thin = (b.thin || 0) + 1;
        if (b.thin >= 2) {
          ev.push(broke(w, b, 'them', `${n} promised ${k.hands} hands and ${has(w, b.to)} ${r.hands}.`));
          continue;
        }
      } else b.thin = 0;
    }
    if (w.t >= b.until && (b.owed.us > 0.005 || b.owed.them > 0.005 || was.us || was.them)) {
      ev.push(broke(w, b, b.owed.us > 0.005 || was.us ? 'us' : 'them', 'The last payment fell short.'));
      continue;
    }
    if (w.t >= b.until) {
      undo(w, b);
      b.state = 'kept';
      b.ended = w.t;
      holds(w);
      const d = b.paid.us - b.paid.them,
        rest = owing(w, b, 'give') - owing(w, b, 'ask');
      ev.push(
        note(
          w,
          b,
          `The bargain with ${n} has run its time, and both sides kept to it. ${Math.abs(d) < 1 ? 'It came out even.' : `We are ${say(d)} ${d > 0 ? 'the worse' : 'the better'} for it.`}${Math.abs(rest) > 1 ? ` ${say(rest)} of the loan is still to be paid back.` : ''}`,
          'kept',
        ),
      );
      continue;
    }
    if (w.t - b.t > 2) {
      const B = books(w, b.to, b.firm),
        left = b.until - w.t,
        old = running(w, b.to, b.firm),
        stay = three(B, left, old),
        go = three(
          B,
          left,
          old.filter(d => d.b !== b),
        ),
        gain = mix(B, i => go[i].v - stay[i].v),
        back = owing(w, b, 'give'),
        cost =
          toBreak(w, b, 'them') -
          back +
          (back > 0.6 * B.cash ? 1e9 : back * 0.05) +
          0.05 * B.sales * (1 + kept(w).filter(x => x.to === b.to && x.state === 'kept').length);
      if (gain > cost)
        ev.push(
          broke(
            w,
            b,
            'them',
            `${n} ${has(w, b.to)} broken the bargain. Keeping it would have cost them ${say(gain)} more by ${when(w, left)}.`,
          ),
        );
    }
  }
  for (const l of T.letters)
    if (l.state === 'open') {
      const f = l.offer.firm && w.firms[l.offer.firm];
      if (
        w.t >= l.until ||
        (f && (!f.open || !firmsOf(w, l.to).includes(f))) ||
        (l.kind === 'road' && !able(w, l.offer).ok)
      ) {
        l.state = 'lapsed';
        l.ended = w.t;
      }
    }
  if (mail)
    for (const l of hear(w)) {
      T.letters.push(l);
      ev.push({ t: w.t, kind: 'letter', letter: l.id, to: l.to, text: l.brief });
    }
  return ev;
}
function over(w, b) {
  // the works is gone, or has changed hands: nobody broke their word, and there is nobody to claim from
  const f = firmOfB(w, b),
    n = f.name;
  undo(w, b);
  b.state = 'ended';
  b.ended = w.t;
  holds(w);
  const d = b.paid.us - b.paid.them;
  return note(
    w,
    b,
    `${f.open === false ? `${n}'s works has shut` : `${n}'s works has changed hands`}, and our bargain has ended with it.${Math.abs(d) < 1 ? '' : ` We are ${say(d)} ${d > 0 ? 'the worse' : 'the better'} for it.`}`,
    'broken',
  );
}

// ---- What owners bring to us
// ----------------------------------------------------------------------------------------------------
export const letters = (w, id) => (w.trade?.letters || []).filter(l => l.state === 'open' && (!id || l.to === id)),
  bargains = (w, id) => kept(w).filter(b => !id || b.to === id);
// Most months bring nothing. One letter a month, or two if somebody is in trouble, and nobody writes twice in a year.
// Whoever was refused or not answered waits longer before asking for the same thing: two years, then three
// About a road they write once. They write again only if something has changed: we broke our word about it, a bridge or
// a stretch has gone, or four years on it has got a good deal worse
const again = (w, T, l) => {
  const L = T.letters.filter(x => x.to === l.to && x.kind === l.kind),
    t = w.t;
  if (l.kind === 'road') {
    const id = l.offer.give[0].road,
      was = last(L.filter(x => x.offer.give[0].road === id)),
      r = w.roads[id];
    if (!was) return true;
    return (
      kept(w).some(
        b => b.state === 'we broke' && b.ended > was.t && b.give.some(p => p.k === 'road' && p.road === id),
      ) ||
      (r.shut && !was.shut) ||
      (t - was.t >= 48 && r.wear > (was.wear ?? 0.3) + 0.15)
    );
  }
  let n = 0;
  for (let i = L.length - 1; i >= 0 && L[i].state !== 'taken'; i--) n++;
  return !L.length || t - last(L).t >= 12 * (n + 1);
};
function hear(w) {
  const T = w.trade,
    out = [];
  for (const id of owners(w)) {
    if (T.letters.some(l => l.to === id && w.t - l.t < 12) || live(w, id).length) continue;
    const firms = firmsOf(w, id).filter(f => f.open !== false && f.books?.length);
    for (const f of firms.length ? firms : [null]) {
      const l = causes(w, id, f?.id, f === (firms[0] ?? null))
        .filter(l => again(w, T, l))
        .sort((a, b) => b.stake - a.stake)[0];
      if (l) {
        out.push(l);
        break;
      }
    }
  }
  // Several works can use the same road. Only the strongest proposal
  // belongs in the post while an improvement is still under discussion.
  const roads = new Set(T.letters.filter(l => w.t - l.t < 24 && l.kind === 'road').map(l => l.offer.give[0].road));
  return out
    .sort((a, b) => b.stake - a.stake)
    .filter(l => {
      if (l.kind !== 'road') return true;
      const road = l.offer.give[0].road;
      if (roads.has(road)) return false;
      roads.add(road);
      return true;
    })
    .filter((l, i) => !i || (i === 1 && ['short', 'fall'].includes(l.kind)))
    .map(l => {
      const id = `l${T.next++}`,
        { say, ...L } = { id, t: w.t, until: w.t + beside(3), state: 'open', ...l, offer: { ...l.offer, from: id } },
        { text, open, close, by, used } = write(w, { ...L, say }, several(w, l.to));
      return {
        ...L,
        text,
        open,
        close,
        by,
        used,
        docket: docket(w, { ...L, say }, nameOf(w, l.to)),
        brief: brief(w, { ...L, say }, nameOf(w, l.to)),
      };
    }); // the words are put together in letters.mjs
}
// What they might write about today, all of it: trouble, a road, and whatever sim/owners.mjs says they can't have
// without us. Each is an offer they would themselves sign
function causes(w, id, firm, first) {
  const L = [],
    T = w.parties[id] && temper(w, id);
  const B = books(w, id, firm),
    n = B.n,
    H = 24,
    base = three(B, H, running(w, id, firm)),
    good = n?.good,
    P = base[0].price,
    letter = (kind, stake, say, offer) => {
      const o = whole({ to: id, ...(firm ? { firm } : {}), months: H, ...offer }),
        r = weigh(w, o, B, o.months === H ? base : undefined);
      return !blocks(w, o).length && r.worth >= least(w, o, B)
        ? { to: id, kind, stake, say: { good, ...say }, offer: o }
        : null;
    };
  if (n && n.hands >= 3 && base[0].least < -0.05 * B.credit) {
    const need = tidy(clamp(-base[0].least * 1.1, 0, 3 * B.sales));
    if (need >= 20)
      for (const up of [2, 1, 0]) {
        const l = letter(
          'short',
          -base[0].least + B.stand * 0.1,
          { at: (n.profit < 0 && base[1].own < 0) || P >= B.quote ? 0 : P },
          {
            give: [{ k: 'lend', amount: need, rate: Math.round((bank(w) * 100 + up) * 4) / 4 }],
            ask: [{ k: 'keep', hands: n.hands }],
          },
        );
        if (l) {
          L.push({ ...l, stake: l.stake + 1e4 });
          break;
        }
      }
  }
  if (n && n.hands >= 8 && base[0].own < 0 && P < B.quote) {
    const cut = Math.round(base[0].cut);
    if (cut >= 3)
      for (const [s, g] of [
        [0.5, 0.25],
        [0.6, 0.25],
        [0.75, 0.25],
        [0.75, 0.1],
      ]) {
        const l = letter(
          'fall',
          cut * w.econ.wage * 12,
          { at: P, cut },
          {
            give: [{ k: 'bear', share: s }],
            ask: [
              { k: 'keep', hands: n.hands },
              { k: 'share', share: g },
            ],
          },
        );
        if (l) {
          L.push({ ...l, stake: l.stake + 2e3 });
          break;
        }
      }
  }
  if (n) {
    const R = options(w, id, 'give', firm)
      .filter(o => o.part.k === 'road')
      .map(o => ({ o, g: roadGain(w, B.f, n, o.part) }))
      .sort((a, b) => b.g.month - a.g.month)[0];
    if (R && R.g.month * 60 > 300 && R.g.month > (T && T.building + T.restless > 1 ? 0.012 : 0.025) * B.sales) {
      const amount = tidy(Math.min(R.g.month * 60 * 0.3, B.cash * 0.4));
      if (amount >= 20) {
        const by = roadBy(w, R.o.part),
          l =
            by <= 36 &&
            /* nobody asks for what can't be done, and in three years a good deal can */ letter(
              'road',
              R.g.month * 24,
              { save: R.g.month },
              { months: Math.max(18, by), give: [{ ...R.o.part, by }], ask: [{ k: 'now', amount }] },
            );
        if (l) L.push({ ...l, wear: w.roads[R.o.part.road].wear, shut: !!w.roads[R.o.part.road].shut });
      }
    }
  }
  for (const q of first && !id.includes(':') ? wishes(w, id) : []) {
    if (q.firm && q.firm !== firm) continue;
    if (q.kind === 'idle' && B.owing <= 0) {
      const amount = tidy(Math.min(q.amount * 0.5, B.cash * 0.35, 6000));
      if (amount >= 200)
        for (let rate = Math.ceil(B.save * 400) / 4; rate <= bank(w) * 100 + 2; rate += 0.25) {
          const l = letter('idle', amount * 0.02, {}, { months: 36, give: [], ask: [{ k: 'lend', amount, rate }] });
          if (l) {
            L.push(l);
            break;
          }
        }
    }
    if (q.kind === 'rates')
      for (const share of [0.25, 0.5, 1]) {
        const l = letter(
          'rates',
          n.rates * 48,
          { was: q.was, now: w.econ.rates },
          { give: [{ k: 'rates', share }], ask: [{ k: 'keep', hands: n.hands }] },
        );
        if (l) {
          L.push({ ...l, say0: w.econ.rates, say1: q.was });
          break;
        }
      }
    if (q.kind === 'plots') {
      const P = freePlots(w, US, q.place).slice(0, 2),
        worth = sum(P.map(p => ground(w, p)));
      if (P.length && P.some(p => p.use === 'home')) {
        const amount = Math.max(5, tidy(worth * 0.35)),
          l = letter(
            'plots',
            worth * 2,
            { worth },
            {
              give: [{ k: 'plots', place: q.place, n: P.length }],
              ask: [
                { k: 'now', amount },
                { k: 'keep', hands: n.hands },
              ],
            },
          );
        if (l) L.push(l);
      }
    }
    if (q.kind === 'works') {
      const g = w.firms[q.works];
      if (w.trade.notForSale?.[g.id] > w.t) continue;
      for (const part of [0.75, 0.6, 0.45]) {
        const amount = tidy(Math.min(q.spare * 0.8, worksWorth(g) * part));
        const l =
          amount >= 20 &&
          letter(
            'works',
            amount * 0.3,
            { works: g.name, open: g.open },
            { months: 12, give: [{ k: 'works', works: g.id }], ask: [{ k: 'now', amount }] },
          );
        if (l) {
          L.push(l);
          break;
        }
      }
    }
    if (q.kind === 'ahead') {
      const o = options(w, id, 'give', firm).find(o => o.part.k === 'buy');
      if (o)
        for (const f of [0.95, 0.97, 0.99, 1]) {
          const price = Math.round(n.p * f * 100) / 100,
            l = letter(
              'ahead',
              n.sales * 0.15,
              { price },
              { give: [{ ...o.part, price: n.p > 20 ? Math.round(price) : price }] },
            );
          if (l && l.offer.give[0].price) {
            L.push(l);
            break;
          }
        }
    }
  }
  return L;
}

// ---- At the desk
// -------------------------------------------------------------------------------------------------------------
// What the player does with the post, through the door (core/door.mjs). The last three are how the papers lie: stamps,
// what was written back and forth, Garside's minute, a draft, and what has been read. No rule asks for them, but they
// are kept with the letter, so they belong to the game as it was played.
const papers = (o, change) => {
  for (const k in change)
    if (change[k] === null) delete o[k];
    else o[k] = change[k];
  return o;
};
const planning = { dept: 'planning' },
  none = why => ({ ok: false, why });
acts({
  send: {
    ...planning,
    quote(w, { offer }) {
      const { ok, why } = offer?.to ? sendable(w, offer) : none('Say to whom');
      return { ok, why: why ?? 'It can be sent. What they say to it only they know' };
    },
    does: (w, { offer }) => send(w, offer),
  },
  decline: {
    ...planning,
    quote: (w, { letter }) =>
      w.trade?.letters.some(l => l.id === letter && l.state === 'open')
        ? { ok: true, why: 'They are told that we will not' }
        : none('There is no such letter to answer'),
    does: (w, { letter, all }) => decline(w, letter, all) ?? none('There is no such letter'),
  },
  leave: {
    ...planning,
    quote(w, { bargain }) {
      const b = kept(w).find(b => b.id === bargain && b.state === 'running');
      if (!b) return none('That bargain is over.');
      const cost = toBreak(w, b);
      return { ok: true, cost, why: `It would cost us ${say(cost)}, and they would not forget it` };
    },
    does: (w, { bargain }) => leave(w, bargain),
  },
  // { letter }, or by its place in its list a newspaper, a telegram, a line of the news, a cutting
  read: {
    does(w, { letter, issue, wire, news, cutting }) {
      const { issues, wires, news: N, cuttings } = w.econ,
        e = letter
          ? trade(w).letters.find(l => l.id === letter)
          : (issues?.[issue] ?? wires?.[wire] ?? N[news] ?? cuttings?.[cutting]);
      e.read ??= w.t;
    },
  },
  // { letter } or { bargain }, and change: what is otherwise now. null takes a thing away
  desk: {
    does(w, { letter, bargain, change }) {
      const o = letter ? trade(w).letters.find(l => l.id === letter) : kept(w).find(b => b.id === bargain);
      o.desk = papers(o.desk ?? { marks: [] }, change);
    },
  },
  // What we are writing first, by whom it is for. null: it is sent, or thrown away
  draft: {
    does(w, { to, paper }) {
      papers((trade(w).drafts ??= {}), { [to]: paper });
    },
  },
});
