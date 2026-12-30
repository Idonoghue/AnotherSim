// What owners did with ten years, nobody playing and nobody answering the post.   node sim/probes/owners.mjs 1,2,3 [months] [say]
//   say: a line of history for each owner. Otherwise a table a region and the letters by kind
import { load } from '../../world/make.mjs'; import { start, month, allMoney } from '../index.mjs'; import { census } from '../index.mjs'; import * as O from '../../trade/offers.mjs'; import { cash, owners, firmsOf, debt } from '../../trade/books.mjs'; import { totalOf } from './wealth.mjs';
const deeds = {}; const seeds = (process.argv[2] || '1,2,3').split(',').map(Number), n = +(process.argv[3] || 120), say = process.argv.includes('say'), same = process.argv.includes('one'), kinds = {}, by = {}; let letters = 0, months = 0, quiet = 0;
for (const s of seeds) {
  const raw = await load(same ? 1 : s <= 3 ? s : 1); raw.seed = s; const w = start(raw), W0 = Object.fromEntries(owners(w).filter(i => !i.startsWith('shops')).map(i => [i, totalOf(w, i)])), homes0 = Object.values(census(w)).reduce((a, c) => a + c.homes, 0); let peak = 0;
  for (let i = 0; i < n; i++) { let ev; month(w, { due: x => { ev = O.due(x); } }); const L = ev.filter(e => e.kind === 'letter'); letters += L.length; months++; if (!L.length) quiet++; }
  for (const o of Object.values(w.econ.owners || {})) for (const d of o.did) deeds[d.k] = (deeds[d.k] || 0) + 1;
  for (const l of w.trade.letters) { kinds[l.kind] = (kinds[l.kind] || 0) + 1; by[l.to] = (by[l.to] || 0) + 1; }
  const h = w.econ.history, last = h.at(-1), built = w.log.filter(e => e.type === 'built' && e.t > 0).map(e => w.buildings[e.id]), kits = {}; for (const b of built) kits[b.kit] = (kits[b.kit] || 0) + 1;
  console.log(`\nregion ${s}: people ${[0, 30, 60, 90, n - 1].filter(i => i < n).map(i => h[i].people).join(' ')} homes ${homes0} > ${last.homes} empty ${Object.values(last.places).reduce((a, p) => a + p.empty, 0)} wage ${last.wage} our cash ${last.cash} built ${JSON.stringify(kits)} slumps ${w.econ.news.filter(x => /ordering less|picking up/.test(x.text)).map(x => x.t).join('-') || 'none'} money ${allMoney(w).toFixed(4)}`);
  console.log('  shut', Object.values(w.firms).filter(f => !f.open).map(f => f.name).join(' ') || 'nothing', '| ever', w.econ.news.filter(x => /has closed/.test(x.text)).map(x => `${x.t} ${x.text.split(' has')[0]}`).join(', '));
  const W1 = Object.fromEntries(owners(w).filter(i => !i.startsWith('shops')).map(i => [i, totalOf(w, i)])), all = Object.values(W1).reduce((a, x) => a + x.all, 0);
  for (const i in W1) { const x = W1[i], y = W0[i]; console.log(`  ${i.padEnd(16)} money ${String(Math.round(y?.money || 0)).padStart(6)} > ${String(Math.round(x.money)).padStart(6)}   works ${String(Math.round(y?.works || 0)).padStart(6)} > ${String(Math.round(x.works)).padStart(6)}   houses and land ${String(Math.round(y?.land || 0)).padStart(6)} > ${String(Math.round(x.land)).padStart(6)}   shares ${Math.round(x.shares)}   debt ${Math.round(x.debt)}   has ${Math.round(100 * x.all / all)}% of it`); if (say && w.econ.owners?.[i]?.did) console.log('      ' + (w.parties[i]?.temper ? '' : '') + w.econ.owners[i].did.map(d => `${1904 + Math.floor((d.t + 2) / 12)}: ${d.text}`).join('. ')); }
}
if (process.argv.includes('deeds')) console.log('deeds', deeds);
console.log(`\nletters ${letters} in ${months} months, ${Math.round(100 * quiet / months)}% of months without one`, kinds, by);
