// Toy model: can a region get steadily more complicated without a calendar, and without a collapse?
// Run: node docs/design/models/ramp-toy.mjs
//
// A region is a set of parts (streets, firms, pipes, councils) joined by ties (contracts, mains, debts, promises).
// It grows at its own uneven pace. The outside world never changes: the same trouble, equally often, in year 5 and year 95.
//   thickness  how many parts a typical decision touches: the one in front of you and everything tied to it
//   spread     how many parts fail when one of them is hit
// Questions:
//   1. Does thickness climb in every region, and steadily?
//   2. Does the same trouble travel further later on, although the world got no worse?
//   3. Could you tell the thickness from the year alone? (If so, a returning player could learn it by heart.)
// Every constant is a guess. Trust directions and shapes only.

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))];
const YEARS = 120, RUNS = 300, MARK = [5, 20, 40, 60, 80, 100, 119];

const PLAYERS = { //      growth        ties added per part per year, spare room lost per year, ties cut per year
  'grows, typical':     { grow: 1.0, tie: 0.035, wear: 0.012, cut: 0.004 },
  'grows, careful':     { grow: 0.8, tie: 0.030, wear: 0.004, cut: 0.012 },
  'grows fast':         { grow: 1.5, tie: 0.045, wear: 0.016, cut: 0.002 },
  'stays small':        { grow: 0.15, tie: 0.035, wear: 0.012, cut: 0.004 },
};

function run(p, seed, help) {
  const r = rng(seed), room = [], ties = []; let pace = 0.5 + r(), carry = 0; const out = {};
  const add = () => { const i = room.length; room.push(0.25 + 0.6 * r()); ties.push(new Set()); if (i) for (let k = 0; k < 1; k++) join(i, Math.floor(r() * i)); };
  const join = (a, b) => { if (a !== b) { ties[a].add(b); ties[b].add(a); } };
  for (let i = 0; i < 5; i++) add();
  for (let t = 0; t < YEARS; t++) {
    if (r() < 0.08) pace = 0.1 + 1.7 * r();                                   // booms and pauses, at no fixed date
    carry += p.grow * pace * 0.045 * room.length * (1 - room.length / 200); while (carry >= 1) { add(); carry--; }
    const n = room.length;
    for (let i = 0; i < n; i++) {
      if (r() < p.tie) join(i, Math.floor(r() * n));
      if (ties[i].size > 1 && r() < p.cut) { const x = [...ties[i]][Math.floor(r() * ties[i].size)]; ties[i].delete(x); ties[x].delete(i); }
      room[i] = Math.max(0.08, room[i] - p.wear * r() * 2 * 0.5); if (r() < 0.02) room[i] = 0.25 + 0.6 * r(); // renewed
    }
    if (MARK.includes(t)) {
      const thick = 1 + mean(ties.map(x => x.size)), spread = [];
      for (let q = 0; q < 40; q++) {
        // One trouble, always drawn the same way whatever the year.
        const hit = new Map([[Math.floor(r() * n), 0.3 + 0.7 * r()]]), down = new Set(); let queue = [...hit.keys()], left = help ? 1 + n / 25 : 0;
        while (queue.length) { const i = queue.shift(), force = hit.get(i); if (down.has(i) || force <= room[i]) continue;
          if (left >= 1 && down.size) { left--; continue; }                    // a director deals with it before it travels
          down.add(i); for (const j of ties[i]) if (!down.has(j)) { hit.set(j, Math.max(hit.get(j) ?? 0, force * (0.45 + 0.5 * r()))); queue.push(j); } }
        spread.push(down.size);
      }
      out[t] = { n, thick, spread: mean(spread), local: spread.filter(x => x <= 1).length / spread.length, big: pct(spread, 0.95) };
    }
  }
  return out;
}
const f = (x, d = 1) => x.toFixed(d).padStart(6);
for (const help of [false, true]) {
  console.log(`\n${help ? 'with directors who stop trouble, more of them as the region grows' : 'with nobody to stop trouble'}`);
  for (const [name, p] of Object.entries(PLAYERS)) {
    const runs = Array.from({ length: RUNS }, (_, i) => run(p, i + 1, help));
    const row = (label, get, d) => console.log('  ' + label.padEnd(34), MARK.map(t => f(mean(runs.map(o => get(o[t]))), d)).join(''));
    console.log(name.padEnd(36), MARK.map(t => ('y' + t).padStart(6)).join(''));
    if (!help) { row('parts', o => o.n, 0); row('thickness of a typical decision', o => o.thick, 1); console.log('  ' + 'thickness, 10th to 90th game'.padEnd(33), MARK.map(t => { const a = runs.map(o => o[t].thick); return `${pct(a, 0.1).toFixed(1)}-${pct(a, 0.9).toFixed(1)}`.padStart(8); }).join('')); }
    row('parts lost to the same trouble', o => o.spread, 1); row('worst 1 in 20', o => o.big, 0);
    if (!help) { // share of runs in which thickness never falls between marks
      console.log('  ' + 'games where it rose at every mark'.padEnd(34), (100 * runs.filter(o => MARK.every((t, i) => !i || o[t].thick >= o[MARK[i - 1]].thick)).length / RUNS).toFixed(0) + '%'); }
  }
}
