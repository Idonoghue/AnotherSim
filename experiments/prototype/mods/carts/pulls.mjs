// How hard a horse has to pull on each street of the towns: pounds of pull for each pound of cart, on the level and
// uphill. The streets' own `wear` never changes, so what tells them apart is what they are laid with and how they
// climb.
// A stretch that belongs to a road between towns is as worn as that road, and the road's wear does change.
export const HEAVY = 0.05; // a twentieth of the load: gravel in fair order, on the level
export const WORST = 0.1; // a tenth

// Sound, and worn to mud. General knowledge of old carriers' tables, rounded.
const LAID = {
  setts: [0.018, 0.03],
  brick: [0.018, 0.03],
  concrete: [0.015, 0.025],
  tar: [0.015, 0.03],
  cobbles: [0.03, 0.045],
  gravel: [0.022, 0.09],
  cinder: [0.03, 0.1],
  rubble: [0.04, 0.11],
  dirt: [0.045, 0.15],
  track: [0.05, 0.16],
};
const STEEP = 0.03; // 1 in 33: worth a word
const HILL = 40; // metres a climb has to last to count

/** The steepest 40 metres of it, or the whole street if it is shorter. @type {(pts: number[][]) => number} */
function climb(pts) {
  let most = 0,
    all = 0;
  for (let i = 1; i < pts.length; i++) {
    let far = 0;
    for (let j = i; j < pts.length && far < HILL; j++) {
      far += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      if (far >= HILL) most = Math.max(most, Math.abs(pts[j][2] - pts[i - 1][2]) / far);
    }
    all += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return all >= HILL ? most : Math.abs(pts[pts.length - 1][2] - pts[0][2]) / Math.max(all, 10);
}

/** Where in the town it is, from the middle: 'North-east'. @type {(pts: number[][], centre?: number[]) => string} */
function whereabouts(pts, centre) {
  if (!centre) return '';
  const [x, y] = pts[pts.length >> 1],
    e = x - centre[0],
    n = y - centre[1],
    far = Math.hypot(e, n);
  if (far < 80) return 'Middle';
  const ns = n > far * 0.38 ? 'north' : n < -far * 0.38 ? 'south' : '',
    ew = e > far * 0.38 ? 'east' : e < -far * 0.38 ? 'west' : '',
    says = [ns, ew].filter(Boolean).join('-');
  return says[0].toUpperCase() + says.slice(1);
}

/** Every street in a town, hardest first. Lanes only if something stands on them: the rest are tracks in the fields.
 *  @type {(world: import('../../contracts').World, game: import('../../contracts').Ask) => any[]} */
export function pulls(world, game) {
  /** @type {{ [street: string]: import('../../contracts').Plot[] }} */
  const on = {},
    outside = new Set();
  for (const p of game.plots())
    if (p.on && p.far) outside.add(p.on);
    else if (p.on) (on[p.on] ||= []).push(p);
  return Object.values(world.streets)
    .filter(s => s.gone == null && (on[s.id] || (s.cls !== 'lane' && !outside.has(s.id))))
    .map(s => {
      const laid = s.surface.split(':').pop() || s.surface,
        [sound, mud] = LAID[/** @type {keyof typeof LAID} */ (laid)] || LAID.gravel,
        wear = s.road ? world.roads[s.road].wear : s.wear,
        up = climb(s.pts),
        pull = sound + (mud - sound) * wear + up;
      return {
        street: s,
        plots: on[s.id] || [],
        pull,
        tone: pull >= WORST ? 'worst' : pull >= HEAVY ? 'heavy' : 'easy',
        name: s.name || whereabouts(s.pts, world.places[s.place].centre),
        says: [laid, up >= STEEP && `1 in ${Math.round(1 / up)}`].filter(Boolean).join(', '),
      };
    })
    .sort((a, b) => b.pull - a.pull || (a.street.id < b.street.id ? -1 : 1));
}
