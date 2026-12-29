import fs from 'node:fs'; let t=fs.readFileSync('books2.mjs','utf8'); const r=(a,b)=>{if(t.split(a).length!==2)throw Error(a.slice(0,50));t=t.replace(a,()=>b);};
r("import fs from 'node:fs';","import fs from 'node:fs'; import { spend } from './shops.mjs'; export const X = { shops: false };");
// service jobs paid for by money coming in, plus small trades at the rate the shops doc uses, in place of the flat headcount
r("const svc = pop[i] * .23 +","const svc = X.shops ? paid[i] + trades[i] : pop[i] * .23 +");
r("tight = TOWNS.map((_, i) => {","build = TOWNS.map((_, i) => sum(Object.entries(HOODS).filter(([, k]) => k === i).map(([h]) => B.hoods[h].building * 9))), pub = [170, 28, 9, 13, 15, 13], base = TOWNS.map((_, i) => hire[i] + build[i] + pub[i] + (i === GATE ? 20 : 0) + haul * .15), trades = base.map(b => b * .3), paid = X.shops ? spend(base.map((b, i) => (b + trades[i]) * B.wage * 1.12), pop).total : 0, tight = TOWNS.map((_, i) => {");
fs.writeFileSync('books2.mjs',t);
