// Where something in the paper lies, and the way there while the paper lies open at the side.
//   place(w, go, plots)   what go ('firm:x', 'road:y', 'several' with its plots) is about: { sel, town, near, marks,
//                         road, about }, or null if it is no place but a sheet of its own: a letter, the cash book
//   travel(game, P, l, r) the picture or the map goes there, so that it lies in the middle of what is free between the
//                         paper, which reaches l pixels from the left, and the sheet of details, r pixels from the
//                         right
// In 3D wherever there is a picture of the town, else on the map. A road is always shown on the map.
import { lies } from '../build/hand.mjs';
import { several } from './several.mjs';

const NEAR = 4.4, // pixels a metre on the ground: one plot with its neighbours
  TOWN = 2.6,
  FLAT = 1.2; // the nearest the map goes
export function place(w, go, plots) {
  if (go === 'several') {
    const all = several(w, plots);
    return (
      all && {
        ...{ sel: null, town: all.place, near: NEAR, about: all.plots },
        marks: all.plots.map(p => ({ poly: w.plots[p].poly })),
      }
    );
  }
  const i = go.indexOf(':'),
    [k, id] = [go.slice(0, i), go.slice(i + 1)];
  if (k === 'site') {
    const s = w.econ.sites.find(s => s.id === id),
      at = s && lies(w, s),
      [q] = Object.entries(at ?? {});
    return q ? place(w, q.join(':')) : null;
  }
  const sel = { [k]: id };
  if (k === 'road') return w.roads[id] ? { sel, road: id, marks: [{ road: id }] } : null;
  const b = k === 'firm' ? w.buildings[w.firms[id]?.building] : k === 'building' ? w.buildings[id] : null,
    plot = k === 'plot' ? id : b?.plot,
    p = k === 'field' ? w.fields[id] : w.plots[plot];
  if (p) return { sel, town: p.place, near: NEAR, marks: [{ poly: p.poly }], about: [p.id] };
  // A works that is gone, or the town itself
  const town = k === 'place' ? id : w.firms[id]?.place,
    t = w.places[town];
  if (!t || !['place', 'firm'].includes(k)) return null;
  const [x, y] = t.centre ?? [t.at[0] + t.W / 2, t.at[1] + t.D / 2];
  return { sel, town, near: TOWN, marks: [{ poly: [[x, y]] }] };
}

let last = 0;
export async function travel(game, P, l, r) {
  const { cam, desk, world: w } = game,
    n = ++last,
    hand = cam.hands,
    // The camera knows of papers at the left and the foot. What lies at the right moves the middle as far back
    cover = [Math.max(0, Math.round(l - r)), 0],
    // The cabinet reckons for its own papers how near is near enough for all of it to be seen
    frame = range =>
      desk.cabinet.beside.frame.call({ cam, desk, cover: [l + r, 0] }, [{ marks: P.marks }], 0.62, range),
    over = () => {
      const to = frame([0, P.near === TOWN ? 0.5 : FLAT]);
      if (cam.mode === 'map') return cam.fly({ ...to, cover }, 1100);
      cam.want.ppm = Math.max(cam.want.ppm, 1); // not as if a hand had drawn back
      desk.showMap(to.x, to.y, to.ppm, cover);
    };
  cam.want.cover = cover;
  if (!P.town || game.noView) return over();
  const to = frame([1.1, P.near]);
  if (cam.mode === '3d' && game.place === P.town) return cam.fly({ ...to, cover }, 1000);
  // Over the map first: the town may have to be drawn before it can be entered
  over();
  const there = await desk.go(P.town, to);
  if (!there && n === last && cam.hands === hand && cam.mode === 'map') over();
}
