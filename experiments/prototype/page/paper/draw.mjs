// Every kind of sheet, by name. Runs in the worker, or in the page where a browser has no worker canvas. Nothing here may touch the page.
// facts: what the sheet needs from the world, as plain data (facts() in index.mjs gathers it).
import { sheet } from './stock.mjs'; import { letterStock, officeStock, slipStock, answerStock } from './letters.mjs'; import { book, plateStock, orderStock } from './ledger.mjs';
export function draw(kind, id, w, h, d, facts) {
  if (kind === 'letter') return sheet(letterStock(facts, facts.letter, id, w, h, d), d); if (kind === 'office') return sheet(officeStock('office' + id, w, h), d); if (kind === 'slip') return sheet(slipStock('slip' + id, w, h, d), d); if (kind === 'answer') return sheet(answerStock('answer' + id, w, h), d);
  if (kind === 'order') return sheet(orderStock('order' + id, w, h), d); if (kind === 'book') return book(id, w, h, d); if (kind === 'plate') return plateStock(facts, w, h, d); throw Error('no such paper: ' + kind);
}
