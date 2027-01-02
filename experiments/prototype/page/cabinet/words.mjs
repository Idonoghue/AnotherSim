// What the departments' papers call things: each act by name, in a few groups, what a command comes to in half a line,
// where it lies, and each department's mark. Runs in Node too; nothing here decides or changes anything.
//   groups(id)            [{ name, acts: ['borrow', ...] }] what a department may do, as its sheet lists it
//   called(act)           'Borrow'
//   told(w, act, args)    { do: 'Borrow £2,000', did: 'Borrowed £2,000', at: 'Marrable' or '' }
//   placeOf(w, args)      the town it is in or belongs to, by its id. offered(w, args): what passes between an owner
//   and
//                         us, whether it is still an offer, a letter, or a bargain that runs: { to, firm, give, ask }
//   goes(w, deed)         'road:cray-gant', what a line of the list leads to, as jumpTo() in main.mjs takes it, or ''
//   sums(act)             has it an amount, so that a limit in pounds means something?
//   mark(id)              the department's mark, as svg for the inkwell
//   short(s, n)           so many letters of it, to the end of a word: the inkwell writes whatever is there
// An act nobody has told us about, from a mod or a new one of a department's, goes by its own name: say(act, entry)
// gives it better words.
import { quote } from '../../core/door.mjs';
import { G } from '../../core/game.mjs';
import { deeds, departments, nameOf } from './read.mjs';
import { num, pounds, count, kitName, firmName, buildingName, shillings, sterling, US } from '../words.mjs';
import { title } from '../build/hand.mjs';
import { many } from './crew.mjs';

export const offered = (w, a) => {
  const l = a.letter && w.trade?.letters.find(l => l.id === a.letter);
  return a.offer ?? l?.offer ?? l ?? (a.bargain && w.trade?.bargains?.find(b => b.id === a.bargain));
};
export const placeOf = (w, a) => {
  const o = offered(w, a);
  return (
    a.place ??
    w.plots[a.plot]?.place ??
    w.buildings[a.building ?? a.buildings?.[0]]?.place ??
    w.fields[a.field]?.place ??
    w.firms[a.firm ?? o?.firm ?? o?.to]?.place ??
    w.econ.sites.find(s => s.id === a.site)?.place ??
    w.econ.callers?.find(c => c.id === a.caller)?.place ??
    Object.values(w.fields).find(f => o && f.owner === o.to)?.place
  );
};
const firm = (w, a) => (w.firms[a.firm] ? firmName(w.firms[a.firm]) : 'a works'),
  ends = (w, a) => {
    const r = w.roads[a.road];
    return r ? `${w.places[r.a].name} to ${w.places[r.b].name}` : '';
  },
  work = (w, a) => {
    const s = w.econ.sites.find(s => s.id === a.site);
    return s ? title(s).toLowerCase() : 'a job finished since';
  },
  whom = (w, a) => {
    const id = offered(w, a)?.to;
    return id ? nameOf(w, id) : 'an owner';
  },
  A = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s.toLowerCase();

// group, its name on the sheet, what is done and what was done, and the rest of the half line. £: it has an amount
const SAY = {
  borrow: ['Loans', 'Borrow', 'Borrow', 'Borrowed', (w, a) => pounds(a.amount), '£'],
  repay: ['Loans', 'Repay', 'Repay', 'Repaid', (w, a) => (a.amount ? pounds(a.amount) : 'a loan'), '£'],
  rates: ['Rates and dues', 'Rates', 'Set the rates at', 'Set the rates at', (w, a) => shillings(a.rate)],
  dues: ['Rates and dues', 'Market dues', 'Market dues at', 'Market dues at', (w, a) => sterling(a.due)],
  project: ['Large projects', 'Large projects', '', '', (w, a) => project(w, a), '£'],
  build: ['Homes and buildings', 'Build', 'Build', 'Began', (w, a) => A(a.way ? works(a.way) : kitName(a.kit)), '£'],
  layOut: [
    'Homes and buildings',
    'Streets',
    'Lay out',
    'Laid out',
    (w, a) => (a.use === 'works' ? 'ground for a works' : `streets for ${num(a.homes ?? 12)} homes`),
    '£',
  ],
  buyLand: ['Land', 'Buy land', 'Buy', 'Bought', (w, a) => ground(w, a), '£'],
  offerLand: ['Land', 'Offer land', '', '', (w, a) => (a.held ? 'Keep a plot' : 'Offer a plot for sale')],
  lend: ['Firms here', 'Lend', 'Lend', 'Lent', (w, a) => `${firm(w, a)} ${pounds(a.amount)}`, '£'],
  give: ['Firms here', 'Give', 'Give', 'Gave', (w, a) => `${a.firm ? firm(w, a) : 'help of'} ${pounds(a.amount)}`, '£'],
  buyWorks: ['Firms here', 'Buy a works', 'Buy', 'Bought', firm, '£'],
  reopen: ['Firms here', 'Reopen works', 'Reopen', 'Reopened', firm, '£'],
  closeWorks: ['Firms here', 'Close works', 'Close', 'Closed', firm],
  relief: [
    'Relief work',
    'Relief work',
    '',
    '',
    (w, a) => `Relief work for ${count(a.hands ?? 1, 'person', 'people')}`,
    '£',
  ],
  send: ['Owners’ letters', 'Answer', 'Write to', 'Wrote to', whom],
  decline: ['Owners’ letters', 'Decline', 'Decline', 'Declined', (w, a) => `the letter from ${whom(w, a)}`],
  leave: ['Owners’ letters', 'Break a bargain', 'Break with', 'Broke with', whom],
  invite: ['New firms', 'Invite', 'Invite', 'Invited', (w, a) => A(works(a.way))],
  admit: ['New firms', 'Make terms', 'Terms to', 'Made terms to', (w, a) => caller(w, a)],
  turnAway: ['New firms', 'Turn away', 'Turn away', 'Turned away', (w, a) => caller(w, a)],
  spend: ['Roads', 'Upkeep', '', '', (w, a) => `${pounds(a.roads)} a month on roads`],
  road: [
    ...['Roads', 'Better roads', '', ''],
    (w, a) => `${a.mode === 'road' ? 'Gravel' : 'Hard stone'}, ${ends(w, a)}`,
    '£',
  ],
  mend: ['Mending', 'Mend', 'Mend', 'Mended', (w, a) => house(w, a), '£'],
  demolish: ['Mending', 'Pull down', 'Pull down', 'Pulled down', (w, a) => house(w, a), '£'],
  stopWork: ['Order of work', 'Stop', 'Stop', 'Stopped', work],
  goOn: ['Order of work', 'Go on', 'Go on with', 'Went on with', work],
  putFirst: ['Order of work', 'Put first', 'Put first:', 'Put first:', work],
  bond: ['Loans', 'Bonds', 'Issue bonds for', 'Issued bonds for', (w, a) => pounds(a.amount), '£'],
  renegotiate: ['Loans', 'New terms', 'Settle a loan anew', 'Settled a loan anew', () => ''],
  relay: ['Roads', 'Lay afresh', 'Lay afresh the road,', 'Laid afresh the road,', ends, '£'],
  giveUp: ['Order of work', 'Give up', 'Give up', 'Gave up', work],
  posts: ['Number of people', 'Number of people', '', '', (w, a) => heads(a.want)],
  station: ['Gangs', 'Where they go', 'Send', 'Sent', (w, a) => gang(w, a)],
  appoint: ['Choosing heads', 'Appoint', '', '', (w, a) => `${person(w, a) ?? 'A head'} for ${dept(a.dept)}`],
  dismiss: ['Choosing heads', 'Dismiss', 'Dismiss the head of', 'Dismissed the head of', (w, a) => dept(a.dept)],
  size: [
    ...['Number of people', 'Number of people', '', ''],
    (w, a) => `${a.want == null ? 'People' : many(a.dept, a.want)} for ${dept(a.dept)}`,
  ],
};
// 'Ernest Eversley's gang to Marrable'
const gang = (w, a) => {
  const g = w.econ.gangs?.find(g => g.id === a.gang),
    s = a.site && w.econ.sites.find(s => s.id === a.site),
    to = a.road ? ends(w, a) : a.place ? w.places[a.place]?.name : s ? work(w, a) : '';
  return `${g ? `${initialled(g.foreman)}’s gang` : 'a gang'}${to ? ` to ${to}` : ''}`;
};
const caller = (w, a) => w.econ.callers?.find(c => c.id === a.caller)?.name ?? 'a firm from Outside',
  dept = id => departments()[id]?.name ?? id,
  heads = want =>
    Object.entries(want ?? {})
      .map(([id, n]) => `${many(id, n)} for ${dept(id)}`)
      .join(', '),
  // Their name is in the record once they sit here, and until then the Chief of Staff's office knows it
  person = (w, a) =>
    Object.values(w.departments.of).find(d => d.head?.id === a.who)?.head.name ?? quote(w, 'appoint', a).name;
const DIG = {
    coal: 'colliery',
    ore: 'ore pit',
    clay: 'clay pit',
    stone: 'quarry',
    sand: 'sand pit',
    salt: 'salt works',
  },
  works = way => DIG[way] ?? way,
  house = (w, { building, buildings = [] }) => {
    const L = building ? [building] : buildings,
      b = w.buildings[L[0]];
    // 'Mend 2 houses', or what they are if they aren't all homes
    if (L.length > 1)
      return `${num(L.length)} ${L.every(id => w.buildings[id]?.use === 'home') ? 'houses' : 'buildings'}`;
    return A(b ? buildingName(w, b) : 'house').replace(/^an? the /, 'the ');
  },
  ground = (w, a) => (a.field ? 'a field' : w.plots[a.plot]?.building ? 'a building' : 'a plot');
// A project is called after what will stand there, and not after the loan or the letter that belongs to it:
// 'A brewery and streets for 24 homes', 'Hard stone, Marrable to Stennet, with Broome'
const LETTER = ['send', 'decline', 'admit', 'invite'];
const project = (w, a) => {
  if (a.say) return a.say;
  const L = (a.steps ?? []).filter(s => s.act !== 'borrow'),
    does = L.filter(s => !LETTER.includes(s.act)),
    N = [...new Set((does.length ? does : L).map(s => told(w, s.act, s.args).do.replace(/^(Build|Lay out|Buy) /, '')))],
    s =
      N.length > 3
        ? `${N.slice(0, 2).join(', ')} and more`
        : N.join(', ').replace(N.length > 1 ? /, ([^,]*)$/ : /$^/, ' and $1'),
    other = does.length && L.find(s => s.act === 'send');
  return s ? s[0].toUpperCase() + s.slice(1) + (other ? `, with ${whom(w, other.args)}` : '') : 'A project';
};
// In a narrow place: 'H. Hebblewhite'
export const initialled = name => name.replace(/^(\w)\w+ (?=\w)/, '$1. ');
export const short = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[,;.]$/, '') + '…');
export const say = (act, entry) => void (SAY[act] = entry);

const plain = s =>
  // What a mod brings is called as its words have it
  s.includes(':')
    ? G.name('acts', s)
    : s.replace(/([a-z])([A-Z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`).replace(/^./, c => c.toUpperCase());
export const called = act => SAY[act]?.[1] ?? plain(act),
  sums = act => SAY[act]?.[5] === '£';
export function told(w, act, args = {}) {
  const q = SAY[act],
    p =
      act === 'project'
        ? (args.place ?? placeOf(w, args.steps?.find(s => !['borrow', 'bond', 'send'].includes(s.act))?.args ?? {}))
        : placeOf(w, args),
    at = ['road', 'relay'].includes(act) || args.say ? '' : (w.places[p]?.name ?? ''); // it is in the words already
  let rest = '';
  try {
    rest = q ? q[4](w, args) : plain(act);
  } catch {
    rest = called(act); // what it was about is no longer in the record
  }
  return { do: [q?.[2], rest].filter(Boolean).join(' '), did: [q?.[3], rest].filter(Boolean).join(' '), at };
}
export function groups(id) {
  const G = new Map();
  const all = deeds(),
    // `size` is our own word about the clerks; the Chief of Staff has an act of their own for it, once there is one
    posts = all.some(a => a.name === 'posts'),
    // and so has what is spent on the roads, which is how many gangs there are
    OURS = ['size', 'spend'];
  for (const { name, dept } of all)
    if (dept === id && !(OURS.includes(name) && posts)) {
      const g = SAY[name]?.[0] ?? plain(name);
      (G.get(g) ?? G.set(g, []).get(g)).push(name);
    }
  return [...G].map(([name, acts]) => ({ name, acts }));
}

// Where a deed or a proposal is to be seen
const KINDS = { road: 'roads', building: 'buildings', plot: 'plots', field: 'fields', firm: 'firms', place: 'places' };
export function goes(w, { act, args = {}, made = {}, key = '' }) {
  const inner = (args.steps ?? []).map(s => s.args ?? {});
  for (const a of [made, args, ...inner])
    for (const [k, list] of Object.entries(KINDS)) {
      const it = typeof a[k] === 'string' && w[list]?.[a[k]];
      if (it && it.gone == null) return `${k}:${a[k]}`;
    }
  if (w.econ.callers?.some(c => c.id === args.caller)) return `caller:${args.caller}`;
  const site = made.site ?? args.site;
  if (site && w.econ.sites.some(s => s.id === site)) return `site:${site}`;
  if (args.letter || args.offer?.from) return `letter:${args.letter ?? args.offer.from}`;
  if (args.bargain || made.bargain) return `letter:${args.bargain ?? made.bargain}`;
  const [k, id] = key.split(':');
  if (k === 'site') return '';
  if (KINDS[k] && w[KINDS[k]]?.[id]) return key;
  if (args.dept) return `dept:${args.dept}`;
  return ['borrow', 'repay', 'rates', 'dues', 'spend'].includes(act) ? 'money:' : '';
}

// ---- The marks: a key, a pound, dividers on a plan, pick and shovel. One for whoever a mod brings
const MARK = {
  staff: 'M8 12.6a4.3 4.3 0 1 0-.1 0M11 11.4L20.6 21M17.4 17.8L20 15.2M14.8 15.2L16.8 13.2',
  finance:
    'M17 7.4C16.2 3.6 9.4 3.2 9.2 8.4 9.2 12 11.6 14.4 9.8 18.4 9 20 7.6 20.6 6.4 20.6 10 18.4 13 21.8 18 19.4M6.8 12.6H14.6',
  planning: 'M12 2.4V5.6M12 5.6L5.6 21M12 5.6L18.4 21M8.2 14.4Q12 17 15.8 14.4M9.9 5.6H14.1',
  works:
    'M4 21L17.2 7.8M10.8 4.6C15.4 4 20 8.6 19.4 13.2M20.4 21L11.4 12M4.2 8.6L8.6 4.2 11.4 7.2C11.6 9.6 9.6 11.6 7.2 11.4Z',
};
export const mark = (id, cls = '') =>
  `<svg class="crest ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${MARK[id] ?? 'M12 3L20 12 12 21 4 12Z'}"/></svg>`;
export { US };
