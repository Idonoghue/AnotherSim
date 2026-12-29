// Toy model: if a director's blind spots grow out of their life instead of being dealt, what happens?
// Run: node docs/design/models/people-toy.mjs
//
// Nine subjects in three talents. A director mentions a problem only if they SEE it, CARE about it and SAY it.
//   see   experience in that subject, which grows by doing the work, up to a ceiling set by talent
//   care  what they value, changed by what happens to them
//   say   trust in you, and what happened the last times they raised that subject
// Questions:
//   1. How much of who they are in year 15 could you have read on the day you hired them?
//   2. If many factors are averaged, do people blur together?
//   3. Can you overrule people without silencing them? (If not, characters are taking control away from the player.)
//   4. Can you close a gap on purpose, by choosing somebody's work?
// Every constant is a guess, so everything is averaged over 27 variations. Trust directions only.

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
const S = 9, YEARS = 16, PEOPLE = 400;

function hire(r) {
  const ceil = [0, 1, 2].map(() => 0.35 + 0.65 * r()), learn = 0.5 + r();
  const know = Array.from({ length: S }, () => 0.12 * r()), care = Array.from({ length: S }, () => r());
  for (let j = 0; j < 2; j++) { const s = Math.floor(r() * S); know[s] = Math.max(know[s], ceil[Math.floor(s / 3)] * (0.5 + 0.5 * r())); } // two earlier jobs
  return { ceil, learn, know, care, trust: 0.4 + 0.3 * r(), sore: Array(S).fill(0) };
}
// The chance that a problem in subject s gets mentioned.
const gates = (p, s) => [clamp(p.know[s] * 1.15), clamp(0.25 + 0.9 * p.care[s]), clamp(p.trust * 1.5 - 0.8 * p.sore[s])];
const RULE = { weakest: g => Math.min(...g), average: g => mean(g) };

function live(p, r, k, { heed, answer = 0, work }, rule) {
  // The work the region happens to send. A few subjects make up most of it.
  const raw = Array.from({ length: S }, () => r() ** 3), sum = raw.reduce((a, b) => a + b, 0), share = raw.map(x => (x / sum) * S);
  const target = p.know.indexOf(Math.min(...p.know));
  for (let y = 0; y < YEARS; y++) {
    for (let s = 0; s < S; s++) {
      const doing = work === 'chosen' ? (s === target ? 4 : share[s] * 0.6) : share[s];
      p.know[s] += k.grow * p.learn * doing * Math.max(0, p.ceil[Math.floor(s / 3)] - p.know[s]);
      p.know[s] *= 1 - 0.02;                                 // rust
      p.sore[s] *= 0.85;                                     // people get over things
      if (r() < 0.35) {                                      // a problem in this subject turns up
        const said = r() < rule(gates(p, s));
        if (said) { if (r() < heed) { p.trust = clamp(p.trust + k.mood * 0.5); } else if (r() >= answer) { p.trust = clamp(p.trust - k.mood); p.sore[s] = clamp(p.sore[s] + 0.45); } } // ignored; an answered refusal costs nothing
        else if (r() < k.bite) { p.care[s] = clamp(p.care[s] + 0.6); p.know[s] = Math.max(p.know[s], 0.6 * p.ceil[Math.floor(s / 3)]); } // it went wrong, and they remember
      }
    }
  }
  return target;
}
const VARY = [0.03, 0.05, 0.08].flatMap(grow => [0.03, 0.05, 0.08].flatMap(mood => [0.05, 0.12, 0.2].map(bite => ({ grow, mood, bite }))));
const r2 = (a, b) => { const x = a.flat(), y = b.flat(), mx = mean(x), my = mean(y); let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < x.length; i++) { xy += (x[i] - mx) * (y[i] - my); xx += (x[i] - mx) ** 2; yy += (y[i] - my) ** 2; } return xy * xy / (xx * yy); };
const TREAT = {
  'takes 8 in 10, ignores rest': { heed: 0.8 },
  'takes half, ignores rest': { heed: 0.5 },
  'takes half, answers the rest': { heed: 0.5, answer: 1 },
  'takes 2 in 10, answers rest': { heed: 0.2, answer: 1 },
  'takes 2 in 10, ignores rest': { heed: 0.2 },
  'half + answers + picks work': { heed: 0.5, answer: 1, work: 'chosen' },
};

const pc = x => (100 * x).toFixed(0) + '%';
for (const [rn, rule] of Object.entries(RULE)) {
  console.log(`\nfactors combined by ${rn}`);
  console.log('what you do with advice'.padEnd(30), 'known day 1', ' contrast y0 y15', ' mentioned y0 y15', ' their worst subject', ' unwatched by 4 people', ' silent because see/care/say');
  for (const [tn, treat] of Object.entries(TREAT)) {
    const res = VARY.map((k, vi) => {
      const before = [], after = [], why = [0, 0, 0], worst = [];
      for (let i = 0; i < PEOPLE; i++) { const r = rng(1 + i + vi * 1000), p = hire(r); before.push(Array.from({ length: S }, (_, s) => rule(gates(p, s))));
        const target = live(p, r, k, treat, rule); after.push(Array.from({ length: S }, (_, s) => rule(gates(p, s)))); worst.push(after[i][target]);
        for (let s = 0; s < S; s++) { const g = gates(p, s), m = Math.min(...g); if (m < 0.4) why[g.indexOf(m)]++; } }
      const n = why[0] + why[1] + why[2] || 1, holes = [];
      for (let i = 0; i + 3 < PEOPLE; i += 4) holes.push(Array.from({ length: S }, (_, s) => Math.max(...after.slice(i, i + 4).map(a => a[s])) < 0.4 ? 1 : 0).reduce((a, b) => a + b, 0));
      return [r2(before, after), mean(before.map(sd)), mean(after.map(sd)), mean(before.flat()), mean(after.flat()), mean(worst), mean(holes), ...why.map(w => w / n)];
    });
    const m = res[0].map((_, i) => mean(res.map(x => x[i])));
    console.log(tn.padEnd(30), pc(m[0]).padStart(7), '      ', m[1].toFixed(2), m[2].toFixed(2), '       ', pc(m[3]), pc(m[4]).padStart(4), '            ', pc(m[5]).padStart(4), '            ', m[6].toFixed(1), 'of 9          ', m.slice(7).map(pc).join(' / '));
  }
}
