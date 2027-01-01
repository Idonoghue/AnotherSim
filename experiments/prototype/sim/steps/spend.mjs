// Where people shop: a pound spent in one place ends up in the shops of several.
import { exp, pow } from '../../core/sums.mjs';
import { SPEND, reached } from '../index.mjs';
import { account, pay, sum } from '../money.mjs';

// ---- Households and other people with money
export function shopping(w, D) {
  // where a pound spent in each place ends up, by kind of shop
  const E = w.econ,
    ids = Object.keys(w.places),
    good = Object.fromEntries(ids.map(p => [p, reached(w, p)])),
    go = {};
  for (const i of ids) {
    go[i] = {};
    for (const j of ids) go[i][j] = [0, 0];
    for (const k in SPEND) {
      const [share, cut, reach] = SPEND[k],
        pull = ids.map(
          j =>
            pow(Math.max(E.at[j].shops.takings, 5), reach < 5 ? 1 : 1.2) *
            exp(-((D[i][j].km / reach) ** 2)) *
            (i === j ? 1 : 1 + 0.5 * good[j]),
        ) /* nobody walks to the next town for a loaf. For a coat they do, and a bigger town has more to choose from */,
        all = sum(pull);
      ids.forEach((j, n) => {
        go[i][j][0] += (share * pull[n]) / all;
        go[i][j][1] += (share * cut * pull[n]) / all;
      });
    }
  }
  return go;
}
export function spendAt(w, go, X, place, who, amount) {
  const have = Math.min(amount, account(w, who).cash);
  for (const j in go[place]) {
    const [a, b] = go[place][j],
      x = pay(w, who, 'shops:' + j, have * a, 'shopping');
    X.took[j] += x;
    w.econ.at[j].shops.fund += (x * b) / a;
    X.cut[j] += (x * b) / a;
  }
  return have;
}
