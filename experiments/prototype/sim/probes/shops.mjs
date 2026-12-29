// Can shops, inns and theatres come from the money people have to spend?   Run: node docs/design/models/shops-1900.mjs
//
// Money comes into a town as wages and profits. People spend it. Part of what they spend pays somebody else in town, who spends it too.
// SHARES AND CUTS ARE FROM MEMORY. I set them with the 1900 US census of occupations in view,
// so part 1 shows they are possible and does not prove them. Part 2's comparison (service hands for each other hand) was not tuned.
import { readFileSync } from 'node:fs';
const sum = a => a.reduce((x, y) => x + y, 0), pc = x => Math.round(x * 100) + '%', pad = (s, n) => String(s).padEnd(n), num = (s, n) => String(s).padStart(n), r = Math.round;

// kind: [share of what people have, part of that which pays hands in the place, how far people go (km), fewest hands]
export const PLACES = {
  'food shops': [.38, .13, 1, 1], 'inns': [.07, .22, 1, 2], 'washing, servants, barbers': [.09, .9, 1, 1], 'carting and cabs': [.03, .6, 2, 1],
  'clothes and household shops': [.16, .15, 5, 2], 'doctors, teachers, papers': [.03, .7, 5, 1], 'theatre and shows': [.01, .5, 6, 15],
};
const RENT = .14, RENT_BACK = .6, SAVED = .04; // rent, the part of it that landlords living here get, and what is put by
const KEEP = sum(Object.values(PLACES).map(p => p[0] * p[1])), WAGE = 5.41;

// 1900 US census of occupations, hands at work, thousands. All: 29,074. Farms: 10,382.
const US = { nonfarm: 29074 - 10382, 'food and other shops': [790.9 + 611.1 + 76.6 + 54.2 + 59.5 + 79.2 + 114, ['food shops', 'clothes and household shops']], inns: [83.7 + 88.8 + 54.8 + 33.8 + 71.3, ['inns']], 'washing, servants, barbers': [1560.7 + 386 + 155.2 + 131.1, ['washing, servants, barbers']], 'carting and cabs': [538.9 + 64.9 + 33.7, ['carting and cabs']], 'theatre and shows': [34.8 + 92.2, ['theatre and shows']] };
console.log('1. Hands per 100 at work off the farms: this list against the 1900 US census'); const lift = 1.25; // income is wages and about a quarter more
for (const [k, v] of Object.entries(US)) if (k !== 'nonfarm') console.log('  ', pad(k, 28), num((lift * 100 * sum(v[1].map(p => PLACES[p][0] * PLACES[p][1]))).toFixed(1), 6), num((v[0] / US.nonfarm * 100).toFixed(1), 6));
console.log(`   Of every pound people here have, ${pc(KEEP)} pays a hand in a shop, an inn and so on, and ${pc(RENT * RENT_BACK)} comes back as rent.`);

const TOWNS = ['Marrable', 'Holm Weir', 'Stennet', 'Gants End', 'Cray', 'Lowmere'], KM = [[0, 5.2, 4.4, 4.6, 5, 3.8], [5.2, 0, 4.8, 9.8, 10.2, 9], [4.4, 4.8, 0, 9, 9.4, 8.2], [4.6, 9.8, 9, 0, 9.6, 3.5], [5, 10.2, 9.4, 9.6, 0, 8.8], [3.8, 9, 8.2, 3.5, 8.8, 0]];
// into[i]: money a month that comes into town i from work that doesn't live on the town itself. Returns income and hands by kind.
export function spend(into, people) {
  const kinds = Object.keys(PLACES); let Y = into.map(x => x / (1 - KEEP - RENT * RENT_BACK)), hands;
  for (let n = 0; n < 200; n++) { hands = TOWNS.map(() => ({})); const pay = TOWNS.map(() => 0);
    for (const k of kinds) { const [share, cut, reach] = PLACES[k], got = TOWNS.map(() => 0);
      TOWNS.forEach((_, i) => { const pull = TOWNS.map((_, j) => Math.max(Y[j], 1) ** 1.2 * Math.exp(-KM[i][j] / reach)), all = sum(pull); pull.forEach((p, j) => { got[j] += Y[i] * share * p / all; }); });
      got.forEach((g, j) => { hands[j][k] = g * cut / WAGE; pay[j] += g * cut; }); }
    Y = Y.map((y, i) => .5 * y + .5 * (into[i] + pay[i] + RENT * RENT_BACK * y)); }
  return { Y, hands, total: hands.map(h => sum(Object.values(h))) };
}

if (process.argv[1]?.endsWith('shops-1900.mjs')) {
  const B = JSON.parse(readFileSync(new URL('../../../experiments/playthrough/books.json', import.meta.url))), at = t => B.history.find(h => h.t === t);
  const PLACE = { pallister: 1, broome: 2, ockenden: 0, lorrimer: 5, tolley: 0, 'cray farms': 4, 'lowmere farms': 5, 'marrable farms': 0, 'holm farms': 1 };
  const region = (t, extra, profits, public_, build) => { const h = at(t), P = h.people, people = [P.market + P.tanyard + P.overhill, P.holm, P.stennet, P.gant, P.cray, P.lowmere], hire = TOWNS.map(() => 0); for (const [f, n] of Object.entries(h.hands)) hire[PLACE[f]] += n;
    const base = hire.map((x, i) => x + extra[i] + build[i]), into = base.map((b, i) => b * WAGE + profits[i] * .4 + public_[i]); return { people, hire, base, into }; };
  const PROFIT = { t: [900, 670, 0, 0, 300, 210] }; // cleared a month by owners who live there, end of 1913; two fifths of it is spent
  const PUBLIC = [900, 150, 50, 70, 80, 70]; // staff, roads and schools, about 1,340 a month, less about what the rates take back
  const end = region(117, [47, 0, 145, 0, 0, 0], PROFIT.t, PUBLIC.map(x => x * .3), [72, 20, 0, 3, 5, 5]), now = spend(end.into, end.people);
  const flat = [3132, 696, 188, 246, 196, 175];
  console.log('\n2. The region at the end of 1913. Jobs in shops, inns, carting, service'); console.log('  ', pad('', 12), 'people  works etc   script gave   money pays for   would need work');
  TOWNS.forEach((n, i) => console.log('  ', pad(n, 12), num(end.people[i], 6), num(r(end.base[i]), 10), num(flat[i], 13), num(r(now.total[i]), 16), num(r(end.people[i] * .42), 17)));
  const works = sum(end.base), given = sum(flat), paid = sum(now.total); console.log(`   all: ${r(sum(end.people))} people, works ${r(works)}, script ${given}, money ${r(paid)}. The script's flat number was ${pc(given / (given + works))} of all jobs.`);
  const service = 5580.7 + 4767 + 1258.7, trades = 1212 + 800 + 440 + 193; console.log(`   US 1900, service hands for each hand making, mining or farming: ${(service / (29074 - service)).toFixed(2)}; with small trades (builders, tailors, smiths; my split) counted as service ${((service + trades) / (29074 - service - trades)).toFixed(2)}. Script ${(given / works).toFixed(2)}, this model ${(paid / works).toFixed(2)}.`);

  console.log('\n3. Stennet when the pit shuts'); const pit = region(80, [15, 0, 0, 0, 0, 0], [600, 250, 0, 0, 200, 110], PUBLIC.map(x => x * .3), [30, 40, 5, 3, 5, 5]);
  const show = (n, R) => { const s = spend(R.into, R.people), h = s.hands[2]; console.log('  ', pad(n, 34), 'to spend', num(r(s.Y[2]), 5), '| hands:', Object.entries(h).filter(([k]) => !/theatre|doctors|carting/.test(k)).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', '), '| all', r(s.total[2]), '| Marrable', r(s.total[0])); return s; };
  const a = show('October 1910, 313 at the pit', pit), shut = structuredClone(pit); shut.into[2] -= 313 * WAGE; const b = show('December 1910, pit shut', shut); const later = structuredClone(shut); later.into[2] += 90 * WAGE; show('with 90 at the dam and the yard', later); const c = show('end of 1913, 145 public jobs', end);
  console.log(`   the script took ${r((at(80).people.stennet - at(117).people.stennet) * .23)} service jobs off Stennet over three years, because people left. By money, ${r(a.total[2] - b.total[2])} of ${r(a.total[2])} go as soon as savings and shop credit run out, which this leaves out.`);

  console.log('\n4. What would live on it at the end of 1913?'); const y = sum(now.Y), t = i => now.hands[i];
  console.log(`   Marrable: about ${r(t(0).inns / 2.5)} inns, or one to ${r(end.people[0] / (t(0).inns / 2.5))} people. England and Wales had one to about 320 in 1901.`);
  console.log(`   Theatre and shows: ${r(now.hands[0]['theatre and shows'] * WAGE / .5 * 12)} a year is spent on them in Marrable, ${r(y * .01 * 12)} in the region. A theatre with 20 hands needs about ${r(20 * WAGE * 12 / .5)}.`);
  console.log(`   Put by: ${r(y * SAVED * 12)} a year by households, ${r(sum(PROFIT.t) * .6 * 12)} by owners. In hand: ${r(sum(B.firms.filter(f => f.id !== 'broome').map(f => f.cash)))} at the companies and farms, ${r(sum(B.firms.filter(f => f.kind === 'farm').map(f => f.cash)))} of it the farms'.`);

  console.log('\n5. How much must Marrable sell to the world to keep the people it has?'); let add = 0; for (; add < 4000; add += 10) { const into = [...end.into]; into[0] += add * WAGE; const s = spend(into, end.people); if (s.total[0] + end.base[0] + add >= end.people[0] * .42 * .95) break; } const all = sum(end.people) * .42 * .95, r2 = (service + trades) / (29074 - service - trades); console.log(`   about ${add} more hands in works, on top of ${end.hire[0]}. By the US ratio with small trades counted, the whole region is ${r(all / (1 + r2) - works)} short.`);
}
