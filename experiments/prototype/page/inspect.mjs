// What a building, a plot, a works or a place is, in words, read straight from the record and the books. inspect(world,
// sel) -> html. sel: { building | plot | firm | place }.
// Anything with data-go jumps, data-offer opens the offer panel, data-act asks sim/acts.mjs. main.mjs listens for all
// three.
import * as R from '../record.mjs';
import { recipe, LAND, owed } from '../sim/money.mjs';
import { name as goodName, low, many } from '../trade/goods.mjs';
import { amount, unit, each, acres, miles, squareYards, tons } from './units.mjs';
import { jobs, still, doneIn } from './build/hand.mjs';
import { town } from './figures/index.mjs';
import {
  esc,
  num,
  pounds,
  exact,
  count,
  when,
  kitName,
  firmName,
  buildingName,
  owner,
  USE,
  streetOf,
  area,
  yearsEmpty,
  sterling,
  US,
} from './words.mjs';
const rows = L =>
    `<dl>${L.filter(Boolean)
      .map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`)
      .join('')}</dl>`,
  link = (go, text) => `<button class="link" data-go="${go}">${esc(text)}</button>`;
const CROP = {
    grain: 'Corn field',
    plough: 'Ploughed field',
    pasture: 'Pasture',
    roots: 'Root field',
    hay: 'Hay meadow',
  },
  ROAD = {
    road: 'Made road',
    metalled: 'Hard stone road',
    track: 'Track',
    marsh: 'Track over the marsh',
    rail: 'Railway',
  };

// Two lines over the last few years. L: [[colour, [numbers]]]
export function chart(L, { zero } = {}) {
  const all = L.flatMap(l => l[1]).filter(Number.isFinite);
  if (all.length < 4) return '';
  let lo = Math.min(...all, ...(zero ? [0] : [])),
    hi = Math.max(...all, ...(zero ? [0] : []));
  if (hi - lo < 1e-6) hi = lo + 1;
  const pad = (hi - lo) * 0.08;
  lo -= pad;
  hi += pad;
  const y = v => 60 - ((v - lo) / (hi - lo)) * 60,
    d = a =>
      a
        .map((v, i) => `${i ? 'L' : 'M'}${((i / Math.max(1, a.length - 1)) * 300).toFixed(1)} ${y(v).toFixed(1)}`)
        .join('');
  return `<svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">${zero ? `<line x1="0" x2="300" y1="${y(0)}" y2="${y(0)}"/>` : ''}${L.map(([c, a]) => `<path d="${d(a)}" stroke="${c}"/>`).join('')}</svg>`;
}
export const key = L =>
  `<div class="key">${L.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`;
const A = '#8a2f22',
  B = '#47602f';

// How much of a works is running: what the picture shows (state.work, in quarters) if it is there, else last month's
// output against its size
const busy = (w, f) => {
  const k = w.buildings[f.building]?.state?.work ?? Math.min(1, (f.out || 0) / (f.size || 1));
  return k > 0.9 ? 'All' : k > 0.65 ? 'Most' : k > 0.4 ? 'About half' : k > 0.05 ? 'A little' : 'None';
};
export function firmBody(w, f) {
  const r = recipe(f.way),
    out = goodName(r.out),
    b = f.books.at(-1),
    year = f.books.slice(-12),
    sum = k => year.reduce((s, q) => s + k(q), 0),
    party = w.parties[f.owner],
    loans = (w.econ.loans || []).filter(l => l.to === 'firm:' + f.id),
    P = w.econ.prices?.[f.place] || {};
  let o = '';
  if (!f.open) o += `<p class="bad">Shut${f.closed != null ? ` since ${when(f.closed)}` : ''}.</p>`;
  const uses = Object.keys(r.use);
  o += rows([
    ['Makes', `${esc(out)}, up to ${amount(r.out, f.size)} a month`],
    uses.length && ['Uses', esc(uses.map(low).join(', '))],
    f.open && ['Last month', amount(r.out, f.out || 0)],
    f.open && ['At work', busy(w, f)],
    f.open && ['Hands', num(b?.hands ?? f.hands)],
    f.pay && Math.abs(f.pay - 1) > 0.015 && ['Pays', `${Math.round(f.pay * 100)} per cent of the usual wage`],
    P[r.out] && [
      `${esc(out)} ${many(r.out) ? 'fetch' : 'fetches'}`,
      `${exact(each(r.out, b?.price ?? P[r.out]))} a ${unit(r.out)}`,
    ],
  ]);
  if (f.keep) o += `<p>Promised us to keep ${num(f.keep)} hands.</p>`;
  if (b) {
    const goods = q => q.goods * q.out,
      wages = q => q.wages * q.out,
      T = [
        ['Sales', q => q.sales ?? q.price * q.out, 1],
        ['Materials', goods, -1],
        ['Wages', wages, -1],
        ['Upkeep, rates, interest', q => q.keep, -1],
      ],
      cell = x => pounds(x);
    o += `<h3>Books</h3><table><tr><th></th><th>Last month</th><th>${year.length < 12 ? `${year.length} months` : 'A year'}</th></tr>${T.map(([n, k]) => `<tr><td>${n}</td><td>${cell(k(b))}</td><td>${cell(sum(k))}</td></tr>`).join('')}<tr class="sum"><td>${sum(q => q.profit) < 0 ? 'Lost' : 'Left over'}</td><td class="${b.profit < 0 ? 'bad' : ''}">${cell(b.profit)}</td><td class="${sum(q => q.profit) < 0 ? 'bad' : ''}">${cell(sum(q => q.profit))}</td></tr></table>`;
    const five = f.books.slice(-60);
    if (five.length > 5)
      o +=
        chart([
          [A, five.map(q => q.goods + q.wages + q.keep / Math.max(0.01, q.out))],
          [B, five.map(q => q.price)],
        ]) +
        key([
          [B, 'Price'],
          [A, 'Cost'],
        ]);
  }
  o +=
    `<h3>Money</h3>` +
    rows([
      ['In hand', pounds(f.cash)],
      ...loans.map(l => [
        `Owes ${l.from === 'pool' ? 'the savings bank' : l.from === US ? 'us' : l.from === 'outside' ? 'a bank Outside' : esc(owner(w, l.from))}`,
        `${pounds(l.left)} at ${+l.rate.toFixed(1)}%`,
      ]),
    ]);
  if (party && f.owner !== US) o += `<button class="go" data-offer="${esc(f.owner)}">Make an offer</button>`;
  return o;
}
const ownerLine = (w, id) => {
  const p = w.parties[id],
    f = Object.values(w.firms).find(f => f.owner === id);
  return id === US ? 'We do' : f ? link('firm:' + f.id, p.name) : esc(p?.name || id);
};

export function inspect(w, sel) {
  if (sel.firm) {
    const f = w.firms[sel.firm];
    if (!f) return null;
    const b = w.buildings[f.building];
    if (b && b.gone == null) return inspect(w, { building: b.id });
    return `<h2>${esc(firmName(f))}</h2><p class="sub">${esc(w.places[f.place].name)}</p>${firmBody(w, f)}`;
  }
  if (sel.building) {
    const b = w.buildings[sel.building];
    if (!b) return null;
    const p = w.plots[b.plot],
      place = w.places[b.place],
      f = b.firm && w.firms[b.firm],
      on = streetOf(w, p),
      st = b.state || {};
    if (b.gone != null)
      return `<h2>${esc(buildingName(w, b))}</h2><p class="sub">Pulled down in ${when(b.gone)}.</p>${p && p.gone == null ? link('plot:' + p.id, 'The plot') : ''}`;
    let o = `<h2>${esc(buildingName(w, b))}</h2><p class="sub">${esc([on, place.name].filter(Boolean).join(', '))}. Built ${b.built}</p>`;
    const E = w.econ,
      rent = E.rent?.[b.place] ?? E.at?.[b.place]?.rent,
      lived = b.people ? Math.min(b.homes, Math.ceil(b.people / 6.5)) : 0,
      empty = yearsEmpty(b);
    if (st.ruin >= 1) o += `<p class="bad">${st.ruin >= 2 ? 'Falling down.' : 'In bad repair.'}</p>`;
    if (empty && !f)
      o +=
        b.vacated != null && b.built === R.date(w).year && st.empty < 0.75
          ? '<p>New. Nobody in yet.</p>'
          : `<p class="bad">${empty}.</p>`;
    o += rows([
      ['Owner', ownerLine(w, b.owner)],
      b.homes > 0 && ['Homes', num(b.homes)],
      b.homes > 0 && ['People', b.people ? count(b.people, 'person', 'people') : 'Nobody'],
      b.homes > 0 && rent && ['Rent', `${exact(rent)} a home, a month`],
      b.homes > 0 && b.people > 0 && rent && ['Rent a year', `${pounds(lived * rent * 12)}`],
      b.cost && ['Cost', pounds(b.cost)],
      !f &&
        !empty &&
        (b.use === 'shop' || b.use === 'inn') && [b.use === 'inn' ? 'The inn' : 'The shop', st.shut ? 'Shut' : 'Open'],
    ]);
    const M = b.kit === 'market' && E.market?.at?.[b.place];
    if (M && M.building === b.id)
      o +=
        rows([
          ['Pitches', num(M.pitches)],
          ['Taken', num(M.taken)],
          ['Waiting for one', num(M.want)],
          ['A pitch, a month', sterling(E.market.due)],
          ['Paid us last month', pounds(M.dues || 0)],
          ['A stall takes, a month', pounds(M.each || 0)],
        ]) +
        (M.from?.length
          ? `<h3>Who stands here</h3>${rows(M.from.filter(x => x.n > 0).map(x => [esc(`${{ farms: 'Farms', makers: 'Makers', hawkers: 'Hawkers' }[x.what] || x.what}${x.place && x.place !== b.place ? ' from ' + w.places[x.place]?.name : ''}`), num(x.n)]))}`
          : '');
    if (f) o += firmBody(w, f);
    o += `<div data-slot="building"></div>`;
    return o;
  }
  if (sel.plot) {
    const p = w.plots[sel.plot];
    if (!p) return null;
    if (p.building) return inspect(w, { building: p.building });
    const place = w.places[p.place],
      on = streetOf(w, p),
      s = (w.econ.sites || []).find(s => s.plot === p.id && s.kind === 'building'),
      let_ = p.lease && p.lease.until > w.t;
    if (p.gone != null) return `<h2>Old plot</h2><p class="sub">${esc(place.name)}. No longer marked out.</p>`;
    let o =
      `<h2>${s ? 'Being built' : 'Empty plot'}</h2><p class="sub">${esc([on, place.name].filter(Boolean).join(', '))}</p>` +
      rows([
        ['Owner', ownerLine(w, p.owner)],
        ['Size', squareYards(area(p))],
        ['For', USE[p.use] || esc(p.use)],
        let_ && ['Let to', `${esc(owner(w, p.lease.to))} until ${when(p.lease.until)}`],
      ]);
    if (s) {
      const j = jobs(w).find(j => j.site === s),
        done = s.workAll ? 1 - s.work / s.workAll : 0;
      o +=
        `<h3>${esc((s.what || kitName(s.kit, s.homes)).replace(/^./, c => c.toUpperCase()))}</h3>` +
        rows([
          ['For', esc(s.payer.startsWith('firm:') ? w.firms[s.payer.slice(5)]?.name : owner(w, s.payer))],
          ['Done', Math.round(Math.max(0, Math.min(1, done)) * 100) + '%'],
          ['Spent', pounds(s.paid)],
          ['Builders', num(j.men)],
          j.done && ['Finished', doneIn(w, j)],
        ]) +
        (still(w, j) ? `<p class="bad">${esc(still(w, j))}.</p>` : '');
    }
    return o + '<div data-slot="plot"></div>';
  }
  if (sel.field) {
    const f = w.fields[sel.field];
    if (!f) return null;
    return (
      `<h2>${esc(f.name || CROP[f.crop] || 'Field')}</h2><p class="sub">Near ${esc(w.places[f.place].name)}</p>` +
      rows([
        ['Owner', ownerLine(w, f.owner)],
        ['Size', acres(f.ha)],
        [
          'Crop',
          esc(
            {
              grain: 'corn',
              plough: 'ploughed land',
              pasture: 'grass for cattle',
              roots: 'turnips and beet',
              hay: 'hay',
            }[f.crop] || f.crop,
          ),
        ],
      ]) +
      '<div data-slot="field"></div>'
    );
  }
  if (sel.road) {
    const r = w.roads[sel.road];
    if (!r) return null;
    const s = (w.econ.sites || []).find(s => s.road === r.id),
      j = s && jobs(w).find(j => j.site === s);
    return (
      `<h2>${esc(w.places[r.a].name)} to ${esc(w.places[r.b].name)}</h2><p class="sub">${ROAD[r.mode] || r.mode}, ${miles(r.km)}</p>` +
      rows([
        ['Last month', tons(w.econ.links?.[r.id]?.tonnes || 0)],
        ['Condition', r.wear < 0.2 ? 'Good' : r.wear < 0.5 ? 'Fair' : r.wear < 0.75 ? 'Rutted' : 'Very bad'],
      ]) +
      (s
        ? `<p>Work ${Math.round(100 * Math.max(0, 1 - s.work / (s.workAll || s.work || 1)))}% done${j.done ? `, finished ${doneIn(w, j)}` : ''}.</p>${still(w, j) ? `<p class="bad">${esc(still(w, j))}.</p>` : ''}`
        : '') +
      '<div data-slot="road"></div>'
    );
  }
  if (sel.place) return w.places[sel.place] ? town(w, sel.place) : null; // figures/index.mjs
  return null;
}
