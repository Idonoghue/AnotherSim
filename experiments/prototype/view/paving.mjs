// Streets and roads laid anew since their place was drawn up. In the finished drawing (the bake) every piece of street
// has its surface, its wear, its footway and its kerb in one number, and this puts another number there. It asks what
// lies there by the record and changes what doesn't, so a saved game and another game go the same way.
//   repave(town, at, place, world) -> how many pieces have changed
import { GW } from '../../buildings/ground-gl.mjs';
import { STREETS, code } from '../../buildings/shade.mjs';
import { laidIn } from '../world/paving.mjs';
const PIECE = 14, // numbers that the drawing has for a piece: from x y, to x y, half its width, ..., 11: the code
  ONWARD = 32768, // and above the code, whether the ruts run on at its ends
  NEAR = 1.2;
const surfaceOf = v => (v - 16) & 15;

const off = (x, y, a, b) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
};
const far = (x, y, L, most) => {
  let d = most;
  for (let i = 1; i < L.length; i++) d = Math.min(d, off(x, y, L[i - 1], L[i]));
  return d;
};
// Whose each piece is: the street that both its ends lie on. The drawing doesn't say
function whose(town, [ox, oy], place, w) {
  const { F, GI } = town.ground,
    lines = [
      ...Object.values(w.streets).filter(s => (s.place === place || s.far) && s.gone == null),
      ...Object.values(w.roads),
    ].map(s => {
      const pts = s.pts.map(p => [p[0] - ox, p[1] - oy]),
        [X, Y] = [0, 1].map(k => pts.map(p => p[k]));
      return {
        ...{ id: s.id, road: !!w.roads[s.id], pts, cls: s.cls ?? 'road' },
        box: [Math.min(...X) - NEAR, Math.min(...Y) - NEAR, Math.max(...X) + NEAR, Math.max(...Y) + NEAR],
      };
    }),
    [, , X1, Y1] = town.inner,
    L = [];
  for (let k = GI[18]; k + PIECE <= GI[19]; k += PIECE) {
    const [ax, ay, bx, by] = F.subarray(k, k + 4),
      x = (ax + bx) / 2,
      y = (ay + by) / 2;
    let best = null,
      bd = 2 * NEAR;
    for (const s of lines) {
      const B = s.box;
      if (x < B[0] || y < B[1] || x > B[2] || y > B[3]) continue;
      const d = far(ax, ay, s.pts, NEAR) + far(bx, by, s.pts, NEAR);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (best)
      L.push({
        k,
        id: best.id,
        road: best.road,
        was: F[k + 11],
        beyond: x < 0 || y < 0 || x > X1 || y > Y1,
        cls: best.cls,
      });
  }
  return L;
}

export function repave(town, at, place, w) {
  const laid = [...Object.values(w.streets).filter(s => s.place === place || s.far), ...Object.values(w.roads)]
    .filter(s => s.made && s.gone == null)
    .map(s => s.id + s.surface + Math.round((s.wear || 0) * 4))
    .join();
  if ((town.laid ?? '') === laid) return 0; // as it was drawn, or as it was last put
  town.laid = laid;
  const { ground, maps, g } = town,
    { F, GI } = ground,
    gl = g.gl;
  town.ways ??= whose(town, at, place, w);
  let n = 0;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, maps.GF.tex);
  for (const { k, id, road, was, beyond, cls } of town.ways) {
    const s = (road ? w.roads : w.streets)[id],
      same = !s || s.gone != null || STREETS.indexOf(s.surface) === surfaceOf(was % ONWARD),
      v = same ? was : code(laidIn(place, { walk: 1.6, ...s, cls }, beyond)) + ONWARD * Math.floor(was / ONWARD),
      i = k + 11;
    if (F[i] === v) continue;
    F[i] = v;
    g.send(i % GW, (i / GW) | 0, 1, 1, gl.RED, gl.FLOAT, F.subarray(i, i + 1));
    const r = F[k + 4] + F[k + 5] + 1.5,
      [X, Y] = [0, 1].map(o => [F[k + o], F[k + 2 + o]]),
      box = [Math.min(...X) - r, Math.min(...Y) - r, Math.max(...X) + r, Math.max(...Y) + r];
    g.land?.touch(town, box);
    town.tell(
      [box[0], box[1], town.low ?? -50],
      [box[2], box[3], town.height((X[0] + X[1]) / 2, (Y[0] + Y[1]) / 2) + 1],
    );
    n++;
  }
  return n;
}
