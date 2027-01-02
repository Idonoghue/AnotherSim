// A project that the player changes before signing it: a step left out, another sum for the loan, more or fewer homes
// in
// new streets. Only what becomes of the steps is here. What the changed project would cost, bring in, and who is
// against
// it then is asked by `sign` in index.mjs, of everybody anew.
//   changed(w, steps, { out, set }) -> { steps, list, same } or { no, list? }
//     out    which steps are left out, by their number: [0, 3]
//     set    other amounts: { 0: { amount: 4000 }, 1: { homes: 18 } }
//     steps  those that are left, with the numbers in them ('$1.0') put right
//     list   all of them, for the page: [{ act, args, from, out?, with? }]. from: which of the steps it was; houses in
//            streets that have been drawn anew stand for those of their kind before. with: it was not left out by the
//            player, but needs that step, and goes with it
//     same   nothing is changed but the money that is raised for it
//   apart(why, names)        takes what other departments say out of a reason: { why, said: [{ dept, why, stand }] }
//   joined(why, said, names) and puts it back
// A step needs another if it stands on a plot that the other lays out, if it is about ground or a works that the other
// buys, or promises a road that the other makes. A mod may say so itself: { act, args, needs: [0] }.
import { drawnAs } from '../acts.mjs';

// How money is raised: sim/acts.mjs, and bonds in finance-acts.mjs
export const RAISES = new Set(['borrow', 'bond']);
export const REF = /^\$(\d+)\.(\d+)$/;
const BUYS = new Set(['buyLand', 'buyWorks']),
  THINGS = ['plot', 'field', 'firm'];

const refOf = s => {
    const m = typeof s.args.plot === 'string' && REF.exec(s.args.plot);
    return m ? [+m[1], +m[2]] : null;
  },
  needs = (s, b) =>
    b !== s &&
    (refOf(s)?.[0] === b.from[0] ||
      !!s.needs?.some(i => b.from.includes(i)) ||
      (BUYS.has(b.act) && THINGS.some(k => b.args[k] != null && b.args[k] === s.args[k])) ||
      (b.act === 'road' && !!s.args.offer?.give?.some(c => c.k === 'road' && c.road === b.args.road)));

// Other homes, other plots: the houses on them are those that the surveyor has drawn there. A kind of which all were
// left out stays out
function redrawn(w, L, s, off) {
  const on = L.filter(q => q.act === 'build' && !q.args.way && refOf(q)?.[0] === s.from[0]),
    plan = on.length ? drawnAs(w, s.args) : null;
  if (!plan) return L;
  const of = kit => on.filter(q => q.args.kit === kit).map(q => q.from[0]),
    fresh = [...plan.plots.entries()]
      .filter(([j, p]) => p.use === 'home' && plan.each[j]?.homes)
      .map(([j]) => ({ act: 'build', args: { plot: `$${s.from[0]}.${j}`, kit: plan.each[j].kit } }))
      .map(q => ({ ...q, from: of(q.args.kit) }))
      .map(q => (q.from.length && q.from.every(i => off.has(i)) ? { ...q, out: true } : q)),
    at = L.indexOf(on[0]);
  return [...L.slice(0, at), ...fresh, ...L.slice(at).filter(q => !on.includes(q))];
}

export function changed(w, steps, { out = [], set = {} } = {}) {
  const off = new Set(out),
    amounts = Object.entries(set ?? {}),
    known = i => Number.isInteger(+i) && !!steps[i];
  if (![...off, ...amounts.map(([i]) => i)].every(known)) return { no: 'There is no such step in it' };
  if (!amounts.every(([, a]) => Object.values(a ?? {}).every(v => Number.isFinite(v) && v > 0)))
    return { no: 'Say how much' };
  let L = steps.map((s, i) => ({
    ...{ act: s.act, args: { ...s.args, ...set[i] }, from: [i] },
    ...(s.needs ? { needs: s.needs } : {}),
    ...(off.has(i) ? { out: true } : {}),
  }));
  for (const s of [...L]) if (s.act === 'layOut' && !s.out && set[s.from[0]]) L = redrawn(w, L, s, off);
  // What needs a step that is left out goes with it, and what needs that in its turn
  for (let more = true; more;) {
    more = false;
    for (const s of L) {
      const b = !s.out && L.find(b => b.out && needs(s, b));
      if (!b) continue;
      Object.assign(s, { out: true, with: b.from[0] });
      more = true;
    }
  }
  const list = L.map(({ needs, ...s }) => s),
    left = L.filter(s => !s.out);
  if (!left.length) return { no: 'Nothing is left of it', list };
  if (left.every(s => RAISES.has(s.act))) return { no: 'Nothing is left of it but the loan', list };
  const now = new Map(left.map((s, n) => [s.from[0], n]));
  return {
    steps: left.map(({ act, args }) => {
      const ref = refOf({ args });
      return { act, args: ref ? { ...args, plot: `$${now.get(ref[0])}.${ref[1]}` } : args };
    }),
    list,
    same: L.every(s => RAISES.has(s.act) || (!s.out && !s.from.some(i => set[i]))),
  };
}

// ---- What others say of it, as it stands in the reason: 'Finance is against it. It would leave us too little in
// hand.'
// names: { finance: 'Finance' }
export function apart(why, names) {
  const said = [];
  for (const [dept, name] of Object.entries(names))
    why = why.replace(
      new RegExp(` ?${name.replace(/[^\w ]/g, '\\$&')} is (against|for) it[:.] (.*?)(?:\\.(?=\\s|$)|$)`),
      (_, stand, s) => {
        said.push({ dept, why: s[0].toUpperCase() + s.slice(1), stand });
        return '';
      },
    );
  return { why, said };
}
export const joined = (why, said, names) =>
  why + said.map(q => ` ${names[q.dept]} is ${q.stand ?? 'against'} it. ${q.why.replace(/\.$/, '')}.`).join('');
