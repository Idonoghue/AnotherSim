// Every test there is, for tools/test.mjs. A line: [name, kind, seconds on a quiet Mac, how, what it is about]
// A sixth, if it judges a time among its sums: which of its lines do. If only those are wrong it is played again, alone
// kind: sums   needs no browser, and goes side by side with everything. how: the script and its arguments
//       flat   a page without its 3D picture (tools/test/kit.mjs): no graphics card, side by side
//       card   a page with it: one at a time, each with the card's lock
//       timed  a page, or sums, that judges times: when nothing else of ours runs
//       hand   only when asked for by name: pictures to look at, and measuring that judges nothing
// What it is about: files and folders, and all they import. With a ! behind it only the file itself. `changed` runs a
// test if one of these has changed, or its own script; for sums, all that its script imports as well. What a page test
// only passes through on its way (the page that carries it, a month to pass the time) it isn't about: `all` finds that.
// Nor do the picture's tests look into sim/ and trade/ because something they draw imports a rule from there: rules are
// for the sums, and for the pages that show their figures. -rules says the same of another test.
import fs from 'node:fs';
import path from 'node:path';
const PAGE = ['page/main.mjs!', 'page/index.html!', 'page/serve.mjs!', 'page/start/']; // what carries every page
const paper = (...L) => L.map(f => `page/paper/${f}`);
// Paper, ink and the desk's edge: under every sheet
const DESK = [
  ...paper('index.mjs!', 'paper.css', 'rail.mjs', 'cards.mjs', 'draw.mjs', 'worker.mjs', 'gather.mjs'),
  ...['page/desk.mjs!', 'page/words.mjs', 'page/style.css', 'page/news/'],
];
const POST = [...DESK, ...paper('letters.mjs', 'contract.mjs', 'contract.css', 'scale.mjs', 'stamps.mjs'), 'trade/'];
const GOODS = paper('trade.mjs', 'trade-panel.mjs');
const MAP = ['page/map.mjs', 'page/map-work.mjs', ...paper('survey.mjs', 'survey-work.mjs')];
const LEDGER = paper('ledger.mjs', 'playfair.mjs', 'records.mjs');
const MODS = path.join(import.meta.dirname, '..', '..', 'mods'),
  mods = fs.readdirSync(MODS).filter(m => fs.existsSync(path.join(MODS, m, 'pack.json')));
export const TESTS = [
  ['ready', 'sums', 1, ['tools/ready-check.mjs', '{in}'], ['*']],
  ['format', 'sums', 12, ['tools/format.mjs', '--check', '--in', '{repo}'], ['*']],
  ['parts', 'sums', 1, ['tools/parts.mjs', '--in', '{repo}'], ['*']],
  ['alike', 'sums', 1, ['tools/sums.mjs', '--in', '{repo}'], ['*']],
  ['types', 'sums', 4, ['tools/types.mjs', '--in', '{repo}'], ['contracts/', 'packs/', 'mods/', 'core/']],
  ...[1, 2, 3, 4].map(n => [`keep-${n}`, 'sums', 26, ['view/test-keep.mjs', `of=${n}/4`], ['view/keep.mjs']]),
  ['strips', 'sums', 100, ['view/test-strips.mjs'], ['view/', 'life/', '-rules']],
  ['world', 'sums', 36, ['world/test.mjs', '1'], []],
  ...['1', '2', '3'].map(s => [`sim-${s}`, 'sums', 25, ['sim/check.mjs', s], [], /a month is quick/]),
  ...['1', '2', '3'].map(s => [`builders-${s}`, 'sums', 12, ['sim/builders-check.mjs', s], []]),
  ...['spots:1/3', 'spots:2/3', 'spots:3/3', 'grow', 'single', 'money'].map(k => [
    `extend-${k.replace(/:(\d).*/, '-$1')}`,
    'sums',
    20,
    ['world/test-extend.mjs', `only=${k}`],
    k === 'money' ? [] : ['-rules'],
  ]),
  ['beginnings', 'sums', 20, ['sim/beginning-check.mjs'], []],
  ['large', 'sums', 110, ['sim/beginning-check.mjs', 'large'], ['world/', 'packs/base-1904/regions/', '-rules']],
  ['again', 'sums', 20, ['tools/replay-check.mjs'], []],
  ['older', 'sums', 5, ['sim/older-check.mjs'], ['sim/older.json.br']],
  ['departments', 'sums', 15, ['sim/departments/check.mjs'], []],
  ['planning', 'sums', 35, ['sim/departments/planning-check.mjs'], []],
  ['change', 'sums', 15, ['sim/departments/change-check.mjs'], []],
  ['works-office', 'sums', 60, ['sim/departments/works-check.mjs'], []],
  ['finance', 'sums', 15, ['sim/departments/finance-check.mjs'], []],
  ['staff', 'sums', 60, ['sim/departments/staff-check.mjs'], []],
  ['traits', 'sums', 5, ['sim/departments/traits-check.mjs'], []],
  ['spots', 'sums', 10, ['page/cabinet/spots-check.mjs'], []],
  ['faces', 'sums', 15, ['page/portraits/check.mjs', '20'], ['packs/base-1904/portraits/', 'core/read.mjs']],
  ['trade', 'sums', 12, ['trade/check.mjs'], []],
  ['newspaper-1', 'sums', 20, ['tools/paper-check.mjs', '1'], []],
  ['newspaper-2', 'sums', 20, ['tools/paper-check.mjs', '2', '7', '--ill'], []],
  ['join', 'sums', 5, ['life/check-join.mjs'], []],
  ['carts', 'sums', 30, ['life/check-carts.mjs'], []],
  ['flat', 'sums', 12, ['kits/flat-check.mjs'], []],
  ['cards', 'sums', 30, ['tools/cards-check.mjs'], []],
  ['packs', 'sums', 28, ['tools/packs-check.mjs'], [], /costs no more/],
  ['lending', 'sums', 15, ['tools/lending-check.mjs'], ['mods/']],
  ['clock', 'sums', 25, ['tools/clock-check.mjs'], ['mods/great-break/']],
  ['offices', 'sums', 15, ['tools/offices-check.mjs'], ['mods/relief-office/', 'mods/dear-money/']],
  ...mods.map(m => [`mod-${m}`, 'sums', 15, ['tools/mod.mjs', 'check', `mods/${m}`], [`mods/${m}/`]]),
  ...[1, 2, 3, 4].map(s => [
    `absent-${s}`,
    'sums',
    45,
    ['view/test-absent.mjs', 'runs=1', `seed=${s}`],
    ['view/', 'life/', '-rules'],
  ]),

  ['start', 'flat', 10, ['page/test-start.mjs'], [...PAGE, 'page/words.mjs']],
  ['profiles', 'flat', 15, ['page/test-profiles.mjs'], [...PAGE, 'packs/base-1904/scenarios.mjs', 'core/save.mjs!']],
  ['letters', 'flat', 10, ['page/test-letters.mjs'], [...PAGE, ...POST]],
  ['replay', 'flat', 18, ['page/test-replay.mjs'], [...PAGE, ...POST, 'core/', 'sim/acts.mjs!', 'tools/replay.mjs!']],
  [
    'cabinet',
    'flat',
    12,
    ['page/test-cabinet.mjs'],
    [...PAGE, ...DESK, 'page/cabinet/', 'page/portraits/', 'packs/base-1904/portraits/', 'sim/departments/index.mjs!'],
  ],
  [
    'news',
    'flat',
    25,
    ['page/test-news.mjs'],
    [
      ...[...PAGE, ...DESK, 'trade/gazette.mjs!', 'trade/press/', 'packs/base-1904/paper/'],
      ...['page/cabinet/papers.mjs!', 'page/portraits/'],
    ],
  ],
  [
    'by-hand',
    'flat',
    18,
    ['page/test-by-hand.mjs'],
    [...PAGE, ...POST, ...LEDGER, 'page/cabinet/', 'page/money/', 'page/build/hand.mjs', 'page/build/index.mjs!'],
  ],
  ['figures', 'flat', 10, ['page/test-figures.mjs'], [...PAGE, ...DESK, ...LEDGER, 'page/figures/', 'page/layers/']],
  [
    'panels',
    'flat',
    8,
    ['page/test-panels.mjs'],
    [...PAGE, ...DESK, ...GOODS, 'page/build/', 'trade/web-panel.mjs', 'trade/offer-panel.mjs', 'sim/acts.mjs!'],
  ],
  ['ways', 'flat', 12, ['page/test-ways.mjs'], [...PAGE, ...DESK, ...MAP, '-rules']],
  ['paper-letters', 'flat', 12, ['page/test-paper.mjs'], [...PAGE, ...POST]],
  ['paper-terms', 'flat', 16, ['page/test-paper.mjs'], [...PAGE, ...POST]],
  ['paper-contract', 'flat', 10, ['page/test-paper.mjs'], [...PAGE, ...POST]],
  ['paper-sweep', 'flat', 18, ['page/test-paper.mjs'], [...PAGE, ...POST]],
  ['paper-goods', 'flat', 25, ['page/test-paper.mjs'], [...PAGE, ...DESK, ...GOODS, ...MAP, 'trade/web-panel.mjs']],
  ['paper-cards', 'flat', 12, ['page/test-paper.mjs'], [...PAGE, ...DESK, ...LEDGER, 'page/inspect.mjs']],

  ['back', 'card', 8, ['page/test-back.mjs'], PAGE],
  ['days', 'card', 15, ['page/test-days.mjs'], [...PAGE, 'page/words.mjs', 'view/']],
  ['gauge', 'card', 15, ['page/test-gauge.mjs'], ['page/gauge.mjs', 'page/main.mjs!']],
  ['places', 'flat', 20, ['page/test-places.mjs'], [...PAGE, 'page/cabinet/', 'page/camera.mjs!', 'page/desk.mjs!']],
  [
    'offices-page',
    'flat',
    30,
    ['page/test-offices.mjs'],
    [...PAGE, 'page/cabinet/', 'mods/relief-office/', 'sim/departments/index.mjs!'],
  ],
  ['mods', 'card', 40, ['page/test-mods.mjs'], [...PAGE, 'core/', 'kits/index.mjs!', 'sim/mods.mjs!', 'mods/cider/']],
  ['lent', 'card', 20, ['page/test-lent.mjs'], [...PAGE, 'core/', 'kits/index.mjs!', 'raise.mjs!', 'view/work.mjs!']],
  [
    'act',
    'card',
    15,
    ['page/test-act.mjs'],
    [...PAGE, 'page/desk.mjs!', 'page/inspect.mjs!', 'sim/acts.mjs!', 'view/index.mjs!'],
  ],
  [
    'build',
    'card',
    60,
    ['page/test-build.mjs'],
    [...PAGE, 'page/desk.mjs!', 'page/build/', 'world/extend.mjs!', 'world/divide.mjs!', 'sim/acts.mjs!', 'view/'],
  ],
  ['ground', 'card', 25, ['page/test-ground.mjs'], [...PAGE, 'page/cabinet/', 'page/camera.mjs!', 'page/desk.mjs!']],
  ['layers', 'card', 40, ['page/test-layers.mjs'], [...PAGE, 'page/layers/', 'page/camera.mjs!', 'page/map.mjs!']],
  ['play', 'card', 25, ['page/test-play.mjs'], [...PAGE, 'page/camera.mjs!', 'view/']],
  ['hard', 'card', 45, ['page/test-hard.mjs'], [...PAGE, 'view/']],
  ['works', 'card', 15, ['page/test-works.mjs'], ['view/', 'kits/', 'life/']],
  ['travel', 'card', 25, ['page/test-travel.mjs'], ['view/', 'page/camera.mjs!']],
  ['years', 'card', 25, ['page/test-years.mjs'], ['view/', 'kits/']],
  ['life', 'card', 25, ['life/test-life.mjs'], ['life/', 'view/']],
  ['life-build', 'card', 18, ['life/test-build.mjs'], ['life/', 'view/']],
  ['life-works', 'card', 30, ['life/test-works.mjs'], ['life/', 'view/']],

  ['plans', 'timed', 8, ['page/test-plans.mjs'], ['page/build/', 'page/desk.mjs!', 'world/extend.mjs!']],
  [
    'paper-town',
    'timed',
    30,
    ['page/test-paper.mjs'],
    ['page/paper/index.mjs!', 'page/map.mjs!', ...paper('survey.mjs', 'survey-work.mjs')],
  ],
  ['layers-cost', 'timed', 25, ['page/test-layers-cost.mjs'], ['page/layers/', 'page/map.mjs!']],
  ['life-cost', 'timed', 10, ['life/test-cost.mjs'], ['life/']],
  ['standing', 'timed', 50, ['view/test-standing.mjs'], ['view/', 'life/']],
  ['jumps', 'timed', 85, ['view/test-jumps.mjs'], ['view/']],

  ['slow', 'hand', 30, ['page/test-slow.mjs'], []],
  ['film', 'hand', 60, ['page/test-film.mjs'], []],
];
