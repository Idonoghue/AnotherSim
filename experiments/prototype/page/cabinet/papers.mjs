// The papers that wait, as they lie on the desk. A proposal is a paper by itself; but small matters of one department
// lie together in one clip, and are signed or refused together, or one by one.
//   asks(w, dept)     the proposals that can still be answered, one by one
//   papers(w, dept)   [{ id, dept, items, until, again }] in the order in which they ask for attention: the soonest to
//                     lapse first, and whatever has lapsed before after all that is new. id: of the proposal, or
//                     'clip:planning'
//   paperOf(w, id)    the paper with this id, or the one in which this proposal lies
//   small(w, p)       is it a small matter? It costs something, and little beside what we have in hand
//   slip(w, seen)     the first of them as it lies in the pile at the left, and how many lie under it
//   clip(desk, o)     a clip, opened. o: { paper, off: the ids that are left out, never, upTo, marks }
import { esc, pounds, told as oldMoney, when } from '../words.mjs';
import { departments, office } from './read.mjs';
import { goes, mark, short, told } from './words.mjs';
import { bar, by, dot, heed, purse, quoted, sign } from './proposal.mjs';

// Never a small matter, whatever they cost: what binds us for years, or is about somebody
const GREAT = new Set(
  `project borrow bond renegotiate rates dues send decline leave admit turnAway buyWorks reopen closeWorks demolish
  appoint dismiss posts`.split(/\s+/),
);
const LEAST = 100,
  PART = 0.05; // of what is in hand
export const small = (w, p) =>
  !GREAT.has(p.act) &&
  p.cost > 0 &&
  p.cost <= Math.max(LEAST, PART * w.parties.administration.cash) &&
  !/ is against it: /.test(p.why);

// A chair that has been filled meanwhile, or emptied, needs no paper any more
const over = (w, { act, args }) => {
  const head = office(w).of[args.dept]?.head;
  return (act === 'appoint' && !!head) || (act === 'dismiss' && !head);
};
export const asks = (w, dept) =>
  (w.departments?.proposals ?? []).filter(p => (!dept || p.dept === dept) && !over(w, p));
export function papers(w, dept) {
  const L = [],
    clips = {};
  for (const p of asks(w, dept)) {
    if (!small(w, p)) L.push([p]);
    else if (clips[p.dept]) clips[p.dept].push(p);
    else L.push((clips[p.dept] = [p]));
  }
  const cost = q => q.items.reduce((s, p) => s + (p.cost ?? 0), 0);
  return L.map(items => ({
    id: items.length > 1 ? 'clip:' + items[0].dept : items[0].id,
    ...{ dept: items[0].dept, items, until: Math.min(...items.map(p => p.until)) },
    again: items.every(p => p.again != null),
  })).sort((a, b) => a.again - b.again || a.until - b.until || cost(b) - cost(a));
}
export const paperOf = (w, id) => papers(w).find(q => q.id === id || q.items.some(p => p.id === id));

const few = n => 'no one two three four five six seven eight nine ten'.split(' ')[n] ?? String(n),
  Few = n => few(n).replace(/^./, c => c.toUpperCase()),
  sum = L => L.reduce((s, x) => s + x, 0);
export function slip(w, seen) {
  const L = papers(w),
    q = L[0];
  if (!q) return '';
  const [p] = q.items,
    s = told(w, p.act, p.args),
    many = q.items.length > 1,
    fresh = q.items.some(p => p.again == null && !seen.has(p.id));
  return `<li class="want minuted" data-paper="minute:slip${Math.min(4, L.length)}.${esc(q.id)}">${many ? '<i class="wire" data-paper="clip:small" aria-hidden="true"></i>' : ''}<button data-go="proposal:${esc(q.id)}"><time>${mark(q.dept)}${esc(departments()[q.dept]?.name ?? q.dept)}${fresh ? ' <em class="fresh">New</em>' : q.again ? ' <em class="again">Again</em>' : ''}</time>${many ? `${Few(q.items.length)} small matters, ${pounds(sum(q.items.map(p => p.cost)))}` : `${esc(s.do)}${s.at ? `, ${esc(s.at)}` : ''}`}<span class="by">${by(q)}${L.length > 1 ? `<i>${L.length - 1} more</i>` : ''}</span></button></li>`;
}
// What lies beside an open paper: until when, where it is, and what else waits
export function tray(w, q, p) {
  const L = papers(w),
    n = L.length - 1,
    next = L[(L.findIndex(o => o.id === q.id) + 1) % L.length],
    go = p && goes(w, p);
  return `<section class="tray" data-paper="memo:tray.${Math.min(4, n)}"><p><b>${by(p ?? q)}</b></p>${p?.again != null ? `<p class="before">Not answered in ${when(p.again)}</p>` : ''}${go && go !== 'money:' ? `<button type="button" class="do" data-go="${esc(go)}">Show</button>` : ''}${p && q.items.length > 1 ? `<button type="button" class="do" data-go="proposal:${esc(q.id)}">The ${few(q.items.length)} together</button>` : ''}${n ? `<button type="button" class="do" data-go="proposal:${esc(next.id)}">${n} more to sign</button>` : ''}</section>`;
}

// What those would take that aren't left out
export const total = (w, L) => sum(L.map(p => quoted(w, p).cost || 0));
const TICK = '<svg viewBox="0 0 22 20"><path d="M2.5 10.5L7.5 16.5 19.5 2.5"/></svg>';
export function clip(desk, { paper: q, off, never, upTo, marks }) {
  const w = desk.w,
    name = departments()[q.dept]?.name ?? q.dept,
    on = q.items.filter(p => !off.has(p.id)),
    bad = on.find(p => !quoted(w, p).ok),
    all = total(w, on),
    long = q.items.length > 5 ? 62 : 150;
  const line = p => {
    const s = told(w, p.act, p.args),
      c = quoted(w, p);
    return `<li><button type="button" role="checkbox" aria-checked="${!off.has(p.id)}" class="tickline" data-cab="tick" data-id="${esc(p.id)}" aria-label="${esc(s.do)}${s.at ? `, ${esc(s.at)}` : ''}"><i class="tickbox">${off.has(p.id) ? '' : TICK}</i></button><button type="button" class="link" data-go="proposal:${esc(p.id)}">${esc(s.do)}${s.at ? `, ${esc(s.at)}` : ''}</button>${p.again != null ? '<em class="again">Again</em>' : ''}<b>${pounds(c.cost || p.cost || 0)}</b><small>${esc(c.ok ? short(oldMoney(dot(p.why)), long) : dot(c.why))}</small></li>`;
  };
  return `<div class="cab proposal clipped"><section class="minute" data-paper="minute:${esc(q.id)}" aria-label="${esc(name)} proposes">
    <i class="wire" data-paper="clip:open" aria-hidden="true"></i><button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button>
    <p class="from">${mark(q.dept)}<b>${esc(name)}</b><span>${when(Math.max(...q.items.map(p => p.t)))}</span></p>
    <h2>${Few(q.items.length)} small matters</h2>
    <ul class="matters">${q.items.map(line).join('')}</ul>
    ${purse(w, { cost: all }).map(bar).join('')}
    <div class="foot"><div class="dos"><button type="button" class="do" data-cab="refuse">Refuse</button></div>${sign(desk, all > 0.5 ? `Sign for ${pounds(all)}` : 'Sign', on.length && !bad)}</div>
    <div class="never"><button type="button" role="checkbox" aria-checked="${never}" class="tickline" data-cab="never"><i class="tickbox">${never ? TICK : ''}</i>Don’t ask me about these again</button>${never ? heed(desk, on, name, upTo) : ''}</div>
    ${marks}</section>
    <aside class="beside">${tray(w, q)}</aside></div>`;
}
