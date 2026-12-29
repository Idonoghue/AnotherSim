// Toy model: money going round one town. Does it boom and bust by itself, and what do the owners change?
// Run: node docs/design/models/money-toy.mjs
//
// Money comes in as payroll from what the town sells. It pays rent, rent makes land dear, dear land is lent against,
// loans pay builders, and builders are paid wages too. Works by the Administration make land more useful.
// The outside world is steady: demand for what the town sells grows slowly and wobbles a little.
// Questions:
//   1. With a steady world, do booms and busts still come? Could you learn their dates by heart?
//   2. When public works make land dearer, who ends up with the money?
//   3. Do lending rules and a local or absent mill owner change how bad it gets?
// Every constant is a guess, so results are averaged over 27 variations. Trust directions only.

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))] ?? NaN;
const YEARS = 120, SEEDS = 60;

// own: who owns the mill. 'steady' means it never closes, which shows what land and loans do on their own.
const CASES = {
  'mill never closes, easy loans':   { lend: 1.0, own: 'steady', catch: 'sold' },
  'mill never closes, careful loans': { lend: 0.45, own: 'steady', catch: 'sold' },
  'mill never closes, no loans':     { lend: 0.0, own: 'steady', catch: 'sold' },
  'mill never closes, kept land':    { lend: 1.0, own: 'steady', catch: 'leased' },
  'land sold, easy loans':        { lend: 1.0, own: 'absent', catch: 'sold' },
  'land sold, careful loans':     { lend: 0.45, own: 'absent', catch: 'sold' },
  'land kept and leased':         { lend: 1.0, own: 'absent', catch: 'leased' },
  'rate on land value':           { lend: 1.0, own: 'absent', catch: 'rated' },
  'no lending against land':      { lend: 0.0, own: 'absent', catch: 'sold' },
  'local mill owner, easy loans': { lend: 1.0, own: 'local', catch: 'sold' },
};
const VARY = [1.5, 2.2, 3].flatMap(belief => [0.4, 0.6, 0.8].flatMap(round => [0.12, 0.2, 0.3].map(heal => ({ belief, round, heal }))));

function run(c, k, seed) {
  const r = rng(seed); let mill = 1000, open = true, shut = 0, people = 2600, homes = 2700, debt = 0, mood = 0, nerve = 1, works = 1, price = 1, last = 1, building = 0;
  let made = 0, caught = 0, trend = 1000, closures = 0; const P = [], V = [], busts = [];
  for (let t = 0; t < YEARS; t++) {
    trend *= 1.015; const wobble = Math.exp(0.05 * gauss(r));
    // The mill. When the town is dear, a mill with an absent owner closes sooner. A local one hangs on.
    const squeeze = price / works > (c.own === 'local' ? 3.2 : 2.2) || wobble < (c.own === 'local' ? 0.86 : 0.91);
    if (open && squeeze && r() < 0.25 && c.own !== 'steady') { open = false; shut = 3 + Math.floor(5 * r()); closures++; } else if (!open && --shut <= 0) open = true;
    mill += ((open ? trend * wobble : trend * 0.55) - mill) * 0.5;
    const jobs = mill + building * 1.6; const work = jobs * (1 + k.round);
    people += (work * 1.65 - people) * 0.25;
    const rent = clamp((people / homes) ** 3, 0.2, 5);
    // Land is worth its rent, its works, and what people believe it will be worth.
    const works0 = works; if (t % 7 === 3 + (seed % 3) || r() < 0.08) works *= 1.06;
    const base = rent * works, next = base * Math.exp(clamp(k.belief * mood, -1.2, 1.5));
    price += (next - price) * 0.6;
    mood = 0.6 * mood + 0.4 * Math.log(price / last); last = price;
    const gain = price * homes * (works / works0 - 1); made += gain;
    if (c.catch === 'leased') caught += 0.65 * gain; else if (c.catch === 'rated') caught += 0.3 * gain; else caught += 0.08 * gain;
    // Rates on land value take some of the shine off holding it idle.
    const shine = c.catch === 'rated' ? 0.7 : c.catch === 'leased' ? 0.8 : 1;
    const own = homes * 0.02 * clamp(rent, 0, 1.6);
    const loan = c.lend * nerve * homes * 0.09 * clamp((price / works - 0.8) * shine + 2 * mood * shine, 0, 1.5);
    debt += loan - debt / 14; building = building * 0.4 + 0.6 * (own + loan); homes += building - homes * 0.012;
    // Lenders lose their nerve when loans outweigh what the land would fetch.
    if (nerve > 0.5 && debt > 0.33 * homes * price / works) { nerve = 0; mood -= 0.25; } else nerve = Math.min(1, nerve + k.heal * r());
    P.push(people); V.push(price / works);
    if (t > 8) { const top = Math.max(...P.slice(-9)); if (people < 0.88 * top && (!busts.length || t - busts.at(-1) > 9)) busts.push(t); }
  }
  let worst = 0, top = 0; for (const p of P) { top = Math.max(top, p); worst = Math.max(worst, 1 - p / top); }
  // Land crashes: price falls by a third or more within three years.
  let crash = [], cool = 0; for (let t = 12; t < YEARS; t++) if (cool-- <= 0 && V[t] < 0.67 * Math.max(V[t - 1], V[t - 2], V[t - 3])) { crash.push(t); cool = 8; }
  const swing = pct(V.slice(12), 0.9) / pct(V.slice(12), 0.1);
  return { crash, swing, busts, worst, caught: caught / made, end: P.at(-1) / 2600, closures };
}
console.log('town'.padEnd(34), 'land crashes', ' gap p10-p50-p90', ' price high/low', ' busts/120y', ' gap p10-p50-p90', '  first bust p10-p50-p90', '  worst fall', '  kept by you', '  size at end');
for (const [name, c] of Object.entries(CASES)) {
  const all = VARY.flatMap(k => Array.from({ length: SEEDS }, (_, i) => run(c, k, i + 1)));
  const gaps = all.flatMap(x => x.busts.slice(1).map((b, i) => b - x.busts[i])), first = all.map(x => x.busts[0] ?? 999);
  const q = (a) => [0.1, 0.5, 0.9].map(z => { const v = pct(a, z); return v === 999 || Number.isNaN(v) ? 'never' : v; }).join('-');
  const cg = all.flatMap(x => x.crash.slice(1).map((b, i) => b - x.crash[i]));
  console.log(name.padEnd(34), mean(all.map(x => x.crash.length)).toFixed(1).padStart(8), '    ', q(cg).padEnd(14), mean(all.map(x => x.swing)).toFixed(1).padStart(8), '     ', mean(all.map(x => x.busts.length)).toFixed(1).padStart(7), '   ', q(gaps).padEnd(15), '   ', q(first).padEnd(18), (100 * mean(all.map(x => x.worst))).toFixed(0).padStart(7) + '%',
    (100 * mean(all.map(x => x.caught))).toFixed(0).padStart(10) + '%', mean(all.map(x => x.end)).toFixed(1).padStart(12) + 'x', ' closures', mean(all.map(x => x.closures)).toFixed(1));
}
