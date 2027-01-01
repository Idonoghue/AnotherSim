// Outside: prices, trade and money there, and the harvest.
import { exp, log } from '../../core/sums.mjs';
import * as R from '../../record.mjs';
import { allGoods, swings } from '../goods.mjs';
import { deals, season, trend } from '../index.mjs';
import { bell, clamp, news, unit } from '../money.mjs';

// ---- The world Outside: prices wander, trends differ by region seed, slumps come when they come
// How many Septembers there have been since the game began: every harvest has dice of its own
const harvests = w => {
  const of = t => {
    const { year, month } = R.date(w, t);
    return month < 8 ? year : year + 1;
  };
  return of(w.t) - of(0);
};
function outside(w) {
  const E = w.econ,
    t = w.t,
    S = E.slump,
    y = harvests(w);
  if (S.left > 0) {
    if (--S.left === 0) news(w, 'Trade Outside is picking up again');
  } else if (unit(w, t, 'slump') < 0.009) {
    S.left = Math.round(10 + 22 * unit(w, t, 'long'));
    S.deep = 0.08 + 0.2 * unit(w, t, 'deep');
    news(w, 'Buyers Outside are ordering less. Prices are falling');
  }
  S.now += ((S.left > 0 ? S.deep : 0) - S.now) * 0.15;
  const crop = clamp(1 + 0.13 * bell(w, 'harvest outside', y), 0.7, 1.3);
  for (const g of allGoods()) {
    const base = trend(w, g, t) * deals(w, g) * (1 - S.now * swings(g)) * (g === 'grain' ? 1 + (1 - crop) * 0.6 : 1);
    E.world[g] *= exp(0.02 * bell(w, 'price', g, t) - 0.1 * log(E.world[g] / base));
  }
  const scare = S.left > 0 && S.now < S.deep * 0.8;
  E.ease = (E.ease || 0) * 0.94 + 0.15 * bell(w, 'bank', t);
  E.bank += (4 + E.ease + (scare ? 1.8 : 0) - E.bank) * 0.3;
  E.bank = clamp(E.bank, 2.5, 8);
  if (Math.abs(E.bank - E.bankTold) > 0.7) {
    news(
      w,
      `Money is ${E.bank > E.bankTold ? 'dearer' : 'cheaper'} Outside: ${E.bank.toFixed(1)} per cent, and it was ${E.bankTold.toFixed(1)}${scare && E.bank > E.bankTold ? '. Lenders are nervous while orders fall' : ''}`,
    );
    E.bankTold = E.bank;
  }
  E.elsewhere = 4.28 * (1 - 0.25 * S.now);
  E.harvest = clamp(1 + 0.12 * bell(w, 'harvest', y), 0.65, 1.28);
  if (season(w) === 8 && Math.abs(E.harvest - 1) > 0.12)
    news(
      w,
      `The harvest was ${E.harvest < 1 ? 'poor' : 'good'}: ${Math.round(E.harvest * 100)} per cent of a usual one`,
    );
}

export default {
  writes: [
    'econ.bank',
    'econ.bankTold',
    'econ.ease',
    'econ.elsewhere',
    'econ.harvest',
    'econ.news',
    'econ.slump',
    'econ.world',
  ],
  run(w) {
    outside(w);
  },
};
