// Abilities and traits: do they say what the rules do?   node sim/departments/traits-check.mjs
// What is named as an effect is held against the rule itself: the rate that lenders ask, how sound work is, what land
// costs, who can be had, how many clerks a Chief of Staff wants, when a loan is opposed. And nothing is changed by it.
import '../../fake.mjs';
import { act, begin, quote } from '../../core/door.mjs';
import '../../kits/index.mjs';
import { load } from '../../world/make.mjs';
import { start } from '../index.mjs';
import { exp } from '../../core/sums.mjs';
import { departments, handed, office } from './index.mjs';
import './all.mjs';
import { lenders } from './finance-terms.mjs';
import { candidates, plain } from './heads.mjs';
import { abilities, does, judged, traits, WORDS } from './traits.mjs';
import { terms } from './works-terms.mjs';

let bad = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
};
const IDS = ['staff', 'finance', 'works', 'planning'],
  w = start(JSON.parse(JSON.stringify(await load(1))));
begin(w);
const D = office(w),
  put = (dept, able, leans = {}, more = {}) => {
    const h = D.of[dept].head;
    h.able[dept] = able;
    h.leans = { daring: 0, public: 0, care: 0, ...leans };
    Object.assign(h, { kin: 0, room: {}, ...more });
    return h;
  },
  text = L => L.map(d => d.text).join(' '),
  digits = s => +(s.match(/\d+/)?.[0] ?? NaN);

// ---- Nothing is changed, and every leaning in every chair says something
{
  const was = JSON.stringify(w);
  let none = 0,
    n = 0;
  for (const dept of IDS)
    for (const k of ['daring', 'public', 'care', 'kin'])
      for (const x of [-0.9, -0.5, -0.3, 0.1, 0.3, 0.5, 0.9]) {
        const h = { ...plain(w, dept), leans: { daring: 0, public: 0, care: 0 }, kin: 0, room: {} };
        if (k === 'kin') h.kin = Math.max(0, x);
        else h.leans[k] = x;
        const T = traits(w, h, dept).filter(t => t.id === k),
          should = Math.abs(k === 'kin' ? h.kin : x) >= 0.25;
        n++;
        if (T.length !== +should || T.some(t => !t.name || !t.does.length || t.does.some(d => !/\.$/.test(d.text))))
          none++;
      }
  for (const dept of IDS) for (const c of candidates(w, dept)) (abilities(w, c), does(w, c, dept), judged(w, c));
  ok('a trait for each leaning that counts, and none for the others', none === 0, `${n} looked at`);
  ok('reading changes nothing', JSON.stringify(w) === was);
}

// ---- The five steps
{
  const h = put('finance', 0.5);
  const at = x => ((h.able.finance = x), abilities(w, h).find(a => a.dept === 'finance').word);
  ok('five steps', [0.1, 0.3, 0.5, 0.7, 0.9].map(at).join() === WORDS.join());
  ok('whoever sits here is known', judged(w, h) === null);
}

// ---- What an able and a poor head do
for (const x of [0.2, 0.5, 0.75, 0.95]) {
  const h = put('finance', x),
    says = does(w, h, 'finance')[0].text,
    adds = lenders(w).headAdds,
    q = { '¼': 0.25, '½': 0.5, '¾': 0.75 },
    m = says.match(/(\d?)([¼½¾]?) per cent (more|less)/),
    said = m ? ((+m[1] || 0) + (q[m[2]] ?? 0)) * (m[3] === 'more' ? 1 : -1) : 0;
  ok(`what lenders ask, at ${x}`, Math.abs(said - adds) <= 0.126, `${says} ${adds.toFixed(2)}`);
}
for (const x of [0.2, 0.5, 0.8]) {
  const h = put('works', x),
    L = does(w, h, 'works'),
    { craft, out } = terms(w),
    says = digits(L[0].text) * (/faster/.test(L[0].text) ? -1 : 1) || 0;
  ok(`how long work lasts, at ${x}`, Math.abs(says - 100 * (1 - 1 / craft)) < 0.6, L[0].text);
  if (out > 0) ok('and what it may cost', digits(L[1].text) === Math.round(100 * (1 / (1 - out) - 1)), L[1].text);
}
{
  const field = Object.values(w.fields).find(f => quote(w, 'buyLand', { field: f.id }).ok)?.id,
    price = x => (put('planning', x), quote(w, 'buyLand', { field }).cost),
    usual = price(0.5),
    less = 1 - price(0.9) / usual,
    said = digits(does(w, put('planning', 0.9), 'planning')[0].text);
  ok('what land costs', Math.abs(100 * less - said) < 1.5, `${(100 * less).toFixed(1)}, ${said}%`);
}
for (const x of [0.1, 0.5, 0.95]) {
  const h = put('staff', x),
    n = candidates(w, 'works').filter(p => p.id.startsWith('c:')).length,
    says = does(w, h, 'staff')[0].text;
  ok(`who is found for a post, at ${x}`, digits(says) === n, says);
}

// ---- What is thought of somebody from outside
{
  const far = x => {
    put('staff', x);
    const L = IDS.flatMap(id => candidates(w, id).map(p => [p, id]));
    let off = 0;
    for (const [p, id] of L)
      off += Math.abs(abilities(w, p).find(a => a.dept === id).step - Math.min(5, Math.floor(p.able[id] * 5) + 1));
    return off / L.length;
  };
  const poor = far(0.1),
    able = far(1);
  ok(
    'an able Chief of Staff judges people rightly, a poor one doesn’t',
    able < 0.01 && poor > 0.2,
    `${able}, ${poor.toFixed(2)}`,
  );
  ok('and it is said whose opinion it is', judged(w, candidates(w, 'works')[0]).by === D.of.staff.head.name);
}

// ---- A few leanings, against the rule
{
  const loan = d => {
    put('finance', 1, { daring: d });
    const me = handed(w, 'finance'),
      B = w.econ.income;
    // the largest part of income that may go on loans before it is 'pinched', with money enough in hand
    const cash = w.parties.administration.cash,
      owed = w.econ.loans;
    w.parties.administration.cash = 1e7;
    w.econ.loans = [];
    let k = 0.05;
    for (; k < 0.9; k += 0.01) {
      const amount = k * B * 1200;
      if (me.sound({ key: 'x', cost: 1, worth: 1e6, loan: { amount, months: 1200, rate: 0 } }).why === 'pinched') break;
    }
    w.parties.administration.cash = cash;
    w.econ.loans = owed;
    return 100 * k;
  };
  for (const d of [-0.5, 0.5]) {
    const at = loan(d),
      said = digits(
        traits(w, D.of.finance.head, 'finance')[0]
          .does.map(q => q.text)
          .find(t => /% of income/.test(t)),
      );
    ok(`when a loan is opposed, leaning ${d}`, Math.abs(at - said) < 2, `${at.toFixed(0)}, ${said}%`);
  }
}
{
  act(w, 'leaveTo', { dept: 'staff', set: 'run' });
  const want = d => {
    const h = put('staff', 1, { daring: d }, { since: w.t - 3 });
    for (const id of IDS) Object.assign(D.of[id], { staff: 100, want: 100 });
    D.of.staff.notes = {};
    const cash = w.parties.administration.cash;
    w.parties.administration.cash = 1e6;
    departments().staff.decide(w, handed(w, 'staff'));
    w.parties.administration.cash = cash;
    return [D.of.finance.want, text(traits(w, h, 'staff')[0]?.does ?? [])];
  };
  const [usual] = want(0),
    [many, says] = want(0.5),
    [few, less] = want(-0.5);
  ok(
    'a daring Chief of Staff hires more',
    many > usual && digits(says) === Math.round(100 * (exp(0.25) - 1)),
    `${usual}, ${many}. ${says}`,
  );
  ok('a thrifty one fewer', few < usual, `${few}. ${less}`);
}
console.log(bad ? `${bad} WRONG` : 'all good');
process.exitCode = bad ? 1 : 0;
