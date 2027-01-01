// Is a game its seed and the list of what was done in it?   node tools/replay-check.mjs [seed]
// Ten years with a player who does everything the game allows, twice over, answers letters, writes some of their own,
// and leaves papers about on the desk. It is saved and opened twice on the way, as somebody would who plays three
// evenings. Then it is played again from the seed and the list, in one go.
import '../fake.mjs';
import * as R from '../record.mjs';
import { act, acts, begin, can, list, quote } from '../core/door.mjs';
import { open, write } from '../core/save.mjs';
import { ACTS } from '../sim/acts.mjs';
import { month, ready, start } from '../sim/index.mjs';
import { allMoney, pay, unit } from '../sim/money.mjs';
import { seen, unread } from '../trade/gazette.mjs';
import { opinion } from '../trade/garside.mjs';
import * as O from '../trade/offers.mjs';
import { load } from '../world/make.mjs';
import { deeds, first, less } from './golden/deeds.mjs';
import { parted, replay } from './replay.mjs';

const seed = +(process.argv[2] || 1),
  YEARS = 10,
  OPENED = [41, 77];
let bad = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more ? `: ${more}` : ''}`);
};
// Enough to try everything with. It comes from Outside, so that the sums still add up
acts({ gift: { does: (w, { much }) => void pay(w, 'outside', 'administration', much, 'a gift for a trial') } });

let w = start(JSON.parse(JSON.stringify(await load(seed))));
begin(w);
act(w, 'gift', { much: 80000 });
const done = {},
  signed = [],
  saves = [];
let D = deeds(w),
  turn = 0;
const send = offer => {
  const r = act(w, 'send', { offer });
  if (r.ok) signed.push(r.bargain.id);
  return r;
};
const answer = l => {
  act(w, 'read', { letter: l.id });
  const way = ['sign', 'alter', 'decline', 'leave', 'alter', 'sign'][turn++ % 6],
    stamp = (word, on) => act(w, 'desk', { letter: l.id, change: { marks: [...(l.desk?.marks ?? []), { word, on }] } });
  if (turn % 3 === 0)
    act(w, 'desk', { letter: l.id, change: { garside: { t: w.t, text: opinion(w, l) }, draft: less(l.offer) } });
  if (way === 'sign') {
    stamp('agreed', 1);
    send({ ...l.offer, from: l.id });
  }
  if (way === 'decline') {
    stamp('declined');
    act(w, 'decline', { letter: l.id });
  }
  if (way !== 'alter') return;
  const r = send({ ...less(l.offer), from: l.id });
  act(w, 'desk', {
    letter: l.id,
    change: { reply: { says: r.answer?.says, terms: r.answer?.terms, t: w.t }, draft: null },
  });
  if (!r.ok && r.answer?.terms) send({ ...r.answer.terms, from: l.id });
};
const t0 = performance.now();
for (let t = 0; t < 12 * YEARS; t++) {
  if (t === 60) D = { ...deeds(w), second: true }; // and all of it again
  for (const x of D.todo) {
    if (x.done || t - (D.second ? 60 : 0) < x[0]) continue;
    const args = x[2]();
    if (!args || Object.values(args).some(v => v === undefined)) continue;
    x.done = act(w, x[1], args).ok || (x.tried = (x.tried || 0) + 1) > 8;
    if (x.done) done[x[1]] = (done[x[1]] || 0) + 1;
  }
  if (t % 7 === 3) {
    const { offer } = first(w, (t - 3) / 7);
    if (offer) {
      act(w, 'draft', { to: offer.to, paper: { t, draft: offer } });
      const r = send(offer);
      if (r.ok) act(w, 'draft', { to: offer.to, paper: null });
      else if (r.answer?.terms) send(r.answer.terms);
    }
  }
  if (t % 40 === 39) {
    const running = O.bargains(w).find(b => b.state === 'running' && signed.includes(b.id));
    if (running) act(w, 'leave', { bargain: running.id });
  }
  month(w, { due: O.post });
  for (const l of O.letters(w)) if (l.read == null) answer(l);
  for (const e of unread(w).slice(0, 3)) seen(w, e);
  if (OPENED.includes(w.t)) {
    // Closed for the night, and opened again
    const text = write(w),
      save = open(text);
    saves.push(text);
    w = save.world;
    ready(w, save.format);
    begin(w, save);
    const was = D;
    D = deeds(w);
    for (const [i, x] of was.todo.entries()) Object.assign(D.todo[i], x, { 2: D.todo[i][2] });
    D.second = was.second;
  }
}
const played = performance.now() - t0,
  text = write(w),
  save = open(text),
  { commands } = list(w),
  missed = [...ACTS, 'send', 'decline', 'leave', 'read', 'desk', 'draft'].filter(
    k => !commands.some(c => c.act === k && !c.no),
  );
console.log(`Seed ${seed}, ${YEARS} years`);
ok(
  'the player has done everything there is',
  !missed.length,
  missed.length
    ? `never ${missed.join(', ')}`
    : `${commands.length} things, ${commands.filter(c => c.no).length} of them refused, ${Math.round(JSON.stringify(commands).length / 1024)} kB of a save of ${Math.round(text.length / 1024)}`,
);
ok('the record and the money agree', !R.check(w).length && Math.abs(allMoney(w)) < 0.01, R.check(w)[0]);

const show = L =>
  L.slice(0, 4)
    .map(d => `${d.at}: ${JSON.stringify(d.was)?.slice(0, 60)} against ${JSON.stringify(d.is)?.slice(0, 60)}`)
    .join('; ');
const again = async (what, earlier) => {
  const t = performance.now(),
    { w: v, commands: L, odd } = await replay(save, earlier),
    off = parted(save.world, v);
  ok(
    what,
    !off.length && !odd.length && JSON.stringify(L) === JSON.stringify(save.commands),
    off.length || odd.length
      ? show(off) + odd.map(c => ` ${c.t} ${c.act}: ${c.why}`).join('')
      : `${((performance.now() - t) / 1000).toFixed(1)} s, and it was ${(played / 1000).toFixed(1)}`,
  );
};
await again('played again from the seed it is the same world');
for (const s of saves) await again(`and from the save of month ${open(s).world.t}`, open(s));

// Somebody who decides while the month turns, as the Administration's departments will: by the world and the seed
// alone.
// A replay leaves it to them, and would notice if they came to another decision
{
  const clerk = most => w => {
    const give = (name, args) => act(w, name, args, 'dept:works'),
      cash = w.parties.administration.cash;
    if (w.t % 6 === 2) give('spend', { roads: Math.min(most, Math.round(cash / 200)) });
    const l = Object.values(w.roads).find(l => quote(w, 'road', { road: l.id, mode: 'road' }).ok);
    if (l && w.t % 12 === 7) give('road', { road: l.id, mode: 'road' });
    if (w.t % 24 === 9) give('stopWork', { site: 'nowhere' });
    const o = O.letters(w).find(l => l.t < w.t);
    if (o) act(w, unit(w, w.t, 'clerk', o.id) < 0.5 ? 'decline' : 'leave', { letter: o.id }, 'dept:planning');
  };
  const due = most => w => {
      O.post(w);
      clerk(most)(w);
    },
    v = start(JSON.parse(JSON.stringify(await load(seed))));
  begin(v);
  for (let t = 0; t < 40; t++) {
    if (t === 5) act(v, 'rates', { rate: 0.4 });
    if (t === 20) act(v, 'borrow', { amount: 1500, months: 120 });
    month(v, { due: due(90) });
  }
  const s = open(write(v)),
    inside = s.commands.filter(c => c.inside),
    a = await replay(s, undefined, due(90));
  ok(
    'what was decided while the month turned is not given again, and comes about by itself',
    inside.length > 8 &&
      inside.every(c => /^dept:/.test(c.by)) &&
      inside.some(c => c.no) &&
      s.commands.filter(c => !c.by).length === 2 &&
      !parted(s.world, a.w).length &&
      !a.odd.length &&
      JSON.stringify(a.commands) === JSON.stringify(s.commands),
    show(parted(s.world, a.w)) || `${inside.length} things given by two departments, 2 by the player`,
  );
  const b = await replay(s, undefined, due(70)),
    [q] = b.odd;
  ok(
    'and if they decide otherwise the replay says where',
    !!q && q.act === 'spend',
    q && `month ${q.t}, ${q.by}: ${q.act}, ${q.why}`,
  );
  let why = '';
  try {
    month(v, { due: w => act(w, 'rates', { rate: 0.1 }) });
  } catch (e) {
    why = e.message;
  }
  ok('nobody gives a command in the month without a name', /who gives this command/.test(why));
  const of = can(),
    none = of.filter(a => !a.dept).map(a => a.name);
  ok(
    "every act is some department's matter, but for papers, years, packs and what is said to the departments",
    none.every(k =>
      [
        ...['read', 'desk', 'draft', 'freeze', 'letGo', 'packs', 'gift'],
        ...['sign', 'refuse', 'leaveTo', 'brief', 'handBack'],
      ].includes(k),
    ) && of.length - none.length >= 25,
    ['staff', 'finance', 'planning', 'works']
      .map(
        d =>
          `${d}: ${of
            .filter(a => a.dept === d)
            .map(a => a.name)
            .join(' ')}`,
      )
      .join('; '),
  );
}

// Whoever goes round the door is found
{
  const v = open(text);
  v.world.parties.averill.cash += 1;
  const { w: u } = await replay(v, open(saves[1])),
    off = parted(v.world, u);
  ok('a pound that came round the door is missed', off.length === 1 && off[0].at === 'parties.averill.cash', show(off));
}
// A question costs nothing and changes nothing
{
  const before = JSON.stringify(w),
    n = commands.length;
  for (const k of ACTS) quote(w, k, {});
  quote(w, 'layOut', { place: 'holm', homes: 8 });
  ok('asking what it would cost changes nothing', JSON.stringify(w) === before && list(w).commands.length === n);
}
console.log(bad ? `${bad} WRONG` : 'All good');
process.exit(bad ? 1 : 0);
