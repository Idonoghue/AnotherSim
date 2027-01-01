// The layout is a printing plan, independent of last month's production.
// Crossing a line never reorders the goods underneath the pointer.
import { G } from '../core/game.mjs';
import { name, low, cap, wayOf } from './goods.mjs';
import { flows, without, makersOf, edges as all } from './web.mjs';
import { ownerOf, US } from './books.mjs';
import { panel, passage, esc, option, button, num, pounds, signed } from './panel.mjs';
import { when } from './terms.mjs';
import { amount, quantity, each } from '../page/units.mjs';
import { sterling } from '../page/words.mjs';

const columns = [
  'grain milk animals beet hay - flax wool cotton - logs firewood - clay stone sand ore coal salt - chemicals rubber copper',
  'flour bran beer butter meat hides fat sugar rope cloth planks - brick cement lime paper ice coke gas power glass fertiliser electrical',
  'bread - - - - - - leather clothes joinery furniture - soap - print iron',
  '- - - - - - - boots - - - - - - steel castings',
  '- - - - - - - - - - carts - - implements cycles machines',
];
const spots = {};
columns.forEach((col, x) =>
  col.split(' ').forEach((g, y) => {
    if (g !== '-') spots[g] = [x, y];
  }),
);
const sorted = () => Object.keys(G.goods).sort((a, b) => name(a).localeCompare(name(b)));
const link = g => button('good', g, name(g));
const css = `
.tr .tools {margin-bottom:12px}
.tr .tabs {display:flex;gap:4px}
.tr .tabs button {padding:5px 9px;font-size:15px}
.tr .drawing {display:grid;grid-template-columns:minmax(0,1fr) 334px;gap:20px;align-items:start}
.tr .graph {height:703px;position:relative;font:14px/1 system-ui}
.tr .graph svg {position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.tr .graph path {fill:none;stroke:var(--ink);stroke-opacity:.14;stroke-width:1.15}
.tr .graph path.on {stroke:var(--accent);stroke-opacity:1;stroke-width:1.9}
.tr .graph path.cut {stroke:var(--bad)}
.tr button.node {display:flex;align-items:center;gap:5px;position:absolute;padding:5px 4px;line-height:1;background:var(--paper);border:1px solid transparent;color:var(--dim);white-space:nowrap}
.tr button.node.on {border-color:var(--rule);color:var(--ink)}
.tr button.node[aria-pressed=true] {background:var(--accent);color:white;border-color:var(--accent);font-weight:600}
.tr button.node small {font:11px system-ui;position:absolute;left:100%;background:var(--paper);color:var(--accent)}
.tr button.node.cut {text-decoration:line-through;color:var(--bad)}
.tr .dot {display:inline-block;width:9px;height:9px;border-radius:50%;border:1.4px solid currentColor}
.tr .dot.made {background:var(--accent);border-color:var(--accent)}
.tr .node[aria-pressed=true] .dot.made {background:white;border-color:white}
.tr .coal {display:inline-block;width:6px;height:6px;background:currentColor}
.tr .legend {font:13px system-ui;color:var(--dim);margin:0 0 9px}
.tr .category {font:600 12px system-ui;letter-spacing:.04em;color:var(--dim);position:absolute}
.tr .report {position:sticky;top:8px;padding-left:16px;border-left:1px solid var(--rule)}
.tr .report h2 {font-size:27px;margin-bottom:3px}
.tr .report h3 {border-top:1px solid var(--rule);padding-top:8px}
.tr .report .firm {margin:7px 0}
.tr .numbers {margin:10px 0}
.tr .report p {overflow-wrap:anywhere}
.tr .ledger {margin-top:14px}
.tr .ledger tr.sel {background:#22595312}
.tr .ledger td {height:32px}
.tr .ledger td:last-child {color:var(--accent)}
.tr .ledger thead {position:sticky;top:0;background:var(--paper)}
.tr .compact {display:none}
.tr .route {margin:10px 0;display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;text-align:center}
.tr .route div {display:grid;gap:7px;justify-items:center}
.tr .route b {color:var(--accent)}
@container (width < 1120px) {
  .tr .drawing {grid-template-columns:1fr}
  .tr .report {position:static;border:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:20px;order:-1;height:300px;overflow:auto}
  .tr .graph {font-size:13px}
}
@container (width < 760px) {
  .tr .report {display:block;height:auto;overflow:visible}
  .tr .broad,.tr .graph,.tr .row.legend {display:none}
  .tr .compact {display:block}
  .tr .drawing {display:block}
  .tr .tools select {flex:1;min-width:0}
  .tr .tabs {width:100%}
  .tr .tabs button {flex:1;padding:6px 3px;font-size:14px}
}
`;
export function mount(el, opts) {
  if (opts.paper) return opts.paper(el, opts); // on paper it is another thing altogether: page/paper/trade-panel.mjs
  const { box, scroll, close, date } = panel(el, opts, 'Goods', css);
  let w = opts.world,
    where = '',
    pin = 'cloth',
    mode = 0,
    book,
    hover;
  const goods = sorted(),
    EDGES = all();
  box.innerHTML = `<div class="row spread tools">
    <div class="tabs">${['Now', 'Worth making', 'If it stops'].map((s, i) => button('mode', i, s, '')).join('')}</div>
    <select aria-label="Place" data-place></select>
    <select aria-label="Good" data-pick>${goods.map(g => option(g, name(g), pin)).join('')}</select>
  </div>
  <div class="row legend"><span><i class="dot made"></i> Made here</span><span><i class="dot"></i> Not made here</span><span><i class="coal"></i> Burns coal</span><span>Click to keep.</span></div>
  <div class="drawing">
    <div class="graph"><svg aria-hidden="true"></svg></div>
    <div class="report"></div>
  </div><div class="ledger"></div>`;
  const get = s => box.querySelector(s),
    graph = get('.graph'),
    svg = get('svg'),
    nodes = {};
  for (const [g, [x, y]] of Object.entries(spots)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'node';
    b.dataset.good = g;
    b.style.cssText = `left:${[0, 21, 43, 64, 82][x]}%;top:${24 + y * 29}px`;
    const burns = EDGES.some(([a, b]) => a === 'coal' && b === g);
    b.innerHTML = `<i class="dot"></i>${esc(name(g))}${burns ? '<i class="coal"></i>' : ''}`;
    graph.append(b);
    nodes[g] = b;
    b.onpointerenter = e => {
      if (e.pointerType === 'mouse') {
        hover = g;
        trace(g);
      }
    };
    b.onfocus = () => trace(g);
  }
  graph.onpointerleave = () => {
    hover = null;
    trace(pin);
  };
  graph.onfocusout = () => trace(pin);
  for (const [y, s] of [
    [0, 'Food'],
    [6, 'Fibre'],
    [10, 'Wood'],
    [13, 'Dug'],
    [20, 'Outside'],
  ]) {
    graph.insertAdjacentHTML('beforeend', `<span class="category" style="top:${y * 29}px">${s}</span>`);
  }
  const paths = EDGES.map(() => svg.appendChild(document.createElementNS(svg.namespaceURI, 'path')));
  function lines() {
    if (!graph.offsetWidth) return;
    const boxes = Object.fromEntries(
      Object.entries(nodes).map(([g, b]) => [g, [b.offsetLeft, b.offsetTop + b.offsetHeight / 2, b.offsetWidth]]),
    );
    EDGES.forEach(([a, b], i) => {
      const [left, y, width] = boxes[a],
        x = left + width,
        [u, v] = boxes[b],
        d = Math.max(16, (u - x) * 0.5);
      paths[i].setAttribute('d', `M${x} ${y}C${x + d} ${y} ${u - d} ${v} ${u} ${v}`);
    });
  }
  new ResizeObserver(lines).observe(graph);
  function trace(g) {
    if (!book || el.hidden) return;
    const d = book.goods[g],
      idea = d.idea,
      cut = without(book, g),
      lit = new Set([g]),
      edges = new Set();
    const incoming = [],
      outgoing = [];
    EDGES.forEach(([a, b]) => {
      if (b === g) incoming.push(a);
      if (a === g) outgoing.push(b);
    });
    function walk(k, dir) {
      EDGES.forEach((pair, i) => {
        if (pair[dir] !== k || edges.has(i) || (pair[0] === 'coal' && g !== 'coal' && pair[1] !== g)) return;
        if (mode === 2 && !book.runs.some(([a, b]) => a === pair[0] && b === pair[1])) return;
        edges.add(i);
        lit.add(pair[1 - dir]);
        walk(pair[1 - dir], dir);
      });
    }
    if (mode !== 2) walk(g, 1);
    walk(g, 0);
    for (const [k, b] of Object.entries(nodes)) {
      b.classList.toggle('on', lit.has(k));
      b.classList.toggle('cut', mode === 2 && cut.off.has(k));
      b.setAttribute('aria-pressed', k === g);
    }
    paths.forEach((p, i) => {
      p.classList.toggle('on', edges.has(i));
      p.classList.toggle('cut', mode === 2 && edges.has(i));
      p.style.display = EDGES[i][0] === 'coal' && !edges.has(i) ? 'none' : '';
    });
    lines();
    if (mode === 2) {
      incoming.length = 0;
      outgoing.splice(0, outgoing.length, ...cut.stops);
    }
    const place = where ? w.places[where].name : 'the region';
    const firm = (
      m,
      isMaker,
    ) => `<div class="firm">${opts.onJump ? button('jump', m.firm, m.name) : esc(m.name)} · ${esc(m.at)}
      <br>${m.open === false ? 'Shut' : isMaker ? `${amount(g, m.out)}, ${num(m.hands)} hands${w.t ? ', ' + signed(m.clears) : ''}` : `Uses about ${amount(g, m.q)}`}
      ${opts.onOffer && ownerOf(w.firms[m.firm]) !== US ? ' · ' + button('offer', m.firm, 'Offer') : ''}</div>`;
    const context =
      mode === 2
        ? `<h3>Without ${low(g)}</h3><p>${cut.stops.length ? `${cut.stops.map(link).join(', ')} would stop. <b>${Math.round(cut.hands)} hands</b> at risk, about ${pounds(cut.hands * w.econ.wage)} a month in wages.` : 'No works here needs it.'}</p>`
        : mode === 1
          ? `<h3>${esc(idea.at || 'Here')}${idea.tag ? ' · ' + esc(idea.tag) : ''}</h3><p>${esc(idea.why)}</p>${d.bill ? `<p>Bringing it in costs about ${pounds(d.bill)} a year.</p>` : ''}`
          : `<h3>How it is made</h3>${makersOf(g).length ? '<p class="muted">Usual hands, and what one ' + d.unit + ' takes</p>' : ''}${
              makersOf(g)
                .map(
                  m =>
                    `<p><b>${cap(m.way)}</b> · ${wayOf(w, m.way).hands} hands<br>${
                      m.by
                        ? 'Left over from making ' + link(m.by)
                        : Object.entries(m.use)
                            .map(([k, q]) => num(quantity(k, q) / quantity(g, 1)) + ' ' + link(k))
                            .join(', ') || 'Needs a river.'
                    }</p>`,
                )
                .join('') || esc(idea.why)
            }
      <p>Goes to ${[...outgoing.map(link), d.buyer].filter(Boolean).join(', ') || 'no other works'}.</p>`;
    passage(
      get('.report'),
      `<div><h2>${d.name}</h2><p class="muted">${sterling(each(g, d.price))} a ${d.unit} in ${esc(place)}${d.how === 'local' ? ' · Local only' : ' · ' + sterling(each(g, d.outside)) + ' Outside'}</p>
      <table class="numbers"><thead><tr><th>Made</th><th>Used</th><th>Bought in</th><th>Sent out</th></tr></thead>
      <tbody><tr>${[d.made, d.used, d.in, d.out].map(q => `<td>${num(quantity(g, q))}</td>`).join('')}</tr></tbody></table>
      <p class="muted">${cap(d.units)} ${w.t ? 'in ' + when(w, -1) : 'at opening'} · ${num(quantity(g, d.stock))} in stock${where ? '. In and out are estimates.' : '.'}</p>
      <div class="compact"><div class="route"><div>${incoming.map(link).join('') || '—'}</div><b>→ ${d.name} →</b><div>${outgoing.map(link).join('') || d.buyer || '—'}</div></div></div>
      ${context}</div><div>${d.makers.length ? '<h3>Who makes it</h3>' + d.makers.map(m => firm(m, true)).join('') : ''}
      ${d.takers.length ? '<h3>Who uses it</h3>' + d.takers.map(m => firm(m, false)).join('') : ''}
      ${mode === 1 ? '' : `<h3>Worth making</h3><p>${esc(idea.why)}</p>`}
      ${
        book.worth.length
          ? `<h3>Worth a look</h3><p>${book.worth
              .slice(0, 5)
              .map(i => link(i.good))
              .join(' · ')}</p>`
          : ''
      }</div>`,
    );
  }
  function paint() {
    date(w);
    const select = get('[data-place]');
    const places =
      option('', 'Whole region', where) +
      Object.values(w.places)
        .map(p => option(p.id, p.name, where))
        .join('');
    if (select.dataset.list !== places) {
      select.innerHTML = places;
      select.dataset.list = places;
    }
    get('[data-pick]').value = pin;
    for (const b of box.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', +b.dataset.mode === mode);
    for (const [k, b] of Object.entries(nodes)) {
      b.firstChild.classList.toggle('made', book.goods[k].here);
      b.setAttribute('aria-label', name(k) + (book.goods[k].here ? ', made here' : ', not made here'));
      const tag = book.goods[k].idea.tag;
      b.title = tag;
      b.querySelector('small')?.remove();
      if (mode === 1 && tag) {
        const s = document.createElement('small');
        s.textContent = tag;
        b.appendChild(s);
      }
    }
    get('.legend').innerHTML =
      mode === 1
        ? 'What making it here would save.'
        : mode === 2
          ? 'Red would stop.'
          : '<span><i class="dot made"></i> Made here</span><span><i class="dot"></i> Not made here</span><span><i class="coal"></i> Burns coal</span><span>Click to keep.</span>';
    trace(hover || pin);
    passage(
      get('.ledger'),
      `<h3>Last month</h3><p class="muted">Tons, but for electricity and gas.</p>
      <table><thead><tr><th>Goods</th><th>Made</th><th>Used</th><th>In</th><th>Out</th><th class="broad">Worth making</th></tr></thead><tbody>${goods
        .map(k => {
          const d = book.goods[k];
          return `<tr class="${pin === k ? 'sel' : ''}"><td>${link(k)}</td>${[d.made, d.used, d.in, d.out].map(q => `<td>${q ? num(quantity(k, q)) : '–'}</td>`).join('')}<td class="broad">${esc(d.idea.tag)}</td></tr>`;
        })
        .join('')}</tbody></table>`,
    );
  }
  function update(world) {
    w = world;
    if (el.hidden) return;
    if (!w.places[where]) where = '';
    const y = scroll.scrollTop;
    book = flows(w, where || undefined);
    paint();
    scroll.scrollTop = y;
  }
  function open(id) {
    if (G.goods[id]) pin = id;
    hover = null;
    el.hidden = false;
    if (G.goods[id]) scroll.scrollTop = 0;
    update(w);
  }
  get('[data-place]').onchange = e => {
    where = e.target.value;
    update(w);
  };
  get('[data-pick]').onchange = e => {
    pin = e.target.value;
    paint();
  };
  box.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.good) {
      pin = d.good;
      hover = null;
      paint();
      if (b.closest('.ledger') || !b.isConnected) scroll.scrollTop = 0;
    }
    if (d.mode != null) {
      mode = +d.mode;
      paint();
    }
    if (d.offer) opts.onOffer?.(d.offer);
    if (d.jump) {
      const f = w.firms[d.jump];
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
}
