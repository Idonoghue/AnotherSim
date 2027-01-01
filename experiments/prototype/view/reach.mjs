// How far do the shadows reach? For tests: from what the shaders are given for a frame, says how much of the window
// lies beyond every shadow map, where a shadow would stop short. The same sums as sunlight() in gl.mjs, on a grid of
// the window.
// The light of the whole place knows only what stands in the place itself, so beyond `own`, the box of its drawing, it
// doesn't count.
//   lights: the third thing stage.draw() is given. at(u, v): the spot of land under a point of the window, both from -1
//   to 1. Returns { bare: the share of the window without any shadow map, coarse: the share lit by a coarser one than
//   the light round the camera }
const far = (M, [x, y, z]) =>
  Math.max(...[0, 1, 2].map(i => Math.abs(M[i] * x + M[4 + i] * y + M[8 + i] * z + M[12 + i])));
export function shadowReach(L, at, own, whole, n = 12) {
  let bare = 0,
    coarse = 0,
    all = 0;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const p = at((i / n) * 2 - 1, (j / n) * 2 - 1),
        one = far(L.sunM, p),
        two = far(L.sunM2, p),
        three = L.back ? far(L.sunM3, p) : 9;
      all++;
      const fine = (L.rims[0] > 0 && one < 0.97) || (L.rims[1] > 0 && L.close < 1 && two < 0.97);
      if (!fine) coarse++;
      const knows = (T, e) =>
        e < 0.97 && (T !== whole || (p[0] > own[0] && p[1] > own[1] && p[0] < own[2] && p[1] < own[3]));
      if (
        !fine &&
        !(
          (L.rims[0] <= 0 && knows(L.sunT, one)) ||
          (L.rims[1] <= 0 && knows(L.sunT2, two)) ||
          (L.back && knows(L.sunT3, three))
        )
      )
        bare++;
    }
  return { bare: bare / all, coarse: coarse / all };
}

// By which shadow maps is the spot p lit, as sunlight() in gl.mjs shares them out? fine: by a light round the camera,
// coarse: by any other, bare: by none, so that nothing throws a shadow there. Together they are 1.
// sharp: by maps fine enough for the shadow of a trunk, whichever they are. is: says so of a map.
const step = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function litBy(L, p, own, whole, is = () => false) {
  const one = far(L.sunM, p),
    two = far(L.sunM2, p),
    a = L.rims[0] > 0 ? 1 - step(0.9, 0.97, one) : 1,
    b = L.rims[1] > 0 && L.close < 1 ? 1 - step(0.9, 0.97, two) : 1,
    k = L.close >= 1 ? a : L.close > 0 ? (a * L.close) / Math.max(a * L.close + b * (1 - L.close), 1e-4) : 0,
    both = L.back ? Math.max(a, b) : 1,
    v = { fine: 0, coarse: 0, bare: 0, sharp: 0 },
    add = (T, rim, e, w) => {
      const knows = T !== whole || (p[0] > own[0] && p[1] > own[1] && p[0] < own[2] && p[1] < own[3]),
        on = knows ? w * (1 - step(0.97, 0.997, e)) : 0;
      v[rim > 0 ? 'fine' : 'coarse'] += on;
      v.bare += w - on;
      if (is(T)) v.sharp += on;
    };
  add(L.sunT, L.rims[0], one, k * both);
  add(L.sunT2, L.rims[1], two, (1 - k) * both);
  if (both < 1) add(L.sunT3, 0, far(L.sunM3, p), 1 - both);
  return v;
}
