// A story about several houses or shops at once leads to all of them: where to look, and the plots to mark.
import { cap, few } from '../../trade/facts.mjs';
export function several(w, ids) {
  const P = [...new Set(ids)].map(p => w.plots[p]).filter(p => p && p.gone == null);
  if (!P.length) return null;
  const X = P.flatMap(p => p.poly.map(q => q[0])),
    Y = P.flatMap(p => p.poly.map(q => q[1])),
    here = [...new Set(P.map(p => p.place))];
  const [a, b, c, d] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
  return {
    ...{ place: here.length === 1 ? here[0] : null, x: (a + b) / 2, y: (c + d) / 2 },
    ppm: Math.max(
      here.length === 1 ? 1.1 : 0,
      Math.min(4.4, (innerWidth * 0.6) / (b - a), (innerHeight * 0.5) / (d - c)),
    ),
    plots: P.map(p => p.id),
    say: `${cap(few(P.length))} ${P.length > 1 ? 'places' : 'place'} in ${here.map(p => w.places[p].name).join(' and ')}, marked`,
  };
}
