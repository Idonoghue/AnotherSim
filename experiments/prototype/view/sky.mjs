// The hour and the time of year: where the sun stands, and what colour its light and the sky's are. Pure, so anybody may ask.
// skyAt(hour 0..24, month 0..12) -> { sun: direction towards the sun, or the moon at night; up: how high the true sun is, in degrees; L: the same numbers as LIGHT in buildings/light.mjs }
// L.lamp: street lamps, L.win: how bright lit windows are, L.occ: what share of them is lit.
import { LIGHT } from '../../buildings/light.mjs';
const D = Math.PI / 180, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const LAT = 54, SHOWN = 46, SWING = 12; // the days are as long as they are at 54 degrees north, but the sun stands as if a little further south, so that winter noon isn't all shadow
export const NOONISH = 14; // the hour a game opens at: the sun behind the left shoulder, as the pictures have always had it

// What the light looks like by the height of the sun, in degrees. Between two rows it is mixed.
const N = LIGHT.day, ROWS = [
  [-14, { sun: [.25, .335, .55], sky: [.17, .215, .375], lamp: 1.2, win: 1, refl: .1, sat: .98, sharp: .22 }],
  [-7, { sun: [.12, .17, .32], sky: [.205, .25, .42], lamp: 1.15, win: 1, refl: .22, sat: 1, sharp: .2 }],
  [-3, { sun: [.0, .0, .0], sky: [.5, .55, .86], lamp: .9, win: .9, refl: .42, sat: 1.05, sharp: .2 }],
  [0, { sun: [5, 2.5, 1.15], sky: [.86, .86, 1.12], lamp: .5, win: .6, refl: .6, sat: 1.1, sharp: .18 }],
  [4, { sun: [8, 4.5, 1.85], sky: [.78, .84, 1.16], lamp: .1, win: .35, refl: .8, sat: 1.14, sharp: .18 }],
  [12, { sun: [7, 4.95, 2.7], sky: [.74, .78, 1.0], lamp: 0, win: .08, refl: .95, sat: 1.16, sharp: .18 }],
  [24, { sun: [3.7, 3.05, 2.25], sky: [.68, .67, .78], lamp: 0, win: 0, refl: .92, sat: 1.18, sharp: .18 }],
  [36, { ...N }], [90, { ...N }]];
export function lightAt(up) { let i = 1; while (i < ROWS.length - 1 && up > ROWS[i][0]) i++; const [a, A] = ROWS[i - 1], [b, B] = ROWS[i], t = cl((up - a) / (b - a)), o = {}; for (const k of ['lamp', 'win', 'refl', 'sat', 'sharp']) o[k] = A[k] + (B[k] - A[k]) * t; o.sun = mix(A.sun, B.sun, t); o.sky = mix(A.sky, B.sky, t); return o; }

export function skyAt(hour, month) {
  const year = Math.sin((month - 2.68) / 12 * 2 * Math.PI), long = Math.acos(cl(-Math.tan(LAT * D) * Math.tan(23.4 * D * year), -1, 1)) / (15 * D), tilt = SWING * D * year, half = Math.acos(cl(-Math.tan(SHOWN * D) * Math.tan(tilt), -1, 1));
  let h = ((hour - 12.1 + 36) % 24) - 12; const sg = h < 0 ? -1 : 1, a = Math.abs(h), H = sg * (a < long ? a / long * half : half + (a - long) / (12 - long) * (Math.PI - half)); // long: hours from noon to sunset
  const place = H => { const s = Math.sin(SHOWN * D) * Math.sin(tilt) + Math.cos(SHOWN * D) * Math.cos(tilt) * Math.cos(H), up = Math.asin(s), east = -Math.cos(tilt) * Math.sin(H), north = (Math.sin(tilt) - Math.sin(SHOWN * D) * s) / Math.cos(SHOWN * D); return { up: up / D, az: Math.atan2(east, north) }; }, { up, az } = place(H), L = lightAt(up);
  // Early to bed: windows go out through the evening, and a few come on before dawn.
  const lit = [[0, .1], [1, .05], [4.5, .06], [5.5, .4], [7, .6], [9, .5], [15, .45], [17, .75], [20.5, .72], [22, .45], [23, .2], [24, .1]]; let i = 1; while (hour > lit[i][0]) i++; L.occ = lit[i - 1][1] + (lit[i][1] - lit[i - 1][1]) * (hour - lit[i - 1][0]) / (lit[i][0] - lit[i - 1][0]);
  // At night the moon, high and to one side, so shapes still read. The change comes while neither gives any light.
  // Mornings are cooler and clearer than evenings.
  if (h < 0 && up < 24) { const k = cl((24 - up) / 16) * (up > -3 ? 1 : 0); L.sun = L.sun.map((v, i) => v * (1 + k * [-.12, .02, .34][i])); L.sky = L.sky.map((v, i) => v * (1 + k * [-.04, .02, .06][i])); } const day = up > -3, e = day ? Math.max(8.5, up) * D : 42 * D, z = day ? az : -118 * D; return { sun: [Math.sin(z) * Math.cos(e), Math.cos(z) * Math.cos(e), Math.sin(e)], up, day, L };
}
