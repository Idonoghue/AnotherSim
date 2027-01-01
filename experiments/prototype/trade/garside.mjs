// What Garside pencils in the margin when he is asked. A line, or two: what he would look at, what he knows of them,
// what else has come in the post, and only now and then what he would do. Every figure is from the books, the letters
// or our own estimate of the work.
//   opinion(w, l) -> text.  l: a letter to us, or { to, offer } for one of our own
// Each line has a topic, how much it matters today, and the words. The one that matters most comes first. What he has
// said before matters less.
import {
  US,
  sum,
  last,
  hash,
  cash,
  debt,
  bank,
  firmsOf,
  lastRow,
  rows,
  outside,
  ground,
  nameOf,
  record,
  price as costs,
  now,
} from './books.mjs';
import { habits } from './terms.mjs';
import { weigh, books, roadGain, picks } from './mind.mjs';
import { facts, few, cap, part, rate, whole } from './facts.mjs';
import { many, low as goods } from './goods.mjs';
import { quote } from '../sim/acts.mjs';
import { worksWorth, temper } from '../sim/owners.mjs';
import { sterling, MONTHS } from '../page/words.mjs';
import { date } from '../core/time.mjs';
const about = x =>
    '£' +
    (x >= 1000
      ? Math.round(x / 50) * 50
      : x >= 200
        ? Math.round(x / 10) * 10
        : Math.max(1, Math.round(x))
    ).toLocaleString('en-GB'),
  price = x => sterling(x >= 20 ? Math.round(x) : Math.round(x * 100) / 100),
  many1 = g => (many(g) ? 'are' : 'is');
// What he thinks of the people we hear from. Opinions, all of them, and none is about a thing the books could deny
const MAN = {
  pallister: [
    [2.3, 'He says less than he knows.'],
    [2.2, 'He will not come down much. He never does.', (F, l) => l.kind],
    [2, 'He will want a plain answer.'],
  ],
  broome: [
    [2.2, 'Broome writes what the owners tell him to.'],
    [2, 'It is the owners who will decide it, not Broome.'],
  ],
  ockenden: [
    [2.3, 'He always thinks that he is hard done by.'],
    [2.1, 'He will grumble whatever you do.'],
  ],
  tolley: [
    [2.2, 'He is pleasant to deal with. Look at the figures all the same.'],
    [2, 'He would like to be asked to call.'],
  ],
  lorrimer: [
    [2.2, 'He works things out before he writes.'],
    [2, 'It is a good deal of money to him.', (F, l) => l.kind === 'road' || l.kind === 'idle'],
  ],
  averill: [
    [2.2, 'He will expect every payment to the day.', (F, l) => l.kind === 'idle'],
    [2.2, 'He does not think much of us.'],
    [2, 'I should not speak of it in the town.', (F, l) => l.kind === 'idle'],
  ],
  landlords: [
    [2.3, 'Dacre will not say which of them it is.'],
    [2, 'Dacre will take a month over every word.'],
  ],
  'cray-farms': [
    [2.2, 'Threlfall has to ask all of them before he can say yes.'],
    [2, 'Threlfall would sooner not have been asked to write it.'],
  ],
  'holm-farms': [
    [2.4, 'Her figures are always right.', (F, l) => l.kind],
    [2, 'Miss Garth will want it in writing.'],
  ],
  'marrable-farms': [
    [2.3, 'Hebden will read your answer out at the meeting.'],
    [2, 'Hebden likes a long letter.'],
  ],
  'lowmere-farms': [
    [2.2, 'Askew has had to talk some of them round.'],
    [2, 'Askew does the work and the others complain of it.'],
  ],
  'gant-farms': [
    [2.3, 'You will not get any more out of Sykes than that.', (F, l) => l.kind],
    [2, 'Sykes means it.', (F, l) => l.kind],
  ],
  'stennet-farms': [
    [2.3, 'They have nothing behind them.', F => F.n.cash < 900],
    [2.1, 'Crake would not write unless he had to.', (F, l) => l.kind],
  ],
};
const SUMS = new Set([
  'cost',
  'purse',
  'losses',
  'bargain',
  'owes',
  'loss',
  'ours',
  'rate',
  'debt',
  'need',
  'more',
  'year',
  'houses',
  'worth',
  'price',
  'range',
  'usual',
  'idle',
  'state',
]); // one of these is enough
const WORK = { coal: 'pit', 'linen mill': 'mill', foundry: 'foundry', brewery: 'brewery', brickworks: 'kiln' };

export function opinion(w, l) {
  const o = l.offer,
    id = l.to,
    t = w.t,
    F = facts(w, { t, until: t + 3, kind: '', say: {}, ...l, offer: { months: 24, ...o } }),
    n = F.n,
    h = habits(w, id),
    f = o.firm ? w.firms[o.firm] : firmsOf(w, id).find(f => f.open),
    r = f && lastRow(f),
    us = cash(w, US),
    L = [];
  const year = t => date(w, t).year,
    month = t => MONTHS[date(w, t).month];
  const add = (topic, matters, say) => {
      if (matters > 0 && say) L.push({ topic, matters, say });
    },
    find = (side, k) => o[side].find(p => p.k === k),
    several = w.parties[id]?.kind === 'farm' || id === 'landlords' || id === 'broome' || id.includes(':'),
    He = several ? 'They' : 'He',
    he = several ? 'they' : 'he',
    his = several ? 'their' : 'his',
    him = several ? 'them' : 'him',
    v = (one, more) => (several ? more : one),
    has = v('has', 'have'),
    is = v('is', 'are'),
    works = !f ? '' : WORK[f.way] ? 'the ' + WORK[f.way] : several ? 'the farms' : 'the works';
  const post = (w.trade?.letters || []).filter(x => x.to !== id && x.t <= t && x.id !== l.id),
    bear = find('give', 'bear'),
    share = find('ask', 'share'),
    road = find('give', 'road'),
    lends = find('ask', 'lend'),
    borrows = find('give', 'lend'),
    buy = find('give', 'buy'),
    plots = find('give', 'plots'),
    rates = find('give', 'rates'),
    ours = find('give', 'works'),
    down = find('ask', 'now'),
    did = (w.econ.owners?.[id]?.did || []).filter(d => d.t > t - 30);

  if (bear && r) {
    const X = weigh(w, o, books(w, id, o.firm)),
      g = X.got.map((q, i) => q.us - X.base[i].us),
      loss = -r.profit,
      lasts = loss > 1 ? F.n.cash / loss : 99,
      twice = post.filter(x => x.offer.give.some(p => p.k === 'bear') && t - x.t < 14).at(-1);
    if (g[0] < -20)
      add('cost', 2.6, `I make it ${about(-g[0])} to lose and ${g[2] > 20 ? about(g[2]) : 'nothing'} to gain.`);
    if (lasts > 36) add('do', 2, 'I should let him wait.'.replace('him', him));
    if (loss > 1 && lasts > 14 && n.cash > 900)
      add(
        'purse',
        2.7,
        lasts > 30
          ? `There is ${about(n.cash)} at ${works}, so ${he} need not hurry.`
          : `There is ${about(n.cash)} at ${works}, and it lost ${about(loss)} last month.`,
      );
    else if (loss > 1 && lasts < 14)
      add('purse', 3.1, `There is only ${about(n.cash)} at ${works}, and ${about(loss)} of it went last month.`);
    if (n.months > 8)
      add(
        'losses',
        n.losses > 5 ? 2.5 : n.losses < 3 ? 2.4 : 0,
        n.losses > 5
          ? n.losses === n.months
            ? `${cap(works)} ${works === 'the farms' ? 'have' : 'has'} not made anything for a year.`
            : `${cap(works)} ${works === 'the farms' ? 'have' : 'has'} lost money in ${few(n.losses)} months of the last ${few(n.months)}.`
          : n.losses
            ? `Only ${few(n.losses)} bad month${n.losses > 1 ? 's' : ''} in the last ${few(n.months)}.`
            : `${He} ${has} not had a bad month in the last ${few(n.months)}.`,
      );
    if (share && share.share < bear.share * 0.6)
      add('bargain', 1.9, `${cap(part(share.share))} of the profit is not much for ${part(bear.share)} of the loss.`);
    if (n.idle > 25) add('idle', 1.8, `There are about ${few(n.idle)} out of work in ${F.at} now.`);
    if (twice) add('post', 2.3, `${nameOf(w, twice.to)} asked for much the same in ${month(twice.t)}.`);
    if (h.close)
      add(
        'books',
        1.6,
        `${He} ${v('does', 'do')} not like ${his} books seen, so it is a good deal for ${him} to offer.`,
      );
  }
  if (borrows) {
    const owes = debt(w, id);
    if (owes > 20) add('owes', 2.7, `${He} ${v('owes', 'owe')} ${about(owes)} already.`);
    if (F.refused) add('refused', 3, `The savings bank would not lend to ${him} in ${month(f.borrowed)}.`);
    if (h.owing) add('owing', 2.4, `${He} ${v('hates', 'hate')} owing money. It must be wanted.`);
    if (r && r.profit < 0)
      add(
        'loss',
        2.6,
        `${cap(works)} lost ${about(-r.profit)} last month, so I do not know what it is to be repaid from.`,
      );
    else if (r && r.profit > 0)
      add(
        'loss',
        2,
        `${cap(works)} cleared ${about(r.profit)} last month. The payments would be about ${about(borrows.amount / o.months + (borrows.amount * borrows.rate) / 1200)}.`,
      );
  }
  if (road) {
    const R = w.roads[road.road],
      q = quote(w, 'road', { road: road.road, mode: road.mode }),
      on = down?.amount || 0;
    if (q.cost) {
      add(
        'cost',
        3.4,
        on
          ? `I make the cost of that road ${about(q.cost)}. ${He} ${v('offers', 'offer')} ${whole(on)}.`
          : `I make the cost of that road ${about(q.cost)}.`,
      );
      if (q.cost - on > us) add('ours', 3.4, 'We cannot pay for it at present.');
      else if (q.cost > 8 * on && on) add('ours', 2.4, `${whole(on)} will not go far.`);
    }
    const gain =
        w.firms &&
        Object.values(w.firms)
          .filter(x => x.open && x.books?.length)
          .map(x => ({ x, g: roadGain(w, x, now(w, x), road).month }))
          .sort((a, b) => b.g - a.g),
      mine = gain.find(y => y.x === f)?.g || 0,
      best = gain[0];
    if (best && best.x !== f && best.g > mine * 1.3 && best.g > 3) {
      const wrote = post.some(x => x.to === best.x.owner && x.kind === 'road' && x.offer.give[0].road === road.road);
      add(
        'others',
        2.8,
        wrote
          ? `${best.x.name} would save more by it, and ${best.x.owner.includes('farms') ? 'have' : 'has'} written about it too.`
          : `${best.x.name} would save more by it than ${he} would, and ${best.x.owner.includes('farms') ? 'have' : 'has'} offered nothing.`,
      );
    }
    const same = post.filter(x => x.kind === 'road' && x.offer.give[0].road === road.road).at(-1);
    if (same)
      add('others', 2.5, `${nameOf(w, same.to)} wrote about the same road in ${month(same.t)} ${year(same.t)}.`);
    if (R.wear > 0.8) add('state', 2.2, 'The road is mud. I have been over it.');
    else if (R.wear < 0.4) add('state', 1.7, 'That road is not so bad as some.');
    const broken = (w.trade?.bargains || []).findLast(
      b => b.state === 'we broke' && b.give.some(p => p.k === 'road' && p.road === road.road),
    );
    if (broken)
      add(
        'past',
        3.2,
        `We promised ${broken.to === id ? him : nameOf(w, broken.to)} this road in ${year(broken.t)} and did not make it.`,
      );
  }
  if (lends) {
    const q = quote(w, 'borrow', {
        amount: Math.min(lends.amount, 1e4),
        from: 'outside',
        months: Math.max(12, o.months),
      }),
      theirs = q.rate,
      owe = w.parties[US].debt;
    if (theirs) {
      const less = theirs - lends.rate;
      add(
        'rate',
        3,
        less > 0.2
          ? `Outside they would want ${rate(Math.round(theirs * 4) / 4)}.`
          : less < -0.2
            ? `We could have it Outside at about ${rate(Math.round(theirs * 4) / 4)}.`
            : 'It is about what we should pay Outside.',
      );
      if (less > 0.7 && l.kind && us < 6 * lends.amount) add('do', 1.9, 'If you want money I should take this.');
    }
    if (owe > 100) add('debt', 2.3, `We owe ${about(owe)} as it is.`);
    if (us > 6 * lends.amount) add('need', 2.6, `We have ${about(us)} doing nothing as it is.`);
    if (n.cash > lends.amount * 3) add('more', 1.8, `${He} ${has} a good deal more than that.`);
  }
  if (rates && r) {
    const each = r.rates * rates.share;
    add('cost', 3, `It would be about ${each < 5 ? sterling(Math.round(each * 20) / 20) : about(each)} a month to us.`);
    if (n.months > 8)
      add(
        'year',
        2.8,
        n.year > 12 * r.rates
          ? `${cap(works)} cleared ${about(n.year)} in the year. ${He} can pay.`
          : n.year > 0
            ? `${cap(works)} cleared only ${about(n.year)} in the year, so there may be something in it.`
            : `${cap(works)} lost ${about(-n.year)} in the year, so there may be something in it.`,
      );
    add('others', 1.9, `If ${he} ${v('has', 'have')} it the others will ask.`);
  }
  if (plots) {
    const P = picks(w, id, 'give', plots),
      at = w.places[plots.place].name;
    add(
      'cost',
      3,
      `${plots.n > 1 ? `The ${few(plots.n)} would` : 'It would'} fetch about ${about(sum(P.map(p => ground(w, p))))} at the usual price.`,
    );
    if (n.empty != null && plots.place === f?.place)
      add(
        'houses',
        2.5,
        n.empty < 3
          ? `${He} ${is} right about the houses. There ${n.empty === 1 ? 'is one empty' : n.empty ? 'are two empty' : 'is not one empty'} in ${at}.`
          : `There are ${few(n.empty)} houses empty in ${at}, whatever ${he} ${v('says', 'say')}.`,
      );
  }
  if (ours) {
    const g = w.firms[ours.works],
      b = rows(g).slice(-12),
      y = sum(b.map(x => x.profit)),
      x = worksWorth(g);
    add('worth', 3, `I should put it at about ${about(x)}.`);
    add(
      'year',
      2.7,
      g.open && b.length > 5
        ? y > 0
          ? `It cleared ${about(y)} for us in the last ${b.length === 12 ? 'year' : few(b.length) + ' months'}.`
          : `It has cost us ${about(-y)} in the last ${b.length === 12 ? 'year' : few(b.length) + ' months'}.`
        : 'It is doing nothing for us as it is.',
    );
  }
  if (buy) {
    const R = record(w, buy.good),
      P = R.line || [],
      q = outside(w, buy.good),
      G = goods(buy.good);
    add('price', 3, `${cap(G)} ${many1(buy.good)} ${price(q)} Outside today.`);
    if (P.length > 12)
      add(
        'range',
        2.8,
        `${cap(G)} ${many(buy.good) ? 'have' : 'has'} been as low as ${price(Math.min(...P))} and as high as ${price(Math.max(...P))} since I began to keep a note of it.`,
      );
    add('know', 1.9, `${He} ${v('knows', 'know')} the trade and we do not.`);
    if (P.length > 12)
      add(
        'usual',
        2.7,
        buy.price > R.usual * 1.03
          ? 'It is dearer than it generally is. I should leave it alone.'
          : buy.price < R.usual * 0.97
            ? 'It is less than it generally fetches.'
            : '',
      );
  }

  if (!l.kind) {
    const flow = side => sum(o[side].map(p => (p.k === 'now' ? p.amount : p.k === 'month' ? p.amount * o.months : 0))),
      net = flow('ask') - flow('give');
    if (net < -5) add('cost', 2.6, `It would leave us ${about(-net)} the worse.`);
    else if (net > 5)
      add(
        'cost',
        2.4,
        `It would bring us ${about(net)}${o.months > 1 ? ' in all' : ''}, if ${he} ${v('takes', 'take')} it.`,
      );
  }

  // What he knows of them, whatever the letter is about
  const past = (w.trade?.bargains || []).filter(b => b.to === id && b.state !== 'running'),
    g = past.sort((a, b) => a.ended - b.ended).at(-1);
  if (g)
    add(
      'past',
      { 'we broke': 3.1, 'they broke': 3.1, kept: 1.8 }[g.state] || 0,
      g.state === 'we broke'
        ? `We broke our last bargain with ${him}, in ${year(g.ended)}.`
        : g.state === 'they broke'
          ? `${He} did not keep to the last one.`
          : `${He} kept to the last one.`,
    );
  if (F.lapsed && l.kind) add('wrote', 2.2, `You did not answer ${his} last, in ${F.wrote}.`);
  if (F.declined && l.kind) add('wrote', 1.9, `You refused ${him} in ${F.wrote}.`);
  const ask = bear || borrows || rates || plots;
  for (const [k, s] of [
    ['villa', d => `${He} found the money for a villa in ${year(d.t)}.`],
    ['engine', d => `${He} put new machines in, in ${year(d.t)}, and ${his} money went on that.`],
    ['pay', () => `${He} ${has} raised the wages there, which not many have.`],
    ['grow', d => `${He} built on in ${year(d.t)}.`],
    [
      'found',
      d => `${He} set up ${/\ba son\b/.test(d.text) ? 'a son' : 'a brother'} in ${year(d.t)}, and it is taking money.`,
    ],
    ['shares', () => `${He} ${has} money in shares Outside.`],
  ]) {
    const d = did.findLast(d => d.k === k);
    if (d && ask) add('deed', 2.1, s(d));
  }
  for (const [m, say, when] of MAN[id] || []) if (!when || when(F, l)) add('man', m, say);
  if (!MAN[id]) add('man', 1.4, `We do not know much about ${him}.`);
  if (h.nerve === 'careful') add('nerve', bear || buy ? 2 : 0, `${He} always ${v('expects', 'expect')} the worst.`);
  else if (h.nerve === 'bold')
    add(
      'nerve',
      bear || borrows ? 2 : 0,
      `${He} ${v('thinks', 'think')} things will mend. ${He} always ${v('does', 'do')}.`,
    );
  if (!L.some(x => x.matters >= 2.5) && r && r.profit < 0)
    add('loss', 2.5, `${cap(works)} lost ${about(-r.profit)} last month.`);

  // What he has written before, with the figures left out
  const bare = s =>
      s.replace(
        /[£\d][\d,¼½¾]*|January|February|March|April|May|June|July|August|September|October|November|December/g,
        '#',
      ),
    said = {};
  for (const x of w.trade?.letters || [])
    if (x.desk?.garside && x.id !== l.id)
      for (const s of bare(x.desk.garside.text).split(/(?<=\.) /)) said[s] = (said[s] || 0) + 1;
  const luck = (...k) => hash(w.seed, id, l.id || t, ...k);
  for (const x of L)
    x.rank =
      x.matters -
      0.7 *
        Math.max(
          ...bare(x.say)
            .split(/(?<=\.) /)
            .map(s => said[s] || 0),
        ) +
      0.8 * luck(x.topic, x.say.length);
  L.sort((a, b) => b.rank - a.rank);
  const nothing = ['Nothing against it.', 'I have nothing to say against this.', 'It seems in order.'][
      Math.floor(luck('nothing') * 3)
    ],
    harm = L.some(x => ['past', 'refused', 'ours', 'owes'].includes(x.topic) && x.matters > 2.5);
  if (!L.length || (l.kind && L[0].rank < 1.9) || (l.kind && !harm && !bear && !road && luck('plain') < 0.16))
    return nothing;
  const one = L[0],
    sums = SUMS.has(one.topic),
    two = L.slice(1).find(
      x => x.topic !== one.topic && SUMS.has(x.topic) !== sums && x.rank > 1.9 && (x.say + one.say).length < 125,
    );
  return two && luck('two') < 0.6 ? `${one.say} ${two.say}` : one.say;
}
