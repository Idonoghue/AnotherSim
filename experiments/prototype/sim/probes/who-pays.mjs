// Who employs whom, what each account earns and pays, and what crosses to and from Outside.   node sim/probes/who-pays.mjs [seed] [month] [real|fake|fit]
import { region } from './regions.mjs'; import { start, month, flows, census, WANT } from '../index.mjs';
const [seed, upto] = [+(process.argv[2] || 1), +(process.argv[3] || 0)], w = start(region(seed, process.argv[4])); for (let i = 0; i <= upto; i++) month(w);
const F = flows(w), sum = (a, k = f => f.amount) => a.reduce((s, x) => s + k(x), 0), kind = id => id.includes(':') && !id.startsWith('firm') ? id.split(':')[0] : id.startsWith('firm') ? 'firms' : id, n = x => Math.round(x);
const people = sum(Object.values(census(w)), c => c.people); console.log('people', people, 'want work', n(people * WANT), 'wage', w.econ.wage.toFixed(2));
const group = (list, k) => { const o = {}; for (const f of list) { const i = k(f); o[i] = (o[i] || 0) + f.amount; } return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([a, b]) => [a, n(b)])); };
console.log('wages by payer, in jobs', Object.fromEntries(Object.entries(group(F.filter(f => f.what === 'wages'), f => kind(f.from))).map(([k, v]) => [k, n(v / w.econ.wage)])));
console.log('Administration gets', group(F.filter(f => f.to === 'administration'), f => f.what)); console.log('Administration pays', group(F.filter(f => f.from === 'administration'), f => f.what));
console.log('from Outside', group(F.filter(f => f.from === 'outside'), f => `${kind(f.to)}: ${f.what}`)); console.log('to Outside', group(F.filter(f => f.to === 'outside'), f => `${kind(f.from)}: ${f.what}`));
console.log('homes get', group(F.filter(f => f.to.startsWith('home:')), f => `${kind(f.from)}: ${f.what}`)); console.log('homes pay', group(F.filter(f => f.from.startsWith('home:')), f => `${kind(f.to)}: ${f.what}`));
console.log('cash', Object.fromEntries(['home', 'shops', 'carters'].map(k => [k, n(sum(Object.values(w.econ.at), a => k === 'home' ? a.cash : a[k].cash))])), 'pool', n(w.econ.pool.cash), 'abroad', n(w.econ.pool.abroad), 'landlords', n(w.parties.landlords.cash));
console.log('hands in shops', Object.fromEntries(Object.entries(w.econ.at).map(([p, a]) => [p, n(a.shops.hands) + ' of takings ' + n(a.shops.takings)])));
