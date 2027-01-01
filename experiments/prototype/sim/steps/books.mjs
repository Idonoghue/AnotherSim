// Every works closes its month.
import { r2 } from '../money.mjs';

export default {
  writes: ['firms'],
  run(w, { firms }) {
    const t = w.t;
    for (const f of firms) {
      if (!f.open) continue;
      const m = f.m;
      m.profit = m.sales - m.goods - m.wages - m.upkeep - m.rates - m.interest;
      if (m.sold > 0.01) f.got += (m.sales / m.sold - f.got) * 0.4;
      m.hands = f.hands + (f.office || 0) + (f.side?.work ? f.sideHands || 0 : 0);
      const per = f.out > 0.001 ? f.out : f.q || 1;
      f.books.push({
        t,
        price: r2(f.got),
        goods: r2(m.goods / per),
        wages: r2(m.wages / per),
        keep: r2(m.upkeep + m.rates + m.interest),
        profit: r2(m.profit),
        out: r2(f.out),
        hands: Math.round(m.hands),
        sold: r2(m.sold),
        sales: r2(m.sales),
        cost: r2(m.goods + m.wages + m.upkeep + m.rates + m.interest),
        rates: r2(m.rates),
        interest: r2(m.interest),
        cash: r2(f.cash),
      });
      if (f.books.length > 130) f.books.shift();
    }
  },
};
