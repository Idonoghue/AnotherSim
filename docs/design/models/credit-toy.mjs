// Who gets the credit and the blame when a district has a council member?
// Run: node docs/design/models/credit-toy.mjs
//
// One district, 60 years, monthly. About 4 cases arrive a month. The Administration settles some
// alone (`spare`: 2.6 is a strained region, 4.6 a comfortable one) and the member settles more if
// given power. Settled cases earn credit, unsettled ones earn blame. Both are shared between trust
// in the Administration and the member's own standing.
//
// SUPERSEDED IN PART. This assumes the player can pick and swap members, which now only a sham
// election allows. See town-toy.mjs for elections and legitimacy. Questions 2 and 3 still stand.
//
// Questions
//   1. Is the best policy to seat somebody with no power and let them take the blame?
//      Tried three ways: keep them; swap in a new loyal face whenever they sour; and with
//      resentment switched off altogether.
//   2. Is handing over the whole district free?
//   3. How much does the kind of person in the seat matter?
//
// Every constant is a guess. Each result is averaged over 27 variations of three of them and 60
// seeds. Look at the order of the rows, not at the decimals.

const rng = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const poisson = (r, mean) => {
  let k = 0, p = Math.exp(-mean), s = p
  const u = r()
  while (u > s && k < 40) { k++; p *= mean / k; s += p }
  return k
}

// Who carries what. power 0..1 is what the member really controls, skill 0..1, loyalty -1..1.
const RULES = {
  // a good talker carries it, whatever they really control
  'BLAME FOLLOWS THE TALKER': (power, skill, loyalty) => ({
    blame: clamp(0.35 + 0.45 * skill * loyalty, 0, 0.9),
    credit: clamp(0.35 - 0.25 * skill * loyalty, 0, 0.9),
  }),
  // power sets the share; talk only shifts it a little
  'BLAME FOLLOWS POWER': (power, skill, loyalty) => ({
    blame: clamp(0.05 + 0.6 * power + 0.25 * power * skill * loyalty, 0, 0.9),
    credit: clamp(0.1 + 0.5 * power - 0.2 * skill * loyalty, 0, 0.9),
  }),
}

function run(seed, k, rule, power, { fixed, swap = false, spare = 2.6 } = {}) {
  const r = rng(seed), seat = power !== null, months = 720
  let trust = 50, standing = 50, open = 0, low = 0, swaps = 0, trustSum = 0, standSum = 0, loySum = 0
  const member = () => fixed ? { ...fixed }
    : swap ? { skill: 0.1 + 0.9 * r(), loyalty: 0.7 }
    : { skill: 0.1 + 0.9 * r(), loyalty: clamp((trust - 50) / 50 + (r() - 0.5), -1, 1) }
  let m = seat ? member() : null
  for (let t = 0; t < months; t++) {
    const n = poisson(r, 4)
    const done = Math.min(n, spare + (seat ? 2.4 * power * m.skill : 0)), bad = n - done
    open += bad
    const share = seat ? RULES[rule](power, m.skill, m.loyalty) : { blame: 0, credit: 0 }
    const good = 0.35 * done
    trust = clamp(trust + k.gain * (good * (1 - share.credit) - bad * (1 - share.blame)) + k.fade * (50 - trust), 0, 100)
    if (seat) {
      standing = clamp(standing + k.gain * (good * share.credit - bad * share.blame) + k.fade * (50 - standing), 0, 100)
      // carrying blame for things you do not control wears loyalty out; real power builds it
      if (!fixed) m.loyalty = clamp(m.loyalty + k.sour * (0.25 * power - bad * Math.max(0, share.blame - power)), -1, 1)
      if (swap && m.loyalty < 0.2) { swaps++; m = member() }
      if (t % 48 === 47 && (standing < 42 || r() < 0.12)) { m = member(); standing = 50 }
      standSum += standing; loySum += m.loyalty
    }
    trustSum += trust
    if (trust < 35) low++
  }
  return { trust: trustSum / months, low: low / months, open: open / 60, swaps, standing: standSum / months, loyalty: loySum / months }
}

const VARIATIONS = []
for (const gain of [0.35, 0.5, 0.7]) for (const fade of [0.01, 0.015, 0.025]) for (const sour of [0.01, 0.03, 0.06]) VARIATIONS.push({ gain, fade, sour })

function average(rule, power, opts = {}) {
  const mean = list => Object.fromEntries(Object.keys(list[0]).map(key => [key, list.reduce((a, b) => a + b[key], 0) / list.length]))
  const per = VARIATIONS.map(v => {
    const k = opts.sour === undefined ? v : { ...v, sour: opts.sour }
    return mean(Array.from({ length: 60 }, (_, s) => run((s + 1) * 7919, k, rule, power, opts)))
  })
  return { ...mean(per), per: per.map(p => p.trust) }
}

const f = (x, d = 0) => x.toFixed(d)
const line = (n, a) => console.log('  ' + n.padEnd(26) + f(a.trust).padStart(5) + `  (${f(Math.min(...a.per))}-${f(Math.max(...a.per))})`.padEnd(11) + (f(a.low * 100) + '%').padStart(9) + f(a.open).padStart(10) + f(a.swaps).padStart(9) + f(a.loyalty, 2).padStart(9))
const beats = (a, b) => a.per.filter((x, i) => x > b.per[i] + 1).length

for (const [title, spare] of [['STRAINED REGION', 2.6], ['COMFORTABLE REGION', 4.6]]) {
  for (const rule of Object.keys(RULES)) {
    console.log(`\n${title}, ${rule}`)
    console.log('  policy                    trust (range)   low trust   open/yr  swapped  loyalty')
    const none = average(rule, null, { spare })
    const kept = average(rule, 0, { spare })
    const swapped = average(rule, 0, { spare, swap: true })
    const meek = average(rule, 0, { spare, sour: 0 })
    const some = average(rule, 0.5, { spare })
    const full = average(rule, 1, { spare })
    line('no seat', none); line('no power, kept', kept); line('no power, swapped', swapped)
    line('no power, never resentful', meek); line('some power', some); line('runs the district', full)
    console.log(`  swapped scapegoat beats no seat in ${beats(swapped, none)} of 27, beats some power in ${beats(swapped, some)}. Full power beats some power in ${beats(full, some)}`)
  }
}

console.log('\nWHO IS IN THE SEAT (strained, blame follows power, some power, person held fixed)')
console.log('  member            trust in you   their standing   open cases/yr')
for (const [n, fixed] of [['able, loyal', { skill: 0.9, loyalty: 0.7 }], ['able, hostile', { skill: 0.9, loyalty: -0.7 }], ['weak, loyal', { skill: 0.2, loyalty: 0.7 }], ['weak, hostile', { skill: 0.2, loyalty: -0.7 }]]) {
  const a = average('BLAME FOLLOWS POWER', 0.5, { fixed })
  console.log('  ' + n.padEnd(16) + f(a.trust).padStart(10) + f(a.standing).padStart(16) + f(a.open).padStart(16))
}
const alone = average('BLAME FOLLOWS POWER', null)
console.log('  ' + 'no seat'.padEnd(16) + f(alone.trust).padStart(10) + '-'.padStart(16) + f(alone.open).padStart(16))
