// What there is, for whoever writes a mod: made on the spot from the contracts, the base pack and a real game, so that
// it can't go out of date.   node tools/mod.mjs list [what] [a word to look for]
import fs from 'node:fs';
import path from 'node:path';
import { can } from '../../core/door.mjs';
import { SHAPES, meant } from '../../core/shapes.mjs';
import { corners, strandsOf } from '../../core/time.mjs';
import '../../sim/acts.mjs'; // what can be done
import '../../sim/departments/index.mjs';
import '../../trade/offers.mjs';
const PROTO = path.join(import.meta.dirname, '..', '..');
const contract = f => fs.readFileSync(path.join(PROTO, 'contracts', f + '.d.ts'), 'utf8');
const num = x => String(+(+x).toPrecision(3));
const amounts = o =>
  Object.entries(o || {})
    .map(([k, n]) => `${num(n)} ${k}`)
    .join(', ');
// From 1908, usual by 1925, until 1970; of salvage
const window_ = ({ years, timeline }) => {
  const { from, usual, fading, until } = corners(years),
    some = [
      Number.isFinite(from) && `from ${from}`,
      Number.isFinite(usual) && usual !== from && `usual by ${Math.round(usual)}`,
      Number.isFinite(fading) && until - fading > 1 && `fading from ${Math.round(fading)}`,
      Number.isFinite(until) && `until ${Math.round(until)}`,
    ].filter(Boolean);
  return `${some.join(', ') || 'always'}${timeline ? `, of ${timeline}` : ''}`;
};
const table = (rows, heads) => {
  const wide = heads.map((h, i) => Math.min(60, Math.max(h.length, ...rows.map(r => String(r[i] ?? '').length))));
  for (const r of [heads, ...rows])
    console.log(
      r
        .map((c, i) => String(c ?? '').padEnd(wide[i]))
        .join('  ')
        .trimEnd(),
    );
};
// The text of an interface with its comments
const block = (file, name) =>
  contract(file)
    .match(
      new RegExp(
        `((?:/\\*\\*(?:(?!\\*/)[\\s\\S])*\\*/\\n)?)export (?:interface|type) ${name}\\b[\\s\\S]*?\\n(?:\\}|  \\| 'name'.*)\\n`,
      ),
    )?.[0]
    .trim();

async function game() {
  const { play } = await import('./economy.mjs');
  const { load } = await import('../../core/packs.mjs');
  const { read } = await import('./read.mjs');
  const G = load([await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true })], { scenario: '1904' });
  return play(G, [], { months: 60 }).w;
}

const LISTS = {
  goods: [
    'every good with its price, who makes it and who uses it',
    G => {
      table(
        Object.entries(G.goods).map(([id, e]) => [
          id,
          typeof e.price === 'object' ? JSON.stringify(e.price) : e.price,
          e.travels,
          e.bought ?? '',
          Object.entries({ ...G.trades, ...G.land })
            .filter(([, t]) => (t.makes ?? t.gives) === id || t.also?.[id])
            .map(q => q[0])
            .join(', ') || 'Outside only',
          Object.entries(G.trades)
            .filter(([, t]) => t.uses?.[id])
            .map(q => q[0])
            .join(', '),
        ]),
        ['good', '£ a tonne', 'travels', 'bought', 'made by', 'used by'],
      );
    },
  ],
  land: [
    'what a hectare can be used for',
    G =>
      table(
        Object.entries(G.land).map(([id, l]) => [id, l.gives, l.tonnes, l.work]),
        ['use', 'gives', 'tonnes a year', 'months of work'],
      ),
  ],
  trades: [
    'every trade: what it makes, of what, with how much work',
    G => {
      table(
        Object.entries(G.trades).map(([id, t]) => [
          id,
          t.makes,
          amounts(t.uses) || (t.digs ? `dug where there is ${t.digs}` : ''),
          num(t.work),
          num(t.hands),
          t.kit,
        ]),
        ['trade', 'makes', 'of (for each tonne)', 'work a tonne', 'usual hands', 'kit'],
      );
    },
  ],
  kits: [
    'every kind of building, for `like` and `kit`',
    G => {
      table(
        Object.entries(G.kits).map(([id, c]) => [
          id,
          c.size.join(' x '),
          c.for ?? 'works',
          c.is?.join(', '),
          typeof c.homes === 'object' ? `one for ${c.homes.each} m` : c.homes,
          amounts(c.cost),
        ]),
        ['kit', 'metres', 'for', 'is', 'homes', 'cost'],
      );
    },
  ],
  family: [
    'the numbers a drawing of ours goes by, for "styles": list family terrace',
    async (G, word) => {
      const { ADDED } = await import('../../kits/index.mjs');
      const all = Object.keys(ADDED);
      if (!ADDED[word]) return console.log(`Of which kit? ${meant(word || 'x', all)} There are ${all.join(', ')}`);
      const T = ADDED[word].styles,
        names = [...new Set(Object.values(T).flatMap(Object.keys))].filter(k => !['built', 'odds', 'w'].includes(k));
      const write = x =>
        Array.isArray(x)
          ? `[${x.map(write).join(', ')}]`
          : typeof x === 'number' && x > 0xffff
            ? `#${x.toString(16).padStart(6, '0')}`
            : typeof x === 'function'
              ? 'code'
              : typeof x === 'object' && x
                ? '{...}'
                : String(x);
      for (const [id, S] of Object.entries(T)) {
        console.log(`${id}   (${window_(G.kits[word].styles[id])})`);
        const at = names.filter(k => S[k] !== undefined);
        console.log(at.map(k => `  ${k}: ${write(S[k]).slice(0, 90)}`).join('\n'));
      }
      console.log(
        `\nA kit of yours: "like": "${word}", "styles": { "a name": { "like": "${Object.keys(T)[0]}", "years": { "from": 1919 }, "numbers": { ... } } }.\nNumbers that are left out are those of the style it is like. Colours as "#9c5a44". What each does shows in the picture:\nnode tools/mod.mjs picture mods/<yours> <kit>`,
      );
    },
  ],
  jobs: [
    'what is made new again and again, how long it lasts, and what there is for it',
    G => {
      table(
        Object.entries(G.jobs).map(([id, j]) => [
          id,
          j.strand,
          j.from,
          j.lasts.join(' to '),
          Object.entries(G[j.from] ?? {})
            .filter(([, e]) => j.from !== 'words' && [e.for ?? 'works'].flat().includes(id))
            .map(q => q[0])
            .join(', '),
        ]),
        ['job (for "for")', 'strand', 'from', 'years', 'there is'],
      );
      console.log(
        `\nRoads and streets, by what the record says of them (world.roads, world.streets):
  road       a road between two towns, and every stretch of street that is part of one (street.road)
  hard road  the same, once it has been laid with hard stone (road.mode is metalled)
  main       a street of cls road that is part of no road: a town's own main street
  street     a street of cls street        lane  one of cls lane: back lanes, yards, tracks
For streets in a town alone, and no country road: "for": ["street", "main"].
A works gets the kit of its trade, and only its style is chosen.`,
      );
    },
  ],
  surfaces: [
    'what roads, streets and yards are laid with, and the patterns there are',
    G => {
      table(
        Object.entries(G.surfaces).map(([id, s]) => [
          id,
          s.for.join(', '),
          s.look.pattern,
          s.look.colour,
          s.look.rank,
          s.wears ?? 1,
          [s.footway, s.kerb].filter(Boolean).join(', '),
          window_(s),
        ]),
        ['surface', 'for', 'pattern', 'colour', 'rank', 'wears', 'footway, kerb', 'years'],
      );
      console.log(
        '\nA new one is a pattern from this list with another colour, for whatever job: list jobs. Write it, though the picture\nin the game has no row for a twelfth yet: that comes with step 3, and sixteen will be the most. How it looks new:\nnode tools/mod.mjs picture mods/<yours> <surface>',
      );
    },
  ],
  signs: [
    'words painted on walls',
    G =>
      table(
        Object.entries(G.signs).map(([id, s]) => [id, s.for.join(', '), s.lines.join(' / '), s.owner]),
        ['sign', 'for', 'lines', 'only while this owner has a works'],
      ),
  ],
  portraits: [
    'faces for whoever sits in an office',
    G =>
      table(
        Object.entries(G.portraits).map(([id, f]) => [id, f.sex, f.age, f.years?.from, f.years?.until, f.file]),
        ['portrait', 'sex', 'age', 'from', 'until', 'file'],
      ),
  ],
  timelines: [
    'the courses the world may take, the strands, and the events that divert',
    G => {
      table(
        Object.entries(G.timelines).map(([id, t]) => [
          id,
          t.name,
          Object.entries(G.events)
            .filter(([, e]) => e.does?.some(d => d.divert === id))
            .map(([k, e]) => `${k} (from ${e.parents.join(', ')})`)
            .join(', '),
        ]),
        ['timeline', 'name', 'comes about by'],
      );
      console.log(`\nstrands: ${strandsOf(G).join(', ')}`);
    },
  ],
  owners: [
    'who is there in 1904, with their works',
    G => {
      table(
        Object.entries(G.scenarios['1904'].owners).map(([id, o]) => [
          id,
          o.name,
          o.kind ?? 'person',
          o.works?.trade,
          o.works?.place,
          o.works?.size,
          G.words.voices[id]?.by,
        ]),
        ['owner', 'name', 'kind', 'trade', 'place', 'tonnes a month', 'who writes for them'],
      );
    },
  ],
  scenarios: [
    'the beginnings there are: where, in which year, with what money. Mods bring more',
    G =>
      table(
        Object.entries(G.scenarios).map(([id, s]) => [
          id,
          s.name,
          s.region,
          s.starts.join(', '),
          `£${s.wage} a month`,
          `${s.bank} per cent`,
          `£${s.us.cash} and £${s.us.debt} of debt`,
          Object.keys(s.owners || {}).length,
        ]),
        ['scenario', 'name', 'region', 'year, month', 'wage', 'interest', 'we begin with', 'owners'],
      ),
  ],
  places: [
    'the towns of 1904 and the roads between them',
    G => {
      const r = G.regions.marrable;
      table(
        Object.entries(r.places).map(([id, p]) => [id, p.name, p.at.map(Math.round).join(', '), p.homes]),
        ['place', 'name', 'at (metres east, north)', 'homes'],
      );
      console.log(`\nroads: ${r.roads.map(q => q.join(' ')).join('; ')}`);
    },
  ],
  layers: [
    'what can be laid over the land already, with the tones',
    G =>
      table(
        Object.entries(G.layers).map(([id, l]) => [id, l.name, l.legend.map(t => `${t.tone} (${t.wash})`).join(', ')]),
        ['layer', 'name', 'tones'],
      ),
  ],
  sheets: [
    'the sheets there are',
    G =>
      table(
        Object.entries(G.sheets).map(([id, s]) => [id, s.of, s.name, s.layer]),
        ['sheet', 'of', 'name', 'layer'],
      ),
  ],
  acts: [
    'all that can be done, by the player, a department or a mod: game.act(...), me.put(...)',
    () => {
      // What each takes stands above it in the rules
      const text = fs.readFileSync(path.join(PROTO, 'sim', 'acts.mjs'), 'utf8'),
        takes = {};
      for (const [, note, name] of text.matchAll(/\n((?: {2}\/\/ .*\n)+) {2}(\w+)\(w, \{/g))
        takes[name] = note.replaceAll(/\n? {2}\/\/ /g, ' ').trim();
      table(
        can().map(({ name, dept }) => [name, dept]),
        ['act', 'whose'],
      );
      console.log('\nWhat they take:\n');
      for (const [name, note] of Object.entries(takes)) console.log(`${name.padEnd(12)}${note}`);
      console.log(
        '\nThose not in this list are of letters, papers and heads, and are used by our own departments only.',
      );
    },
  ],
  departments: [
    'the departments there are, with their own numbers',
    G =>
      table(
        Object.entries(G.departments).map(([id, e]) => [
          id,
          typeof e.name === 'object' ? JSON.stringify(e.name) : e.name,
          typeof e.clerks === 'object' ? JSON.stringify(e.clerks) : e.clerks,
          amounts(e.terms),
          can()
            .filter(a => a.dept === id)
            .map(a => a.name)
            .join(', '),
        ]),
        ['department', 'name', 'clerks per 1,000', 'terms', 'acts'],
      ),
  ],
  steps: [
    'the steps of a month, for after, before and instead',
    () =>
      console.log(
        contract('month')
          .match(/\/\/ The base game's steps[\s\S]*?yours belongs\./)[0]
          .replaceAll(/^\/\/ ?/gm, ''),
      ),
  ],
  events: [
    'the events there are',
    G =>
      table(
        Object.entries(G.events).map(([id, e]) => [
          id,
          e.month ?? 'any',
          e.after ?? 0,
          typeof e.tells === 'string' ? e.tells : 'one of several',
        ]),
        ['event', 'month', 'after', 'tells'],
      ),
  ],
  facts: [
    'what a letter may name in { }, each with an example',
    async G => {
      const w = await game();
      const { facts } = await import('../../trade/facts.mjs');
      const seen = {};
      for (const l of w.trade.letters) {
        const F = facts(w, { ...l, say: {} });
        for (const f of G.words.facts)
          if (F[f] && typeof F[f] !== 'function') (seen[f] ??= new Set()).add(String(F[f]));
      }
      table(
        G.words.facts.map(f => [
          `{${f}}`,
          seen[f] ? [...seen[f]].slice(0, 2).join('   or   ') : 'only sometimes there',
        ]),
        ['fact', 'such as'],
      );
      console.log(
        '\nA line is said only if every fact in it is there. These are for lines in a voice. The words of an event have\nthe facts that its when() gives, and no others.',
      );
    },
  ],
  formats: [
    'how a fact can be written: {amount:pounds}',
    G => {
      const ex = {
        number: 1250,
        few: 7,
        pounds: 1250,
        money: 7.57,
        percent: 4.5,
        hundred: 0.87,
        tons: 12,
        acres: 3.4,
        miles: 1.3,
        years: 24,
        months: 9,
        payments: 2,
        when: 0,
        name: 'cray',
        lender: 'pool',
      };
      table(
        Object.keys(G.words.formats).map(f => [f, JSON.stringify(ex[f]), G.words.formats[f](ex[f], () => 'Cray')]),
        ['format', 'the fact', 'is written'],
      );
    },
  ],
  voices: [
    'who writes how: list voices, and one in full: show voices/tolley',
    G =>
      table(
        Object.entries(G.words.voices).map(([id, v]) => {
          const L = [v.fall, v.road, v.short, v.idle, v.works].flat().filter(Boolean),
            text = L.map(x => String(x.say ?? x).match(/^\(?\w*\)?\s*=>\s*['"]([^'"]{20,})['"]$/)?.[1]).find(Boolean);
          return [id, v.by, v.open, v.close, (text ?? '').slice(0, 60)];
        }),
        ['voice', 'signs', 'begins', 'ends', 'writes such as'],
      ),
  ],
  reasons: [
    'what an owner may write about, for the lines of a voice',
    () => {
      const say = {
        fall: 'prices fall, and they ask us to bear part of the loss',
        short: 'they are short of money and ask for a loan',
        road: 'a road is bad, and they will pay towards a better one',
        idle: 'they have money lying idle and offer us a loan',
        rates: 'the rates have gone up',
        plots: 'they want ground to build houses for their hands',
        works: 'they want to buy a works of ours',
        ahead: 'they want to sell what they make for a fixed price',
      };
      table(Object.entries(say), ['about', 'when']);
      console.log(
        '\nOther lists in a voice: tale (something that has happened), past (what lies between us), aside, end.\nAnything else somebody should write about is an event with "from".',
      );
    },
  ],
  washes: [
    'colours and hatchings for the legend of a layer',
    async () => {
      const { WASH, HATCH } = await import('../../page/layers/draw/washes.mjs');
      console.log(
        `colours: ${Object.keys(WASH).join(', ')}\nhatchings: ${Object.keys(HATCH).join(', ')}\nOne of each, or one alone: "ochre", "blue lines", "bare cross". bare is a hatching without a colour.`,
      );
    },
  ],
  tools: [
    'what a kit is built with, handed to the drawing',
    () =>
      console.log(
        [
          block('kit', 'Drawing'),
          block('kit', 'Tools'),
          block('kit', 'Making'),
          block('kit', 'Style'),
          block('kit', 'Scene'),
        ].join('\n\n'),
      ),
  ],
  materials: [
    'what things in a drawing are made of',
    () => {
      const text = fs.readFileSync(path.join(PROTO, 'README.md'), 'utf8');
      const rows = [...text.matchAll(/^\| `(\w+)` \| ([^|]+) \| ([^|]+) \|$/gm)].filter(m =>
        ['canvas', 'cloth', 'bark', 'wicker', 'hide', 'heap', 'rough', 'pots'].includes(m[1]),
      );
      table(
        rows.map(m => [m[1], m[2].trim(), m[3].trim().replaceAll('`', '')]),
        ['type', 'for', 'settings, and what they are if left out'],
      );
      console.log(
        '\nAlso: brick, stone, clap (boards), wood, shingle (slate, tile), corr (corrugated iron), glass, dirt, grass, water.\nReady in c.m: wall, trim, shingle, plank, pale, tarred, iron, rust, coal, stone, white, paint, door, dark, glass, earth.\nAnother: c.m.M(type, 0xrrggbb, { settings }). plain is one flat colour, for things under 10 cm.',
      );
    },
  ],
  game: [
    'what your code may ask of the game, and do',
    () => console.log([block('game', 'Ask'), block('game', 'Game')].join('\n\n')),
  ],
  world: [
    'the tables of the world, each with a real row: list world buildings',
    async (G, word) => {
      const w = await game();
      const cut = x =>
        JSON.stringify(x, (k, v) =>
          Array.isArray(v) && v.length > 3 ? [...v.slice(0, 2), `... ${v.length} in all`] : v,
        );
      if (!word) {
        table(
          Object.entries(w).map(([k, v]) => [k, v && typeof v === 'object' ? `${Object.keys(v).length} rows` : v]),
          ['world.', ''],
        );
        table(
          Object.keys(w.econ).map(k => [k, cut(w.econ[k])?.slice(0, 60)]),
          ['\nworld.econ.', ''],
        );
        return console.log(
          '\nWhat they mean: contracts/world.d.ts. One of them with a real row: node tools/mod.mjs list world buildings',
        );
      }
      const at =
        word
          .replace(/^world\./, '')
          .split('.')
          .reduce((x, k) => x?.[k], w) ?? w.econ[word];
      if (at === undefined)
        return console.log(`There is no table "${word}". ${meant(word, [...Object.keys(w), ...Object.keys(w.econ)])}`);
      const rows = at && typeof at === 'object' ? Object.entries(at) : null;
      if (!rows) return console.log(at);
      const deep = rows.length && rows[0][1] && typeof rows[0][1] === 'object';
      console.log(deep ? `${rows.length} rows. Some of them:` : 'It is');
      for (const [k, v] of deep ? [rows[0], rows[rows.length >> 1], rows.at(-1)] : rows.slice(0, 40))
        console.log(`${k}: ${cut(v).slice(0, 700)}`);
    },
  ],
  fields: [
    'the fields of an entry: list fields trades',
    (G, word) => {
      const NAME = {
        goods: ['goods', 'Good'],
        land: ['goods', 'LandUse'],
        trades: ['goods', 'Trade'],
        kits: ['kit', 'Card'],
        owners: ['goods', 'Owner'],
        regions: ['place', 'Region'],
        places: ['place', 'Town'],
        scenarios: ['place', 'Scenario'],
        layers: ['sheets', 'Layer'],
        sheets: ['sheets', 'Sheet'],
        acts: ['acts', 'Act'],
        steps: ['month', 'Step'],
        events: ['month', 'Event'],
        departments: ['departments', 'Entry'],
        surfaces: ['time', 'Surface'],
        materials: ['time', 'Material'],
        signs: ['time', 'Sign'],
        portraits: ['departments', 'Portrait'],
        lamps: ['time', 'Lamp'],
        forms: ['time', 'Form'],
        jobs: ['time', 'Task'],
        timelines: ['time', 'Timeline'],
        styles: ['kit', 'Style'],
        years: ['time', 'Years'],
        voices: ['play', 'Voice'],
        drawings: ['kit', 'Drawing'],
        pack: ['pack', 'Pack'],
      };
      if (!NAME[word]) return console.log(`Of what? ${meant(word || 'x', Object.keys(NAME))}`);
      console.log(block(...NAME[word]));
      if (/extends (Chosen|Entry)/.test(block(...NAME[word])))
        console.log(
          `\nand these, as anything that can be chosen:\n\n${block('time', 'Chosen')}\n\nand like: everything left out is as in that entry. More about years: list fields years`,
        );
      if (word === 'events') console.log(`\n${block('time', 'Deed')}`);
      if (word === 'scenarios') console.log(`\n${block('time', 'TimeAtStart')}`);
      if (word === 'kits') console.log(`\n${block('kit', 'Style')}`);
      if (word === 'sheets') console.log(`\n${block('sheets', 'Page')}\n\n${block('sheets', 'Figure')}`);
      if (word === 'layers') console.log(`\n${block('sheets', 'Patch')}`);
    },
  ],
};
void SHAPES;
export async function list(what, word, G) {
  if (!what) {
    table(
      Object.entries(LISTS).map(([k, [says]]) => [k, says]),
      ['node tools/mod.mjs list', ''],
    );
    return console.log(
      '\nA word after it looks for that word: list goods coal. One entry in full: node tools/mod.mjs show trades/brewery',
    );
  }
  if (!LISTS[what]) return console.log(`There is no list of "${what}". ${meant(what, Object.keys(LISTS))}`);
  if (!word || ['world', 'fields', 'family'].includes(what)) return LISTS[what][1](G, word);
  // Only the lines with the word, and the heading
  const lines = [];
  const log = console.log;
  console.log = (...a) => lines.push(...a.join(' ').split('\n'));
  await LISTS[what][1](G, word);
  console.log = log;
  const hits = lines.slice(1).filter(l => l.toLowerCase().includes(word.toLowerCase()));
  log(hits.length ? [lines[0], ...hits].join('\n') : `Nothing with "${word}" in the list of ${what}`);
}
