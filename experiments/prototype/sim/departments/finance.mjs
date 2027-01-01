// Finance: loans, rates and dues.
//   wouldRaise(w, { key, cost, brings, after, worth, amount, months }) -> { ok, why, rate?, months? }
//     Another department has a project that needs a loan. Would the head of Finance put their name to it? They judge
//     the
//     whole project again, by their own lights. Nothing is borrowed: the loan is a step of the project (act `borrow`),
//     and is taken when the project is. why: from judge.mjs, or what the lenders say ('lenders', says)
// Not written yet otherwise: it decides nothing.
import { plain } from './heads.mjs';
import { department, handed } from './index.mjs';

export function wouldRaise(w, { amount, months = 240, ...project }) {
  const me = handed(w, 'finance'),
    q = me.quote('borrow', { amount, months });
  if (!q.ok) return { ok: false, why: 'lenders', says: q.why };
  const { ok, why } = me.sound({ ...project, loan: { amount, months, rate: q.rate } });
  return { ok, why, rate: q.rate, months };
}

department('finance', {
  name: 'Finance',
  clerks: 2.2,
  set: 'ask',
  sets: { repay: 'run' },
  first: w => plain(w, 'finance'),
  decide() {},
});
