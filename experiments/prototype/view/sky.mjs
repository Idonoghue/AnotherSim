// The hour and the time of year: where the sun stands, and what colour its light and the sky's are. Pure, so anybody
// may ask.
// skyAt(hour 0..24, month 0..12) -> { sun: direction towards the sun, or the moon at night; up: how high the true sun
// is, in degrees; L: the same numbers as LIGHT in buildings/light.mjs }
// dayLong(month): the hours from noon to sunset.
// L.low: how much warm haze lies in the distance, 1 under a low sun. It clears as the dusk goes over into moonlight.
// L.lamp: street lamps, L.win: how bright lit windows are. L.rooms: what share of the windows is lit, [downstairs,
// upstairs, in inns, in works].
// It is 1904: an oil lamp on the kitchen table and a candle on the stairs. A house has one or two windows lit, more of
// them upstairs towards bedtime, and by eleven it is dark. The inns shut at ten.
import { LIGHT } from '../../buildings/light.mjs';
const D = Math.PI / 180,
  cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// the days are as long as they are at 54 degrees north, but the sun stands as if a little further south, so that winter
// noon isn't all shadow
const LAT = 54,
  SHOWN = 46,
  SWING = 12;
// the hour a game opens at: the sun behind the left shoulder, as the pictures have always had it
export const NOONISH = 14;

// What the light looks like by the height of the sun, in degrees. Between two rows it is mixed.
const N = LIGHT.day,
  ROWS = [
    [-14, { sun: [0.31, 0.41, 0.66], sky: [0.205, 0.255, 0.43], lamp: 1.2, win: 1, refl: 0.1, sat: 0.98, sharp: 0.22 }],
    [-7, { sun: [0.12, 0.17, 0.32], sky: [0.205, 0.25, 0.42], lamp: 1.15, win: 1, refl: 0.22, sat: 1, sharp: 0.2 }],
    [-3, { sun: [0.0, 0.0, 0.0], sky: [0.5, 0.55, 0.86], lamp: 0.9, win: 0.9, refl: 0.42, sat: 1.05, sharp: 0.2 }],
    [0, { sun: [5, 2.5, 1.15], sky: [0.86, 0.86, 1.12], lamp: 0.5, win: 0.6, refl: 0.6, sat: 1.1, sharp: 0.18 }],
    [4, { sun: [8, 4.5, 1.85], sky: [0.78, 0.84, 1.16], lamp: 0.1, win: 0.35, refl: 0.8, sat: 1.14, sharp: 0.18 }],
    [12, { sun: [7, 4.95, 2.7], sky: [0.74, 0.78, 1.0], lamp: 0, win: 0.08, refl: 0.95, sat: 1.16, sharp: 0.18 }],
    [24, { sun: [3.7, 3.05, 2.25], sky: [0.68, 0.67, 0.78], lamp: 0, win: 0, refl: 0.92, sat: 1.18, sharp: 0.18 }],
    [36, { ...N }],
    [90, { ...N }],
  ];
export function lightAt(up) {
  let i = 1;
  while (i < ROWS.length - 1 && up > ROWS[i][0]) i++;
  const [a, A] = ROWS[i - 1],
    [b, B] = ROWS[i],
    t = cl((up - a) / (b - a)),
    o = {};
  for (const k of ['lamp', 'win', 'refl', 'sat', 'sharp']) o[k] = A[k] + (B[k] - A[k]) * t;
  o.sun = mix(A.sun, B.sun, t);
  o.sky = mix(A.sky, B.sky, t);
  return o;
}

const yearly = month => Math.sin(((month - 2.68) / 12) * 2 * Math.PI);
export const dayLong = month =>
  Math.acos(cl(-Math.tan(LAT * D) * Math.tan(23.4 * D * yearly(month)), -1, 1)) / (15 * D);
export function skyAt(hour, month) {
  const year = yearly(month),
    long = dayLong(month),
    tilt = SWING * D * year,
    half = Math.acos(cl(-Math.tan(SHOWN * D) * Math.tan(tilt), -1, 1));
  let h = ((hour - 12.1 + 36) % 24) - 12;
  // long: hours from noon to sunset
  const sg = h < 0 ? -1 : 1,
    a = Math.abs(h),
    H = sg * (a < long ? (a / long) * half : half + ((a - long) / (12 - long)) * (Math.PI - half));
  const place = H => {
      const s = Math.sin(SHOWN * D) * Math.sin(tilt) + Math.cos(SHOWN * D) * Math.cos(tilt) * Math.cos(H),
        up = Math.asin(s),
        east = -Math.cos(tilt) * Math.sin(H),
        north = (Math.sin(tilt) - Math.sin(SHOWN * D) * s) / Math.cos(SHOWN * D);
      return { up: up / D, az: Math.atan2(east, north) };
    },
    { up, az } = place(H),
    L = lightAt(up);
  // Early to bed: windows go out through the evening, and a few come on before dawn.
  const row = L => {
    let i = 1;
    while (i < L.length - 1 && hour > L[i][0]) i++;
    const [a, A] = L[i - 1],
      [b, B] = L[i];
    return A + (B - A) * cl((hour - a) / (b - a));
  };
  L.rooms = [
    row([
      [0, 0.006],
      [4.6, 0.01],
      [5.4, 0.16],
      [6.5, 0.3],
      [8, 0.24],
      [9.5, 0.12],
      [15, 0.12],
      [16.5, 0.4],
      [17.5, 0.6],
      [20.2, 0.58],
      [21, 0.42],
      [21.6, 0.26],
      [22.2, 0.09],
      [23, 0.012],
      [24, 0.006],
    ]),
    row([
      [0, 0.008],
      [4.6, 0.02],
      [5.3, 0.14],
      [6.4, 0.16],
      [7.5, 0.06],
      [9, 0.02],
      [17, 0.05],
      [19.5, 0.11],
      [20.8, 0.22],
      [21.6, 0.3],
      [22.3, 0.15],
      [23, 0.025],
      [24, 0.008],
    ]),
    row([
      [0, 0.02],
      [6, 0.1],
      [11, 0.3],
      [16, 0.6],
      [18, 0.86],
      [21.7, 0.9],
      [22, 0.4],
      [22.3, 0.1],
      [23, 0.03],
      [24, 0.02],
    ]),
    row([
      [0, 0.02],
      [5.4, 0.02],
      [5.9, 0.8],
      [8, 0.9],
      [16, 0.9],
      [17.8, 0.85],
      [18.3, 0.12],
      [19, 0.04],
      [24, 0.02],
    ]),
  ];
  const lit = [
    [0, 0.1],
    [1, 0.05],
    [4.5, 0.06],
    [5.5, 0.4],
    [7, 0.6],
    [9, 0.5],
    [15, 0.45],
    [17, 0.75],
    [20.5, 0.72],
    [22, 0.45],
    [23, 0.2],
    [24, 0.1],
  ];
  let i = 1;
  while (hour > lit[i][0]) i++;
  L.occ = lit[i - 1][1] + ((lit[i][1] - lit[i - 1][1]) * (hour - lit[i - 1][0])) / (lit[i][0] - lit[i - 1][0]);
  // At night the moon, high and to one side, so shapes still read. The change comes while neither gives any light:
  // nothing else may change with it, for the day goes through it at a walk.
  // Mornings are cooler and clearer than evenings.
  if (h < 0 && up < 24) {
    const k = cl((24 - up) / 16) * cl((up + 3) / 3);
    L.sun = L.sun.map((v, i) => v * (1 + k * [-0.12, 0.02, 0.34][i]));
    L.sky = L.sky.map((v, i) => v * (1 + k * [-0.04, 0.02, 0.06][i]));
  }
  L.round = hour > 12 ? cl((3.5 - up) / 6.5) : cl((1.5 - up) / 4);
  const day = up > -3,
    e = day ? Math.max(8.5, up) * D : 42 * D,
    z = day ? az : -118 * D;
  const tall = Math.sin(e),
    q = cl((0.5 - tall) / 0.34);
  L.low = day ? q * q * (3 - 2 * q) : cl(1 + (up + 3) / 5);
  return { sun: [Math.sin(z) * Math.cos(e), Math.cos(z) * Math.cos(e), Math.sin(e)], up, day, L };
}
