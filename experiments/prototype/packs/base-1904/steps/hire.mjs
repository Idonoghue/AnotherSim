// Who works for whom this month. Best pay chooses first, and people take the nearest work within a walk. Builders have
// been told off to their jobs before (crew). Written anew after hireAll() in sim/index.mjs, which nobody outside that
// file can get at.
const WANT = 0.42, // of all people, how many want paid work
  KM = 6, // how far somebody walks to it, there and back every day
  US = 'administration';

/** @type {import('../../../contracts').Step} */
export default {
  after: 'offer',
  writes: ['firms', 'parties', 'econ.pool', 'econ.at', 'econ.flows', 'econ.unpaid'],
  run(world, { places, ways, offers }, game) {
    const at = world.econ.at,
      ids = Object.keys(world.places),
      left = {},
      near = {};
    for (const p of ids) {
      left[p] = places[p].people * WANT;
      near[p] = ids.filter(q => ways[p][q].km <= KM).sort((a, b) => ways[p][a].km - ways[p][b].km);
      Object.assign(at[p], { want: left[p], jobs: 0, offered: 0, earned: 0 });
    }
    offers.sort((a, b) => +!!b.crew - +!!a.crew || b.wage - a.wage);
    for (const o of offers) {
      let n = o.payer === 'outside' ? o.n : Math.min(o.n, game.cash(o.payer) / o.wage);
      o.got = 0;
      o.dry = o.n - n;
      if (o.payer === US && n < o.n - 0.5) world.econ.unpaid = true;
      at[o.place].offered += n;
      for (const p of o.crew ? Object.keys(o.crew) : near[o.place]) {
        const k = Math.min(n, left[p], o.crew?.[p] ?? Infinity);
        if (k <= 1e-6) continue;
        at[p].earned += game.pay(o.payer, 'home:' + p, k * o.wage, 'wages');
        left[p] -= k;
        n -= k;
        o.got += k;
        if (n < 1e-6) break;
      }
      o.short = n;
      at[o.place].jobs += o.got;
    }
    for (const p of ids) {
      const a = at[p];
      a.idle = left[p];
      a.open = offers.filter(o => o.place === p).reduce((s, o) => s + /** @type {number} */ (o.short), 0);
      a.work = a.want ? 1 - left[p] / a.want : 1;
    }
  },
};
