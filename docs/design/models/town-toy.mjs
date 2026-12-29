// How should local elections and town councils work?
// Run: node docs/design/models/town-toy.mjs
//
// PART 1  How often does an outside push change who wins?
//         A ward's vote = what the ward wants + who the candidates are + luck + your push.
//         The push is measured in points of vote share. This tells us how strong a lever may be if most
//         results are to come from the ward and the candidates.
//
// PART 2  Free, managed or sham elections over 60 years.
//         Legitimacy = how far residents think the council is theirs. It limits how much credit and
//         blame a council can carry. Members are never picked by the player, except in a sham.
//
// PART 3  Does the make-up of a council matter, or does it average out?
//
// Every constant is a guess unless marked. Look at the order and shape, not the decimals.

const rng = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const pct = x => (100 * x).toFixed(0).padStart(4) + '%'

// ---------- part 1 ----------
// Three candidates. Each has a stance toward you (-1..1) and an ability (0..1). The ward has a mood (-1..1).
// Weights chosen so the ward and the candidates decide most results and luck few. My first try (14, 14, 4)
// let luck decide as often as ability.
const WARD = 28     // points: a candidate who matches the ward's mood against one who doesn't
const ABILITY = 14  // points: the ablest against the weakest
const LUCK = 1.5    // points, standard deviation
const field = r => Array.from({ length: 3 }, () => ({ stance: clamp(normal(r) * 0.6, -1, 1), ability: r() }))
const luck = r => [normal(r), normal(r), normal(r)]
const winner = (mood, people, noise, push) => {
  // your push goes to whichever candidate is friendliest
  const best = people.reduce((a, c, i) => c.stance > people[a].stance ? i : a, 0)
  const score = people.map((c, i) => -WARD * Math.abs(c.stance - mood) / 2 + ABILITY * c.ability + LUCK * noise[i] + (i === best ? push : 0))
  return score.indexOf(Math.max(...score))
}
console.log('PART 1. How often does something change who wins a seat? (40,000 elections)')
{
  const r = rng(11), N = 40000
  const pushes = [0, 1, 2, 3, 5, 8, 12, 20]
  const changed = Object.fromEntries(pushes.map(p => [p, 0]))
  const friend = Object.fromEntries(pushes.map(p => [p, 0]))
  let mood2 = 0, people2 = 0, luck2 = 0
  for (let i = 0; i < N; i++) {
    const mood = clamp(normal(r) * 0.5, -1, 1), people = field(r), noise = luck(r)
    const base = winner(mood, people, noise, 0)
    if (winner(clamp(normal(r) * 0.5, -1, 1), people, noise, 0) !== base) mood2++
    const other = people.map(c => ({ stance: c.stance, ability: r() }))
    if (winner(mood, other, noise, 0) !== base) people2++
    if (winner(mood, people, luck(r), 0) !== base) luck2++
    for (const p of pushes) {
      const w = winner(mood, people, noise, p)
      if (w !== base) changed[p]++
      if (people[w].stance > 0) friend[p]++
    }
  }
  console.log(`  a different mood in the ward ${pct(mood2 / N)}   candidates of different ability ${pct(people2 / N)}   different luck ${pct(luck2 / N)}`)
  console.log('  your push, in points of vote     ' + pushes.map(p => String(p).padStart(5)).join(''))
  console.log('  results it changes               ' + pushes.map(p => pct(changed[p] / N)).join(''))
  console.log('  friendly winner                  ' + pushes.map(p => pct(friend[p] / N)).join(''))
}

// ---------- part 2 ----------
const REGIMES = {
  //                 target legitimacy, push in points, chance per election of being caught, ability of those who stand
  'no council':      null,
  'free':            { legit: 0.85, push: 0, caught: 0, ability: 1 },
  'free + covert, good office': { legit: 0.85, push: 5, caught: 0.08, ability: 1 },
  'free + covert, poor office': { legit: 0.85, push: 2.5, caught: 0.3, ability: 1 },
  'managed':         { legit: 0.5, push: 8, caught: 0, ability: 0.85 },
  'sham':            { legit: 0.1, push: 99, caught: 0, ability: 0.6 },
}
function run(seed, k, name, useLegit) {
  const g = REGIMES[name], r = rng(seed), wards = 5, months = 720, spare = 2.6 // a strained region
  let trust = 50, legit = g ? g.legit : 0, council = null
  let open = 0, trustSum = 0, friendly = 0, seats = 0, legitSum = 0, carried = 0, blameAll = 0, scandals = 0, abil = 0
  const elect = () => {
    council = Array.from({ length: wards }, () => {
      const mood = clamp((trust - 50) / 50 + normal(r) * 0.35, -1, 1)
      const people = field(r).map(c => ({ stance: name === 'sham' ? Math.abs(c.stance) : c.stance, ability: c.ability * g.ability }))
      const w = people[winner(mood, people, luck(r), g.push)]
      seats++; if (w.stance > 0) friendly++; abil += w.ability
      return { ...w }
    })
    if (r() < g.caught) { scandals++; legit *= 0.4; trust = Math.max(0, trust - 12) }
  }
  if (g) elect()
  for (let t = 1; t <= months; t++) {
    let n = 0, p = Math.exp(-4), s = p; const u = r(); while (u > s && n < 40) { n++; p *= 4 / n; s += p }
    let skill = 0, tilt = 0
    if (g) { for (const m of council) { skill += m.ability / wards; tilt += m.ability * m.stance / wards } }
    const done = Math.min(n, spare + (g ? 1.2 * skill : 0)), bad = n - done, good = 0.35 * done
    open += bad
    // A council with half the powers. What it can carry is limited by legitimacy, if the rule is on.
    const reach = g ? 0.5 * (useLegit ? legit : 0.85) : 0
    const blame = clamp(reach * (1 + 0.8 * tilt), 0, 0.9), credit = clamp(reach * (1 - 0.8 * tilt), 0, 0.9)
    trust = clamp(trust + k.gain * (good * (1 - credit) - bad * (1 - blame)) + k.fade * (50 - trust), 0, 100)
    carried += bad * blame; blameAll += bad
    if (g) {
      legit += (g.legit - legit) * 0.02
      legitSum += legit
      if (t % 48 === 0 && t < months) elect()
    }
    trustSum += trust
  }
  return { trust: trustSum / months, open: open / 60, friendly: seats ? friendly / seats : 0, ability: seats ? abil / seats : 0, legit: legitSum / months, carried: carried / blameAll, scandals }
}
const VARIATIONS = []
for (const gain of [0.35, 0.5, 0.7]) for (const fade of [0.01, 0.015, 0.025]) VARIATIONS.push({ gain, fade })
const mean = list => Object.fromEntries(Object.keys(list[0]).map(key => [key, list.reduce((a, b) => a + b[key], 0) / list.length]))
for (const useLegit of [false, true]) {
  console.log(`\nPART 2. Five wards, 60 strained years. Legitimacy ${useLegit ? 'LIMITS what a council can carry' : 'is IGNORED'}`)
  console.log('  elections                     trust in you  friendly seats  ability  legitimacy  blame carried  cases open/yr  scandals')
  for (const name of Object.keys(REGIMES)) {
    const a = mean(VARIATIONS.map(k => mean(Array.from({ length: 150 }, (_, s) => run((s + 1) * 7919, k, name, useLegit)))))
    console.log('  ' + name.padEnd(30) + a.trust.toFixed(0).padStart(8) + pct(a.friendly).padStart(15) + a.ability.toFixed(2).padStart(10) + a.legit.toFixed(2).padStart(11) + pct(a.carried).padStart(14) + a.open.toFixed(0).padStart(14) + a.scandals.toFixed(1).padStart(11))
  }
}

// ---------- part 3 ----------
// Members' ability is uniform 0..1. How different are two councils from each other?
console.log('\nPART 3. How far apart are councils? (standard deviation of council quality; one member alone = 0.29)')
console.log('  seats   averaged   run by one job holder   chance the best member holds no job')
{
  const r = rng(5), N = 60000
  const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) }
  for (const seats of [3, 5, 7, 9, 15]) {
    const avg = [], job = []; let wasted = 0
    for (let i = 0; i < N; i++) {
      const c = Array.from({ length: seats }, () => r())
      avg.push(c.reduce((a, b) => a + b, 0) / seats)
      // jobs go by standing, which is only loosely tied to ability
      const order = c.map((x, j) => [x * 0.5 + r(), j]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1])
      job.push(c[order[0]]) // how well any ONE service is run
      if (!order.includes(c.indexOf(Math.max(...c)))) wasted++
    }
    console.log('  ' + String(seats).padStart(4) + sd(avg).toFixed(2).padStart(11) + sd(job).toFixed(2).padStart(20) + pct(wasted / N).padStart(35))
  }
}
