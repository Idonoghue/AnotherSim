// What matters most in each department, first on its page (folder.mjs): in Finance the forecast, the money and the
// loans; in Economic Planning its plans and what each waits for, and how the towns stand; in Works the gangs, and the
// state of roads and streets; with the Chief of Staff the posts and who heads what. A department that came with a mod
// has its own line of what it is doing and nothing else.
//   matters(desk, id)   { top, side }: html, the first across the whole sheet, the second beside the decisions
// Every line that has a place or a paper leads to it (data-go, as jumpTo() in main.mjs takes it). Bars are left empty
// here, as canvases that draw.mjs fills: data-bar, 0 to 1, and data-tone.
import { doneIn, jobs, still, title, where } from '../build/hand.mjs';
import { state } from '../figures/read.mjs';
import { portrait } from '../portraits/index.mjs';
import { count, esc, num, owner, pounds, US, when } from '../words.mjs';
import { sees } from './ahead.mjs';
import { filled } from './chair.mjs';
import { crew } from './crew.mjs';
import { abilitiesOf, books, costs, departments, office } from './read.mjs';
import { mark, short } from './words.mjs';

const head = (t, more = '') => `<h3>${esc(t)}${more}</h3>`,
  lead = (go, html, cls = '') =>
    go ? `<button type="button" class="lead ${cls}" data-go="${esc(go)}">${html}</button>` : html,
  none = t => `<p class="rest">${esc(t)}</p>`,
  bar = (v, tone) =>
    `<canvas class="bar" data-bar="${Math.round(v * 1000) / 1000}" data-tone="${tone}" aria-hidden="true"></canvas>`;

// ---- Finance
function finance(desk) {
  const w = desk.w,
    B = books(w),
    // spare: what is left over in a month without building, as everybody here reckons it (sim/departments/judge.mjs)
    spare = B.income - B.outgo - B.service,
    row = (k, v, cls = '') => `<tr class="${cls}"><th scope="row">${k}</th><td>${v}</td></tr>`,
    L = w.econ.loans.filter(l => l.to === US).sort((a, b) => b.left - a.left),
    lent = l =>
      l.due
        ? `Bonds, due ${when(l.due, true)}`
        : l.from === 'pool'
          ? 'Savings bank'
          : l.from === 'outside'
            ? 'Lenders Outside'
            : esc(owner(w, l.from)),
    most = 4,
    drawn = (w.econ.history ?? []).filter(h => h.cash != null).length > 5;
  return {
    top: drawn
      ? `${head(sees(w) ? 'Money in hand, and the forecast' : 'Money in hand')}<figure class="plate" data-paper="plate:hand.plain" data-chart tabindex="0" aria-label="Money in hand, and as Finance foresees it, month by month. Left and right arrows read each month."></figure><p class="read" role="status" data-read data-paper="strip:money"></p>`
      : '',
    side: `${head('Each month')}<table class="sums">${row('Comes in', pounds(B.income))}${row('Goes out', pounds(B.outgo))}${row('Loans take', pounds(B.service))}${row(spare < 0 ? 'Short' : 'Left over', pounds(Math.abs(spare)), spare < 0 ? 'total down' : 'total')}</table>
      ${head('Loans')}${
        L.length
          ? `<table class="sums loans5"><thead><tr><th scope="col">Lent by</th><th scope="col">Rate</th><th scope="col">A month</th><th scope="col">Owed</th></tr></thead>${L.slice(
              0,
              most,
            )
              .map(
                l =>
                  `<tr><th scope="row">${lent(l)}</th><td>${+l.rate.toFixed(1)}%</td><td>${pounds(l.each + (l.left * l.rate) / 1200)}</td><td>${pounds(l.left)}</td></tr>`,
              )
              .join('')}</table>${L.length > most ? none(`${count(L.length - most, 'smaller loan')} besides.`) : ''}`
          : none('None.')
      }<p class="links"><button type="button" class="link" data-go="money:">Open the cash book</button></p>`,
  };
}

// ---- Economic Planning. What a plan waits for is its state, as at the head of sim/departments/planning.mjs
const STATE = {
  drawing: p => [`Being drawn up${p.ready ? `, ready in ${when(p.ready)}` : ''}`, 'even'],
  saving: () => ['Waits for money', 'wait'],
  asked: () => ['Waits for your signature', 'sign'],
  waiting: () => ['Waits until its street is finished', 'wait'],
};
function planning(desk) {
  const w = desk.w,
    D = office(w),
    P = (D.of.planning.notes.plans ?? []).map(p => {
      const [says, cls] = (STATE[p.state] ?? (() => [p.state, 'even']))(p),
        m = p.marks?.find(m => m.plot || m.firm),
        go =
          p.state === 'asked' && D.proposals.some(q => q.id === p.proposal)
            ? `proposal:${p.proposal}`
            : m
              ? m.plot
                ? `plot:${m.plot}`
                : `firm:${m.firm}`
              : p.place && `place:${p.place}`;
      return { what: p.say, why: p.why, cost: p.cost, says, cls, go };
    }),
    firms = (w.econ.callers ?? []).map(c => ({
      ...{ what: `${c.name} would come here`, why: '', says: 'Waits for an answer', cls: 'sign', go: `caller:${c.id}` },
    })),
    asked = (w.econ.asked ?? []).map(a => ({
      ...{ what: `Ground at ${w.places[a.place]?.name} for a ${a.way}`, why: 'We have written to firms Outside.' },
      ...{ says: 'Waits for a firm to write', cls: 'wait', go: a.plot && `plot:${a.plot}` },
    })),
    all = [...P, ...firms, ...asked],
    most = 5,
    H = w.econ.history?.at(-1)?.places ?? {},
    towns = Object.values(w.places)
      .filter(p => H[p.id])
      .sort((a, b) => H[b.id].people - H[a.id].people);
  return {
    top: `${head('Plans')}${
      all.length
        ? `<table class="plans5"><thead><tr><th scope="col">Plan</th><th scope="col">Cost</th><th scope="col">State</th></tr></thead>${all
            .slice(0, most)
            .map(
              q =>
                `<tr><th scope="row">${lead(q.go, esc(short(q.what, 58)))}${q.why ? `<small>${esc(short(q.why, 84))}</small>` : ''}</th><td>${q.cost ? pounds(q.cost) : ''}</td><td class="${q.cls}">${esc(q.says)}</td></tr>`,
            )
            .join('')}</table>${all.length > most ? none(`${all.length - most} more.`) : ''}`
        : none('None at present.')
    }`,
    side: `${head('Towns')}<table class="sums towns5"><thead><tr><th scope="col">Town</th><th scope="col">People</th><th scope="col">Empty homes</th><th scope="col">Out of work</th></tr></thead>${towns
      .slice(0, 7)
      .map(p => {
        const h = H[p.id],
          idle = Math.round(w.econ.at?.[p.id]?.idle ?? h.idle ?? 0);
        return `<tr><th scope="row">${lead(`place:${p.id}`, esc(p.name))}</th><td>${num(h.people)}</td><td${h.empty < 1 ? ' class="down"' : ''}>${num(h.empty)}</td><td${idle > 0.08 * h.people ? ' class="down"' : ''}>${num(idle)}</td></tr>`;
      })
      .join('')}</table>`,
  };
}

// ---- Works
const TONE = { Good: 'good', Fair: 'fair', Rutted: 'poor', 'Very bad': 'bad' };
function works(desk) {
  const w = desk.w,
    { gangs } = crew(w, 'works'),
    J = jobs(w).filter(j => j.ours),
    others = J.filter(j => !j.gangs), // what builders do, and what waits for a gang
    most = 6,
    roads = Object.values(w.roads)
      .filter(r => r.mode !== 'rail' && !r.shut && r.gone == null)
      .map(r => ({ go: `road:${r.id}`, name: `${w.places[r.a].name} to ${w.places[r.b].name}`, wear: r.wear || 0 })),
    by = {};
  for (const s of Object.values(w.streets ?? {})) {
    if (s.gone != null || s.road || s.far) continue;
    let long = 0;
    for (let i = 1; i < s.pts.length; i++)
      long += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
    const q = (by[s.place] ??= { sum: 0, long: 0 });
    q.sum += long * (s.wear || 0);
    q.long += long;
  }
  const streets = Object.entries(by).map(([id, q]) => ({
      ...{ go: `place:${id}`, name: w.places[id].name, wear: q.sum / (q.long || 1) },
    })),
    list = (L, most) =>
      L.length
        ? `<table class="wears">${L.sort((a, b) => b.wear - a.wear)
            .slice(0, most)
            .map(
              q =>
                `<tr><th scope="row">${lead(q.go, esc(q.name))}</th><td>${bar(1 - q.wear, TONE[state(q.wear)])}</td><td class="word">${state(q.wear)}</td></tr>`,
            )
            .join('')}</table>${L.length > most ? none(`${L.length - most} more, no worse.`) : ''}`
        : none('None.'),
    job = j => {
      const s = j.site,
        why = still(w, j);
      return `<tr><th scope="row">${lead(`site:${s.id}`, esc(title(s)))}</th><td>${esc(where(w, s))}</td><td>${bar(j.part, 'work')}</td><td class="${why ? 'wait' : 'even'}">${esc(why || (j.done ? `Done in ${doneIn(w, j)}` : 'Under way'))}</td></tr>`;
    };
  return {
    top: `${head('Gangs')}${
      gangs.length
        ? `<table class="jobs5 gangs5">${gangs.slice(0, most).map(gang).join('')}</table>${gangs.length > most ? none(`${count(gangs.length - most, 'more gang')}.`) : ''}`
        : none('None. Nobody mends the roads, and nothing can be laid.')
    }${others.length ? `${head('Other work in hand')}<table class="jobs5">${others.slice(0, 3).map(job).join('')}</table>${others.length > 3 ? none(`${others.length - 3} more.`) : ''}` : ''}`,
    side: `${head('Roads')}${list(roads, 6)}${head('Streets')}${list(streets, 4)}`,
  };
  // A gang as it stands in world.econ.gangs (contracts/departments.d.ts): who leads it, where it is and since when.
  // At a job it is until the job is done, and where somebody sent it for a year
  function gang(g) {
    const a = g.at,
      go = !a ? '' : a.kind === 'job' ? `site:${a.site}` : a.kind === 'road' ? `road:${a.road}` : `place:${a.place}`,
      j = a?.kind === 'job' && J.find(j => j.site.id === a.site),
      until = j?.done
        ? `Done in ${doneIn(w, j)}`
        : g.sent != null
          ? `Until ${when(g.sent + 12)}`
          : `Since ${when(g.since)}`;
    return `<tr><td class="men"><canvas data-men="${g.men}" role="img" aria-label="${count(g.men, 'man', 'men')}"></canvas></td><th scope="row">${esc(g.foreman)}</th><td>${lead(go, esc(g.doing))}</td><td class="even">${esc(until)}</td></tr>`;
  }
}

// ---- The Chief of Staff
function staff(desk) {
  const w = desk.w,
    D = office(w),
    L = Object.entries(departments());
  return {
    top: `${head('Posts')}<table class="jobs5 posts5"><thead><tr><th scope="col">Department</th><th scope="col">At work</th><th scope="col"></th><th scope="col">Number decided by</th></tr></thead>${L.map(
      ([id, e]) => {
        const c = crew(w, id);
        return `<tr><th scope="row"><button type="button" class="lead" data-cab="dept" data-dept="${esc(id)}">${mark(id)}${esc(e.name)}</button></th><td class="men"><canvas data-clerks="${esc(id)}" aria-hidden="true"></canvas></td><td>${esc(c.heard)}</td><td class="${c.fixed ? 'sign' : 'even'}">${c.fixed ? 'You' : esc(departments().staff.name)}</td></tr>`;
      },
    ).join('')}${Object.entries(D.away ?? {})
      .map(
        ([id, d]) =>
          `<tr><th scope="row">${mark(id)}${esc(d.name ?? short(id, 24))}</th><td class="sign">Its mod is missing</td><td>${count(d.staff, 'clerk')}</td><td><button type="button" class="link" data-cab="notice" data-dept="${esc(id)}">Give notice</button></td></tr>`,
      )
      .join('')}</table><p class="rest">The offices and the gangs cost ${pounds(costs(w))} a month.</p>`,
    side: `${head('Heads')}<table class="heads5">${L.map(([id, e]) => {
      const h = D.of[id].head,
        a = h && abilitiesOf(w, h).find(q => q.dept === id);
      return `<tr><td>${portrait(h, 'photo')}</td><th scope="row">${
        h
          ? `<button type="button" class="lead" data-cab="person" data-dept="${esc(id)}">${esc(h.name)}</button>`
          : filled()
            ? `<button type="button" class="lead down" data-cab="chair" data-dept="${esc(id)}">Empty. Choose a head</button>`
            : '<span class="down">Empty</span>'
      }<small>${esc(e.name)}</small></th><td class="word">${a ? esc(a.word) : ''}</td></tr>`;
    }).join('')}</table>`,
  };
}

const ALL = { finance, planning, works, staff };
export function matters(desk, id) {
  if (ALL[id]) return ALL[id](desk);
  const d = office(desk.w).of[id];
  return { top: `${head('At present')}${none(d.doing ? `${d.doing}.` : 'Nothing in hand.')}`, side: '' };
}
