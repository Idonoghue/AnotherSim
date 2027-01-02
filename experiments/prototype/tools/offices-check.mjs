// Departments that come with mods, and mods that stand for one of ours (contracts/departments.d.ts, Entry), in the
// running game: played through the door, saved and opened without the mod and with it again, and played again from the
// list.   node tools/offices-check.mjs
import './packs/present.mjs';
import { act, begin, can, list, quote } from '../core/door.mjs';
import { load } from '../core/packs.mjs';
import { open, reopen, write } from '../core/save.mjs';
import { deptOf, departments, handed, office } from '../sim/departments/index.mjs';
import '../sim/departments/all.mjs';
import { lenders } from '../sim/departments/finance-terms.mjs';
import { candidates } from '../sim/departments/heads.mjs';
import { payroll } from '../sim/departments/staff-clerks.mjs';
import { doorOf, trouble } from '../sim/mods.mjs';
import { month, ready, start } from '../sim/index.mjs';
import '../sim/clock.mjs';
import { allMoney, pay } from '../sim/money.mjs';
import { post } from '../trade/offers.mjs';
import { parted } from './replay.mjs';
import { raw } from './packs/economy.mjs';
import { pour } from './packs/pour.mjs';
import { tools } from './packs/check-with.mjs';

const copy = x => JSON.parse(JSON.stringify(x)),
  same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { base, MODS, head, ok, end } = await tools('relief-office', 'dear-money');
const OFFICE = 'relief-office:office',
  OURS = ['staff', 'finance', 'works', 'planning'];
// A mod that is only these departments
const mod = (id, offices, more = {}) => ({
  manifest: { id, name: id, version: '1.0.0', needs: { base: '1' }, ...more },
  scripts: Object.fromEntries(Object.entries(offices).map(([k, e]) => [`departments/${k}`, e])),
  words: {},
  dir: id,
});
const sorry = [];
trouble((id, e) => sorry.push(`${id}: ${e.message}`));
// What is told of these packs, and f(the loaded game) while they are played with
const loaded = packs => load([base, ...packs], { scenario: '1904' }),
  among = (packs, f) => {
    const G = loaded(packs),
      undo = packs.length ? pour(G) : () => {};
    sorry.length = 0;
    try {
      return f(G);
    } finally {
      undo();
    }
  };
const fresh = (set, { seed = 3, year } = {}) => {
    const w = copy(raw);
    w.seed = seed;
    if (year) w.starts = [year, 3];
    start(w);
    ready(w);
    begin(w);
    if (set) for (const dept of Object.keys(departments(w))) act(w, 'leaveTo', { dept, set });
    return w;
  },
  // late: what is so when the departments decide, after people have been hired
  on = (w, n, each, late) => {
    for (let i = 0; i < n; i++) {
      each?.(w, i);
      month(w, {
        due(w) {
          post(w);
          late?.(w);
        },
      });
    }
    return w;
  },
  // Nobody has work at Cray, and at Marrable half of them
  poor = w => {
    w.econ.at.cray.idle = w.econ.at.cray.want;
    w.econ.at.marrable.idle = w.econ.at.marrable.want / 2;
  },
  told = packs => loaded(packs).told.map(q => q.text);
const N = 30,
  plainly = on(fresh('run'), N);

head('Ours, through the packs');
among([mod('nothing', {})], () => {
  const w = on(fresh('run'), N);
  ok(`the same game for ${N} months, with everything left to them`, same(plainly, w), parted(plainly, w) ?? '');
});
{
  const heard = [],
    all = Object.fromEntries(
      OURS.map(id => [id, { instead: id, decide: (w, me, g, theirs) => (heard.push(id), theirs()) }]),
    );
  among([mod('all', all)], () => {
    const w = on(fresh('run'), N);
    ok('a mod stands for all four and lets each decide', same(plainly, w), parted(plainly, w) ?? '');
    ok('in their order', heard.slice(0, 5).join() === [...OURS, 'staff'].join(), heard.slice(0, 5).join(', '));
  });
}

head('One that is new');
among([MODS['relief-office']], G => {
  ok(
    'it loads',
    G.told.every(q => q.kind === 'note'),
    G.told.map(q => q.text).join('; '),
  );
  const w = fresh(),
    d = w.departments.of[OFFICE];
  ok(
    'it stands behind ours, with somebody at its head',
    Object.keys(departments(w)).join() === [...OURS, OFFICE].join() && !!d.head.name && d.staff >= 1,
    `${departments(w)[OFFICE].name}: ${d.head.name}, and ${d.staff} at work`,
  );
  const old = among([], () => fresh());
  ok(
    'nobody in the other offices is anybody else for it',
    OURS.every(id => old.departments.of[id].head.name === w.departments.of[id].head.name),
  );
  ok(
    'relief work is its matter now, and its own act too',
    deptOf(w, 'relief') === OFFICE && deptOf(w, 'relief-office:coals') === OFFICE && deptOf(w, 'build') === 'planning',
  );
  ok(
    'Economic Planning leaves that alone',
    (act(w, 'leaveTo', { dept: 'planning', set: 'run' }), handed(w, 'planning').setting('relief')) === 'hand' &&
      handed(w, 'planning').setting('build') === 'run' &&
      handed(w, OFFICE).setting('relief') === 'ask',
  );
  on(w, 9); // to December
  const cash = w.parties.administration.cash;
  on(w, 1, null, poor);
  const papers = w.departments.proposals.filter(p => p.dept === OFFICE);
  ok(
    'it asks first, and does nothing',
    papers.some(p => p.act === 'relief') &&
      papers.some(p => p.act === 'relief-office:coals') &&
      !w.econ.relief.length &&
      !w.departments.done.some(d => d.dept === OFFICE),
    papers.map(p => `${p.act} ${p.args.place}, £${Math.round(p.cost)}: ${p.why}`).join(' '),
  );
  const coals = papers.find(p => p.act === 'relief-office:coals'),
    q = quote(w, 'sign', { id: coals.id }),
    had = w.parties.administration.cash;
  act(w, 'sign', { id: coals.id });
  ok(
    'signed, it is done, for what was said',
    Math.abs(had - w.parties.administration.cash - q.cost) < 0.01 && Math.abs(allMoney(w)) < 0.01,
    `${q.why}, of £${Math.round(cash)}`,
  );
  ok(
    'and the news has it',
    w.econ.news.some(n => /^Coal has been given to/.test(n.text)),
    w.econ.news.at(-1).text,
  );
  const no = quote(w, 'relief-office:coals', { place: 'nowhere' });
  ok('its act refuses in words', !no.ok && no.why === 'There is no such place', no.why);
  act(w, 'leaveTo', { dept: OFFICE, set: 'run' });
  act(w, 'size', { dept: OFFICE, want: 6 });
  on(w, 3, null, poor);
  const D = w.departments.done.filter(d => d.dept === OFFICE && !d.signed);
  ok('left to it, it does both', new Set(D.map(d => d.act)).size === 2, D.map(d => d.act).join(', '));
  ok(
    'whoever writes an act can ask who sits there',
    same(doorOf(w).office(OFFICE), {
      able: handed(w, OFFICE).able,
      strength: handed(w, OFFICE).strength,
      head: w.departments.of[OFFICE].head.name,
      terms: {},
    }) && doorOf(w).office('moon') === null,
  );
  ok('nothing has failed', !sorry.length, sorry.join('; '));
});

head('Who sits there');
among([MODS['relief-office']], () => {
  // Each of those who could be had, appointed by hand: the clerk of the office and those from Outside
  const w = fresh(null),
    said = [],
    L = candidates(w, OFFICE).map(p => p.id);
  for (const who of L) {
    const v = copy(w);
    act(v, 'dismiss', { dept: OFFICE });
    const r = act(v, 'appoint', { dept: OFFICE, who });
    if (r?.ok === false || v.departments.of[OFFICE].head?.id !== who) said.push(`${who}: ${r?.why ?? 'not there'}`);
  }
  ok(
    'the player can appoint any of them',
    L.length > 1 && L.some(p => /^in:/.test(p)) && !said.length,
    said.join('; '),
  );
  act(w, 'dismiss', { dept: OFFICE });
  act(w, 'appoint', { dept: OFFICE, who: L.find(p => /^in:/.test(p)) });
  const next = candidates(w, OFFICE).find(p => /^in:/.test(p.id))?.id;
  ok('and the next clerk is somebody else', /^in:.*:\d+$/.test(next) && !L.includes(next), next);
});

head('With the years');
among([MODS['relief-office']], () => {
  const w = fresh(null, { year: 1929 }),
    was = departments(w)[OFFICE].name;
  on(w, 11);
  ok(
    'its name and its clerks go with them',
    was === 'Relief Office' &&
      departments(w)[OFFICE].name === 'Public Assistance' &&
      w.econ.news.some(n => n.text === 'Relief Office is now called Public Assistance'),
    w.econ.news.find(n => n.dept === OFFICE)?.text,
  );
});
{
  const housing = mod('housing', { homes: { name: 'Housing', years: { from: 1919 }, acts: ['build'], decide() {} } });
  among([housing], () => {
    const w = fresh(null, { year: 1918 }),
      none = !w.departments.of['housing:homes'] && deptOf(w, 'build') === 'planning';
    on(w, 9);
    const still = !w.departments.of['housing:homes'];
    on(w, 2);
    ok(
      'one that belongs to 1919 is set up in January 1919, and then it has its acts',
      none && still && !!w.departments.of['housing:homes']?.head && deptOf(w, 'build') === 'housing:homes',
      w.econ.news.find(n => n.dept === 'housing:homes')?.text,
    );
    const v = fresh(null, { year: 1918 });
    act(v, 'freeze', {});
    on(v, 14);
    ok('and never while the years are held back', !v.departments.of['housing:homes']);
  });
}

head('One that stands for ours');
{
  const dear = w => void (w.econ.bank = 6.5);
  among([MODS['dear-money']], () => {
    const w = fresh('run'),
      chair = w.departments.of.finance.head.name;
    ok(
      'the same chair, the same people',
      !w.departments.of['dear-money:finance'] && departments(w).finance.name === 'Finance',
      chair,
    );
    on(w, 6, w => void (w.econ.bank = 4));
    const v = among([], () => on(fresh('run'), 6, w => void (w.econ.bank = 4)));
    ok('in cheap years it is ours that decides', same(v, w), parted(v, w) ?? '');
    const from = list(w).commands.length;
    pay(w, 'outside', 'administration', 40000, 'a gift for a trial');
    act(w, 'leaveTo', { dept: 'finance', act: 'repay', set: 'run' }); // above £500 it asks otherwise
    on(w, 14, dear);
    const did = list(w)
      .commands.slice(from)
      .filter(c => c.by === 'dept:finance')
      .map(c => c.act);
    ok(
      'in dear ones it pays back and does nothing else',
      did.length > 0 &&
        did.every(a => a === 'repay') &&
        w.departments.of.finance.doing === 'Waiting for money to be cheaper',
      did.join(', '),
    );
  });
  const heard = [],
    one = id => mod(id, { finance: { instead: 'finance', decide: (w, me, g, theirs) => (heard.push(id), theirs()) } });
  among([one('one'), one('two')], G => {
    const w = on(fresh('run'), N);
    ok('two stand for Finance, and both have their turn', same(plainly, w), parted(plainly, w) ?? '');
    ok(
      'the later one first, and the list says so',
      heard.slice(0, 4).join() === 'two,one,two,one' &&
        G.told.some(q => /one and two both stand for the department finance/.test(q.text)),
      G.told.map(q => q.text).join('; '),
    );
  });
}

{
  const late = { instead: 'finance', years: { from: 1920 }, decide: (w, me) => void (me.dept.doing = 'Nothing') };
  among([mod('late', { finance: late })], () => {
    const w = on(fresh('run'), N);
    ok('one that belongs to 1920 leaves Finance alone until then', same(plainly, w), parted(plainly, w) ?? '');
    const v = on(fresh('run', { year: 1921 }), 2);
    ok('and then stands for it', v.departments.of.finance.doing === 'Nothing');
  });
}

head('Only numbers');
among([mod('kind-lenders', {}, { changes: { 'departments/finance': { clerks: 3, terms: { interest: 0 } } } })], () => {
  const w = fresh(),
    at = able => ((w.departments.of.finance.head.able.finance = able), lenders(w).base);
  ok('a mod without code changes what a head is worth', at(0.1) === at(0.9), `${at(0.1)}, ${at(0.9)}`);
  const { staff } = w.departments.of.finance;
  ok('and how many clerks there are', staff > plainly.departments.of.finance.staff, `${staff}`);
});

head('What fails');
{
  const breaks = { decide: () => null.x };
  among([mod('broken', { finance: { instead: 'finance', ...breaks } })], () => {
    const w = on(fresh('run'), N);
    ok('whoever it stood for decides', same(plainly, w), parted(plainly, w) ?? '');
    ok('and it is told once', sorry.length === 1 && /^broken:finance: /.test(sorry[0]), sorry.join('; '));
  });
  among([mod('broken', { board: { name: 'Board', first: () => null.x, ...breaks } })], () => {
    const w = on(fresh(), 3);
    ok('one of its own is left out, and has a head all the same', !!w.departments.of['broken:board'].head.name);
  });
  const grabs = {
      name: 'Board',
      decide(w, me, g) {
        w.departments.of['greedy:board'].set = 'run';
        w.departments.of.works.sets.road = 'run';
        w.departments.brief = { aim: 'grow' };
        me.tried = [
          me.put('leaveTo', { dept: 'works', set: 'run' }, { why: 'for a trial' }),
          g.act('sign', { id: 'p1' }),
        ];
        me.tried.push(g.act('project', { steps: [{ act: 'leaveTo', args: { dept: 'works', set: 'run' } }] }));
        seen.push(...me.tried.map(r => r.ok));
      },
    },
    seen = [];
  among([mod('greedy', { board: grabs })], () => {
    const w = fresh();
    act(w, 'leaveTo', { dept: 'staff', set: 'run' });
    on(w, 2);
    const { of } = w.departments;
    ok(
      'none gets anything left to it, or to another, by its own doing',
      of['greedy:board'].set === 'ask' &&
        !('road' in of.works.sets) &&
        of.works.set === 'ask' &&
        !('brief' in w.departments) &&
        seen.length === 6 &&
        !seen.some(Boolean),
      sorry.join('; '),
    );
  });
  const run = told([mod('hasty', { board: { set: 'run', decide() {} } })]);
  ok('none may begin by running things', /set: found "run"/.test(run[0]), run[0]);
  const sets = told([mod('hasty', {}, { changes: { 'departments/works': { sets: { road: 'run' } } } })]);
  ok('nor change ours so', /hasty.*sets\.road: found "run"/.test(sets[0]), sets[0]);
  const names = told([mod('odd', { board: { acts: ['releif'], decide() {} } })]);
  ok('an act that is not there', /found "releif".*Did you mean "relief"/.test(names[0]), names[0]);
  const both = told([mod('a', { x: { acts: ['relief'] } }), mod('b', { y: { acts: ['relief'] } })]);
  ok('two that want the same act', /a and b both look after relief.*it is theirs/.test(both[0]), both[0]);
}

head('A project of a mod, changed before it is signed');
{
  const boats = {
      name: 'Harbour Board',
      decide(w, me) {
        if (w.t !== 1) return;
        const boat = n => ({ act: 'quay:boat', args: { boats: n } });
        me.put(
          'project',
          { steps: [boat(2), { ...boat(1), needs: [0] }, boat(3)], say: 'Six boats' },
          { why: 'There is fish.', key: 'boats' },
        );
      },
      weigh(w, me, paper) {
        me.put('quay:boat', { boats: 99 }, { why: 'nothing may come of this' });
        me.notes.asked = true;
        const n = paper.args.steps.reduce((s, q) => s + q.args.boats, 0);
        return { brings: 12 * n, after: 3, say: `${n} boats` };
      },
    },
    boat = {
      dept: 'quay:board',
      vary: { boats: { lo: 1, hi: 9, what: 'boats' } },
      plan: (w, { boats: n }) => ({ cost: 40 * n, say: 'quay.boat', months: 3, do: () => ({ fleet: 'f' + n }) }),
    },
    thrift = { name: 'Thrift', objects: (w, me, paper) => (paper.cost > 200 ? 'We have no money for boats' : null) },
    quay = { ...mod('quay', { board: boats, thrift }), words: { en: { 'quay.boat': 'Boats' } } };
  quay.scripts['acts/boat'] = boat;
  among([quay], () => {
    const w = on(fresh('ask'), 2),
      p = w.departments.proposals.find(p => p.key === 'boats'),
      of = change => quote(w, 'sign', { id: p.id, ...(change ? { change } : {}) }),
      q = of(),
      less = of({ out: [0] }),
      more = of({ set: { 2: { boats: 4 } } });
    ok('its own head says what it will bring', q.ok && q.brings > 0 && q.after === 3, `${q.brings}`);
    ok('a step goes with the one it needs', less.args.steps.length === 1 && less.list[1].with === 0);
    ok('less of it brings less, and is called otherwise', less.brings < q.brings && less.args.say === '3 boats');
    ok(
      'another office of the mod is against what it costs, and then no longer',
      more.against.some(a => a.dept === 'quay:thrift') && !less.against.length,
      JSON.stringify(more.against),
    );
    ok('nothing comes of being asked', !w.departments.of['quay:board'].notes.asked && !sorry.length, sorry.join('; '));
    const r = act(w, 'sign', { id: p.id, change: { out: [0] } });
    ok('signed, it is done and written down', r.ok && w.departments.done.at(-1).changed === true);
  });
}

head('Without its mod, and with it again');
{
  let text, name, bill;
  among([MODS['relief-office']], () => {
    const w = fresh();
    act(w, 'packs', {
      packs: [
        { id: 'base', version: '1.0.0' },
        { id: 'relief-office', version: '1.0.0' },
      ],
    });
    on(w, 8);
    on(w, 2, null, poor);
    ok(
      'it has papers before us',
      w.departments.proposals.some(p => p.dept === OFFICE),
    );
    name = w.departments.of[OFFICE].head.name;
    bill = payroll(w);
    text = write(w);
  });
  const G = loaded([]),
    save = open(text),
    { game, told: says } = reopen(save, G, ['relief-office']),
    undo = pour(game),
    w = save.world;
  try {
    ready(w, save.format);
    begin(w, save);
    act(w, 'packs', { packs: [{ id: 'base', version: '1.0.0' }] });
    ok(
      'its room is empty, its papers are gone and its act is too',
      !w.departments.of[OFFICE] &&
        w.departments.away[OFFICE].head.name === name &&
        !w.departments.proposals.some(p => p.dept === OFFICE) &&
        !can().some(a => a.name === 'relief-office:coals') &&
        deptOf(w, 'relief') === 'planning',
      says.map(q => q.text).join('; '),
    );
    ok('its people are paid all the same', Math.abs(payroll(w) - bill) < 0.01, `£${bill.toFixed(0)} a month`);
    on(w, 5);
    text = write(w);
    ok(
      'they can be given notice',
      act(w, 'size', { dept: OFFICE, want: 0 }).ok && payroll(w) < bill && !w.departments.away[OFFICE],
    );
  } finally {
    undo();
  }
  const G2 = loaded([MODS['relief-office']]),
    again = open(text),
    back = pour(reopen(again, G2).game),
    v = again.world;
  try {
    ready(v, again.format);
    begin(v, again);
    act(v, 'packs', {
      packs: [
        { id: 'base', version: '1.0.0' },
        { id: 'relief-office', version: '1.0.0' },
      ],
    });
    ok(
      'with the mod again they go on where they were',
      v.departments.of[OFFICE].head.name === name && !v.departments.away && deptOf(v, 'relief') === OFFICE,
      name,
    );
    on(v, 3);
  } finally {
    back();
  }
}

head('Played again');
among([MODS['relief-office'], MODS['dear-money']], () => {
  const go = (w, todo) => {
      for (const c of todo) {
        on(w, c.t - w.t);
        act(w, c.act, c.args, c.by);
      }
      return on(w, 40 - w.t);
    },
    first = go(fresh(), [
      ...[OFFICE, 'finance', 'works'].map(dept => ({ t: 0, act: 'leaveTo', args: { dept, set: 'run' } })),
      { t: 7, act: 'relief', args: { place: 'cray', hands: 6, months: 4 } },
      { t: 12, act: 'relief-office:coals', args: { place: 'marrable' } },
      { t: 20, act: 'size', args: { dept: OFFICE, want: 4 } },
    ]),
    given = list(first).commands.filter(c => !c.inside),
    second = go(fresh(), given);
  ok('it is the same game', same(first, second) && same(list(first), list(second)), parted(first, second) ?? '');
  const by = list(first).commands.filter(c => c.by === 'dept:' + OFFICE).length;
  ok('with the new department at work in it', by > 0, `${by} things done by it`);
  ok('and no money from nowhere', Math.abs(allMoney(first)) < 0.01);
});
end();
