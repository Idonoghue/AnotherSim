// English, as they wrote it in 1904. The names, the ways of writing numbers and the voices are today's, from page/ and
// trade/letters.mjs. The sentences are those of the acts and events that have been brought over so far.
import GOODS from '../goods.mjs';
import { name as goodName } from '../../../trade/goods.mjs';
import { CAST } from '../../../trade/letters.mjs';
import PAPER from '../paper/index.mjs';
import * as U from '../../../page/units.mjs';
import * as W from '../../../page/words.mjs';
const FEW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
  few = n => FEW[n] || String(n),
  many = (n, one) => `${few(n)} ${one}${n > 1 ? 's' : ''}`,
  worked = id => id[0].toUpperCase() + id.slice(1); // the name that would be worked out from the id

/** @type {import('../../../contracts').Words} */
export default {
  say: {
    'as-it-is': '{text}',
    'borrow.how-much': 'Say how much',
    'borrow.nobody': 'Nobody there lends to us',
    'borrow.behind': '{from:lender} will not lend to anybody who is behind with payments',
    'borrow.too-little': 'The savings bank has {most:pounds} it could lend',
    'borrow.too-much':
      'We take about {income:pounds} a month, and {service:pounds} of it goes on loans. {from:lender} will lend no more[ than {room:pounds} for that time][. We have missed {missed:payments} in five years]',
    'borrow.done':
      '{amount:pounds} from {from:lender} at {rate:percent}, to be paid back over {months:years}[. We have missed {missed:payments} in five years]',
    'harvest.poor': 'The harvest was poor: {harvest:hundred} of a usual one',
    'harvest.good': 'The harvest was good: {harvest:hundred} of a usual one',
    slump: 'Buyers Outside are ordering less. Prices are falling',
    'freeze.no-year': 'Say at which year',
    'freeze.done': 'Nothing new is taken up[ after {year}]. The years go on',
    'let-go.done': 'New things are taken up again, from where they had got to',
    ...PAPER,
  },
  formats: {
    number: W.num,
    few,
    pounds: x => '£' + Math.round(x).toLocaleString('en-GB'),
    money: W.sterling,
    percent: x => U.percent(+x.toFixed(1)),
    hundred: x => `${Math.round(x * 100)} per cent`,
    tons: U.tons,
    acres: U.acres,
    miles: U.miles,
    years: x => `${few(Math.round(x / 12))} year${x < 18 ? '' : 's'}`,
    months: x => many(x, 'month'),
    payments: x => many(x, 'payment'),
    when: x => W.when(x),
    name: (id, name) => name(id),
    lender: id => (id === 'pool' ? 'the savings bank' : 'lenders Outside'),
  },
  // What a letter may name, from trade/facts.mjs: words ready to be written down, or nothing if it isn't so
  facts: (
    'amount at cash coal coal0 cut debt drained dues empty ended ends far fixed good goods hands hands0 heap helped idle is last losses low made ' +
    'matter month off offered old otherRoad owes plots price price0 profit proper rate rateNow rateWas rates reply save shut sold stalls ' +
    'term times tonnes top topMonth vacant was within works wrote year yearly'
  ).split(' '),
  names: Object.fromEntries(
    Object.keys(GOODS)
      .filter(g => goodName(g) !== worked(g))
      .map(g => [`goods/${g}`, goodName(g)]),
  ),
  voices: { ...CAST }, // a copy, for trade/voices.mjs puts those of mods into the table itself
};
