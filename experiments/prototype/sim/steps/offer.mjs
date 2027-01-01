// Everybody with money says how many hands they will pay for. Each offer says by done() who writes down who came.
import { OVER, allot, skilled } from '../builders.mjs';
import { payroll } from '../departments/staff-clerks.mjs';
import { terms } from '../departments/works-terms.mjs';
import { tillage } from '../farms.mjs';
import { digs, each, own, sendOut, wages } from '../gangs.mjs';
import { acre, recipe, travels } from '../goods.mjs';
import { HAND, MEND, blank, knack, lit, rough, shopLet } from '../index.mjs';
import { account, r2, sum } from '../money.mjs';
import { yieldOf } from '../owners.mjs';

// What carters lay out on horses, feed and carts for each pound of wages: four tenths on sound roads, and as much more
// as the roads round them are worse. Mud takes two horses for one and lames them
const horses = (w, p) => {
  const L = Object.values(w.roads).filter(l => l.mode !== 'rail' && (l.a === p || l.b === p));
  return 0.4 * (L.length ? sum(L.map(rough)) / L.length : 1);
};

export default {
  writes: ['econ.at', 'econ.budget', 'econ.gangs', 'econ.sites', 'econ.unpaid', 'firms'],
  run(w, M) {
    const E = w.econ,
      t = w.t,
      { still, ids, firms, places: C, ways: D, land, share, offers } = M,
      adm = 'administration',
      ask = (payer, place, amount, wage = E.wage, extra) => {
        if (amount > 0.01) offers.push({ payer, place, n: amount / wage, wage, ...extra });
      };
    for (const f of firms) {
      f.m = blank();
      f.hands = 0;
      f.out = 0;
      if (!f.open) continue;
      const r = recipe(w, f.way),
        P = E.prices[f.place],
        me = 'firm:' + f.id;
      if (r.kind === 'farm' && land[f.place]) {
        f.size = r2((land[f.place].ha * acre(w, f.way).tonnes) / 12);
        f.plant = r.plant * f.size;
        tillage(w, f);
        if (f.side?.work) {
          const each = E.wage * f.pay;
          f.sideHands = 0;
          ask(me, f.place, Math.min(f.side.work * each, f.cash * 0.3), each, {
            done: n => {
              f.sideHands = n;
              f.m.wages += n * each;
            },
          });
        }
      }
      f.goods1 = f.other + sum(Object.entries(f.use).map(([g, q]) => q * P[g]));
      f.wage1 = f.work * E.wage * f.pay;
      f.yields = r.kind === 'farm' ? E.harvest * yieldOf(w, f) : r.kind === 'works' ? knack(w, f.way) : 1;
      f.cost = r.kind === 'farm' ? f.goods1 + f.wage1 / f.yields : (f.goods1 + f.wage1) / f.yields;
      if (!f.got) f.got = P[r.out];
      f.away =
        travels(r.out) === 'local'
          ? 0
          : E.world[r.out] -
            HAND[travels(r.out)] -
            D[f.place][E.gate].c; /* what a tonne would leave if it went Outside */
      const fixed = (f.plant * 0.055) / 12;
      let q = f.size * f.plan;
      if (f.keep) q = Math.max(q, Math.min(f.size, Math.max(0, f.keep - fixed / E.wage) / f.work));
      /* an owner's promise, kept while there is money for it */ f.wanted = q;
      q = Math.min(q, Math.max(0, f.cash - fixed) / (f.goods1 + f.wage1));
      f.can = q;
      const each = E.wage * f.pay * (f.hours || 1);
      ask(me, f.place, q * f.wage1, each, {
        done: n => {
          f.hands = n;
          f.m.wages += n * each;
        },
      });
      ask(me, f.place, fixed, E.wage, {
        done: n => {
          f.m.upkeep += n * E.wage;
          f.office = n;
        },
      });
    }
    const B = E.budget,
      clerks = payroll(w);
    if (clerks != null) B.staff = clerks; // each of them is counted, and those who have gone are not in it
    // The gangs there are, wherever they will be this month. Their stone is for the roads and streets they mend
    if (!still) {
      sendOut(w);
      M.stone = (each(w) - wages(w)) * E.crew.roads * E.gangs.filter(g => g.at?.kind !== 'job').length;
    }
    const road = still ? B.roads * 0.8 : wages(w) * E.gangs.length;
    for (const p of ids) {
      for (const [k, need] of [
        ['staff', B.staff * ((p === E.main ? 0.8 : 0) + 0.2 * share(p))],
        ['water', B.water * share(p)],
        ['schools', B.schools * 0.85 * C[p].people],
        ['roads', road * share(p)],
      ]) {
        const bill = need * (k === 'staff' && clerks != null ? 1 : E.crew[k]),
          G = (M.crew[k] ??= [0, 0]);
        G[0] += bill;
        ask(adm, p, bill, E.wage, {
          done: (n, dry) => {
            G[1] += dry * E.wage;
          },
        });
      }
      const S = E.at[p].shops;
      ask('shops:' + p, p, Math.min(Math.max(0, S.fund), S.hands * E.wage), E.wage, {
        done: n => {
          S.fund -= n * E.wage;
          S.at = n;
        },
      });
      const K = E.at[p].carters;
      K.horses = horses(w, p);
      ask('carters:' + p, p, (K.cash * 0.9) / (1 + K.horses), E.wage, {
        done: n => {
          K.hands = n;
        },
      });
      for (const o in C[p].rent) ask(o, p, C[p].rent[o] * E.rent[p] * MEND * 0.65, E.wage);
      {
        const of = {};
        for (const b of C[p].fronts) if (lit(b)) of[b.owner] = (of[b.owner] || 0) + 1;
        for (const o in of) ask(o, p, of[o] * shopLet(w, p) * MEND * 0.65, E.wage);
      }
    }
    for (const r of E.relief)
      if (r.until > t)
        ask(adm, r.place, r.hands * E.wage * 0.85, E.wage * 0.85, {
          done: n => {
            r.at = n;
          },
        });
    M.craft = terms(w).craft;
    if (!still) M.gangs = allot(w);
    for (const [s, g] of M.gangs) {
      s.at = 0;
      if (s.from) delete s.from; // from before there were gangs
      const pay1 = E.wage * OVER,
        // Of a job that is dug, what the gang does itself is paid by the roads, and there is no builder at it
        free = g.gangs ? own(g.t, g.gangs, E.crew.roads) : 0,
        skill = skilled(s, g),
        done = n => {
          s.at += n;
          s.work -= n;
          s.paid += n * pay1;
        };
      if (
        s.payer === adm &&
        (g.t > 0 || g.why === 'money') &&
        account(w, adm).cash < ((digs(s) ? g.t - free : Math.min(s.work, s.pace)) - 0.5) * pay1
      )
        E.unpaid = true;
      s.at += free;
      s.work -= free;
      if (skill)
        ask(s.payer, s.place, skill * pay1, pay1, {
          crew: Object.fromEntries(Object.entries(g.from).map(([p, n]) => [p, (skill * n) / g.men])),
          done,
        });
      ask(s.payer, s.place, (g.t - free - skill) * pay1, pay1, { done });
    } // builders, and labourers with them: builders.mjs; gangs, and hands taken on for the job: gangs.mjs
  },
};
