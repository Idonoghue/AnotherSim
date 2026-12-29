// Toy model: is a player rewarded for remembering the last game, or for reading this one?
// Run: node docs/design/models/calendar-toy.mjs
//
// One region, 120 yearly steps. Each year the player picks a level of care from 0 to 1.
// Care slows growth and builds protection. A break takes away whatever isn't protected.
// Four players, each tuned on 400 past games, then scored on 2,000 new ones:
//   steady   one level of care for ever: no memory of dates, no reading of signs
//   veteran  remembers the calendar: the best level of care for each decade, from past games
//   reader   ignores the calendar: raises care while the signs look bad, drops it when they fade
//   both
// Every constant is a guess. Trust the comparison between worlds, not the numbers.

const YEARS = 120, TRAIN = 400, TEST = 2000;
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

// A world is a list of build-ups. Each has a start, a length, a size, and may come to nothing.
const WORLDS = {
  'today: pressure from year 60': r => [{ at: 57 + 6 * r(), len: 15 + 8 * r(), size: 0.5 + 0.4 * r(), real: true }],
  'same story, date moves': r => [{ at: 25 + 70 * r(), len: 15 + 8 * r(), size: 0.5 + 0.4 * r(), real: true }],
  'no story, only causes': r => {
    const out = []; let t = 5 + 40 * r();
    while (t < YEARS) { const len = 4 + 14 * r(); out.push({ at: t, len, size: 0.15 + 0.8 * r() ** 1.6, real: r() < 0.6 }); t += len + 5 - 32 * Math.log(1 - r()); }
    return out;
  },
};
function game(world, seed, noise) {
  const r = rng(seed), ups = WORLDS[world](r), sign = new Float64Array(YEARS), hit = new Float64Array(YEARS), boom = new Float64Array(YEARS);
  for (const u of ups) for (let t = Math.ceil(u.at); t < Math.min(YEARS, u.at + u.len); t++) {
    sign[t] += (t - u.at) / u.len; if (u.real && t + 1 >= u.at + u.len) hit[t] = u.size; }
  for (let t = 0, on = 0; t < YEARS; t++) { if (on > 0) on--; else if (r() < 0.05) on = 4 + Math.floor(6 * r()); boom[t] = on > 0 ? 1 : 0; }
  for (let t = 0; t < YEARS; t++) sign[t] += noise * gauss(r);
  return { sign, hit, boom };
}
function play(g, care) { // average log wealth over the whole game, so good years count as well as the end
  let w = 0, p = 0, sum = 0, seen = 0;
  for (let t = 0; t < YEARS; t++) {
    seen = 0.5 * seen + 0.5 * g.sign[t];
    const c = care(t, seen);
    w += (g.boom[t] ? 0.07 : 0.03) * (1 - 0.8 * c);
    p = p * 0.93 + 0.2 * c * (1 - p);
    if (g.hit[t]) w += Math.log(1 - g.hit[t] * (1 - Math.min(0.9, p)));
    sum += w;
  }
  return sum / YEARS;
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const GRID = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const KINDS = {
  steady: { start: [0.3], make: v => () => v[0], opts: [GRID] },
  veteran: { start: Array(12).fill(0.3), make: v => t => v[Math.floor(t / 10)], opts: Array(12).fill(GRID) },
  reader: { start: [0.1, 0.8, 0.3], make: v => (t, s) => (s > v[2] ? v[1] : v[0]), opts: [GRID, GRID, [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]] },
  both: { start: [...Array(12).fill(0.1), 0.8, 0.3], make: v => (t, s) => (s > v[13] ? Math.max(v[12], v[Math.floor(t / 10)]) : v[Math.floor(t / 10)]),
    opts: [...Array(12).fill(GRID), GRID, [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]] },
};
function tune(kind, games) { // coordinate ascent on past games
  const v = [...kind.start]; let best = mean(games.map(g => play(g, kind.make(v))));
  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < v.length; i++) for (const o of kind.opts[i]) {
    const keep = v[i]; if (o === keep) continue; v[i] = o; const s = mean(games.map(g => play(g, kind.make(v))));
    if (s > best + 1e-9) best = s; else v[i] = keep; }
  return v;
}
for (const noise of [0.15, 0.4]) {
  console.log(`\nsigns ${noise < 0.2 ? 'clear' : 'murky'}: wealth over the game compared with a steady player`);
  console.log('world'.padEnd(32), 'veteran'.padStart(8), 'reader'.padStart(8), 'both'.padStart(8), '  steady care');
  for (const w of Object.keys(WORLDS)) {
    const train = Array.from({ length: TRAIN }, (_, i) => game(w, i + 1, noise)), test = Array.from({ length: TEST }, (_, i) => game(w, 100000 + i, noise));
    const s = {}, tuned = {};
    for (const [k, kind] of Object.entries(KINDS)) { tuned[k] = tune(kind, train); s[k] = mean(test.map(g => play(g, kind.make(tuned[k])))); }
    const pc = k => ((Math.exp(s[k] - s.steady) - 1) * 100).toFixed(1).padStart(7) + '%';
    console.log(w.padEnd(32), pc('veteran'), pc('reader'), pc('both'), '  ', tuned.steady[0], ' veteran by decade:', tuned.veteran.join(' '));
  }
}
