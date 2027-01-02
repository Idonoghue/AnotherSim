// Values between 0 and 1 that are spread evenly and change smoothly: for the lie of the land as for the grain of a
// wall.
//   noise(x, y, z)   one size of lumps, as large as the units
//   fbm(x, y, z)     three sizes of them laid over one another
const h3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const sm = t => t * t * (3 - 2 * t),
  lerp = (a, b, t) => a + (b - a) * t;
export function noise(x, y, z) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z),
    u = sm(x - X),
    v = sm(y - Y),
    w = sm(z - Z);
  return lerp(
    lerp(lerp(h3(X, Y, Z), h3(X + 1, Y, Z), u), lerp(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v),
    lerp(lerp(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), lerp(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v),
    w,
  );
}
export const fbm = (x, y, z) =>
  0.5 * noise(x, y, z) + 0.3 * noise(x * 2.1, y * 2.1, z * 2.1) + 0.2 * noise(x * 4.3, y * 4.3, z * 4.3);
