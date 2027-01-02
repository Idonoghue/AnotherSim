// What is left over each month: now, for as long as a thing only costs, and once it brings something in. One line for
// each time, on one scale, with nothing in the middle: to the left we are short, to the right something is left. So two
// months can be compared at a glance, and added up in the head.
//   months(B, { month, hope, loan })   pure sums, no page. B: how we stand, as books(w) has it. month: what this takes
//                         each month from now on, loan: because it is borrowed. hope: { v, who, when }, what somebody
//                         reckons that it will bring in a month, and from when on. Null if no month is changed by it
//      { kind: 'months', rows: [{ when, why, net }], more, who }   more: how much better the last is than the first
//   html(b, i)            the figure. draw(f, b, seed, dpr) draws its lines, once the sheet is in the page
import { dice, pen } from '../paper/stock.mjs';
import { cut } from '../paper/print.mjs';
import { wash, INK, RED } from '../paper/playfair.mjs';
import { esc, pounds } from '../words.mjs';

const some = v => v > 0.5;
export function months(B, { month = 0, hope = null, loan = false }) {
  const costs = some(month),
    brings = some(hope?.v);
  // In the first month there is no account yet, and nothing to measure by
  if (!(B.income > 0) || (!costs && !brings)) return null;
  const gone = B.outgo + B.service,
    // To the pound, so that whoever adds them up gets what stands there
    now = Math.round(B.income) - Math.round(gone),
    then = now - Math.round(month),
    rows = [{ when: 'Now', why: `${pounds(B.income)} in, ${pounds(gone)} out`, net: now }];
  if (costs)
    rows.push({
      when: brings ? `Until ${hope.when}` : 'With this',
      why: `${loan ? 'The loan' : 'It'} costs ${pounds(month)}`,
      net: then,
    });
  if (brings)
    rows.push({
      when: `From ${hope.when}`,
      why: `It ${costs ? 'then ' : ''}brings in ${pounds(hope.v)}`,
      net: then + Math.round(hope.v),
    });
  return { kind: 'months', rows, more: rows.at(-1).net - now, who: brings ? hope.who : '' };
}

const left = v => (v < 0 ? `${pounds(-v)} short` : `${pounds(v)} left`);
const line = (r, n) =>
  `<div class="line5${r.net < 0 ? ' short5' : ''}"><b>${esc(r.when)}</b> <span class="reason">${esc(r.why)}</span> <canvas aria-hidden="true" data-n="${n}"></canvas> <b class="rest5">${left(r.net)}</b></div>`;
export const html = (b, i) =>
  `<figure class="monthly" data-purse="${i}"><figcaption>Left over each month</figcaption> ${b.rows.map(line).join(' ')} <p class="differs"><b>${pounds(Math.abs(b.more))} a month ${b.more < 0 ? 'less' : 'more'}</b> than now.${b.who ? ` Estimate by ${esc(b.who)}.` : ''}</p></figure>`;

export function draw(f, b, seed, dpr) {
  const N = b.rows.map(q => q.net),
    lo = Math.min(0, ...N),
    span = Math.max(1, Math.max(0, ...N) - lo);
  for (const c of f.querySelectorAll('canvas')) {
    const { net } = b.rows[+c.dataset.n],
      W = c.clientWidth,
      H = c.clientHeight;
    if (!W || !H) continue;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const x = pen(c),
      r = dice('month' + seed + c.dataset.n),
      X = v => 2 + ((v - lo) / span) * (W - 4),
      [a, e] = net < 0 ? [Math.min(X(net), X(0) - 2), X(0)] : [X(0), Math.max(X(net), X(0) + (net ? 2 : 0))],
      P = [
        [a, H * 0.14],
        [e, H * 0.14],
        [e, H * 0.86],
        [a, H * 0.86],
      ];
    x.scale(dpr, dpr);
    x.lineCap = x.lineJoin = 'round';
    if (e > a) {
      wash(x, P, net < 0 ? '176,58,46' : '85,156,192', r, dpr, net < 0 ? 0.5 : 0.62);
      x.strokeStyle = net < 0 ? RED : INK;
      P.forEach((p, i) => cut(x, p, P[(i + 1) % 4], r, 0.9));
    }
    // Nothing left and nothing short
    x.strokeStyle = INK;
    cut(x, [X(0), 0], [X(0), H], r, 1.5);
  }
}
