// Toy model: does a region keep cycling over 600 years, or settle down?
// Run: node docs/design/models/cycles-toy.mjs
//
// One region, yearly steps. It asks five design questions only:
//   1. If the outside world is calm, does the region settle into a steady state?
//   2. If the outside world moves in one clean wave, do busts become clockwork?
//   3. Can a careful player avoid busts forever? (If so, the long game is solved.)
//   4. Do collapses that belong to the world fix that, and what does caution cost?
//   5. What if caution fades as the people who remember the last collapse die off?
//
// Every constant is a guess chosen for plausible shape, so the main table is an average over
// 27 variations of the three constants that matter most. Trust directions only.

const YEARS = 600, SEEDS = 40, WARMUP = 60;

function rng(seed) { // mulberry32
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Outside demand, averaging about 1.
const WORLDS = {
  calm: () => () => 1,
  'one clean wave': (r) => {
    const p = r() * 6.283;
    return (t) => 1 + 0.18 * Math.sin((6.283 * t) / 55 + p);
  },
  'irregular waves': (r) => {
    // Three waves of about 18, 50 and 120 years whose lengths drift, plus rare shocks.
    const w = [[18, 0.07], [50, 0.12], [120, 0.12]].map(([len, amp]) => ({ len, amp, ph: r() * 6.283 }));
    let shock = 0;
    return () => {
      let v = 1;
      for (const x of w) { x.ph += (6.283 / x.len) * (0.4 + 1.2 * r()); v += x.amp * Math.sin(x.ph); }
      if (r() < 0.015) shock = 0.12 + 0.18 * r();
      shock *= 0.8;
      return v - shock;
    };
  },
};

// The same irregular waves, plus collapses that belong to the world and hit every player.
WORLDS['world collapses'] = (r) => {
  const base = WORLDS['irregular waves'](r);
  let next = 60 + 100 * r(), hit = 0;
  return (t) => {
    if (t >= next) { hit = 0.35 + 0.3 * r(); next = t + 60 + 100 * r(); }
    hit *= 0.94; // half of the lost demand returns in about 11 years
    return base(t) * (1 - hit);
  };
};

// How much of each good year's surplus becomes a permanent commitment (pipes, staff, promises),
// and how much commitment the player is willing to shed each year when margins are thin.
const PLAYERS = {
  careful: { commit: 0.25, shed: 0.035 },
  typical: { commit: 0.5, shed: 0.015 },
  expansive: { commit: 0.8, shed: 0.005 },
  // Careful straight after a break, expansive once living memory of it has gone (about 60 years).
  forgetful: { from: { commit: 0.25, shed: 0.035 }, to: { commit: 0.8, shed: 0.005 }, years: 60 },
};

// Variations: how sharply crowding cuts income, how fast surplus hardens into commitments,
// and how long outside links stay down after a break.
const VARIANTS = [0.36, 0.45, 0.54].flatMap((crowd) => [0.09, 0.12, 0.15].flatMap((harden) =>
  [5, 10, 20].map((down) => ({ crowd, harden, down }))));

function run(worldName, policy, seed, k) {
  const r = rng(seed), world = WORLDS[worldName](r);
  let people = 0.3, commitments = 0.18, reserve = 0.1, linksDown = 0;
  const breaks = [];
  let calmYears = 0, tightYears = 0, size = 0;
  for (let t = 0; t < YEARS; t++) {
    const since = t - (breaks.at(-1) ?? 0), fade = Math.min(1, since / (policy.years ?? 1));
    const player = policy.from ? {
      commit: policy.from.commit + fade * (policy.to.commit - policy.from.commit),
      shed: policy.from.shed + fade * (policy.to.shed - policy.from.shed),
    } : policy;
    let w = world(t);
    if (linksDown > 0) { w *= 0.75; linksDown--; }
    // Income per head falls once the region is crowded (land, water and commuting limits).
    const income = people * w * Math.max(0.1, 1.25 - k.crowd * people);
    const upkeep = commitments * (0.9 + 0.1 * people);
    const slack = 1 - upkeep / Math.max(income, 1e-6);
    const surplus = income - upkeep;
    if (surplus > 0) { commitments += player.commit * surplus * k.harden; reserve += (1 - player.commit) * surplus * 0.25; }
    else reserve += surplus;
    if (slack < 0.12) commitments *= 1 - player.shed;
    reserve = Math.min(reserve * 0.99, income * 1.5);
    // People come for income per head and services, compared with an outside option of 0.8.
    // Growth is fast, decline is slow.
    const pull = 0.06 * (income / people - 0.8) + 0.05 * (slack - 0.1);
    people *= 1 + Math.max(-0.015, Math.min(0.03, pull));
    // Bankruptcy within ten years of a break is the same crisis, not a new one.
    if (reserve < 0 && t - (breaks.at(-1) ?? -99) <= 10) { commitments *= 0.9; reserve = 0; }
    if (reserve < 0) {
      const severity = 0.25 + 0.35 * r();
      breaks.push(t);
      people *= 1 - severity * 0.7;
      commitments *= 1 - severity;
      reserve = 0.05 * income;
      linksDown = Math.floor(k.down * (0.5 + r()));
    }
    if (t >= WARMUP) { size += people; if (slack > 0.2) calmYears++; if (slack < 0.1) tightYears++; }
  }
  const gaps = breaks.slice(1).map((b, i) => b - breaks[i]);
  return { breaks: breaks.length, gaps, calm: calmYears / (YEARS - WARMUP), tight: tightYears / (YEARS - WARMUP),
    size: size / (YEARS - WARMUP) };
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))] ?? NaN;
const cv = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))) / m; };

console.log('world            player     breaks/600y  gap p10-p50-p90   variation  easy yrs  tight yrs  never breaks  mean size');
for (const w of Object.keys(WORLDS)) for (const [name, p] of Object.entries(PLAYERS)) {
  const runs = VARIANTS.flatMap((k) => Array.from({ length: SEEDS }, (_, i) => run(w, p, i + 1, k)));
  const gaps = runs.flatMap((x) => x.gaps);
  console.log(
    w.padEnd(16), name.padEnd(10), mean(runs.map((x) => x.breaks)).toFixed(1).padStart(8), '   ',
    (gaps.length ? `${pct(gaps, 0.1)}-${pct(gaps, 0.5)}-${pct(gaps, 0.9)}` : 'none').padEnd(16),
    (gaps.length ? cv(gaps).toFixed(2) : '-').padStart(6), '   ',
    (mean(runs.map((x) => x.calm)) * 100).toFixed(0).padStart(4) + '%', '   ',
    (mean(runs.map((x) => x.tight)) * 100).toFixed(0).padStart(4) + '%', '     ',
    (((runs.filter((x) => x.breaks === 0).length / runs.length) * 100).toFixed(0) + '%').padStart(4), '      ',
    mean(runs.map((x) => x.size)).toFixed(2));
}
