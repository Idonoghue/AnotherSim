// Toy model: how much of a council can the player read before votes stop being interesting?
// Run: node docs/design/models/whipcount-toy.mjs
//
// Each matter has a general appeal. Each seat adds its own private lean, and votes yes if the sum is above zero.
// The player's office can read each seat with probability `read`. An unread seat shows as unknown, never as a guess.
//
//   settled     the seats you can read already decide it, so no vote is staged
//   live        it could go either way as far as you can tell
//   upset       you called a live vote on your best guess, and the best guess was wrong
//   one seat    share of all matters where changing a single seat changes the result
//
// Guessed: how much seats share a view (`spread` = how far matters differ in general appeal; seats vary by 1).

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

function run({ seats, read, spread, trials = 40000, seed = 7 }) {
  const r = rng(seed);
  const need = Math.floor(seats / 2) + 1;
  let settled = 0, upset = 0, oneSeat = 0, unknownInLive = 0;
  for (let t = 0; t < trials; t++) {
    const appeal = normal(r) * spread;
    let yes = 0, knownYes = 0, knownNo = 0;
    for (let i = 0; i < seats; i++) {
      const vote = appeal + normal(r) > 0;
      if (vote) yes++;
      if (r() < read) vote ? knownYes++ : knownNo++;
    }
    const passes = yes >= need;
    if (yes === need || yes === need - 1) oneSeat++;
    if (knownYes >= need || knownNo >= need) { settled++; continue; }
    unknownInLive += seats - knownYes - knownNo;
    // Best guess: unknown seats split the way the known ones do; a tie is a coin toss.
    const lean = knownYes === knownNo ? r() < 0.5 : knownYes > knownNo;
    if (lean !== passes) upset++;
  }
  const live = trials - settled;
  return {
    settled: settled / trials,
    live: live / trials,
    upset: live ? upset / live : 0,
    unknown: live ? unknownInLive / live : 0,
    oneSeat: oneSeat / trials,
  };
}

const pct = (x) => `${Math.round(x * 100)}%`.padStart(5);
for (const spread of [0.5, 1, 2]) {
  console.log(`\nMatters differ in general appeal by ${spread} (seats differ by 1)`);
  console.log('seats  read   settled  live   upset  unknown seats in a live vote   one seat decides');
  for (const seats of [3, 5, 9]) {
    for (const read of [0.2, 0.4, 0.6, 0.8, 0.9, 1]) {
      const o = run({ seats, read, spread });
      console.log(
        `${String(seats).padStart(3)}   ${pct(read)}   ${pct(o.settled)}  ${pct(o.live)}  ${pct(o.upset)}   ${o.unknown.toFixed(1).padStart(8)}                      ${pct(o.oneSeat)}`,
      );
    }
  }
}

console.log('\nHow often does one seat decide, by council size? (matters differ by 1)');
for (const seats of [3, 5, 7, 9, 31, 61, 101]) {
  console.log(`${String(seats).padStart(4)} seats  ${pct(run({ seats, read: 0.8, spread: 1, trials: 20000 }).oneSeat)}`);
}
