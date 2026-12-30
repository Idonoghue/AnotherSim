// What the Administration can do. Each is act(world, args) -> { ok, why, ... }, and quote(world, 'act', args) says the same without doing it.
// Every act is written once, as a plan: either { why } (a refusal) or { cost, why, needs, do }. quote() stops there; the act goes on to do it. So a quote is never different from the bill.
// Costs are pounds. Building work is paid month by month as it is done, by the same rules as anybody else's, so it can be begun with less than the whole cost in hand, and it stops if the money does.
import * as R from '../record.mjs'; import { fits, homesIn } from '../raise.mjs';
import { GOODS, WAYS, LAND, DIG, recipe, sum, r2, clamp, pay, account, news, nameOf, lend as lendTo, repayLoan, owed, free, copyDebts } from './money.mjs';
import { HOUSE, KIT, houseCost, sizeOf, row, localPoly, plotPrice, landRent, letIn, site, suited, begin, shut, shutPrice, shopLet } from './index.mjs';
import { stalls } from './market.mjs';
let extend = null; try { ({ extend = null } = await import('../world/extend.mjs')); } catch { /* no surveyor: layOut says so */ }

const US = 'administration', pounds = x => '£' + Math.round(x).toLocaleString('en-GB'), no = why => ({ why, no: true }), cash = w => w.parties[US].cash, num = x => typeof x === 'number' && Number.isFinite(x);
const USE = { cottage: 'home', villa: 'home', terrace: 'home', shop: 'shop', inn: 'inn', church: 'civic', school: 'civic' }, A = s => /^[aeiou]/.test(s) ? 'an ' + s : 'a ' + s;
const busy = (w, plot) => w.econ.sites.some(s => s.plot === plot), at = (w, p) => w.places[p.place].name, at_ = (w, id) => w.places[id].name;
// A plot we may put something on
function ground(w, id) {
  const p = w.plots[id]; if (!p || p.gone != null) return no('There is no such plot'); if (p.building) return no('Something already stands there'); if (busy(w, id)) return no('Somebody is already building there');
  if (p.lease && p.lease.until > w.t && p.lease.to !== US) return no(`That plot is let to ${nameOf(w, p.lease.to)}`); if (p.owner !== US && p.lease?.to !== US) return no(`${nameOf(w, p.owner)} owns that plot. Buy it first`); if (p.rough) return no('The street there is not finished'); return { p };
}
// Work that is paid for as it goes
const works = (w, cost, months, say, needs, act, first = 0) => { const each = (cost - first) / months, have = cash(w); return have < first + Math.min(each, cost - first) ? no(`It would cost ${pounds(cost)}. We have ${pounds(have)}, which is not enough to begin`) : { cost: r2(cost), months, 'a month': r2(each), needs, why: `${say} for about ${pounds(cost)}, paid over ${months} month${months > 1 ? 's' : ''}${have < cost ? `. We have only ${pounds(have)} of that now` : ''}`, do: act }; };
const goods = h => [{ what: 'months of work', n: Math.round(h.work) }, { what: 'tonnes of brick', n: Math.round(h.brick || 0) }, { what: 'pounds of timber, slate and glass from Outside', n: Math.round(h.other || 0) }].filter(x => x.n);

// The last few surveys, so a quote on the screen doesn't draw the same streets again and again. Only a memory: it is never saved, and forgetting it changes nothing
const drawn = new Map();
function survey(w, ask) { const k = [w.seed, w.t, w.log.length, JSON.stringify(ask)].join('|'); if (!drawn.has(k)) { const W2 = structuredClone(w); if (drawn.size > 8) drawn.delete(drawn.keys().next().value); const x = extend(W2, ask); drawn.set(k, { x, W2: { plots: W2.plots, streets: W2.streets } }); } return drawn.get(k); }

const plans = {
  // { plot, kit } for a home, shop, inn, school or church; { plot, way, size?, name? } for a works of our own, size in tonnes a month
  build(w, { plot, kit, way, size, name } = {}) {
    const g = ground(w, plot); if (g.no) return g; const { p } = g, E = w.econ;
    if (!way) {
      if (!HOUSE[kit]) return no(`Nobody here can build ${kit ? A(kit) : 'that'}`); const f = fits(kit, localPoly(w, p), p.street); if (!f) return no(`${A(kit)[0].toUpperCase() + A(kit).slice(1)} does not fit on that plot`);
      const homes = homesIn(kit, f.W, f.D), h = sizeOf(kit, homes), pace = Math.max(6, h.work / 10), months = Math.max(1, Math.ceil(h.work / pace)), what = homes > 1 ? `a row of ${homes} houses` : { cottage: 'a house', villa: 'a villa' }[kit] || A(kit);
      return works(w, houseCost(w, p.place, kit, homes), months, `We build ${what} in ${at(w, p)}`, goods(h), () => ({ site: site(w, { kind: 'building', payer: US, place: p.place, plot, kit, use: USE[kit], ...row(w, plot, kit), ...h, pace, what }).id }));
    }
    if (LAND[way]) return no('Farming needs fields, not a building plot'); if (!WAYS[way] && !DIG[way]) return no(`Nobody here knows how to run ${A(way)}`); if (DIG[way] && !E.under[p.place]?.includes(way)) return no(`Nobody has found ${DIG[way][1]} under ${at(w, p)}`);
    const r = recipe(way), s = suited(w, way, p.place), q = num(size) ? size : Math.max(1, r.usual / s.work), k = KIT(way, q * s.work), none = Object.keys(s.use).filter(g => GOODS[g][1] === 'local' && !Object.values(w.firms).some(f => f.open && f.place === p.place && recipe(f.way).out === g)); if (!(q > 0)) return no('A works of no size makes nothing'); if (!fits(k, localPoly(w, p), p.street)) return no(`${A(way)[0].toUpperCase() + A(way).slice(1)} needs a bigger plot than that`);
    const plant = r.plant * q, h = { work: plant * .35 / E.wage, brick: plant * .15 / E.prices[p.place].brick, other: plant * .5 }, start = q * (s.work * E.wage + s.other + sum(Object.entries(s.use).map(([g, n]) => n * E.prices[p.place][g]))) * 2.5 + plant * .02, pace = Math.max(8, h.work / 14), months = Math.max(1, Math.ceil(h.work / pace)), title = name || `${at(w, p)} ${way}`;
    if (none.length) { const g = none[0], left = g => LAND[g][0] * E.world[g] - LAND[g][1] * E.wage, want = LAND[g] && (left('grain') + LAND[g][1] * E.wage) / LAND[g][0]; if (!want || want <= E.world[g]) return no(`It needs ${none.join(' and ')}. Nobody in ${at(w, p)} sells any, and it can't be brought in from elsewhere`);
      const gets = E.world[r.out] - .35 + sum(Object.entries(r.also).map(([k, n]) => n * E.world[k])), bill = s.use[g] * want + sum(Object.entries(s.use).map(([k, n]) => k === g ? 0 : n * E.prices[p.place][k])) + s.work * E.wage; return no(`It needs ${g} from farms close by, and they would want about £${want.toFixed(2)} a tonne. Then a tonne of ${r.out} would cost ${pounds(bill)} and fetch ${pounds(gets)}`); }
    return { ...works(w, plant * 1.02 + start, months, `We build ${A(way)} in ${at(w, p)} to make ${r2(q)} tonnes of ${r.out} a month`, [...goods(h).map(x => /timber/.test(x.what) ? { ...x, what: 'pounds of machines and timber from Outside' } : x), { what: 'hands when it runs full', n: Math.round(q * s.work) }, { what: 'pounds to start work with, once it is up', n: Math.round(start) }, ...Object.entries(s.use).map(([g, n]) => ({ what: `tonnes of ${g} a month`, n: r2(n * q) }))], () => {
      let id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); while (w.firms[id]) id += '-2'; w.firms[id] = { id, name: title, owner: US, way, place: p.place, building: null, cash: 0, size: q, hands: 0, out: 0, books: [], open: false, local: false, use: s.use, other: s.other, work: s.work, work0: s.work, plan: .5, pay: 1, stock: {}, got: 0, cost: 0, debt: 0, plant, lean: 0, dug: 0, since: 0, built: null, m: { sales: 0, sold: 0, goods: 0, wages: 0, upkeep: 0, rates: 0, interest: 0, hands: 0 } };
      return { firm: id, site: site(w, { kind: 'building', payer: US, place: p.place, plot, kit: k, use: 'works', firm: id, start, homes: 0, ...h, pace, what: A(way) }).id };
    }) };
  },
  // { place, homes, near?: [x, y] } or { place, use: 'works', near? } for one big plot. More plots, and streets if they are needed. world/extend.mjs draws them; until the work is done they can't be built on. Also returns { plots, streets, rebake }
  layOut(w, { place, homes = 12, near, use } = {}) {
    const P = w.places[place]; if (!P) return no('There is no such place'); if (!extend) return no(`Nobody can survey new streets yet. ${R.plotsIn(w, place).filter(p => !p.building && p.owner === US).length} plots are already laid out in ${P.name}`); if (!(homes >= 1)) return no('Say how many homes there should be room for');
    // The surveyor is asked first, on a copy, so the quote is for the streets that will really be drawn. The same world always gets the same drawing
    const ask = { place, homes, near, owner: US, ...(use === 'works' ? { use } : {}) }, { W2, x } = survey(w, ask); if (!x?.ok) return no(x?.why || 'There is no room for it');
    const metres = sum(x.streets.flatMap(id => W2.streets[id].pts.map((p, k, L) => k ? Math.hypot(p[0] - L[k - 1][0], p[1] - L[k - 1][1]) : 0))), land = x.fields.map(id => w.fields[id]), spare = land.length ? 0 : .5 * sum(x.plots.map(id => plotPrice(w, W2.plots[id]))), /* open ground between the houses is private landlords', and they ask half of what a plot there sells for */ acre = spare + sum(land.filter(f => f.owner && f.owner !== US).map(f => fieldPrice(w, f))), h = { work: metres * .32 + x.plots.length * .8, brick: 0, other: metres * .45 + x.plots.length }, cost = h.work * w.econ.wage * 1.05 + h.other + acre, pace = Math.max(6, h.work / 8), months = Math.max(1, Math.ceil(h.work / pace));
    return works(w, cost, months, `We lay out ${use === 'works' ? `one plot for a works in ${P.name}, ${x.size.map(Math.round).join(' by ')} metres` : `${x.plots.length} plots in ${P.name}, room for about ${x.homes} homes`}${metres ? `, and ${Math.round(metres)} metres of street` : ' along the streets there are'},`, [{ what: 'months of work', n: Math.round(h.work) }, { what: 'pounds of stone, pipe and fencing', n: Math.round(h.other) }, ...(land.length ? [{ what: 'fields it takes', n: land.length }] : []), { what: 'pounds for the ground', n: Math.round(acre) }], () => {
      const y = extend(w, ask); if (!y?.ok) return { ok: false, why: y?.why || 'There is no room for it' }; for (const f of land) if (f.owner && f.owner !== US) pay(w, US, f.owner, fieldPrice(w, f), 'farmland'); pay(w, US, 'landlords', spare, 'open ground'); for (const id of y.plots) w.plots[id].rough = true; return { plots: y.plots, streets: y.streets, rebake: y.rebake, site: site(w, { kind: 'streets', payer: US, place, plots: y.plots, ...h, pace, what: 'new streets' }).id };
    }, acre);
  },
  // { amount, from: 'outside' or 'pool' (the savings bank), months }
  borrow(w, { amount, from = 'outside', months = 240 } = {}) {
    const E = w.econ; if (!(amount >= 1)) return no('Say how much'); if (!['outside', 'pool'].includes(from)) return no('Nobody there lends to us'); months = Math.round(clamp(months, 12, 480)); const who = from === 'pool' ? 'The savings bank' : 'Lenders Outside', L = E.loans.filter(l => l.to === US);
    if (L.some(l => l.late || l.court)) return no(`${who} will not lend to anybody who is behind with payments`); if (from === 'pool' && free(w) < amount) return no(`The savings bank has ${pounds(free(w))} it could lend`);
    const bad = E.marks.length, most = .4 * Math.max(.2, 1 - .05 * bad), past = bad ? `. We missed ${bad} payment${bad > 1 ? 's' : ''} in the last five years` : '', service = sum(L.map(l => l.each + l.left * l.rate / 1200)), rate0 = E.bank + .5 + Math.min(3, .15 * bad), more = r => amount / months + amount * r / 1200, share = (service + more(rate0)) / Math.max(1, E.income), rate = r2(rate0 + 3 * share); // the more of our income is already promised, the dearer
    if ((service + more(rate)) > most * E.income) { const room = Math.max(0, most * E.income - service) / (1 / months + rate / 1200); return no(`We take about ${pounds(E.income)} a month and loans cost ${pounds(service)}. ${who} will lend ${room < 50 ? 'no more' : `at most ${pounds(room * .97)} over ${months} months`}${past}`); }
    return { cost: 0, rate, months, 'a month at first': r2(more(rate)), why: `${who} ${from === 'pool' ? 'lends' : 'lend'} us ${pounds(amount)} at ${rate.toFixed(1)} per cent over ${Math.round(months / 12)} years${past}`, do: () => { const l = lendTo(w, from, US, amount, rate, months); if (!l) return { ok: false, why: 'The money never came' }; return { loan: l.id }; } };
  },
  // { loan?, amount? } Leave out the loan to pay off the dearest first
  repay(w, { loan, amount } = {}) {
    const L = w.econ.loans.filter(l => l.to === US && (!loan || l.id === loan)).sort((a, b) => b.rate - a.rate)[0]; if (!L) return no('We owe nothing like that'); const x = Math.min(amount ?? L.left, L.left); if (!(x > 0)) return no('Say how much'); if (cash(w) < x) return no(`That is ${pounds(x)}, and we have ${pounds(cash(w))}`);
    return { cost: r2(x), why: `We pay back ${pounds(x)} to ${L.from === 'outside' ? 'lenders Outside' : nameOf(w, L.from)}${x < L.left - .5 ? ` and still owe ${pounds(L.left - x)}` : ', and that loan is done'}`, do: () => { L.back = Math.max(0, (L.back || 0) - x); if (L.left - x < .01 || !L.back) L.court = false; repayLoan(w, L, x); return {}; } };
  },
  // { building } of ours with nobody in it
  demolish(w, { building } = {}) {
    const b = w.buildings[building]; if (!b || b.gone != null) return no('There is nothing there'); if (b.owner !== US) return no(`${nameOf(w, b.owner)} owns it. Buy it first`); if (b.people) return no(`${b.people} people live there`); if (b.firm && w.firms[b.firm]?.open) return no(`${w.firms[b.firm].name} is at work there`); if (w.econ.sites.some(s => s.building === building || s.firm && s.firm === b.firm)) return no('Work is going on there');
    const cost = HOUSE[b.kit] ? houseCost(w, b.place, b.kit, b.homes || undefined) * .04 : (w.firms[b.firm]?.plant || 4000) * .01; if (cash(w) < cost) return no(`It would cost ${pounds(cost)}, and we have ${pounds(cash(w))}`);
    return { cost: r2(cost), why: `We pull it down for ${pounds(cost)}, paid to people in ${w.places[b.place].name}`, do: () => { pay(w, US, 'home:' + b.place, cost, 'pulling down'); if (b.firm && w.firms[b.firm]?.building === b.id) w.firms[b.firm].building = null; R.clear(w, b.id, 'the Administration had it pulled down'); return { plot: b.plot }; } };
  },
  // { plot }, with whatever stands on it, or { field }. Works are bought with buyWorks
  buyLand(w, { plot, field } = {}) {
    if (field) { const f = w.fields[field]; if (!f || f.gone != null) return no('There is no such field'); if (f.owner === US) return no('It is ours already'); const x = fieldPrice(w, f) * 1.1; if (cash(w) < x) return no(`${nameOf(w, f.owner)} wants ${pounds(x)}, and we have ${pounds(cash(w))}`); return { cost: r2(x), 'rent a year': r2(landRent(w) * f.ha), why: `${nameOf(w, f.owner)} sells us ${f.ha} hectares for ${pounds(x)}. The farm stays on and pays us rent`, do: () => { pay(w, US, f.owner || 'outside', x, 'farmland'); f.owner = US; return {}; } }; }
    const p = w.plots[plot]; if (!p || p.gone != null) return no('There is no such plot'); if (p.owner === US) return no('It is ours already'); if (busy(w, plot)) return no('Somebody is building there'); const b = w.buildings[p.building]; if (b?.firm) return no(`That goes with ${w.firms[b.firm].name}. Buy the works`);
    const x = worth(w, p) * 1.1, who = nameOf(w, p.owner); if (cash(w) < x) return no(`${who} want${/s$/.test(who) ? '' : 's'} ${pounds(x)}, and we have ${pounds(cash(w))}`); return { cost: r2(x), why: `${who} sell${/s$/.test(who) ? '' : 's'} us ${b ? 'the building and its plot' : 'the plot'} in ${at(w, p)} for ${pounds(x)}`, do: () => { pay(w, US, p.owner, x, b ? 'a building' : 'a plot'); R.sell(w, plot, US, 'bought by the Administration'); return {}; } };
  },
  // { plot, price?, held? } What a private builder must pay for a plot of ours, or that it is not for sale. price: null goes back to the usual price
  offerLand(w, { plot, price, held } = {}) {
    const p = w.plots[plot]; if (!p || p.gone != null) return no('There is no such plot'); if (p.owner !== US) return no(`${nameOf(w, p.owner)} owns it`); if (p.building) return no('Something stands there'); if (price != null && !(price >= 0)) return no('That is not a price');
    return { cost: 0, 'usual price': plotPrice(w, p), why: held ? 'Not for sale' : `For sale at ${pounds(price ?? p.price ?? plotPrice(w, p))}`, do: () => { if (held != null) { if (held) p.held = true; else delete p.held; } if (price === null) delete p.price; else if (price != null) p.price = price; return {}; } };
  },
  // { firm, amount, rate, months } Money lent straight to a works. It takes the loan if it needs one and nobody asks less
  lend(w, { firm, amount, rate = r2(w.econ.bank), months = 60 } = {}) {
    const f = w.firms[firm]; if (!f) return no('There is no such works'); if (!f.open) return no(`${f.name} is shut. Reopen it instead`); if (!(amount >= 1)) return no('Say how much'); if (cash(w) < amount) return no(`We have ${pounds(cash(w))}`); const costs = f.books.at(-1)?.cost || 1, bank = w.econ.bank + 1.5; months = Math.round(clamp(months, 6, 240));
    if (rate < 0) return no('That would be paying them to borrow'); if (rate > bank + 1) return no(`${f.name} would sooner go to the bank at ${bank.toFixed(1)} per cent`); if (f.cash > costs * 4 && rate > 1) return no(`${f.name} has ${pounds(f.cash)} in hand and does not want to owe us anything`);
    return { cost: amount, rate, months, 'back each month': r2(amount / months + amount * rate / 1200), why: `${f.name} borrows ${pounds(amount)} from us at ${rate} per cent. If it fails the money is lost`, do: () => { const l = lendTo(w, US, 'firm:' + firm, amount, rate, months); news(w, `The Administration has lent ${pounds(amount)} to ${f.name}`, { firm, place: f.place }); return { loan: l?.id }; } };
  },
  // { firm, amount } or { place, amount }: given, not lent
  give(w, { firm, place, amount } = {}) {
    const f = w.firms[firm]; if (!f && !w.places[place]) return no('Say to whom'); if (f && !f.open) return no(`${f.name} is shut`); if (!(amount >= 1)) return no('Say how much'); if (cash(w) < amount) return no(`We have ${pounds(cash(w))}`); const who = f ? f.name : `people in ${w.places[place].name}`;
    return { cost: amount, why: `We give ${pounds(amount)} to ${who}`, do: () => { pay(w, US, f ? 'firm:' + firm : 'home:' + place, amount, 'a gift'); news(w, `The Administration has given ${pounds(amount)} to ${who}`, f ? { firm, place: f.place } : { place }); return {}; } };
  },
  // { firm } The works, its building and its money box, from whoever owns it
  buyWorks(w, { firm } = {}) {
    const f = w.firms[firm]; if (!f) return no('There is no such works'); if (f.owner === US) return no('It is ours already'); if (LAND[f.way]) return no('The farms are not for sale. Fields are'); const gain = sum(f.books.slice(-12).map(b => b.profit)) * 12 / Math.max(1, Math.min(12, f.books.length)), x = f.open ? Math.max(.3 * f.plant, 10 * gain) + f.cash : shutPrice(f), who = f.owner === 'outside' ? 'Its owners Outside' : nameOf(w, f.owner); if (!f.building) return no('There is nothing left of it'); if (!f.open && w.econ.sites.some(s => s.firm === firm)) return no('Its new owner has builders in');
    if (cash(w) < x) return no(`${who} would want ${pounds(x)}, and we have ${pounds(cash(w))}`); return { cost: r2(x), why: `${f.name} becomes ours for ${pounds(x)}${f.debt > 1 ? `, with ${pounds(f.debt)} it owes` : ''}`, do: () => { pay(w, US, f.owner, x, 'a works'); f.owner = US; f.local = false; R.sell(w, w.buildings[f.building].plot, US, 'the works changed hands'); news(w, `The Administration has bought ${f.name}`, { firm, place: f.place }); return {}; } };
  },
  // { firm, money? } Start a shut works again as our own. Whoever owns the building is paid for it
  reopen(w, { firm, money } = {}) {
    const f = w.firms[firm]; if (!f) return no('There is no such works'); if (f.open) return no(`${f.name} is open`); if (!f.building || w.buildings[f.building].gone != null || f.closed == null) return no('There is no building to open'); if (!f.open && w.econ.sites.some(s => s.firm === firm)) return no('Its new owner has builders in'); if (f.owner !== US && f.closed > w.t - 1) return no('Its affairs are still being wound up. Ask next month');
    const need = f.size * .5 * (f.work * w.econ.wage + f.other + sum(Object.entries(f.use).map(([g, q]) => q * w.econ.prices[f.place][g]))) * 3 + f.plant * .02, m = money ?? need, x = f.owner === US ? 0 : shutPrice(f); if (m < need * .3) return no(`It could not pay anybody with that. It needs about ${pounds(need)}`); if (cash(w) < m + x) return no(`It would take ${pounds(m + x)}, and we have ${pounds(cash(w))}`);
    return { cost: r2(m + x), 'for the works': r2(x), 'to start with': r2(m), why: `We reopen ${f.name} at half its size, with ${pounds(m)} to start on`, do: () => { begin(w, f, US, m); news(w, `The Administration has reopened ${f.name}`, { firm, place: f.place }); return {}; } };
  },
  closeWorks(w, { firm } = {}) { const f = w.firms[firm]; if (!f?.open) return no('It is not open'); if (f.owner !== US) return no(`${f.name} is not ours to close`); return { cost: 0, why: `${f.name} closes, and ${Math.round(f.hands)} people lose their work. Its money comes to us`, do: () => { shut(w, f, 'The Administration closed it'); return {}; } }; },
  // { place, hands, months } Paid work mending roads, at a little under the usual wage, for anybody without other work
  relief(w, { place, hands, months = 6 } = {}) {
    const P = w.places[place]; if (!P) return no('There is no such place'); if (!(hands >= 1)) return no('Say how many'); months = Math.max(1, Math.round(months)); const each = hands * w.econ.wage * .85; if (cash(w) < each) return no(`That is ${pounds(each)} a month, and we have ${pounds(cash(w))}`); const idle = Math.round(w.econ.at[place].idle || 0);
    return { cost: r2(each * months), months, 'a month': r2(each), why: `Up to ${Math.round(hands)} people mend the roads around ${P.name} for ${months} months, at ${pounds(w.econ.wage * .85 * 12)} a year each. ${idle ? `About ${idle} there have no work` : 'Few there are out of work'}`, do: () => { w.econ.relief = w.econ.relief.filter(r => r.until > w.t); w.econ.relief.push({ place, hands, until: w.t + months, at: 0 }); news(w, `The Administration is paying ${Math.round(hands)} people to mend roads around ${P.name}`, { place }); return {}; } };
  },
  // { rate } in the pound: .5 means a home let for 20 a year pays 10
  rates(w, { rate } = {}) {
    if (!(rate >= 0 && rate <= 2)) return no('Rates are set between nothing and two pounds in the pound'); const E = w.econ, f = sum(Object.entries(E.flows).filter(([k]) => k.endsWith('>administration>rates')).map(([, x]) => x)), would = E.rates ? f / E.rates * rate : 0;
    return { cost: 0, rate, 'comes in now': r2(f), 'would come in': r2(would), why: `${Math.round(rate * 100)}p in the pound, from ${Math.round(E.rates * 100)}p. Homes, shops and works all pay. If homes cost too much, families share or leave`, do: () => { const was = E.rates; E.rates = rate; if (Math.abs(was - rate) > .004) news(w, `Rates go ${rate > was ? 'up' : 'down'} from ${Math.round(was * 100)}p to ${Math.round(rate * 100)}p in the pound`); return {}; } };
  },
  // { due } pounds a month for a pitch in the market
  dues(w, { due } = {}) {
    const M = w.econ.market, at = M && Object.entries(M.at)[0]; if (!at) return no('There is no market to charge for'); if (!(due >= 0 && due <= 5)) return no('A pitch lets for something between nothing and five pounds a month'); const [place, q] = at, s = stalls(w, place, { due, pitches: q.pitches }), money = x => { const d = Math.round(x * 240), s = Math.floor(d / 12); return s >= 20 ? `£${Math.floor(s / 20)}${s % 20 ? ` ${s % 20}s` : ''}` : d % 12 ? `${s ? s + 's ' : ''}${d % 12}d` : `${s}s`; };
    return { cost: 0, due: r2(due), 'pitches taken now': q.taken, 'would be taken': s.taken, 'comes in now': r2(q.dues || 0), 'would come in': r2(s.taken * due), why: `A pitch is ${money(due)} a month, from ${money(M.due)}. ${due > M.due + .001 ? 'Some traders will stay away' : due < M.due - .001 ? 'More traders will come' : 'No change'}`, do: () => { const was = M.due; M.due = r2(due); if (Math.abs(was - due) > .004) news(w, `A pitch in ${at_(w, place)} market goes ${due > was ? 'up' : 'down'} from ${money(was)} to ${money(due)} a month`, { place, building: q.building }); return {}; } };
  },
  // { roads } pounds a month on keeping roads up. Clerks, water men and teachers can't be cut by choice here, only lost by not paying them
  spend(w, { roads } = {}) { const E = w.econ; if (!(roads >= 0)) return no('Say how much a month'); return { cost: 0, 'a month': r2(roads), 'needed to hold them': E.roadsNeed, why: roads < E.roadsNeed * .8 ? 'The roads will wear and loads will cost more' : roads > E.roadsNeed * 1.2 ? 'The roads will slowly improve' : 'The roads will stay as they are', do: () => { E.budget.roads = roads; return {}; } }; },
  // { road, mode: 'metalled' or 'road' }
  road(w, { road, mode = 'metalled' } = {}) {
    const l = w.roads[road], K = { road: 1, metalled: 2 }, now = K[l?.mode] || 0; if (!l) return no('There is no such road'); if (l.mode === 'rail') return no('That is the railway\'s'); if (!K[mode]) return no('Nobody here can build that'); if (K[mode] <= now) return no(`It is already ${l.mode === 'metalled' ? 'metalled' : 'a made road'}`); if (w.econ.sites.some(s => s.road === road)) return no('Work is already going on there');
    const wet = l.mode === 'marsh' ? 70 : 0, h = { work: l.km * ((now < 1 ? 45 : 0) + wet + (mode === 'metalled' ? 55 : 0)), brick: 0, other: l.km * ((now < 1 ? 60 : 0) + wet + (mode === 'metalled' ? 170 : 0)) }, cost = h.work * w.econ.wage * 1.05 + h.other, pace = Math.max(12, h.work / 14), months = Math.max(1, Math.ceil(h.work / pace));
    return works(w, cost, months, `We ${mode === 'metalled' ? 'metal' : 'make up'} the ${l.km} km from ${w.places[l.a].name} to ${w.places[l.b].name}`, [{ what: 'months of work', n: Math.round(h.work) }, { what: 'pounds of stone from Outside', n: Math.round(h.other) }], () => ({ site: site(w, { kind: 'road', payer: US, place: l.a, road, to: { mode, wear: .05, surface: mode === 'metalled' ? 'setts' : 'gravel' }, ...h, pace, what: `the road to ${w.places[l.b].name}` }).id }));
  },
  // { building } Put one of ours right after it has stood empty
  mend(w, { building } = {}) {
    const b = w.buildings[building]; if (!b || b.gone != null) return no('There is nothing there'); if (b.owner !== US) return no(`${nameOf(w, b.owner)} owns it. Buy it first`); if (!HOUSE[b.kit]) return no('Nobody here can mend that'); if (!(b.state.ruin > 0 || b.state.vac)) return no('There is nothing wrong with it'); if (w.econ.sites.some(s => s.building === building)) return no('It is being mended already');
    const k = [.08, .2, .5][Math.round(b.state.ruin || 0)] ?? .5, a = sizeOf(b.kit, b.homes || undefined), h = { work: a.work * k, brick: a.brick * k, other: a.other * k }, pace = Math.max(4, h.work / 4); return works(w, houseCost(w, b.place, b.kit, b.homes || undefined) * k, Math.max(1, Math.ceil(h.work / pace)), 'We put it right', goods(h), () => ({ site: site(w, { kind: 'mend', payer: US, place: b.place, building, ...h, pace, what: 'an old building' }).id }));
  },
};
// What a plot is worth to somebody who lets it: the ground, and twelve years' rent of what stands there, less if it is a ruin
export function worth(w, p) { const b = w.buildings[p.building], land = plotPrice(w, p); if (!b) return land; const E = w.econ, let_ = b.homes * E.rent[p.place] * (b.people ? 1 : .6) + (b.use === 'shop' || b.use === 'inn' ? shopLet(w, p.place) * (b.state.shut || b.state.empty ? .4 : 1) : 0); return land + Math.min(let_ * 12 * .87 * 12, HOUSE[b.kit] ? houseCost(w, p.place, b.kit, b.homes || undefined) : 1e9) * [1, .6, .1][Math.round(b.state.ruin || 0)]; }
export const fieldPrice = (w, f) => f.ha * landRent(w) * 22; // twenty-two years' rent

export const ACTS = Object.keys(plans);
export function quote(w, act, args = {}) { if (!plans[act]) return { ok: false, why: `Nobody here knows how to ${act}` }; const { no: refused, do: go, ...q } = plans[act](w, args); return { ok: !refused, ...q }; }
function carryOut(w, act, args = {}) { const q = plans[act](w, args); if (q.no) return { ok: false, why: q.why }; const done = q.do() || {}; copyDebts(w); return done.ok === false ? done : { ok: true, why: q.why, cost: q.cost, ...done }; }
const act = k => (w, args) => carryOut(w, k, args);
export const build = act('build'), layOut = act('layOut'), borrow = act('borrow'), repay = act('repay'), demolish = act('demolish'), buyLand = act('buyLand'), offerLand = act('offerLand'), lend = act('lend'), give = act('give'), buyWorks = act('buyWorks'), reopen = act('reopen'), closeWorks = act('closeWorks'), relief = act('relief'), rates = act('rates'), dues = act('dues'), spend = act('spend'), road = act('road'), mend = act('mend');
