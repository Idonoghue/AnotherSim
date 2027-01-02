// What a town's sheet says, read from the record and the books: tabs(world, place, quote) -> [{ id, name, layer,
// figures, chart, bars, does }]. No drawing and no page here, so that it can be tested in Node.
//   figure: { id, name, value, note?, big?, wide?, n?, show?: [layer, filter] }      n: how many things it says there
//   are, and so how many show() lights
//   chart:  { rows: [{ t, v: [...] }], lines: [{ name, end, dye }], least: the lowest top of the scale, says(v), bands?
//   }
//   bars:   { name, rows: [{ id, name, value, v, n?, show?, go? }] }                 v: how long the bar is
//   does:   [{ id, name, what }]                                                      what pressing it does is in
//   index.mjs
import * as R from '../../record.mjs';
import { lit, houseCost } from '../../sim/index.mjs';
import { name as goodName } from '../../trade/goods.mjs';
import { num, pounds, sterling, when, count, firmName, US } from '../words.mjs';
const sum = L => L.reduce((s, x) => s + x, 0);
export const percent = x => (x > 0 && x < 0.005 ? 'under 1%' : Math.round(x * 100) + '%');
// as inspect.mjs and layers/roads.mjs have it
export const state = x => (x < 0.2 ? 'Good' : x < 0.5 ? 'Fair' : x < 0.75 ? 'Rutted' : 'Very bad');

// The last ten years, a row a month. now: what the sheet says today, which may have moved since the month was closed
function years(w, place, of, now) {
  const L = (w.econ.history || [])
    .slice(-120)
    .filter(h => h.places?.[place])
    .map(h => ({ t: h.t, v: of(h.places[place]) }))
    .filter(q => q.v.every(Number.isFinite));
  if (L.length) L[L.length - 1] = { ...L.at(-1), v: now };
  return L;
}
// How many live here, and how many more or fewer than a year ago
export function people(w, place) {
  const now = R.totals(w, place).people,
    H = (w.econ.history || []).filter(h => h.places?.[place]),
    old = H.filter(h => h.t <= w.t - 13).at(-1) || H[0];
  if (!old || old.t > w.t - 2) return { now };
  const d = now - old.places[place].people;
  return { now, d, since: old.t === w.t - 13 ? 'in a year' : `since ${when(old.t + 1)}` };
}

// Hands a works had last month, with its office and its carts; the books say it even for one that has just shut
export const handsOf = (w, f) => {
  const b = f.books?.at(-1);
  return b && b.t === w.t - 1
    ? b.hands
    : f.open
      ? Math.round((f.hands || 0) + (f.office || 0) + (f.side?.work ? f.sideHands || 0 : 0))
      : 0;
};
function work(w, place) {
  const E = w.econ,
    a = E.at[place] || {},
    rate = a.want ? a.idle / a.want : 0,
    idle = Math.round(a.idle || 0),
    open = Math.round(a.open || 0),
    fronts = R.buildingsIn(w, place).filter(b => (b.use === 'shop' || b.use === 'inn') && lit(b)).length,
    relief = (E.relief || []).filter(r => r.place === place && r.until > w.t),
    firms = Object.values(w.firms)
      .filter(f => f.place === place)
      .map(f => ({ f, n: handsOf(w, f) }));
  // a works still being built has no house yet, only a plot
  const rising = f => (E.sites || []).find(s => s.firm === f.id && s.kind === 'building'),
    stands = f => f.building && w.buildings[f.building]?.gone == null;
  const rows = firms
      .filter(q => stands(q.f) || rising(q.f))
      .map(({ f, n }) => ({
        id: f.id,
        name: firmName(f),
        value: f.open ? num(n) : stands(f) ? 'Shut' : 'Building',
        v: f.open ? n : 0,
        n: 1,
        show: stands(f) ? ['work', { firm: f.id, place }] : ['ownership', { plot: rising(f).plot }],
        go: 'firm:' + f.id,
      })),
    shops = Math.round(a.shops?.at || 0),
    carters = Math.round(a.carters?.hands || 0),
    poor = Math.round(sum(relief.map(r => r.at || 0)));
  if (fronts)
    rows.push({
      id: 'shops',
      name: count(fronts, 'shop'),
      value: num(shops),
      v: shops,
      n: fronts,
      show: ['trade', { tone: 'open', place }],
    });
  if (carters) rows.push({ id: 'carters', name: 'Carters', value: num(carters), v: carters });
  if (poor) rows.push({ id: 'relief', name: 'Relief work', value: num(poor), v: poor });
  const rest = Math.round(a.jobs || 0) - sum(firms.map(q => q.n)) - shops - carters - poor;
  if (rest > 0) rows.push({ id: 'rest', name: 'Public and building work', value: num(rest), v: rest });
  rows.sort((p, q) => q.v - p.v);
  const now = [rate];
  return {
    id: 'work',
    name: 'Work',
    layer: 'work',
    figures: [
      { id: 'idle', name: 'Unemployed', value: percent(rate), note: count(idle, 'person', 'people'), big: true },
      { id: 'open', name: 'Places unfilled', value: num(open) },
      { id: 'wage', name: 'Month’s pay', value: sterling(E.wage) },
    ],
    chart: {
      rows: years(w, place, h => [(h.idle || 0) / Math.max(1, h.want ?? h.idle + h.jobs)], now),
      lines: [{ name: 'Unemployed', end: percent(rate), dye: 'red' }],
      least: 0.05,
      says: percent,
    },
    bars: { name: 'Hands employed', rows },
    does: [
      {
        id: 'relief',
        name: 'Relief work',
        what: relief.length
          ? `${num(sum(relief.map(r => r.hands)))} taken on until ${when(Math.max(...relief.map(r => r.until)))}. More: ${sterling(E.wage * 0.85)} each, a month.`
          : `Mends the roads. ${sterling(E.wage * 0.85)} each, a month.`,
      },
      { id: 'works', name: 'Build a works', what: 'New jobs. Priced once a plot is chosen.' },
    ],
  };
}
function homes(w, place) {
  const E = w.econ,
    a = E.at[place] || {},
    B = R.buildingsIn(w, place).filter(b => b.homes),
    n = f => sum(B.filter(f).map(b => b.homes)),
    T = R.totals(w, place),
    full = n(b => b.people > b.homes * 6),
    worn = n(b => b.state.ruin >= 1),
    free = R.plotsIn(w, place).filter(p => !p.building && p.owner === US).length,
    rent = E.rent?.[place],
    lived = sum(B.map(b => (b.people ? Math.min(b.homes, Math.ceil(b.people / 4.5)) : 0))),
    share = a.inc && lived ? (rent * (1 + E.rates)) / (a.inc / lived) : null;
  return {
    id: 'homes',
    name: 'Homes',
    layer: 'homes',
    figures: [
      {
        id: 'empty',
        name: 'Empty homes',
        value: num(T.empty),
        note: `of ${num(T.homes)}`,
        big: true,
        n: T.empty,
        show: ['homes', { tone: 'empty', place }],
      },
      { id: 'crowded', name: 'Crowded', value: num(full), n: full, show: ['crowding', { tone: 'crowded', place }] },
      { id: 'worn', name: 'In bad repair', value: num(worn), n: worn, show: ['homes', { tone: 'worn', place }] },
      ...(share == null ? [] : [{ id: 'rent', name: 'Rent and rates', value: percent(share), note: 'of pay' }]),
      {
        id: 'plots',
        name: 'Our free plots',
        value: num(free),
        n: free,
        show: ['ownership', { tone: 'ours', free: true, place }],
      },
    ],
    chart: {
      rows: years(w, place, h => [h.bare, h.full], [T.empty, full]),
      lines: [
        { name: 'Empty', end: num(T.empty), dye: 'blue' },
        { name: 'Crowded', end: num(full), dye: 'red' },
      ],
      least: 10,
      says: num,
    },
    does: [
      free
        ? {
            id: 'homes',
            name: 'Build homes',
            what: `A cottage is about ${pounds(houseCost(w, place, 'cottage'))}. Choose a plot.`,
          }
        : { id: 'streets', name: 'Lay out streets', what: 'New plots. Priced once a spot is chosen.' },
    ],
  };
}
function trade(w, place) {
  const E = w.econ,
    F = R.buildingsIn(w, place).filter(b => b.use === 'shop' || b.use === 'inn'),
    open = F.filter(lit).length,
    shut = F.length - open,
    M = E.market?.at?.[place],
    sent = {},
    H = (E.history || []).at(-1)?.places?.[place],
    took = H ? H.takings : Math.round(E.at[place]?.shops?.takings || 0);
  for (const [k, q] of Object.entries(E.moved || {})) {
    const [from, , g] = k.split('>');
    if (from === place) sent[g] = (sent[g] || 0) + q * (E.prices[place][g] || 0);
  }
  const L = Object.entries(sent)
      .filter(q => q[1] >= 0.5)
      .sort((p, q) => q[1] - p[1]),
    all = sum(L.map(q => q[1]));
  return {
    id: 'trade',
    name: 'Trade',
    layer: 'trade',
    figures: [
      { id: 'took', name: 'Spent in shops', value: pounds(took), note: 'a month', big: true },
      { id: 'open', name: 'Shops open', value: num(open), n: open, show: ['trade', { tone: 'open', place }] },
      { id: 'shut', name: 'Shops shut', value: num(shut), n: shut, show: ['trade', { tone: 'shut', place }] },
      ...(M
        ? [
            {
              id: 'stalls',
              name: 'Stalls let',
              value: num(M.taken),
              note: `of ${num(M.pitches)}`,
              n: M.taken,
              show: ['trade', { tone: 'stalls', place }],
            },
          ]
        : []),
      { id: 'sent', name: 'Goods sent out', value: pounds(all) },
    ],
    chart: {
      rows: years(w, place, h => [h.takings], [took]),
      lines: [{ name: 'Spent in shops', end: pounds(took), dye: 'blue' }],
      least: 100,
      says: pounds,
    },
    bars: {
      name: 'Sent out, a month',
      rows: L.slice(0, 4).map(([g, x]) => ({ id: g, name: goodName(g), value: pounds(x), v: x })),
    },
    does: [
      { id: 'offer', name: 'Offer to the shopkeepers', what: 'A blank contract. Free until both sign.' },
      ...(M
        ? [{ id: 'dues', name: 'Market dues', what: `Now ${sterling(E.market.due)} a stall, a month, to us.` }]
        : []),
    ],
  };
}
function services(w, place) {
  const E = w.econ,
    S = R.buildingsIn(w, place).filter(b => b.kit === 'school'),
    open = S.filter(b => !b.state.shut).length,
    L = Object.values(w.roads).filter(r => r.mode !== 'rail' && (r.a === place || r.b === place)),
    wear = L.length ? sum(L.map(r => (r.wear || 0) * r.km)) / sum(L.map(r => r.km)) : 0,
    crew = E.crew || {},
    at = (id, k, name) => ({ id, name, value: percent(crew[k] ?? 1), wide: true });
  return {
    id: 'services',
    name: 'Services',
    layer: 'roads',
    figures: [
      { id: 'roads', name: 'Roads', value: state(wear), big: true },
      {
        id: 'schools',
        name: 'Schools open',
        value: num(open),
        note: `of ${num(S.length)}`,
        wide: true,
        n: open,
        show: ['schools', { tone: 'open', place }],
      },
      at('teachers', 'schools', 'Teachers at work, all towns'),
      at('water', 'water', 'Water men at work, all towns'),
      at('menders', 'roads', 'Road men at work, all towns'),
    ],
    chart: {
      rows: years(w, place, h => [h.wear == null ? NaN : 1 - h.wear], [1 - wear]),
      lines: [{ name: 'Roads', end: state(wear), dye: 'blue' }],
      bands: [
        [0.8, 1, 'Good'],
        [0.5, 0.8, 'Fair'],
        [0.25, 0.5, 'Rutted'],
        [0, 0.25, 'Very bad'],
      ],
      says: v => state(1 - v),
    },
    bars: {
      name: 'Roads from here',
      rows: L.map(r => ({
        id: r.id,
        name: `To ${w.places[r.a === place ? r.b : r.a].name}`,
        value: state(r.wear || 0),
        v: 1 - (r.wear || 0),
        of: 1,
        n: 1,
        show: ['roads', { road: r.id }],
        go: 'road:' + r.id,
      })).sort((p, q) => p.v - q.v),
    },
    does: [
      {
        id: 'roads',
        name: 'Spend on roads',
        what: `All towns: ${pounds(E.budget?.roads || 0)} a month. ${pounds(E.roadsNeed || 0)} holds them steady.`,
      },
    ],
  };
}
export const TABS = { work, homes, trade, services };
