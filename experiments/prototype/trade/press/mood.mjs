// How the editor looks at the Administration, from -1 to 1. It follows how people fare here, as the books have it: that
// is where it is drawn to, a little every month. What was done or let happen lately pushes it besides, and wears off.
//   fortune(w, P)        how people fare: { all: -1 to 1, parts: { work, homes, ... } each -1 to 1, or null if nobody
//                        can say }. P: what the paper remembers
//   moved(w, P, got)     a month later: P.mood and P.fares
//   weighed(m, mood)     what a matter weighs with an editor of that mood
//   tempers(P)           { glad, pleased, cross, angry, lean, fat } as the wordings ask for them (say.mjs)
// The steps: angry below -0.5, cross below -0.2, pleased above 0.2, glad above 0.5. Who is angry is cross as well, and
// who is glad is pleased, so an old wording still holds. lean and fat are of the country and not of the editor: what is
// advertised goes by them, for a grocer has no opinion.
// Nothing here is a rule of the economy, and nothing reads it but the paper.
const sum = L => L.reduce((a, b) => a + b, 0),
  clamp = x => Math.max(-1, Math.min(1, x)),
  // -1 at what is bad, 0 at what nobody remarks on, 1 at what is good
  between = (x, bad, fair, good) =>
    (better => clamp(((better ? 1 : -1) * Math.abs(x - fair)) / Math.abs((better ? good : bad) - fair)))(
      (x - fair) * (good - fair) > 0,
    );
const STEP = 0.08, // how much of the way it goes in a month
  PUSH = 0.45; // what an event does to it, of what stands with its rule

export function fortune(w, P) {
  const E = w.econ,
    H = E.history,
    h = H.at(-1),
    ago = n => H.at(-1 - n) ?? H[0],
    S = Object.values(h.places),
    all = k => sum(S.map(p => p[k] ?? 0)),
    people = Math.max(1, h.people),
    homes = Math.max(1, h.homes),
    roads = Object.values(w.roads).filter(l => l.mode !== 'rail' && !l.shut),
    km = Math.max(0.01, sum(roads.map(l => l.km))),
    // The hands of the works that have shut since, and of those that have come
    since = h.t - 24,
    F = Object.values(w.firms),
    had = f => Math.max(0, ...[1, 4, 8, 14].map(n => ago(h.t - f.closed + n)?.firms?.[f.id] ?? 0)),
    gone = sum(F.filter(f => !f.open && f.closed >= since).map(had)),
    come = sum(F.filter(f => f.open && !ago(24).firms?.[f.id]).map(f => h.firms[f.id] ?? 0)),
    late = Object.values(P.promised ?? {}).filter(q => q.owned === 'late').length,
    rose = h.rates - ago(24).rates,
    crews = Object.values(E.crewTold ?? {}).filter(Boolean).length;
  const parts = {
    // Of those who want work, how many have none
    work: between(all('idle') / Math.max(1, h.want ?? people * 0.4), 0.18, 0.035, -0.02),
    // Houses empty by the street, or families in with one another
    homes: Math.min(between(all('empty') / homes, 0.18, 0.085, 0.03), between(all('full') / homes, 0.2, 0.09, 0.02)),
    works: between((come - gone) / Math.max(20, h.jobs), -0.1, 0, 0.1),
    folk: H.length > 12 ? between(people / ago(12).people, 0.95, 1, 1.04) : null,
    rates: clamp(
      between(h.rates, E.ratesThere + 0.16, E.ratesThere + 0.02, E.ratesThere - 0.06) * 0.6 - clamp(rose / 0.12) * 0.6,
    ),
    roads: between(sum(roads.map(l => l.wear * l.km)) / km, 0.6, 0.28, 0.08),
    wages: between(E.wage / Math.max(0.01, E.elsewhere), 1, 1.14, 1.24),
    // Only ever for the worse: nobody is praised for keeping his word, or for paying
    word: late ? -Math.min(1, 0.45 * late) : null,
    paid: E.unpaid || crews ? -1 : null,
  };
  const WEIGHT = { work: 3, homes: 1.5, works: 1.5, folk: 1.5, rates: 1.5, roads: 1.5, wages: 1, word: 1, paid: 3 },
    L = Object.entries(parts).filter(([, x]) => x != null);
  return { parts, all: clamp((1.5 * sum(L.map(([k, x]) => WEIGHT[k] * x))) / sum(L.map(([k]) => WEIGHT[k])) - 0.05) };
}
// What is good news here and what is bad, whoever is to be thanked for it. The editor sees the sooner what he is
// looking
// for: in a bad temper a worn road goes before a new shop, and in a good one it waits
const GOOD =
    /^(reopened|comer|opened|grow(ing|n)|raise|halfday|coal-found|road-(done|right|year)|homes-|shops-open|inn-open|reading|window|folk-up|busy|sixdays|fullpay|rates-down|caughtup|bonds-paid|schools-open|market-full|civic-done|son|named|pickup|shift-on|crew-back|putright|relief|villa|sent|invite|plots|blessings|caller-talk)/,
  BAD =
    /^(shut|asking|cut|off|short|leaving|rates-up|late|putback|stuck|idle|worst-road|road-(mud|ruts)|empty-houses|full-houses|folk-down|flitting|sharing|worn|shops-shut|inn-shut|debt|unpaid|court|pumps|schools-shut|roadmen-gone|collectors|gaveup|nothing-came|overdue|neglect|bonds-unpaid|slump|tenant|grievances|clerks-talk|money-talk|loss-talk|head-gone)/;
export const weighed = (m, mood) =>
  m.w * (1 + 0.28 * mood * (GOOD.test(m.kind) ? 1 : BAD.test(m.kind) || (m.kind === 'dues' && m.up) ? -1 : 0));
export function moved(w, P, got) {
  const { all } = fortune(w, P),
    push = PUSH * sum(got.map(m => m.mood ?? 0));
  // He has lived here for years when the game begins, and a country that is going down has him in a temper already
  if (P.fares == null) {
    P.fares = all;
    P.mood ||= 0.7 * all;
  }
  P.fares += 0.2 * (all - P.fares);
  P.mood = clamp(P.mood + STEP * (all - P.mood) + push);
}
export const tempers = ({ mood = 0, fares = 0 }) => ({
  ...{ angry: mood < -0.5, cross: mood < -0.2, pleased: mood > 0.2, glad: mood > 0.5 },
  ...{ lean: fares < -0.25, fat: fares > 0.25 },
});
