// What an entry must look like, for a machine without TypeScript. The same fields as in contracts/, and
// tools/packs-check.mjs holds the two together.
//   'field?'                may be left out
//   'number' 'text' ...     see IS below. 'year': a number from 1000 to 3000
//   'goods' 'trades|land'   the name of an entry there. 'same': of one in this very registry
//   [a, b]                  one of these words
//   { }                     an entry inside the entry. { '*': x }: any names, each with an x
//   each(x)                 a list of them
//   of('goods')             a number for each of some goods
const each = x => ({ '[]': x }); // under names that no field has
const of = kind => ({ '#': kind });
const ENTRY = { 'from?': 'year', 'until?': 'year', 'like?': 'same' };
const OWNER = {
  name: 'text',
  'kind?': ['person', 'company', 'farm'],
  'age?': 'number',
  'cash?': 'number',
  'works?': { trade: 'trades|land', 'place?': 'text', 'size?': 'positive', 'work?': 'positive' },
};
const USES = ['home', 'shop', 'inn', 'works', 'farm', 'civic', 'open'];
export const SHAPES = {
  goods: {
    price: 'positive',
    travels: ['heavy', 'light', 'local'],
    'bought?': 'number',
    'swings?': 'number',
    ...ENTRY,
  },
  land: {
    gives: 'goods',
    tonnes: 'positive',
    work: 'positive',
    'begin?': 'number',
    'bears?': 'pair',
    'field?': 'text',
    ...ENTRY,
  },
  trades: {
    makes: 'goods',
    'uses?': of('goods'),
    'also?': of('goods'),
    work: 'positive',
    hands: 'positive',
    'plant?': 'positive',
    'digs?': 'text',
    kit: 'kits',
    'small?': 'kits',
    ...ENTRY,
  },
  kits: {
    size: 'pair',
    'stretch?': 'pair',
    'whole?': 'flag',
    'for?': USES,
    'is?': each('text'),
    'homes?': 'any',
    'cost?': { work: 'number', brick: 'number', other: 'number' },
    'styles?': { '*': 'pair' },
    'settles?': 'number',
    ...ENTRY,
  },
  owners: OWNER,
  regions: {
    name: 'text',
    size: 'pair',
    'river?': { line: each('pair'), 'wide?': 'number', 'weir?': 'number' },
    'brook?': each('pair'),
    'rail?': each('pair'),
    'hills?': each('numbers'),
    'marsh?': each('numbers'),
    'ground?': 'any',
    places: {
      '*': {
        name: 'text',
        at: 'pair',
        homes: 'positive',
        'town?': 'any',
        'station?': 'flag',
        'mix?': 'any',
        'shops?': 'number',
      },
    },
    roads: 'any',
  },
  scenarios: {
    name: 'text',
    'about?': 'text',
    region: 'regions',
    starts: 'pair',
    'ends?': 'year',
    wage: 'positive',
    bank: 'positive',
    us: { cash: 'number', debt: 'number' },
    'owners?': { '*': OWNER },
    'changes?': 'any',
  },
  drawings: 'code',
  layers: {
    name: 'text',
    'unit?': 'text',
    legend: each({ tone: 'text', name: 'text', wash: 'text', 'find?': 'flag' }),
    paint: 'code',
  },
  sheets: { of: ['place'], name: 'text', 'layer?': 'layers', read: 'code' },
  acts: { plan: 'code' },
  steps: { 'after?': 'text', 'before?': 'text', 'instead?': 'text', writes: each('text'), run: 'code' },
  events: { 'month?': 'number', 'after?': 'number', 'from?': 'text', when: 'code', tells: 'any' },
};
export const MANIFEST = {
  id: 'id',
  name: 'text',
  version: 'version',
  'needs?': { '*': 'text' },
  'renamed?': { '*': 'text' },
  'changes?': { '*': 'any' },
};
export const KINDS = Object.keys(SHAPES);
export const DATA = ['goods', 'land', 'trades', 'kits', 'owners', 'regions', 'scenarios']; // what pack.json may hold

const num = x => typeof x === 'number' && Number.isFinite(x);
const IS = {
  number: [num, 'a number'],
  positive: [x => num(x) && x > 0, 'a number above 0'],
  year: [x => num(x) && x > 1000 && x < 3000, 'a year, such as 1908'],
  text: [x => typeof x === 'string' && x !== '', 'text'],
  flag: [x => typeof x === 'boolean', 'true or false'],
  pair: [x => Array.isArray(x) && x.length === 2 && x.every(num), 'two numbers, such as [30, 26]'],
  numbers: [x => Array.isArray(x) && x.every(num), 'a list of numbers'],
  code: [x => typeof x === 'function', 'a function'],
  id: [x => /^[a-z][a-z0-9-]*$/.test(x), 'small letters, digits and dashes, such as "cider"'],
  version: [x => /^\d+\.\d+\.\d+$/.test(x), 'three numbers, such as "1.0.0"'],
  any: [x => x != null, 'there'],
};
const show = x => (typeof x === 'function' ? 'a function' : (JSON.stringify(x) ?? 'nothing'));

// How far apart two words are, in letters put in, taken out, changed or swapped
function apart(a, b) {
  const D = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) D[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1);
    }
  return D[a.length][b.length];
}
const last = s => s.split(':').at(-1).toLowerCase();
/** 'Did you mean "brewery"?', or what there is, if nothing comes near. */
export function meant(word, among, what = 'There are') {
  const w = last(String(word));
  const near = among
    .map(a => [
      a,
      last(a) === w
        ? 0
        : (last(a).includes(w) || w.includes(last(a))) && Math.min(w.length, last(a).length) > 2
          ? 0.9
          : apart(w, last(a)),
    ])
    .filter(([, d]) => d <= Math.max(1, Math.floor(w.length / 3)))
    .sort((a, b) => a[1] - b[1]);
  if (near.length) return `Did you mean "${near[0][0]}"?`;
  const some = among.slice(0, 12);
  return some.length
    ? `${what} ${some.join(', ')}${among.length > some.length ? ` and ${among.length - some.length} more` : ''}`
    : '';
}

// What is wrong with an entry: [{ at: 'uses.aples', found, want, help }]. names(kind): all entries of a kind
export function faults(kind, e, names) {
  const bad = [];
  const see = (x, s, at) => {
    const say = (found, want, help = '') => bad.push({ at, found, want, help });
    if (Array.isArray(s)) {
      if (!s.includes(x)) say(show(x), `one of ${s.join(', ')}`, typeof x === 'string' ? meant(x, s) : '');
    } else if (typeof s === 'string' && IS[s]) {
      const quoted = ['number', 'positive', 'year'].includes(s) && typeof x === 'string' && num(+x);
      if (!IS[s][0](x)) say(show(x), IS[s][1], quoted ? 'Write it without the quotes' : '');
    } else if (typeof s === 'string') {
      const kinds = s === 'same' ? [kind] : s.split('|');
      const all = kinds.flatMap(names);
      if (!all.includes(x)) say(show(x), `the name of an entry in ${kinds.join(' or ')}`, meant(x, all));
    } else if (s['[]']) {
      if (!Array.isArray(x)) say(show(x), 'a list in [ ]');
      else x.forEach((y, i) => see(y, s['[]'], `${at}[${i}]`));
    } else if (s['#']) {
      if (!x || typeof x !== 'object' || Array.isArray(x))
        say(show(x), `a number for each of some ${s['#']}, such as { "coal": 0.2 }`);
      else
        for (const [id, n] of Object.entries(x)) {
          const all = names(s['#']);
          if (!all.includes(id))
            bad.push({
              at: `${at}.${id}`,
              found: show(id),
              want: `the name of an entry in ${s['#']}`,
              help: meant(id, all),
            });
          else if (!num(n) || n < 0) bad.push({ at: `${at}.${id}`, found: show(n), want: 'a number', help: '' });
        }
    } else {
      if (!x || typeof x !== 'object' || Array.isArray(x)) return say(show(x), 'an entry in { }');
      const fields = Object.keys(s);
      const known = fields.map(f => f.replace('?', ''));
      const path = k => (at ? `${at}.${k}` : k);
      for (const k in x)
        if (!known.includes('*') && !known.includes(k))
          bad.push({ at: path(k), found: `a field "${k}"`, want: `one of ${known.join(', ')}`, help: meant(k, known) });
      for (const f of fields) {
        const k = f.replace('?', '');
        if (k === '*') for (const j in x) see(x[j], s[f], path(j));
        else if (x[k] !== undefined) see(x[k], s[f], path(k));
        else if (!f.endsWith('?')) bad.push({ at: path(k), found: 'nothing', want: wants(s[f]), help: '' });
      }
    }
  };
  see(e, kind === 'pack' ? MANIFEST : SHAPES[kind], '');
  return bad;
}
const wants = s =>
  Array.isArray(s)
    ? `one of ${s.join(', ')}`
    : typeof s === 'string'
      ? (IS[s]?.[1] ?? `the name of an entry in ${s.replace('|', ' or ')}`)
      : s['[]']
        ? 'a list in [ ]'
        : s['#']
          ? `a number for each of some ${s['#']}`
          : 'an entry in { }';
