// A quick look at one region's books.   node experiments/prototype/sim/look.mjs [seed] [months] [fake] [news]
//   fake: the stand-in region on a plain grid instead of the real one.  news: print everything that was in the news.
import { fake } from '../fake.mjs';
import { load } from '../world/make.mjs';
import * as R from '../record.mjs';
import { start, month, allMoney } from './index.mjs';
const args = process.argv.slice(2),
  [seed, n] = [+(args[0] || 1), +(args[1] || 120)],
  w = start(args.includes('fake') ? fake(seed) : await load(seed));
let ms = 0;
console.log('before the first day', w.econ.opened, 'rates', w.econ.rates, 'budget', JSON.stringify(w.econ.budget));
for (let i = 0; i < n; i++) {
  const a = performance.now();
  month(w);
  ms += performance.now() - a;
  const h = w.econ.history.at(-1);
  if (i % 12 === 0 || i === n - 1)
    console.log(
      String(h.t).padStart(3),
      'people',
      h.people,
      'homes',
      h.homes,
      'work',
      Math.round((100 * h.jobs) / h.want) + '%',
      'wage',
      h.wage,
      'bank',
      h.bank,
      'cash',
      h.cash,
      'debt',
      h.debt,
      '|',
      Object.entries(h.firms)
        .map(([k, v]) => k.slice(0, 6) + ' ' + v)
        .join(' '),
      '|',
      Object.entries(h.places)
        .map(([k, p]) => `${k.slice(0, 4)} ${p.people}/${p.homes} e${p.empty} i${p.idle} o${p.open} r${p.rent}`)
        .join('  '),
    );
}
console.log(
  'ms a month',
  (ms / n).toFixed(2),
  'money sums to',
  allMoney(w).toFixed(6),
  'record',
  R.check(w).length ? R.check(w).slice(0, 3) : 'sound',
  'log',
  w.log.length,
);
for (const f of Object.values(w.firms))
  console.log(
    f.id.padEnd(15),
    f.open ? 'open' : 'SHUT',
    f.local ? 'local' : 'Outside',
    'pay',
    f.pay.toFixed(2),
    'plan',
    f.plan.toFixed(2),
    'debt',
    Math.round(f.debt),
    JSON.stringify(f.books[0]),
    JSON.stringify(f.books.at(-1)),
  );
console.log((args.includes('news') ? w.econ.news : w.econ.news.slice(-40)).map(x => `${x.t} ${x.text}`).join('\n'));
