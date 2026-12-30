// The agreement that comes with a letter: numbered clauses, one for each part of the offer, made from the offer itself. page/paper/contract.mjs draws it. What it asks for is in out/contract-parts.md.
//   heading(w, o, { ours }) -> { title, opening }     clause(w, o, side, part) -> [text, { f }, text ...]     brief(w, o, side, part) -> the same, as somebody writes it in by hand
//   term(w, o) -> [text, { f: 'months' }, text]       figure(w, o, part, f, v) -> the figure in its place      closing(w, o, { ours }) -> { witness, theirs: [name, for whom], us: [name, for whom] }
//   manner(w, o, { ours }) -> 'firm' a works' printed form, 'law' a solicitor's sheet, 'plain' a farmer's or a tradesman's own, 'ours' the Administration's form
// The manner changes the words and never the places for figures. No figure stands in the text, and every sentence reads with any figure in its place. A clause says what binds and no more: a line or two of 45 letters.
// Short agreements of the time are like this: "The owner agrees to let on hire to the hirer...", "Each partner may draw out...", "In witness whereof the said parties have hereunto set their hands".
import { nameOf, party } from './books.mjs'; import { low } from './goods.mjs'; import { person } from './letters.mjs';
import { unit } from '../page/units.mjs'; import { firmName } from '../page/words.mjs';
const LAW = new Set(['landlords', 'averill']), WORKS = { 'linen mill': 'Mill', coal: 'Colliery', foundry: 'Foundry', brewery: 'Brewery', brickworks: 'Kiln' }, cap = s => s[0].toUpperCase() + s.slice(1), US = 'the Administration';

export const manner = (w, o, { ours } = {}) => ours ? 'ours' : LAW.has(o.to) ? 'law' : party(w, o.to)?.kind === 'company' ? 'firm' : 'plain';
export { figure } from './terms.mjs';

// ---- Who is meant ----
const works = (w, o) => o.firm && w.firms[o.firm], place = (w, id) => w.places[id].name, isFarm = (w, o) => party(w, o.to)?.kind === 'farm', shops = o => o.to.startsWith('shops:');
const full = (w, o) => { const n = nameOf(w, o.to), f = works(w, o); return o.to === 'broome' ? 'the Owners of Broome Colliery, Stennet' : o.to === 'landlords' ? 'the Private Landlords of the Marrable Country' : isFarm(w, o) || shops(o) ? 'the ' + n : party(w, o.to)?.kind === 'company' ? `Messrs ${n}${f ? `, ${place(w, f.place)}` : ''}` : `Mr ${n}${f ? `, ${place(w, f.place)}` : ''}`; };
const short = (w, o, m) => m === 'firm' ? 'the ' + (WORKS[works(w, o)?.way] || 'Works') : o.to === 'landlords' ? 'the Landlords' : isFarm(w, o) ? 'the Farms' : shops(o) ? 'the Shopkeepers' : m === 'law' || !works(w, o) ? `Mr ${nameOf(w, o.to)}` : party(w, o.to)?.kind === 'company' ? 'the ' + (WORKS[works(w, o)?.way] || 'Works') : `Mr ${nameOf(w, o.to)}`;
const road = (w, p) => { const r = w.roads[p.road]; return `the ${place(w, r.a)} and ${place(w, r.b)} road`; }, several = (w, o) => isFarm(w, o) || shops(o);

// ---- The clauses, in four manners. A: the Administration. B: the other side. I: how the writer of a plain sheet speaks of himself ----
const a = { f: 'amount' }, r = { f: 'rate' }, s = { f: 'share' }, t = { f: 'tonnes' }, c = { f: 'price' }, h = { f: 'hands' }, n = { f: 'n' }, by = { f: 'by' };
const FORM = {
  firm: {
    give: {
      now: x => ['The Administration shall pay ', x.b, ' ', a, ' on signing.'], month: x => ['The Administration shall pay ', x.b, ' ', a, ' in every month.'], lend: x => ['The Administration shall advance ', x.b, ' ', a, ' at ', r, ', repayable in equal parts monthly.'],
      buy: x => ['The Administration shall take ', t, ` of ${x.good} monthly at `, c, ` a ${x.unit}, rise or fall.`], supply: x => ['The Administration shall deliver ', t, ` of ${x.good} monthly at `, c, ` a ${x.unit}, rise or fall.`],
      bear: () => ['The Administration shall bear ', s, ' of any month\'s loss, and may see the books.'], rates: x => ['The Administration shall remit ', s, ` of the rates upon ${x.b}.`],
      road: x => x.hard ? [`The Administration shall lay ${x.road} in hard stone within `, by, '.'] : [`The Administration shall make up ${x.road} within `, by, ' of signing.'],
      plots: x => ['The Administration shall make over ', n, ` of its plots at ${x.at} to ${x.b}.`], let: x => [`The Administration shall lend ${x.b} `, n, ` of its plots at ${x.at} for the term.`], works: x => [`The Administration shall make over ${x.works} as it stands, machines and cash included.`],
    },
    ask: {
      now: x => [`${x.B} shall pay the Administration `, a, ' on signing.'], month: x => [`${x.B} shall pay the Administration `, a, ' in every month.'], lend: x => [`${x.B} shall advance `, a, ' at ', r, ', repayable in equal parts monthly.'],
      share: x => [`${x.B} shall pay `, s, ` of any month's profit${x.books}.`], keep: x => [`${x.B} shall keep hands at work to the number of `, h, '.'], plots: x => [`${x.B} shall make over `, n, ` of its plots at ${x.at} to the Administration.`], let: x => [`${x.B} shall lend the Administration `, n, ` of its plots at ${x.at} for the term.`],
    },
  },
  law: {
    give: {
      now: x => [`The Administration shall pay to ${x.b} `, a, ' upon the signing hereof.'], month: x => [`The Administration shall pay to ${x.b} `, a, ' in each month.'], lend: x => [`The Administration shall advance to ${x.b} `, a, ' at ', r, ', repayable by monthly instalments.'],
      buy: x => ['The Administration shall purchase ', t, ` of ${x.good} monthly at `, c, ` a ${x.unit}, rise or fall.`], supply: x => ['The Administration shall supply ', t, ` of ${x.good} monthly at `, c, ` a ${x.unit}, rise or fall.`],
      bear: () => ['The Administration shall make good ', s, ' of any month\'s loss, and shall see the books.'], rates: x => ['The Administration shall remit ', s, ` of the rates payable by ${x.b}.`],
      road: x => x.hard ? [`The Administration shall lay ${x.road} in hard stone within `, by, '.'] : [`The Administration shall make up ${x.road} within `, by, ' of signing.'],
      plots: x => [`The Administration shall convey to ${x.b} `, n, ` of its plots at ${x.at}.`], let: x => [`The Administration shall let ${x.b} occupy `, n, ` of its plots at ${x.at} for the term.`], works: x => [`The Administration shall convey ${x.works} as it now stands, with plant and moneys in hand.`],
    },
    ask: {
      now: x => [`${x.B} shall pay to the Administration `, a, ' upon the signing hereof.'], month: x => [`${x.B} shall pay to the Administration `, a, ' in each month.'], lend: x => [`${x.B} shall advance `, a, ' at ', r, ', repayable by monthly instalments.'],
      share: x => [`${x.B} shall pay `, s, ` of any month's profit${x.books}.`], keep: x => [`${x.B} shall maintain hands in employment to the number of `, h, '.'], plots: x => [`${x.B} shall convey to the Administration `, n, ` of ${x.his} plots at ${x.at}.`], let: x => [`${x.B} shall let the Administration occupy `, n, ` of ${x.his} plots at ${x.at} for the term.`],
    },
  },
  plain: {
    give: {
      now: x => [`The Administration will pay ${x.me} `, a, ' on signing.'], month: x => [`The Administration will pay ${x.me} `, a, ' every month.'], lend: x => [`The Administration will lend ${x.me} `, a, ' at ', r, ', to be paid back monthly.'],
      buy: x => ['The Administration will take ', t, ` of ${x.good} a month at `, c, ` a ${x.unit}, up or down.`], supply: x => [`The Administration will let ${x.me} have `, t, ` of ${x.good} a month at `, c, ` a ${x.unit}, up or down.`],
      bear: x => ['The Administration will stand ', s, ` of any month's loss, and can see ${x.my} books.`], rates: x => [`The Administration will take off `, s, ` of ${x.my} rates.`],
      road: x => x.hard ? [`The Administration will lay ${x.road} in hard stone within `, by, '.'] : [`The Administration will make up ${x.road} within `, by, ' of signing.'],
      plots: x => [`The Administration will give ${x.me} `, n, ` of its plots at ${x.at}.`], let: x => [`The Administration will let ${x.me} use `, n, ` of its plots at ${x.at} until the time is up.`], works: x => [`The Administration will hand over ${x.works} as it stands, machines, money and all.`],
    },
    ask: {
      now: x => [`${x.I} will pay the Administration `, a, ' on signing.'], month: x => [`${x.I} will pay the Administration `, a, ' every month.'], lend: x => [`${x.I} will lend the Administration `, a, ' at ', r, ', to be paid back monthly.'],
      share: x => [`${x.I} will give the Administration `, s, ` of any month's profit${x.books}.`], keep: x => [`${x.I} will keep hands on to the number of `, h, '.'], plots: x => [`${x.I} will give the Administration `, n, ` of ${x.my} plots at ${x.at}.`], let: x => [`${x.I} will let the Administration use `, n, ` of ${x.my} plots at ${x.at} until the time is up.`],
    },
  },
  ours: {
    give: {
      now: x => [`The Administration to pay ${x.b} `, a, ' on signing.'], month: x => [`The Administration to pay ${x.b} `, a, ' monthly.'], lend: x => [`The Administration to lend ${x.b} `, a, ' at ', r, ', repayable in equal parts monthly.'],
      buy: x => ['The Administration to buy ', t, ` of ${x.good} monthly at `, c, ` a ${x.unit}, rise or fall.`], supply: x => ['The Administration to supply ', t, ` of ${x.good} monthly at `, c, ` a ${x.unit}, rise or fall.`],
      bear: () => ['The Administration to bear ', s, ' of any month\'s loss, and to see the books.'], rates: x => ['The Administration to remit ', s, ` of the rates due from ${x.b}.`],
      road: x => x.hard ? [`The Administration to lay ${x.road} in hard stone within `, by, '.'] : [`The Administration to make up ${x.road} within `, by, ' of signing.'],
      plots: x => ['The Administration to make over ', n, ` of its plots at ${x.at}.`], let: x => ['The Administration to give the use of ', n, ` of its plots at ${x.at} for the time stated.`], works: x => [`The Administration to make over ${x.works} as it stands, machines and cash included.`],
    },
    ask: {
      now: x => [`${x.B} to pay the Administration `, a, ' on signing.'], month: x => [`${x.B} to pay the Administration `, a, ' monthly.'], lend: x => [`${x.B} to lend the Administration `, a, ' at ', r, ', repayable in equal parts monthly.'],
      share: x => [`${x.B} to pay `, s, ` of any month's profit${x.books}.`], keep: x => [`${x.B} to keep hands at work to the number of `, h, '.'], plots: x => [`${x.B} to make over `, n, ` of ${x.his} plots at ${x.at}.`], let: x => [`${x.B} to give the use of `, n, ` of ${x.his} plots at ${x.at} for the time stated.`],
    },
  },
};
const BOOKS = { firm: ', the books being open', law: ', the books being open', plain: ', and it can see the books', ours: ', the books to be open' }, join = L => L.reduce((o, x) => (typeof x === 'string' && typeof o.at(-1) === 'string' ? o[o.length - 1] += x : o.push(x), o), []);
function terms(w, o, p, m) { const b = short(w, o, m), we = several(w, o); return { b, B: cap(b), his: we || o.to === 'landlords' ? 'their' : m === 'ours' && /^the /.test(b) ? 'its' : 'his', I: we ? 'We' : 'I', me: we ? 'us' : 'me', my: we ? 'our' : 'my', good: p.good && low(p.good), unit: p.good && unit(p.good), at: p.place && place(w, p.place), road: p.road && road(w, p), hard: p.mode === 'metalled', works: p.works && firmName(w.firms[p.works]), books: o.give?.some(q => q.k === 'bear') ? '' : BOOKS[m] }; }
export const clause = (w, o, side, p, opts) => { const m = manner(w, o, opts || { ours: o.ours }); return join(FORM[m][side][p.k](terms(w, o, p, m))); };

// Written in between the lines by whoever adds it: ours in blue pencil, his in his own hand
const HAND = {
  now: x => [`${x} to pay `, a, ' on signing'], month: x => [`${x} to pay `, a, ' a month'], lend: x => [`${x} to lend `, a, ' at ', r], buy: (x, y) => [`${x} to take `, t, ` of ${y.good} at `, c], supply: (x, y) => [`${x} to supply `, t, ` of ${y.good} at `, c], bear: x => [`${x} to bear `, s, ' of any loss'], share: x => [`${x} to pay `, s, ' of any profit'], rates: x => [`${x} to remit `, s, ' of the rates'], keep: x => [`${x} to keep on hands, `, h],
  road: (x, y) => [`${y.road.replace('the ', '')} ${y.hard ? 'in hard stone' : 'made up'} within `, by], plots: (x, y) => [`${x} to give `, n, ` of the plots at ${y.at}`], let: (x, y) => [`${x} to lend `, n, ` of the plots at ${y.at}`], works: (x, y) => [`${y.works} to go with it`],
};
export const brief = (w, o, side, p, opts) => { const m = manner(w, o, opts || { ours: o.ours }), y = terms(w, o, p, m); return HAND[p.k](side === 'give' ? 'Administration' : m === 'plain' ? y.I === 'We' ? 'Farms' : 'Self' : y.B.replace(/^The /, ''), y); };

// How long. A loan by itself lasts until it is paid back, and says so
export function term(w, o, opts) {
  const m = manner(w, o, opts || { ours: o.ours }), M = { f: 'months' }, rest = k => ![...o.give, ...o.ask].some(p => !['now', 'plots', 'works', k].includes(p.k)), road = rest('road'), loan = rest('lend') && [...o.give, ...o.ask].some(p => p.k === 'lend');
  if (road) return { firm: ['This agreement shall end ', M, ' from signing.'], law: ['This agreement shall determine ', M, ' from the signing hereof.'], plain: ['This is to be at an end ', M, ' from signing.'], ours: ['To end ', M, ' from signing.'] }[m]; // the road has its own time, and nothing else is left to run
  return loan ? { firm: ['The loan shall be cleared within ', M, ' of signing.'], law: ['The said loan shall be discharged within ', M, ' of the signing hereof.'], plain: ['The loan to be all paid back in ', M, '.'], ours: ['The loan to be cleared within ', M, ' of signing.'] }[m]
    : { firm: ['This agreement shall hold for ', M, ' from signing.'], law: ['This agreement shall continue in force for ', M, ' from the signing hereof.'], plain: ['This is to hold for ', M, ' from signing.'], ours: ['To hold for ', M, ' from signing.'] }[m];
}
export function heading(w, o, { ours } = {}) {
  const m = manner(w, o, { ours }), who = full(w, o), A = 'the Administration of the Marrable Country';
  return { firm: { title: 'Memorandum of Agreement', opening: `between ${who}, and ${A}, whereby it is agreed as follows:` }, law: { title: 'An Agreement', opening: `made between ${who}, of the one part, and ${A}, of the other part. It is hereby agreed as follows:` },
    plain: { title: 'Terms', opening: `between ${who} and the Administration.` }, ours: { title: 'Form of Agreement', opening: `between ${A} and ${who}. It is agreed:` } }[m];
}
export function closing(w, o, { ours } = {}) {
  const m = manner(w, o, { ours }), [name, ...rest] = person(w, o.to).split(', '), us = ['', 'For the Administration'];
  return { witness: { firm: 'Signed on behalf of the parties.', law: 'In witness whereof the said parties have hereunto set their hands.', plain: several(w, o) ? 'Agreed by us.' : 'Agreed.', ours: 'Signed for both parties.' }[m], theirs: [name, rest.length ? cap(rest.at(-1)) : m === 'plain' || m === 'law' ? '' : `For ${full(w, o).replace(/, .*/, '')}`], us };
}
