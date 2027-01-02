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
const YEARS = { 'from?': 'number', 'usual?': 'number', 'fading?': 'number', 'until?': 'number', 'seldom?': 'number' };
const TIMELINE = { 'timeline?': 'timelines|any', 'known?': of('timelines') };
const CHOSEN = { 'years?': YEARS, ...TIMELINE, 'needs?': each('goods'), 'often?': 'number' };
const ENTRY = { ...CHOSEN, 'like?': 'same' };
const DEED = {
  'in?': 'number',
  'months?': 'number',
  'strands?': each('text'),
  'pace?': 'number',
  'at?': 'number',
  'short?': 'any',
  'divert?': 'timelines',
  'year?': 'number',
};
const OWNER = {
  name: 'text',
  'kind?': ['person', 'company', 'farm'],
  'age?': 'number',
  'cash?': 'number',
  'works?': { trade: 'trades|land', 'place?': 'text', 'size?': 'positive', 'work?': 'positive', 'built?': 'year' },
};
const USES = ['home', 'shop', 'inn', 'works', 'farm', 'civic', 'open'];
export const SHAPES = {
  goods: { price: 'curve', travels: ['heavy', 'light', 'local'], 'bought?': 'curve', 'swings?': 'number', ...ENTRY },
  land: {
    gives: 'goods',
    tonnes: 'curve',
    work: 'curve',
    'begin?': 'number',
    'bears?': 'pair',
    'field?': 'text',
    ...ENTRY,
  },
  trades: {
    makes: 'goods',
    'uses?': of('goods'),
    'also?': of('goods'),
    work: 'curve',
    hands: 'curve',
    'plant?': 'positive',
    'digs?': 'text',
    kit: 'kits',
    'small?': 'kits',
    'front?': 'text',
    ...ENTRY,
  },
  kits: {
    size: 'pair',
    'stretch?': 'pair',
    'whole?': 'flag',
    'for?': USES,
    'is?': each('text'),
    'homes?': 'any',
    'cost?': { work: 'number', brick: 'number', other: 'number', 'homes?': 'positive' },
    'kinds?': { '*': 'positive' },
    'rails?': 'pair',
    'styles?': { '*': { ...CHOSEN, 'like?': 'text', 'numbers?': 'any', 'front?': 'number', 'deep?': 'number' } },
    'settles?': 'number',
    ...ENTRY,
  },
  owners: OWNER,
  surfaces: {
    for: each('jobs'),
    'uses?': of('goods'),
    'wears?': 'positive',
    'footway?': 'surfaces',
    'kerb?': ['none', 'stone', 'timber'],
    look: { pattern: 'text', colour: 'colour', 'ruts?': 'number', 'rank?': 'number' },
    ...ENTRY,
  },
  materials: {
    'for?': each('jobs'),
    pattern: 'text',
    'colour?': 'colour',
    'second?': 'colour',
    'settings?': { '*': 'number' },
    ...ENTRY,
  },
  // A face for somebody: portraits/list.json beside the pictures
  portraits: {
    sex: ['man', 'woman'],
    age: 'positive',
    file: 'text',
    'halftone?': 'text',
    'years?': { 'from?': 'number', 'until?': 'number' },
    'source?': 'any',
  },
  signs: { for: each('text'), lines: each('text'), 'owner?': 'text', ...CHOSEN },
  lamps: { for: each('jobs'), colour: each('number'), reach: 'positive', ...CHOSEN },
  forms: { for: each('jobs'), hand: 'text', 'paper?': 'colour', 'head?': 'text', ...CHOSEN },
  jobs: { strand: 'text', from: 'text', lasts: 'pair', 'part?': 'flag', 'match?': 'flag' },
  gazettes: { every: 'positive' },
  timelines: {
    'name?': 'text',
    'alone?': 'flag',
    'pace?': 'curve',
    'strands?': { '*': 'maybe' },
    'carries?': each('text'),
    'chances?': { '*': 'curve' },
  },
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
        'spare?': each('kits'),
        'hand?': ['falk', 'amsel'],
      },
    },
    roads: 'any',
  },
  scenarios: {
    name: 'text',
    'about?': 'text',
    'test?': 'flag',
    region: 'regions',
    starts: 'pair',
    'ends?': 'year',
    wage: 'positive',
    bank: 'positive',
    us: { cash: 'number', debt: 'number', 'missed?': 'number' },
    'owners?': { '*': OWNER },
    'rates?': { 'here?': 'number', 'there?': 'number' },
    'roads?': { '*': { 'mode?': ['road', 'metalled', 'track', 'marsh', 'rail'], 'wear?': 'number' } },
    'streets?': { wear: 'number' },
    'lately?': each({ ago: 'positive', 'shut?': each('text'), 'slump?': { deep: 'number', left: 'number' } }),
    'heads?': { '*': { 'mood?': 'number', 'able?': { '*': 'number' } } },
    'press?': 'number',
    'changes?': 'any',
    'time?': { 'on?': 'timelines', 'year?': 'number', 'frozen?': 'any', 'behind?': { '*': 'number' } },
  },
  drawings: 'code',
  layers: {
    name: 'text',
    'unit?': 'text',
    legend: each({ tone: 'text', name: 'text', wash: 'text', 'find?': 'flag' }),
    paint: 'code',
  },
  sheets: { of: ['place'], name: 'text', 'layer?': 'layers', read: 'code' },
  acts: {
    'dept?': 'departments',
    'vary?': { '*': { lo: 'number', hi: 'number', 'step?': 'positive', 'what?': 'text' } },
    plan: 'code',
  },
  departments: {
    'name?': 'called',
    'clerks?': 'curve',
    'gangs?': 'flag',
    'people?': 'same',
    'set?': 'setting',
    'sets?': { '*': 'setting' },
    'acts?': each('acts'),
    'after?': 'same',
    'instead?': 'same',
    'terms?': { '*': 'number' },
    'first?': 'code',
    'decide?': 'code',
    'weigh?': 'code',
    'objects?': 'code',
    'years?': YEARS,
    ...TIMELINE,
  },
  steps: { 'after?': 'same', 'before?': 'same', 'instead?': 'same', writes: each('text'), run: 'code' },
  events: {
    'years?': YEARS,
    ...TIMELINE,
    'kind?': 'text',
    'needs?': each('goods'),
    'by?': ['calendar'],
    'strand?': 'text',
    'chance?': 'curve',
    'once?': 'flag',
    'month?': 'number',
    'after?': 'number',
    'when?': 'code',
    tells: 'any',
    'urgent?': 'flag',
    'from?': 'text',
    'does?': each(DEED),
    'parents?': each('timelines'),
  },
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
export const DATA = [
  'goods',
  'land',
  'trades',
  'kits',
  'owners',
  'surfaces',
  'materials',
  'signs',
  'portraits',
  'lamps',
  'forms',
  'jobs',
  'timelines',
  'gazettes',
  'events',
  'regions',
  'scenarios',
]; // what pack.json may hold

const num = x => typeof x === 'number' && Number.isFinite(x);
const IS = {
  number: [num, 'a number'],
  positive: [x => num(x) && x > 0, 'a number above 0'],
  year: [x => num(x) && x > 1000 && x < 3000, 'a year, such as 1908'],
  text: [x => typeof x === 'string' && x !== '', 'text'],
  curve: [
    x =>
      (num(x) && x >= 0) ||
      (!!x &&
        typeof x === 'object' &&
        Object.keys(x).length > 0 &&
        Object.entries(x).every(([y, v]) => num(+y) && num(v))),
    'a number, or how it goes with the years: { "1904": 11, "1925": 6 }',
  ],
  maybe: [x => x === null || num(x), 'years after the fork, or null to stay'],
  colour: [x => /^#[0-9a-f]{6}$/i.test(x), 'a colour, such as "#43403c"'],
  flag: [x => typeof x === 'boolean', 'true or false'],
  pair: [x => Array.isArray(x) && x.length === 2 && x.every(num), 'two numbers, such as [30, 26]'],
  numbers: [x => Array.isArray(x) && x.every(num), 'a list of numbers'],
  called: [
    x =>
      (typeof x === 'string' && x !== '') ||
      (!!x &&
        typeof x === 'object' &&
        Object.keys(x).length > 0 &&
        Object.entries(x).every(([y, v]) => num(+y) && typeof v === 'string')),
    'text, or what it is called from which year on: { "1904": "Relief Office", "1930": "Public Assistance" }',
  ],
  setting: [x => ['hand', 'ask', 'run'].includes(x) || (x?.set === 'run' && num(x.upTo)), '"hand" or "ask"'],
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

/** Only what comes near, for where all there are has been said already. */
export const nearest = (word, among) => meant(word, among).match(/^Did .*/)?.[0] ?? '';

// What is wrong with an entry: [{ at: 'uses.aples', found, want, help }]. names(kind): all entries of a kind
export function faults(kind, e, names) {
  const bad = [];
  const see = (x, s, at) => {
    const say = (found, want, help = '') => bad.push({ at, found, want, help });
    if (Array.isArray(s)) {
      if (!s.includes(x)) say(show(x), `one of ${s.join(', ')}`, typeof x === 'string' ? nearest(x, s) : '');
    } else if (typeof s === 'string' && IS[s]) {
      const quoted = ['number', 'positive', 'year'].includes(s) && typeof x === 'string' && num(+x);
      if (!IS[s][0](x)) say(show(x), IS[s][1], quoted ? 'Write it without the quotes' : '');
    } else if (typeof s === 'string') {
      const kinds = s === 'same' ? [kind] : s.split('|').filter(k => k in SHAPES);
      const all = [...kinds.flatMap(names), ...(s === 'same' ? [] : s.split('|').filter(k => !(k in SHAPES)))];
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
      if (s === YEARS) {
        // the four corners in their order
        const L = ['from', 'usual', 'fading', 'until'].filter(k => num(x[k]));
        const i = L.findIndex((k, i) => i && x[k] < x[L[i - 1]]);
        if (i > 0)
          say(
            `"${L[i - 1]}": ${x[L[i - 1]]} and "${L[i]}": ${x[L[i]]}`,
            'from, usual, fading and until in the order in which they come',
          );
      }
      const fields = Object.keys(s);
      const known = fields.map(f => f.replace('?', ''));
      const path = k => (at ? `${at}.${k}` : k);
      for (const k in x)
        if (!known.includes('*') && !known.includes(k))
          bad.push({
            at: path(k),
            found: `a field "${k}"`,
            want: `one of ${known.join(', ')}`,
            help:
              /^(from|until)$/.test(k) && known.includes('years')
                ? `Write it as "years": { "${k}": 1908 }`
                : nearest(k, known),
          });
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
