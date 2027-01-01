// Stands for our own Finance. While money is cheap it lets that decide as ever (theirs). When it is dear it borrows
// nothing and settles nothing anew: it pays back what it can spare, the dearest loan first, and waits.
const DEAR = 5, // per cent, what banks ask
  KEEP = 8, // months of all we pay, which are left in hand
  LEAST = 100;

/** @type {import('../../../contracts').Departments.Entry} */
export default {
  instead: 'finance',
  decide(world, me, game, theirs) {
    if (world.econ.bank < DEAR) return theirs();
    const { cash, outgo, service, left } = me.books,
      spare = Math.floor((cash - left - KEEP * (outgo + service)) / 50) * 50;
    me.dept.doing = 'Waiting for money to be cheaper';
    if (spare >= LEAST)
      me.put(
        'repay',
        { amount: spare },
        { why: `The bank rate is ${game.write('percent', world.econ.bank)}. This can be spared.`, key: 'repay' },
      );
  },
};
