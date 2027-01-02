// What colour things are, for every style that has colours: from the masks and a few colours noted for each person.
//   const c = coloured(s, v); c(i) -> [r, g, b, how much]
import { G, blur, clamp, hex, make, map, mix, mix3, noise, step } from './image.mjs';

export function coloured(s, v, { deep = 1 } = {}) {
  const { w, h } = v,
    t = v.g('full'),
    m = Object.fromEntries(['hair', 'beard', 'skin', 'linen', 'tie', 'coat', 'back', 'lips'].map((k) => [k, v.g(k)])),
    C = Object.fromEntries(['skinColour', 'hairColour', 'coatColour', 'tieColour', 'eyes', 'wall'].map((k) => [k, hex(s[k])])),
    spot = (p, r) => {
      const [x, y] = v.to(p),
        R = r * v.k;
      return (X, Y) => Math.exp(-((X - x) ** 2 + (Y - y) ** 2) / (2 * R * R));
    },
    mid = (a) => a.reduce((q, p) => [q[0] + p[0] / a.length, q[1] + p[1] / a.length], [0, 0]),
    M = s.marks,
    le = mid(M.leftEye),
    re = mid(M.rightEye),
    gap = re[0] - le[0],
    nose = M.nose[Math.floor(M.nose.length / 2)],
    blush = [spot([le[0] - gap * 0.08, le[1] + gap * 0.62], gap * 0.27), spot([re[0] + gap * 0.08, re[1] + gap * 0.62], gap * 0.27), spot([nose[0], nose[1] - 8], gap * 0.16)],
    iris = [spot(mid(M.leftPupil), 9), spot(mid(M.rightPupil), 9)];
  // Light falls warm and shadow is cool and deep, in every material by its own measure
  const body = (c, q, lift = 1) => {
    const d = [c[0] * 0.24, c[1] * 0.19, c[2] * 0.2],
      l = mix3(c, [1, 0.97, 0.9], 0.62 * lift);
    return q < 0.55 ? mix3(d, c, Math.pow(q / 0.55, 0.9)) : mix3(c, l, (q - 0.55) / 0.45);
  };
  return (i) => {
    const x = i % w,
      y = (i / w) | 0,
      q = t.d[i];
    let o = body(C.wall, 0.38 + 0.25 * q, 0.6),
      a = 0.5;
    const put = (k, c, n = 1) => {
      const z = clamp(m[k].d[i]);
      if (z > 0.003) ((o = mix3(o, c, z)), (a = mix(a, n, z)));
    };
    put('coat', body(C.coatColour, 0.1 + q * 0.8 * deep, 0.5), 0.8);
    put('tie', body(C.tieColour, 0.12 + q * 0.95, 0.6), 1);
    put('linen', mix3([0.45, 0.47, 0.52], [0.97, 0.94, 0.87], step(0.1, 0.9, q)), 0.5);
    if (m.skin.d[i] > 0.003) {
      const b = clamp(0.5 * (blush[0](x, y) + blush[1](x, y)) + 0.45 * blush[2](x, y));
      let c = body(C.skinColour, clamp(q * 1.02), 0.85);
      c = mix3(c, [c[0] * 1.02, c[1] * 0.78, c[2] * 0.74], b * 0.75);
      const e = clamp(iris[0](x, y) + iris[1](x, y));
      c = mix3(c, body(C.eyes, q * 0.9), step(0.3, 0.8, e) * 0.75);
      put('skin', c, 1);
      put('lips', body([0.72, 0.36, 0.32], clamp(q * 1.15), 0.4), 1);
    }
    put('hair', body(C.hairColour, q * 1.05 + 0.03, 0.55), 1);
    put('beard', body(mix3(C.hairColour, C.hairColour, 0), q * 1.02 + 0.03, 0.55), 1);
    return [o[0], o[1], o[2], a];
  };
}
