// Does the newspaper say anything that isn't so?   node tools/paper-check.mjs [seed] [years]
// 1. The tables (packs/base-1904/paper/): no figure, number or name stands in a wording itself, only in { };
//    nothing that wasn't there in 1905; enough wordings for what comes up often.
// 2. A region is played, and every piece of every issue is held against the record as it is on that day: each number
// and
//    each name in it has to be among its facts, and the facts are looked up again here, in another way than the paper
//    does it. The same game has to print the same paper, no wording comes back within a few months, every story leads
//    to
//    something that is there, and the game goes on to the last bit as it would without a paper.
// --unsaid   also lists the wordings that can't ever be said, because a fact they need is never given
import '../fake.mjs';
import { G } from '../core/game.mjs';
import { holes } from '../core/words.mjs';
import { shillings, sterling, MONTHS } from '../page/words.mjs';
import { month } from '../sim/index.mjs';
import { issues, leads, press, spell, wires } from '../trade/gazette.mjs';
import { post } from '../trade/offers.mjs';
import { region } from './paper.mjs';

const argv = process.argv.slice(2).filter(a => !a.startsWith('--')),
  seed = +(argv[0] ?? 1),
  YEARS = +(argv[1] ?? 7),
  US = 'administration';
let bad = 0;
const ok = (what, L) => {
    if (L.length) bad++;
    console.log(`  ${L.length ? 'WRONG' : 'ok   '} ${what}${L.length ? `: ${L.length}` : ''}`);
    for (const l of L.slice(0, 12)) console.log('        ' + l);
  },
  sum = L => L.reduce((a, b) => a + b, 0);

// ---- 1. The tables
const NUMBER = new RegExp(
    `\\b(${Array.from({ length: 98 }, (_, i) => spell(i + 2))
      .reverse()
      .join('|')}|hundred|thousand|dozen|million)\\b`,
    'gi',
  ),
  // Turns of phrase in which a number counts nothing
  TURN = /two families, one kitchen|one or two|one thing or two/gi,
  MODERN =
    /\b(okay|ok|zero|teenager|traffic jam|scenario|feedback|process|focus|impact|infrastructure|budget|jobs market|economy|economic growth|upgrade|lifestyle|weekend|phone|website)\b/i;
const said = Object.entries(G.words.say).filter(([k]) => /^(paper|wire)\./.test(k)),
  lines = said.flatMap(([k, L]) => L.map(q => [k, q.say, q.if]));
const bare = s => s.replace(/\{\w+\}/g, '·');
ok(
  `${lines.length} wordings for ${said.length} parts, and no figure in one of them`,
  lines.filter(([, s]) => /[\d£]/.test(bare(s))).map(l => l.join(': ')),
);
ok(
  'nor a number in words',
  lines.filter(([, s]) => bare(s).replace(TURN, '').match(NUMBER)).map(l => l.slice(0, 2).join(': ')),
);
ok(
  'nor a word of a later day',
  lines.filter(([, s]) => MODERN.test(bare(s))).map(l => l.slice(0, 2).join(': ')),
);
ok(
  'every fact has its braces',
  lines.filter(([, s]) => /[{}[\]]/.test(s.replace(/\{\w+\}/g, '').replace(/\[[^[\]]*\]/g, ''))).map(l => l.join(': ')),
);
const twice = new Map();
for (const [k, s] of lines) {
  const key = s.toLowerCase();
  twice.set(key, [...(twice.get(key) ?? []), k]);
}
ok(
  'none stands there twice in the same part',
  [...twice].filter(([, L]) => new Set(L).size < L.length).map(([s, L]) => `${L[0]}: ${s}`),
);

// ---- 2. Played
const w = await region(seed),
  plain = structuredClone(w),
  region_ = [...Object.values(w.places), ...Object.values(w.parties)]
    .map(p => p.name)
    .filter(n => !['The Administration', 'Outside', 'Private landlords'].includes(n));
ok(
  'no place or owner of this region in the tables',
  lines.filter(([, s]) => region_.some(n => new RegExp(`\\b${n}\\b`).test(bare(s)))).map(l => l.slice(0, 2).join(': ')),
);

// What may stand with a capital in the middle of a sentence without being somebody's name
const COMMON = new Set(
  `I Sir Administration Administration's Offices Outside Works Finance Economic Planning Chief Staff Monday Tuesday Wednesday
  Thursday Friday Saturday Sunday Saturdays Mondays Fridays January February March April May June July August September
  October November December Messrs Mr Savings Bank Editor Advertiser Gentlemen Due Course Colliery Guardians Sunday's
  Administrations Saturday's HEARTH Apply Books Keys Of Terms Sight Kept Ask Plans Trestles Bring Dry Plain Made Good No`.split(
    /\s+/,
  ),
);
const words = F =>
    Object.values(F)
      .filter(v => typeof v === 'string' || typeof v === 'number')
      .join(' | '),
  numbers = s => [
    ...(String(s).match(/\d(?:[\d,]*\d)?(?:\.\d+)?/g) ?? []),
    ...(String(s).replace(TURN, '').match(NUMBER) ?? []).map(x => x.toLowerCase()),
  ];
const wrong = { number: [], name: [], fact: [], shape: [], lead: [], again: [], other: [] },
  met = new Map(), // kind -> the facts it has ever had
  kinds = new Set(),
  lately = new Map(),
  promised = {};
const people = w => Object.values(w.buildings).filter(b => b.gone == null);
const at = (w, name) => Object.keys(w.places).find(p => w.places[p].name === name),
  close = (a, b, by = 0.51) => Math.abs(a - b) <= by,
  n = s => {
    const t = String(s).replace(/,/g, '');
    if (/^\d/.test(t)) return +t;
    for (let i = 1; i < 100; i++) if (spell(i) === t.toLowerCase()) return i;
    return NaN;
  };
// Looked up once more. Each gives what is wrong, or nothing
const LOOK = {
  shut: (m, w) => {
    const f = w.firms[m.go.firm];
    return (
      // An office closes one when the month is over
      (f.closed < w.t - 1 && 'it did not shut last month') ||
      (f.open && 'it is open') ||
      (w.places[f.place].name !== m.place && 'it is elsewhere') ||
      (!w.econ.news.some(e => e.firm === f.id && e.t >= w.t - 1 && e.text.includes(` ${n(m.hands)} people worked`)) &&
        'not so many worked there')
    );
  },
  opened: (m, w) =>
    (!w.firms[m.go.firm].open && 'it is shut') ||
    (m.hands && !close(n(m.hands), w.firms[m.go.firm].books.at(-1).hands, 1) && 'not so many work there'),
  'road-done': (m, w) => {
    const l = w.roads[m.go.road];
    return (
      ((l.mode === 'metalled') !== !!m.hard && 'not that sort of road') ||
      (w.econ.sites.some(s => s.road === m.go.road) && 'there is work on it still') ||
      (w.places[l.a].name !== m.a && 'another road')
    );
  },
  'rates-up': (m, w) => m.now !== shillings(w.econ.rates) && `the rate is ${shillings(w.econ.rates)}`,
  'rates-down': (m, w) => m.now !== shillings(w.econ.rates) && `the rate is ${shillings(w.econ.rates)}`,
  relief: (m, w) => {
    const p = at(w, m.place),
      r = w.econ.relief.find(r => r.place === p && Math.round(r.hands) === n(m.n));
    return (
      (!r && 'nobody is paid for that') ||
      (m.idle &&
        w.departments.done.some(d => d.act === 'relief' && d.t === w.t && !d.signed && d.args.place === p) &&
        n(m.idle) > w.econ.at[p].idle - n(m.n) + 3 &&
        'fewer are without work now')
    );
  },
  'full-houses': (m, w) =>
    people(w).some(b => b.place === at(w, m.place) && b.homes && !b.people) && 'a house is empty',
  'empty-houses': (m, w) => {
    const B = people(w).filter(b => b.place === at(w, m.place) && b.homes),
      most = sum(B.map(b => b.homes));
    return (n(m.n) > most && 'so many houses there are not') || (!B.some(b => !b.people) && 'none is empty');
  },
  'folk-up': (m, w) =>
    !close(
      n(m.people),
      sum(
        people(w)
          .filter(b => b.place === at(w, m.place))
          .map(b => b.people || 0),
      ),
      0.5 + n(m.people) * 0.04,
    ) && 'so many do not live there',
  'folk-down': (m, w) => LOOK['folk-up'](m, w),
  'idle-still': (m, w) =>
    !close(n(m.n), w.econ.history.at(-1).places[at(w, m.place)].idle, 3) && 'not so many are idle',
  idle: (m, w) => m.count && !close(n(m.count), w.econ.at[at(w, m.place)].idle, 3) && 'not so many are idle',
  debt: (m, w) =>
    !close(n(m.owed.slice(1)), sum(w.econ.loans.filter(l => l.to === US).map(l => l.left)), 400) &&
    'we owe another sum',
  begun: (m, w) =>
    !w.econ.sites.some(s => s.payer === US && (m.go.road ? s.road === m.go.road : s.place === m.at)) &&
    'nothing is being built there',
  late: m => !(promised[m.promised] ?? []).some(x => x.t < m.t_) && `we never printed ${m.promised}`,
  'head-new': (m, w) =>
    !Object.values(w.departments.of).some(d => d.head?.name === m.name) && 'somebody else sits there',
  'head-dead': (m, w) => Object.values(w.departments.of).some(d => d.head?.name === m.name) && 'they still sit there',
  folk: (m, w) =>
    ['finance', 'works', 'planning'].some(d => w.departments.of[d].head?.name !== m[d]) && 'somebody else sits there',
  dear: (m, w) => dearest(m, w, 1),
  cheap: (m, w) => dearest(m, w, -1),
  'worst-road': (m, w) =>
    Object.values(w.roads).some(l => l.mode !== 'rail' && !l.shut && l.wear > w.roads[m.go.road].wear) &&
    'there is a worse one',
  'shut-year': (m, w) => w.firms[m.go.firm].open && 'it is open',
  busy: (m, w) => !close(n(m.hands), w.firms[m.go.firm].books.at(-1).hands, 1) && 'not so many work there',
  harvest: (m, w) =>
    (m.usual ? Math.abs(w.econ.harvest - 1) > 0.121 : !close(n(m.off), Math.abs(w.econ.harvest - 1) * 100, 1)) &&
    'another harvest',
};
function dearest(m, w, way) {
  const H = w.econ.history,
    years = n(m.long.split(' ')[0]) || (/^a /.test(m.long) ? 1 : 0),
    now = H.at(-1).world[m.of];
  // That long ago it may have been so, and not since
  return H.slice(-12 * years, -1).some(h => way * (h.world[m.of] - now) > 1e-9) && 'it has been so since';
}

const look = (s, m, c) => {
  const W = c.w,
    text = [s.head, s.bank, s.line, ...(s.text ?? [])].filter(Boolean).join(' . '),
    F = words(m) + ' ' + words(s.facts ?? {}),
    kind = s.kind;
  kinds.add(kind);
  const has = met.get(m.kind ?? kind) ?? met.set(m.kind ?? kind, new Set()).get(m.kind ?? kind);
  for (const k in m) if (m[k] != null && m[k] !== false && m[k] !== '') has.add(k);
  const known = new Set(numbers(F)),
    where = `${W.t} ${kind}: `;
  for (const x of numbers(text))
    if (!known.has(x) && !known.has(String(n(x)))) wrong.number.push(`${where}${x} in "${text}"`);
  for (const [, x] of text.replace(/Sir, \w+/, 'Sir').matchAll(/(?<=[a-z,;] )([A-Z][\w']+)/g))
    if (!COMMON.has(x) && !F.toLowerCase().includes(x.toLowerCase().replace(/'s$/, '')))
      wrong.name.push(`${where}${x} in "${text}"`);
  if (
    /\{|\}|\[|\]|undefined|NaN|null|  |\.\.|[.,;] ?[.,;]|\ba [aeio]\w+ (?!one)|(?<!-)\bone hands\b/.test(
      text.replace(/ \. /g, ' '),
    ) &&
    !/\ba (one|once|uni|use|eu)/.test(text)
  )
    wrong.shape.push(where + text);
  const no = LOOK[kind]?.({ ...m, t_: W.t }, W);
  if (no) wrong.fact.push(`${where}${no}. "${text}"`);
  const go = leads(s, W);
  if (
    !m.did &&
    kind !== 'letter' &&
    kind !== 'advert' &&
    !go &&
    !['slump', 'pickup', 'quiet', 'folk', 'wages', 'debt', 'sent', 'dear', 'cheap', 'year', 'harvest'].includes(kind) &&
    !/^(head|money|rates|loan|bonds|crew)|unpaid|court|caughtup|pumps|schools|collectors|roadmen|shared|nothing|homes-done|shops/.test(
      kind,
    )
  )
    wrong.lead.push(where + text);
  // The same sentence, whatever it is about
  for (const q of text.split(/(?<=[.?!]) /)) {
    const key = q.replace(/£?\d[\d,.½¼¾]*( \d+[sd½]+)*|[A-Z][\w']+/g, '#').replace(NUMBER, '#');
    if (key.replace(/[#\W]/g, '').length < 24) continue;
    const t = lately.get(key);
    if (t != null && W.t - t < 7 && t !== W.t) wrong.again.push(`${t} and ${W.t}: ${q}`);
    lately.set(key, W.t);
  }
};
const due = Object.assign(x => post(x), {
  paper(w) {
    const again = structuredClone(w),
      q = press(w, look);
    if (w.t % 9 === 0) {
      press(again);
      if (JSON.stringify(again.econ.issues) !== JSON.stringify(w.econ.issues))
        wrong.other.push(`${w.t}: the same month gives another paper`);
    }
    const E = w.econ,
      P = E.prices[E.main];
    for (const [g, p] of q.market.rows)
      if (!Object.keys(P).some(k => sterling(+P[k].toPrecision(3)) === p))
        wrong.fact.push(`${w.t}: nothing costs ${p} (${g})`);
    for (const r of q.works?.rows ?? []) {
      if (r.n) continue; // several of them in one row
      const s = E.sites.find(
        s =>
          s.payer === US &&
          (r.road
            ? s.road === r.road
            : s.place === r.place && (r.plot ? s.plot === r.plot || s.plots?.includes(r.plot) : true)) &&
          close(100 * (1 - s.work / (s.workAll || s.work || 1)), r.part),
      );
      if (!s) wrong.fact.push(`${w.t}: no such work: ${JSON.stringify(r)}`);
      if (r.by && r.by <= w.t) wrong.fact.push(`${w.t}: ${r.what} should be done already`);
    }
    // What has been printed of when a thing will be done: in the box, or in the piece that told of it
    for (const s of E.sites) {
      const P_ = E.press.promised[s.id];
      if (P_) {
        const { year, month } = ((x = E.press.promised[s.id].by, [y, m] = w.starts ?? [1904, 3]) => ({
          year: y + Math.floor((m - 1 + x) / 12),
          month: (m - 1 + x) % 12,
        }))();
        for (const k of [MONTHS[month], `${MONTHS[month]} ${year}`]) (promised[k] ??= []).push({ t: P_.t });
      }
    }
  },
});
for (let t = 0; t < 12 * YEARS; t++) {
  month(w, { due });
  month(plain, { due: Object.assign(x => post(x), {}) });
}
console.log(
  `  seed ${seed}, ${YEARS} years: ${issues(w).length} issues, ${kinds.size} sorts of news, ${wires(w).length} telegrams`,
);
ok('every number in it is among its facts', wrong.number);
ok('and every name', wrong.name);
ok('the facts are so, looked up again', wrong.fact);
ok('no sentence has come apart', wrong.shape);
ok('every story leads to what it is about', wrong.lead);
ok('no sentence comes back within seven months', wrong.again);
ok('the same month gives the same paper', wrong.other);
const without = w => {
  const { issues, press, wires, printed, ...E } = w.econ;
  return JSON.stringify({ ...w, econ: E });
};
ok('the game goes on as if there were no paper', without(w) === without(plain) ? [] : ['the world is another one']);
const big = issues(w)
  .filter(q => [q.lead, ...q.pieces].reduce((a, s) => a + s.text.join(' ').split(' ').length, 0) > 420)
  .map(q => `${q.t}`);
ok('and no issue is a book', big);

// ---- 3. What a mod brings: an event that can't wait, with words for the telegram and without
{
  const tell = (say, more) => {
    const x = structuredClone(w),
      f = Object.values(x.firms).find(f => f.open && f.way === 'linen mill') ?? Object.values(x.firms)[0];
    const was = [G.events, G.words.say];
    G.events = { ...G.events, 'trial:fire': { urgent: true, tells: 'trial-fire' } };
    G.words.say = { ...G.words.say, ...more };
    x.econ.news.push({ t: x.t, text: say, event: 'trial:fire', firm: f.id, place: f.place });
    press(x);
    [G.events, G.words.say] = was;
    return { q: issues(x).at(-1), wire: wires(x).findLast(y => y.t === x.t && y.kind === 'trial:fire') };
  };
  const a = tell("Fire has gutted the engine house at Pallister's mill", {
      'wire.trial-fire': [{ say: 'FIRE AT {PLACE} ENGINE HOUSE GONE' }],
    }),
    b = tell("Fire has gutted the engine house at Pallister's mill"),
    printed = JSON.stringify(a.q);
  ok(
    'a fire that a mod brings is in the paper',
    /Fire has gutted the engine house/.test(printed) ? [] : [printed.slice(0, 300)],
  );
  ok(
    'and comes by telegram, in its own words',
    /^FIRE AT [A-Z ]+ ENGINE HOUSE GONE$/.test(a.wire?.text) ? [] : [JSON.stringify(a.wire)],
  );
  ok(
    'or in those of the event',
    b.wire?.text === 'FIRE HAS GUTTED THE ENGINE HOUSE AT PALLISTERS MILL' ? [] : [JSON.stringify(b.wire)],
  );
}

if (process.argv.includes('--unsaid'))
  for (const [k, s, cond] of lines) {
    const [, kind] = k.split('.'),
      has = met.get(kind);
    if (!has || ['letter', 'signed', 'advert', 'did', 'market'].includes(kind)) continue;
    const no = [...holes(s).needs.map(x => x), ...(cond ?? '').split(/\s+/).filter(x => x && x[0] !== '!')].filter(
      x => !has.has(x) && !['cross', 'pleased', 'again', 'What', 'Post', 'who0', 'where', 'list'].includes(x),
    );
    if (no.length) console.log(`  never yet: ${k} needs ${no.join(', ')}: ${s.slice(0, 90)}`);
  }
process.exit(bad ? 1 : 0);
