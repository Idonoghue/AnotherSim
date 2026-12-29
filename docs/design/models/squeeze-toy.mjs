// Toy model: does the difficulty ramp come out of the simulation, or does it need scripting?
// Run: node docs/design/models/squeeze-toy.mjs
//
// One region, annual steps, money in units of "one resident's normal annual tax yield".
// It is a plausibility check on the ramp design, not a calibrated forecast.
// Parameters marked [guess] have no source; change them and re-run before trusting a conclusion.

const YEARS = 120;
const P0 = 20_000, K = 1_200_000;
const R = 0.08;          // Chicago 1850-1900 averaged 8.1%/yr (29,963 -> 1,698,575)
let OPS = 0.70;            // routine services per resident [guess, swept below]
let CAP = 2.2;             // infrastructure cost per resident at 100k people [guess, swept below]
const SCALE = 0.85;      // infrastructure scales sublinearly with population (Bettencourt)
const PUBLIC = 0.6;      // share of new infrastructure the Authority pays for [guess]
let LIFE = 45;             // asset life in years [guess, swept below]
const LIFE_SD = 9;
const RATE = 0.045, TERM = 25;  // bond terms [guess]

const annuity = RATE / (1 - (1 + RATE) ** -TERM);
const infra = p => CAP * 100_000 * (p / 100_000) ** SCALE;
const lifePdf = a => Math.exp(-((a - LIFE) ** 2) / (2 * LIFE_SD ** 2)) / (LIFE_SD * Math.sqrt(2 * Math.PI));

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export function run({ renew, world, ageing = true, seed = 1 }) {
  const r = rng(seed), built = [], bonds = [], out = [];
  let p = P0, backlog = 0, shock = 0;
  for (let t = 0; t < YEARS; t++) {
    const prev = infra(p);
    // World pressure: outside demand erodes from year 60 and volatility rises [guess].
    const drift = world ? Math.max(0, t - 60) * 0.004 : 0;
    const vol = world ? 0.01 + 0.0006 * t : 0;
    shock = 0.6 * shock + vol * gauss(r);
    const demand = Math.max(0.3, 1 - drift + shock);
    p += p * R * (1 - p / (K * demand)) * (p > K * demand ? 0.25 : 1); // decline is slower than growth (Glaeser-Gyourko)
    const add = Math.max(0, infra(p) - prev);
    built.push(add);
    bonds.push(add * PUBLIC * annuity);

    // Assets wear out on a bell curve around LIFE. Shrinking cities keep the pipes they built.
    let due = 0;
    if (ageing) for (let v = 0; v <= t; v++) due += built[v] * lifePdf(t - v);
    const funded = due * renew;
    if (ageing) built[t] += funded;
    backlog = backlog * 0.995 + (due - funded);

    const revenue = p * demand;
    const decay = Math.min(0.35, 0.5 * backlog / Math.max(1, infra(p))); // backlog makes services dearer [guess]
    const ops = p * OPS * (1 + decay);
    const debt = bonds.slice(Math.max(0, t - TERM + 1)).reduce((a, b) => a + b, 0);
    out.push({ t, p, slack: (revenue - ops - debt - funded) / revenue });
  }
  return out;
}

// First year after the boom starts (t >= 20) at which the 5-year mean slack is under x.
function firstBelow(o, x) {
  for (let t = 20; t < YEARS - 4; t++) {
    let m = 0; for (let i = 0; i < 5; i++) m += o[t + i].slack / 5;
    if (m < x) return t;
  }
  return Infinity;
}
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const pct = x => (100 * x).toFixed(0).padStart(4) + '%';
const yr = x => (x === Infinity ? 'never' : 'y' + x).padStart(6);

const styles = { 'prudent (renews 100%)': 1, 'typical (renews 50%)': 0.5, 'neglectful (renews 10%)': 0.1 };
const worlds = [
  ['no ageing, calm world ', { ageing: false, world: false }],
  ['ageing only           ', { ageing: true, world: false }],
  ['world pressure only   ', { ageing: false, world: true }],
  ['ageing + world        ', { ageing: true, world: true }],
];
const N = 200;
console.log('median slack at year          20    40    60    80   100   119 | slack<10%  slack<0');
for (const [wn, w] of worlds) {
  for (const [sn, renew] of Object.entries(styles)) {
    if (!w.ageing && renew !== 1) continue;
    const n = w.world ? N : 1;
    const runs = Array.from({ length: n }, (_, i) => run({ ...w, renew, seed: 1000 + i * 7919 }));
    const s = [20, 40, 60, 80, 100, 119].map(t => pct(med(runs.map(o => o[t].slack)))).join(' ');
    console.log(wn, (w.ageing ? sn : '-').padEnd(24).slice(0, 24), '\n                         ', s, '|',
      yr(med(runs.map(o => firstBelow(o, 0.10)))), '  ', yr(med(runs.map(o => firstBelow(o, 0)))));
  }
}

// Sweep the guesses. A combination counts only if the boom itself is affordable (slack > 5% at years 20-60).
console.log('\nsweep over infrastructure cost, asset life and service cost');
const tally = {};
let viable = 0, total = 0;
for (CAP of [1.5, 2.2, 3, 4, 5]) for (LIFE of [35, 45, 55]) for (OPS of [0.60, 0.65, 0.70, 0.75]) {
  total++;
  const calm = run({ renew: 0.5, world: false });
  if ([20, 30, 40, 50, 60].some(t => calm[t].slack < 0.05)) continue;
  viable++;
  for (const [wn, world] of [['ageing only', false], ['ageing + world', true]])
    for (const [sn, renew] of Object.entries(styles)) {
      const n = world ? 25 : 1;
      const runs = Array.from({ length: n }, (_, i) => run({ world, renew, seed: 1000 + i * 7919 }));
      const k = wn.padEnd(15) + sn;
      (tally[k] ??= []).push({ y: med(runs.map(o => firstBelow(o, 0))), end: med(runs.map(o => o[119].slack)) });
    }
}
console.log(`${viable} of ${total} combinations have an affordable boom`);
console.log('                                        goes negative   median year   median end slack');
for (const [k, v] of Object.entries(tally)) {
  const hit = v.filter(x => x.y !== Infinity);
  console.log(k.padEnd(40), `${hit.length}/${v.length}`.padStart(8), (hit.length ? 'y' + med(hit.map(x => x.y)) : '-').padStart(14), pct(med(v.map(x => x.end))).padStart(16));
}
