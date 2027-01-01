// Where a gang could be sent, in place of the decisions on the page of Works: the jobs that wait for one, the worst
// roads and the worst streets, each with what it would mean, in the words of the act's own quote (station, in
// sim/departments/works-acts.mjs). The first line leaves it to the head of Works again.
//   send(w, id)      the list for the gang with this id, or '' if there is no such gang any more
//   worn(w)          { roads, streets }: [{ id, go, name, wear }], the worst first
import { quote } from '../../core/door.mjs';
import { jobs, title, where } from '../build/hand.mjs';
import { esc } from '../words.mjs';
import { box } from './drawer.mjs';
import { office } from './read.mjs';

export function worn(w) {
  const by = {},
    worst = L => L.sort((a, b) => b.wear - a.wear);
  for (const s of Object.values(w.streets ?? {})) {
    if (s.gone != null || s.road || s.far) continue;
    let long = 0;
    for (let i = 1; i < s.pts.length; i++)
      long += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
    const q = (by[s.place] ??= { sum: 0, long: 0 });
    q.sum += long * (s.wear || 0);
    q.long += long;
  }
  return {
    roads: worst(
      Object.values(w.roads)
        .filter(r => r.mode !== 'rail' && !r.shut && r.gone == null)
        .map(r => ({
          ...{ id: r.id, go: `road:${r.id}`, name: `${w.places[r.a].name} to ${w.places[r.b].name}` },
          wear: r.wear || 0,
        })),
    ),
    streets: worst(
      Object.entries(by).map(([id, q]) => ({
        ...{ id, go: `place:${id}`, name: w.places[id].name, wear: q.sum / (q.long || 1) },
      })),
    ),
  };
}

const cap = s => s && s[0].toUpperCase() + s.slice(1),
  // 'Eversley and his men: mending the streets of Cray, for a year, ... . Nobody is then at ...': what is new in it
  means = why => cap(why.replace(/^[^:]*: /, '').replace(/^[^,]*, /, '')) + '.';

export function send(w, id) {
  const g = w.econ.gangs?.find(g => g.id === id);
  if (!g) return '';
  const { roads, streets } = worn(w),
    head = office(w).of.works?.head?.name ?? 'the senior foreman',
    at = g.sent == null ? null : g.at,
    here = a => !!at && (a.site ? at.site === a.site : a.road ? at.road === a.road && !at.site : at.place === a.place),
    opt = (name, args, on, what) => {
      const q = what ? { ok: true } : quote(w, 'station', { gang: id, ...args });
      return q.ok || on
        ? `<button type="button" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" class="opt${on ? ' on' : ''}" data-cab="station" data-gang="${esc(id)}" data-to="${esc(JSON.stringify(args))}">${box(on)}<b>${esc(name)}</b><small>${esc(what ?? (on ? `${g.doing}.` : means(q.why)))}</small></button>`
        : '';
    },
    to = (L, name) => L.map(q => opt(name(q), q.args, here(q.args))).join(''),
    J = jobs(w)
      .filter(j => j.ours)
      .map(j => ({ args: { site: j.site.id }, name: [title(j.site), where(w, j.site)].filter(Boolean).join(', ') })),
    R = roads.slice(0, 3).map(q => ({ args: { road: q.id }, name: q.name })),
    S = streets.slice(0, 3).map(q => ({ args: { place: q.id }, name: q.name }));
  return `<h3>Send ${esc(g.foreman)}’s gang</h3><div class="opts send" role="radiogroup" aria-label="Where to send them">${opt(`Wherever ${head} wants them`, {}, at == null, at == null ? `${g.doing}.` : 'They go by the head of Works again.')}${to(J, q => q.name)}${to(R, q => `Road, ${q.name}`)}${to(S, q => `Streets of ${q.name}`)}</div><p class="links"><button type="button" class="link" data-cab="decisions">Done</button></p>`;
}
