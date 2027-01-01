// What people who own things do with plenty, and with want. One call a month, from month(). Every choice is worked out
// from who they are, what their books show and what their place is short of; there are no dice after the first day, and
// each leaves its reason in the news and in econ.owners[id].did.
//   temper(w, id): six leanings, 0 to 1, drawn once from the region's seed, and an age. It never changes.
//   ways(w, x): everything they could do with their money this month, each { k, cost, u, why, text, do }. u is how much
//   they want it: what it brings in against the savings bank, and how far it is the kind of thing they do. The one they
//   want most is done, if they want it enough. Otherwise the money lies where it is.
//   want(w, x): what they do when money is short, before anybody is put off.
// Money moves through pay(). Building is a site like any other: paid month by month, with real hands and real bricks.
import * as R from '../record.mjs';
import { clamp, sum, r2, unit, account, pay, news, nameOf, draw, free, lend, repayLoan } from './money.mjs';
import { acre, allWorks, isLand, kitOf, listed, offered, recipe, travels } from './goods.mjs';
import { G, called } from '../core/game.mjs';
import { choose, starts } from '../core/time.mjs';
import { row } from '../core/looks.mjs';
import { farms, farmName, changes, dry, poorest, turn } from './farms.mjs';
import {
  above,
  bare,
  costOf,
  houseCost,
  sizeOf,
  homesOn,
  toLet,
  back,
  plotPrice,
  site,
  suited,
  promise,
  begin,
  shutPrice,
  scale,
  shopLet,
  landRent,
  letIn,
  ways as roads,
} from './index.mjs';
import { log2 } from '../core/sums.mjs';

const US = 'administration',
  cap = s => s[0].toUpperCase() + s.slice(1),
  P$ = x => '£' + Math.round(x).toLocaleString('en-GB'),
  A = id => (/^[aeiou]/.test(called(id)) ? 'an ' : 'a ') + called(id),
  WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
  few = n => WORD[Math.round(n)] || String(Math.round(n));

// ---- Who they are
// --------------------------------------------------------------------------------------------------------------
export const LEAN = {
  careful: 'careful',
  building: 'a builder',
  grasping: 'sharp with money',
  generous: 'open-handed',
  restless: 'restless',
  rooted: 'tied to the place',
};
const AGE = {
  pallister: 58,
  broome: 51,
  ockenden: 49,
  tolley: 55,
  lorrimer: 38,
  averill: 71,
  landlords: 60,
  'cray-farms': 70,
  'holm-farms': 62,
  'marrable-farms': 57,
  'lowmere-farms': 44,
  'gant-farms': 66,
  'stennet-farms': 53,
}; // in 1904. The people are Words'
const TRADE = {
  farm: { careful: 0.15, rooted: 0.2, restless: -0.2 },
  company: { building: 0.1 },
  person: { careful: 0.05 },
}; // farmers are more careful and stay where they are
export function temper(w, id) {
  const p = w.parties[id],
    lean = TRADE[p?.kind] || {},
    t = {};
  for (const k in LEAN) t[k] = clamp(unit(w, 'temper', id, k) * 0.9 + 0.05 + (lean[k] || 0));
  const age = (AGE[id] ?? 34 + Math.floor(30 * unit(w, 'temper', id, 'age'))) + R.date(w).year - starts(w)[0];
  if (age > 62) {
    t.restless *= 0.6;
    t.careful = clamp(t.careful + 0.1);
  }
  const bent = Object.keys(LEAN).sort((a, b) => t[b] - t[a]);
  return { ...t, age, bent: bent[0], also: bent[1], says: `${cap(LEAN[bent[0]])}, and ${LEAN[bent[1]]}` };
}
const state = (w, id) =>
  ((w.econ.owners ??= {})[id] ??= {
    did: [],
    last: {},
    next: w.t + 2 + Math.floor(14 * unit(w, 'owner', id, 'first')),
    shares: 0,
  });
const several = (w, id) => w.parties[id].kind === 'farm' || id === 'landlords',
  has = (w, id) => (several(w, id) ? 'have' : 'has');
const isLocal = f => f.local && f.owner !== US;

// Everything about one owner this month. Outside owners leave a manager who can spend the works' money on the works and
// its people, and on nothing else
function look(w, id, C, D) {
  const E = w.econ,
    p = w.parties[id],
    F = Object.values(w.firms).filter(f => f.owner === id && f.open && f.books.length > 3),
    f = F.sort((a, b) => b.plant - a.plant)[0],
    managed = !!f && !F.some(isLocal),
    T = temper(w, id),
    o = state(w, id),
    place = f?.place || (id === 'landlords' ? E.main : E.main),
    hold = 2.5 + 3 * T.careful;
  const over = F.map(f => [f, Math.max(0, f.cash - f.books.at(-1).cost * hold - promised(w, 'firm:' + f.id))]),
    saved = managed ? 0 : Math.min(E.pool.owes[id] || 0, E.pool.cash + E.pool.abroad),
    purse = managed ? 0 : Math.max(0, p.cash - (id === 'landlords' ? 1500 : 120) - promised(w, id));
  return {
    w,
    E,
    id,
    p,
    f,
    F,
    managed,
    T,
    o,
    place,
    over,
    saved,
    purse,
    spare: sum(over.map(x => x[1])) + saved + purse,
    save: Math.max(0.5, E.bank - 1.2),
    C,
    D,
    a: E.at[place],
    c: C[place],
    at: w.places[place].name,
    year: f ? (sum(f.books.slice(-12).map(b => b.profit)) * 12) / Math.min(12, f.books.length) : 0,
  };
}
export const promised = (w, who) =>
  sum(
    w.econ.sites
      .filter(s => s.payer === who)
      .map(
        s =>
          (s.work || 0) * w.econ.wage * 1.05 +
          (s.brick || 0) * w.econ.prices[s.place].brick +
          (s.other || 0) +
          (s.start || 0),
      ),
  ); // what building already begun will still cost them
// Brings their money together where it is needed. Returns how much is there
function gather(x, into, amount) {
  const { w, id, o } = x,
    me = into.startsWith('firm:') && x.over.find(([f]) => 'firm:' + f.id === into);
  let need = amount - (me ? me[1] : into === id ? x.purse : 0);
  if (x.managed || need <= 0.01) return;
  if (into !== id && x.purse > 0) need -= pay(w, id, into, Math.min(need, x.purse), 'own money put in');
  if (need > 0.01) {
    const y = draw(w, id, need);
    if (into !== id) pay(w, id, into, y, 'own money put in');
    need -= y;
  }
  for (const [f, spare] of x.over)
    if (need > 0.01 && 'firm:' + f.id !== into)
      need -= pay(w, 'firm:' + f.id, into, Math.min(need, spare), 'drawn from the works');
}
const spend = (x, to, amount, what, from) => {
  from ??= x.managed ? 'firm:' + x.f.id : x.id;
  gather(x, from, amount);
  return pay(x.w, from, to, amount, what);
};
// Who pays two shillings in the pound more than others do elsewhere puts in less here
const steep = w => Math.max(0, above(w));
const ago = (x, k) => x.w.t - (x.o.last[k] ?? -999);
const usual = (w, g) => {
  const H = w.econ.history
      .slice(-60)
      .map(h => h.world[g])
      .filter(Boolean),
    n = H.length;
  return (sum(H) + 24 * listed(w, g)) / (n + 24);
}; // what a thing has usually fetched, as anybody could tell you

// Plots anybody may build on: their own, or ours at the price we ask
const TO_LET = 'to let';
function plot(x, place, use, kits, n = 1) {
  const { w, id, E } = x,
    out = [];
  for (const q of bare(w)) {
    if (q.place !== place) continue;
    if (out.length >= n) break;
    if (
      q.building ||
      q.rough ||
      q.held ||
      q.lease ||
      !use.includes(q.use) ||
      (q.owner !== id && q.owner !== US) ||
      E.sites.some(s => s.plot === q.id)
    )
      continue;
    const price = q.owner === id ? 0 : (q.price ?? plotPrice(w, q)),
      room = k => homesOn(w, q, k) > 0;
    // To let, what pays best of what is usual by now; else the first of these that fits
    const k =
      kits === TO_LET
        ? choose(G, w, 'home', q.id, {
            fits: k => toLet().includes(k) && room(k),
            worth: k => back(w, place, k, homesOn(w, q, k), price),
          })?.id
        : kits.find(k => (k === 'barn' ? homesOn(w, q, 'terrace') : costOf(k) && room(k)));
    if (k) out.push({ q, k, homes: costOf(k) ? homesOn(w, q, k) : 0, price });
  }
  return out;
}
function buyPlot(x, { q, price }) {
  if (price) spend(x, US, price, 'a plot');
  if (q.owner !== x.id) R.sell(x.w, q.id, x.id, 'bought to build on');
}
function raise(x, P, use, more) {
  const { w, id } = x,
    payer = x.managed ? 'firm:' + x.f.id : id,
    cost = houseCost(w, P.q.place, P.k, P.homes || undefined);
  buyPlot(x, P);
  gather(x, payer, cost);
  return site(w, {
    kind: 'building',
    payer,
    place: P.q.place,
    plot: P.q.id,
    kit: P.k,
    use,
    ...row(w, P.q.id, P.k),
    ...sizeOf(P.k, P.homes || undefined),
    pace: G.kits[P.k].homes?.each ? 8 : 6,
    ...more,
  });
}

// ---- Plenty
// ----------------------------------------------------------------------------------------------------------------------
// what a return is worth to them over the savings bank, less what they think of the risk
const pays = (x, back, risk = 0) =>
  clamp((back - x.save) / 9, -2, 1.5) * (0.7 + 0.6 * x.T.grasping) - risk * (0.4 + 1.2 * x.T.careful);
function options(x) {
  const { w, E, T, f, a, c, at, year, id, managed } = x,
    L = [],
    add = (k, every, o) => {
      if (o && o.cost <= x.spare * (0.55 + 0.4 * (1 - T.careful)) && ago(x, k) >= every) {
        const been = x.o.did.filter(d => d.k === k).length;
        L.push({ k, ...o, u: o.u - (k === 'redeem' || k === 'mend' || k === 'shares' ? 0.1 : 0.35) * been });
      }
    },
    short = f && !isLand(f.way) && f.hands * (f.hours || 1) < f.can * f.work * 0.95,
    idle = a.idle || 0,
    tightHomes = c.homes && 1 - c.lived / c.homes < 0.03,
    last = f?.books.at(-1),
    r = f && recipe(w, f.way),
    good = r?.out;
  // In the business
  if (f && r.kind !== 'farm') {
    const heavy = travels(good) !== 'light' && f.away < f.cost,
      edge = f.got - f.goods1 - f.wage1,
      busy = f.plan > 0.97 && (!heavy || (f.asked || 0) > f.size * 0.9),
      growing = E.sites.some(s => s.firm === f.id);
    if (busy && edge > 0 && !growing && r.kind !== 'dig') {
      const more = r2(clamp((x.spare * 0.7) / f.plant, 0.08, 0.3)),
        cost = f.plant * more,
        ret = ((edge * f.size * more * 12) / cost - 0.09) * 100;
      add('grow', 24, {
        cost,
        u:
          pays(x, ret, 0.35) +
          0.8 * T.building +
          0.2 * T.restless -
          (short || idle < 2 ? 0.7 : 0) -
          2 * steep(w),
        why: heavy ? `it has more orders than it can fill` : `every tonne clears ${P$(edge)} and the works is full`,
        text: `built on for ${P$(cost)}, room for ${Math.round(100 * more)} per cent more`,
        do: () => {
          spend(x, 'outside', cost * 0.5, 'machines', 'firm:' + f.id);
          site(w, {
            kind: 'grow',
            firm: f.id,
            payer: 'firm:' + f.id,
            place: f.place,
            work: (cost * 0.35) / E.wage,
            brick: (cost * 0.15) / E.prices[f.place].brick,
            pace: 12,
            add: more,
            what: 'an extension',
          });
        },
      });
    }
    if (r.kind === 'works' && f.work > recipe(w, f.way).work * 1.2 && !growing) {
      const cost = f.plant * 0.22,
        off = f.work * 0.1 * f.size * f.plan,
        ret = ((off * E.wage * 12) / cost) * 100;
      add('engine', 40, {
        cost,
        u: pays(x, ret, 0.3) + 0.5 * T.restless + 0.3 * T.building - 0.9 * T.generous + (short ? 0.8 : 0),
        why: short ? 'hands could not be had' : `it saves the wages of ${few(off)}`,
        text: `put in new machines for ${P$(cost)}, and ${few(off)} fewer hands are needed`,
        do: () => {
          spend(x, 'outside', cost * 0.65, 'machines', 'firm:' + f.id);
          site(w, {
            kind: 'engine',
            firm: f.id,
            payer: 'firm:' + f.id,
            place: f.place,
            work: (cost * 0.35) / E.wage,
            pace: 10,
            what: 'new machines',
          });
        },
      });
    }
    if (busy && !f.shift && idle > f.size * f.work * 0.15 && f.got > usual(w, good) * 0.97 && edge > 0.1 * f.got)
      add('shift', 24, {
        cost: last.cost * 0.3,
        u: 0.55 + 0.9 * T.grasping - 0.7 * T.generous + 0.3 * T.restless,
        why: `${few(idle)} people in ${at} want work and ${called(good)} sells`,
        text: 'put on a second shift',
        do: () => {
          f.shift = 1.2;
          f.size = r2(f.size * f.shift);
        },
      });
    for (const [g, q] of Object.entries(f.use)) {
      const now = E.world[g],
        old = usual(w, g),
        way = x.D[E.gate][f.place].c,
        cost = Math.min(x.spare * 0.5, q * f.out * (now + 0.35 + way) * 9);
      if (q * now > 0.15 * f.got && now < old * 0.93 && f.out > 0 && cost > last.cost * 0.5)
        add('stock', 18, {
          cost,
          u: pays(x, (old / now - 1) * 100, 0.5) + 0.5 * T.grasping + 0.3 * T.restless,
          why: `it was ${Math.round(100 - (100 * now) / old)} per cent under its usual price`,
          text: `bought ${Math.round(cost / (now + 0.35 + way))} tonnes of ${called(g)} ahead`,
          do: () => {
            const n = cost / (now + 0.35 + way);
            gather(x, 'firm:' + f.id, cost);
            pay(w, 'firm:' + f.id, 'carters:' + E.gate, n * way, 'haulage');
            pay(w, 'firm:' + f.id, 'outside', n * (now + 0.35), g + ' bought ahead');
            (f.larder ??= {})[g] = (f.larder[g] || 0) + n;
          },
        });
    }
  }
  if (f && !f.carts && (f.hauled || 0) > 5) {
    const cost = f.hauled * 12 * 0.9,
      ret = ((f.hauled * 12 * 0.8 * 0.3) / cost) * 100;
    add('carts', 60, {
      cost,
      u: pays(x, ret, 0.1) + 0.4 * T.building + 0.2 * T.careful - 0.6 * T.rooted,
      why: `it paid the carters ${P$(f.hauled)} a month`,
      text: `bought horses and carts of ${several(w, id) ? 'their' : 'its'} own for ${P$(cost)}`,
      do: () => {
        spend(x, 'outside', cost, 'horses and carts', 'firm:' + f.id);
        f.carts = Math.max(1, Math.round(f.hauled / 9));
      },
    });
  }
  if (f && r.kind === 'farm') {
    const ha = f.corn || (f.size * 12) / acre(w, 'grain').tonnes,
      L = farms(w, f.place),
      each = L.length ? ha / L.length : ha,
      me = 'firm:' + f.id,
      C2 = changes(w, f.place),
      LIKE = {
        cows: 0.6 * T.building + 0.4 * T.restless + 0.3 * T.generous - 0.1,
        graze: 0.4 * T.careful + 0.2 * T.building,
        let: 0.5 * T.careful - 0.5 * T.rooted - 0.3 * T.building + (T.age > 60 ? 0.4 : 0) + (idle < 2 ? 0.3 : 0),
        orchard: 0.9 * T.building + 0.6 * T.rooted + 0.3 * T.restless - 0.6 * T.careful + 0.3,
        drain: 0.6 * T.building + 0.4 * T.rooted,
      },
      RISK = { cows: 0.3, graze: 0.15, let: 0, orchard: 0.4, drain: 0.1 },
      EVERY = { cows: 26, graze: 26, let: 26, orchard: 50, drain: 16 };
    for (const k in LIKE) {
      const q = C2.filter(q => q.k === k).sort(
        (a, b) => b.gain / b.cost - a.gain / a.cost || (a.h.id < b.h.id ? -1 : 1),
      )[0];
      if (q)
        add(k, EVERY[k], {
          cost: q.cost,
          u: (k === 'let' ? clamp(q.gain / 60, 0, 1) : pays(x, (100 * q.gain) / q.cost, RISK[k])) + LIKE[k],
          why: q.why,
          text: q.text,
          about: { building: q.h.building },
          do: () => {
            gather(x, me, q.cost);
            if (k === 'drain')
              site(w, {
                kind: 'drain',
                firm: f.id,
                payer: me,
                place: f.place,
                farm: q.h.id,
                ha: q.ha,
                work: (q.cost * 0.7) / E.wage,
                other: q.cost * 0.3,
                pace: 14,
                what: `draining at ${q.h.name}`,
              });
            else {
              spend(
                x,
                'outside',
                q.cost,
                {
                  cows: 'cows and dairy things',
                  graze: 'sheep and cattle',
                  let: 'fences',
                  orchard: 'young fruit trees',
                }[k],
                me,
              );
              q.do();
            }
          },
        });
    }
    // Another place's farms, short of money, will part with a field
    for (const g of Object.values(w.firms)) {
      if (
        !isLand(g.way) ||
        !g.open ||
        g.id === f.id ||
        !g.books.length ||
        !(g.cash < g.books.at(-1).cost * 2.6) ||
        temper(w, g.owner).rooted > 0.75
      )
        continue;
      const q = Object.values(w.fields)
        .filter(q => q.owner === g.owner && q.gone == null && q.ha > 2 && q.ha < 7)
        .sort((a, b) => b.ha - a.ha || (a.id < b.id ? -1 : 1))[0];
      if (!q) continue;
      const cost = q.ha * landRent(w) * 23;
      add('land', 30, {
        cost,
        u: pays(x, 100 / 23) + 0.9 * T.rooted + 0.6 * T.grasping,
        why: `${g.name} were short of money, and land is not often to be had`,
        text: `bought ${q.ha} hectares from ${g.name} for ${P$(cost)}`,
        do: () => {
          spend(x, 'firm:' + g.id, cost, 'farmland', me);
          q.owner = id;
          note(w, g.owner, 'sold', `sold ${q.ha} hectares to ${w.parties[id].name}`, 'they were short of money');
        },
      });
      break;
    }
    {
      const n = f.barns || 0,
        P = n < Math.ceil(ha / 250) && plot(x, f.place, ['home', 'works'], ['barn'])[0];
      if (P) {
        const cost = 380 + P.price,
          ret = ((0.025 * 250 * acre(w, 'grain').tonnes * E.world.grain) / cost) * 100;
        add('barn', 40, {
          cost,
          u: pays(x, ret, 0.05) + 0.9 * T.building + 0.3 * T.careful - 0.3 * T.restless + (E.harvest < 0.92 ? 0.4 : 0),
          why: E.harvest < 0.92 ? 'corn had stood out and spoiled in a bad harvest' : 'there was more corn than roof',
          text: `built a barn${L.length ? ` for ${L[(f.barns || 0) % L.length].name}` : ` in ${at}`}`,
          about: { plot: P.q.id },
          do: () => {
            buyPlot(x, P);
            gather(x, id, 380);
            site(w, {
              kind: 'building',
              payer: id,
              place: f.place,
              plot: P.q.id,
              kit: 'barn',
              use: 'farm',
              homes: 0,
              work: 34,
              brick: 20,
              other: 170,
              pace: 8,
              barn: f.id,
              what: 'a barn',
            });
          },
        });
      }
    }
    // Big farms can keep a thresher busy. Small ones share one, or go on hiring
    {
      const own = each > 90,
        cost = ha * (own ? 2 : 0.7),
        cut = own ? 0.06 : 0.04,
        ret = ((f.wage1 * f.size * cut * 12) / cost) * 100;
      if (cost > 60)
        add('engine', 999, {
          cost,
          u:
            pays(x, ret, 0.2) +
            0.5 * T.restless -
            0.5 * T.generous -
            0.3 * T.rooted +
            (idle < 2 ? 0.4 : 0) -
            (own ? 0 : 0.5),
          why: own
            ? idle < 2
              ? 'hands could not be had at harvest'
              : 'it saves wages at harvest'
            : 'no one of the farms is big enough to keep one busy',
          text: own
            ? `bought a steam thresher for ${P$(cost)}`
            : `went shares in a steam thresher, ${P$(cost)} between ${few(L.length)} farms`,
          do: () => {
            spend(x, 'outside', cost, 'a steam thresher', me);
            f.tool = (f.tool ?? f.work) * (1 - cut);
          },
        });
    }
  }
  // A pit's own trouble: how much coal there is. What a boring finds was settled when the hills were made, and nobody
  // knows it till they look
  if (f && r.kind === 'dig' && f.seam && !E.sites.some(s => s.firm === f.id)) {
    const left = Math.max(0, f.seam - f.dug) / Math.max(1, f.out * 12),
      cost = f.plant * 0.16;
    add('bore', 30, {
      cost,
      u:
        0.5 +
        0.5 * T.building +
        0.4 * T.restless -
        0.4 * T.careful +
        clamp((9 - left) / 6, -0.5, 1.2) -
        0.5 * x.o.did.filter(d => d.k === 'dry').length,
      why:
        left < 9
          ? `at this rate there is coal for about ${few(Math.max(1, left))} years`
          : 'the pit could pay for it and wished to know',
      text: `bored for more coal, for ${P$(cost)}`,
      do: () => {
        spend(x, 'outside', cost * 0.4, 'boring tools', 'firm:' + f.id);
        site(w, {
          kind: 'bore',
          firm: f.id,
          payer: 'firm:' + f.id,
          place: f.place,
          work: (cost * 0.6) / E.wage,
          pace: 8,
          n: (f.bored = (f.bored || 0) + 1),
          what: 'a boring for coal',
        });
      },
    });
  }
  // In their people
  if (f && r.kind !== 'farm' && f.hands > 8 && tightHomes) {
    const P = plot(x, x.place, ['home'], TO_LET)[0];
    if (P) {
      const cost = houseCost(w, x.place, P.k, P.homes) + P.price,
        ret = back(w, x.place, P.k, P.homes, P.price);
      add('tied', 10, {
        cost,
        u:
          pays(x, ret) +
          0.2 +
          0.7 * T.generous +
          0.5 * T.building +
          (short || a.turned > 0 ? 0.5 : 0) +
          (x.o.given ? 1 : 0),
        why: `there was nowhere in ${at} for more hands to live`,
        text: `built ${P.homes > 1 ? `${few(P.homes)} houses` : 'a house'} in ${at} for ${several(w, id) ? 'their' : 'its'} own hands`,
        about: { plot: P.q.id },
        do: () => {
          raise(x, P, 'home', { what: P.homes > 1 ? `a row of ${P.homes} houses for hands` : 'a house for hands' });
          delete x.o.given;
        },
      });
    }
  }
  if (f && r.kind !== 'farm' && f.hands > 5 && !f.fair && year > 0.09 * f.plant)
    add('pay', 48, {
      cost: last.wages * f.out * 0.5,
      u: 2 * T.generous - 0.9 * T.grasping + (short ? 0.8 : 0) + 0.1,
      why: short ? 'hands were hard to keep' : `the works cleared ${P$(year)} in a year`,
      text: 'raised wages by a shilling in the pound',
      do: () => {
        f.fair = 1.05;
        f.pay = Math.max(f.pay, 1.05);
      },
    });
  if (f && r.kind !== 'farm' && f.hands > 10 && !f.halfday && year > 0.1 * f.plant)
    add('halfday', 60, {
      cost: last.wages * f.out * 0.4,
      u: 2.1 * T.generous + 0.3 * T.rooted - 1.1 * T.grasping - 0.3,
      why: `the works could stand it, having cleared ${P$(year)}`,
      text: 'gave the hands Saturday afternoons',
      do: () => {
        f.halfday = true;
        f.work *= 1.03;
        if (f.work0) f.work0 *= 1.03;
      },
    });
  if (
    !managed &&
    id !== 'landlords' &&
    !R.buildingsIn(w, x.place).some(b => b.name === 'Reading room') &&
    !E.sites.some(s => s.name === 'Reading room' && s.place === x.place)
  ) {
    const P = plot(x, x.place, ['home', 'shop'], ['cottage'])[0];
    if (P) {
      const cost = houseCost(w, x.place, 'cottage') * 1.3 + P.price;
      add('room', 90, {
        cost,
        u: 2.1 * T.generous + 0.6 * T.rooted - 0.9 * T.grasping - 0.4 + (x.spare > cost * 8 ? 0.3 : 0),
        why: `there was nowhere in ${at} to sit but the inn`,
        text: `built a reading room in ${at}`,
        about: { plot: P.q.id },
        do: () => raise(x, { ...P, k: 'cottage' }, 'civic', { homes: 0, name: 'Reading room', what: 'a reading room' }),
      });
    }
  }
  if (managed) return L;
  // In property
  if (id !== 'landlords')
    for (const p of [x.place, ...Object.keys(w.places).filter(q => q !== x.place)]) {
      const q = x.C[p];
      if (1 - q.lived / Math.max(1, q.homes) > 0.025 || E.at[p].work < 0.9) continue;
      const P = plot(x, p, ['home'], TO_LET)[0];
      if (!P) continue;
      const cost = houseCost(w, p, P.k, P.homes) + P.price,
        ret = back(w, p, P.k, P.homes, P.price);
      add('let', 20, {
        cost,
        u: pays(x, ret, 0.1) + 0.8 * T.building + 0.3 * T.careful + (p === x.place ? 0.2 * T.rooted : -0.5 * T.rooted),
        why: `every house in ${w.places[p].name} was let`,
        text: `built ${P.homes > 1 ? `${few(P.homes)} houses` : 'a house'} to let in ${w.places[p].name}`,
        about: { place: p, plot: P.q.id },
        do: () => raise(x, P, 'home', { what: P.homes > 1 ? `a row of ${P.homes} houses` : 'a house' }),
      });
      break;
    }
  for (const p in w.places)
    if (E.at[p].shopShort > 4) {
      const P = plot(x, p, ['shop'], ['shop'])[0];
      if (!P) continue;
      const cost = houseCost(w, p, 'shop') + P.price,
        ret = back(w, p, 'shop', 1, P.price);
      add('shop', 30, {
        cost,
        u: pays(x, ret, 0.2) + 0.5 * T.building + 0.4 * T.restless,
        why: `${w.places[p].name} had more custom than its shops could serve`,
        text: `built a shop in ${w.places[p].name}`,
        about: { place: p, plot: P.q.id },
        do: () => raise(x, P, 'shop', { what: 'a shop' }),
      });
      break;
    }
  for (const s of E.forSale || []) {
    if (s.from === id) continue;
    const b = s.building && w.buildings[s.building],
      y = b ? letIn(b) * E.rent[b.place] * 12 * 0.87 : landRent(w) * w.fields[s.field].ha;
    add('buy', 8, {
      cost: s.price,
      u: pays(x, (100 * y) / s.price, 0.15) + 0.5 * T.grasping + (s.field ? 0.6 * T.rooted : 0.3 * T.building),
      why: `${nameOf(w, s.from)} had to sell`,
      text: `bought ${b ? `${few(b.homes)} house${b.homes > 1 ? 's' : ''} in ${w.places[b.place].name}` : `${w.fields[s.field].ha} hectares`} from ${nameOf(w, s.from)} for ${P$(s.price)}`,
      about: b ? { building: b.id } : {},
      do: () => sold(w, s, id, x),
    });
  }
  if (id !== 'landlords' && !x.o.last.villa && w.parties[id].kind !== 'farm' && T.age < 68) {
    const P = plot(x, E.main, ['home'], ['villa'])[0];
    if (P) {
      const cost = houseCost(w, E.main, 'villa') * 1.5 + P.price;
      if (x.spare > cost * 1.9)
        add('villa', 999, {
          cost,
          u:
            0.9 * T.restless +
            0.7 * T.building +
            0.6 * T.grasping -
            0.6 * T.careful -
            0.3 * T.generous +
            0.3 * log2(x.spare / cost),
          why: 'there was money to do it, and people notice a house',
          text: `built a villa in ${w.places[E.main].name} to live in`,
          about: { place: E.main, plot: P.q.id },
          do: () => {
            spend(x, 'outside', cost * 0.22, 'fittings for a villa');
            raise(x, P, 'home', { own: true, what: 'a villa' });
          },
        });
    }
  }
  // In others
  for (const g of Object.values(w.firms))
    if (g.open && g.seeking && g.owner !== id && g.owner !== US && w.t - g.seeking < 15) {
      const cost = Math.min(x.spare * 0.5, g.plant * 0.3),
        y = (sum(g.books.slice(-36).map(b => b.profit)) * 12) / Math.max(1, Math.min(36, g.books.length)),
        share = r2(clamp(cost / (cost + 0.35 * g.plant), 0.05, 0.45));
      if (cost > 80)
        add('partner', 24, {
          cost,
          u: pays(x, (100 * y * share) / cost, 0.5) + 0.6 * T.restless + 0.5 * T.rooted + 0.3 * T.generous,
          why: `${g.name} was short of money and ${y > 0 ? 'has usually paid' : 'could be had cheap'}`,
          text: `took a ${Math.round(100 * share)} per cent share in ${g.name} for ${P$(cost)}`,
          about: { firm: g.id },
          do: () => {
            spend(x, 'firm:' + g.id, cost, 'a share in the works');
            (g.partners ??= {})[id] = Math.min(0.45, (g.partners[id] || 0) + share);
            delete g.seeking;
          },
        });
    }
  for (const g of Object.values(w.firms))
    if (g.open && g.refused && w.t - g.refused < 12 && g.owner !== id && g.owner !== US) {
      const cost = Math.min(x.spare * 0.4, g.books.at(-1).cost * 3),
        rate = r2(E.bank + 2.5);
      if (cost > 60)
        add('neighbour', 24, {
          cost,
          u: pays(x, rate, 0.4) + 0.9 * T.generous + 0.4 * T.rooted + 0.3 * T.grasping - 0.2,
          why: 'the savings bank would not',
          text: `lent ${g.name} ${P$(cost)} at ${rate.toFixed(1)} per cent`,
          about: { firm: g.id },
          do: () => {
            gather(x, id, cost);
            lend(w, id, 'firm:' + g.id, cost, rate, 60, 'a loan');
            delete g.refused;
          },
        });
    }
  for (const g of Object.values(w.firms))
    if (
      !g.open &&
      g.closed != null &&
      (g.look || 0) >= 5 &&
      id !== 'landlords' &&
      !E.sites.some(s => s.firm === g.id) &&
      g.owner !== US &&
      g.building &&
      w.buildings[g.building].gone == null
    ) {
      const need = startMoney(w, g),
        cost = need + (g.owner === id ? 0 : shutPrice(g)),
        ret = (promise(w, x.D, g.way, g.place, g.work, g.size) + 0.0) * 100;
      add('reopen', 30, {
        cost,
        u: pays(x, ret, 0.7) + 0.8 * T.restless + 0.5 * T.building + (g.place === x.place ? 0.5 * T.rooted : 0),
        why: `${cap(called(recipe(w, g.way).out))} pays again`,
        text: `bought ${g.name}, which had stood shut, and opened it again`,
        about: { firm: g.id },
        do: () => {
          gather(x, id, cost);
          begin(w, g, id, need);
          (x.o.started ??= []).push(g.id);
        },
      });
    }
  {
    const t = id !== 'landlords' && trade(x);
    if (t) add('found', 48, t);
  }
  {
    const l = E.loans
      .filter(l => (l.to === id || x.F.some(f => 'firm:' + f.id === l.to)) && l.rate > x.save + 0.8 && l.from !== US)
      .sort((a, b) => b.rate - a.rate)[0];
    if (l) {
      const cost = Math.min(l.left, x.spare * 0.8);
      add('redeem', 12, {
        cost,
        u: pays(x, l.rate) + 0.7 * T.careful + 0.5,
        why: `it cost ${l.rate.toFixed(1)} per cent, and savings earn ${x.save.toFixed(1)}`,
        text: `paid off ${cost > l.left - 1 ? 'a loan' : `${P$(cost)} of a loan`}`,
        quiet: true,
        do: () => {
          gather(x, l.to, cost);
          repayLoan(w, l, cost);
        },
      });
    }
  }
  {
    const cost = x.spare * 0.4;
    if (cost > 250)
      add('shares', 14, {
        cost,
        u:
          clamp((5 - x.save) / 3, 0, 1) * (0.6 + 0.9 * T.grasping + 0.4 * T.restless) +
          0.3 * T.careful -
          0.8 * T.rooted +
          (E.slump.now > 0.04 ? -0.4 : 0),
        why: `the savings bank pays only ${x.save.toFixed(1)} per cent`,
        text: `put ${P$(cost)} into shares Outside`,
        quiet: true,
        do: () => {
          x.o.shares += spend(x, 'outside', cost, 'shares bought Outside');
        },
      });
  }
  // On themselves
  if (id !== 'landlords') {
    const cost = clamp(x.spare * 0.08, 25, 400);
    if (cost > 40)
      add('trip', 26, {
        cost,
        u:
          1.7 * T.restless -
          0.7 * T.careful -
          0.4 * T.grasping +
          (T.age > 58 ? 0.15 : 0) +
          0.2 * log2(Math.max(1, x.spare / 800)),
        why: 'there was money, and nothing at home that needed it',
        text: `spent ${P$(cost)} on a journey`,
        quiet: true,
        do: () => spend(x, 'outside', cost, 'a journey'),
      });
  }
  {
    const b = R.buildingsIn(w, x.place).find(b => b.kit === 'church'),
      cost = 90 + 0.01 * x.spare;
    if (b && !b.state.window)
      add('window', 999, {
        cost,
        u:
          1.1 * T.rooted +
          0.8 * T.generous -
          0.7 * T.grasping +
          (T.age > 60 ? 0.4 : -0.2) -
          0.3 * R.buildingsIn(w).filter(q => q.state.window > R.date(w).year - 5).length,
        why: T.age > 60 ? `at ${T.age} there was the wish to leave something behind` : 'the old one let the rain in',
        text: `gave a window to the church in ${at}`,
        about: { building: b.id },
        do: () => {
          spend(x, 'outside', cost * 0.6, 'coloured glass');
          spend(x, 'home:' + x.place, cost * 0.4, 'a church window');
          R.alter(w, b.id, { window: R.date(w).year }, 'a new window');
        },
      });
  }
  if (id === 'landlords') {
    const b = R.buildingsIn(w).filter(b => b.owner === id && b.people && (b.state.vac || b.state.ruin)),
      n = Math.min(b.length, 12),
      cost = sum(
        b
          .slice(0, n)
          .map(
            b =>
              houseCost(w, b.place, costOf(b.kit) ? b.kit : 'cottage', b.homes || undefined) *
              (b.state.ruin ? 0.2 : 0.08),
          ),
      );
    if (n > 3)
      add('mend', 16, {
        cost,
        u: 0.5 + 0.9 * T.building + 0.6 * T.generous - 0.7 * T.grasping + 0.06 * n,
        why: 'tenants had begun to look elsewhere',
        text: `put ${few(n)} neglected houses right for ${P$(cost)}`,
        do: () => {
          for (const y of b.slice(0, n)) {
            const h = sizeOf(costOf(y.kit) ? y.kit : 'cottage', y.homes || undefined),
              k = y.state.ruin ? 0.2 : 0.08;
            site(w, {
              kind: 'mend',
              payer: id,
              place: y.place,
              building: y.id,
              work: h.work * k,
              brick: h.brick * k,
              other: h.other * k,
              pace: 4,
              what: 'an old house',
            });
          }
          gather(x, id, cost);
        },
      });
  }
  return L;
}
const YARD = { cartwright: "cartwright's yard", slaughterhouse: 'slaughterhouse' };
export const startMoney = (w, f) =>
  f.size *
    (f.work * w.econ.wage +
      (f.other || 0) +
      sum(Object.entries(f.use).map(([g, q]) => q * w.econ.prices[f.place][g]))) *
    2.5 +
  f.plant * 0.02;
// A son, a nephew or a foreman set up in a trade that ought to pay here and that nobody follows yet. It may not pay:
// the sum is done at today's prices
function trade(x) {
  const { w, E, T, id } = x;
  if (x.spare < 600 || T.restless + T.building + T.generous < 1.1) return null;
  const credit = T.careful < 0.6 && !x.o.owes ? Math.min(x.spare * 0.8, free(w) * 0.3, 2500) : 0,
    been = new Set(Object.values(w.firms).map(f => recipe(w, f.way).out)),
    // What somebody here does very well by already, whoever it is (talk() in index.mjs): a foreman leaves, and takes
    // the trade with him. One works at a time
    told = way => (E.talk?.[way] ?? 0) > 2 && !E.sites.some(s => s.firm && w.firms[s.firm]?.way === way);
  let best = null;
  for (const way of allWorks()) {
    const r = recipe(w, way),
      rival = been.has(r.out);
    if ((rival && !told(way)) || (r.usual || 99) > (rival ? 120 : 60) || !offered(w, way, id)) continue;
    for (const p of new Set([x.place, E.main])) {
      if (Object.keys(r.use).some(g => travels(g) === 'local')) continue;
      // A shed, as most begin
      const y = promise(w, x.D, way, p, undefined, 12 / r.work);
      if (y < 0.1) continue;
      const s = suited(w, way, p),
        size = r2(
          Math.min(
            (rival ? 30 : 16) / s.work,
            (x.spare * 0.6 + credit) /
              (r.plant * 1.05 +
                2.5 * (s.work * E.wage + s.other + sum(Object.entries(s.use).map(([g, q]) => q * E.prices[p][g])))),
          ),
        ),
        hands = size * s.work;
      if (hands < 5) continue;
      const v = y * 100 + (p === x.place ? 4 * T.rooted : 0) + 12 * unit(w, 'trade', id, way);
      /* what they or their sons know something about */ if (!best || v > best.v)
        best = { v, y, way, p, s, r, size, hands, rival };
    }
  }
  if (!best) return null;
  const { way, p, s, r, size, hands, y, rival } = best,
    kit = kitOf(way, hands),
    P = plot(x, p, ['works', 'home', 'shop'], [kit])[0];
  if (!P) return null;
  const big = scale(w, way, size),
    plant = r.plant * big.plant * size,
    start =
      size * (s.work * E.wage + s.other + sum(Object.entries(s.use).map(([g, q]) => q * E.prices[p][g]))) * 2.5 +
      plant * 0.02,
    all = plant + start + P.price,
    loan = Math.max(0, all - x.spare * 0.6),
    cost = all - loan,
    who = T.age > 50 ? 'a son' : 'a brother',
    name = `${x.p.name.replace(/ farms$/, '')} ${called(way)}`;
  return {
    cost,
    u: pays(x, y * 100, 0.7) + 0.7 * T.restless + 0.4 * T.generous + 0.3 * T.building - 0.3 - 2 * steep(w),
    why: rival
      ? `others here did very well by ${called(r.out)}`
      : `nobody here made ${called(r.out)}, and it was all brought in`,
    text: `set up ${who} in ${w.places[p].name} with ${A(YARD[way] || way)}, ${few(hands)} hands${loan > 1 ? `, borrowing ${P$(loan)} of it` : ''}`,
    about: { place: p, plot: P.q.id },
    do: () => {
      let fid = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      while (w.firms[fid]) fid += '-2';
      if (loan > 1) {
        lend(w, 'pool', id, loan, r2(E.bank + 1.2), 96, 'a loan');
        x.purse += loan;
        x.o.owes = w.t;
      }
      buyPlot(x, P);
      gather(x, id, plant + start);
      w.firms[fid] = {
        id: fid,
        name,
        owner: id,
        way,
        place: p,
        building: null,
        cash: 0,
        size,
        hands: 0,
        out: 0,
        books: [],
        open: false,
        local: true,
        use: s.use,
        other: s.other,
        work: s.work * big.work,
        work0: s.work * big.work,
        plan: 0.5,
        pay: 1,
        stock: {},
        got: 0,
        cost: 0,
        debt: 0,
        plant,
        lean: 0,
        dug: 0,
        since: 0,
        built: null,
        m: { sales: 0, sold: 0, goods: 0, wages: 0, upkeep: 0, rates: 0, interest: 0, hands: 0 },
      };
      site(w, {
        kind: 'building',
        payer: id,
        place: p,
        plot: P.q.id,
        kit,
        use: 'works',
        firm: fid,
        start,
        homes: 0,
        work: (plant * 0.35) / E.wage,
        brick: (plant * 0.15) / E.prices[p].brick,
        other: plant * 0.5,
        pace: 8,
        what: A(way),
      });
      (x.o.started ??= []).push(fid);
    },
  };
}
function sold(w, s, to, x) {
  gather(x, to, s.price);
  pay(w, to, s.purse, s.price, s.field ? 'farmland' : 'houses');
  if (s.field) w.fields[s.field].owner = to;
  else R.sell(w, w.buildings[s.building].plot, to, 'sold by an owner short of money');
  w.econ.forSale = w.econ.forSale.filter(q => q !== s);
  note(
    w,
    s.from,
    'sold',
    `sold ${s.field ? `${w.fields[s.field].ha} hectares` : 'houses'} to ${nameOf(w, to)} for ${P$(s.price)}`,
    'the works needed money',
  );
}
const note = (w, id, k, text, why) => {
  if (w.parties[id] && id !== US && id !== 'outside') {
    const o = state(w, id);
    o.did.push({ t: w.t, k, text, why });
    o.last[k] = w.t;
  }
};

// ---- Want
// ------------------------------------------------------------------------------------------------------------------------
// Called by decide() when a works loses money and its cash is running down, before wages are cut or anybody is put off.
// Returns true if they found something else to do
export function pinched(w, f, costs) {
  const E = w.econ,
    t = w.t,
    id = f.owner;
  if (!w.parties[id] || id === US || id === 'outside' || (f.pinch ?? -99) > t - 4) return false;
  const T = temper(w, id),
    about = { firm: f.id, place: f.place, who: id },
    last = f.books.at(-1),
    r = recipe(w, f.way),
    lost = `It lost ${P$(-last.profit)} last month`;
  const tell = (k, text, past, why) => {
    f.pinch = t;
    note(w, id, k, f.id === id ? past : `${past} (${f.name})`, why);
    news(w, `${f.name} ${text}. ${lost}`, about);
    return true;
  };
  const o = state(w, id),
    S = E.slump.now;
  if (o.shares > 60) {
    const x = o.shares * (1 - 1.8 * S),
      bad = S > 0.04;
    o.shares = 0;
    pay(w, 'outside', 'firm:' + f.id, x, 'shares sold Outside');
    return tell(
      'sells',
      `has been given ${P$(x)} from the sale of shares`,
      `sold the shares for ${P$(x)}${bad ? ', at a bad time' : ''}`,
      'the works needed money',
    );
  }
  const heap = f.stock[r.out] || 0;
  if (
    travels(r.out) !== 'light' &&
    heap > 3 &&
    heap > 1.4 * (last.sold || 0.1) &&
    heap * f.got > costs * 0.3 &&
    !f.dump
  ) {
    f.dump = t;
    return tell(
      'dump',
      `is selling ${Math.round(heap)} tonnes of ${called(r.out)} for whatever it will fetch`,
      `sold off ${Math.round(heap)} tonnes of ${called(r.out)} for what it would fetch`,
      'the yard was full and the purse was not',
    );
  }
  if (!f.hours && f.plan < 0.9 && r.kind !== 'farm' && f.hands > 4 && T.generous + T.rooted > 0.85) {
    f.hours = 0.8;
    return tell(
      'hours',
      'has gone on to four days a week, so that nobody need be put off',
      'went on to four days a week and put nobody off',
      'orders were short',
    );
  }
  const purse = 'firm:' + f.id,
    B = R.buildingsIn(w)
      .filter(b => b.owner === id && b.homes && b.people && !b.own && !(E.forSale || []).some(s => s.building === b.id))
      .sort((a, b) => b.homes - a.homes);
  if (B.length && !(E.forSale || []).some(s => s.from === id)) {
    const b = B[0],
      price = Math.round(b.homes * E.rent[b.place] * 12 * 0.87 * 14);
    (E.forSale ??= []).push({ building: b.id, from: id, price, purse, t });
    const what = b.homes > 1 ? `${few(b.homes)} houses` : 'a house';
    return tell(
      'offers',
      `has put ${what} in ${w.places[b.place].name} up for sale at ${P$(price)}`,
      `put ${what} in ${w.places[b.place].name} up for sale`,
      'it needed money',
    );
  }
  if (r.kind === 'farm' && !(E.forSale || []).some(s => s.from === id)) {
    const q = Object.values(w.fields)
      .filter(q => q.owner === id && q.gone == null)
      .sort((a, b) => b.ha - a.ha)[0];
    if (q) {
      const price = Math.round(q.ha * landRent(w) * 20);
      (E.forSale ??= []).push({ field: q.id, from: id, price, purse, t });
      return tell(
        'offers',
        `have put ${q.ha} hectares up for sale at ${P$(price)}`,
        `put ${q.ha} hectares up for sale`,
        'they needed money',
      );
    }
  }
  if (isLocal(f) && !f.seeking && T.grasping < 0.75) {
    f.seeking = t;
    return tell(
      'seeks',
      'is looking for a partner with money',
      'looked for a partner with money',
      'its own was running out',
    );
  }
  return false;
}

// ---- A works standing shut
// ------------------------------------------------------------------------------------------------------
// Machines nobody uses get cheaper, and there are people about who know how to work them. A foreman who can find
// backers may try with half of it, once a tonne would clear something at a foreman's wages. A buyer from Outside may
// want the building for another trade that pays better. Neither comes unless the sum comes out, and the sum is done at
// the prices of the day, so it may not last
const SURNAMES = [
    'Hobday',
    'Rudge',
    'Tranter',
    'Whitlock',
    'Eames',
    'Purcell',
    'Garrity',
    'Tennant',
    'Moxon',
    'Sleath',
  ],
  sells = (w, f, D) => {
    const g = recipe(w, f.way).out,
      k = travels(g),
      out = k === 'local' ? 0 : w.econ.world[g] - 0.35 - D[f.place][w.econ.gate].c,
      room =
        (w.econ.need[g] || 0) -
        sum(
          Object.values(w.firms)
            .filter(o => o.open && recipe(w, o.way).out === g)
            .map(o => o.out),
        );
    return k !== 'light' && room > f.size * 0.3 ? out + 0.6 * (w.econ.prices[f.place][g] - out) : out;
  };
function shutWorks(w, C, D) {
  const E = w.econ,
    t = w.t;
  for (const f of Object.values(w.firms)) {
    const b = f.building && w.buildings[f.building];
    if (f.open || f.closed == null || !b || b.gone != null || f.owner === US || E.sites.some(s => s.firm === f.id))
      continue;
    const age = t - f.closed;
    f.rust = r2(clamp(1 - age / 60, 0.35, 1));
    if (age < 5) continue;
    // A foreman, on half the machines
    const goods = sum(Object.entries(f.use).map(([g, q]) => q * E.prices[f.place][g])),
      cost = goods + (f.other || 0) * 0.7 + f.work * E.wage * 0.92,
      gets = sells(w, f, D),
      clears = gets - cost,
      size = f.size * 0.5,
      fixed = (f.plant * 0.5 * 0.083) / 12,
      left = clears * size - fixed;
    f.hope = left > 0.04 * gets * size ? (f.hope || 0) + 1 : 0;
    if (f.hope >= 4 && (f.tried ?? -99) < t - 18 && (E.at[f.place].idle > 3 || E.at[f.place].open < 2)) {
      f.tried = t;
      const price = Math.round(shutPrice(f) * 0.5),
        need = size * cost * 2.5 + price,
        a = E.at[f.place],
        own = Math.min(need * 0.3, a.cash * 0.04),
        more = Math.min(need * 0.45, free(w) * 0.4),
        rich = Object.keys(w.parties)
          .filter(
            id => ['person', 'company', 'farm'].includes(w.parties[id].kind) && id !== f.owner && id !== 'landlords',
          )
          .map(id => ({
            id,
            T: temper(w, id),
            money: w.parties[id].cash + Math.min(E.pool.owes[id] || 0, E.pool.cash + E.pool.abroad),
          }))
          .filter(q => q.money > need * 0.5 && q.T.restless + q.T.rooted + q.T.generous > 1.35)
          .sort((p, q) => q.T.restless + q.T.rooted + q.T.generous - p.T.restless - p.T.rooted - p.T.generous)[0],
        back = rich ? Math.min(need - own - more, rich.money * 0.5) : 0,
        free1 = SURNAMES.filter(n => !w.parties[n.toLowerCase()]),
        name = (free1.length ? free1 : SURNAMES)[
          Math.floor(unit(w, 'foreman', f.id, t) * (free1.length || SURNAMES.length))
        ],
        where = { firm: f.id, place: f.place, building: b.id };
      if (own + more + back < need * 0.97) {
        news(
          w,
          `${name}, who was a foreman at ${f.name}, has been trying to raise ${P$(need)} to open it again, and could not`,
          where,
        );
        continue;
      }
      let id = name.toLowerCase();
      while (w.parties[id]) id += '-2';
      R.addParty(w, { id, name, kind: 'person' });
      pay(w, 'home:' + f.place, id, own, 'savings put into a works');
      lend(w, 'pool', id, more, r2(E.bank + 1.5), 84, 'a loan');
      if (back > 0) {
        if (w.parties[rich.id].cash < back) draw(w, rich.id, back - w.parties[rich.id].cash);
        pay(w, rich.id, id, back, 'a share in the works');
        note(
          w,
          rich.id,
          'partner',
          `backed ${name}, a foreman, to open ${f.name} again, with ${P$(back)}`,
          'the machines were cheap and the man knew them',
        );
      }
      const was = f.name;
      f.size = r2(size);
      f.plant *= 0.5;
      f.name = `${name}'s ${w.parties[f.owner]?.name === was || !f.name ? (recipe(w, f.way).kind === 'dig' ? 'pit' : called(f.way)) : was}`;
      begin(w, f, id, w.parties[id].cash - shutPrice(f) - 1);
      f.pay = 0.92;
      f.plan = 0.8;
      if (back > 0) f.partners = { [rich.id]: r2(clamp(back / need, 0.1, 0.45)) };
      note(
        w,
        id,
        'began',
        `opened ${was} again with ${few(Math.round(size * f.work))} hands`,
        'the machines were cheap and trade had mended',
      );
      news(
        w,
        `${name}, once a foreman there, has opened ${was} again with half the machines${back > 0 ? ` and ${w.parties[rich.id].name}'s backing` : ''}`,
        { ...where, who: id },
      );
      continue;
    }
    // Another use for the building. The better the prospect, the sooner somebody hears of it
    {
      const been = new Set(
        Object.values(w.firms)
          .filter(o => o.open)
          .map(o => recipe(w, o.way).out),
      );
      let best = null;
      for (const way of allWorks()) {
        const r = recipe(w, way);
        if (
          way === f.way ||
          been.has(r.out) ||
          kitOf(way) !== b.kit ||
          !offered(w, way, f.id) ||
          Object.keys(r.use).some(g => travels(g) === 'local')
        )
          continue;
        const y = promise(w, D, way, f.place);
        if (y > 0.125 && (!best || y > best.y)) best = { way, y, r };
      }
      f.draw = r2(Math.max(0, (f.draw || 0) + (best ? best.y - 0.115 : -0.03)));
      if (best && f.draw > 0.95 && age > 8) {
        const s = suited(w, best.way, f.place),
          plant = f.plant * 0.6,
          size = r2(plant / best.r.plant),
          cost = plant * 0.45,
          hands = Math.round(size * s.work);
        if (hands < 4 || hands > (E.at[f.place].idle || 0) + 40) {
          f.draw = 0.6;
          continue;
        }
        const was = f.name,
          need =
            size *
            (s.work * E.wage + s.other + sum(Object.entries(s.use).map(([g, q]) => q * E.prices[f.place][g]))) *
            2.5;
        pay(w, 'outside', f.owner, shutPrice(f), 'a works');
        f.owner = 'outside';
        R.sell(w, b.plot, 'outside', 'bought to be put to another use');
        Object.assign(f, {
          way: best.way,
          use: s.use,
          other: s.other,
          work: s.work,
          work0: s.work,
          size,
          plant,
          stock: {},
          asked: null,
          name: `${w.places[f.place].name} ${called(best.way)}`,
          local: false,
        });
        delete f.seam;
        f.owner = 'outside';
        site(w, {
          kind: 'refit',
          firm: f.id,
          payer: 'outside',
          place: f.place,
          work: (cost * 0.3) / E.wage,
          brick: (cost * 0.1) / E.prices[f.place].brick,
          other: cost * 0.6,
          pace: Math.max(8, (cost * 0.3) / E.wage / 10),
          need,
          what: `a ${called(best.way)} in the old ${was} works`,
        });
        news(
          w,
          `Somebody Outside has bought ${was}, which had stood shut for ${age < 12 ? `${few(age)} months` : age < 18 ? 'a year' : `${few(Math.round(age / 12))} years`}, and is making ${A(best.way)} of it`,
          { firm: f.id, place: f.place, building: b.id },
        );
      }
    }
  }
}

// ---- The month
// -------------------------------------------------------------------------------------------------------------------
export function fortunes(w, C, D) {
  const E = w.econ,
    t = w.t,
    hauled = {};
  for (const k in E.flows)
    if (k.startsWith('firm:') && k.endsWith('>haulage') && k.includes('>carters:')) {
      const id = k.slice(5, k.indexOf('>'));
      hauled[id] = (hauled[id] || 0) + E.flows[k];
    }
  for (const f of Object.values(w.firms)) {
    // what goes on by itself once it has been decided
    if (!f.open) continue;
    const h = hauled[f.id] || 0;
    if (!f.carts) f.hauled = f.hauled == null ? h : f.hauled + (h - f.hauled) * 0.1;
    const last = f.books.at(-1);
    if (!last) continue;
    if (f.shift && (last.profit < 0 || f.hands < f.can * f.work * 0.8) && (f.late1 = (f.late1 || 0) + 1) > 3) {
      f.size = r2(f.size / f.shift);
      delete f.shift;
      delete f.late1;
      note(w, f.owner, 'shift0', 'took off the second shift', 'it no longer paid');
      news(
        w,
        `${f.name} has taken off its second shift. ${last.profit < 0 ? 'It no longer pays' : 'The hands could not be had'}`,
        { firm: f.id, place: f.place },
      );
    } else if (f.shift && last.profit > 0) f.late1 = 0;
    if (f.fair && f.lean > 5) {
      delete f.fair;
      note(w, f.owner, 'pay0', 'went back to the ordinary wage', 'it was losing money');
      news(w, `${f.name} has gone back to the ordinary wage. It has lost money for ${f.lean} months`, {
        firm: f.id,
        place: f.place,
      });
    }
    if (f.hours && f.lean === 0 && f.cash > last.cost * 1.8) {
      delete f.hours;
      note(w, f.owner, 'hours0', 'went back to six days', 'it was paying again');
      news(w, `${f.name} is working six days again`, { firm: f.id, place: f.place });
    }
    if (f.dump && f.dump < t) delete f.dump;
  }
  for (const s of E.forSale || [])
    if (t - s.t > 5) {
      // nobody here wanted it, so it goes to somebody Outside for less, or not at all
      const gone = s.building
        ? w.buildings[s.building].gone != null || w.buildings[s.building].owner !== s.from
        : w.fields[s.field].gone != null || w.fields[s.field].owner !== s.from;
      E.forSale = E.forSale.filter(q => q !== s);
      if (gone) continue;
      const f = Object.values(w.firms).find(f => f.owner === s.from && f.open);
      if (!f || f.books.at(-1).profit > 0) {
        note(w, s.from, 'kept', 'kept them after all', 'things had picked up');
        continue;
      }
      if (s.building) {
        const x = pay(w, 'outside', s.purse, s.price * 0.75, 'houses');
        R.sell(w, w.buildings[s.building].plot, 'outside', 'sold by an owner short of money');
        note(w, s.from, 'sold', `sold them to a buyer Outside for ${P$(x)}`, 'nobody here would have them');
        news(
          w,
          `${nameOf(w, s.from)} ${has(w, s.from)} sold houses in ${w.places[w.buildings[s.building].place].name} to a buyer Outside for ${P$(x)}`,
          { building: s.building, who: s.from },
        );
      }
    }
  // After a bad harvest the tenant on the worst land in the region may give up
  if (R.date(w).month === 9 && E.harvest < 0.9) {
    const worst = Object.values(w.firms)
      .filter(f => f.open && isLand(f.way) && w.parties[f.owner] && f.owner !== US && (f.lostAt ?? -99) < t - 48)
      .map(f => ({ f, q: poorest(w, f.place) }))
      .filter(x => x.q && x.q.y * E.harvest < 2.4)
      .sort((a, b) => a.q.y - a.q.share - b.q.y + b.q.share)[0];
    if (worst) {
      const { f, q } = worst,
        h = q.h;
      f.lostAt = t;
      turn(w, h, q.k, 'let', q.ha);
      E.at[f.place].drift -= 5;
      note(w, f.owner, 'tenant', `lost the tenant of ${h.name}`, 'the harvest had failed on poor land');
      news(
        w,
        `The tenant of ${h.name} has given it up after a poor harvest. ${Math.round(q.ha)} hectares of it are let for grass, and a neighbour has the rest`,
        { firm: f.id, place: f.place, building: h.building, who: f.owner },
      );
    }
  }
  shutWorks(w, C, D);
  const chance =
    (E.forSale || []).length > 0 ||
    Object.values(w.firms).some(
      f =>
        f.owner !== US &&
        (f.open ? (f.seeking && t - f.seeking < 15) || (f.refused && t - f.refused < 12) : (f.look || 0) >= 5),
    ); // word gets about, and people think again
  for (const id of Object.keys(w.parties)) {
    const p = w.parties[id];
    if (['administration', 'outside', 'town'].includes(p.kind)) continue;
    const o = state(w, id);
    if (o.shares > 0) {
      pay(w, 'outside', id, (o.shares * (0.05 - 0.25 * E.slump.now)) / 12, 'dividends');
      if (E.slump.now > 0.12 && !o.fell) {
        o.fell = t;
        note(
          w,
          id,
          'fell',
          `saw ${P$(o.shares * 1.8 * E.slump.now)} go off the price of ${several(w, id) ? 'their' : 'the'} shares`,
          'trade was bad Outside',
        );
      }
      if (E.slump.now < 0.02) o.fell = 0;
    }
    for (const s of E.sites)
      if (s.payer === id && s.work > 0) {
        const bill = Math.min(s.work, s.pace) * E.wage * 1.05 + (s.other || 0) * 0.2 + 40;
        if (p.cash < bill) draw(w, id, bill - p.cash);
      }
    for (const fid of o.started || []) {
      const f = w.firms[fid];
      if (f?.closed != null && !f.open && !f.told) {
        f.told = t;
        note(w, id, 'lost', `lost ${f.name}, which shut`, 'it did not pay');
      }
      if (f?.open) delete f.told;
    }
    threat(w, id, o);
    if (t < o.next && !(chance && t - (o.acted ?? -9) > 4 && t % 3 === 0)) continue;
    const x = look(w, id, C, D);
    if (x.f && x.f.lean > 2 && x.f.cash < x.f.books.at(-1).cost * 3) {
      o.next = t + 3;
      continue;
    }
    if (x.spare < 60) {
      o.next = t + 4;
      o.nothing = t;
      continue;
    }
    const L = options(x).sort((a, b) => b.u - a.u || (a.k < b.k ? -1 : 1)),
      best = L[0];
    o.thought = L.slice(0, 3).map(l => [l.k, r2(l.u)]);
    if (!best || best.u < 0.8) {
      o.next = t + 4;
      o.lies ??= t;
      continue;
    }
    delete o.lies;
    o.acted = t;
    best.do();
    note(w, id, best.k, best.text, best.why);
    o.next = t + 5 + Math.round(11 * (1 - 0.6 * x.T.restless));
    if (!best.quiet)
      news(
        w,
        `${p.name} ${has(w, id)} ${best.text.replace(/^(gave|took|went) /, (_, v) => ({ gave: 'given ', took: 'taken ', went: 'gone ' })[v])}: ${best.why}`,
        { who: id, ...(x.f ? { firm: x.f.id } : {}), place: x.place, ...best.about },
      );
  }
}
// What they said they would do about the rates. It has nothing to do with being answered: it happens only if, nine
// months on, the rates are still up and the works really can't carry them. Otherwise they grumble and live with it
function threat(w, id, o) {
  const l = (w.trade?.letters || []).findLast?.(l => l.to === id && l.kind === 'rates');
  if (!l || l.state === 'open' || l.state === 'taken' || o.threat === l.id || w.t < l.t + 9) return;
  o.threat = l.id;
  o.rates0 = w.econ.rates;
  const f = w.firms[l.offer.firm];
  if (!f?.open || f.owner !== id || w.econ.rates < l.say0 - 0.02 || yearly(f) > 0.05 * f.plant) return;
  const gone = f.plant * 0.12;
  f.size = r2(f.size * 0.88);
  f.plant *= 0.88;
  pay(w, 'outside', 'firm:' + f.id, gone * 0.4, 'machines sold');
  note(w, id, 'moved', 'sent an eighth of the machines to be sold Outside', 'the works could not carry the rates');
  news(
    w,
    `${f.name} has sold an eighth of its machines Outside. The rates have gone from ${Math.round(l.say1 * 100)}p to ${Math.round(w.econ.rates * 100)}p in the pound, and it cannot carry them`,
    { firm: f.id, place: f.place, who: id },
  );
}
const yearly = f => (sum(f.books.slice(-12).map(b => b.profit)) * 12) / Math.max(1, Math.min(12, f.books.length));
// Called by sites() when work of these kinds is done
export function finish(w, s) {
  if (s.kind === 'refit' && w.firms[s.firm]) {
    const g = w.firms[s.firm];
    begin(w, g, 'outside', s.need);
    news(w, `${g.name} has opened, with room for ${few(Math.round(g.size * g.work))} hands`, {
      firm: g.id,
      place: g.place,
    });
  }
  if (s.barn && w.firms[s.barn]) w.firms[s.barn].barns = (w.firms[s.barn].barns || 0) + 1;
  const f = w.firms[s.firm];
  if (s.kind === 'engine' && f) {
    const n = f.work * 0.1 * f.size * f.plan;
    f.work *= 0.9;
    if (f.work0) f.work0 *= 0.9;
    f.plant *= 1.06;
    news(w, `The new machines at ${f.name} are at work. ${cap(few(n))} fewer hands are needed`, {
      firm: f.id,
      place: f.place,
    });
  }
  if (s.kind === 'bore' && f) {
    const luck = unit(w, 'boring', f.id, s.n),
      more = luck > 0.45 ? (luck - 0.3) * 0.9 : 0;
    if (more) {
      f.seam *= 1 + more;
      if (f.dug / f.seam < 0.8) delete f.thin;
    }
    note(
      w,
      f.owner,
      more ? 'found' : 'dry',
      more ? 'found more coal' : 'found only rock',
      'it could not be known without looking',
    );
    news(
      w,
      more
        ? `The boring at ${f.name} has found more coal`
        : `The boring at ${f.name} has found only rock, and the money is gone`,
      { firm: f.id, place: f.place },
    );
  }
  if (s.kind === 'drain' && f) {
    dry(w, s.farm, s.ha);
    const name = farmName(w, s.farm);
    news(w, `The draining at ${name} is finished, and ${Math.round(s.ha)} hectares there will bear a fifth more corn`, {
      firm: f.id,
      place: f.place,
    });
  }
}
// corn under a roof isn't lost. What the land itself bears is in farms.mjs
export const yieldOf = (w, f) =>
  1 + (f.barns ? 0.025 * Math.min(1, (f.barns * 250) / ((f.size * 12) / acre(w, 'grain').tonnes)) : 0);

// ---- What is worth a letter to us
// ------------------------------------------------------------------------------------------------
// trade/offers.mjs asks this once a month and puts it into terms. Only what they can't have without us
export function wishes(w, id) {
  const p = w.parties[id];
  if (!p || ['administration', 'outside', 'town'].includes(p.kind)) return [];
  const E = w.econ,
    T = temper(w, id),
    o = state(w, id),
    out = [],
    F = Object.values(w.firms).filter(f => f.owner === id && f.open && f.books.length > 5),
    f = F.sort((a, b) => b.plant - a.plant)[0],
    managed = f && !F.some(isLocal),
    month = f?.books.at(-1);
  const spare = managed
    ? Math.max(0, f.cash - month.cost * 4)
    : Math.max(0, f ? f.cash - month.cost * 4 : 0) +
      p.cash +
      Math.min(E.pool.owes[id] || 0, E.pool.cash + E.pool.abroad);
  // Money lying for eight months because they could think of nothing better, somebody who cares what it earns, and a
  // savings bank that pays badly
  if (!managed && o.lies != null && w.t - o.lies >= 9 && spare > 700 && E.bank < 4.8 && T.grasping + T.careful > 1.05)
    out.push({ kind: 'idle', amount: spare });
  // Rates put up on a works that feels them
  const was = E.history.at(-19)?.rates;
  if (
    f &&
    !isLand(f.way) &&
    was &&
    E.rates > was * 1.12 &&
    month.rates > 0.5 &&
    yearly(f) < 0.1 * f.plant &&
    T.grasping + T.restless > 0.7 &&
    (o.threat == null || E.rates > (o.rates0 || 0) * 1.1)
  )
    out.push({ kind: 'rates', firm: f.id, was });
  // Houses for hands, if we'd let the ground go cheap for it
  if (f && !isLand(f.way) && f.hands > 8 && spare > 500 && T.generous + T.building > 1.15) {
    const c = E.history.at(-1)?.places[f.place];
    if (c && c.empty <= 0.03 * c.homes && !o.given) out.push({ kind: 'plots', firm: f.id, place: f.place });
  }
  // A works of ours they would like to have
  if (!managed && spare > 300 && T.restless + T.building + T.grasping > 1.2)
    for (const g of Object.values(w.firms))
      if (g.owner === US && g.building && (g.open || g.closed != null)) out.push({ kind: 'works', works: g.id, spare });
  // Selling ahead while the price is good
  if (f && travels(recipe(w, f.way).out) === 'light' && T.careful > 0.5 && f.plan > 0.8) {
    const g = recipe(w, f.way).out;
    if (E.world[g] > usual(w, g) * 1.03) out.push({ kind: 'ahead', firm: f.id });
  }
  return out;
}
export const given = (w, id) => {
  state(w, id).given = w.t;
}; // we let them have ground for houses, and they mean to build
// A works of ours, or anybody's, goes to somebody else as it stands: the building, the machines and what is in its
// money box
export function handOver(w, f, to) {
  f.owner = to;
  f.local = to !== 'outside' && to !== US;
  delete f.keep;
  delete f.partners;
  const b = w.buildings[f.building];
  if (b) R.sell(w, b.plot, to, 'the works changed hands');
  news(w, `${f.name} now belongs to ${nameOf(w, to)}`, { firm: f.id, place: f.place, who: to });
  if (to !== US) {
    note(w, to, 'bought', `bought ${f.name} from the Administration`, 'it was for sale');
    (state(w, to).started ??= []).push(f.id);
  }
}
export const worksWorth = f =>
  f.open
    ? Math.max(
        0.25 * f.plant,
        (7 * sum(f.books.slice(-12).map(b => b.profit)) * 12) / Math.max(1, Math.min(12, f.books.length)),
      ) + f.cash
    : shutPrice(f);
