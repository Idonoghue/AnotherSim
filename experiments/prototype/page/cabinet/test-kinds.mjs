// FOR TESTS ONLY. One of everything that a department may lay before us, in the world as it is. The game never loads
// this.
//   kinds(w)        [{ name, act, args }] every act by name, some of them in several shapes. An act that can be done,
//                   and that nobody has an example of, comes without args: then somebody has to say here what it looks
//                   like, and in spots.mjs where it lies
//   before(w, k)    lays it before us as it is, whether the rules would have it today or not, and returns its id
import { candidates, deeds, office } from './read.mjs';
import { NOWHERE } from './spots.mjs';
import { US } from '../words.mjs';

const first = (L, f) => Object.values(L).find(f);
export function kinds(w) {
  const E = w.econ,
    home = first(w.buildings, b => b.use === 'home' && b.place === 'holm'),
    other = first(w.buildings, b => b.use === 'home' && b.place === 'holm' && b.id !== home.id),
    free = first(w.plots, p => !p.building && p.owner === US && p.place === 'holm'),
    field = first(w.fields, f => f.place === 'cray' && f.owner !== US),
    [gang] = E.gangs ?? [],
    offer = (to, give, ask = []) => ({ offer: { to, ...(w.firms[to] ? { firm: to } : {}), give, ask, months: 24 } }),
    // A job that nobody works at, with all that the builders ask of one
    job = { since: w.t, seed: 1, payer: US, paid: 0, brick: 0, other: 9, otherAll: 9, work: 9, workAll: 9, pace: 1 },
    site = (id, s) => (E.sites.some(q => q.id === id) || E.sites.push({ id, ...job, ...s }), { site: id });
  w.trade.letters ??= [];
  w.trade.bargains ??= [];
  if (!w.trade.letters.some(l => l.id === 'kind'))
    w.trade.letters.push({ id: 'kind', to: 'ockenden', state: 'kind', t: w.t, ...offer('ockenden', [{ k: 'rates' }]) });
  if (!w.trade.bargains.some(b => b.id === 'kind'))
    w.trade.bargains.push({ id: 'kind', state: 'kind', t: w.t, until: w.t, ...offer('tolley', []).offer });
  const of = {
    layOut: { place: 'holm', homes: 12 },
    build: { plot: free.id, kit: 'cottage' },
    'build a works': { plot: free.id, way: 'brewery', size: 20 },
    buyLand: { field: field.id },
    offerLand: { plot: free.id, price: 20 },
    lend: { firm: 'ockenden', amount: 700, rate: 3, months: 60 },
    give: { firm: 'ockenden', amount: 400 },
    buyWorks: { firm: 'ockenden' },
    reopen: { firm: 'ockenden' },
    closeWorks: { firm: 'ockenden' },
    relief: { place: 'gant', hands: 12, months: 5 },
    dues: { due: 0.55 },
    'send, losses': offer('pallister', [{ k: 'bear', share: 0.4 }], [{ k: 'keep', hands: 200 }]),
    'send, rates': offer('tolley', [{ k: 'rates', share: 0.25 }]),
    'send, land': offer('pallister', [{ k: 'plots', place: 'holm', n: 2 }]),
    'send, a road': offer('broome', [{ k: 'road', road: 'marrable-gant', mode: 'road' }]),
    'send, somebody without a works': offer('landlords', [{ k: 'plots', place: 'stennet', n: 2 }]),
    decline: { letter: 'kind' },
    leave: { bargain: 'kind' },
    invite: { way: 'brewery', place: 'gant' },
    admit: { caller: 'kind' },
    turnAway: { caller: 'kind' },
    road: { road: 'marrable-gant', mode: 'metalled' },
    relay: { road: 'marrable-cray' },
    mend: { building: home.id },
    'mend several': { buildings: [home.id, other.id] },
    demolish: { building: home.id },
    putFirst: site('kind1', { kind: 'building', plot: free.id, place: 'holm', kit: 'cottage' }),
    stopWork: site('kind2', { kind: 'mend', building: home.id, place: 'holm' }),
    goOn: site('kind3', { kind: 'road', road: 'marrable-holm', place: 'marrable', what: 'the road to Holm Weir' }),
    giveUp: site('kind4', { kind: 'streets', plots: [free.id], place: 'holm', what: 'new streets' }),
    station: { gang: gang?.id, road: 'marrable-stennet' },
    'station in a town': { gang: gang?.id, place: 'lowmere' },
    'station at a job': { gang: gang?.id, site: 'kind1' },
    project: {
      steps: [
        { act: 'borrow', args: { amount: 4000, months: 240 } },
        { act: 'layOut', args: { place: 'holm', homes: 12 } },
        { act: 'build', args: { plot: '$1.0', kit: 'cottage' } },
      ],
    },
    // With no place at all, and the map is left alone
    borrow: { amount: 2000, months: 240 },
    bond: { amount: 5000, months: 120 },
    repay: { amount: 300 },
    renegotiate: { loan: E.loans[0]?.id },
    rates: { rate: 0.4 },
    spend: { roads: 120 },
    posts: { want: { works: 4 } },
    size: { dept: 'works', want: 4 },
    appoint: { dept: 'works', who: candidates(w, 'works')[0]?.id },
    dismiss: { dept: 'finance' },
  };
  E.callers ??= [];
  if (!E.callers.some(c => c.id === 'kind'))
    E.callers.push({ id: 'kind', name: 'Somebody', place: 'holm', plot: free.id, way: 'brewery', until: w.t + 9 });
  const L = Object.entries(of).map(([name, args]) => ({ name, act: name.split(/[ ,]/)[0], args })),
    // What is done with a paper, and is no matter of its own
    OURS = ['sign', 'refuse', 'leaveTo', 'brief', 'handBack', 'read', 'desk', 'draft'],
    more = deeds(w).filter(({ name }) => !OURS.includes(name) && !L.some(k => k.act === name));
  return [...L, ...more.map(({ name }) => ({ name, act: name }))].map(k => ({ ...k, nowhere: NOWHERE.has(k.act) }));
}
export function before(w, { act, args }) {
  const D = office(w),
    id = 'kind' + (D.next = (D.next ?? 0) + 1),
    dept = deeds(w).find(a => a.name === act)?.dept ?? 'planning';
  D.proposals.push({ id, dept, act, args, t: w.t, until: w.t + 4, cost: 100, why: 'To try it.', key: id });
  return id;
}
