// What an entry must look like, for whoever has no TypeScript: the player's machine. The same fields as in contracts/,
// and tools/packs-check.mjs holds the two together.
//   'number' 'text' 'flag' 'pair' 'years' 'any'     [..., ...] one of these
//   'goods' 'kits' ...   the name of an entry there      'of goods'   a number for each of some goods
//   ? at the end: it may be left out
const ENTRY = { from: 'number?', until: 'number?', like: 'same?' };
const HOWS = ['person', 'company', 'farm'];
export const SHAPES = {
  goods: { price: 'number', travels: ['heavy', 'light', 'local'], bought: 'number?', swings: 'number?', ...ENTRY },
  land: {
    gives: 'goods',
    tonnes: 'number',
    work: 'number',
    begin: 'number?',
    bears: 'pair?',
    field: 'text?',
    ...ENTRY,
  },
  trades: {
    makes: 'goods',
    uses: 'of goods?',
    also: 'of goods?',
    work: 'number',
    hands: 'number',
    plant: 'number?',
    digs: 'text?',
    kit: 'kits',
    small: 'kits?',
    ...ENTRY,
  },
  kits: {
    size: 'pair',
    stretch: 'pair?',
    whole: 'flag?',
    for: ['home', 'shop', 'inn', 'works', 'farm', 'civic', 'open', '?'],
    is: 'any?',
    homes: 'any?',
    cost: 'any?',
    styles: 'any?',
    settles: 'number?',
    ...ENTRY,
  },
  owners: { name: 'text', kind: [...HOWS, '?'], age: 'number?', cash: 'number?', works: 'any?' },
  regions: {
    name: 'text',
    size: 'pair',
    river: 'any?',
    brook: 'any?',
    rail: 'any?',
    hills: 'any?',
    marsh: 'any?',
    ground: 'any?',
    places: 'any',
    roads: 'any',
  },
  scenarios: {
    name: 'text',
    about: 'text?',
    region: 'regions',
    starts: 'pair',
    ends: 'number?',
    wage: 'number',
    bank: 'number',
    us: 'any',
    owners: 'any?',
    changes: 'any?',
  },
  drawings: null, // a function
  layers: { name: 'text', unit: 'text?', legend: 'any', paint: 'code' },
  sheets: { of: ['place'], name: 'text', layer: 'layers?', read: 'code' },
  acts: { plan: 'code' },
  steps: { after: 'text?', before: 'text?', instead: 'text?', writes: 'any', run: 'code' },
  events: { month: 'number?', when: 'code', tells: 'any' },
};
export const DATA = ['goods', 'land', 'trades', 'kits', 'owners', 'regions', 'scenarios'];
const num = x => typeof x === 'number' && Number.isFinite(x);
const IS = {
  number: num,
  text: x => typeof x === 'string' && x !== '',
  flag: x => typeof x === 'boolean',
  pair: x => Array.isArray(x) && x.length === 2 && x.every(num),
  code: x => typeof x === 'function',
  any: x => x != null,
};
// What is wrong with an entry, in words, each with the field. has(kind, id): is there such an entry?
export function faults(kind, e, has) {
  const shape = SHAPES[kind];
  if (!shape) return typeof e === 'function' ? [] : [['', 'should be a function that draws']];
  if (!e || typeof e !== 'object') return [['', 'should be an entry in { }']];
  const bad = [];
  for (const k in e) if (!(k in shape)) bad.push([k, `isn't known. Known are ${Object.keys(shape).join(', ')}`]);
  for (const [k, s] of Object.entries(shape)) {
    const free = Array.isArray(s) ? s.includes('?') : s.endsWith('?'),
      t = Array.isArray(s) ? s.filter(x => x !== '?') : s.replace('?', ''),
      v = e[k];
    if (v === undefined) {
      if (!free) bad.push([k, `is missing. It should be ${Array.isArray(t) ? t.join(' or ') : say(t)}`]);
    } else if (Array.isArray(t)) {
      if (!t.includes(v)) bad.push([k, `is ${JSON.stringify(v)}. It should be ${t.join(' or ')}`]);
    } else if (t.startsWith('of ')) {
      for (const [id, n] of Object.entries(v || {}))
        if (!has(t.slice(3), id)) bad.push([`${k}.${id}`, `is no entry in ${t.slice(3)}`]);
        else if (!num(n)) bad.push([`${k}.${id}`, 'should be a number']);
    } else if (IS[t]) {
      if (!IS[t](v)) bad.push([k, `is ${JSON.stringify(v)}. It should be ${say(t)}`]);
    } else if (!has(t === 'same' ? kind : t, v))
      bad.push([k, `is ${JSON.stringify(v)}, which is no entry in ${t === 'same' ? kind : t}`]);
  }
  return bad;
}
const say = t =>
  ({
    number: 'a number',
    text: 'text',
    flag: 'true or false',
    pair: 'two numbers in [ ]',
    code: 'a function',
    any: 'there',
  })[t] || (t.startsWith('of ') ? `a number for each of some ${t.slice(3)}` : `the name of an entry in ${t}`);
