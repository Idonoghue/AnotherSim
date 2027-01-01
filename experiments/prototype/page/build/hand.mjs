// Work in hand: the list of our building jobs on the Build sheet, and the words for any job, ours or not, that the
// layer (page/layers/building.mjs) and the pointer show.
// Everything is read from sim/builders.mjs, once for each state of the world. Nothing here decides anything, and it
// runs in Node too.
import { can } from '../../core/door.mjs';
import { inHand, tally } from '../../sim/builders.mjs';
import { nameOf } from '../../sim/money.mjs';
import { esc, num, pounds, count, when, kitName, US } from '../words.mjs';
const cap = s => s[0].toUpperCase() + s.slice(1),
  WHAT = { streets: 'New streets', road: 'Road', mend: 'Repairs', grow: 'Extension', down: 'Pulling down' };
export const title = s =>
    WHAT[s.kind] ||
    (HOUSES.has(s.kit) && !s.name && !s.own
      ? kitName(s.kit, s.homes)
      : cap((s.what || 'work').replace(/^(an?|the) /i, ''))),
  HOUSES = new Set(['cottage', 'terrace', 'shop', 'inn', 'church', 'school', 'villa']);
export const where = (w, s) => {
  const r = s.kind === 'road' && w.roads[s.road];
  return r ? `${w.places[r.a].name} to ${w.places[r.b].name}` : w.places[s.place].name;
};
// The month the calendar shows when it is finished: the same months as in a quote and a contract
export const doneIn = (w, j, short) => (j.done ? when(w.t + j.done, short) : '');
export const still = (w, j) =>
  ({
    held: 'Stopped',
    money: 'No money',
    bricks: 'No bricks',
    builders: j.begins ? `No builders until ${when(w.t + j.begins)}` : 'No builders',
    // Economic Planning isn't ready with it, or every gang of ours is somewhere else
    papers: j.site.ready > w.t ? `Papers ready in ${when(j.site.ready)}` : 'Waits for its papers',
    gang: j.begins ? `No gang until ${when(w.t + j.begins)}` : 'No gang free',
  })[j.why] || '';
const men = j =>
  j.men || j.gangs
    ? [j.gangs ? count(j.gangs, 'gang') : count(j.men, 'builder'), j.hands ? count(j.hands, 'labourer') : '']
        .filter(Boolean)
        .join(', ')
    : '';

// Read again only when something has moved. Only a memory
let was = {};
export function jobs(w) {
  const at = [w.t, w.log.length, w.parties[US].cash, w.econ.sites.map(s => s.id + (s.held ? 'h' : '')).join()].join(
    '|',
  );
  return was.w === w && was.at === at ? was.L : (was = { w, at, L: inHand(w) }).L;
}
// Where a job lies: { plot } { building } or { road }, as main.mjs and the layers name things
export function lies(w, s) {
  if (s.kind === 'road') return { road: s.road };
  const b = s.building || (s.kind !== 'building' && w.firms[s.firm]?.building);
  return b ? { building: b } : s.plot || s.plots?.[0] ? { plot: s.plot || s.plots[0] } : null;
}
// What the pointer says over a building site: whose, what, how many at it and when it is done
export function tip(w, h) {
  const s = w.econ.sites.find(s =>
    h.road
      ? s.road === h.road
      : h.plot
        ? s.plot === h.plot || s.plots?.includes(h.plot)
        : h.building && lies(w, s)?.building === h.building,
  );
  if (!s) return '';
  const j = jobs(w).find(j => j.site === s);
  return `${title(s)}, ${j.ours ? 'ours' : `for ${s.payer === 'landlords' ? 'private landlords' : s.payer === 'outside' ? 'a company Outside' : nameOf(w, s.payer)}`}. ${still(w, j) || cap(men(j))}${j.done ? `. Done ${doneIn(w, j)}` : ''}`;
}

export function list(w) {
  const T = tally(w),
    L = jobs(w).filter(j => j.ours);
  let o = `<p>${num(T.all)} builder${T.all === 1 ? '' : 's'} in the region: ${num(T.ours)} on our work, ${num(T.others)} on others’, ${num(T.free)} free.</p><div class="inhand"><h3>Work in hand</h3><button data-press="sites" title="Everybody’s building, on the ground">Show</button></div>`;
  if (!L.length) return o + '<p>None.</p>';
  L.forEach((j, i) => {
    const s = j.site,
      up = L.slice(0, i)
        .reverse()
        .find(q => !q.site.held),
      why = still(w, j),
      part = Math.round(100 * j.part);
    o += `<div class="job${why ? ' still' : ''}"><button class="pick" data-job="${esc(s.id)}"><span>${doneIn(w, j, true) || '—'}</span>${esc(title(s))}<small>${esc(where(w, s))}</small><i class="done" style="--part:${part}%" role="img" aria-label="${part}% done"></i><small>${part}% done${men(j) ? `, ${men(j)}` : ''}${j.each > 0.5 ? `, ${pounds(j.each)} a month` : ''}</small>${why ? `<small class="bad">${esc(why)}</small>` : ''}</button><div class="turn">${up && !s.held ? `<button data-first="${esc(s.id)}" data-before="${esc(up.site.id)}">Sooner</button>` : ''}<button data-${s.held ? 'on' : 'stop'}="${esc(s.id)}">${s.held ? 'Go on' : 'Stop'}</button>${s.held && can().some(a => a.name === 'giveUp') ? `<button data-leave="${esc(s.id)}">Give up</button>` : ''}</div></div>`;
  });
  return o;
}
