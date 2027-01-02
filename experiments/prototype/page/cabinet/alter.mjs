// What one can press on the sheet of a project to have it otherwise before it is signed: a tick before each step, to
// leave it out, and the amounts in them, each with the printed scale of our forms under it while it is moved. Nothing
// is
// done until it is signed: the change is an argument of `sign` ({ out, set }, sim/departments/change.mjs), and sheet,
// map
// and bars are made anew from the quote for it.
//   knob(w, r, q)               the amount in a row of steps.mjs: { v, lo, hi, step, show, label, key?, count? }, or
//   null
//   tick(r), amount(r), scale(desk, r)    the html. moving(input, r): the figure in the row follows the hand
//   toggled(R, r, change)       the change with this row left out, or back in. R: all rows, for what goes with it
//   varied(p, r, v, change)     the change with another amount in it
// A change that comes to nothing is null: then it is their project again.
import { quote } from '../../core/door.mjs';
import { G } from '../../core/game.mjs';
import { count, esc, num, pounds } from '../words.mjs';
import { amount as weight } from '../units.mjs';
import { RAISES } from './purse.mjs';

const cap = s => s[0].toUpperCase() + s.slice(1),
  up = (x, s) => Math.ceil(x / s) * s,
  fine = (x, s) => +(Math.round(x / s) * s).toFixed(2);
// From half to half as much again, in steps that can be hit
const about = v => {
  const step = v > 200 ? 10 : v > 40 ? 1 : v > 8 ? 0.5 : 0.1;
  return { step, lo: Math.max(step, fine(v * 0.25, step)), hi: fine(v * 1.5, step) };
};
// was: the same step as it was proposed, so that the scale stays the same while it is moved on it
export function knob(w, { act, args, was, from, many, all }, cost) {
  const [i] = from;
  if (i == null) return null;
  if (RAISES.includes(act)) {
    // No more than anybody would lend, nor much more than it is for
    const least = act === 'bond' ? 2000 : 250,
      room = quote(w, act, args).limits?.room ?? Infinity,
      hi = Math.max(was.amount, up(Math.min(room - 250, Math.max(was.amount, cost) * 1.2), 250));
    return { key: 'amount', v: args.amount, lo: least, hi, step: 50, show: pounds, label: 'To be borrowed' };
  }
  if (act === 'layOut' && args.homes) {
    const hi = Math.max(was.homes, Math.min(36, Math.max(12, Math.round(was.homes * 2.5))));
    return { key: 'homes', v: args.homes, lo: 1, hi, step: 1, show: v => count(v, 'home'), label: 'Room for' };
  }
  if (act === 'build' && args.size) {
    const out = G.trades[args.way]?.makes ?? G.land[args.way]?.gives;
    return out
      ? { key: 'size', v: args.size, ...about(was.size), show: v => `${weight(out, v)} a month`, label: 'To make' }
      : null;
  }
  const [key, r] = Object.entries(G.acts?.[act]?.vary ?? {})[0] ?? [];
  if (key && args[key] != null)
    return {
      ...{ key, v: args[key], lo: r.lo, hi: r.hi, step: r.step ?? 1 },
      ...{ show: v => `${num(v)}${r.what ? ' ' + r.what : ''}`, label: cap(r.what ?? key) },
    };
  // Several alike, on plots that there are: fewer of them
  if (all > 1 && !/^\$/.test(args.plot ?? ''))
    return { count: true, v: many, lo: 1, hi: all, step: 1, show: v => num(v), label: 'How many' };
  return null;
}

const TICK = '<svg viewBox="0 0 22 20"><path d="M2.5 10.5L7.5 16.5 19.5 2.5"/></svg>';
export const tick = (r, text) =>
  r.from.length
    ? `<button type="button" role="checkbox" aria-checked="${!r.out}" class="tickline" data-cab="leave" data-row="${esc(r.id)}" aria-label="${esc(text)}" title="${r.out ? 'Put it back' : 'Leave it out'}"><i class="tickbox">${r.out ? '' : TICK}</i></button>`
    : '<i class="tickbox none" aria-hidden="true"></i>';
export const amount = (r, open) =>
  `<button type="button" class="link" data-cab="vary" data-row="${esc(r.id)}" aria-expanded="${open}" title="Change it">${esc(r.sum)}</button>`;
export function scale(desk, r) {
  const k = r.knob,
    attrs = `data-vary="${esc(r.id)}" data-keep="vary.${esc(r.id)}"`;
  return desk.sheets
    ? `<div class="vary">${desk.sheets.quantity({ ...k, id: `vary.${r.id}`, attrs })}</div>`
    : `<div class="vary"><label class="slide"><span>${esc(k.label)}</span><output>${esc(k.show(k.v))}</output><input type="range" ${attrs} min="${k.lo}" max="${k.hi}" step="${k.step}" value="${k.v}"></label></div>`;
}

export const moving = (i, r) => {
  const b = document.querySelector(`.steps [data-cab=vary][data-row="${i.dataset.vary}"]`);
  if (b && r?.knob) b.textContent = r.knob.show(+i.value);
};

// ---- The change itself: plain data, as it goes through the door and into the list
const tidy = (out, set) => {
  const O = [...new Set(out)].sort((a, b) => a - b),
    S = Object.fromEntries(Object.entries(set).filter(([, a]) => Object.keys(a).length));
  return O.length || Object.keys(S).length
    ? { ...(O.length ? { out: O } : {}), ...(Object.keys(S).length ? { set: S } : {}) }
    : null;
};
export function toggled(R, r, change) {
  const { out = [], set = {} } = change ?? {};
  if (!r.out) return tidy([...out, ...r.from], set);
  // Back in, and with it whatever it can't do without
  const back = new Set();
  for (let q = r; q && !back.has(q.from[0]); q = R.find(o => o.from.includes(q.with))) q.from.forEach(i => back.add(i));
  return tidy(
    out.filter(i => !back.has(i)),
    set,
  );
}
export function varied(p, r, v, change) {
  const { out = [], set = {} } = change ?? {},
    { key, count } = r.knob;
  if (count) return tidy([...out.filter(i => !r.from.includes(i)), ...r.from.slice(v)], set);
  const [i] = r.from,
    { [key]: _, ...others } = set[i] ?? {},
    was = p.args.steps[i].args[key];
  return tidy(
    // Whoever says how much of it they want, wants it
    out.filter(j => j !== i),
    { ...set, [i]: Math.abs(v - was) < 1e-9 ? others : { ...others, [key]: v } },
  );
}
