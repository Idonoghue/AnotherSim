// Toy model: goods moving between towns. Do businesses rise and fall for reasons, or only because of dice?
// Run: node docs/design/models/goods-toy.mjs
//
// Ten towns, eight goods, about thirty companies. Every town has its own price for every good.
// Goods go to the next town when the price gap beats the freight, up to what the road or railway can carry.
// A company earns its local price times output, minus inputs, wages and rent, and closes when its cash runs out.
// Questions:
//   1. With no weather and no world shocks at all, do companies still differ, fail and get replaced?
//   2. When one closes, what had changed? Is it always the same cause?
//   3. You lay one railway. Who gains, and who loses?
//   4. What is lost if the region has one price for each good, and nothing is shipped?
// Every constant is a guess in rough 1900s pounds and tonnes. Trust directions only.

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const sum = a => a.reduce((x, y) => x + y, 0), mean = a => sum(a) / (a.length || 1), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))] ?? NaN;

const G = ['grain', 'coal', 'fibre', 'iron', 'cloth', 'tools', 'brick', 'beer'], [GRAIN, COAL, FIBRE, IRON, CLOTH, TOOLS, BRICK, BEER] = G.keys();
const WORLD = [8, 0.9, 50, 5, 140, 24, 1.5, 6]; // price per tonne Outside
// What it takes to make one tonne: goods in, months of work, and what a new works makes in a month.
const MAKES = {
  farm:     { out: GRAIN, use: [], work: 0.85, size: 260 },
  colliery: { out: COAL, use: [], work: 0.085, size: 1800 },
  mill:     { out: CLOTH, use: [[FIBRE, 1.12], [COAL, 5]], work: 11, size: 45 },
  foundry:  { out: TOOLS, use: [[IRON, 1.1], [COAL, 2.5]], work: 2.1, size: 150 },
  brickworks: { out: BRICK, use: [[COAL, 0.2]], work: 0.11, size: 160 },
  brewery:  { out: BEER, use: [[GRAIN, 0.2], [COAL, 0.1]], work: 0.45, size: 260 },
};
const N = 10, YEARS = 60, KNOB = (k, d) => Number(process.env[k] ?? d), CART = KNOB('CART', 0.05), RAIL = 0.006, FIXED = KNOB('FIXED', 0.09); // set CART, FIXED or SEEDS to try other guesses
const freight = l => l.rail ? 0.12 + RAIL * l.km : 0.04 + CART * l.km, most = l => l.rail ? 14000 : 2500;
// Cheapest way between every two towns, and the links it uses.
function ways(links) {
  const D = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => i === j ? { c: 0, via: [] } : { c: Infinity, via: [] }));
  for (const l of links) if (!l.shut) { const c = freight(l); if (c < D[l.a][l.b].c) D[l.a][l.b] = D[l.b][l.a] = { c, via: [l] }; }
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (D[i][k].c + D[k][j].c < D[i][j].c - 1e-9) D[i][j] = { c: D[i][k].c + D[k][j].c, via: [...D[i][k].via, ...D[k][j].via] };
  return D;
}

function region(seed) {
  const r = rng(seed * 7919), at = Array.from({ length: N }, () => [24 * r(), 24 * r()]);
  const d = (a, b) => Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]), links = [], seen = new Set([0]);
  while (seen.size < N) { let best = null; for (const a of seen) for (let b = 0; b < N; b++) if (!seen.has(b) && (!best || d(a, b) < best.km)) best = { a, b, km: d(a, b) }; seen.add(best.b); links.push(best); }
  for (let i = 0; i < 40 && links.length < N + 2; i++) { const a = Math.floor(N * r()), b = Math.floor(N * r()); if (a !== b && d(a, b) < 12 && !links.some(l => (l.a === a && l.b === b) || (l.a === b && l.b === a))) links.push({ a, b, km: d(a, b) }); }
  links.forEach((l, i) => { l.rail = i < 3; });
  return { links, coalAt: [1 + Math.floor(4 * r()), 5 + Math.floor(5 * r())], soil: at.map(() => 0.75 + 0.5 * r()) };
}

function run(seed, opt = {}) {
  const map = region(seed), r = rng(seed + 1), wx = rng(seed + 500), links = map.links.map(l => ({ ...l }));
  const price = Array.from({ length: N }, () => [...WORLD]), stock = Array.from({ length: N }, () => G.map(() => 200));
  const people = Array.from({ length: N }, (_, i) => (i === 0 ? 5000 : 1500 + 2500 * r())), homes = people.map(p => p / 4.6), wage = people.map(() => 5);
  const world = [...WORLD], firms = [], dead = []; let id = 0, best = 1;
  // Each company has its own dice, so changing one thing elsewhere doesn't reroll everybody.
  const found = (kind, town, year) => { const r = rng(seed * 100003 + id * 977 + 13), f = { id: id++, r, kind, town, born: year, made: best, skill: opt.alike ? 1 : clamp(1 + 0.09 * gauss(r), 0.8, 1.2), until: year + 8 + 14 * r(), local: r() < 0.5, dug: 0, books: [], size: MAKES[kind].size * (0.6 + 0.8 * r()) };
    f.cash = f.size * WORLD[MAKES[kind].out] * 4; f.start = f.cash; firms.push(f); return f; };
  for (let t = 0; t < N; t++) { found('farm', t, 0); found('farm', t, 0); if (r() < 0.6) found('brewery', t, 0); if (r() < 0.35) found('brickworks', t, 0); }
  for (const t of map.coalAt) found('colliery', t, 0);
  for (let i = 0; i < 3; i++) found('mill', Math.floor(N * r()), 0); for (let i = 0; i < 2; i++) found('foundry', Math.floor(N * r()), 0);
  const cost = (k, t, skill, made, dug, soil) => { const m = MAKES[k]; const w = m.work / (made * skill * (k === 'farm' ? soil : 1)) * (1 + dug); return { goods: sum(m.use.map(([g, q]) => q * price[t][g] / (0.5 + 0.5 * skill))), wages: w * wage[t], w }; };
  let harvest = 1, way = ways(links); const track = [];
  const usual = price.map(p => [...p]); // what people think each price normally is, used when somebody opens a works
  for (let y = 0; y < YEARS; y++) {
    best *= 1.012; world[CLOTH] *= 0.994; world[TOOLS] *= 0.996; // rivals Outside get better at it too
    if (opt.shocks) { harvest = clamp(1 + 0.13 * gauss(wx), 0.6, 1.3); for (let g = 0; g < 8; g++) world[g] *= Math.exp(0.09 * gauss(wx) - 0.25 * Math.log(world[g] / (WORLD[g] * (g === CLOTH ? 0.994 ** y : g === TOOLS ? 0.996 ** y : 1)))); }
    if (opt.rail && y === 10) for (const l of links) if (l === links[opt.rail]) l.rail = true;
    if (y === 10) way = ways(links);
    const built = Array(N).fill(0);
    for (let m = 0; m < 12; m++) {
      const need = Array.from({ length: N }, () => G.map(() => 0)), made = Array.from({ length: N }, () => G.map(() => 0)), hire = Array(N).fill(0);
      for (const f of firms) {
        const k = MAKES[f.kind], c = cost(f.kind, f.town, f.skill, f.made, f.dug, map.soil[f.town]), p = price[f.town][k.out], unit = c.goods + c.wages;
        const run = clamp(1 + 2.5 * (p / unit - 1.05), 0.03, 1) * f.size * (f.kind === 'farm' ? harvest : 1);
        for (const [g, q] of k.use) need[f.town][g] += q * run / (0.5 + 0.5 * f.skill);
        made[f.town][k.out] += run; hire[f.town] += run * c.w;
        const fixed = FIXED * f.size * WORLD[k.out] * 1; const profit = run * (p - unit) - fixed;
        f.cash += profit; f.dig = (f.dig ?? 0) + run; f.year = f.year ?? { p: 0, goods: 0, wages: 0, run: 0, profit: 0, rev: 0 };
        const Y = f.year; Y.p += p / 12; Y.goods += c.goods / 12; Y.wages += c.wages / 12; Y.run += run; Y.profit += profit; Y.rev += run * p;
      }
      for (let t = 0; t < N; t++) {
        const P = people[t], buy = [P * 0.022, P * 0.09, 0, 0, P * 0.0006, P * 0.001, P * 0.012 + built[t] * 40, P * 0.03];
        const like = [0.3, 0.4, 0, 0, 0.8, 0.8, 0.8, 0.9];
        for (let g = 0; g < 8; g++) need[t][g] += buy[g] * (WORLD[g] / price[t][g]) ** like[g];
      }
      for (const l of links) l.room = most(l);
      const roomOn = via => opt.one ? 1e9 : Math.min(1e9, ...via.map(l => l.room)), take = (via, q) => { if (!opt.one) for (const l of via) l.room -= q; };
      const fr = (a, b) => opt.one ? 0 : way[a][b].c, left = need.map((n, t) => n.map((q, g) => { const have = stock[t][g] + made[t][g]; stock[t][g] = Math.max(0, have - q); return q; }));
      for (const g of [CLOTH, TOOLS, FIBRE, BEER, GRAIN, IRON, COAL, BRICK]) { // dear goods get the wagons first
        const spare = t => Math.max(0, stock[t][g] - left[t][g]), short = t => Math.max(0, left[t][g] * 1.5 - stock[t][g]), gate = 0.35, pairs = [];
        for (let a = 0; a < N; a++) if (spare(a) > 0) for (let b = 0; b < N; b++) if (a !== b && short(b) > 0) { const gap = price[b][g] - price[a][g] - fr(a, b); if (gap > 0) pairs.push([gap, a, b]); }
        for (const [, a, b] of pairs.sort((x, y) => y[0] - x[0])) { const q = Math.min(spare(a), short(b), roomOn(way[a][b].via)); if (q > 0) { stock[a][g] -= q; stock[b][g] += q; take(way[a][b].via, q); } }
        for (let t = 0; t < N; t++) { const top = world[g] + gate + fr(0, t), low = Math.max(world[g] * 0.1, world[g] - gate - fr(0, t)), via = way[0][t].via;
          price[t][g] = clamp(price[t][g] * (1 + 0.12 * clamp((left[t][g] * 1.5 - stock[t][g]) / (left[t][g] + made[t][g] + 5), -1, 1)), WORLD[g] * 0.1, WORLD[g] * 6);
          // While there is room on the way to the Outside, it caps the price from above and holds it up from below.
          if (price[t][g] >= top) { const q = Math.min(short(t), roomOn(via)); stock[t][g] += q; take(via, q); if (short(t) < 1) price[t][g] = top; }
          if (price[t][g] <= low) { const q = Math.min(spare(t), roomOn(via)); stock[t][g] -= q; take(via, q); if (spare(t) < 1) price[t][g] = low; else stock[t][g] *= 0.6; }
          // Nobody pays more than a neighbor's price plus the freight, or sells for less than it minus the freight.
          if (left[t][g] + made[t][g] < 1) { let lo = 0, hi = top; for (let b = 0; b < N; b++) if (b !== t && left[b][g] + made[b][g] >= 1) { hi = Math.min(hi, price[b][g] + fr(b, t)); lo = Math.max(lo, price[b][g] - fr(b, t)); } price[t][g] = clamp(price[t][g], Math.max(lo, low), Math.max(hi, lo, low)); }
          usual[t][g] += (price[t][g] - usual[t][g]) * 0.03; }
        if (opt.one) { const n = left.map(x => x[g] + 1), all = sum(n), p = sum(price.map((x, t) => x[g] * n[t])) / all, st = sum(stock.map(x => x[g])); for (let t = 0; t < N; t++) { price[t][g] = p; stock[t][g] = st * n[t] / all; } }
      }
      for (let t = 0; t < N; t++) { const hands = people[t] * 0.42, shops = people[t] * 0.2, tight = (hire[t] + shops) / hands;
        const living = 0.55 + 0.25 * price[t][GRAIN] / 8 + 0.1 * price[t][COAL] / 0.9 + 0.1 * clamp(people[t] / 4.6 / homes[t], 0.7, 1.6);
        wage[t] += (5 * living * best * clamp(tight, 0.75, 1.5) ** 0.6 - wage[t]) * 0.05; people[t] *= 1 + 0.004 * clamp(tight - 0.9, -0.6, 0.8); }
      for (let t = 0; t < N; t++) { const b = Math.max(0, people[t] / 4.6 - homes[t]) * 0.04; homes[t] += b; built[t] = b; }
    }
    for (const f of [...firms]) { const Y = f.year; f.year = null; f.books.push({ y, p: Y.p, goods: Y.goods, wages: Y.wages, profit: Y.profit / (Y.rev || 1), made: f.made / best, skill: f.skill, dug: f.dug, use: Y.run / 12 / f.size, wage: wage[f.town] / best, world: world[MAKES[f.kind].out], rivals: sum(firms.filter(o => o !== f && o.kind === f.kind).map(o => o.size)) });
      if (f.kind === 'colliery') f.dug += 0.012 * (f.dig / 12 / 1800); f.dig = 0;
      if (y > f.until) { f.until = y + 8 + 14 * f.r(); f.skill = opt.alike ? 1 : clamp(1 + 0.09 * gauss(f.r), 0.8, 1.2); }
      const spare = f.cash - f.start; // a local owner puts money back into the works; an absent one takes it out
      if (spare > 0) { f.cash -= spare * (f.local ? 0.35 : 0.8); if (f.made < best * 0.93 && spare > f.start * 0.15) { f.made += (best - f.made) * (f.local ? 0.7 : 0.45); f.cash -= f.start * 0.1; } }
      if (f.cash < (f.local ? -0.35 : 0) * f.start) { firms.splice(firms.indexOf(f), 1); dead.push({ ...f, died: y }); } }
    if (y % 1 === 0) { // somebody opens a works where the sums look best
      let pick = null; for (let t = 0; t < N; t++) for (const kind of Object.keys(MAKES)) { if (kind === 'colliery' && !map.coalAt.includes(t)) continue; if (kind === 'farm' && firms.filter(f => f.kind === 'farm' && f.town === t).length >= 3) continue;
        const c = cost(kind, t, 1, best, 0, map.soil[t]), o = MAKES[kind].out, p = 0.5 * usual[t][o] + 0.5 * Math.min(usual[t][o], Math.max(world[o] * 0.1, world[o] - 0.35 - (opt.one ? 0 : way[0][t].c))), g = (p - c.goods - c.wages) / p - FIXED * WORLD[MAKES[kind].out] / p - 0.05; if (g > 0.05 && (!pick || g > pick.g)) pick = { kind, town: t, g }; }
      if (pick && rng(seed * 31 + y * 7)() < 0.6) found(pick.kind, pick.town, y + 1); }
    track.push({ price: price.map(p => [...p]), firms: firms.length, people: sum(people) });
  }
  return { firms, dead, track, people };
}

// What changed most between a company's best three years and its last two?
function why(f) {
  const b = f.books; if (b.length < 6) return 'never got going'; const at = i => { const s = b.slice(i, i + 3); return Object.fromEntries(Object.keys(s[0]).map(k => [k, mean(s.map(x => x[k]))])); };
  let top = 0; for (let i = 0; i + 3 <= b.length - 2; i++) if (at(i).profit > at(top).profit) top = i;
  const A = at(top), Z = at(b.length - 3), unit = A.p;
  const drop = (A.p - Z.p) / unit, abroad = clamp((A.world - Z.world) / unit, 0, Math.max(0, drop));
  const parts = { 'world price fell': abroad, [Z.rivals > A.rivals * 1.05 ? 'a new rival here' : 'customers went elsewhere']: drop - abroad, 'inputs dearer': (Z.goods - A.goods) / unit };
  const lab = Z.wages - A.wages, eff = x => (1 + x.dug) / (x.made * x.skill), work = A.wages; // split the wage bill by cause
  parts['old works'] = work * (A.made / Z.made - 1) / unit; parts['weaker manager'] = work * (A.skill / Z.skill - 1) / unit; parts['seam running out'] = work * ((1 + Z.dug) / (1 + A.dug) - 1) / unit; parts['local wages up'] = work * (Z.wage / A.wage - 1) / unit;
  return Object.entries(parts).sort((x, y) => y[1] - x[1])[0][0];
}

const SEEDS = KNOB('SEEDS', 24), seeds = Array.from({ length: SEEDS }, (_, i) => i + 1), t0 = Date.now();
const report = (name, opt) => {
  const all = seeds.map(s => run(s, opt)), dead = all.flatMap(x => x.dead), live = all.flatMap(x => x.firms), causes = {};
  for (const f of dead) { const w = why(f); causes[w] = (causes[w] ?? 0) + 1; }
  const marg = all.flatMap(x => [...x.firms, ...x.dead].flatMap(f => f.books.slice(5).map(b => b.profit)));
  const gapOf = g => mean(all.map(x => mean(x.track.slice(10).map(k => { const p = k.price.map(q => q[g]); return Math.max(...p) / Math.min(...p); }))));
  console.log(`\n${name}\n  closures ${(dead.length / SEEDS).toFixed(1)} per region in ${YEARS} years, ${mean(all.map(x => x.track.at(-1).firms)).toFixed(0)} companies at the end, ${(mean(all.map(x => x.track.at(-1).people)) / 1000).toFixed(0)}k people`);
  console.log(`  margin p10/p50/p90  ${[0.1, 0.5, 0.9].map(q => (100 * pct(marg, q)).toFixed(0) + '%').join(' / ')}`);
  console.log(`  dearest town / cheapest: ${G.map((g, i) => g + ' ' + gapOf(i).toFixed(2)).join(', ')}`);
  console.log(`  why they closed: ${Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (100 * v / dead.length).toFixed(0) + '%').join(', ')}`);
  return all;
};
const still = report('Nothing random after the start except who is hired', {});
report('The same, and every manager is equally good', { alike: true });
report('Harvests and world prices also move', { shocks: true });
report('One price for the whole region, nothing shipped', { one: true });

// One railway in year 10. Same region, same people, same everything else.
let gain = 0, lose = 0, same = 0, n = 0; const byKind = {};
for (const s of seeds) { const a = run(s, {}), b = run(s, { rail: 5 }), worth = x => new Map([...x.firms, ...x.dead].filter(f => f.born <= 10).map(f => [f.id + f.kind, { f, v: sum(f.books.slice(-60).filter(k => k.y >= 10 && k.y < 30).map(k => k.profit * k.p * k.use * f.size)) / (f.size * WORLD[MAKES[f.kind].out]) }]));
  const A = worth(a), B = worth(b); for (const [k, x] of A) { const z = B.get(k); if (!z) continue; const dv = z.v - x.v; n++; const w = dv > 0.15 ? 'gain' : dv < -0.15 ? 'lose' : 'same'; if (w === 'gain') gain++; else if (w === 'lose') lose++; else same++; (byKind[x.f.kind] ??= { gain: 0, lose: 0, same: 0 })[w]++; } }
console.log(`\nOne new railway in year 10, next twenty years: ${(100 * gain / n).toFixed(0)}% of companies clearly better off, ${(100 * lose / n).toFixed(0)}% clearly worse, ${(100 * same / n).toFixed(0)}% about the same`);
for (const [k, v] of Object.entries(byKind)) console.log('  ' + k.padEnd(11), Object.entries(v).map(([w, c]) => w + ' ' + (100 * c / (v.gain + v.lose + v.same)).toFixed(0) + '%').join('  '));
console.log(`\n${((Date.now() - t0) / (SEEDS * 6)).toFixed(1)} ms for one region over ${YEARS} years`);
