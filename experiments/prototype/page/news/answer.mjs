// What wants an answer, beside the newspaper: the proposals of the departments on the card of their folder, with who
// makes them, the small ones together in their clip; letters; firms from Outside that wait to hear. Each with its date
// and its sum, the soonest to lapse first. Pressing one opens the sheet that there is for it.
//   asked(w, t)        [{ go, until, again, sum, kind, ... }], in that order. t: the issue beside which they lie. What
//   has
//                      come since waits for the next one, unless it would lapse before
//   column(w, t)       the html, or '' if there is nothing.   brief(w)   { n, until } for the paper that lies folded
import { portrait } from '../portraits/index.mjs';
import { papers } from '../cabinet/papers.mjs';
import { by } from '../cabinet/proposal.mjs';
import { mark, told } from '../cabinet/words.mjs';
import { callers, seenCaller } from '../cabinet/caller.mjs';
import { departments, office } from '../cabinet/read.mjs';
import { seenProposal } from '../cabinet/index.mjs';
import { house } from '../paper/letters.mjs';
import { dateAt, esc, MONTHS, pounds, told as oldMoney } from '../words.mjs';

const Few = n => 'No One Two Three Four Five Six Seven Eight Nine Ten'.split(' ')[n] ?? String(n),
  until = t => `Answer by ${MONTHS[dateAt(t).month]}`,
  // Who somebody is, and where: 'Pallister, Holm Weir'
  from = (w, l) => {
    const f = w.firms[l.offer?.firm],
      name = w.parties[l.to]?.name ?? l.to;
    return f && w.places[f.place] && !name.includes(w.places[f.place].name)
      ? `${name}, ${w.places[f.place].name}`
      : name;
  },
  // The first sentence of it, and no more than there is room for
  begins = s => {
    // Some number their paragraphs
    s = oldMoney(s).replace(/^\d\. /, '');
    const q = s.match(/^.+?[.?](?= |$)/)?.[0] ?? s;
    return q.length < 105 ? q : q.slice(0, q.lastIndexOf(' ', 100)).replace(/[,;]$/, '') + ' …';
  };

export function asked(w, t) {
  const now = x => x.t <= t || x.until <= w.t + 1,
    L = [];
  for (const q of papers(w)) {
    if (!now({ t: Math.max(...q.items.map(p => p.t)), until: q.until })) continue;
    const [p] = q.items,
      s = told(w, p.act, p.args),
      cost = q.items.reduce((a, p) => a + (p.cost ?? 0), 0);
    L.push({
      ...{
        kind: 'paper',
        go: `proposal:${q.id}`,
        until: q.until,
        again: q.again,
        dept: q.dept,
        clip: q.items.length > 1,
      },
      ...{
        cost,
        sum: cost > 0.5 ? pounds(cost) : '',
        fresh: q.items.some(p => p.again == null && !seenProposal(p.id)),
      },
      say: q.items.length > 1 ? `${Few(q.items.length)} small matters` : `${s.do}${s.at ? `, ${s.at}` : ''}`,
    });
  }
  for (const l of w.trade?.letters ?? [])
    if (l.state === 'open' && now(l)) {
      const sum = l.docket?.match(/£[\d,]+(?: a (?:month|year))?/)?.[0] ?? '',
        reply = l.desk?.reply?.terms;
      L.push({
        ...{ kind: 'letter', go: `letter:${l.id}`, until: l.until, sum, cost: 0, fresh: l.read == null && !l.desk },
        ...{
          head: reply ? 'Agreement' : 'Letter',
          from: from(w, l),
          says: reply ? l.desk.reply.says : l.text,
          hand: house(w, l.to, l.offer?.firm),
        },
        note: reply ? 'returned altered' : '',
      });
    }
  for (const c of callers(w))
    if (now(c))
      L.push({
        ...{
          kind: 'letter',
          go: `caller:${c.id}`,
          until: c.until,
          cost: 0,
          head: 'Letter',
          from: `${c.name}, Outside`,
        },
        ...{
          sum: c.asks?.bonus ? pounds(c.asks.bonus) : '',
          says: c.text,
          fresh: !seenCaller(c.id),
          hand: house(w, 'caller-' + c.id),
        },
      });
  return L.sort((a, b) => !!a.again - !!b.again || a.until - b.until || b.cost - a.cost);
}
const flag = q => (q.fresh ? ' <em class="fresh">New</em>' : q.again ? ' <em class="again">Again</em>' : ''),
  foot = q => `<span class="foot"><i>${until(q.until)}</i>${q.sum ? `<b>${esc(q.sum)}</b>` : ''}</span>`;
function card(w, q, i) {
  if (q.kind === 'letter')
    return `<li class="ask post" data-paper="ask:post.${esc(q.go)}" style="--dye0:${q.hand.ink}"><button type="button" data-go="${esc(q.go)}"><span class="from"><i>${q.head}.</i> ${esc(q.from)}${q.note ? `, ${q.note}` : ''}${flag(q)}</span><span class="says ${q.hand.hand}">${esc(begins(q.says))}</span>${foot(q)}</button></li>`;
  const head = office(w).of[q.dept]?.head;
  return `<li class="ask paper" data-paper="ask:${esc(q.dept)}.${i}">${q.clip ? '<i class="wire" data-paper="clip:small" aria-hidden="true"></i>' : ''}<button type="button" data-go="${esc(q.go)}"><div class="chart face">${portrait(head, 'small')}</div><span class="from">${mark(q.dept)}<b>${esc(departments()[q.dept]?.name ?? q.dept)}</b>${flag(q)}<small>${head ? esc(head.name) : 'Nobody in the chair'}</small></span><span class="what">${esc(q.say)}</span>${foot(q)}</button></li>`;
}
export function column(w, t, notes) {
  const L = asked(w, t);
  return `<section class="answers" aria-label="For your answer"><h2>For your answer</h2>${L.length ? `<ol>${L.map((q, i) => card(w, q, i)).join('')}</ol>` : '<p class="none">Nothing waits.</p>'}${notes}</section>`;
}
export function brief(w) {
  const L = asked(w, w.t);
  return {
    n: L.length,
    until: L.length ? Math.min(...L.map(q => q.until)) : null,
    fresh: L.filter(q => q.fresh).length,
  };
}
export { by };
