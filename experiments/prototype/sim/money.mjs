// Every pound has a payer and a payee. All money in the game moves through pay(); nothing else may touch a cash figure
// after start().
// Accounts: a party id ('administration', 'landlords', 'outside'...), 'firm:<id>' (a works' own money), 'home:<place>'
// (its households), 'shops:<place>', 'carters:<place>', 'pool' (local savings).
// Nobody but Outside can go below nothing: pay() hands over what there is and returns it, so look at what it returns.
import { cos, log } from '../core/sums.mjs';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  sum = a => {
    let s = 0;
    for (const x of a) s += x;
    return s;
  },
  r2 = x => Math.round(x * 100) / 100;

// Chance: the same question in the same month of the same region always gets the same answer.
export function unit(w, ...k) {
  let h = Math.imul(w.seed ^ (w.seed >>> 16), 2654435761) ^ 2166136261;
  h ^= h >>> 13;
  const s = k.join('|') + '|' + w.seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export const bell = (w, ...k) => Math.sqrt(-2 * log(1 - unit(w, ...k, 'a'))) * cos(2 * Math.PI * unit(w, ...k, 'b'));

export function account(w, id) {
  const i = id.indexOf(':'),
    k = i < 0 ? '' : id.slice(0, i),
    n = id.slice(i + 1),
    a =
      k === 'firm'
        ? w.firms[n]
        : k === 'home'
          ? w.econ.at[n]
          : k === 'shops'
            ? w.econ.at[n]?.shops
            : k === 'carters'
              ? w.econ.at[n]?.carters
              : id === 'pool'
                ? w.econ.pool
                : w.parties[id];
  if (!a) throw Error(`no account called ${id}`);
  return a;
}
export const accounts = w => [
  ...Object.keys(w.parties),
  ...Object.keys(w.firms).map(f => 'firm:' + f),
  ...Object.keys(w.econ.at).flatMap(p => ['home:' + p, 'shops:' + p, 'carters:' + p]),
  'pool',
];
// always 0: Outside holds whatever the region doesn't
export const allMoney = w => sum(accounts(w).map(a => account(w, a).cash));
export function pay(w, from, to, amount, what) {
  if (!Number.isFinite(amount)) throw Error(`${from} to ${to} for ${what}: ${amount} is not money`);
  if (amount <= 0 || from === to) return 0;
  const a = account(w, from),
    b = account(w, to);
  if (from !== 'outside') amount = Math.min(amount, Math.max(0, a.cash));
  if (!amount) return 0;
  a.cash -= amount;
  b.cash += amount;
  const k = `${from}>${to}>${what}`;
  w.econ.flows[k] = (w.econ.flows[k] || 0) + amount;
  return amount;
}
export const flows = (w, who) =>
  Object.entries(w.econ.flows)
    .map(([k, amount]) => {
      const [from, to, what] = k.split('>');
      return { from, to, what, amount };
    })
    .filter(f => !who || f.from === who || f.to === who); // what moved since this month began
export const news = (w, text, about = {}) => w.econ.news.push({ t: w.t, text, ...about });
// The same thing happening several times in a month is one line, with every plot and building it is about on it. say(n)
// words it.
export function tell(w, key, say, about = {}) {
  const N = w.econ.news;
  for (let i = N.length - 1; i >= 0 && N[i].t === w.t; i--)
    if (N[i].key === key) {
      const o = N[i];
      o.n++;
      for (const k of ['building', 'plot']) if (about[k]) (o[k + 's'] ||= [o[k]]).push(about[k]);
      o.text = say(o.n);
      return;
    }
  N.push({ t: w.t, text: say(1), key, n: 1, ...about });
}
export const count = n =>
  ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'][n] ||
  String(n);
// An owner from a mod has a colon in their name (cider:hollis), and an account has one as well (home:cray)
export const nameOf = (w, id) =>
  id.includes(':') && w.parties[id]
    ? w.parties[id].name
    : id === 'pool'
      ? 'the savings bank'
      : id.startsWith('firm:')
        ? w.firms[id.slice(5)].name
        : id.includes(':')
          ? `${id.split(':')[0] === 'home' ? 'people' : id.split(':')[0]} in ${w.places[id.split(':')[1]].name}`
          : w.parties[id].name;

// Local savings. pool.owes says whose they are. What nobody here borrows is lent Outside, and called back when somebody
// here does.
export const free = w => {
  const P = w.econ.pool;
  return Math.max(0, P.cash + P.abroad - 0.15 * sum(Object.values(P.owes)));
};
export const put = (w, who, x, what = 'savings put by') => {
  x = pay(w, who, 'pool', x, what);
  w.econ.pool.owes[who] = (w.econ.pool.owes[who] || 0) + x;
  return x;
};
const recall = (w, x) => {
  const P = w.econ.pool;
  if (P.cash < x) P.abroad -= pay(w, 'outside', 'pool', Math.min(P.abroad, x - P.cash), 'savings called back');
};
export const draw = (w, who, x, what = 'savings drawn out') => {
  const P = w.econ.pool;
  x = Math.min(x, P.owes[who] || 0);
  if (x <= 0) return 0;
  recall(w, x);
  x = pay(w, 'pool', who, x, what);
  P.owes[who] -= x;
  return x;
};

// Loans. econ.loans is the truth; a party's or a firm's .debt is copied from it for reading.
export const owed = (w, who) => sum(w.econ.loans.filter(l => l.to === who).map(l => l.left));
export const copyDebts = w => {
  const d = {};
  for (const l of w.econ.loans) d[l.to] = (d[l.to] || 0) + l.left;
  for (const p of Object.values(w.parties)) p.debt = d[p.id] || 0;
  for (const f of Object.values(w.firms)) f.debt = d['firm:' + f.id] || 0;
};
// more: what else is to be written on it. { each: 0, due } is paid back all at once in the month `due`: a bond
export function lend(w, from, to, amount, rate, months, why = 'a loan', more) {
  if (from === 'pool') recall(w, amount);
  amount = pay(w, from, to, amount, why);
  if (!amount) return null;
  const l = { id: 'l' + w.econ.nextLoan++, from, to, left: amount, rate, each: amount / months, since: w.t, late: 0 };
  if (more) Object.assign(l, more);
  w.econ.loans.push(l);
  copyDebts(w);
  return l;
}
export function repayLoan(w, l, amount) {
  const x = pay(w, l.to, l.from, Math.min(amount, l.left), 'loan repaid');
  l.left -= x;
  if (l.left < 0.01) w.econ.loans = w.econ.loans.filter(o => o !== l);
  copyDebts(w);
  return x;
}
export function writeOff(w, l) {
  w.econ.loans = w.econ.loans.filter(o => o !== l);
  if (l.from === 'pool') {
    const P = w.econ.pool,
      all = sum(Object.values(P.owes));
    if (all > 0) for (const k in P.owes) P.owes[k] *= Math.max(0, 1 - l.left / all);
  }
  copyDebts(w);
  return l.left;
} // whoever lent it bears the loss; the savers do if it was the pool's
