// Ways to hold ground up, and what earth and walls cost. Everything here is a
// provisional ratio: one unit is the price of digging one cubic metre in 1900.
// `max` is the retained height we allow in one lift, `base` the thickness at
// the foot as a share of height, `top` the thickness at the top of a full-height
// wall and `slim` at the top of a low one, `unit` the cost per cubic metre of structure,
// `upkeep` the share of the building cost spent each year, `life` in years.
export const TECHNIQUES = {
  timber: {
    name: 'Timber crib',
    from: 1800,
    max: 1.8,
    base: 0.5,
    top: 0.35,
    slim: 0.2,
    unit: 7,
    face: 1,
    upkeep: 0.03,
    life: 25,
  },
  drystone: {
    name: 'Dry stone',
    from: 1800,
    max: 2.4,
    base: 0.5,
    top: 0.5,
    slim: 0.3,
    unit: 10,
    face: 2,
    upkeep: 0.012,
    life: 90,
  },
  masonry: {
    name: 'Mortared masonry',
    from: 1800,
    max: 6.0,
    base: 0.45,
    top: 0.5,
    slim: 0.23,
    unit: 15,
    face: 3,
    upkeep: 0.008,
    life: 100,
  },
  concrete: {
    name: 'Mass concrete',
    from: 1890,
    max: 6.0,
    base: 0.45,
    top: 0.4,
    slim: 0.2,
    unit: 20,
    face: 1,
    upkeep: 0.006,
    life: 80,
  },
  reinforced: {
    name: 'Reinforced concrete',
    from: 1910,
    max: 8.0,
    base: 0.14,
    top: 0.3,
    slim: 0.15,
    unit: 42,
    face: 2,
    upkeep: 0.006,
    life: 75,
  },
  earth: {
    name: 'Reinforced earth',
    from: 1970,
    max: 9.0,
    base: 0.1,
    top: 0.25,
    slim: 0.15,
    unit: 30,
    face: 6,
    upkeep: 0.004,
    life: 75,
  },
};
export const RATES = {
  cut: 1,
  fill: 0.8,
  import: 2.2,
  export: 1.6,
  // One cubic metre dug makes this much compacted fill.
  compaction: 0.9,
  plotLand: 3,
  openLand: 0.4,
  bankUpkeep: 0.02,
  footing: 3,
  years: 40,
  // Per metre of street for each unit of gradient above the preferred limit.
  steepness: 120,
};

// Slim up to .6 m of height, full from 2.2 m.
export function topWidth(type, h) {
  const t = TECHNIQUES[type];
  return t.slim + (t.top - t.slim) * Math.min(1, Math.max(0, (h - 0.6) / 1.6));
}
export function thickness(type, h) {
  return Math.max(topWidth(type, h), TECHNIQUES[type].base * h);
}
// Per running metre. A gravity wall gets thicker as it gets taller, so cost
// rises roughly with the square of height.
export function wallCost(type, h, R = RATES) {
  const t = TECHNIQUES[type],
    volume = (h * (topWidth(type, h) + thickness(type, h))) / 2;
  const build = R.footing + volume * t.unit + h * t.face;
  // Straight-line replacement, so a cheap short-lived wall pays for itself twice.
  return { build, upkeep: build * (t.upkeep + 1 / t.life) };
}
const memo = new Map();
export function choose(h, { year = 1900, allowed, rates = RATES } = {}) {
  const key = [Math.ceil(h * 10), year, allowed || ''].join('|');
  const known = rates === RATES && memo.get(key);
  if (known) return known;
  let best = null;
  for (const [type, t] of Object.entries(TECHNIQUES)) {
    if (year < t.from || (allowed && !allowed.includes(type)) || h > t.max) continue;
    const c = wallCost(type, h, rates),
      whole = c.build + c.upkeep * rates.years;
    if (!best || whole < best.whole) best = { type, ...c, whole };
  }
  if (rates === RATES) memo.set(key, best);
  return best;
}
export const tallest = ({ year = 1900, allowed } = {}) =>
  Object.entries(TECHNIQUES).reduce(
    (m, [k, t]) => (year >= t.from && (!allowed || allowed.includes(k)) ? Math.max(m, t.max) : m),
    0,
  );
