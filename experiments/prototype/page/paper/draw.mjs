// Every kind of sheet, by name. Runs in the worker, or in the page where a browser has no worker canvas. Nothing here
// may touch the page.
// facts: what the sheet needs from the world, as plain data (facts() in index.mjs gathers it).
import { sheet, turned } from './stock.mjs';
import { inking } from './inkwell.mjs';
import { OBJECTS, button } from './objects.mjs';
import { desk, glasses, drawer, slide, stood, laid } from './furniture.mjs';
import {
  cardStock,
  cuttingStock,
  telegramStock,
  envelopeStock,
  memoStock,
  contractStock,
  indexStock,
  planStock,
  blank,
} from './cards.mjs';
import { letterStock, officeStock, slipStock, answerStock } from './letters.mjs';
import { tradeStock, currentStock } from './trade.mjs';
import { bundleStock } from './records.mjs';
import { book, plateStock, orderStock } from './ledger.mjs';
import {
  accountStock,
  directiveStock,
  dossierStock,
  minuteStock,
  objectionStock,
  recordStock,
  standingStock,
} from '../cabinet/stocks.mjs';
import { chest, chestfront, folder, opened, tab } from '../cabinet/furnish.mjs';
import { askStock, pressStock } from '../news/stocks.mjs';
import { exchangeStock, returnStock, sumsStock } from '../start/stocks.mjs';
const CABINET = { chest, chestfront, folder, opened, tab }; // what its papers lie in
// How a sheet lies: its turn and folds, which the ink has to follow
const LIE = {
  bundle: (k, w, h) => bundleStock(k.slice(6), w, h),
  trade: (k, w, h, d, facts) => tradeStock(k.slice(5), w, h, facts),
  current: (k, w, h) => currentStock(k.slice(7), w, h),
  contract: (k, w, h, d, facts) => contractStock(k.slice(8), w, h, d, facts),
  index: (k, w, h) => indexStock(k.slice(5), w, h),
  card: (k, w, h) => cardStock(k.slice(4), w, h),
  cutting: (k, w, h) => cuttingStock(k.slice(7), w, h),
  memo: (k, w, h) => memoStock(k.slice(4), w, h),
  wire: (k, w, h) => telegramStock(k.slice(4), w, h),
  envelope: (k, w, h) => envelopeStock(k.slice(8), w, h),
  office: officeStock,
  slip: slipStock,
  answer: answerStock,
  order: orderStock,
  minute: (k, w, h) => minuteStock(k.slice(6), w, h),
  objection: (k, w, h) => objectionStock(k.slice(9), w, h),
  press: (k, w, h) => pressStock(k.slice(5), w, h),
  ask: (k, w, h) => askStock(k.slice(3), w, h),
  directive: (k, w, h) => directiveStock(k.slice(9), w, h),
  dossier: (k, w, h) => dossierStock(k.slice(7), w, h),
  record: (k, w, h) => recordStock(k.slice(6), w, h),
  account: (k, w, h) => accountStock(k.slice(7), w, h),
  standing: (k, w, h) => standingStock(k.slice(8), w, h),
  return: (k, w, h) => returnStock(k.slice(6), w, h),
  exchange: (k, w, h) => exchangeStock(k.slice(8), w, h),
  sums: (k, w, h) => sumsStock(k.slice(4), w, h),
};
export function lie(kind, id, w, h, d, facts) {
  const o = kind === 'letter' ? letterStock(facts, facts.letter, id, w, h, d) : LIE[kind]?.(kind + id, w, h, d, facts);
  return o
    ? {
        turn: o.turn || 0,
        folds: { h: (o.folds?.h || []).map(p => p * h), v: (o.folds?.v || []).map(p => p * w) },
        sun: o.sun,
        worn: o.worn,
        dog: turned(o),
      }
    : {};
}
export function draw(kind, id, w, h, d, facts) {
  if (kind === 'ink')
    return {
      under: inking({
        w,
        h,
        d,
        seed: facts.name,
        runs: facts.runs,
        m: facts.m,
        ...lie(facts.kind, id, w, h, d, facts.facts),
      }),
    };
  if (kind === 'letter') return sheet(letterStock(facts, facts.letter, id, w, h, d), d);
  if (kind === 'office') return sheet(officeStock('office' + id, w, h), d);
  if (kind === 'slip') return sheet(slipStock('slip' + id, w, h, d), d);
  if (kind === 'answer') return sheet(answerStock('answer' + id, w, h), d);
  if (kind === 'order') return sheet(orderStock('order' + id, w, h), d);
  if (kind === 'book') return book(id, w, h, d);
  if (kind === 'plate') return plateStock(facts, w, h, d);
  if (kind === 'plan') return planStock(facts, w, h, d);
  if (kind === 'strip') return blank(w, h, d, facts.m);
  if (LIE[kind] && !['office', 'slip', 'answer', 'order'].includes(kind))
    return sheet(LIE[kind](kind + id, w, h, d, facts), d);
  if (kind === 'slide') return slide(id, w, h, d);
  if (kind === 'stood') return stood(id, w, h, d);
  if (kind === 'laid') return laid(id, w, h, d);
  if (kind === 'desk') return desk(id, w, h, d, facts);
  if (kind === 'glass') return glasses(id, w, h, d, facts);
  if (kind === 'drawer') return drawer(id, w, h, d, facts);
  if (CABINET[kind]) return CABINET[kind](id, w, h, d);
  if (kind === 'btn') return button(id, w, h, d, facts.m);
  if (OBJECTS[kind]) return OBJECTS[kind](id, w, h, d);
  throw Error('no such paper: ' + kind);
}
