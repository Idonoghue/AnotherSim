// The goods drawer on paper: the price current on the left, the chart of one trade beside it, and the clerk's note of
// where it sticks. trade.mjs draws it; this says what is on it.
import { G } from '../../core/game.mjs';
import { flows, without, makersOf, edges } from '../../trade/web.mjs';
import { name, low, wayOf, many, buyer } from '../../trade/goods.mjs';
import { outside, route, RANK, sent, ownerOf, US, nameOf } from '../../trade/books.mjs';
import { amount, each, unit } from '../units.mjs';
import { dateAt, esc, sterling, when, pounds } from '../words.mjs';
import { layout } from './trade.mjs';
const named = g => `<button type="button" class="good" data-good="${g}">${esc(low(g))}</button>`,
  sum = L => L.reduce((s, x) => s + x, 0),
  link = g => `<button type="button" class="good" data-good="${g}">${esc(name(g))}</button>`,
  list = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L.at(-1)),
  money = (g, v) => sterling(each(g, v));
export let chart = null; // what the painter needs, as plain data

// Who sends and who takes, largest first; a long tail goes together
// what a works could make besides. A field bears what the harvest gives: that isn't room
const spare = (w, m) => (m.open && !wayOf(w, w.firms[m.firm].way).land && m.size > m.out * 1.12 ? m.size - m.out : 0);
function streams(w, d, where) {
  // for one place the record tells only what it made and used, not where the rest came from or went

  const g = d.id,
    L = [],
    R = [],
    who = m => ({ name: m.name, at: m.at, firm: m.firm }),
    way = m => {
      const k = wayOf(w, w.firms[m.firm].way);
      return k;
    };
  for (const m of d.makers) {
    const k = way(m),
      of = Object.keys(w.firms[m.firm].use ?? k.use);
    if (m.out > 0.001 || !m.open)
      L.push({
        kind: 'home',
        n: m.open ? m.out : 0,
        room: spare(w, m),
        ...who(m),
        shut: !m.open,
        of,
        lines: 2 + (of.length ? 1 : 0),
      });
  }
  const made = sum(L.map(q => q.n));
  if (d.made - made > 0.01)
    L.push({ kind: 'home', n: d.made - made, name: d.small ? 'Small shops' : 'Others here', lines: 2 });
  if (d.in > 0.001) L.push({ kind: 'outside', n: d.in, name: where ? 'From elsewhere' : 'From Outside', lines: 2 });
  for (const m of d.takers) {
    const k = way(m);
    R.push({
      kind: 'works',
      n: m.q,
      ...who(m),
      into: k.out,
      // Either may take two lines, and now and then both do
      lines: 2 + +(`${amount(g, m.q)} for ${low(k.out)}, ${m.at}`.length > 31) + +(m.name.length > 19),
    });
  }
  if (d.folk > 0.001)
    R.push({
      kind: 'folk',
      n: d.folk,
      name: buyer(g) && buyer(g) !== 'people' ? cap(buyer(g)) : 'Homes and shops',
      lines: 2,
    });
  if (d.out > 0.001) R.push({ kind: 'away', n: d.out, name: where ? 'Sent away' : 'Sent Outside', lines: 2 });
  L.sort((a, b) => b.n - a.n);
  R.sort((a, b) => b.n - a.n);
  const a = sum(L.map(q => q.n)),
    b = sum(R.map(q => q.n)),
    gap = a - b;
  if (gap > Math.max(a, b) * 0.02) R.push({ kind: 'store', n: gap, name: 'Into store', lines: 2 });
  else if (-gap > Math.max(a, b) * 0.02) L.push({ kind: 'store', n: -gap, name: 'Out of store', lines: 2 });
  for (const [K, what] of [
    [L, 'other works'],
    [R, 'other works'],
  ])
    if (K.length > (innerHeight < 800 ? 6 : 8)) {
      const rest = K.filter(q => q.firm).slice(innerHeight < 800 ? 4 : 6);
      if (rest.length > 1) {
        K.splice(0, K.length, ...K.filter(q => !rest.includes(q)));
        K.push({ kind: rest[0].kind, n: sum(rest.map(q => q.n)), name: `${rest.length} ${what}`, lines: 2 });
      }
    } // How many lines each name will take; if they can't all stand, they say less
  for (const K of [L, R]) {
    const count = q => {
        const t = `${q.shut ? 'Shut' : amount(g, q.n)}${q.into ? ' for ' + low(q.into) : ''}${q.at ? ', ' + q.at : ''}${q.room && !q.brief ? `, room for ${amount(g, q.room).replace(/ tons?$/, '')} more` : ''}`;
        return (
          Math.ceil((q.name.length + (q.firm ? 6 : 0)) / 26) +
          Math.ceil(t.length / 31) +
          (q.of?.length && !q.brief ? Math.ceil((3 + q.of.map(low).join(', ').length) / 31) : 0)
        );
      },
      tall = () => sum(K.map(q => (q.lines = count(q)) * 17 + 5));
    if (tall() > (innerHeight < 800 ? 262 : 420)) {
      for (const q of K) q.brief = true;
      tall();
    }
  }
  return [L, R];
}
const cap = s => s[0].toUpperCase() + s.slice(1);

// Remarks: what holds this trade back, most telling first
export function sticks(w, d) {
  const g = d.id,
    out = [],
    v = many(g) ? 'are' : 'is';
  for (const m of d.makers) {
    const f = w.firms[m.firm];
    if (!m.open) {
      out.push(
        /farms$/.test(m.name)
          ? `${m.name} have given up.`
          : / (works|shed|mill|pit|kiln|shop|yard)$/.test(m.name)
            ? `${m.name} is shut.`
            : `${m.name}'s works is shut.`,
      );
      continue;
    }
    const lacks = Math.round(Math.min(f.can ?? f.size, f.wanted ?? f.size) * f.work - f.hands);
    if (lacks >= 2 && f.hands < Math.min(f.can ?? f.size, f.wanted ?? f.size) * f.work * 0.93)
      out.push(`${m.name} ${/farms$/.test(m.name) ? 'want' : 'wants'} ${lacks} more hands and cannot get them.`);
    else if (spare(w, m)) {
      const net = sent(w, g, m.place);
      out.push(
        `${m.name} could supply ${amount(g, m.size - m.out)} more, but there is no sale for ${many(g) ? 'them' : 'it'}.${d.how !== 'local' && net < d.price * 0.9 ? ` The price Outside is ${money(g, d.outside)}${net > 0 ? `, or ${money(g, net)} after carriage` : ', which would not pay the carriage'}.` : ''}`,
      );
    }
    if (m.clears < -1) out.push(`${m.name} lost ${pounds(-m.clears)} last month.`);
  }
  const past = w.econ.history
      .slice(-12)
      .map(h => h.world[g])
      .filter(v => v > 0),
    top = Math.max(...past, 0);
  if (d.made > 0.01 && d.how !== 'local' && top > d.outside * 1.06)
    out.push(
      `The price Outside has fallen from ${money(g, top)} to ${money(g, d.outside)} since ${when(w.t - past.length + past.indexOf(top)).split(' ')[0]}.`,
    );
  if (d.how !== 'local') {
    const over = d.price - d.outside,
      far = d.high[0],
      W = route(w, far)
        .roads.slice()
        .sort((a, b) => RANK[a.mode] - RANK[b.mode] || (b.wear || 0) - (a.wear || 0))[0];
    if (over > d.outside * 0.12 && d.in > 0.01)
      out.push(`Carriage adds ${money(g, over)} ${unit(g) === 'ton' ? 'a ton' : 'to the price'}.`);
    if (d.used + d.made > 0.01 && over > d.outside * 0.06 && W && (RANK[W.mode] === 0 || W.wear > 0.5))
      out.push(
        `The worst part of the way is the ${W.mode === 'marsh' ? 'marsh road' : W.mode === 'track' ? 'track' : 'road'} from ${w.places[W.a].name} to ${w.places[W.b].name}${W.mode === 'marsh' || W.mode === 'track' ? '' : ', which is badly worn'}.`,
      );
  }
  if (d.in > 0.01 && !d.makers.some(m => m.open)) out.push(d.idea.why);
  else if (!d.used && !d.made) out.push(d.idea.why);
  return out.slice(0, 2);
}

export function mountTrade(dress) {
  return (el, opts) => {
    let w = opts.world,
      pin = null,
      where = '',
      book,
      others = false;
    el.hidden = true;
    el.classList.add('lying');
    const root = document.createElement('div');
    root.className = 'trade';
    el.replaceChildren(root);
    const close = () => {
      if (!el.hidden) {
        el.hidden = true;
        opts.onClose?.();
      }
    };
    function paint() {
      const d = book.goods[pin],
        [left, right] = streams(w, d, where),
        H = w.econ.history.slice(-132),
        prices = H.map(h => h.world[pin]).filter(v => v > 0);
      if (prices.length < 2) prices.push(...Array(2 - prices.length).fill(d.outside));
      chart = {
        left: left.map(({ kind, n, room, lines }) => ({ kind, n, room, lines })),
        right: right.map(({ kind, n, lines }) => ({ kind, n, lines })),
        prices,
        t0: H[0]?.t ?? w.t,
        jan: (12 - dateAt(H[0]?.t ?? w.t).month) % 12, // the first January among them
        here: d.price,
        low: d.low[1],
        high: d.high[1],
        out: d.outside,
      };
      const busy = Object.values(book.goods)
          .filter(q => q.made > 0.001 || q.used > 0.001)
          .sort((a, b) => a.name.localeCompare(b.name)),
        rest = Object.values(book.goods)
          .filter(q => !busy.includes(q))
          .sort((a, b) => a.name.localeCompare(b.name)),
        from = [
          ...new Set(
            makersOf(pin)
              .filter(m => !m.by)
              .flatMap(m => Object.keys(m.use)),
          ),
        ],
        into = edges()
          .filter(e => e[0] === pin)
          .map(e => e[1]),
        tag = q => (q.made > 0.001 ? 'made' : 'bought');
      const cut = without(book, pin),
        held = document.activeElement?.closest?.('.trade') && JSON.stringify(document.activeElement.dataset);
      root.innerHTML = `<section class="current${others ? ' others' : ''}" data-paper="current:x" aria-label="Prices"><h2>Price Current</h2><p class="sub">${esc(when(w.t))}. The price of a ton</p><p class="places" role="group" aria-label="Place">${[['', 'The region'], ...Object.values(w.places).map(p => [p.id, p.name])].map(([id, n]) => `<button type="button" class="choice${id === where ? ' on' : ''}" aria-pressed="${id === where}" data-place="${esc(id)}">${esc(n)}</button>`).join(' ')}</p>
        <table><thead><tr><th></th><th>Here</th><th>Outside</th></tr></thead><tbody>${(others ? [] : busy).map(q => `<tr class="${tag(q)}${q.id === pin ? ' this' : ''}"><td>${link(q.id)}</td><td>${money(q.id, q.price)}</td><td>${q.how === 'local' ? '' : money(q.id, q.outside)}</td></tr>`).join('')}</tbody></table><p class="rest"><button type="button" class="turn" data-others="" aria-expanded="${others}">${others ? 'Prices' : `Not traded ${where ? 'there' : 'here'}`}</button><span class="names">${rest.map((q, i) => `<span>${link(q.id)}${i < rest.length - 1 ? ',' : '.'}</span>`).join(' ')}</span></p></section>
        <section class="tradechart" data-paper="trade:${pin}.${w.t}.${where || 'all'}" aria-label="The trade in ${esc(low(pin))}"><button type="button" class="corner" data-shut="" title="Close (Esc)">Close</button><h2>The Trade in ${esc(d.name)}</h2><p class="sub">${where ? 'at ' + esc(w.places[where].name) : 'in the Marrable Country'}, ${esc(when(Math.max(0, w.t - 1)))}. The breadth of each stream shows the weight for the month.</p><p class="chain">${from.length ? `Made with ${list(from.map(named))}.` : ''}${into.length ? ` Used for ${into.length > 7 ? into.slice(0, 7).map(named).join(', ') + ' and more' : list(into.map(named))}.` : ''}</p><div class="streams"></div><div class="prices"></div>
          <aside class="sticking" data-paper="memo:stick.${pin}.${w.t}" aria-label="Remarks"><b>Remarks</b>${(sticks(w, d).length || cut.stops.length ? sticks(w, d) : ['None.']).map(s => `<p>${esc(s)}</p>`).join('')}${cut.stops.length ? `<p>Without ${many(pin) ? 'them' : 'it'} no ${list(cut.stops.map(g => esc(low(g)))).replace(/ and (?!.* and )/, ' or ')} would be made here${Math.round(cut.hands) >= 1 ? `, and ${Math.round(cut.hands) === 1 ? 'one hand' : Math.round(cut.hands).toLocaleString('en-GB') + ' hands'} would be out of work` : ''}.</p>` : ''}</aside></section>`;
      {
        const c = root.querySelector('.current'),
          room = root.clientHeight - 25;
        c.classList.remove('short');
        for (const k of [18, 17, 16, 15.4, 0, 18, 17, 16, 15, 14.2, 13.4]) {
          if (!k) {
            if (!others) c.classList.add('short');
            continue;
          }
          c.style.setProperty('--row', k + 'px');
          if (c.offsetHeight <= room) break;
        }
      } // a long list is set closer; then what isn't traded is only named when asked for
      set(d, left, right);
      room();
      if (held)
        [...root.querySelectorAll('button')]
          .find(b => JSON.stringify(b.dataset) === held)
          ?.focus({ preventScroll: true });
      dress(root, w);
    }
    // The remarks look for room: wider, then written smaller, and at last without the lesser of them
    function room() {
      const a = root.querySelector('.sticking'),
        R = document.createRange(),
        near = [...root.querySelectorAll('.stream.right, .now')].flatMap(e => {
          R.selectNodeContents(e);
          return [...R.getClientRects()].filter(b => b.width > 2);
        }),
        clear = () => {
          const b = a.getBoundingClientRect();
          return near.every(q => q.right < b.left - 6 || q.left > b.right || q.bottom < b.top - 4 || q.top > b.bottom);
        };
      for (;;) {
        for (const size of ['', '16px', '15px'])
          for (const wide of ['', '350px', '380px', '410px']) {
            a.style.width = wide;
            a.style.fontSize = size;
            a.style.lineHeight = size ? parseFloat(size) + 1.6 + 'px' : '';
            if (clear()) return;
          }
        const P = [...a.querySelectorAll('p')];
        if (P.length < 2) return;
        P[P.length > 2 ? P.length - 2 : 0].remove();
      }
    }
    // The names go where the painter will put the streams
    function set(d, left, right) {
      const s = root.querySelector('.tradechart'),
        P = layout(chart, s.offsetWidth, s.offsetHeight),
        g = d.id,
        px = v => v.toFixed(1) + 'px',
        firm = q =>
          q.firm
            ? `<button type="button" class="firm" data-jump="${esc(q.firm)}" title="Go there">${esc(q.name)}</button>${opts.onOffer && ownerOf(w.firms[q.firm]) !== US ? ` <button type="button" class="write" data-offer="${esc(q.firm)}">Write</button>` : ''}`
            : `<b>${esc(q.name)}</b>`;
      const tell = (q, p, side) =>
        `<div class="stream ${side} ${q.kind}" style="${side}:${px(22)};top:${px(p.name)};width:${px(P.side - 14)}"><div>${firm(q)}</div><div class="n">${q.shut ? 'Shut' : amount(g, q.n)}${q.into ? ' for ' + named(q.into) : ''}${q.at ? ', ' + esc(q.at) : ''}${q.room && !q.brief ? `<i>, room for ${amount(g, q.room).replace(/ tons?$/, '')} more</i>` : ''}</div>${q.of?.length && !q.brief ? `<div class="n">of ${list(q.of.map(named))}</div>` : ''}</div>`;
      root.querySelector('.streams').innerHTML =
        left.length + right.length
          ? left.map((q, i) => tell(q, P.left[i], 'left')).join('') +
            right.map((q, i) => tell(q, P.right[i], 'right')).join('') +
            `<b class="total" style="left:${px(P.cx)};top:${px(P.trunk.y - 25)}">${amount(g, Math.max(sum(left.map(q => q.n)), sum(right.map(q => q.n))))}</b>`
          : `<p class="none" style="top:${px(P.T + P.H / 2 - 16)}">None made or used ${where ? 'there' : 'here'}.</p>`;
      const Q = P.price,
        a = Q.Y(chart.out),
        b = Q.Y(chart.here),
        mid = (a + b) / 2,
        A = Math.abs(a - b) < 34 ? mid + 17 * (a >= b ? 1 : -1) : a,
        B = Math.abs(a - b) < 34 ? mid - 17 * (a >= b ? 1 : -1) : b,
        marks = [],
        lim = Q.y1 - 21,
        high = Math.min(0, lim - Math.max(A, B));
      for (let v = Q.lo; v <= Q.hi + 1e-9; v += Q.step) marks.push(v);
      const years = [];
      chart.prices.forEach((_, i) => {
        if ((i - chart.jan) % 12 === 0) years.push([i, dateAt(chart.t0 + i).year]);
      });
      const every = Math.ceil(years.length / 9);
      root.querySelector('.prices').innerHTML =
        `<b class="head" style="left:${px(Q.x0)};top:${px(Q.y0 - 36)}">The price of ${unit(g) === 'ton' ? 'a ton' : esc(unit(g))} Outside since ${esc(when(chart.t0))}</b>${marks.map(v => `<span class="scale" style="left:${px(Q.x0 + 4)};top:${px(Q.Y(v) - 15)}">${v ? money(g, v) : ''}</span>`).join('')}${years
          .filter((_, i) => i % every === 0)
          .map(([i, y]) => `<span class="year" style="left:${px(Q.X(i))};top:${px(Q.y1 + 3)}">${y}</span>`)
          .join(
            '',
          )}<div class="now here" style="left:${px(Q.x1 + 28)};top:${px(B + high - 10)}"><b>${money(g, chart.here)}</b> here</div>${d.how === 'local' ? '' : `<div class="now out" style="left:${px(Q.x1 + 28)};top:${px(A + high - 10)}"><b>${money(g, chart.out)}</b> Outside</div>`}${d.how !== 'local' && Math.abs(chart.here - chart.out) > chart.out * 0.004 ? `<div class="now" style="left:${px(Q.x1 + 28)};top:${px(Math.max(A, B) + high + 11)}"><i>${money(g, Math.abs(chart.here - chart.out))} for carriage</i></div>` : ''}`;
    }
    function update(world) {
      w = world;
      if (el.hidden) return;
      if (!w.places[where]) where = '';
      book = flows(w, where || undefined);
      pin ||=
        Object.values(book.goods)
          .filter(d => d.made > 0.01)
          .sort((a, b) => b.made * b.price - a.made * a.price)[0]?.id || 'coal';
      paint();
    }
    function open(g) {
      if (G.goods[g]) pin = g;
      el.hidden = false;
      update(w);
    }
    let calm = 0;
    addEventListener('resize', () => {
      clearTimeout(calm);
      calm = setTimeout(() => !el.hidden && paint(), 160);
    });
    root.onclick = e => {
      const b = e.target.closest('button');
      if (!b) {
        return;
      }
      const t = b.dataset;
      if (t.shut != null) close();
      else if (t.good) {
        pin = t.good;
        paint();
      } else if (t.others != null) {
        others = !others;
        paint();
      } else if (t.place != null) {
        where = t.place;
        update(w);
      } else if (t.offer) opts.onOffer?.(t.offer);
      else if (t.jump) {
        const f = w.firms[t.jump];
        opts.onJump?.({ place: f.place, firm: f.id, building: f.building });
      }
    };
    return {
      open,
      update,
      close,
      get isOpen() {
        return !el.hidden;
      },
    };
  };
}
