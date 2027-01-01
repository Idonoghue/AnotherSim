// The sums that come out the same on every machine. JavaScript leaves the last digit of exp, log, sin, cos, tan, atan2,
// tanh, hypot, cbrt and powers to whoever built the browser or Node. These are made of + - * / and the square root
// alone, whose results are laid down to the last bit, and so is whatever is built from them. The method is that of
// fdlibm (Sun, 1993), as in most libraries: right to within a digit in the last place.
// Whatever decides what the world is, and whatever the golden record is made from, imports them from here;
// tools/sums.mjs
// finds what doesn't. Pictures may keep Math's own.
//   mend()     puts them in the place of Math's own, in this page, worker or process, for a mod's code, which imports
//              nothing. Before anything else is loaded
//   mended()   has that been done here?
// x ** y can't be put right that way: it never asks Math. x ** 2 is safe everywhere, and the rest is pow(x, y), or
// Math.pow in a mod (contracts/game.d.ts).
const F = new Float64Array(1),
  B = new Uint32Array(F.buffer), // [low, high] on every machine there is
  // What a helper gives back when it is more than one number: no helper makes anything that has to be cleared away
  // [0, 1]: split(), m and k. [2, 3]: times(). [4, 5]: quarter()
  G = new Float64Array(6),
  { abs, floor, sqrt } = Math;
// 2 to the k, exactly, for k from -1074 to 1023. From a list: put together out of two halves it would be as exact, but
// the processor waits whenever a whole number is read of which half has just been written
const TWO = new Float64Array(2098);
TWO[1074] = 1;
for (let k = 1; k < 1024; k++) TWO[1074 + k] = TWO[1073 + k] * 2;
for (let k = 1; k < 1075; k++) TWO[1074 - k] = TWO[1075 - k] / 2;
const two = k => TWO[k + 1074];
const LN2 = 6.93147180369123816e-1,
  LN2_ = 1.90821492927058770002e-10; // the rest of it

export const exp = x => power(x, 0);
// e to the x + more, where more is less than the last digit of x
function power(x, more) {
  if (x !== x) return x;
  if (x > 709.782712893384) return Infinity;
  if (x < -745.1332191019411) return 0;
  const k = abs(x) > 0.34657359 ? floor(1.442695040888963387 * x + 0.5) : 0,
    hi = x - k * LN2,
    lo = k * LN2_ - more,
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
// x as m * 2 ** k with m from 0.7 to 1.4
const split = x => {
  const small = x < 2.2250738585072014e-308,
    v = small ? x * 18014398509481984 : x;
  F[0] = v;
  const h = B[1],
    e = (h >> 20) - 1023 + ((((h & 0xfffff) + 0x95f64) & 0x100000) >> 20);
  G[0] = v * two(-e);
  G[1] = small ? e - 54 : e;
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
  const k = G[1],
    f = G[0] - 1,
    s = f / (2 + f),
    h = 0.5 * f * f;
  return k * LN2 - (h - (s * (h + rest(s)) + k * LN2_) - f);
}
export function log2(x) {
  if (!(x > 0) || x === Infinity) return log(x);
  split(x);
  const k = G[1],
    m = G[0];
  return m === 1 ? k : k + log(m) * 1.442695040888963387;
}

// The product of two numbers and what is lost of it, without the help of the processor
const times = (a, b) => {
  const c = 134217729 * a,
    d = 134217729 * b,
    ah = c - (c - a),
    bh = d - (d - b),
    al = a - ah,
    bl = b - bh;
  const p = a * b;
  G[2] = p;
  G[3] = al * bl - (p - ah * bh - al * bh - ah * bl);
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
  const k = G[1],
    f = G[0] - 1,
    d = 2 + f,
    s = f / d;
  times(s, d);
  const t = (f - G[2] - G[3] - s * (f - (d - 2))) / d, // s + t is f / (2 + f)
    // log m is 2 (s + t) + s rest(s), the first term exactly
    r = s * rest(s),
    e = k * LN2,
    h = 2 * s,
    a = e + h,
    b = (abs(e) > abs(h) ? e - a + h : h - a + e) + (2 * t + r + k * LN2_),
    A = a + b,
    C = a - A + b;
  times(y, A);
  return power(G[2], G[3] + y * C);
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
const quarter = x => {
  if (abs(x) <= 0.7853981633974483) {
    G[4] = x;
    G[5] = 0;
    return 0;
  }
  const n = floor(x * 0.6366197723675814 + 0.5),
    t = x - n * 1.57079632673412561417,
    w = n * 6.0771005063039659766e-11,
    r = t - w,
    v = n * 2.02226624879595063154e-21 - (t - r - w);
  const a = r - v;
  G[4] = a;
  G[5] = r - a - v;
  return n & 3;
};
export const sin = x => {
  const q = quarter(x),
    v = q & 1 ? C(G[4], G[5]) : S(G[4], G[5]);
  return q & 2 ? -v : v;
};
export const cos = x => {
  const q = quarter(x),
    v = q & 1 ? S(G[4], G[5]) : C(G[4], G[5]);
  return q === 1 || q === 2 ? -v : v;
};
export const tan = x => {
  const q = quarter(x),
    s = S(G[4], G[5]),
    c = C(G[4], G[5]);
  return q & 1 ? -c / s : s / c;
};
// atan(a + b) is atan(a) and a little; the four places a to start from
const HI = [4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.570796326794896558],
  LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
export function atan(x) {
  if (x !== x) return x;
  const a = abs(x),
    i = a >= 2.4375 ? 3 : a >= 1.1875 ? 2 : a >= 0.6875 ? 1 : a >= 0.4375 ? 0 : -1,
    v =
      i < 0
        ? a
        : i === 0
          ? (2 * a - 1) / (2 + a)
          : i === 1
            ? (a - 1) / (a + 1)
            : i === 2
              ? (a - 1.5) / (1 + 1.5 * a)
              : -1 / a,
    z = v * v;
  let r = 4.97687799461593236017e-2 + z * (-3.6531572744216915527e-2 + z * 1.62858201153657823623e-2);
  r = 6.66107313738753120669e-2 + z * (-5.83357013379057348645e-2 + z * r);
  r = 9.09088713343650656196e-2 + z * (-7.69187620504482999495e-2 + z * r);
  r = 1.42857142725034663711e-1 + z * (-1.1111110405462355788e-1 + z * r);
  r = v * z * (3.33333333333329318027e-1 + z * (-1.99999999998764832476e-1 + z * r));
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
export const asin = x => atan2(x, sqrt((1 - x) * (1 + x)));
export const acos = x => atan2(sqrt((1 - x) * (1 + x)), x);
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
// As Chrome and Node do it, to the last bit: every number over the greatest, and what each addition loses is carried on
// to the next. A town's streets are laid out by distances, and x * x + y * y under the root, which is as good, laid out
// other towns
export function hypot(x, y = 0, z = 0) {
  if (arguments.length > 3) return many(arguments);
  const a = abs(x),
    b = abs(y),
    c = abs(z),
    g = a > b ? (a > c ? a : c) : b > c ? b : c;
  if (a + b + c === 0) return 0; // two places that are one
  if (!(g > 0 && g < Infinity && a + b + c === a + b + c)) return many(arguments);
  const p = a / g,
    q = b / g,
    r = c / g,
    s = p * p,
    t = q * q,
    u = s + t;
  return sqrt(arguments.length < 3 ? u : u + (r * r - (u - s - t))) * g;
}
function many(L) {
  let g = 0,
    none = false;
  for (const x of L) {
    if (x !== x) none = true;
    if (abs(x) > g) g = abs(x);
  }
  if (g === Infinity) return g;
  if (none) return NaN;
  if (g === 0) return 0;
  let sum = 0,
    lost = 0;
  for (const x of L) {
    const n = abs(x) / g,
      more = n * n - lost,
      now = sum + more;
    lost = now - sum - more;
    sum = now;
  }
  return sqrt(sum) * g;
}
export function cbrt(x) {
  if (x === 0 || x !== x || abs(x) === Infinity) return x;
  const a = abs(x);
  let r = exp(log(a) / 3);
  r -= (r * r * r - a) / (3 * r * r);
  return x < 0 ? -r : r;
}

export const SUMS = { exp, log, log2, sin, cos, tan, atan, atan2, asin, acos, tanh, hypot, cbrt, pow };
export const mend = () => {
  Object.assign(Math, SUMS);
};
export const mended = () => Math.exp === exp;
