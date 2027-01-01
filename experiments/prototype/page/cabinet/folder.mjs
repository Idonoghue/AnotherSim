// One department: its folder laid open. On the left who heads it, and the record of what it did; on the right its own
// matters (matters.mjs), then how its decisions are made, by groups, with limits, and its directive.
// Only html. index.mjs hears the presses, draw.mjs fills the canvases, drawer.css and furnish.mjs make the paper.
//   file(desk, id, o)       the page. o: { panel, limiting, dismissing, choosing }. panel: what stands in place of the
//                           decisions: 'group:Loans' the acts of one group, 'aim' its directive, 'size' how many
//                           people,
//                           'send:g1' where that gang could go
//   person(desk, id, o, who)   the personnel file of its head, by itself, or of somebody who could be had
//   tabs(now)               the tabs of all folders, and the way back to the drawer
import { count, esc, num, pounds, when } from '../words.mjs';
import { filled, parting } from './chair.mjs';
import { crew } from './crew.mjs';
import { aimOf, choice, corner, directive, standing } from './drawer.mjs';
import { matters } from './matters.mjs';
import { send } from './send.mjs';
import { dossier } from './person.mjs';
import { costs, departments, office } from './read.mjs';
import { called, goes, groups, mark, short, sums, told } from './words.mjs';
import { limit, setting, together } from './who.mjs';

const px = v => `${Math.round(v * 10) / 10}px`,
  chief = () => departments().staff?.name ?? 'Chief of Staff';

// How large it lies there: { f, x, y, w, h } in px of the room above the desk
export function laid() {
  const W = innerWidth,
    H = Math.round(
      innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk') || 90),
    ),
    f = Math.min(15.4 * (H / 628) ** 0.8, (15.4 * W) / 1280),
    w = Math.min(W - 2.6 * f, H * 1.98),
    y = 2.75 * f;
  return { W, H, f, w, x: (W - w) / 2, y, h: H - y - 0.7 * f };
}

export function tabs(now) {
  const L = Object.entries(departments()),
    full = L.length < 6,
    one = (id, t, attrs, on) =>
      `<button type="button" class="tab5${on ? ' on' : ''}" data-paper="tab:${esc(id)}.${on ? 'on' : 'off'}" ${attrs} title="${esc(t)}" aria-label="${esc(t)}"${on ? ' aria-current="page"' : ''}>${id === '-' ? '' : mark(id)}${full || on || id === '-' ? esc(t) : ''}</button>`;
  return `<nav class="tabs5" aria-label="Departments">${one('-', 'All departments', 'data-cab="all"', false)}${L.map(([id, e]) => one(id, e.name, `data-cab="dept" data-dept="${esc(id)}"`, id === now)).join('')}</nav>`;
}

// ---- What it did, when and why: the last of it, and all the rest behind one press
function record(w, id) {
  const all = office(w).done.filter(d => d.dept === id),
    L = all.slice(-3).reverse();
  return `<section class="record" data-paper="record:${esc(id)}" aria-label="Record"><h3>Record</h3>${
    L.length
      ? L.map(d => {
          const go = goes(w, d),
            s = told(w, d.act, d.args);
          return `<p><button type="button" class="lead" ${go && go !== `dept:${id}` ? `data-go="${esc(go)}"` : 'disabled'} title="${esc(d.why)}"><time>${when(d.t, true)}</time> ${esc(short(`${s.did}${s.at ? `, ${s.at}` : ''}`, 56))}</button><small>${esc(short(d.why, 74))}</small></p>`;
        }).join('')
      : '<p class="rest">Nothing done yet.</p>'
  }${all.length > L.length ? `<p class="links"><button type="button" class="link" data-cab="earlier" data-dept="${esc(id)}">Everything earlier (${num(all.length - L.length)})</button></p>` : ''}</section>`;
}

// ---- How its decisions are made
function decisions(desk, id, { panel, limiting }) {
  const w = desk.w,
    d = office(w).of[id],
    name = departments()[id].name,
    G = groups(id),
    row = (t, acts, { group, cls = '' } = {}) => {
      const S = acts.length === 1 ? setting(w, acts[0]) : together(w, acts),
        one = acts.length === 1 && sums(acts[0]) && S.set === 'run',
        open = one && limiting === acts[0];
      return `<div class="dec ${cls}">${group ? `<button type="button" class="lead more" data-cab="group" data-group="${esc(group)}" aria-label="${esc(t)}: each by itself">${esc(t)}</button>` : `<span>${esc(t)}</span>`}<span class="end">${one ? `<button type="button" class="link upto" data-cab="limit" data-act="${esc(acts[0])}" aria-expanded="${open}" title="Above this it asks you">${S.upTo == null ? 'no limit' : 'up to ' + pounds(S.upTo)}</button>` : ''}${S.set ? '' : '<i title="They are not all the same. Press the name to see each">mixed</i>'}${S.own ? `<button type="button" class="link undo" data-cab="rule" data-acts="${esc(acts.join())}" title="The same as all decisions of ${esc(name)}">Reset</button>` : ''}</span>${choice(S, `data-acts="${esc(acts.join())}"`, `${name}: ${t}`)}</div>${open ? `<div class="dec scale">${limit(desk, acts[0])}</div>` : ''}`;
    },
    g = panel.startsWith('group:') && G.find(g => g.name === panel.slice(6));
  if (g)
    return `<h3>Decisions: ${esc(g.name)}</h3>${g.acts.map(a => row(called(a), [a], { cls: 'one' })).join('')}<p class="links"><button type="button" class="link" data-cab="decisions">All decisions</button></p>`;
  return `<h3>Decisions</h3><div class="dec all"><span>All decisions</span><span class="end"></span>${choice({ set: d.set }, `data-dept="${esc(id)}"`, `${name}: all decisions`)}</div>
    ${G.map(g => row(g.name, g.acts, g.acts.length > 1 ? { group: g.name } : {})).join('')}`;
}
function aim(w, id, choosing) {
  return `<h3>Directive to ${esc(departments()[id].name)}</h3>${directive(w, { dept: id, choosing })}<p class="links"><button type="button" class="link" data-cab="decisions">Done</button></p>`;
}
function size(desk, id) {
  const d = office(desk.w).of[id],
    { one, many: more, label } = crew(desk.w, id),
    o = {
      ...{ key: 'want', label: `${label} wanted`, lo: 1, hi: Math.max(12, d.want * 2), step: 1, v: d.want },
      show: v => count(v, one, more),
    };
  return `<h3>How many ${esc(more)}</h3>${
    desk.sheets
      ? desk.sheets.quantity({ ...o, id: `size.${id}`, attrs: `data-size="${esc(id)}" data-keep="size"` })
      : `<label class="slide"><span>${esc(label)}</span><output>${num(d.want)}</output><input type="range" data-size="${esc(id)}" min="1" max="${o.hi}" step="1" value="${d.want}"></label>`
  }<p class="rest">It stays at this number until you change it.</p><p class="links"><button type="button" class="link" data-cab="size" data-dept="${esc(id)}" data-want="">Let the ${esc(chief())} decide</button><button type="button" class="link" data-cab="decisions">Done</button></p>`;
}

export function file(desk, id, o) {
  const w = desk.w,
    { panel = '', dismissing, choosing } = o,
    d = office(w).of[id],
    e = departments()[id],
    h = d.head,
    c = crew(w, id),
    Q = laid(),
    { top, side } = matters(desk, id),
    lw = 0.272 * Q.w,
    fold = lw + 1.9 * Q.f,
    foot = h
      ? dismissing
        ? parting(desk, id)
        : `<p class="links"><button type="button" class="link" data-cab="person" data-dept="${esc(id)}">Personnel file</button>${filled() ? `<button type="button" class="link" data-cab="dismiss" data-dept="${esc(id)}" aria-expanded="false">Dismiss</button>` : ''}</p>`
      : '',
    who = h
      ? dossier(w, h, id, { short: true, most: dismissing ? 0 : 3, foot, cls: 'head' })
      : `<section class="dossier short head" data-paper="dossier:short.${esc(id)}"><div class="top"><span class="photo nobody"></span><div><h2>No head</h2><p class="typed">Whoever has served there longest acts as head.</p></div></div>${filled() ? `<p class="links"><button type="button" class="link" data-cab="chair" data-dept="${esc(id)}">Choose a head</button></p>` : ''}</section>`,
    pay = costs(w) - costs(w, { [id]: 0 }),
    sent = panel.startsWith('send:') ? send(w, panel.slice(5)) : '',
    right =
      sent || (panel === 'aim' ? aim(w, id, choosing) : panel === 'size' ? size(desk, id) : decisions(desk, id, o));
  return `<div class="cab openfile" style="height:${Q.H}px;font-size:${px(Q.f)}">${tabs(id)}
    <section class="board5" data-paper="opened:${esc(id)}.${((100 * fold) / Q.w).toFixed(1)}" style="left:${px(Q.x)};top:${px(Q.y)};width:${px(Q.w)};height:${px(Q.h)}"></section>
    <div class="leftside" data-room="${Math.round(Q.h - 1.5 * Q.f)}" style="left:${px(Q.x + 0.95 * Q.f)};top:${px(Q.y + 0.75 * Q.f)};width:${px(lw)}">${who}${record(w, id)}</div>
    <section class="account of-${esc(id)}" data-paper="account:${esc(id)}" data-room="${Math.round(Q.h - 1.5 * Q.f)}" aria-label="${esc(e.name)}" style="left:${px(Q.x + fold + 1.1 * Q.f)};top:${px(Q.y + 0.75 * Q.f)};width:${px(Q.w - fold - 2.1 * Q.f)};min-height:${px(Q.h - 1.5 * Q.f)}">${corner}
      <header><h2>${mark(id)}${esc(e.name)}</h2>${standing(w, id, { cls: 'stamp5' })}<p class="people">${c.gangs ? '' : `<canvas data-clerks="${esc(id)}" aria-hidden="true"></canvas>`}<span>${esc(c.heard)}, ${pounds(pay)} a month. ${c.fixed ? 'You have fixed the number.' : `The ${esc(chief())} decides how many.`}</span> <button type="button" class="link" data-cab="size" data-dept="${esc(id)}" data-want="${d.want}">${c.fixed ? 'Change' : 'Fix the number'}</button></p></header>
      <div class="across">${top}</div>
      <div class="halves"><div class="side5">${side}</div><div class="set5">${right}${
        panel
          ? ''
          : `<h3>Directive</h3><p class="aim5">${d.brief ? `<b>${esc(aimOf(w, d.brief))}</b>, for ${esc(e.name)} alone.` : `<b>${esc(aimOf(w, office(w).brief))}</b>, as for all departments.`} <button type="button" class="link" data-cab="aiming">Change</button></p>`
      }</div></div></section></div>`;
}

// ---- A personnel file by itself: of the head, or (who) of somebody who could be had
export function person(desk, id, { dismissing } = {}, who) {
  const w = desk.w,
    h = who ?? office(w).of[id].head,
    Q = laid(),
    wide = Math.min(31 * Q.f, 0.5 * Q.w),
    back = who
      ? `<button type="button" class="link" data-cab="chair" data-dept="${esc(id)}">Back to the others</button>`
      : `<button type="button" class="link" data-cab="dept" data-dept="${esc(id)}">Back to ${esc(departments()[id].name)}</button>`,
    foot =
      dismissing && !who
        ? parting(desk, id)
        : `<p class="links">${back}${!who && filled() ? `<button type="button" class="link" data-cab="dismiss" data-dept="${esc(id)}" aria-expanded="false">Dismiss</button>` : ''}</p>`;
  return `<div class="cab openfile personal" style="height:${Q.H}px;font-size:${px(Q.f)}"><div class="middle5" data-room="${Math.round(Q.H - 1.6 * Q.f)}" style="left:${px((Q.W - wide) / 2)};top:${px(0.9 * Q.f)};width:${px(wide)}">${dossier(w, h, id, { foot, corner, cls: 'head', note: !!who })}</div></div>`;
}
