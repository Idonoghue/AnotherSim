// Weights, land, distances and prices as people here say them. The record keeps tonnes, hectares, kilometres and
// decimal pounds, and nothing else turns one into the other.
// Weight: a ton is the record's tonne, figure for figure. A real ton is 1.6 per cent heavier, which nobody could tell,
// and so a price times a weight always comes to the sum in the books.
// Land: 1 hectare is 2.471 acres. Distances: miles, yards and feet. Electricity is sold by the unit (1 kWh) and gas by
// the thousand cubic feet.
const Q = ['', '¼', '½', '¾'],
  num = x => Math.round(x).toLocaleString('en-GB'),
  quarters = (x, whole = 20) => {
    if (x >= whole) return num(x);
    const q = Math.max(1, Math.round(x * 4)),
      n = Math.floor(q / 4);
    return `${n || ''}${Q[q % 4]}`;
  },
  one = s => s === '1' || /^[¼½¾]$/.test(s);
export const ACRES = 2.471;
export const acres = ha => {
  const s = quarters(ha * ACRES);
  return `${s} ${one(s) ? 'acre' : 'acres'}`;
}; // '8¼ acres', '156 acres'
export const miles = km => {
  const s = quarters(km * 0.62137);
  return `${s} ${one(s) ? 'mile' : 'miles'}`;
};
export const yards = m => `${num(m * 1.0936)} yards`,
  feet = m => num(m * 3.2808),
  squareYards = m2 => `${num(m2 * 1.196)} square yards`;
export const perAcre = x => x / ACRES; // what is so much a hectare, an acre

const OTHER = {
  power: { unit: '1,000 units', units: 'thousand units', k: 1 },
  gas: { unit: '1,000 cubic feet', units: 'thousand cubic feet', k: 35.315 },
};
export const unit = g => OTHER[g]?.unit || 'ton',
  units = g => OTHER[g]?.units || 'tons'; // 'a ton', 'tons'
export const quantity = (g, q) => q * (OTHER[g]?.k || 1),
  each = (g, price) => price / (OTHER[g]?.k || 1); // the figure to show, for so much of a good and for its price
const figure = q => (q >= 100 ? num(q) : String(+q.toPrecision(2)));
export const amount = (g, q) => {
  const s = figure(quantity(g, q));
  return OTHER[g]
    ? `${num(+(quantity(g, q) * 1000).toPrecision(3))} ${OTHER[g].units.replace('thousand ', '')}`
    : `${s} ${s === '1' ? 'ton' : 'tons'}`;
}; // '12 tons', '430,000 cubic feet'
export const tons = (q, exactly) => {
  const s = exactly ? (+q.toFixed(2)).toLocaleString('en-GB') : figure(q);
  return `${s} ${s === '1' ? 'ton' : 'tons'}`;
}; // exactly: a figure in a bargain, as it was made

// '5¼ per cent'. A rate that isn't in quarters keeps its decimals
export const percent = r => {
  const q = r * 4;
  return `${Math.abs(q - Math.round(q)) < 0.004 ? (r === 0 ? '0' : quarters(r, 1e9)) : +r.toFixed(2)} per cent`;
};
// Parts of a whole: 'three quarters', '35 per cent'. And how long: 'two years', 'nine months'
const PARTS = {
    1: 'all',
    0.9: 'nine tenths',
    0.8: 'four fifths',
    0.75: 'three quarters',
    0.7: 'seven tenths',
    0.6: 'three fifths',
    0.5: 'half',
    0.4: 'two fifths',
    0.3: 'three tenths',
    0.25: 'a quarter',
    0.2: 'a fifth',
    0.1: 'a tenth',
    0.05: 'a twentieth',
  },
  SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const part = x => PARTS[+x.toFixed(4)] || `${+(x * 100).toFixed(1)} per cent`,
  count = n => SMALL[n] || num(n); // exact, both
export const lasting = n =>
  n === 1
    ? 'a month'
    : n === 12
      ? 'a year'
      : n % 12 === 0
        ? `${count(n / 12)} years`
        : n === 18
          ? 'eighteen months'
          : `${count(n)} months`;
// The same for a sentence written before this was here, or by somebody who forgot
export const oldUnits = s =>
  String(s)
    .replace(/\b([\d,]+(?:\.\d+)?) hectares?\b/g, (_, n) => acres(+n.replace(/,/g, '')))
    .replace(/\bhectare\b/g, 'acre')
    .replace(/\b([\d,]+(?:\.\d+)?) km\b/g, (_, n) => miles(+n.replace(/,/g, '')))
    .replace(/\btonne(s?)\b/g, 'ton$1');
