// A story about several houses or shops at once leads to all of them: the plots to mark, and their town if they all lie
// in
// one.
export function several(w, ids) {
  const P = [...new Set(ids)].map(p => w.plots[p]).filter(p => p && p.gone == null),
    here = new Set(P.map(p => p.place));
  return P.length ? { place: here.size === 1 ? P[0].place : null, plots: P.map(p => p.id) } : null;
}
