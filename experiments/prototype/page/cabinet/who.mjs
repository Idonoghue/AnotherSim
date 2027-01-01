// Who looks after a thing, and how: the small line at the foot of every sheet on which something is done, and the same
// three words wherever a setting is shown. They are pressed where they stand; nobody is ever sent to a list of them.
//   line(desk, acts)        the line for one act, or for a few that go together (the letters). What we have decided
//                           ourselves they leave alone for a year: then it says so, and it can be handed back
//   trio(now, attrs, o)     by hand, ask me, run it: a ring round the one that holds
//   limit(w, act, o)        how much without asking: the figure, and the printed scale to move it on
//   leave(w, acts, set)     through the door
import { act as through } from '../../core/door.mjs';
import { departments, keyOf, office, settingOf } from '../../sim/departments/index.mjs';
import { esc, pounds, when } from '../words.mjs';
import { mark, sums } from './words.mjs';

const YEAR = 12; // as OURS in sim/departments/index.mjs
export const SETS = [
  ['hand', 'By hand'],
  ['ask', 'Ask me'],
  ['run', 'Run it'],
];
export const trio = (now, attrs, label) =>
  `<span class="trio" role="radiogroup" aria-label="${esc(label)}">${SETS.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === now}" tabindex="${k === now || (!now && k === 'hand') ? 0 : -1}" class="choice${k === now ? ' on' : ''}" data-cab="set" data-set="${k}" ${attrs}>${t}</button>`).join('')}</span>`;

// What an act is set to, without an amount: { dept, set, own, upTo }
export function setting(w, act) {
  const { dept, own } = settingOf(w, act),
    d = office(w).of[dept],
    s = d.sets[act] ?? d.set;
  return typeof s === 'string' ? { dept, own, set: s } : { dept, own, set: s.set, upTo: s.upTo };
}
export const together = (w, acts) => {
  const S = acts.map(a => setting(w, a)),
    same = S.every(s => s.set === S[0].set && s.upTo === S[0].upTo);
  return {
    ...S[0],
    own: S.some(s => s.own),
    set: same ? S[0].set : null,
    sets: S.map(s => s.set),
    upTo: same ? S[0].upTo : undefined,
  };
};
export function leave(w, acts, set) {
  let r;
  for (const a of acts) {
    const was = setting(w, a);
    // Run it, and there was a limit: pressing it once more doesn't lift that
    if (set === 'run' && was.set === 'run') continue;
    r = through(w, 'leaveTo', { dept: was.dept, act: a, set });
    if (r?.ok === false) return r;
  }
  return r ?? { ok: true };
}

const tidy = x => {
  const s = x >= 20000 ? 1000 : x >= 4000 ? 500 : x >= 1000 ? 100 : 50;
  return Math.max(s, Math.ceil(x / s) * s);
};
// Where a limit begins that nobody has moved yet: a little above the sum this is about
export const first = near => tidy(Math.max(near * 1.1, 500));
// near: a sum this is about, so that the scale has room for it
export function limit(
  desk,
  act,
  { near = 0, label = 'Without asking, up to', v, attrs = `data-limit="${esc(act)}"` } = {},
) {
  const now = v ?? setting(desk.w, act).upTo,
    hi = tidy(Math.max(2000, near * 2.5, (now ?? 0) * 1.5)),
    step = hi > 10000 ? 250 : hi > 4000 ? 100 : 50,
    o = { key: 'upTo', label, lo: 0, hi, step, v: now ?? first(near), show: pounds };
  return desk.sheets
    ? desk.sheets.quantity({ ...o, id: `limit.${act}`, attrs: `${attrs} data-keep="limit.${esc(act)}"` })
    : `<label class="slide"><span>${label}</span><output>${pounds(o.v)}</output><input type="range" ${attrs} min="0" max="${hi}" step="${step}" value="${o.v}"></label>`;
}

export function line(desk, acts) {
  const w = desk.w,
    L = [acts].flat();
  let S;
  try {
    S = together(w, L);
  } catch {
    return ''; // a game without departments
  }
  const name = departments()[S.dept]?.name;
  if (!name) return '';
  const key = desk.q && desk.q.act === L[0] ? keyOf(L[0], desk.q.args) : L[0],
    since = office(w).ours[key],
    ours =
      since != null && w.t - since < YEAR && S.set !== 'hand'
        ? `<p class="ours">Ours until ${when(since + YEAR)} <button type="button" class="link" data-cab="handback" data-key="${esc(key)}">Hand back</button></p>`
        : '';
  const many = L.length === 1 && sums(L[0]) && S.set === 'run',
    open = desk.cabinet?.limiting === L[0];
  return `<div class="who" data-who="${esc(L.join())}"><div class="whose">${mark(S.dept)}<button type="button" class="link" data-cab="dept" data-dept="${esc(S.dept)}">${esc(name)}</button>${trio(S.set, `data-acts="${esc(L.join())}"`, `${name} looks after this`)}${many ? `<button type="button" class="link upto" data-cab="limit" data-act="${esc(L[0])}" aria-expanded="${open}">${S.upTo == null ? 'any sum' : 'to ' + pounds(S.upTo)}</button>` : ''}</div>${many && open ? limit(desk, L[0], { near: desk.q?.sum || desk.q?.args?.amount || 0 }) : ''}${ours}</div>`;
}
