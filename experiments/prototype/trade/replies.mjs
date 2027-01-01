// What they write back when we have made an offer: yes, no, or not on those terms. mind.mjs works out the answer and
// its reasons; here it is put in their own words.
// As in real letters of the kind, a refusal gives a reason, two at most, and a counter-offer changes one thing. He
// writes it on the sheet and sends it back, and his note only says why. The docket carries all the terms.
//   answer(w, o, r, { tries }) -> { says, would?, docket?, brief }: o our offer, r what reckon() made of it, tries how
//   many answers they have written this season
import { hash, nameOf, cash } from './books.mjs';
import { plain, several } from './terms.mjs';
import { manner, minute } from './letters.mjs';
import { cap, few, part, rate, whole, lasting } from './facts.mjs';
import { low as goods, many as many_ } from './goods.mjs';
import { sterling } from '../page/words.mjs';
const price = x => sterling(Math.round(x * 100) / 100),
  or = (p, ...L) => L[Math.round(p.amount) % L.length],
  small = s => s[0].toLowerCase() + s.slice(1); // or: two ways of saying it, by the sum

// ---- Reasons, in the four ways they are put. p: the part of the offer it is about
// ------------------------------------------------
// short: a man of few words. office: for owners, clients or members. plain: most people. Somebody who seldom writes
// leaves the first word out of the plain one
const REASON = {
  short: {
    now: (p, x) =>
      or(p, `I am not going to pay ${whole(p.amount)} at once.`, `${whole(p.amount)} is more than I will pay.`),
    month: (p, x) => `${whole(p.amount)} a month is too much.`,
    lent: (p, x) =>
      x.mine
        ? `After the last time I want more than ${rate(p.rate)}.`
        : `${cap(rate(p.rate))} is not enough for the use of the money.`,
    borrow: (p, x) => `I do not want to borrow at ${rate(p.rate)}.`,
    buy: (p, x) => `${price(p.price)} a ton is too low.`,
    supply: (p, x) => `I can buy ${goods(p.good)} for less than ${price(p.price)} a ton.`,
    share: (p, x) => `${cap(part(p.share))} of the profit is too much to give up.`,
    keep: (p, x) => `I will not undertake to keep ${few(p.hands)} hands in a bad year.`,
    plots: (p, x) => 'I am not parting with the land for that.',
    let: (p, x) => 'I want a rent for the land.',
    pain: (p, x) => 'One bad year on those terms and I should have nothing in hand.',
    owing: (p, x) => 'I do not care to owe money.',
    most: (p, x) =>
      x.lent > 0.8 * x.cash ? 'It is nearly all the money I have.' : 'It is too large a part of what I have.',
    books: (p, x) => 'I do not care to have my books seen.',
    tied: (p, x) => `I do not want to be tied for ${x.term}.`,
    mine: (p, x) => 'You did not keep to the last agreement and I have to allow for that.',
    other: (p, x) => `You did not keep to your agreement with ${x.other}, and I have to allow for that.`,
    promise: (p, x) => 'I cannot count a promise as money.',
    little: (p, x) => 'There is not enough in it.',
    nothing: (p, x) => 'You offer nothing for it.',
    down: (p, x) => 'I must have something down.',
    monthly: (p, x) => 'I must have something every month.',
    more: (p, x) => `${whole(p.amount)} is not enough.`,
    loss: (p, x) => 'I am not going to stand the whole of a loss.',
    lossmore: (p, x) => 'It leaves too much of the loss with me.',
    off: (p, x) => 'It is not enough off the rates.',
    cheap: (p, x) => `${price(p.price)} a ton is not enough.`,
    struck: (p, x) => 'I will not have that clause struck out.',
    late: (p, x) => 'I want it done sooner than that.',
    cut: (p, x) => 'You have cut it down too far.',
    long: (p, x) => `${cap(x.ours)} is too long.`,
    brief: (p, x) => `${cap(x.ours)} is not long enough.`,
    dropped: (p, x) => `${cap(x.good)} ${x.are} lower than when I last wrote.`,
    turned: (p, x) => 'Matters have altered since I last wrote.',
    dear: (p, x) => `${price(p.price)} a ton is more than I will pay.`,
  },
  office: {
    now: (p, x) =>
      p.amount < 0.3 * x.cash
        ? x.S === 'I'
          ? `I am not prepared to pay as much as ${whole(p.amount)}.`
          : `${whole(p.amount)} is more than ${small(x.S)} are prepared to pay.`
        : `${x.S} cannot see ${x.their} way to paying ${whole(p.amount)} at once.`,
    month: (p, x) =>
      x.S === 'I'
        ? `I consider ${whole(p.amount)} a month to be too much.`
        : or(
            p,
            `A payment of ${whole(p.amount)} a month is considered to be too high.`,
            `${x.S} are of opinion that ${whole(p.amount)} a month is too much.`,
          ),
    lent: (p, x) =>
      `${x.S} do not consider ${rate(p.rate)} sufficient${x.mine ? ', after what happened on the last occasion' : ''}.`,
    borrow: (p, x) => `${x.S} do not wish to borrow at ${rate(p.rate)}.`,
    buy: (p, x) => `A price of ${price(p.price)} a ton is less than can be got elsewhere.`,
    supply: (p, x) => `${cap(goods(p.good))} can be had at present for less than ${price(p.price)} a ton.`,
    share: (p, x) => `${x.S} could not agree to give up ${part(p.share)} of the profit.`,
    keep: (p, x) => `No undertaking can be given to keep ${few(p.hands)} hands on whatever the state of trade may be.`,
    plots: (p, x) => `${x.S} do not wish to part with the land on those terms.`,
    let: (p, x) => `${x.S} would require a rent for the land.`,
    pain: (p, x) => 'In the event of a bad year it would leave nothing in hand.',
    owing: (p, x) => `${x.S} have an objection to owing money.`,
    most: (p, x) =>
      `The sum mentioned is ${x.lent > 0.8 * x.cash ? 'nearly the whole' : 'too large a part'} of what is in hand.`,
    books: (p, x) => `${x.S} do not wish the books to be inspected.`,
    tied: (p, x) => `${x.S} do not wish to be bound for ${x.term}.`,
    mine: (p, x) => 'The last agreement was not kept by the Administration, and that has had to be taken into account.',
    other: (p, x) => `It is understood that the Administration did not keep its agreement with ${x.other}.`,
    promise: (p, x) =>
      `A good deal of what is offered depends on the Administration being in a position to carry it out.`,
    little: (p, x) => `${x.S} do not consider that there is sufficient advantage in it.`,
    nothing: (p, x) => 'I do not find that anything is offered in return.',
    down: (p, x) => `${x.S} would require a payment on signing.`,
    monthly: (p, x) => `${x.S} would require a monthly payment.`,
    more: (p, x) => `${x.S} do not consider ${whole(p.amount)} sufficient.`,
    loss: (p, x) => `${x.S} could not bear the whole of any loss.`,
    lossmore: (p, x) => `${x.S} consider that the Administration should bear more of the loss.`,
    off: (p, x) => `${x.S} do not consider the reduction in the rates sufficient.`,
    cheap: (p, x) => `${x.S} do not consider ${price(p.price)} a ton sufficient.`,
    struck: (p, x) => `${x.S} cannot agree to the clause being struck out.`,
    late: (p, x) => `${x.S} would require the work to be done sooner.`,
    cut: (p, x) => `${x.S} cannot agree to the reduction which has been made.`,
    long: (p, x) => `${x.S} consider ${x.ours} to be too long.`,
    brief: (p, x) => `${x.S} do not consider ${x.ours} to be long enough.`,
    dropped: (p, x) => `The price of ${x.good} has fallen since my last letter.`,
    turned: (p, x) => 'The position has altered since my last letter.',
    dear: (p, x) => `${x.S} consider ${price(p.price)} a ton to be too high.`,
  },
  plain: {
    now: (p, x) =>
      p.amount > 0.5 * x.cash
        ? `${x.I} could not find ${whole(p.amount)} all at once.`
        : or(
            p,
            `${x.I} do not think that ${x.i} ought to pay ${whole(p.amount)} for it.`,
            `${whole(p.amount)} is a good deal more than ${x.i} had thought of.`,
          ),
    month: (p, x) =>
      or(
        p,
        `${whole(p.amount)} a month is more than it is worth to ${x.me}.`,
        `${x.I} could not undertake to pay ${whole(p.amount)} a month.`,
      ),
    lent: (p, x) => `${x.I} could not lend it at ${rate(p.rate)}${x.mine ? ' after what happened before' : ''}.`,
    borrow: (p, x) => `${x.I} would sooner not borrow at ${rate(p.rate)}.`,
    buy: (p, x) => `${x.I} think that ${x.i} can get more than ${price(p.price)} a ton for it.`,
    supply: (p, x) => `${x.I} can get ${goods(p.good)} for less than that where ${x.i} buy it now.`,
    share: (p, x) => `${x.I} could not spare ${part(p.share)} of what ${x.i} clear.`,
    keep: (p, x) => `${x.I} could not pay ${few(p.hands)} people if trade was bad.`,
    plots: (p, x) => `${x.I} do not want to let the land go at that.`,
    let: (p, x) => `${x.I} should want some rent for the land.`,
    pain: (p, x) => `${x.I} should have nothing left if there was a bad year.`,
    owing: (p, x) => `${x.I} do not like to be in debt.`,
    most: (p, x) =>
      x.lent > 0.8 * x.cash
        ? `${x.I} have very little more than that altogether.`
        : `It is a good part of what ${x.i} have.`,
    books: (p, x) => `${x.I} do not like the idea of the books being gone through.`,
    tied: (p, x) => `${x.I} do not like to be tied to it for ${x.term}.`,
    mine: (p, x) => `${x.I} have to remember that you did not keep to it last time.`,
    other: (p, x) => `${x.I} know that you did not keep to what you had agreed with ${x.other}.`,
    promise: (p, x) => `${x.I} cannot be sure that you will be able to do your part.`,
    little: (p, x) => `${x.I} do not see that there is much in it for ${x.me}.`,
    nothing: (p, x) => `${x.I} do not see that you offer anything for it.`,
    down: (p, x) => `${x.I} should want something down.`,
    monthly: (p, x) => `${x.I} should want something every month.`,
    more: (p, x) => `${x.I} could not do it for ${whole(p.amount)}.`,
    loss: (p, x) => `${x.I} could not stand the whole of a loss by ${x.many ? 'ourselves' : 'myself'}.`,
    lossmore: (p, x) => `It would leave ${x.me} too much of the loss.`,
    off: (p, x) => `It is not enough off the rates to help ${x.me}.`,
    cheap: (p, x) => `${x.I} could not let it go at ${price(p.price)} a ton.`,
    struck: (p, x) => `${x.I} could not do without what you have struck out.`,
    late: (p, x) => `${x.I} should want it done sooner than that.`,
    cut: (p, x) => `${x.I} could not manage with so little.`,
    long: (p, x) => `${x.I} do not like to be tied to it for ${x.ours}.`,
    brief: (p, x) => `${x.I} should want it for longer than ${x.ours}.`,
    dropped: (p, x) => `The price of ${x.good} has gone down since ${x.i} last wrote.`,
    turned: (p, x) => `Things are not as they were when ${x.i} last wrote.`,
    dear: (p, x) => `${x.I} could not give ${price(p.price)} a ton.`,
  },
};
REASON.bare = Object.fromEntries(
  Object.entries(REASON.plain).map(([k, f]) => [k, (p, x) => cap(f(p, x).replace(/^(I|We) /, ''))]),
);

// ---- Who says it, and how. no: the refusal by itself. if: they would, if we did more. can: what they could do
// instead. last: when they won't write again ----
const WHO = {
  pallister: {
    stand: {
      letter: ['I must keep to the terms I sent.', 'My terms are what I sent you.'],
      last: ['I must keep to what I put last time.', 'I have nothing to add to my last terms.'],
    },
    back: ['I have altered it.', 'I have put what I will take.'],
    how: 'short',
    open: ['Your letter received.', 'I have your letter.'],
    yes: ['I agree to this and have signed it.', 'I accept these terms.'],
    no: ['I do not accept this.', 'I cannot sign this.'],
    last: 'That is as far as I shall go.',
  },
  broome: {
    stand: {
      letter: [
        'I am directed to say that the owners adhere to the terms already sent.',
        'The owners are not prepared to depart from the terms in my letter.',
      ],
      last: [
        'The owners adhere to the terms contained in my last letter.',
        'I am directed to refer you to the terms last sent.',
      ],
    },
    back: ['The form is returned herewith, with one alteration.', 'I return the form as amended by the owners.'],
    how: 'office',
    S: 'The owners',
    their: 'their',
    open: ['I have your letter of this month.', 'I am in receipt of your letter, which I have put before the owners.'],
    yes: ['The owners accept the terms, and I have signed for them.', 'I am authorised to accept the terms.'],
    no: [
      'I have laid your proposal before the owners, and they are not able to accept it.',
      'Your proposal has been considered by the owners and is declined.',
    ],
    last: 'I am instructed that the owners will not go beyond this.',
  },
  ockenden: {
    stand: {
      letter: [
        'I told you what I wanted and I have not changed my mind.',
        'The terms I sent you are the terms I want.',
      ],
      last: [
        'I have told you what I will take, and it is on the last sheet I sent.',
        'I will stand by what I last wrote and no more.',
      ],
    },
    back: ['I have put it right on the sheet.', 'You will see what I have altered.'],
    how: 'plain',
    open: ['I have read your letter.'],
    yes: ['I will agree to that, and I have signed it.', 'Very well, I accept it.'],
    no: ['I cannot agree to this.', 'This is of no use to me.'],
    last: 'I have gone as far as I can and I shall not write about it again.',
  },
  tolley: {
    stand: {
      letter: [
        'I think that I must keep to what I first sent you, if you do not mind.',
        'I am afraid that I must ask for the terms I sent.',
      ],
      last: [
        'I am afraid that I must keep to what I said last time.',
        'I think that what I last sent you is the best I can do.',
      ],
    },
    back: [
      'I have made one small alteration, which I hope you will not mind.',
      'I have written in what I could manage.',
    ],
    how: 'plain',
    open: ['Thank you for your letter.', 'I was very glad to have your letter.'],
    yes: ['I am very glad that we have been able to come to terms, and I have signed.', 'That will suit me very well.'],
    no: [
      'I am obliged to you for your letter, but I am afraid that I cannot manage it.',
      'I have been into it, and I am sorry to say that it will not do.',
    ],
    last: 'I do not think that I can do any better.',
  },
  lorrimer: {
    stand: {
      letter: [
        'I must keep to the terms I sent, as I had made them as close as I could.',
        'I cannot do it for less than I put in my terms.',
      ],
      last: ['I must keep to what I last sent.', 'I went as far as I could in my last.'],
    },
    back: ['I have altered the sheet to what I could do.', 'I return it with one alteration.'],
    how: 'plain',
    open: ['Yours to hand.', 'I have your letter about this.'],
    yes: ['I agree to the terms and have signed them.', 'I can do it on those terms.'],
    no: [
      'I have gone through your terms, but I do not see how I could do it.',
      'I am sorry that I cannot accept this.',
    ],
    last: 'I cannot go further than that.',
  },
  averill: {
    stand: {
      letter: ['I adhere to the terms which I sent.', 'My terms were stated in my letter.'],
      last: ['I adhere to the terms in my last letter.', 'My last letter contains my terms.'],
    },
    back: ['I have amended the paper accordingly.', 'The paper is returned with my amendment.'],
    how: 'office',
    S: 'I',
    their: 'my',
    open: ['I have received your letter.'],
    yes: ['I agree to your terms.', 'I have no objection to the terms, and have signed them.'],
    no: ['I have received your proposal and cannot accept it.', 'I must decline your proposal.'],
    last: 'I do not wish to continue the correspondence beyond this.',
  },
  landlords: {
    stand: {
      letter: [
        'I am instructed that my clients adhere to the terms originally sent.',
        'My clients are not disposed to vary the terms of the draft.',
      ],
      last: [
        'My clients adhere to the terms contained in my last letter.',
        'I am instructed not to vary the terms last sent.',
      ],
    },
    back: [
      "The draft is returned herewith, as amended upon my clients' instructions.",
      'I return the draft with one amendment, which is marked.',
    ],
    how: 'office',
    S: 'My clients',
    their: 'their',
    open: [
      'I have received your letter and have submitted it to my clients.',
      'In reply to your letter, I have now seen my clients.',
    ],
    yes: ['My clients accept the terms, and I have signed for them.', 'I am instructed to accept.'],
    no: [
      "I have taken my clients' instructions on your letter, and they are unable to accept the terms proposed.",
      'I am instructed to decline the terms in your letter.',
    ],
    last: 'My clients will not go beyond this.',
  },
  'cray-farms': {
    stand: {
      letter: [
        'We talked it over again and we think we must keep to what we sent you.',
        'We would sooner keep to what we put down at first.',
      ],
      last: [
        'We think we must keep to what we sent last time.',
        'We have said what we could do and it is the same as it was.',
      ],
    },
    back: ['so we have written on it what we could do', 'and we have altered it on the paper'],
    how: 'plain',
    join: true,
    open: ['We have had your letter.'],
    yes: ['We have all agreed to it and I have signed.', 'We think that is fair, and I have signed for the farms.'],
    no: [
      'We have talked over what you sent and we do not see that we can do it.',
      'I read your letter to the others and it was thought we had better not.',
    ],
    last: 'I do not think any of them will alter it any more.',
  },
  'holm-farms': {
    stand: {
      letter: ['I must keep to the terms I sent.', 'The figures I sent you were correct, and I cannot alter them.'],
      last: ['I must keep to the figures in my last letter.', 'My last terms still stand.'],
    },
    back: ['I have corrected the sheet.', 'I return the sheet with one alteration.'],
    how: 'plain',
    open: ['I have your letter.', 'Your letter came and I have gone into it.'],
    yes: ['I have signed it for the farms.', 'The terms are satisfactory and I have signed them.'],
    no: [
      'I have gone through what you propose, and I cannot recommend it to the farms.',
      'The farms cannot accept this.',
    ],
    last: 'I shall not be able to offer anything better.',
  },
  'marrable-farms': {
    stand: {
      letter: [
        'The members adhere to the terms which were approved.',
        'It was resolved to adhere to the terms already sent.',
      ],
      last: [
        'The members adhere to the terms contained in my last letter.',
        'It was resolved to make no alteration in the terms last sent.',
      ],
    },
    back: [
      'The paper is returned, with the amendment which was carried.',
      'I return the paper as amended at the meeting.',
    ],
    how: 'office',
    S: 'The members',
    their: 'their',
    open: ['I beg to acknowledge the receipt of your letter.', 'Your letter was read at the meeting.'],
    yes: [
      'The members have accepted the terms, and I have signed on their behalf.',
      'I am pleased to inform you that the terms have been accepted.',
    ],
    no: [
      'Your proposal was laid before the members, who regret that they cannot accept it.',
      'The members have considered your proposal, and I am asked to decline it.',
    ],
    last: 'I am asked to say that this is the most that the members can do.',
  },
  'lowmere-farms': {
    stand: {
      letter: ['The others want to keep to the terms we sent.', 'We shall have to keep to what we asked for at first.'],
      last: ['The others want to keep to what we sent you last time.', 'We shall have to keep to what I last wrote.'],
    },
    back: ['We have altered it on the sheet.', 'I have written on it what they would agree to.'],
    how: 'plain',
    open: ['We have got your letter.'],
    yes: ['The farms agree to it and I have signed.', 'That will do for us.'],
    no: ['I showed your letter to the others, and they will not have it as it is.', 'We cannot agree to this.'],
    last: 'I do not think the others will go any further.',
  },
  'gant-farms': {
    stand: {
      letter: ['Must keep to the terms sent.', 'Same terms as before.'],
      last: ['Must keep to last terms.', 'Same as last time.'],
    },
    back: ['Have altered it.', 'See sheet.'],
    how: 'bare',
    open: ['Yours received.'],
    yes: ['All right. Have signed.', 'Agreed.'],
    no: ['Cannot do it.', 'No, sorry.'],
    last: 'Cannot do more.',
  },
  'stennet-farms': {
    stand: {
      letter: [
        'We are sorry but we must keep to what we asked.',
        'We do not see how we can do it for less than we asked.',
      ],
      last: [
        'We are sorry but we must keep to what we last sent.',
        'We do not see how we can do better than we said last time.',
      ],
    },
    back: ['We have written on it what we think we could do.', 'We have made a change and hope you will not mind it.'],
    how: 'plain',
    open: ['We have had your letter and thank you for it.'],
    yes: ['We agree to it and are obliged to you.', 'We are glad to accept.'],
    no: ['We are sorry but we cannot do it.', 'We have thought about it and we do not see how we can.'],
    last: 'We cannot do any more.',
  },
};
const ANY = v => ({
  stand: {
    letter: [`${v.I} must keep to the terms ${v.i} sent.`, `${v.I} cannot do it on any other terms than ${v.i} sent.`],
    last: [`${v.I} must keep to what ${v.i} last wrote.`, `${v.I} cannot do better than ${v.i} said last time.`],
  },
  back: [`${v.I} have altered the sheet.`, `${v.I} return it with one alteration.`],
  how: 'plain',
  open: [`${v.I} have your letter.`],
  yes: [`${v.I} agree to the terms.`, `${v.I} accept, and have signed.`],
  no: [
    `${v.I} cannot agree to this.`,
    `${v.I} are sorry that ${v.i} cannot accept your terms.`.replace('I are', 'I am'),
  ],
  last: `${v.I} cannot do any better than that.`,
});

// The part of our offer a reason is about, and which of the reasons above it is
function about(o, r, t) {
  const inAsk = o.ask.find(p => p.k === t.part),
    inGive = o.give.find(p => p.k === t.part);
  if (t.part === 'lend')
    return inAsk &&
      !(inGive && t.worth === Math.min(...r.why.filter(x => x.part === 'lend').map(x => x.worth)) && !inAsk)
      ? ['lent', inAsk]
      : ['borrow', inGive];
  if (['now', 'month', 'share', 'keep', 'plots', 'let'].includes(t.part)) return inAsk ? [t.part, inAsk] : null;
  if (['buy', 'supply'].includes(t.part)) return [t.part, inGive];
  if (t.part === 'doubt') return ['doubt', null];
  if (['pain', 'owing', 'most', 'books', 'tied'].includes(t.part)) return [t.part, null];
  return null;
}

// What they altered on the sheet, which is always one thing, and the reason that goes with it: [reason, the part as we
// had it, or as they put it in: true]. The note must never complain of a figure that they have let stand
const same = (p, q) => ['k', 'good', 'place', 'road', 'works'].every(k => p[k] === q[k]),
  alike = (p, q) =>
    same(p, q) && ['amount', 'rate', 'tonnes', 'price', 'share', 'hands', 'n', 'by'].every(k => p[k] === q[k]);
function altered(o, t) {
  for (const q of t.give) {
    const p = o.give.find(p => same(p, q));
    if (!p) return [{ now: 'down', month: 'monthly', bear: 'loss' }[q.k] || 'struck', q, true];
    if (!alike(p, q))
      return [
        p.by !== q.by
          ? 'late'
          : ['tonnes', 'n'].some(f => p[f] !== q[f]) || (p.k === 'lend' && p.amount !== q.amount)
            ? 'cut'
            : {
                now: 'more',
                month: 'more',
                bear: 'lossmore',
                rates: 'off',
                lend: 'borrow',
                buy: 'buy',
                supply: 'supply',
              }[p.k] || 'cut',
        p,
      ];
  }
  for (const p of o.ask) {
    const q = t.ask.find(q => same(p, q));
    if (!q || !alike(p, q)) return [p.k === 'lend' ? (q && q.amount < p.amount ? 'most' : 'lent') : p.k, p];
  }
  return t.months !== o.months ? [t.months < o.months ? 'long' : 'brief', null] : [];
}

export function answer(w, o, r, { tries = 0, sure = null } = {}) {
  const v = plain(w, o.to),
    who = WHO[o.to] || { ...ANY(v), how: manner(w, o.to).how || 'plain' },
    many = several(w, o.to),
    name = nameOf(w, o.to),
    n = (w.trade?.next || 0) + tries,
    pick = (L, k) => L[Math.floor(hash(w.seed, o.to, k) * L.length + n) % L.length],
    has = many ? 'have' : 'has';
  if (r.answer === 'yes') return { says: pick(who.yes, 'yes'), would: '', brief: `${name} ${has} signed` };
  // own: a figure of their own, which they can't well object to
  const bad = sure?.why || [],
    d = bad.find(x => x.mine) || bad[0],
    x = {
      cash: cash(w, o.to),
      lent: Math.max(0, ...o.ask.filter(p => p.k === 'lend').map(p => p.amount)),
      I: v.I,
      i: v.i,
      me: v.me,
      my: v.my,
      S: who.S,
      their: who.their,
      many,
      term: lasting(o.months),
      ours: lasting(o.months),
      good: r.good ? goods(r.good) : '',
      are: r.good && many_(r.good) ? 'are' : 'is',
      mine: !!d?.mine,
      other: d ? nameOf(w, d.b.to) : '',
    },
    say = (k, p) => REASON[who.how][k](p, x),
    letter = (w.trade?.letters || []).filter(l => l.to === o.to && l.state === 'open').at(-1),
    own = p => !!p && !!letter && [...letter.offer.give, ...letter.offer.ask].some(q => alike(p, q));
  const stop = r.why.filter(t => t.part === 'cannot').map(t => t.text),
    why = [],
    seen = new Set();
  if (stop.length) why.push(...stop.slice(0, 2));
  else if (!o.give.length && o.ask.some(p => p.k !== 'lend')) why.push(say('nothing'));
  else
    for (const t of r.why.filter(t => t.worth < 0)) {
      const a = about(o, r, t);
      if (!a || own(a[1])) continue;
      const k = a[0] === 'doubt' ? (d ? (d.mine ? 'mine' : 'other') : 'promise') : a[0];
      if (seen.has(k)) continue;
      seen.add(k);
      why.push(say(k, a[1]));
      if (why.length === 2) break;
    }
  if (!why.length || (!stop.length && r.worth >= 0 && r.worth < r.want && why.length < 2)) why.push(say('little'));
  const less = r.less ? ['You offered more than this before.'] : [],
    end = tries >= 2 ? [who.last] : [];
  const join = L => {
      let t = L.filter(Boolean).join(' ');
      if (who.S && who.S !== 'I') {
        const i = t.toLowerCase().indexOf(who.S.toLowerCase()) + 1;
        if (i)
          t =
            t.slice(0, i) +
            t
              .slice(i)
              .replaceAll('. ' + who.S, '. They')
              .replaceAll(', as ' + small(who.S), ', as they')
              .replaceAll(' than ' + small(who.S), ' than they');
      }
      return t;
    },
    greet = tries === 0 && hash(w.seed, o.to, n, 'open') < 0.55 ? [pick(who.open, 'open')] : [];
  const no = pick(who.no, 'no');
  if (!r.terms)
    return {
      says: join([
        ...(/letter|propos|terms|sent|offer/.test(no) ? [] : greet),
        no,
        ...less,
        ...why.slice(0, 2),
        ...end,
      ]),
      would: '',
      brief: `${name} ${has} refused`,
    };
  // They had put it on paper already and stand by that: the sheet goes back with their own figures written in again
  const turn = r.since
    ? r.since.k === 'cannot'
      ? r.since.text
      : say({ price: 'dropped', altered: 'turned' }[r.since.k])
    : '';
  if (r.stands)
    return {
      docket: minute(w, r.terms, name),
      would: '',
      brief: `${name} ${has} kept to the terms`,
      says: join(end.length ? [...less, turn, ...end] : [...greet, ...less, turn, pick(who.stand[r.stands], 'stand')]),
    };
  // His figures stand on the sheet he sends back, and the docket under it has the whole. The note says why, and that he
  // has altered it
  let [k, part, put] = altered(o, r.terms);
  if (['buy', 'supply'].includes(k) && !r.why.some(t => t.part === k && t.worth < 0))
    k = { buy: 'cheap', supply: 'dear' }[k]; // that they can do better elsewhere is only said when it is so
  const broke = d && ['mine', 'other'].find(k => why[0] === say(k)),
    main =
      turn ||
      (broke
        ? why[0]
        : !k || (!put && own(part))
          ? say('little')
          : k === 'lent' && why[0] === say('most')
            ? why[0]
            : say(k, part)),
    back = pick(who.back, 'back'),
    out = { docket: minute(w, r.terms, name), brief: `${name} ${has} altered the terms`, would: '' };
  return {
    ...out,
    says: join(
      who.join
        ? [...greet, ...less, `${main.replace(/\.$/, '')}, ${back}.`, ...end]
        : [...greet, ...less, main, back, ...end],
    ),
  };
}
