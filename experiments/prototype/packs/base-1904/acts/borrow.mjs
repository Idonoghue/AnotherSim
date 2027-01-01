// Borrowing, from the savings bank ('pool') or from lenders Outside. Written anew and not wrapped: today's plan in
// sim/acts.mjs makes its sentences as it goes, and here it hands over facts.
const US = 'administration',
  no = (say, facts) => ({ no: { say: 'borrow.' + say, ...facts } });

/** @type {import('../../../contracts').Act<{ amount: number, from?: string, months?: number }>} */
export default {
  plan(world, { amount, from = 'outside', months = 240 }, game) {
    const E = world.econ,
      ours = E.loans.filter(l => l.to === US),
      missed = E.marks.length;
    if (!(amount >= 1)) return no('how-much');
    if (from !== 'outside' && from !== 'pool') return no('nobody');
    months = Math.round(Math.max(12, Math.min(480, months)));
    if (ours.some(l => l.late || l.court)) return no('behind', { from });
    if (from === 'pool' && game.savings < amount) return no('too-little', { most: game.savings });
    // What our loans take of our income, with this one. The more it is, the dearer; and lenders remember
    const most = 0.5 * Math.max(0.2, 1 - 0.05 * missed) * E.income,
      service = ours.reduce((s, l) => s + (l.each + (l.left * l.rate) / 1200), 0),
      first = rate => amount / months + (amount * rate) / 1200,
      usual = E.bank + 0.5 + Math.min(3, 0.15 * missed),
      rate = Math.round((usual + (3 * (service + first(usual))) / Math.max(1, E.income)) * 100) / 100;
    if (service + first(rate) > most) {
      const room = Math.max(0, most - service) / (1 / months + rate / 1200);
      return no('too-much', {
        from,
        income: E.income,
        service,
        room: room >= 50 && room * 0.97,
        missed: missed || null,
      });
    }
    return {
      cost: 0,
      months,
      figures: { rate, first: first(rate) },
      say: { say: 'borrow.done', amount, from, rate, months, missed: missed || null },
      do: () => ({ loan: game.lend(from, US, amount, rate, months)?.id }),
    };
  },
};
