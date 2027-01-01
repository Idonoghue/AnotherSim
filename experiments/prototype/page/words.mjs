// How the page says things: money, dates, names. Nothing here decides anything.
import { G, called } from '../core/game.mjs';
import { date } from '../core/time.mjs';
import { oldUnits } from './units.mjs';
export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export const US = 'administration';
export const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
// The page shows one game at a time, and a month is that game's. main.mjs says which
let shown = {};
export const show = w => {
  shown = w;
};
export const dateAt = t => date(shown, t);
// { year, month } in words
export const dated = ({ year, month }, short) => `${short ? MONTHS[month].slice(0, 3) : MONTHS[month]} ${year}`;
export const when = (t, short) => dated(dateAt(t), short);
// The day, part of the way (0 to 1) through a month: 'Tue 1 March 1904'. The real calendar, so 1904 is a leap year.
export const dayOf = (t, part = 0) => {
  const { year: y, month: m } = dateAt(t),
    d =
      1 +
      Math.min(
        new Date(Date.UTC(y, m + 1, 0)).getUTCDate() - 1,
        Math.floor(part * new Date(Date.UTC(y, m + 1, 0)).getUTCDate()),
      );
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(y, m, d)).getUTCDay()]} ${d} ${MONTHS[m]} ${y}`;
};
export const num = x => Math.round(x).toLocaleString('en-GB');
export const pounds = x => (x < -0.5 ? '−' : '') + '£' + Math.round(Math.abs(x)).toLocaleString('en-GB');
// Before 1971: 12 pence to the shilling, 20 shillings to the pound. shillings(.56) is '11s 2½d', a rate in the pound to
// the nearest halfpenny.
export const shillings = x => {
  const h = Math.round(x * 480),
    s = Math.floor(h / 24),
    d = Math.floor((h % 24) / 2),
    half = h % 2 ? '½' : '';
  return !h ? 'Nothing' : [s ? s + 's' : '', d || half ? (d || '') + half + 'd' : ''].filter(Boolean).join(' ');
};
// A price: '£124 15s', '£7 11s 5d', '£7 0s 5d'. To the shilling from £20 up, to the penny below.
export const sterling = x => {
  const d = x >= 20 ? Math.round(x * 20) * 12 : Math.round(x * 240),
    p = Math.floor(d / 240),
    s = Math.floor((d % 240) / 12),
    q = d % 12;
  return (
    [p ? '£' + p.toLocaleString('en-GB') : '', s || (p && q) ? s + 's' : '', q ? q + 'd' : '']
      .filter(Boolean)
      .join(' ') || 'nothing'
  );
};
export const exact = x => (x < 0 ? '−' : '') + sterling(Math.abs(x));
// The same in a sentence that has decimal money in it, with old weights and measures put right. Any number with a
// decimal point is a price, unless it is a rate of interest or a weight.
export const told = s =>
  oldUnits(s)
    .replace(/\b(pay (?:us|them) )(\d[\d,]*)(?= now\b)/g, '$1£$2')
    .replace(/£?\b(\d[\d,]*\.\d+)(?!\d| ?(?:per cent|%|tons?\b|acres?\b|miles?\b|thousand\b|times\b))/g, (_, n) =>
      sterling(+n.replace(/,/g, '')),
    );
export const count = (n, one, many = one + 's') => `${num(n)} ${Math.round(n) === 1 ? one : many}`;
const cap = s => s[0].toUpperCase() + s.slice(1);

const KIT = {
  cottage: 'Cottage',
  villa: 'Villa',
  shop: 'Shop',
  inn: 'Inn',
  church: 'Church',
  school: 'School',
  station: 'Railway station',
  market: 'Market place',
  barn: 'Barn',
  farmyard: 'Farmyard',
  common: 'Pump and sties',
  mill: 'Mill',
  pit: 'Pit',
  kiln: 'Kiln',
  foundry: 'Foundry',
  brewery: 'Brewery',
};
export const kitName = (kit, homes) =>
  kit === 'terrace' ? (homes > 1 ? `Row of ${num(homes)} houses` : 'Terrace') : KIT[kit] || cap(called(kit));
const WAY = {
  coal: 'colliery',
  ore: 'ore pit',
  clay: 'clay pit',
  stone: 'quarry',
  sand: 'sand pit',
  salt: 'salt works',
};
export const firmName = f =>
  G.land[f.way] || f.name.toLowerCase().endsWith(called(f.way)) ? f.name : `${f.name} ${WAY[f.way] || called(f.way)}`;
export const buildingName = (w, b) =>
  b.name || (b.firm && w.firms[b.firm] ? firmName(w.firms[b.firm]) : kitName(b.kit, b.homes));
export const owner = (w, id) => (id === US ? 'The Administration' : w.parties[id]?.name || id);
export const USE = {
  home: 'homes',
  shop: 'a shop',
  inn: 'an inn',
  works: 'a works',
  farm: 'a farm',
  civic: 'public use',
  open: 'open ground',
};
export const streetOf = (w, p) => {
  const s = p && w.streets?.[p.on];
  return (
    s?.name ||
    (s?.road && w.roads[s.road]
      ? `${w.places[w.roads[s.road].a === p.place ? w.roads[s.road].b : w.roads[s.road].a]?.name} road`
      : '')
  );
};
export const area = p => {
  let a = 0;
  p.poly.forEach(([x, y], i) => {
    const [u, v] = p.poly[(i + 1) % p.poly.length];
    a += x * v - u * y;
  });
  return Math.abs(a / 2);
};
export const middle = p => {
  let x = 0,
    y = 0;
  for (const q of p.poly) {
    x += q[0];
    y += q[1];
  }
  return [x / p.poly.length, y / p.poly.length];
};
export const yearsEmpty = b => {
  const e = b.state?.empty || 0;
  return !e ? '' : e < 0.75 ? 'Empty for a few months' : e < 1.4 ? 'Empty for a year' : `Empty for ${num(e)} years`;
};
