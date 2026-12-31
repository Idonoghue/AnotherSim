// The sums that come out the same on every machine. JavaScript leaves the last digit of exp, log, sin, cos, tan, atan2,
// tanh, hypot, cbrt and powers to whoever built the browser or Node. These are made of + - * / and the square root
// alone, whose results are laid down to the last bit, and so is whatever is built from them. The method is that of
// fdlibm (Sun, 1993), as in most libraries: right to within a digit in the last place.
//   mend()     puts them in the place of Math's own, in this page, worker or process. Before anything else is loaded
//   mended()   has that been done here?
// x ** y can't be put right this way: it never asks Math. x ** 2 is safe everywhere, and rules write Math.pow for the
// rest (contracts/game.d.ts).
const F = new Float64Array(1),
  B = new Uint32Array(F.buffer), // [low, high] on every machine there is
  { abs, floor, sqrt } = Math;
const two = k => {
  // 2 to the k, exactly, for k from -1022 to 1023
  B[0] = 0;
  B[1] = (k + 1023) << 20;
  return F[0];
};
const LN2 = 6.93147180369123816e-1,
  LN2_ = 1.90821492927058770002e-10; // the rest of it

export function exp(x) {
  if (x !== x) return x;
  if (x > 709.782712893384) return Infinity;
  if (x < -745.1332191019411) return 0;
  const k = abs(x) > 0.34657359 ? floor(1.442695040888963387 * x + 0.5) : 0,
    hi = x - k * LN2,
    lo = k * LN2_,
    r = hi - lo,
    t = r * r,
    c =
      r -
      t *
        (1.66666666666666019037e-1 +
          t *
            (-2.77777777770155933842e-3 +
              t * (6.6137563214379343612e-5 + t * (-1.6533902205465251539e-6 + t * 4.13813679705723846039e-8)))),
    y = 1 - (lo - (r * c) / (2 - c) - hi);
  return k > 1023 ? y * two(1023) * 2 : k < -1021 ? y * two(k + 1000) * two(-1000) : y * two(k);
}
// x as m * 2 ** k with m from 0.7 to 1.4: [m, k]
let m0 = 0,
  k0 = 0;
const split = x => {
  let k = 0;
  if (x < 2.2250738585072014e-308) {
    x *= 18014398509481984;
    k = -54;
  }
  F[0] = x;
  const h = B[1],
    i = ((h & 0xfffff) + 0x95f64) & 0x100000;
  k += (h >> 20) - 1023 + (i >> 20);
  B[1] = (h & 0xfffff) | (i ^ 0x3ff00000);
  m0 = F[0];
  k0 = k;
};
// log(1 + f) - f + f * f / 2, over s = f / (2 + f)
const rest = s => {
  const z = s * s,
    w = z * z;
  return (
    w * (3.999999999940941908e-1 + w * (2.222219843214978396e-1 + w * 1.531383769920937332e-1)) +
    z *
      (6.66666666666673513e-1 +
        w * (2.857142874366239149e-1 + w * (1.818357216161805012e-1 + w * 1.479819860511658591e-1)))
  );
};
export function log(x) {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN;
  if (x === Infinity) return x;
  split(x);
  const k = k0,
    f = m0 - 1,
    s = f / (2 + f),
    h = 0.5 * f * f;
  return k * LN2 - (h - (s * (h + rest(s)) + k * LN2_) - f);
}
export function log2(x) {
  if (!(x > 0) || x === Infinity) return log(x);
  split(x);
  const k = k0;
  return m0 === 1 ? k : k + log(m0) * 1.442695040888963387;
}

// The product of two numbers and what is lost of it, without the help of the processor
let p0 = 0,
  p1 = 0;
const times = (a, b) => {
  const c = 134217729 * a,
    d = 134217729 * b,
    ah = c - (c - a),
    bh = d - (d - b),
    al = a - ah,
    bl = b - bh;
  p0 = a * b;
  p1 = al * bl - (p0 - ah * bh - al * bh - ah * bl);
};
export function pow(x, y) {
  if (y === 0) return 1;
  if (x !== x || y !== y) return NaN;
  if (y === 1) return x;
  if (y === 2) return x * x;
  if (y === 0.5 && x >= 0 && x < Infinity) return sqrt(x);
  const whole = floor(y) === y,
    odd = whole && abs(y) < 9007199254740992 && y % 2 !== 0;
  if (x < 0) return whole ? (odd ? -pow(-x, y) : pow(-x, y)) : x === -Infinity ? (y > 0 ? x * x : 0) : NaN;
  if (x === 0) return y > 0 ? (odd ? x : 0) : odd ? 1 / x : Infinity;
  if (x === 1) return 1;
  if (x === Infinity) return y > 0 ? x : 0;
  if (abs(y) === Infinity) return x > 1 === y > 0 ? Infinity : 0;
  // log x in two parts, a + b, good to some 80 bits; then e to the y (a + b)
  split(x);
  const k = k0,
    f = m0 - 1,
    d = 2 + f,
    s = f / d;
  times(s, d);
  const t = (f - p0 - p1 - s * (f - (d - 2))) / d, // s + t is f / (2 + f)
    // log m is 2 (s + t) + s rest(s), the first term exactly
    r = s * rest(s),
    e = k * LN2,
    h = 2 * s,
    a = e + h,
    b = (abs(e) > abs(h) ? e - a + h : h - a + e) + (2 * t + r + k * LN2_),
    A = a + b,
    C = a - A + b;
  times(y, A);
  const g = p0,
    l = p1 + y * C;
  if (g > 709.79) return Infinity;
  if (g < -745.2) return 0;
  const v = exp(g);
  return v + v * l;
}

const S = (x, y) => {
    const z = x * x,
      v = z * x,
      r =
        8.33333333332248946124e-3 +
        z *
          (-1.98412698298579493134e-4 +
            z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)));
    return x - (z * (0.5 * y - v * r) - y + v * 1.66666666666666324348e-1);
  },
  C = (x, y) => {
    const z = x * x,
      r =
        z *
        (4.16666666666666019037e-2 +
          z *
            (-1.38888888888741095749e-3 +
              z *
                (2.48015872894767294178e-5 +
                  z * (-2.75573143513906633035e-7 + z * (2.0875723212981748279e-9 - z * 1.13596475577881948265e-11))))),
      h = 0.5 * z,
      w = 1 - h;
    return w + (1 - w - h + (z * r - x * y));
  };
// x less so many quarters of a turn: what is left, in two parts, and which quarter. Beyond a million turns there is
// nothing sensible left of an angle
let a0 = 0,
  a1 = 0;
const quarter = x => {
  if (abs(x) <= 0.7853981633974483) {
    a0 = x;
    a1 = 0;
    return 0;
  }
  const n = floor(x * 0.6366197723675814 + 0.5),
    t = x - n * 1.57079632673412561417,
    w = n * 6.0771005063039659766e-11,
    r = t - w,
    v = n * 2.02226624879595063154e-21 - (t - r - w);
  a0 = r - v;
  a1 = r - a0 - v;
  return n & 3;
};
export const sin = x => {
  const q = quarter(x);
  return q === 0 ? S(a0, a1) : q === 1 ? C(a0, a1) : q === 2 ? -S(a0, a1) : -C(a0, a1);
};
export const cos = x => {
  const q = quarter(x);
  return q === 0 ? C(a0, a1) : q === 1 ? -S(a0, a1) : q === 2 ? -C(a0, a1) : S(a0, a1);
};
export const tan = x => {
  const q = quarter(x),
    s = S(a0, a1),
    c = C(a0, a1);
  return q & 1 ? -c / s : s / c;
};
const HI = [4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.570796326794896558],
  LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17],
  T = [
    3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.1111110405462355788e-1,
    9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2,
    4.97687799461593236017e-2, -3.6531572744216915527e-2, 1.62858201153657823623e-2,
  ];
export function atan(x) {
  if (x !== x) return x;
  const a = abs(x);
  let i = -1,
    v = a;
  if (a >= 2.4375) [i, v] = [3, -1 / a];
  else if (a >= 1.1875) [i, v] = [2, (a - 1.5) / (1 + 1.5 * a)];
  else if (a >= 0.6875) [i, v] = [1, (a - 1) / (a + 1)];
  else if (a >= 0.4375) [i, v] = [0, (2 * a - 1) / (2 + a)];
  const z = v * v;
  let r = 0;
  for (let k = 10; k >= 0; k--) r = T[k] + z * r;
  r = v * z * r;
  const o = i < 0 ? v - r : HI[i] - (r - LO[i] - v);
  return x < 0 ? -o : o;
}
export function atan2(y, x) {
  if (x !== x || y !== y) return NaN;
  const PI = 3.141592653589793,
    left = x < 0 || (x === 0 && 1 / x < 0),
    down = y < 0 || (y === 0 && 1 / y < 0);
  let a;
  if (y === 0) a = left ? PI : 0;
  else if (x === 0) a = PI / 2;
  else if (abs(x) === Infinity) a = abs(y) === Infinity ? (left ? (3 * PI) / 4 : PI / 4) : left ? PI : 0;
  else {
    a = atan(abs(y / x));
    if (left) a = PI - (a - 1.2246467991473531772e-16);
  }
  return down ? -a : a;
}
export function tanh(x) {
  const a = abs(x);
  if (a >= 22) return x < 0 ? -1 : 1;
  if (a < 1) {
    const z = x * x,
      up =
        1 +
        (z / 6) *
          (1 +
            (z / 20) *
              (1 + (z / 42) * (1 + (z / 72) * (1 + (z / 110) * (1 + (z / 156) * (1 + (z / 210) * (1 + z / 272))))))),
      e = exp(a);
    return (x * up) / (0.5 * (e + 1 / e));
  }
  const v = 1 - 2 / (exp(2 * a) + 1);
  return x < 0 ? -v : v;
}
export function hypot(...L) {
  // two numbers nearly always. Without the greatest first there is nothing to keep it from running over
  let g = 0;
  for (const x of L) if (abs(x) > g || x !== x) g = abs(x);
  if (g === 0 || g === Infinity || g !== g) return g;
  if (g > 1e150 || g < 1e-150) {
    let s = 0;
    for (const x of L) s += (x / g) * (x / g);
    return g * sqrt(s);
  }
  let s = 0;
  for (const x of L) s += x * x;
  return sqrt(s);
}
export function cbrt(x) {
  if (x === 0 || x !== x || abs(x) === Infinity) return x;
  const a = abs(x);
  let r = exp(log(a) / 3);
  r -= (r * r * r - a) / (3 * r * r);
  return x < 0 ? -r : r;
}

export const SUMS = { exp, log, log2, sin, cos, tan, atan, atan2, tanh, hypot, cbrt, pow };
export const mend = () => {
  Object.assign(Math, SUMS);
};
export const mended = () => Math.exp === exp;
