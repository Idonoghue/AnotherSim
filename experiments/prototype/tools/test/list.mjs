// Every test there is, for tools/test.mjs. A line: [name, kind, seconds on a quiet Mac, how, what it is about]
// A sixth, if it judges a time among its sums: which of its lines do. If only those are wrong it is played again, alone
// kind: sums   needs no browser, and goes side by side with everything. how: the script and its arguments
//       flat   a page without its 3D picture (tools/test/kit.mjs): no graphics card, side by side
//       card   a page with it: one at a time, each with the card's lock
//       timed  a page, or sums, that judges times: when nothing else of ours runs
//       hand   only when asked for by name: pictures to look at, and measuring that judges nothing
// What it is about: files and folders. `changed` runs a test if one of these, or anything they import, or the test
// itself, has changed. What it only passes through on its way (the page that carries it, a month to pass the time) it
// isn't about.
import fs from 'node:fs';
import path from 'node:path';
const PAGE = ['page/main.mjs', 'page/index.html', 'page/serve.mjs', 'page/start/']; // what carries every page
const DESK = ['page/paper/', 'page/desk.mjs', 'page/words.mjs', 'page/style.css'];
const MODS = path.join(import.meta.dirname, '..', '..', 'mods'),
  mods = fs.readdirSync(MODS).filter(m => fs.existsSync(path.join(MODS, m, 'pack.json')));
export const TESTS = [
  ['ready', 'sums', 1, ['tools/ready-check.mjs', '{in}'], ['*']],
  ['format', 'sums', 12, ['tools/format.mjs', '--check', '--in', '{repo}'], ['*']],
  ['parts', 'sums', 1, ['tools/parts.mjs', '--in', '{repo}'], ['*']],
  ['types', 'sums', 4, ['tools/types.mjs', '--in', '{repo}'], ['contracts/', 'packs/', 'mods/', 'core/']],
  ...[1, 2, 3, 4].map(n => [`keep-${n}`, 'sums', 26, ['view/test-keep.mjs', `of=${n}/4`], ['view/keep.mjs']]),
  ['world', 'sums', 36, ['world/test.mjs', '1'], []],
  ...['1', '2', '3'].map(s => [`sim-${s}`, 'sums', 25, ['sim/check.mjs', s], [], /a month is quick/]),
  ...['1', '2', '3'].map(s => [`builders-${s}`, 'sums', 12, ['sim/builders-check.mjs', s], []]),
  ...['spots:1/3', 'spots:2/3', 'spots:3/3', 'grow', 'single', 'money'].map(k => [
    `extend-${k.replace(/:(\d).*/, '-$1')}`,
    'sums',
    20,
    ['world/test-extend.mjs', `only=${k}`],
    [],
  ]),
  ['trade', 'sums', 12, ['trade/check.mjs'], []],
  ['join', 'sums', 5, ['life/check-join.mjs'], []],
  ['flat', 'sums', 12, ['kits/flat-check.mjs'], []],
  ['packs', 'sums', 28, ['tools/packs-check.mjs'], [], /costs no more/],
  ...mods.map(m => [`mod-${m}`, 'sums', 15, ['tools/mod.mjs', 'check', `mods/${m}`], [`mods/${m}/`]]),
  ...[1, 2, 3, 4].map(s => [
    `absent-${s}`,
    'sums',
    45,
    ['view/test-absent.mjs', 'runs=1', `seed=${s}`],
    ['view/', 'life/'],
  ]),

  ['start', 'flat', 10, ['page/test-start.mjs'], [...PAGE, 'page/words.mjs']],
  ['letters', 'flat', 10, ['page/test-letters.mjs'], [...PAGE, ...DESK, 'trade/']],
  ['figures', 'flat', 10, ['page/test-figures.mjs'], [...PAGE, ...DESK, 'page/figures/', 'page/layers/']],
  ['panels', 'flat', 8, ['page/test-panels.mjs'], [...PAGE, ...DESK, 'trade/']],
  ['ways', 'flat', 12, ['page/test-ways.mjs'], [...PAGE, ...DESK, 'page/map.mjs']],
  ...['letters', 'terms', 'sweep', 'goods', 'cards'].map(k => [
    `paper-${k}`,
    'flat',
    { letters: 12, terms: 16, sweep: 18, goods: 25, cards: 12 }[k],
    ['page/test-paper.mjs'],
    [...PAGE, ...DESK, 'trade/'],
  ]),

  ['back', 'card', 8, ['page/test-back.mjs'], PAGE],
  ['days', 'card', 15, ['page/test-days.mjs'], [...PAGE, 'page/words.mjs', 'view/']],
  ['act', 'card', 15, ['page/test-act.mjs'], [...PAGE, ...DESK, 'sim/acts.mjs', 'view/']],
  ['build', 'card', 60, ['page/test-build.mjs'], [...PAGE, ...DESK, 'world/extend.mjs', 'sim/acts.mjs', 'view/']],
  ['layers', 'card', 40, ['page/test-layers.mjs'], [...PAGE, 'page/layers/', 'page/camera.mjs', 'page/map.mjs']],
  ['play', 'card', 25, ['page/test-play.mjs'], [...PAGE, 'page/camera.mjs', 'view/']],
  ['hard', 'card', 45, ['page/test-hard.mjs'], [...PAGE, 'view/']],
  ['works', 'card', 15, ['page/test-works.mjs'], ['view/', 'kits/', 'life/']],
  ['travel', 'card', 25, ['page/test-travel.mjs'], ['view/', 'page/camera.mjs']],
  ['years', 'card', 25, ['page/test-years.mjs'], ['view/', 'kits/']],
  ['life', 'card', 25, ['life/test-life.mjs'], ['life/', 'view/']],
  ['life-build', 'card', 18, ['life/test-build.mjs'], ['life/', 'view/']],
  ['life-works', 'card', 30, ['life/test-works.mjs'], ['life/', 'view/']],

  ['plans', 'timed', 8, ['page/test-plans.mjs'], ['page/desk.mjs', 'world/extend.mjs']],
  ['paper-town', 'timed', 30, ['page/test-paper.mjs'], [...PAGE, ...DESK, 'trade/', 'page/map.mjs']],
  ['layers-cost', 'timed', 25, ['page/test-layers-cost.mjs'], ['page/layers/', 'page/map.mjs']],
  ['life-cost', 'timed', 10, ['life/test-cost.mjs'], ['life/']],
  ['standing', 'timed', 50, ['view/test-standing.mjs'], ['view/', 'life/']],
  ['jumps', 'timed', 85, ['view/test-jumps.mjs'], ['view/']],
];
export const KINDS = ['sums', 'flat', 'card', 'timed', 'hand'];
