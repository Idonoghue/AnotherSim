// A line of points to go along, smoothed at its corners: open or closed. at(s, o) fills o with x, y and a. Cheap, for
// whatever works its way over a field, a road or the railway.
export class Track {
  constructor(P, { loop = false, step = 1.5, smooth = 2 } = {}) {
    const all = loop ? [...P, P[0]] : P,
      S = [0];
    for (let i = 1; i < all.length; i++)
      S.push(S[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
    const L0 = S.at(-1),
      n = Math.max(3, Math.ceil(L0 / step) + 1);
    let X = new Float64Array(n),
      Y = new Float64Array(n),
      k = 1;
    for (let i = 0; i < n; i++) {
      const s = (L0 * i) / (n - 1);
      while (k < all.length - 1 && S[k] < s) k++;
      const t = (s - S[k - 1]) / (S[k] - S[k - 1] || 1);
      X[i] = all[k - 1][0] + (all[k][0] - all[k - 1][0]) * t;
      Y[i] = all[k - 1][1] + (all[k][1] - all[k - 1][1]) * t;
    }
    for (let r = 0; r < smooth; r++) {
      const A = X.slice(),
        B = Y.slice();
      for (let i = loop ? 0 : 1; i < n - 1; i++) {
        const p = i ? i - 1 : n - 2;
        X[i] = (A[p] + 2 * A[i] + A[i + 1]) / 4;
        Y[i] = (B[p] + 2 * B[i] + B[i + 1]) / 4;
      }
      if (loop) {
        X[n - 1] = X[0];
        Y[n - 1] = Y[0];
      }
    }
    const C = new Float64Array(n);
    for (let i = 1; i < n; i++) C[i] = C[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
    Object.assign(this, { X, Y, S: C, n, L: C[n - 1], loop });
  }
  at(s, o) {
    const { X, Y, S, n, L } = this;
    if (this.loop) s = ((s % L) + L) % L;
    else s = Math.max(0, Math.min(L, s));
    let i = Math.min(n - 2, Math.floor((s / L) * (n - 1)));
    while (i > 0 && S[i] > s) i--;
    while (i < n - 2 && S[i + 1] < s) i++;
    const t = (s - S[i]) / (S[i + 1] - S[i] || 1);
    o.x = X[i] + (X[i + 1] - X[i]) * t;
    o.y = Y[i] + (Y[i + 1] - Y[i]) * t;
    o.a = Math.atan2(Y[i + 1] - Y[i], X[i + 1] - X[i]);
    return o;
  }
}
export const inPoly = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};
export const middle = P => [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
