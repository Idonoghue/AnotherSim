// Who writes to us, and how. Each correspondent has phrases of their own, written by hand, and a letter is put together
// from them by rule: what has happened, how it stands between us, what they have used before, and the region's seed.
// Every figure comes from facts.mjs. The same letter always reads the same, and nobody repeats a phrase until they have
// used the others that would be true.
//   line(topic, words, when?)  topic: no letter touches the same one twice. when: only if this holds
//   tale: a fact that bears on it. ask: the whole of what is asked and offered, with every figure in it. end: a
//   practical matter. past: how it has gone between us
//   Most letters are the ask and nothing else. How to write a line, and what gives a made one away, is in
//   .claude/skills/period-letters/SKILL.md
//   once(...): the same, but never said again in that game
//   mid(...): an asking that stands in the middle of something: the last letter, a refusal, what a neighbour has
//   written, terms of ours they would not take. It refers to it and doesn't explain it. Used before the others whenever
//   one is true
//   sore(...): the same, after we have broken our word to them
//   first(...): the first word on a matter. It says what the letter is about, or asks one question, and leaves the
//   terms to the sheet that comes with it. Used before the lines that make out a case
//   aside: a thing beside the point, from their own trade and true. In some letters, never in most
//   shapes: paragraphs, each a list of kinds of line. A line that has nothing true to say is left out
import { hash, nameOf } from './books.mjs';
import { figure } from './terms.mjs';
import { temper } from '../sim/owners.mjs';
import { facts, cap, few, part, rate, whole, lasting } from './facts.mjs';
import { low as GOODNAME, many } from './goods.mjs';
import { MONTHS } from '../page/words.mjs';
import { date } from '../core/time.mjs';
import { unit } from '../page/units.mjs';
// once: a remark nobody makes twice
const line = (topic, say, when) => ({ topic: topic.split(' '), say, when }),
  once = (...a) => ({ ...line(...a), once: true }),
  mid = (say, when) => ({ ...line('ask past', say, when), mid: true }),
  sore = (say, when) => ({ ...mid(say, F => F.broke && (!when || when(F))), sore: true });
const first = (say, when) => ({
  ...line(
    /enclos|forward|other sheet|with this|separate paper|put down|written out/.test(say) ? 'ask enclosed' : 'ask',
    say,
    when,
  ),
  first: true,
});

const PALLISTER = {
  // says what he will do. Three lines and his name
  by: 'C. Pallister',
  open: 'Gentlemen,',
  close: '',
  minds: 0.4,
  shapes: [
    [['ask']],
    [['tale', 'ask']],
    [['ask']],
    [['ask', 'end']],
    [['ask', 'aside']],
    [['past', 'ask']],
    [['past', 'ask']],
  ],
  tale: [
    once(
      'deed',
      F => `I paid for housing for the hands in ${F.at} in ${F.did.tied}, and I do not wish to see it stand empty.`,
      F => F.did.tied && F.kind === 'fall',
    ),
    once(
      'deed',
      F => `I raised the wages at the mill in ${F.did.pay}.`,
      F => F.did.pay && ['fall', 'rates', 'short'].includes(F.kind),
    ),
    once(
      'deed',
      F => `The mill had new machines in ${F.did.engine}, which had to be paid for.`,
      F => F.did.engine && ['fall', 'rates', 'short'].includes(F.kind),
    ),
    line(
      'loan',
      F => `The mill has paid off its loan.`,
      F => F.n.cleared,
    ),
  ],
  fall: [
    sore(
      F =>
        `You broke the last bargain and I had kept my side of it. I am willing to try once more, as I have ${F.hands} hands to think of.`,
    ),
    mid(
      F => `The last bargain about the hands has run out. It was kept, and I want another.`,
      F => F.kept && F.shared,
    ),
    mid(
      F => `You refused this in ${F.wrote}. Cloth was ${F.was} then and it is ${F.is} now. I ask you again.`,
      F => F.declined && F.n.same && F.was && F.n.moved < -0.01,
    ),
    mid(
      F => `You refused this in ${F.wrote}. Nothing has altered at the mill, and I still have ${F.hands} hands.`,
      F => F.declined && F.n.same && Math.abs(F.n.moved || 0) < 0.03,
    ),
    mid(
      F =>
        `I understand that you have come to terms with ${F.helped} about the hands there. I want to come to terms about mine.`,
      F => F.helped,
    ),
    mid(
      F =>
        `I do not know whether my letter of ${F.wrote} was read. That was about ${F.matter}. This is about the hands.`,
      F => F.lapsed && !F.n.same,
    ),
    mid(
      F =>
        `I could not accept what you offered in ${F.offered}. If the Administration will take a part of the loss instead, I will keep the hands.`,
      F => F.offered,
    ),
    line(
      'ask',
      F =>
        `Cloth is ${F.price} and I think it will go lower. If it does I cannot keep all my people, and I should like that settled before it happens.`,
    ),
    line(
      'ask',
      F => `There are already about ${F.idle} without work in ${F.at}. I do not want to add ${F.cut} to them.`,
      F => F.n.idle > 14,
    ),
    line(
      'ask',
      F =>
        `The mill lost ${F.profit} in ${F.last}. I can stand that for a time, but not for two years with ${F.hands} hands.`,
      F => F.n.profit < -20 && F.term === 'two years',
    ),
    line(
      'ask',
      F =>
        `I have had to consider how many hands the mill can carry if trade does not mend, and it is about ${F.cut} fewer than there are now. I have not given notice to anybody yet.`,
    ),
    line(
      'ask',
      F =>
        `I hear that ${F.shut} is shut. I do not mean the mill to go the same way, but I cannot carry ${F.hands} hands at a loss without some help, and I am asking for it now while there is time.`,
      F => F.shut && F.n.cash < 9000,
    ),
  ],
  idle: [
    mid(
      F => `You did not want my money in ${F.wrote}. It is there if you want it now.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F => `The last loan is paid off. You can have another, ${F.amount} this time.`,
      F => F.kept && F.loan,
    ),
    line('ask', F => `You can borrow ${F.amount} from me for ${F.term} at ${F.rate}. I want it back by the month.`),
    line(
      'ask',
      F =>
        `I do not intend to put any more into looms with cloth where it is, and I have ${F.amount} that the Administration can borrow if it is in want of money.`,
      F => F.n.up < 0.02,
    ),
    line(
      'ask',
      F =>
        `The mill has more money than it needs for the present. You can have ${F.amount} of it, provided that it is paid back regularly.`,
    ),
    line(
      'ask',
      F =>
        `I am told that the Administration is paying interest to lenders Outside. I have ${F.amount} to lend and should like to know whether it is wanted before I do anything else with it.`,
      F => F.n.debt > 5000,
    ),
  ],
  road: [
    sore(F => `I lost by the last bargain. I will still put ${F.amount} to ${F.old}, if you make it up.`),
    mid(
      F => `${F.other} has written to you about this road and I need not go over it. I will put ${F.amount} to it.`,
      F => F.other,
    ),
    mid(
      F => `The road is as it was when I wrote in ${F.wrote}, and I am still paying for it.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    line(
      'ask',
      F =>
        `The winter carting has begun and ${F.old} is no better than it was last year. It costs me about ${F.save} a month in extra carriage. I will pay something towards a proper road if the Administration will make one.`,
      F => F.n.wet && F.n.marsh,
    ),
    line(
      'ask',
      F =>
        `I have been into the cost of carting at the mill, and it comes to about ${F.save} a month more than it need, all of it on account of ${F.old} ${F.ends}. I am prepared to pay a part if you will have it seen to.`,
    ),
    line(
      'ask',
      F =>
        `I see that you have men at work on ${F.otherRoad}. When they have done there I want ${F.old} ${F.ends} taken in hand, and I will put ${F.amount} to it.`,
      F => F.otherRoad,
    ),
    line(
      'ask',
      F =>
        `You know the state of ${F.old} ${F.ends}, and I have waited to see whether anything would be done about it. I will put ${F.amount} to it myself, but it must be done properly.`,
    ),
  ],
  short: [
    line(
      'ask',
      F =>
        `There is ${F.cash} left at the mill and wages to find every week. The savings bank will not lend me any more. I need ${F.amount} to go on with, and if I have it nobody will be put off.`,
      F => F.refused,
    ),
    line(
      'ask',
      F =>
        `I have put off writing this. The mill has ${F.cash} left, and I do not see it lasting. I need to borrow ${F.amount}, and I would keep all my hands on if I had it.`,
    ),
  ],
  end: [
    line('enclosed', () => 'The terms are enclosed.'),
    line('enclosed', () => 'My terms are with this.'),
    line(
      'books',
      () => 'You will have to see the books.',
      F => F.kind === 'fall',
    ),
    line('answer', F => `I should like your answer by ${F.reply}.`),
  ],
  past: [
    line(
      'past',
      F => `I wrote to you about ${F.matter} in ${F.wrote} and have had no answer.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `My letter of ${F.wrote} about ${F.matter} has not been answered.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `You refused this in ${F.wrote}.`,
      F => F.declined && F.n.same,
    ),
    line(
      'past',
      F => `You did not keep to our last bargain. I expect this one to be kept.`,
      F => F.broke,
    ),
    line(
      'past',
      F => `The last bargain was kept, and I am willing to make another.`,
      F => F.kept,
    ),
    line(
      'past',
      F => `You were late with your payments on the last bargain. I cannot have that again.`,
      F => F.late,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `The rates have gone from ${F.rateWas} to ${F.rateNow} in the pound. The mill can pay them while trade is good. I am not certain that it can in a bad year, and then some of the looms would have to be sold. I ask you to take something off.`,
    ),
  ],
  plots: [
    line(
      'ask',
      F =>
        `I could do with more hands at the mill, but there is not a house in ${F.at} to put them in. I will build if you will let me have the ground. I cannot give what you usually ask for plots, as the houses will not pay for themselves.`,
    ),
  ],
  ahead: [
    mid(
      F =>
        `You did not take my cloth in ${F.wrote}. It was ${F.was} then and it is ${F.is} now. I will sell at ${F.fixed}.`,
      F => (F.declined || F.lapsed) && F.n.same && F.was,
    ),
    mid(
      F => `The last lot of cloth went off as agreed. I will do the same again at ${F.fixed}.`,
      F => F.kept && F.soldAhead,
    ),
    line(
      'ask',
      F =>
        `Cloth is a good price and I do not expect it to last. I will take ${F.fixed} a ton now and be certain of it.`,
    ),
    line(
      'ask',
      F =>
        `Cloth was ${F.price0} a year ago and it is ${F.price} now. I want some of what I make sold before it goes back, and I had rather sell to you than to an agent.`,
      F => F.n.up > 0.04,
    ),
  ],
  works: [
    line(
      'ask',
      F =>
        `I could make some use of ${F.works}, if the Administration does not want to keep it. I had thought of ${F.amount}. Let me know whether you will part with it.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'There is a good deal of cloth in the warehouse.',
      F => F.n.heap > 1.3 && F.kind !== 'ahead',
    ),
    once(
      'aside',
      () => 'Coal is dearer again.',
      F => F.n.coal > 0.06,
    ),
    once(
      'aside',
      () => 'You will have heard about the Saturdays.',
      F => F.did.halfday,
    ),
    once(
      'aside',
      F => `The rates are another matter.`,
      F => F.n.rates > 0.01 && F.kind !== 'rates',
    ),
    once(
      'aside',
      () => 'I have flax enough for some months.',
      F => F.did.stock && F.kind === 'fall',
    ),
  ],
};

const BROOME = {
  // typed and numbered. Writes for the owners, and says when she does not know
  by: 'M. Broome, Manager',
  open: 'Gentlemen,',
  close: 'Yours faithfully,',
  minds: 0.5,
  numbered: true,
  shapes: [[['ask']], [['ask']], [['tale'], ['ask']], [['ask'], ['end']], [['ask'], ['aside']], [['past'], ['ask']]],
  tale: [
    once(
      'seam',
      F => `A boring for more coal was completed in ${F.did.dry}, and only rock was found.`,
      F => F.did.dry,
    ),
    line(
      'month price',
      F =>
        `The pit sold ${F.sold} in ${F.last}, at an average price of ${F.price}, the greater part of which had to be carted.`,
      F => F.kind === 'road',
    ),
    line(
      'winter',
      () =>
        'Coal for the railway is carted over the marsh. From November to February the carters charge nearly half as much again.',
      F => F.n.marsh,
    ),
    line(
      'hands',
      F => `The number at work is ${F.hands}, against ${F.hands0} a year ago.`,
      F => Math.abs(F.n.hands - F.n.hands0) > 3,
    ),
    line(
      'heap',
      F => `There are ${F.heap} at the pit head at present unsold.`,
      F => F.n.heap > 1.4 && F.kind !== 'road' && F.kind !== 'plots',
    ),
    line(
      'price',
      F => `The price of coal at the pit is ${F.price}, and a year ago it was ${F.price0}.`,
      F => Math.abs(F.n.up) > 0.06,
    ),
    line(
      'seam',
      () => 'The seam is thinner than it was and takes more labour to the ton.',
      F => F.n.thin,
    ),
    line(
      'wear',
      F => `The surface of ${F.old} is worse than it was, and the loads have had to be made lighter.`,
      F => F.n.wear > 0.45,
    ),
  ],
  road: [
    sore(
      F =>
        `The agreement which was terminated by the Administration in ${F.ended} has not been forgotten by the owners, and it is only upon my representation that they have consented to approach you again.\nThe question is that of ${F.old}, towards which they are prepared to contribute ${F.amount}, on the understanding that the work is in fact carried out.`,
    ),
    mid(
      F =>
        `With reference to my letter of ${F.wrote}, and to the answer returned to it, I am directed to state that the cost of cartage has in no way diminished, and that the owners will be obliged if the question can be gone into again.\nI am to add that the sum which they are prepared to contribute is now ${F.amount}.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F =>
        `I beg to refer to my letter of ${F.wrote} respecting ${F.old}, no acknowledgment of which appears to have reached this office.\nThe owners have again inquired what is being done in the matter, and I have been unable to inform them.`,
      F => F.lapsed && F.n.same,
    ),
    mid(
      F =>
        `It is understood that a communication has been addressed to you by ${F.other} on the subject of ${F.old}.\nI am desired to say that the pit has a considerable interest in the question, and that the owners are prepared to bear a proportion of the expense, on being informed what is intended.`,
      F => F.other,
    ),
    line(
      'ask',
      F =>
        `I am instructed by the owners to bring to your notice the condition of ${F.old} ${F.ends}, over which, in the wet months, the carters decline to take a full load. The additional cost to the pit is estimated at ${F.save} a month.\nThe owners are prepared to consider a contribution, in the event of the work being undertaken.`,
      F => F.n.marsh,
    ),
    line(
      'ask',
      F =>
        `The owners have had the figures for cartage before them and have asked me why they are so high. I have told them that it is on account of ${F.old}, about which the pit can do nothing by itself.\nI am authorised to offer ${F.amount} towards making it up.`,
    ),
    line(
      'ask',
      F =>
        `The men you have on ${F.otherRoad} have been noticed here. The owners wish to know whether ${F.old} ${F.ends} is to be taken in hand after it, as nearly all our coal for the railway goes that way.\nThey would contribute to the cost.`,
      F => F.otherRoad && F.n.marsh,
    ),
    line(
      'ask',
      F =>
        `With regard to ${F.old} ${F.ends}, I have now gone into what it costs the pit, and find that it is about ${F.save} a month.\nThe owners will pay part of the cost of a proper road, provided that they have a date for it.`,
    ),
  ],
  fall: [
    sore(
      F =>
        `In view of what took place in ${F.ended}, the owners are disinclined to enter into any further engagement with the Administration. I have represented to them that the number of hands makes it desirable.\nI am now permitted to inquire what the Administration would be prepared to do.`,
    ),
    mid(
      F =>
        `The agreement with regard to the hands having expired, and its terms having been observed on both sides, I am directed to ask whether the Administration is disposed to renew it.`,
      F => F.kept && F.shared,
    ),
    mid(
      F =>
        `It has come to the knowledge of the owners that an arrangement has been entered into by the Administration with ${F.helped}, in respect of the hands employed there.\nI am directed to inquire whether something of the same nature would be considered in the case of the pit.`,
      F => F.helped,
    ),
    mid(
      F =>
        `With reference to the answer which I received in ${F.wrote}, the position with regard to the number of hands has not improved, and I have again been asked for figures.\nBefore supplying them I should prefer to be in a position to say what the Administration is willing to do.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F =>
        `The terms contained in your letter of ${F.offered} were not such as the owners were able to entertain.\nThey are willing, however, to discuss the question of the hands, as to which I have already had some conversation with them.`,
      F => F.offered,
    ),
    line(
      'ask price',
      F =>
        `The price of coal at the pit is ${F.price}, and the owners do not look for any improvement. They have asked me how many hands could be done without. I have said about ${F.cut}, if it comes to ${F.low}.\nBefore anything is done I am to ask whether the Administration will share the loss.`,
    ),
    line(
      'ask',
      F =>
        `The number of hands at the pit, at present ${F.hands}, is under the consideration of the owners, and I have obtained their consent to the matter standing over until I should have communicated with you.\nI am not at liberty to say more than that any assistance which the Administration may feel able to give will have its weight with them.`,
    ),
    line(
      'ask',
      F =>
        `${F.shut} having shut, the owners are anxious about the pit and have asked me for figures. I have told them that ${F.hands} hands cannot all be kept if coal falls to ${F.low}.\nThey ask whether the Administration would come to some arrangement with them.`,
      F => F.shut,
    ),
  ],
  short: [
    line(
      'ask',
      F =>
        `The pit has ${F.cash} in hand, which will not cover the wages for long. I have reported this to the owners, and they have instructed me to ask the Administration for a loan.\nIf it can be had I am to keep all the hands on.`,
    ),
  ],
  end: [
    line('enclosed', () => 'A form of agreement is enclosed, which the owners have approved.'),
    once(
      'seam',
      () => 'I am not able to say how long the present seam will last.',
      F => !F.n.thin,
    ),
    line('answer', F => `The owners will be glad of a reply by ${F.reply}.`),
  ],
  past: [
    line(
      'past',
      F => `I refer to my letter of ${F.wrote} with regard to ${F.matter}, to which I have had no reply.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `I wrote on this subject in ${F.wrote}. The figures are now as follows.`,
      F => F.lapsed && F.n.same,
    ),
    line(
      'past',
      F => `This was declined in ${F.wrote}. The owners ask that it be considered again.`,
      F => F.declined && F.n.same,
    ),
    line(
      'past',
      F => `The last agreement was not kept by the Administration. The owners have asked me to mention it.`,
      F => F.broke,
    ),
    line(
      'past',
      F => `The last agreement was duly carried out.`,
      F => F.kept,
    ),
    line(
      'past',
      F => `Payments under the last agreement were late. The owners ask that this should not occur again.`,
      F => F.late,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `The rates are ${F.rateNow} in the pound, and were ${F.rateWas}. The owners have asked me whether the pit can carry them.\nI have had to say that I am not sure of it, and that if it cannot, some of the plant would have to be sold. They ask that part be taken off.`,
    ),
  ],
  plots: [
    sore(
      F =>
        `Notwithstanding the manner in which the last agreement was brought to an end, the owners are still willing to build in ${F.at}, provided that the ground can be had on reasonable terms.`,
    ),
    mid(
      F =>
        `The houses referred to in my letter of ${F.wrote} have not been proceeded with, the owners not having been able to obtain the ground.\nI am to ask whether the decision then arrived at is to be regarded as final.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F =>
        `I beg to refer to my letter of ${F.wrote} on the subject of ground for houses in ${F.at}, to which I am still without a reply. The position as regards lodgings is unchanged.`,
      F => F.lapsed && F.n.same,
    ),
    line(
      'ask',
      F =>
        `I could find work for more hands, but there is nowhere for them to live. There is not a house to be had in ${F.at}.\nThe owners are willing to build, but they cannot give the usual price for the ground.`,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `The owners would be glad to have some of the coal sold forward while the price is good. They ask whether the Administration would take part of the output at ${F.fixed} a ton.`,
    ),
  ],
  works: [
    line(
      'ask',
      F =>
        `The owners have asked me to find out whether the Administration would part with ${F.works}. They have mentioned ${F.amount}.`,
    ),
  ],
  aside: [
    line(
      'aside month',
      F => `The quantity sold in ${F.last} was ${F.sold}.`,
      F => F.kind === 'plots' || F.kind === 'fall',
    ),
    once(
      'aside',
      () => 'The boring is a separate matter.',
      F => F.did.bore && !F.did.found && !F.did.dry,
    ),
    once(
      'aside',
      () => 'As to the rates, I have at present no instructions.',
      F => F.n.rates > 0.01 && F.kind !== 'rates',
    ),
    once(
      'aside',
      () => 'I have not thought it necessary to refer here to the seam, as to which a report is before the owners.',
      F => F.n.thin,
    ),
  ],
};

const OCKENDEN = {
  // angry, and says so. Longer when he is losing money
  by: 'W. Ockenden',
  open: 'Sirs,',
  close: '',
  minds: 0.7,
  shapes: [[['ask']], [['ask']], [['tale', 'ask']], [['ask', 'end']], [['ask', 'aside']], [['past', 'ask']]],
  tale: [
    once(
      'deed',
      F => `I raised wages in ${F.did.pay}, and that has had to be found out of the foundry.`,
      F => F.did.pay && ['fall', 'rates', 'short'].includes(F.kind),
    ),
    once(
      'deed',
      F => `I paid for housing for my hands in ${F.did.tied} out of my own pocket.`,
      F => F.did.tied && ['fall', 'rates', 'short', 'plots'].includes(F.kind),
    ),
    line(
      'month',
      F => `I lost ${F.profit} last month, and I have ${F.hands} hands to pay whether I make money or not.`,
      F => F.n.profit < -1.5,
    ),
    line(
      'losses',
      F =>
        `I have lost money in ${F.losses} months of the last twelve and kept all my hands on, and I do not see why the whole of it should fall on me.`,
      F => F.n.losses >= 4 && F.n.losses < 12 && F.n.months === 12 && F.n.hands >= F.n.hands0,
    ),
    line(
      'losses',
      F => `I have lost money in ${F.losses} months of the last twelve and have had to turn hands off already.`,
      F => F.n.losses >= 4 && F.n.losses < 12 && F.n.months === 12 && F.n.hands < F.n.hands0,
    ),
    line(
      'coal',
      F => `Coal has gone from ${F.coal0} to ${F.coal} a ton in the year, and the foundry cannot do without it.`,
      F => F.n.coal > 0.06 && F.kind === 'fall',
    ),
    line(
      'rates month',
      F => `After paying ${F.rates} in rates I cleared ${F.profit} last month, which is no return on a foundry.`,
      F => F.rates && F.n.profit > 1.5 && F.n.profit < 20,
    ),
    line(
      'rates month',
      F => `I had to pay ${F.rates} in rates last month, although I had made a loss of ${F.profit}.`,
      F => F.rates && F.n.profit < -1.5,
    ),
    line(
      'month',
      F => `The foundry cleared ${F.profit} last month, but I cannot count on that lasting.`,
      F => F.n.profit >= 20 && F.kind === 'fall',
    ),
    line(
      'trade',
      () => 'Trade Outside is very bad and orders are falling off.',
      F => F.n.slump,
    ),
    line(
      'closed',
      F => `The foundry has been shut since ${F.closed}, as you know.`,
      F => F.closed && F.n.asked,
    ),
  ],
  fall: [
    sore(
      F =>
        `After what you did in ${F.ended} I had not meant to write again, but there are ${F.hands} people at the foundry.`,
    ),
    mid(
      F =>
        `Our time is up, and you kept to it. I am no better able to keep ${F.hands} hands by myself than I was before.`,
      F => F.kept && F.shared,
    ),
    mid(
      F =>
        `You would not help me in ${F.wrote}. Castings were ${F.was} then. They are ${F.is} now, and I have still got ${F.hands} hands.`,
      F => F.declined && F.n.same && F.was && F.n.moved < -0.005,
    ),
    mid(
      F =>
        `I am told that you have made an arrangement with ${F.helped}. Nobody told me that there was anything of the kind to be had. I have ${F.hands} hands and I want to be treated the same.`,
      F => F.helped,
    ),
    mid(
      F =>
        `My letter of ${F.wrote} has not been answered, and I suppose that this one may go the same way, but I cannot leave it. It is the hands this time.`,
      F => F.lapsed && !F.n.same,
    ),
    mid(
      F =>
        `It is no better at the foundry than when I wrote in ${F.wrote}. I asked you then to go shares in the loss and I ask it again.`,
      F => (F.lapsed || F.declined) && F.n.same && F.n.profit < 5,
    ),
    mid(
      F => `What you offered in ${F.offered} was no use to me, and I said so. What I want is some help with the loss.`,
      F => F.offered,
    ),
    line(
      'ask',
      F =>
        `I have gone on paying ${F.hands} hands when I had no business to, and I cannot do it much longer. Does the Administration mean to do anything about it?`,
      F => F.bear === 'half',
    ),
    line(
      'ask',
      F =>
        `There are about ${F.idle} people in ${F.at} without work as it is, and I shall be adding to them before long. I can keep every one of my hands if I have some help.`,
      F => F.n.idle > 14,
    ),
    line(
      'ask',
      F =>
        `I have now lost money in ${F.losses} months out of the last twelve, and kept on ${F.hands} hands all the same, and nobody has offered to help me with it.`,
      F => F.n.losses >= 4 && F.n.losses < 12,
    ),
    line(
      'ask',
      F =>
        `I took ${F.piece2} off the wages in ${F.cutPay} and it has not been enough. The next thing will be to turn hands off. I am writing to you before I do it.`,
      F => F.piece2 && F.cutPay,
    ),
    line(
      'ask',
      F =>
        `I want to come to some arrangement about the foundry. I cannot keep ${F.hands} hands with castings at ${F.low}, and if they go I shall not get them back.`,
    ),
  ],
  idle: [
    line(
      'ask',
      F =>
        `I have ${F.amount} I do not want for the foundry at present, and I am not going to put it in the savings bank at what they give. You can borrow it if you will pay it back when you say.`,
    ),
  ],
  road: [
    sore(
      F =>
        `You have let me down once and I do not know why I should offer you ${F.amount}, but the road has got to be made by somebody.`,
    ),
    mid(
      F =>
        `${F.other} has written to you about ${F.old}, and so I dare say have others. I use it every week. You can have ${F.amount} from me towards it.`,
      F => F.other,
    ),
    mid(
      F => `You said no to this in ${F.wrote}. I am still paying about ${F.save} a month for it.`,
      F => F.declined && F.n.same,
    ),
    line(
      'ask',
      F =>
        `I pay the carters about ${F.save} a month more than I ought to, and it is all on account of ${F.old} ${F.ends}. I have spoken about it to everybody I could think of and now I am writing. I will pay a share, but I expect to see it done.`,
    ),
    line(
      'ask',
      F =>
        `I see that you have men at work on ${F.otherRoad}. I should like to know when anything is to be done about ${F.old} ${F.ends}, which I have to use every week, and which is a good deal worse. You can have ${F.amount} from me towards it.`,
      F => F.otherRoad,
    ),
    line(
      'ask',
      F =>
        `It is no use my making castings if I cannot get them to the railway without paying double for it in the winter. I want ${F.old} seen to, and I am ready to put down ${F.amount}.`,
      F => F.n.marsh && F.n.wet,
    ),
  ],
  short: [
    line(
      'ask',
      F =>
        `I have been to the savings bank and they will not lend me any more. I have ${F.cash} left. If I cannot borrow ${F.amount} from somebody I do not know how I am to pay the hands, and I would keep them all if I had it.`,
      F => F.refused,
    ),
    line(
      'ask',
      F =>
        `I have ${F.cash} left, and it is going out faster than it comes in. I have never had to ask for money before. If the Administration will lend me ${F.amount} I will keep all my hands on, and it will be paid back.`,
    ),
  ],
  end: [
    line('enclosed', () => 'You will find what I want on the other sheet.'),
    line('answer', F => `I must know by ${F.reply}.`),
    line(
      'answer',
      () => 'I should like a definite answer this time.',
      F => F.lapsed || F.declined,
    ),
  ],
  past: [
    line(
      'past',
      F => `I wrote to you about ${F.matter} in ${F.wrote} and you have not had the courtesy to answer.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `I have had no answer to my letter of ${F.wrote}.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `This is the ${F.times} time I have written and I have never had an answer.`,
      F => F.n.silent >= 2 && F.n.silent === F.n.count,
    ),
    line(
      'past',
      F => `You refused me in ${F.wrote} and nothing has been done since.`,
      F => F.declined && F.n.same && F.kind === 'fall',
    ),
    line(
      'past',
      F => `You broke your last agreement with me in ${F.ended}, and I was a good deal out of pocket by it.`,
      F => F.broke,
    ),
    line(
      'past',
      F => `The last agreement was kept on your side.`,
      F => F.kept,
    ),
    line(
      'past',
      F => `You were behind with your payments last time.`,
      F => F.late,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `The rates were ${F.rateWas} in the pound and they are now ${F.rateNow}. I have paid them so far, but I am not sure that the foundry can go on doing it, and if it cannot I shall have to sell some of the machines to find the money. I want part of it taken off.`,
    ),
  ],
  plots: [
    line(
      'ask',
      F =>
        `I have work for more hands than I can get, because there is nowhere in ${F.at} for them to live and nobody will build for them. I will do it myself if I can have the ground for less than you generally ask.`,
    ),
  ],
  ahead: [
    mid(
      F => `I offered you castings in ${F.wrote} and you let it go by. I am offering them again, at ${F.fixed}.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    mid(
      F => `You took my castings last time. I will sell you some more at ${F.fixed}.`,
      F => F.kept && F.soldAhead,
    ),
    line(
      'ask',
      F =>
        `Castings have been fetching a fair price and I know it will not last, because it never has. I want to sell some of them ahead. ${F.fixed} a ton will satisfy me.`,
    ),
  ],
  works: [
    line(
      'ask',
      F =>
        `I want to buy ${F.works}, if you are willing to sell. I will take it as it stands and I will give ${F.amount}.`,
    ),
  ],
  aside: [
    once(
      'aside coal',
      F => `Coal was ${F.coal0} a year ago. It is ${F.coal} now.`,
      F => F.n.coal > 0.06,
    ),
    once(
      'aside',
      () => 'Averill has gone into machines, I hear.',
      F => F.averillMakes,
    ),
    once(
      'aside',
      () => 'I shall write about the rates separately.',
      F => F.n.rates > 0.01 && F.kind !== 'rates',
    ),
    once(
      'aside',
      F => `You will have heard what has happened at ${F.shut}.`,
      F => F.shut,
    ),
  ],
};

const TOLLEY = {
  // familiar, and a little pleased with himself
  by: 'Henry Tolley',
  open: 'Dear Sirs,',
  close: 'Yours truly,',
  minds: 0.5,
  shapes: [
    [['ask']],
    [['tale', 'ask']],
    [['ask']],
    [['ask', 'end']],
    [['ask', 'aside']],
    [['past', 'ask']],
    [['past', 'ask']],
  ],
  tale: [
    once(
      'son',
      () => 'I have had a good deal to pay out lately, as my son has started in business here.',
      F => F.son && F.kind !== 'idle',
    ),
  ],
  fall: [
    mid(
      F =>
        `We have come to the end of our two years, and I must say that it has answered very well. I should be sorry to go back to managing by myself, with things as they are. Shall we go on with it?`,
      F => F.kept && F.shared && F.term === 'two years',
    ),
    mid(
      F =>
        `I was very glad to hear that something had been done for ${F.helped}. I wonder whether you could do as much for the brewery, as we are going much the same way.`,
      F => F.helped && F.n.profit < 0,
    ),
    mid(
      F =>
        `I thought over what you proposed in ${F.offered}, and I am sorry it would not do. There is another way in which you could help me, if you cared to, and that is with the bad months.`,
      F => F.offered,
    ),
    mid(
      F =>
        `I am afraid it is the same story as in ${F.wrote}. We are no busier, and I am still putting off saying anything to the men.`,
      F => (F.declined || F.lapsed) && F.n.same,
    ),
    line(
      'ask',
      F =>
        `I do not like writing this sort of letter. The brewery has been losing money, and if beer goes much lower I shall not be able to keep everybody. They are nearly all Marrable people.`,
      F => F.n.profit < 0,
    ),
    line(
      'ask',
      F =>
        `I should be glad of a word with you about the brewery. I can manage as things are, but I do not like the look of it.`,
    ),
  ],
  road: [
    sore(
      F =>
        `I am not one to bear a grudge, and I dare say you had your reasons last time. ${cap(F.old)} is no better, and I should still like to help with it.`,
    ),
    mid(
      F =>
        `I hear that ${F.other} has been writing to you about ${F.old}, so you will know all about it by now. I should like to be counted in, and had thought of ${F.amount}.`,
      F => F.other,
    ),
    mid(
      F =>
        `I was sorry that nothing could be done about ${F.old} when I wrote in ${F.wrote}. The beer still has to go by it.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F => `I never heard what became of my letter of ${F.wrote} about ${F.old}. The offer in it holds good.`,
      F => F.lapsed && F.n.same && F.n.sameSum,
    ),
    line(
      'ask',
      F =>
        `My carter tells me that he will not take a full load over ${F.old} between now and the spring. If the Administration is thinking of doing anything about it I should be glad to help, and had thought of ${F.amount}.`,
      F => F.n.wet && F.n.marsh,
    ),
    line(
      'ask',
      F =>
        `I was speaking to one or two people in the town about ${F.old} ${F.ends}, and they all say that it is time something was done. I am ready to pay my share, as I have to send beer by it.`,
    ),
    line(
      'ask',
      F =>
        `I see you have been busy on ${F.otherRoad}, and very glad I am to see it. Could the men be sent on to ${F.old} ${F.ends} afterwards? It is costing me about ${F.save} a month, and I will pay something towards it.`,
      F => F.otherRoad,
    ),
  ],
  idle: [
    mid(
      F =>
        `You had no need of my money in ${F.wrote}. I have not found anything that I like better, so it is still here if you should want it.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F => `The last loan having come back so regularly, I should be very pleased to make you another.`,
      F => F.kept && F.loan,
    ),
    line(
      'ask',
      F =>
        `I have rather more money by me than the brewery wants at present, and it seems a pity that it should lie there. If ${F.amount} is of any use to the Administration I should be happy to lend it.`,
    ),
  ],
  short: [
    line(
      'ask',
      F =>
        `I am sorry to have to ask, but the brewery is down to ${F.cash}, and I do not see how it is to get through without some help. If you could lend me ${F.amount} I would undertake to keep everybody on.`,
    ),
  ],
  end: [
    line('enclosed', () => 'I have had it all put down on the other sheet, and I hope you will find it in order.'),
    line('visit', () => 'I could call and talk it over any day that suits you.'),
    line(
      'hush',
      () => 'I should be obliged if you would treat this as between ourselves.',
      F => F.kind === 'fall',
    ),
    once(
      'field',
      () => 'I should also be glad to hear of it if Averill ever thinks of selling Long Field.',
      F => F.averill,
    ),
  ],
  past: [
    line(
      'past',
      F => `I wrote to you about ${F.matter} in ${F.wrote}, but perhaps you did not get it.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `I know you could not see your way to this in ${F.wrote}, but I thought I would ask again.`,
      F => F.declined && F.n.same,
    ),
    line(
      'past',
      F => `I was sorry you could not keep to our last bargain.`,
      F => F.broke,
    ),
    line(
      'past',
      F => `Our last bargain turned out very satisfactorily and I should be pleased to make another.`,
      F => F.kept,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `I am sorry to raise the matter of the rates, but they were ${F.rateWas} in the pound and are now ${F.rateNow}, and I have been wondering how long the brewery can carry them. If things got worse I might have to sell some of the plant. Could anything be taken off for a time?`,
    ),
  ],
  plots: [
    line(
      'ask',
      F =>
        `I have been asked by two or three of my hands whether I could find them a house, and there is nothing to be had in ${F.at}. I am willing to build for them if you could let me have the ground for rather less than usual, as there will be no profit in it.`,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `I wonder whether the Administration would care to buy some beer. I could let you have a fair quantity every month at a fixed price. I had thought of ${F.fixed}.`,
    ),
  ],
  works: [
    line(
      'ask',
      F =>
        `I have been told that the Administration might part with ${F.works}. I do not know whether there is anything in it, but if there is I would give ${F.amount}.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'We had some very fair barley this year.',
      F => F.n.harvest > 1.06 && (F.n.m >= 8 || F.n.m < 2),
    ),
    once(
      'aside',
      () => 'It was a wretched year for barley.',
      F => F.n.harvest < 0.93 && (F.n.m >= 8 || F.n.m < 2),
    ),
    once(
      'aside',
      F => `If you should be wanting any printing done, my son would be glad of it.`,
      F => F.son && F.printer,
    ),
    once(
      'aside',
      () => 'The men are delighted with their Saturdays.',
      F => F.did.halfday,
    ),
    once(
      'aside',
      () => 'I hope that somebody will use the reading-room now that it is there.',
      F => F.readingRoom,
    ),
    once(
      'aside',
      () => 'You have not been to see the new plant yet.',
      F => F.did.engine && F.machinesIn,
    ),
  ],
};

const LORRIMER = {
  // careful of small sums
  by: 'J. Lorrimer',
  open: 'Dear Sirs,',
  close: 'Yours truly,',
  minds: 0.5,
  shapes: [
    [['ask']],
    [['tale', 'ask']],
    [['ask']],
    [['ask', 'end']],
    [['ask', 'aside']],
    [['past', 'ask']],
    [['past', 'ask']],
  ],
  tale: [
    once(
      'deed',
      F =>
        `I have had my own horses and carts since ${F.did.carts}, but the cost of using the track is still too high.`,
      F => F.did.carts && F.kind === 'road' && F.n.track,
    ),
  ],
  road: [
    mid(
      F =>
        `I believe that ${F.other} has written to you about ${F.old}. I am writing as well, so that you may know it is not only the farms who have to use it.`,
      F => F.other === 'Askew',
    ),
    mid(
      F =>
        `I know that you could not do the road in ${F.wrote}. I have been into it again since, and I find that it costs me more in the year than one of the men does.`,
      F => F.declined && F.n.same && F.n.save > F.n.wage * 1.05,
    ),
    mid(
      F => `I did not hear from you about the road in ${F.wrote}. The carters still charge the same.`,
      F => F.lapsed && F.n.same,
    ),
    line(
      'ask',
      F =>
        `I have only ${F.hands} at the kiln and cannot do much about a road by myself, but ${F.old} is costing me about ${F.save} a month, which is a good deal to me. I can find ${F.amount} if the Administration will do the rest.`,
      F => F.n.hands > 1 && F.n.hands < 13,
    ),
    line(
      'ask',
      F =>
        `There is so little building going on here that most of what I make has to be sent away by the railway, and it has to go by ${F.old} to get there. I should like to know whether it could be made up. I could pay a part.`,
      F => F.n.sites < 6,
    ),
    line(
      'ask',
      F =>
        `The track is always at its worst from now until the end of February, and I pay nearly half as much again for carting. I had rather put the money into making it up, if the Administration will take the work in hand.`,
      F => F.n.track && F.n.m === 10,
    ),
    line(
      'ask',
      F =>
        `I am writing about ${F.old} ${F.ends}. The Lowmere farms use it as well as I do and we have often talked about it, but it is too much for either of us. If you can undertake it I will pay ${F.amount}.`,
      F => F.n.track,
    ),
  ],
  fall: [
    mid(
      F =>
        `I heard about the arrangement with ${F.helped}. Mine is only a small place, but it is the same trouble, and I should be glad if it could be considered.`,
      F => F.helped,
    ),
    line(
      'ask',
      F =>
        `Brick is ${F.price} a ton and I am told it will go lower. If it comes to ${F.low} I cannot keep ${F.hands} people at the kiln, and they will not find other work in Lowmere. I should be glad if the Administration could share the loss for a time.`,
    ),
  ],
  idle: [
    mid(
      F =>
        `As nothing came of the road, I have ${F.amount} which I had been keeping for it. You could have the use of it for a time.`,
      F => F.n.lostRoad && F.n.trackYet,
    ),
    line(
      'ask',
      F =>
        `I had put some money by to build on to the kiln, but there is not the trade for it at present. I could lend you ${F.amount} if it was to come back to me by degrees.`,
    ),
    line(
      'ask',
      F =>
        `I have a small sum to spare, ${F.amount}, and would sooner lend it to the Administration than leave it where it is. I should need it back in time.`,
    ),
  ],
  short: [
    line(
      'ask',
      F =>
        `The kiln has ${F.cash} left and I have worked out that it will not last. I do not like to ask, but if I could borrow ${F.amount} I could keep everybody on, and I would pay it back as the money came in.`,
    ),
  ],
  end: [
    line('enclosed', () => 'I enclose the terms. I have made them as close as I can.'),
    line(
      'others',
      () => 'The Lowmere farms use the same track and might be asked as well.',
      F => F.kind === 'road' && F.n.track && !F.farms,
    ),
    line(
      'others',
      () => 'I believe the Lowmere farms have written to you about the same track.',
      F => F.kind === 'road' && F.n.track && F.farms,
    ),
    line('plots', () => 'I should also be glad to know if any plots are to be laid out this year.'),
  ],
  past: [
    line(
      'past',
      F => `I wrote about this in ${F.wrote} but did not hear from you.`,
      F => F.lapsed && F.n.same,
    ),
    line(
      'past',
      F => `I do not know whether you received my letter of ${F.wrote} about ${F.matter}.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `I understand you were not able to do this in ${F.wrote}.`,
      F => F.declined && F.n.same,
    ),
    line(
      'past',
      F => `I lost by our last agreement when you did not keep to it, and should need to be sure of this one.`,
      F => F.broke,
    ),
    line(
      'past',
      F => 'The last agreement was satisfactory to me.',
      F => F.kept,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `The rates have gone up from ${F.rateWas} to ${F.rateNow} in the pound since I last worked out my costs. I can pay them at present, but there is very little left, and if it came to a bad year part of the plant must be sold. I ask whether something can be taken off.`,
    ),
  ],
  plots: [
    line(
      'ask',
      F =>
        `I have been trying to get another man for the kiln, and those I ask want to know where they are to live. I am ready to build if I can have a plot or two, but I could not give the full price for them.`,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `Brick is selling well just now and I should like to be sure of the price for a time. I do not know whether the Administration goes in for buying, but I could supply it regularly, and ${F.fixed} a ton would suit me.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'There has been hardly any building this year.',
      F => F.n.sites < 3,
    ),
    once(
      'aside',
      () => 'I can supply bricks for the road if they are of any use to you.',
      F => F.kind === 'road',
    ),
    once(
      'aside',
      () => 'I still have a good many bricks in the yard.',
      F => F.n.heap > 1.5,
    ),
  ],
};

const AVERILL = {
  // an old gentleman who does not wish to be called upon
  by: 'J. Averill',
  open: 'Gentlemen,',
  close: 'I am, Gentlemen, yours truly,',
  minds: 0.4,
  shapes: [
    [['ask']],
    [['tale', 'ask']],
    [['ask']],
    [['ask', 'end']],
    [['ask', 'aside']],
    [['past', 'ask']],
    [['past', 'ask']],
  ],
  tale: [
    once(
      'deed',
      () => 'I already have some money in shares Outside and do not wish to put any more there.',
      F => F.did.shares && F.kind === 'idle',
    ),
    line(
      'field',
      () => 'This letter does not concern Long Field, which is not for sale.',
      F => F.n.longfield,
    ),
  ],
  idle: [
    mid(
      F =>
        `The Administration did not require my money in ${F.wrote}, but has since found it necessary to borrow Outside. I have ${F.amount}.`,
      F => F.declined && F.borrowedSince,
    ),
    mid(
      F =>
        `The last payment upon my loan having been received, I am in the same position as before, and have no objection to lending again.`,
      F => F.kept && F.loan,
    ),
    mid(
      F => `I refer to my letter of ${F.wrote}. The money has not been otherwise disposed of.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    line(
      'ask',
      F =>
        `I have had some money at the savings bank for the better part of a year, and am not satisfied with what it brings. I should prefer to lend it to the Administration, if it is in a position to pay it back. The sum is ${F.amount}.`,
    ),
    line(
      'ask',
      F =>
        `I shall be obliged if you will tell me whether the Administration wishes to borrow. I have ${F.amount} for which I have no immediate use. I do not wish the matter to be talked about.`,
    ),
    line(
      'ask',
      F =>
        `I understand that the Administration has been borrowing from people Outside. I have some money of my own, about ${F.cash}, and could let you have a part of it, if I am satisfied that the payments will be made when they are due.`,
      F => F.n.debt > 5000,
    ),
    line(
      'ask',
      F =>
        `I am not in favour of a good deal that the Administration does, but I should prefer my money to be of use in the district, and I have ${F.amount} which it may borrow.`,
    ),
  ],
  end: [
    line('enclosed', () => 'A form of agreement is enclosed. I do not wish to discuss it.'),
    line('answer', () => 'A written answer will be sufficient.'),
    line(
      'field',
      () => 'I do not wish to receive any further inquiries about Long Field.',
      F => F.n.longfield,
    ),
    line('use', () => 'I should not wish it to be spent on bringing the railway any nearer.'),
  ],
  past: [
    line(
      'past',
      F => `I offered the Administration a loan in ${F.wrote} and received no reply.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `I wrote to you in ${F.wrote} and must suppose that the letter was mislaid.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `The Administration did not require my money in ${F.wrote}, but its circumstances may have altered.`,
      F => F.declined,
    ),
    line(
      'past',
      F => `The Administration broke its last agreement with me, and I had not intended to write again.`,
      F => F.broke,
    ),
    line(
      'past',
      F => 'My last loan to the Administration was repaid when it was due.',
      F => F.kept && F.loan,
    ),
    line(
      'past',
      F => 'The last agreement between us was properly kept.',
      F => F.kept,
    ),
    line(
      'past',
      F => 'The payments on my last loan were not always made when they were due.',
      F => F.late && F.loan,
    ),
  ],
  works: [
    line(
      'ask',
      F =>
        `I am informed that ${F.works} belongs to the Administration, and that it may be for sale. If that is so I am prepared to give ${F.amount} for it as it stands.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'I have seen in the newspaper what is proposed with regard to the rates.',
      F => F.n.rates > 0.01,
    ),
    once(
      'aside',
      () => 'The window in the church has been put in to my satisfaction.',
      F => F.did.window,
    ),
  ],
};

const DACRE = {
  // a solicitor: instructed, or not instructed
  by: 'E. W. Dacre',
  open: 'Gentlemen,',
  close: 'Yours faithfully,',
  minds: 0.5,
  shapes: [[['ask']], [['ask']], [['ask', 'end']], [['ask', 'aside']], [['past', 'ask']], [['past', 'ask']]],
  tale: [],
  idle: [
    sore(
      F =>
        `I have laid before my clients the correspondence which passed in ${F.ended}. They reserve what they have to say upon it, but are not on that account unwilling to entertain a further loan, if the Administration should desire one.`,
    ),
    mid(
      F =>
        `I do not find that I have had any reply to my letter of ${F.wrote}. I have been asked by my clients on more than one occasion whether one had been received, and should be obliged if I might be put in a position to tell them.`,
      F => F.lapsed && F.n.same,
    ),
    mid(
      F =>
        `With reference to my letter of ${F.wrote}, and to the answer which was returned to it, I am now instructed to say that my clients' money has not been otherwise disposed of, and that, without wishing in any way to press the matter, they would be willing that the offer should remain open for a further period.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F =>
        `The last loan having been discharged, I am instructed to inquire whether it is the wish of the Administration that it should be renewed.`,
      F => F.kept && F.loan,
    ),
    line(
      'ask',
      F =>
        `I am instructed by certain of the private landlords, who have at present ${F.vacant} houses standing empty and see no reason to build, to ascertain whether the Administration is prepared to entertain the proposal of a loan. The amount which has been mentioned to me is ${F.amount}.`,
      F => F.n.vacant > 20,
    ),
    line(
      'ask',
      F =>
        `I am desired by my clients, who are owners of house property in the district, to inquire whether the Administration is disposed to consider a loan, they having in hand a sum of money which was intended for building, and which they do not at present see their way to laying out in that manner.`,
    ),
    line(
      'ask',
      F =>
        `It having been represented to my clients that about ${F.bank} is to be had for money Outside, some of them have expressed the opinion that it ought in the first instance to be offered in the district. I am therefore to ask whether the Administration has any use for ${F.amount}.`,
    ),
  ],
  end: [
    line('enclosed', () => "I enclose a draft agreement for the Administration's consideration."),
    line('answer', F => `I should be obliged by a reply before ${F.reply}, when the offer will be withdrawn.`),
    line('answer', () => "I shall be glad to have the Administration's answer for my clients in due course."),
    line(
      'repairs',
      F =>
        `The state of repair of certain of my clients' houses is a separate matter, on which I have no instructions.`,
      F => F.n.shabby > 14,
    ),
  ],
  past: [
    line(
      'past',
      F =>
        `I refer to my letter of ${F.wrote}, with regard to ${F.matter}, to which I do not appear to have had a reply.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `I wrote to you on behalf of my clients in ${F.wrote} and have received no answer.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `The Administration declined my clients' last offer, in ${F.wrote}.`,
      F => F.declined,
    ),
    line(
      'past',
      F =>
        `The Administration did not observe its last agreement with my clients, and I have advised them accordingly.`,
      F => F.broke,
    ),
    line(
      'past',
      F => 'The last loan from my clients was duly repaid.',
      F => F.kept && F.loan,
    ),
    line(
      'past',
      F => 'The last agreement with my clients has been duly carried out.',
      F => F.kept,
    ),
    line(
      'past',
      F => 'The last loan was repaid, but the instalments were not always punctual.',
      F => F.late && F.loan,
    ),
  ],
  works: [
    line(
      'ask',
      F =>
        `One of my clients has inquired about ${F.works}, which I understand to be the property of the Administration. I am to ask whether it would be sold, and to mention the sum of ${F.amount}.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'I reserve the question of repairs, on which I am not at present instructed.',
      F => F.n.shabby > 14,
    ),
    once(
      'aside',
      () =>
        'The question of the rates is one upon which my clients may desire to be heard, but I am not at present instructed to raise it.',
      F => F.n.rates > 0.01,
    ),
    once(
      'aside',
      () => 'I make no reference to the former agreement, as to which my clients reserve their position.',
      F => F.once,
    ),
  ],
};

const THRELFALL = {
  // one long sentence, joined with and
  by: 'Isaac Threlfall',
  for: 'for the Cray farms',
  open: 'Dear Sir,',
  close: 'Yours respectfully,',
  minds: 0.4,
  shapes: [
    [['ask']],
    [['tale', 'ask']],
    [['ask']],
    [['ask', 'end']],
    [['ask', 'aside']],
    [['past', 'ask']],
    [['past', 'ask']],
  ],
  tale: [
    once(
      'deed',
      F => `We had some of the land drained in ${F.did.drain} and that is all paid for now.`,
      F => F.did.drain && F.kind === 'idle',
    ),
  ],
  idle: [
    mid(
      F =>
        `You did not want it when I wrote in ${F.wrote}, but there has been another harvest got in since then and there is some more put to it, and one or two of them have been asking me if I had written again, which I had not, so I am doing it now.`,
      F => F.declined && F.n.same && F.n.ago >= 9 && F.n.more,
    ),
    mid(
      F =>
        `I wrote to you about this in ${F.wrote} and I told them here that I had, and they keep asking me what you said, and I have had to say that you have not said anything, and we have still got the money.`,
      F => F.lapsed && F.n.same,
    ),
    line(
      'ask',
      F =>
        `I have been asked to write to you about some money the farms have, and we should be willing to lend ${F.amount} of it, as we have no use for it at present and had rather it stayed in the district, but we should want to be sure of having it back.`,
    ),
    line(
      'ask',
      F =>
        `We have got the harvest in now and sold some of it, and there is a bit of money put by among us, and it was thought that the Administration might be glad of it, as you have had a good deal of expense, and we could manage ${F.amount} if that is any use to you.`,
      F => F.n.m >= 9 || F.n.m === 0,
    ),
    line(
      'ask',
      F =>
        `Corn is down to ${F.price} and nobody here cares to put more into the land just now, so there is some money doing nothing, and I said I would write and ask if you wanted to borrow it.`,
      F => F.n.up < -0.04,
    ),
    line(
      'ask',
      F =>
        `Corn has been a better price than last year and we have done well enough by it, and there are some here who think we ought to lend a little to the Administration and some who do not, but it was agreed in the end that I should write, and it would be ${F.amount}.`,
      F => F.n.up > 0.04,
    ),
  ],
  road: [
    mid(
      F =>
        `We heard that ${F.other} had written about ${F.old}, and it is the same with us, and we are ready to give something, and I have been told that I can say ${F.amount}.`,
      F => F.other,
    ),
    line(
      'ask',
      F =>
        `We are writing about ${F.old} ${F.ends}, because it costs us a good deal to send anything by it and it is worse in winter, and we wondered if you had any thought of making it up, and if you had we would give something towards it.`,
      F => F.n.marsh,
    ),
    line(
      'ask',
      F =>
        `There was some talk here about ${F.old} and it was agreed that I should write to you, as most of the corn has to go that way, and we can find ${F.amount} between us if it is made into a proper road, but we could not do more than that.`,
    ),
  ],
  fall: [
    mid(
      F =>
        `We heard that you were doing something for ${F.helped}, and there was a good deal said about it here, as we are having a bad time of it as well, and it was thought that somebody ought to write, and I was asked to.`,
      F => F.helped,
    ),
    line(
      'ask',
      F =>
        `We are in some difficulty here, with ${F.sells ?? 'corn'} at ${F.price} and ${F.hands} to pay, and I do not know what we shall do if it goes lower, but it means about ${F.cut} of them going, and they have nowhere to go to, so I was asked to write and see if the Administration could help us over the bad months.`,
    ),
  ],
  end: [
    line('enclosed', () => 'We have written down what we thought was fair and it is in with this.'),
    line('visit', () => 'I shall be at the market most weeks if you wish to see me about it.'),
    line('answer', F => `We should be glad to know by ${F.reply} if you can.`),
  ],
  past: [
    line(
      'past',
      F => `I wrote to you in ${F.wrote} about ${F.matter} but we did not hear anything.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `You did not want the money when we wrote in ${F.wrote} but we thought it right to ask again.`,
      F => F.declined && F.kind === 'idle' && F.n.same,
    ),
    line(
      'past',
      F => `You did not keep to what was agreed last time and some here were against writing.`,
      F => F.broke,
    ),
    line(
      'past',
      F => 'You paid us back last time as you said and we were satisfied with it.',
      F => F.kept && F.loan,
    ),
    line(
      'past',
      F => 'We were satisfied with the last agreement.',
      F => F.kept,
    ),
    line(
      'past',
      F => 'The money came back last time but it was late some months.',
      F => F.late && F.loan,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `Corn is a good price just now and we do not think it will stay there, as it has not before, and we thought you might like to take some of ours regularly at ${F.fixed} a ton and then we should know where we were.`,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `The rates have gone up to ${F.rateNow} from ${F.rateWas} and there is a good deal of feeling about it here, and we can pay it this year, but if there was a bad harvest I do not see how we should do it without selling something, and we ask if you could take some of it off.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'It was a good harvest up here and we got it all in.',
      F => F.n.harvest > 1.08 && F.n.m >= 8,
    ),
    once(
      'aside',
      () => 'We had a poor harvest, as you will have heard.',
      F => F.n.harvest < 0.92 && (F.n.m >= 8 || F.n.m < 2),
    ),
    once(
      'aside',
      () => 'The new window is in at the church now, if you should be coming this way.',
      F => F.did.window,
    ),
    once(
      'aside',
      () => 'We have our own thresher now, which you may have heard.',
      F => F.did.engine,
    ),
  ],
};

const GARTH = {
  // keeps the farms' accounts, and expects others to keep theirs
  by: 'Hannah Garth',
  for: 'for the Holm farms',
  open: 'Dear Sirs,',
  close: 'Yours truly,',
  minds: 0.45,
  shapes: [
    [['ask']],
    [['tale', 'ask']],
    [['ask']],
    [['ask', 'end']],
    [['ask', 'aside']],
    [['past', 'ask']],
    [['past', 'ask']],
  ],
  tale: [
    once(
      'deed',
      F => `The draining that was done in ${F.did.drain} has been paid for.`,
      F => F.did.drain && F.kind === 'idle',
    ),
  ],
  idle: [
    mid(
      F =>
        `I have a copy of my letter of ${F.wrote}, in case the other did not reach you. The farms still have the money.`,
      F => F.lapsed && F.n.same,
    ),
    mid(
      F =>
        `Your last payment has been entered and the account is closed. I can open another for ${F.amount} if you wish it.`,
      F => F.kept && F.loan,
    ),
    mid(
      F => `You had no use for this in ${F.wrote}. The sum is now ${F.amount}.`,
      F => F.declined && F.n.same,
    ),
    line(
      'ask',
      F =>
        `I keep the accounts for the Holm farms, and there is ${F.amount} in them that will not be wanted this year or next. I should like to know whether the Administration can make use of it.`,
    ),
    line(
      'ask',
      F =>
        `I am told that you have been paying lenders Outside, and I do not see why that should be necessary when there is money in Holm Weir. The farms could let you have ${F.amount}.`,
      F => F.n.debt > 5000,
    ),
    line(
      'ask',
      F =>
        `The draining that was done in ${F.did.drain} is paid for and there is some money over, which I do not want lying about. If the Administration wishes to borrow it I can send you the particulars.`,
      F => F.did.drain,
    ),
  ],
  road: [
    mid(
      F => `I will not repeat what ${F.other} will have told you about ${F.old}. Our share is ${F.amount}.`,
      F => F.other,
    ),
    mid(
      F => `I have the figures for ${F.old} since I wrote in ${F.wrote}, and they are no better.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    line(
      'ask',
      F =>
        `I have gone into the cost of carting by ${F.old}, and it is about ${F.save} a month more than it ought to be. I do not know whether anybody has pointed this out to you before. The farms will pay something towards putting it right.`,
    ),
    line(
      'ask',
      F =>
        `I had occasion to go over ${F.old} myself last week and I am not surprised at what the carters charge. The Holm farms will find ${F.amount} if the Administration will have it made up.`,
    ),
  ],
  fall: [
    line(
      'ask',
      F =>
        `I have been through the accounts twice, and with ${F.sells ?? 'corn'} at ${F.low} we cannot pay everybody. It means giving notice to about ${F.cut}. I should be glad to know whether the Administration could take some part of the loss.`,
    ),
  ],
  end: [
    line('enclosed', () => 'The terms are enclosed. Please check them.'),
    line('answer', () => 'Please address your answer to me.'),
    line(
      'answer',
      F => `I should like to know by ${F.reply}, so that I can make other arrangements if you do not want it.`,
      F => F.kind === 'idle',
    ),
  ],
  past: [
    line(
      'past',
      F => `I wrote to you in ${F.wrote} about ${F.matter} and have had no reply.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `You did not want a loan from us in ${F.wrote}.`,
      F => F.declined && F.kind === 'idle' && F.n.same,
    ),
    line(
      'past',
      F => `The farms lost money when you broke the last agreement, and I had to explain it to them.`,
      F => F.broke,
    ),
    line(
      'past',
      F => 'Your last payments were made regularly.',
      F => F.kept && F.loan,
    ),
    line(
      'past',
      F => 'You kept to the last agreement.',
      F => F.kept,
    ),
    line(
      'past',
      F => 'Several of your payments were late on the last loan.',
      F => F.late && F.loan,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `I should like to have some of our corn sold before the price alters. If the Administration will take it regularly at ${F.fixed} a ton I shall be satisfied.`,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `I see that the rates are ${F.rateNow} in the pound, where they were ${F.rateWas}. I have put it into the accounts and there is not much left. If there is a bad year some of the stock would have to go to pay it. I ask you to take part of it off.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'The thresher has been paid for.',
      F => F.did.engine && F.kind === 'idle',
    ),
    once(
      'aside',
      () => 'I shall have something to say about the rates another time.',
      F => F.n.rates > 0.01,
    ),
  ],
};

const HEBDEN = {
  // a chairman, and writes as one
  by: 'George Hebden, Chairman',
  for: 'for the Marrable farms',
  open: 'Gentlemen,',
  close: 'I remain, yours faithfully,',
  minds: 0.4,
  shapes: [
    [['ask']],
    [['tale', 'ask']],
    [['ask']],
    [['ask', 'end']],
    [['ask', 'aside']],
    [['past', 'ask']],
    [['past', 'ask']],
  ],
  tale: [
    once(
      'deed',
      F =>
        `The farms have had their own horses and carts since ${F.did.carts}, and find that the state of the road is the chief expense.`,
      F => F.did.carts && F.kind === 'road',
    ),
  ],
  idle: [
    sore(
      F =>
        `There was a strong feeling at the meeting against having any further dealings with the Administration, in view of what occurred in ${F.ended}. It was nevertheless carried that the sum of ${F.amount} should be offered.`,
    ),
    mid(
      F =>
        `I am directed to inquire whether the letter which I addressed to you in ${F.wrote}, on behalf of the members, has yet been considered, the question having been put to me at the last meeting, when I was unable to give any answer.`,
      F => F.lapsed && F.n.same,
    ),
    mid(
      F =>
        `Your refusal of the members' offer in ${F.wrote} was duly reported to them. After some discussion, into which I need not enter, it was decided by a majority that it should be renewed, and that the sum should be ${F.amount}.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F =>
        `The members having received the last of the payments due from the Administration, it was proposed, and carried without opposition, that a further loan should be offered.`,
      F => F.kept && F.loan,
    ),
    line(
      'ask',
      F =>
        `At the last meeting of the farmers round Marrable it was mentioned that the Administration might be in want of money, and I was asked to ascertain whether this was so. The members are prepared to lend ${F.amount}.`,
    ),
    line(
      'ask',
      F =>
        `I am desired by the members to inform you that there is a balance in the hands of the farms which is not likely to be needed, and that they are of opinion that part of it might be lent to the Administration. I should be glad to know whether this would be acceptable.`,
    ),
    line(
      'ask',
      F =>
        `It was represented to the last meeting that better interest is to be had Outside, but the members, having regard to their connection with the district, resolved that the Administration should first have the opportunity. The sum is ${F.amount}.`,
    ),
  ],
  road: [
    mid(
      F =>
        `The members are aware that representations have been made to you by ${F.other} on the subject of ${F.old}, and desire to associate themselves with what has been said. A sum of ${F.amount} was voted at the last meeting.`,
      F => F.other,
    ),
    mid(
      F =>
        `I regret that I have again to trouble you on the subject of ${F.old}, which was raised again at the last meeting.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    line(
      'ask',
      F =>
        `Several of the members have complained to me of the state of ${F.old} ${F.ends}, by which a large part of the corn of this district has to be carted. They are willing to contribute towards the cost if the Administration will take the matter up, and I undertook to write to you.`,
    ),
    line(
      'ask',
      F =>
        `The question of ${F.old} ${F.ends} was raised again at the last meeting, and there was a good deal of discussion. It was resolved to offer ${F.amount} towards making it up, on the understanding that the work would not be put off.`,
    ),
  ],
  fall: [
    mid(
      F =>
        `The arrangement lately made by the Administration with ${F.helped} was referred to at our last meeting, and I was requested to ascertain whether the claims of the farms had been overlooked. Corn is at ${F.price}.`,
      F => F.helped,
    ),
    mid(
      F =>
        `The members were informed of your decision in ${F.wrote}. They have since been obliged to go into the question of the hands again, and it is their hope that the Administration will do the same.`,
      F => F.declined && F.n.same,
    ),
    line(
      'ask',
      F =>
        `The members have asked me to lay their position before you. Corn is at ${F.price}, and if it falls much further they will be obliged to reduce the number of hands on the farms, which is ${F.hands}. They wish me to ask whether the Administration is willing to bear some part of the loss, in order that this may be avoided.`,
    ),
  ],
  end: [
    line('enclosed', () => 'The terms, as approved by the meeting, are enclosed.'),
    line('answer', () => 'I shall be happy to attend at your office if any explanation is required.'),
    line('answer', F => `Our next meeting is in ${F.reply}, and I should be glad to have your reply to lay before it.`),
  ],
  past: [
    line(
      'past',
      F =>
        `I beg to call your attention to my letter of ${F.wrote} on the subject of ${F.matter}, which has not been answered.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `The members regretted that the Administration was unable to accept their last offer.`,
      F => F.declined,
    ),
    line(
      'past',
      F => `The members were much dissatisfied at the way in which the last agreement was ended.`,
      F => F.broke,
    ),
    line(
      'past',
      F =>
        'I am asked to express the satisfaction of the members at the way in which the last agreement was carried out.',
      F => F.kept,
    ),
    line(
      'past',
      F => 'There was some complaint among the members of late payments under the last agreement.',
      F => F.late,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `It was the opinion of the last meeting that corn is not likely to remain at its present price, and I was asked to find out whether the Administration was disposed to buy a part of what the farms produce, at a price fixed beforehand. ${F.fixed} a ton was mentioned.`,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `The members desire me to call your attention to the rates, which have risen from ${F.rateWas} to ${F.rateNow} in the pound. They have been paid without complaint, but there are some farms which could not continue to do so in a poor year without parting with stock, and I am to ask for some reduction.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'The harvest was also discussed.',
      F => F.n.harvest < 0.93 && (F.n.m >= 8 || F.n.m < 2),
    ),
    once(
      'aside',
      () => 'The question of the threshing machine is one which concerns only the members.',
      F => F.did.engine,
    ),
    once(
      'aside',
      () => 'There was also some reference to the rates, of which I was asked to make a note.',
      F => F.n.rates > 0.01 && F.kind !== 'rates',
    ),
  ],
};

const ASKEW = {
  // the track, and what it costs
  by: 'Thos. Askew',
  for: 'for the Lowmere farms',
  open: 'Dear Sirs,',
  close: 'Yours truly,',
  minds: 0.45,
  shapes: [
    [['ask']],
    [['tale', 'ask']],
    [['ask']],
    [['ask', 'end']],
    [['ask', 'aside']],
    [['past', 'ask']],
    [['past', 'ask']],
  ],
  tale: [
    once(
      'deed',
      F => `We have had our own horses and carts since ${F.did.carts}, and it is hard work for them on the track.`,
      F => F.did.carts && F.kind === 'road' && F.n.track,
    ),
  ],
  road: [
    mid(
      F =>
        `${F.other} tells me he has written to you about ${F.old}. You had better have our side of it too. We send far more by it than he does, and would pay our part.`,
      F => F.other === 'Lorrimer' && F.n.lots,
    ),
    mid(
      F =>
        `I had to tell the others in ${F.wrote} that you would not do ${F.old}, and they did not take it very well. They have asked me to try again, and say ${F.amount}.`,
      F => F.declined && F.n.same,
    ),
    mid(
      F => `Still nothing done to ${F.old} since I wrote in ${F.wrote}. We would still pay.`,
      F => F.lapsed && F.n.same,
    ),
    line(
      'ask',
      F =>
        `The track is getting bad again, as it does every year about this time, and we shall be paying nearly half as much again for carting until the end of February. The farms have agreed to find ${F.amount} if it can be made into a road before another winter.`,
      F => F.n.track && F.n.m >= 9,
    ),
    line(
      'ask',
      F =>
        `I have been asked to find out whether the Administration will do anything about ${F.old} ${F.ends}. It has to be used for nearly all that we send away. We do not expect it to be done for nothing and will pay our part.`,
    ),
    line(
      'ask',
      F =>
        `With regard to ${F.old}, I have now got the other farms to agree about it, which has taken some time. We will pay ${F.amount} if you will do the work.`,
    ),
    line(
      'ask',
      F =>
        `I see that there are men on ${F.otherRoad}. We have been hoping for some years to see ${F.old} ${F.ends} have its turn, and if it can be done next we will pay towards it.`,
      F => F.otherRoad,
    ),
  ],
  idle: [
    mid(
      F =>
        `You had no need of it when we wrote in ${F.wrote}. It has not been spent, and ${F.amount} of it could be lent if things are different with you now.`,
      F => F.declined && F.n.same,
    ),
    line(
      'ask',
      F =>
        `The farms had some money put aside towards the track, but as nothing has come of that we have ${F.amount} that you could borrow if it is wanted.`,
      F => F.n.lostRoad && F.n.trackYet,
    ),
    line(
      'ask',
      F =>
        `We have done fairly well this last year and there is some money among the farms that is not being used. I was asked to write and see if the Administration will take ${F.amount} of it as a loan.`,
    ),
    line(
      'ask',
      F =>
        `If the Administration is in want of money the farms here could lend it some. We should want it back within a reasonable time, as we may need it for the land.`,
    ),
  ],
  fall: [
    line(
      'ask',
      F =>
        `Corn is only ${F.price} and there are ${F.hands} of us at work on the farms here. We can go on for a while, but if it gets to ${F.low} there will have to be a good many put off, and I would sooner write to you now than when it has happened.`,
    ),
  ],
  end: [
    line('enclosed', () => 'What we settled among ourselves is on the other sheet.'),
    line(
      'visit',
      () => 'If somebody could come out and look at it I will go over it with them.',
      F => F.kind === 'road',
    ),
    line(
      'others',
      () => 'Lorrimer uses it as well for his bricks.',
      F => F.kind === 'road' && F.n.track && F.lorrimer,
    ),
    line('answer', F => `Please let us know by ${F.reply}.`),
  ],
  past: [
    line(
      'past',
      F => `We wrote about this in ${F.wrote} and nothing has been done.`,
      F => F.lapsed && F.n.same && F.kind === 'road',
    ),
    line(
      'past',
      F => `We wrote in ${F.wrote} about ${F.matter} but had no answer.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `We were told in ${F.wrote} that this could not be done, but it is still wanted.`,
      F => F.declined && F.n.same && F.kind === 'road',
    ),
    line(
      'past',
      F => `You did not carry out the last agreement and we hope you will this one.`,
      F => F.broke,
    ),
    line(
      'past',
      F => 'The last agreement was carried out all right.',
      F => F.kept,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `We should like to sell some of our corn ahead while the price is good, so that we can tell what we have to spend. ${F.fixed} a ton will do.`,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `The rates have gone up again, from ${F.rateWas} to ${F.rateNow} in the pound. We are managing it so far, but it would not take much to put us in difficulties, and then we should have to sell some of the stock or the carts. Could something be taken off for a year or two?`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'It was a better harvest than we looked for.',
      F => F.n.harvest > 1.06 && (F.n.m >= 8 || F.n.m < 2),
    ),
    once(
      'aside',
      () => 'The church window looks very well.',
      F => F.did.window,
    ),
    once(
      'aside',
      F => `The draining at ${F.drained} is finished.`,
      F => F.drained,
    ),
  ],
};

const SYKES = {
  // seldom writes, and leaves words out
  by: 'D. Sykes',
  for: "for the Gant's End farms",
  open: 'Sir,',
  close: '',
  minds: 0.35,
  shapes: [[['ask']], [['ask']], [['ask', 'end']], [['ask', 'aside']], [['past', 'ask']], [['past', 'ask']]],
  tale: [],
  idle: [
    mid(
      F => `About the money. Still have it if you want it.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    mid(
      F => `Last loan paid off, thank you. Do you want another? ${F.amount}.`,
      F => F.kept && F.loan,
    ),
    line(
      'ask answer',
      F => `Farms here have ${F.amount} not wanted at present. You can have it if it is any use. Please say yes or no.`,
    ),
    line('ask', F => `Can you use ${F.amount}? Not wanted here this year. Would want it back monthly.`),
    line(
      'ask',
      F =>
        `Should have written before but have been busy with the harvest. Could let you have some money if you still want it.`,
      F => F.n.m >= 8 && F.n.m <= 9,
    ),
    line(
      'ask',
      F => `Was told you wanted to borrow money. We have some. ${F.amount}. Let me know.`,
      F => F.n.debt > 5000,
    ),
  ],
  road: [
    mid(
      F => `${F.other} has written about ${F.old}. Same here. Will put ${F.amount} to it.`,
      F => F.other,
    ),
    mid(
      F => `${cap(F.old)} again. No better. Will still pay something.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    line(
      'ask',
      F =>
        `${cap(F.old)} is very bad and the carter wants more for it every winter. If you will make a proper road we will pay something.`,
    ),
    line('ask', F => `Is anything going to be done about ${F.old}? Farms here will put ${F.amount} to it.`),
  ],
  fall: [
    line(
      'ask',
      F =>
        `Corn down again. Cannot keep ${F.hands} on if it goes to ${F.low}. Can the Administration do anything? Would keep them if part of the loss was met.`,
    ),
  ],
  end: [
    line('enclosed', () => 'Terms with this.'),
    line('answer', () => 'Please say yes or no.'),
    line('answer', F => `Let me know by ${F.reply}.`),
  ],
  past: [
    line(
      'past',
      F => `Wrote in ${F.wrote}, no answer.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `You did not want it in ${F.wrote}.`,
      F => F.declined && F.kind === 'idle' && F.n.same,
    ),
    line(
      'past',
      F => `You did not keep to the last agreement.`,
      F => F.broke,
    ),
    line(
      'past',
      F => 'Last loan paid off all right.',
      F => F.kept && F.loan,
    ),
    line(
      'past',
      F => 'Last agreement was all right.',
      F => F.kept,
    ),
  ],
  ahead: [
    line(
      'ask',
      F => `Have corn to sell every month. Would take ${F.fixed} a ton for it and know where we are. Do you want it?`,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `Rates now ${F.rateNow}, were ${F.rateWas}. Can pay it this year. Not sure about next. Can some be taken off?`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'Good harvest here.',
      F => F.n.harvest > 1.06 && (F.n.m >= 8 || F.n.m < 2),
    ),
    once(
      'aside',
      () => 'Bad harvest.',
      F => F.n.harvest < 0.93 && (F.n.m >= 8 || F.n.m < 2),
    ),
    once(
      'aside',
      () => 'Thresher goes well.',
      F => F.did.engine,
    ),
    once(
      'aside',
      F => `Draining done at ${F.drained}.`,
      F => F.drained,
    ),
  ],
};

const CRAKE = {
  // small, and not used to asking
  by: 'Eli Crake',
  for: 'for the Stennet farms',
  open: 'Sirs,',
  close: 'Yours respectfully,',
  minds: 0.5,
  shapes: [[['ask']], [['ask']], [['ask', 'end']], [['ask', 'aside']], [['past', 'ask']], [['past', 'ask']]],
  tale: [],
  fall: [
    mid(
      F => `I wrote in ${F.wrote} about how we are placed, and it is no better.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    mid(
      F =>
        `They say here that you have helped ${F.helped}. I do not know if it was meant for small places like ours, and I said that I would ask.`,
      F => F.helped,
    ),
    line(
      'ask',
      F =>
        `I am asked by the others to write to you, as we do not know how we shall go on. There are only ${F.hands} of us and the land is poor, and if corn goes any lower the most of us must leave. We thought the Administration might be able to help us through the bad months, and we would give something back when there was a good one.`,
    ),
    line(
      'ask',
      F =>
        `We have made nothing for some time, and some of the others have been asking about work at the pit. I do not want to go, and I think we could manage if part of the loss was met.`,
      F => F.n.profit < 2,
    ),
  ],
  idle: [
    mid(
      F => `We asked in ${F.wrote} if you could use a little money of ours. We have it still.`,
      F => (F.lapsed || F.declined) && F.n.same,
    ),
    line(
      'ask',
      F =>
        `We have a little money this year, which has not happened before that I know of, and the others thought it might be lent to you. It is only ${F.amount}. We could not spare it for good.`,
    ),
  ],
  past: [
    line(
      'past',
      F => `We wrote to you in ${F.wrote} and have not heard.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `We know you could not do it in ${F.wrote}.`,
      F => F.declined && F.n.same,
    ),
    line(
      'past',
      F => `We had relied on the last agreement and it was hard on us when it stopped.`,
      F => F.broke,
    ),
    line(
      'past',
      F => 'We were very glad of the last agreement.',
      F => F.kept,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `We should be glad if you would take some of our corn every month, at a price that was settled, as we never know what we shall get for it. ${F.fixed} a ton would be enough for us.`,
    ),
  ],
  rates: [
    line(
      'ask',
      F =>
        `The rates have gone up to ${F.rateNow} and we are only ${F.hands} here. We have paid so far. I do not know that we can another year without selling a horse, and we ask if you could let us off some of it.`,
    ),
  ],
  aside: [
    once(
      'aside',
      () => 'They have given up the boring at the pit, as I expect you know.',
      F => F.pitDry,
    ),
  ],
  end: [line('enclosed', () => 'We have put the terms on a separate paper. I hope they are in the right form.')],
};

// Anybody who comes to own something here and has no voice of their own yet, and what the others say when they haven't
// a phrase for it
const WE = { I: 'we', me: 'us', my: 'our' },
  ONE = { I: 'I', me: 'me', my: 'my' },
  v = F => (F.several ? WE : ONE);
const ANYBODY = {
  open: 'Dear Sirs,',
  close: 'Yours truly,',
  minds: 0.4,
  shapes: [[['ask']], [['tale', 'ask']], [['past', 'ask']]],
  tale: [],
  fall: [
    line(
      'ask',
      F =>
        `${cap(v(F).I)} do not think ${v(F).I} can keep ${F.hands} hands on if prices go to ${F.low}. About ${F.cut} must go. ${cap(v(F).I)} should be glad if the Administration would take some part of the loss, and it could have some part of the profit.`,
    ),
  ],
  short: [
    line(
      'ask',
      F =>
        `${cap(v(F).I)} have ${F.cash} left and do not see how to go on. If ${v(F).I} could borrow ${F.amount} nobody here need be put off.`,
    ),
  ],
  road: [
    line('ask', F =>
      `${cap(F.old)} ${F.ends} costs ${v(F).me} about ${F.save} a month more in carting than it should. ${cap(v(F).I)} are willing to pay something towards having it made up.`.replace(
        'I are',
        'I am',
      ),
    ),
  ],
  idle: [
    line(
      'ask',
      F => `${cap(v(F).I)} have ${F.amount} which is not wanted at present, and could lend it to the Administration.`,
    ),
  ],
  rates: [
    line('ask', F =>
      `The rates have gone from ${F.rateWas} to ${F.rateNow} in the pound. ${cap(v(F).I)} can pay them at present, but ${v(F).I} are not sure that the works could carry them in a bad year without selling some of the plant. ${cap(v(F).I)} ask for part of it to be taken off.`.replace(
        ' I are',
        ' I am',
      ),
    ),
  ],
  plots: [
    line(
      'ask',
      F =>
        `There are no houses to be had in ${F.at} for more hands. ${cap(v(F).I)} would build some if ${v(F).I} could have the ground at less than the usual price.`,
    ),
  ],
  works: [
    line(
      'ask',
      F =>
        `${cap(v(F).I)} should like to buy ${F.works} from the Administration, as it stands. ${cap(v(F).I)} would give ${F.amount}.`,
    ),
  ],
  ahead: [
    line(
      'ask',
      F =>
        `${cap(v(F).I)} should like to be sure of the price of ${v(F).my} ${F.good}. Would the Administration take some of ${many(F.n.good) ? 'them' : 'it'} every month at ${F.fixed} a ton?`,
    ),
  ],
  end: [],
  past: [
    line(
      'past',
      F => `${cap(v(F).I)} wrote in ${F.wrote} and have had no answer.`,
      F => F.lapsed,
    ),
    line(
      'past',
      F => `You did not keep to ${v(F).my} last agreement.`,
      F => F.broke,
    ),
  ],
};

// Somebody new to the game: a foreman who has opened a works again. Three plain manners, by temper, and a first name
// from the region's seed
const FOREMEN = [
  {
    // sharp or restless: says it and stops
    how: 'short',
    open: 'Sirs,',
    close: '',
    minds: 0.3,
    shapes: [[['ask']], [['tale', 'ask']], [['ask', 'end']], [['past', 'ask']]],
    tale: [
      once(
        'began',
        F => 'I was foreman here before I had it, and I know what it can do.',
        F => F.kind !== 'road',
      ),
    ],
    end: [line('enclosed', () => 'The terms are on the other sheet.')],
    past: [
      line(
        'past',
        F => `I wrote in ${F.wrote} about ${F.matter}. I should like an answer to this one.`,
        F => F.lapsed,
      ),
      line(
        'past',
        F => 'You did not keep to the last agreement.',
        F => F.broke,
      ),
      line(
        'past',
        F => 'The last agreement was kept.',
        F => F.kept,
      ),
    ],
    fall: [
      line(
        'ask',
        F =>
          `If ${F.goods} ${F.goodsGo} to ${F.low} I shall have to put off about ${F.cut}, and there are only ${F.hands}. I want to know if you will stand part of the loss.`,
      ),
      line(
        'ask',
        F =>
          `I am not making enough to be sure of keeping ${F.hands} hands. Will you share the loss with me? You can share the profit as well.`,
      ),
    ],
    short: [line('ask', F => `I want to borrow ${F.amount}. There is ${F.cash} left and it will not last.`)],
    road: [
      line(
        'ask',
        F =>
          `I am paying about ${F.save} a month too much for carting, on account of ${F.old} ${F.ends}. I will put ${F.amount} to it if you will make it up.`,
      ),
    ],
    idle: [line('ask', F => `I have ${F.amount} that I do not want at present. You can borrow it.`)],
    rates: [
      line(
        'ask',
        F =>
          `The rates were ${F.rateWas} and are ${F.rateNow}. I can pay them now. In a bad year I might have to sell a machine to do it. I want something taken off.`,
      ),
    ],
    plots: [
      line(
        'ask',
        F =>
          `I cannot get hands because there is nowhere in ${F.at} for them to live. I will build if you will let me have the ground cheap.`,
      ),
    ],
    works: [line('ask', F => `I hear that you have ${F.works}. I would give ${F.amount} for it.`)],
    ahead: [line('ask', F => `I want to sell ahead while I can. Will you buy at ${F.fixed} a ton?`)],
  },
  {
    // careful: has worked it out, and is not used to asking
    how: 'plain',
    open: 'Gentlemen,',
    close: 'Yours respectfully,',
    minds: 0.4,
    shapes: [[['ask']], [['tale', 'ask']], [['ask', 'end']], [['past', 'ask']]],
    tale: [
      once(
        'began',
        F => 'I have had the works only a short time, and most of what I had went into it.',
        F => ['fall', 'short'].includes(F.kind),
      ),
    ],
    end: [line('enclosed', () => 'I enclose the terms, and hope that they are in order.')],
    past: [
      line(
        'past',
        F => `I wrote to you in ${F.wrote} about ${F.matter} and am still without a reply.`,
        F => F.lapsed,
      ),
      line(
        'past',
        F => 'I was put to some difficulty when the last agreement was not kept.',
        F => F.broke,
      ),
      line(
        'past',
        F => 'I have to thank you for keeping to the last agreement.',
        F => F.kept,
      ),
    ],
    fall: [
      line(
        'ask',
        F =>
          `I have gone over the figures several times, and with ${F.goods} at ${F.low} I could not keep ${F.hands} on. It would mean giving notice to about ${F.cut}. I do not know whether the Administration ever helps in such a case, but I thought it right to ask.`,
      ),
      line(
        'ask',
        F =>
          `I worked with some of the hands here before I had the place, and I should not like to put them off. If prices go lower I shall have no choice as to about ${F.cut} of them, unless some help can be had with the loss.`,
      ),
    ],
    short: [
      line(
        'ask',
        F =>
          `I find that I shall not have enough to go on with. I have ${F.cash} and the wages have to be met. If the Administration would lend me ${F.amount} I believe that I could get through and pay it back.`,
      ),
    ],
    road: [
      line(
        'ask',
        F =>
          `I have kept an account of the carting, and ${F.old} ${F.ends} costs me about ${F.save} a month more than it need. I could give something towards a better one, though not a great deal.`,
      ),
    ],
    idle: [
      line(
        'ask',
        F =>
          `The works has done better than I expected, and I have ${F.amount} put by which I shall not want for some time. I should be glad to know whether the Administration could use it.`,
      ),
    ],
    rates: [
      line(
        'ask',
        F =>
          `The rates have risen from ${F.rateWas} to ${F.rateNow}, which I had not allowed for. I have paid them, but if trade was bad I should have to part with some of the plant. I ask whether a part could be taken off.`,
      ),
    ],
    plots: [
      line(
        'ask',
        F =>
          `I have been asked for work by people who cannot find a house in ${F.at}. I would build for them if the ground could be had for less than is usual.`,
      ),
    ],
    works: [
      line(
        'ask',
        F =>
          `I have been over ${F.works} from the outside, and think that I could make something of it. I could give ${F.amount}, if the Administration thinks of selling.`,
      ),
    ],
    ahead: [
      line(
        'ask',
        F =>
          `Prices are better than I am used to and I should feel safer if some of the ${F.goods} ${F.n.good && many(F.n.good) ? 'were' : 'was'} sold beforehand. Would ${F.fixed} a ton suit the Administration?`,
      ),
    ],
  },
  {
    // open-handed, or tied to the place: writes as he would talk to a neighbour
    how: 'plain',
    open: 'Dear Sirs,',
    close: 'Yours truly,',
    minds: 0.4,
    shapes: [[['ask']], [['tale', 'ask']], [['ask', 'end']], [['past', 'ask']]],
    tale: [
      once(
        'began',
        F => 'You will know that we got the works going again after it had stood shut.',
        F => ['fall', 'short', 'plots'].includes(F.kind),
      ),
    ],
    end: [line('enclosed', () => 'I have put down on the other sheet what I had in mind.')],
    past: [
      line(
        'past',
        F => `I wrote about ${F.matter} in ${F.wrote} and expect it was overlooked.`,
        F => F.lapsed,
      ),
      line(
        'past',
        F => 'The last agreement fell through, but I am willing to try again.',
        F => F.broke,
      ),
      line(
        'past',
        F => 'We got on well with the last agreement.',
        F => F.kept,
      ),
    ],
    fall: [
      line(
        'ask',
        F =>
          `We are doing the best we can here, but if ${F.goods} ${F.goodsGo} much more there will not be work for all of us, and about ${F.cut} will have to go out of ${F.hands}, and I was wondering if the Administration would help us with the loss until it mends.`,
      ),
      line(
        'ask',
        F =>
          `I do not like to think of putting anybody off, as they have worked well for me, but I cannot pay ${F.hands} if there is nothing coming in. Could you bear some of the loss for a time?`,
      ),
    ],
    short: [
      line(
        'ask',
        F =>
          `We have nearly come to the end of the money and there is only ${F.cash} left. If you could lend us ${F.amount} we should be able to go on, and nobody would be put off.`,
      ),
    ],
    road: [
      line(
        'ask',
        F =>
          `Everybody here complains of ${F.old} ${F.ends}, and it costs us about ${F.save} a month. If it is ever going to be made up I would give what I can towards it.`,
      ),
    ],
    idle: [
      line(
        'ask',
        F =>
          `We have had a good year, and there is ${F.amount} that I should like to see used in the district. You are welcome to the loan of it.`,
      ),
    ],
    rates: [
      line(
        'ask',
        F =>
          `The rates have gone up from ${F.rateWas} to ${F.rateNow} and it is a good deal for a small works. We can manage it this year. If there was a bad one I think that some of the machines would have to go. Could you let us off a part?`,
      ),
    ],
    plots: [
      line(
        'ask',
        F =>
          `There are people who would come and work here if they had anywhere to live. I would put up a house or two if you could let us have the ground for a little less.`,
      ),
    ],
    works: [line('ask', F => `I was talking to somebody about ${F.works}. I would give ${F.amount} for it.`)],
    ahead: [
      line(
        'ask',
        F =>
          `We are getting a good price just now and it would be a comfort to know that some of it would last. If you would take a part every month at ${F.fixed} a ton I should be satisfied.`,
      ),
    ],
  },
];
const FIRST = ['Jas.', 'Saml.', 'A. E.', 'Wm.', 'Fredk.', 'T. H.', 'Jos.', 'E.', 'Robt.', 'W. J.'];
// Whose manner somebody writes in: their own, a foreman's, or anybody's
export function manner(w, id) {
  const p = w.parties[id];
  if (CAST[id] || p?.kind !== 'person') return CAST[id] || ANYBODY;
  const T = temper(w, id),
    c =
      FOREMEN[
        Math.max(T.grasping, T.restless) > Math.max(T.careful, T.generous, T.rooted)
          ? 0
          : T.careful > Math.max(T.generous, T.rooted)
            ? 1
            : 2
      ];
  return { ...c, by: `${FIRST[Math.floor(hash(w.seed, id, 'first name') * FIRST.length)]} ${p.name}` };
}

// The first word on a matter. What a real one did: "We shall be glad to know whether you can undertake insurance of
// champagne." One request, and the name
const FIRSTS = {
  pallister: {
    fall: [
      first(() => 'I enclose terms for keeping the hands on at the mill.'),
      first(
        () =>
          'I want to know whether the Administration will take a part of any loss at the mill. The terms are enclosed.',
      ),
    ],
    idle: [
      first(F => `Do you want to borrow any money? I have ${F.amount}.`),
      first(F => `I enclose terms for a loan of ${F.amount}.`),
    ],
    road: [
      first(F => `I want ${F.old} ${F.ends} made up. What I will pay is on the other sheet.`),
      first(F => `Is anything to be done about ${F.old}? I will put ${F.amount} to it.`),
    ],
    short: [first(F => `I want to borrow ${F.amount} for the mill. The terms are enclosed.`)],
    rates: [first(() => 'I write about the rates on the mill. I want part of them taken off.')],
    plots: [first(F => `I want ground for houses in ${F.at}. My terms are enclosed.`)],
    ahead: [first(() => 'I have cloth to sell, to be delivered monthly. The terms are enclosed.')],
    works: [first(F => `Is ${F.works} for sale? I will give ${F.amount}.`)],
  },
  broome: {
    fall: [
      first(() => 'I am directed by the owners to forward the enclosed terms with regard to the hands at the pit.'),
      first(
        () =>
          'The owners wish to know whether the Administration would consider an arrangement with regard to the hands at the pit.\nThe terms proposed are enclosed.',
      ),
    ],
    road: [
      first(F => `I am directed to inquire whether it is intended to do anything to ${F.old} ${F.ends}.`),
      first(
        F => `I forward herewith the terms on which the owners would contribute to the cost of making up ${F.old}.`,
      ),
    ],
    short: [
      first(
        F =>
          `Application is hereby made, on behalf of the owners, for a loan of ${F.amount} for the purposes of the pit. The terms proposed are enclosed.`,
      ),
    ],
    rates: [first(() => 'I am directed to apply for a reduction of the rates upon the pit.')],
    plots: [
      first(
        F =>
          `The owners desire to obtain ground in ${F.at} for the erection of houses. The terms proposed are enclosed.`,
      ),
    ],
    ahead: [
      first(
        () =>
          'I am directed to inquire whether the Administration would purchase coal from the pit under agreement. A form is enclosed.',
      ),
    ],
    works: [first(F => `I am directed to inquire whether ${F.works} is for sale.`)],
  },
  ockenden: {
    fall: [
      first(() => 'I want to see somebody about the foundry. I have put down what I want on the other sheet.'),
      first(
        F => `Does the Administration mean to do anything for the works here? I have ${F.hands} hands at the foundry.`,
      ),
      first(
        F =>
          `I am writing about the hands at the foundry, of whom there are ${F.hands}. The terms are on the other sheet.`,
      ),
      first(F => `I cannot go on keeping ${F.hands} hands by myself. What I want is on the other sheet.`),
    ],
    idle: [first(F => `I have ${F.amount} to lend. The terms are on the other sheet.`)],
    road: [
      first(F => `Who is responsible for ${F.old}? I have written out what I am willing to pay, and it is with this.`),
      first(F => `I want something done about ${F.old} ${F.ends}, and I will pay ${F.amount}.`),
    ],
    short: [
      first(F => `I have to borrow ${F.amount} and I am asking the Administration for it. The terms are with this.`),
    ],
    rates: [first(() => 'The rates on the foundry are too high and I want part of them taken off.')],
    plots: [first(F => `I want ground for houses in ${F.at}. The terms are with this.`)],
    ahead: [first(() => 'I want to sell castings ahead. The price is on the other sheet.')],
    works: [first(F => `Will you sell ${F.works}? I have put down what I will give.`)],
  },
  tolley: {
    fall: [
      first(
        () =>
          'Could you spare me half an hour about the brewery? I have put down on the other sheet what I had in mind.',
      ),
      first(() => 'I should like to talk to somebody about the brewery, and will come in any day you like to name.'),
    ],
    road: [
      first(F => `Can you tell me whether anything is to be done about ${F.old}? I should be glad to help with it.`),
      first(F => `I enclose a proposal about ${F.old} ${F.ends}, which I hope you will look at.`),
    ],
    idle: [first(F => `Would ${F.amount} be of any use to the Administration? I have it by me at present.`)],
    short: [
      first(
        () => 'I am sorry to say that I have to ask for a loan. I have put down the particulars on the other sheet.',
      ),
    ],
    rates: [first(() => 'Could anything be taken off the rates of the brewery for a time?')],
    plots: [first(F => `Is there any ground to be had in ${F.at}? I want it for houses for my people.`)],
    ahead: [first(() => 'I enclose terms for a regular supply of beer, if the Administration cares to have it.')],
    works: [first(F => `I hear that you might sell ${F.works}. I have put down on the other sheet what I could give.`)],
  },
  lorrimer: {
    road: [
      first(
        F =>
          `I should be glad to know whether ${F.old} is likely to be made up. I have put down what I could pay towards it.`,
      ),
      first(F => `Can you tell me what it would cost to make up ${F.old}? I could pay ${F.amount}.`),
    ],
    fall: [
      first(
        () =>
          'I wish to ask whether the Administration would bear part of the loss at the kiln, if there is one. I enclose the terms.',
      ),
    ],
    idle: [first(F => `I have ${F.amount} which I could lend for a time. I enclose the terms.`)],
    short: [first(F => `I have to ask for a loan of ${F.amount} for the kiln. I enclose the terms I could manage.`)],
    rates: [first(() => 'I beg to ask for something off the rates on the kiln.')],
    plots: [first(F => `I wish to apply for some ground in ${F.at} to build on. I enclose the terms.`)],
    ahead: [first(() => 'Can you do with any bricks? I enclose the price and the quantity.')],
    works: [first(F => `I should like to know whether ${F.works} is to be sold. I could give ${F.amount}.`)],
  },
  averill: {
    idle: [
      first(F => `I am prepared to lend ${F.amount} to the Administration. The terms are enclosed.`),
      first(() => 'I shall be obliged if you will inform me whether the Administration is borrowing at present.'),
    ],
    works: [first(F => `I wish to be informed whether ${F.works} is for sale.`)],
  },
  landlords: {
    idle: [
      first(
        F =>
          `I am instructed to offer to the Administration a loan of ${F.amount}, upon the terms of the draft which I enclose.`,
      ),
      first(
        () =>
          'Would you kindly inform me whether the Administration is at present open to receive proposals for a loan.',
      ),
    ],
    works: [first(F => `I enclose an offer by one of my clients for ${F.works}.`)],
  },
  'cray-farms': {
    idle: [
      first(
        () =>
          'We have some money here to lend, and I was asked to write and find out if you wanted any, and what we thought of is on the other sheet.',
      ),
    ],
    road: [
      first(
        F =>
          `I was asked to find out if anything is going to be done about ${F.old}, and we have put down what we could give.`,
      ),
    ],
    fall: [
      first(
        () =>
          'I have been asked to write to you about the farms here, and we have put down on the other sheet what would help us.',
      ),
    ],
    ahead: [
      first(
        () =>
          'We have corn to sell and wondered if you would take some every month, and the price is on the other sheet.',
      ),
    ],
    rates: [first(() => 'They have asked me to write about the rates and see if we can have something off.')],
  },
  'holm-farms': {
    idle: [
      first(
        F =>
          `Does the Administration take loans from private persons? I am asking for the Holm farms, who have ${F.amount}.`,
        F => !F.n.count,
      ),
      first(F => `I enclose terms for a loan of ${F.amount} from the Holm farms.`),
    ],
    road: [
      first(
        F =>
          `Please tell me whether ${F.old} is to be made up, and when. What the farms will pay is on the other sheet.`,
      ),
    ],
    fall: [first(() => 'I enclose the terms on which the Holm farms could keep everybody on.')],
    ahead: [first(() => 'The farms have some corn to sell. I enclose the price and the quantity.')],
    rates: [first(() => 'I wish to apply for a reduction of the rates on the Holm farms.')],
  },
  'marrable-farms': {
    idle: [
      first(
        () =>
          'I am requested by the members to ask whether the Administration would receive a loan from them. Their terms are enclosed.',
      ),
      first(() => 'I beg to enclose a proposal for a loan, which was approved at our last meeting.'),
    ],
    road: [
      first(
        F =>
          `The members wish to know what is intended with regard to ${F.old} ${F.ends}. I enclose the terms on which they would contribute.`,
      ),
    ],
    fall: [
      first(
        () =>
          'I am requested to ask whether you would receive two or three of the members, with regard to the position of the farms. The terms which they would propose are enclosed.',
      ),
    ],
    ahead: [first(() => 'I am requested by the members to offer you a part of their corn, upon the terms enclosed.')],
    rates: [first(() => 'The members desire to apply for a reduction of the rates, and I undertook to write to you.')],
  },
  'lowmere-farms': {
    road: [
      first(F => `Is there any chance of ${F.old} being made up? We have put down what we could pay.`),
      first(F => `The farms would like somebody to come and look at ${F.old}.`),
    ],
    idle: [first(F => `The farms here have ${F.amount} to lend, if you want it. The terms are on the other sheet.`)],
    fall: [
      first(() => 'We should be glad of some help on the farms here. What we are asking for is on the other sheet.'),
    ],
    ahead: [first(() => 'We have some corn to sell ahead. The price we want is on the other sheet.')],
    rates: [first(() => 'We want to ask for something off the rates.')],
  },
  'gant-farms': {
    idle: [first(() => 'Farms here have money to lend. Terms with this.')],
    road: [first(F => `When will ${F.old} be done? Will pay part.`)],
    fall: [first(() => 'Farms here want help with the loss. Terms with this.')],
    ahead: [first(() => 'Corn for sale. Terms with this.')],
    rates: [first(() => 'Want something off the rates.')],
  },
  'stennet-farms': {
    fall: [first(() => 'We wish to ask if the Administration would help us. We have put it down on a separate paper.')],
    idle: [first(F => `Would you have any use for ${F.amount}? It is from the farms here.`)],
    ahead: [first(() => 'We have a little corn to sell every month and should be glad if you would take it.')],
    rates: [first(() => 'We wish to ask if we could be let off some of the rates.')],
  },
};
const FOREMEN_FIRST = [
  {
    fall: [first(() => 'I want help with the loss here, if there is one. The terms are on the other sheet.')],
    road: [first(F => `Is ${F.old} going to be made up? I will put ${F.amount} to it.`)],
    idle: [first(F => `I have ${F.amount} to lend. The terms are on the other sheet.`)],
  },
  {
    fall: [first(() => 'I should be obliged if you would look at the enclosed terms, which are about the hands here.')],
    road: [
      first(
        F => `I beg to ask whether there is any intention of making up ${F.old}. I could give a little towards it.`,
      ),
    ],
    idle: [
      first(
        F => `I wish to know whether the Administration borrows money from people in the district. I have ${F.amount}.`,
      ),
    ],
  },
  {
    fall: [
      first(
        () =>
          'Would somebody come and see how we are placed here? I have put down on the other sheet what would help us.',
      ),
    ],
    road: [first(F => `Could you let me know if ${F.old} is to be made up? I would help with it.`)],
    idle: [first(F => `You can have the loan of ${F.amount} from me if it is wanted.`)],
  },
];

export const CAST = {
  pallister: PALLISTER,
  broome: BROOME,
  ockenden: OCKENDEN,
  tolley: TOLLEY,
  lorrimer: LORRIMER,
  averill: AVERILL,
  landlords: DACRE,
  'cray-farms': THRELFALL,
  'holm-farms': GARTH,
  'marrable-farms': HEBDEN,
  'lowmere-farms': ASKEW,
  'gant-farms': SYKES,
  'stennet-farms': CRAKE,
};
// after the others, so that phrases already used in a saved game keep their numbers
for (const [T, C] of [
  [FIRSTS, CAST],
  [FOREMEN_FIRST, FOREMEN],
])
  for (const k in T) for (const s in T[k]) C[k][s] = [...(C[k][s] || []), ...T[k][s]];
const LISTS = ['tale', 'end', 'aside', 'past', 'fall', 'road', 'idle', 'short', 'rates', 'plots', 'works', 'ahead'];
// Turns that belong to nobody: if one writer has used one of these within eight months, the next finds something else
// to say
const TURNS = [
    ['enclosed', /'enclosed'/],
    ['neighbour', /F\.other\b/],
    ['helped', /F\.helped/],
    ['offered', /F\.offered/],
    [
      'silence',
      /no (?:answer|reply|acknowledgment)|not (?:been answered|had the courtesy|have had a reply|have a reply|heard|hear)|any reply|without a reply|never heard|overlooked|mislaid|received my letter|was read/,
    ],
    ['refused', /F\.declined/],
    ['other road', /F\.otherRoad/],
    ['shut', /F\.shut\b/],
    ['still have it', /still (?:have|here)|not been (?:otherwise|spent)/],
    ['harvest', /harvest|barley/],
    ['rates', /about the rates|to the rates/],
  ],
  TURN = new Map(),
  LATELY = 8;
for (const [k, c] of [...Object.entries(CAST), ['anybody', ANYBODY], ...FOREMEN.map((c, i) => [`foreman${i}`, c])])
  for (const s of LISTS)
    (c[s] ||= []).forEach((x, i) => {
      x.id = `${k}.${s}.${i}`;
      const t = TURNS.find(([, re]) => re.test(`${x.say} ${x.when || ''} '${x.topic[0]}'`));
      if (t) TURN.set(x.id, (x.turn = t[0]));
    });

// Who signs, and for whom: 'M. Broome, Manager', 'Hannah Garth, for the Holm farms'
export const person = (w, id) => {
  const c = manner(w, id);
  return [c.by || nameOf(w, id), c.for].filter(Boolean).join(', ');
};
// Write the letter. l: the letter as trade/offers.mjs made it, with `say`, the figures behind it that the offer itself
// doesn't hold. Returns { text, open, close, by, used }: paragraphs parted by a line break, how they greet us and take
// their leave, who signs, and the phrases, so that they aren't used again soon.
export function write(w, l, several = false) {
  // never the same letter twice in one game: if it comes out so, it is written again without that phrase
  const old = new Set(w.trade.letters.filter(x => x.to === l.to && x !== l).map(x => x.text)),
    begins = t => t.replace(/^1\. /, '').split(' ').slice(0, 4).join(' '),
    near = new Set(w.trade.letters.filter(x => x !== l && x.t > l.t - LATELY).map(x => begins(x.text))),
    not = new Set();
  let x;
  for (let i = 0; i < 5; i++) {
    const y = compose(w, l, several, not);
    // Every phrase for it has been tried: sooner the same letter again than an empty sheet
    if (!y.text && x) break;
    x = y;
    if (!old.has(x.text) && !(near.has(begins(x.text)) && i < 3)) break;
    for (const id of x.used) if (!/shape/.test(id)) not.add(id);
  }
  return x;
}
function compose(w, l, several, not) {
  const F = facts(w, l),
    c = manner(w, l.to),
    mine = w.trade.letters.filter(x => x.to === l.to && x !== l),
    often = new Map(),
    lately = new Map();
  mine.forEach((x, i) => {
    for (const id of x.used || []) {
      often.set(id, (often.get(id) || 0) + 1);
      lately.set(id, i);
    }
  });
  F.several = several;
  {
    const x =
      l.kind === 'road' &&
      w.trade.letters
        .filter(
          x =>
            x.to !== l.to &&
            x !== l &&
            x.t < l.t &&
            x.t > l.t - 30 &&
            x.kind === 'road' &&
            x.offer.give[0].road === l.offer.give[0].road &&
            CAST[x.to],
        )
        .at(-1);
    F.other = x ? { 'holm-farms': 'Miss Garth' }[x.to] || CAST[x.to].by.split(',')[0].split(' ').at(-1) : '';
  }
  F.averill = w.fields.longfield?.owner === 'averill' && w.fields.longfield.gone == null;
  F.ruin = l.say?.at ? ` if the price goes to ${F.low}` : '';
  const said = new Set(),
    used = [],
    luck = (...k) => hash(w.seed, l.to, ...k);
  // Whatever would be true and they have said least, longest ago. Which of those comes first is the region's own
  const choose = L =>
    L.sort(
      (a, b) =>
        (often.get(a.id) || 0) - (often.get(b.id) || 0) ||
        (lately.get(a.id) ?? -1) - (lately.get(b.id) ?? -1) ||
        luck(a.id) - luck(b.id),
    )[0];
  // in the middle of something, if there is anything to be in the middle of
  const heard = new Set(
      w.trade.letters
        .filter(x => x !== l && x.to !== l.to && x.t > l.t - LATELY)
        .flatMap(x => (x.used || []).map(u => TURN.get(u)).filter(Boolean)),
    ),
    can = x => !not.has(x.id) && !heard.has(x.turn) && (!x.when || x.when(F)) && !(x.once && often.get(x.id)),
    mids = (c[l.kind] || []).filter(x => x.mid && !!x.sore === !!F.broke && !(F.late && !x.sore) && can(x)),
    leans = mids.length && luck('mid', mine.length) < 0.85,
    firsts = leans ? [] : (c[l.kind] || []).filter(x => x.first && !often.get(x.id) && can(x)),
    opens = firsts.length && luck('first', mine.length) < 0.8;
  const say = kind => {
    let L = kind === 'ask' ? (leans ? mids : opens ? firsts : (c[l.kind] || []).filter(x => !x.mid)) : c[kind] || [];
    if (kind === 'ask' && !L.length) L = ANYBODY[l.kind];
    const free = L.filter(x => !x.topic.some(k => said.has(k))),
      x =
        choose(free.filter(can)) ||
        (kind === 'ask' ? choose(free.filter(x => !not.has(x.id) && (!x.when || x.when(F)))) : null);
    if (!x) return '';
    x.topic.forEach(k => said.add(k));
    used.push(x.id);
    return x.say(F);
  };
  // How it stands between us comes up when it has just gone well or badly, and otherwise now and then
  const fresh = F.broke || F.kept || F.late,
    minds = leans ? false : fresh || ((F.lapsed || F.declined) && luck('minds', mine.length) < c.minds);
  const beside = !minds && (c.aside || []).some(can) && luck('beside', mine.length) < 0.45,
    shapes = c.shapes
      .map((s, i) => ({ s, id: `${l.to}.shape.${i}` }))
      .filter(
        x =>
          x.s.flat().includes('past') === !!minds &&
          x.s.flat().includes('aside') === beside &&
          !((leans || opens) && x.s.flat().includes('tale')),
      );
  const { s: shape, id } = shapes.length ? choose(shapes) : { s: c.shapes[0], id: '' };
  if (id) used.push(id);
  const order = [...shape.flat()].sort((a, b) => (b === 'ask') - (a === 'ask') || (b === 'past') - (a === 'past')),
    words = {};
  // the asking comes first in their mind, wherever it stands in the letter
  for (const k of order) (words[k] ||= []).push(say(k));
  const text = shape
    .map(p =>
      p
        .map(k => words[k].shift())
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean);
  return {
    text: (c.numbered ? text.flatMap(p => p.split('\n')).map((p, i) => `${i + 1}. ${p}`) : text).join('\n'),
    by: [c.by, c.for].filter(Boolean).join(', '),
    open: c.open,
    close: c.close,
    used,
    F,
  };
}
// Garside's docket: what a paper comes to, every term of it, in as few words as a clerk needs. The letter needn't carry
// the terms, so this must. It is made from the offer itself and so fits any offer: theirs, ours, or a counter-offer.
//   minute(w, offer, name, { until, otherwise }) -> 'Pallister. Road, Marrable to Gant's End, to be made a gravel road
//   by us within eighteen months. £600 to us on signing. Answer by August.'
export function minute(w, o, name, { until, otherwise = '' } = {}) {
  const runs = [...o.give, ...o.ask].some(p => !['now', 'plots', 'works', 'road', 'lend'].includes(p.k)),
    F = p => f => figure(w, o, p, f, p[f]),
    at = p => w.places[p.place].name,
    term = lasting(o.months),
    lend = (f, to) => `${f('amount')} lent ${to} at ${f('rate')}, repaid monthly over ${term}`,
    plots = (f, p) => `${f('n')} plot${p.n === 1 ? '' : 's'} at ${at(p)}`,
    goods = (f, p) => `${f('tonnes')} of ${GOODNAME(p.good)} a month at ${f('price')} a ${unit(p.good)}`,
    P = [];
  for (const p of o.give) {
    const f = F(p),
      r = p.k === 'road' && w.roads[p.road];
    P.push(
      {
        now: () => `We pay ${f('amount')} on signing`,
        month: () => `We pay ${f('amount')} a month`,
        lend: () => lend(f, 'to them'),
        buy: () => `We buy ${goods(f, p)}, gain or loss ours`,
        supply: () => `We supply ${goods(f, p)}`,
        bear: () => `We bear ${f('share')} of any month's loss`,
        rates: () => `We take ${f('share')} off their rates`,
        road: () =>
          `Road, ${w.places[r.a].name} to ${w.places[r.b].name}, to be ${p.mode === 'road' ? 'made a gravel road' : 'laid with hard stone'} by us within ${f('by')}`,
        plots: () => `We give ${plots(f, p)}`,
        let: () => `We let them have the use of ${plots(f, p)}`,
        works: () => `We sell ${w.firms[p.works].name} as it stands`,
      }[p.k](),
    );
  }
  for (const p of o.ask) {
    const f = F(p);
    P.push(
      {
        now: () => `${f('amount')} to us on signing`,
        month: () => `${f('amount')} a month to us`,
        lend: () => lend(f, 'to us'),
        keep: () => `${cap(f('hands'))} hands kept on`,
        share: () => `${cap(f('share'))} of any month's profit to us`,
        plots: () => `${cap(plots(f, p))} to us`,
        let: () => `The use of ${plots(f, p)} to us`,
      }[p.k](),
    );
  }
  return (
    [
      name,
      ...P,
      ...(runs ? [[...o.give, ...o.ask].some(p => p.k === 'lend') ? 'The rest for the same time' : `For ${term}`] : []),
      ...(otherwise ? [otherwise] : []),
      ...(until != null ? [`Answer by ${MONTHS[date(w, until).month]}`] : []),
    ].join('. ') + '.'
  );
}
// The docket of a letter: the same, and what they say will happen otherwise
export function docket(w, l, name) {
  const F = facts(w, l);
  return minute(w, l.offer, name, {
    until: l.until,
    otherwise:
      l.kind === 'fall'
        ? `Otherwise ${F.n.cut >= F.n.keep ? 'all' : 'about ' + F.cut} go if ${F.goods} ${F.goodsGo} to ${F.low}${F.lowNow && F.low !== F.lowNow + ' Outside' ? ` (now ${F.lowNow})` : ''}`
        : l.kind === 'rates'
          ? `May have to sell ${w.parties[l.to]?.kind === 'farm' ? 'stock' : 'plant'} in a bad year`
          : l.kind === 'plots'
            ? 'They build for their hands'
            : '',
  });
}
// One line for the list of news: who, and what about. subject(w, l) is the line as it stood when the letter came
export const subject = (w, l) => l.brief ?? nameOf(w, l.to);
export function brief(w, l, name) {
  const F = facts(w, l),
    g = w.firms[l.offer.give.find(p => p.k === 'works')?.works],
    works = g && (/ /.test(g.name) ? g.name : `the ${g.name} ${g.way}`);
  return `${name} ${F.verb(['asks', 'ask'])} ${{ fall: 'for help with losses', short: 'for a loan', road: `for ${F.proper} ${F.ends}`, idle: `whether we want to borrow ${F.amount}`, rates: 'for something off the rates', plots: `for ground at ${F.at} to build on`, works: `to buy ${works}`, ahead: `us to buy ${F.good}` }[l.kind]}`;
}
