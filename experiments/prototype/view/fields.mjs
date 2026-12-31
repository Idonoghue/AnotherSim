// The fields' numbers on the card, written again for another month.
import { fieldData, lookOf } from '../kits/land-ground.mjs';
import { FIELD } from '../../buildings/shade.mjs';
import { GW } from '../../buildings/ground-gl.mjs';
export function sowRows(g, maps, month) {
  const gl = g.gl,
    a = new Float32Array(maps.fields.length * FIELD);
  maps.fields.forEach((f, i) => a.set(fieldData({ ...f, poly: { length: f.m } }, month, f.c), i * FIELD));
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, maps.GF.tex);
  for (let k = 0, o = maps.GI[41]; k < a.length;) {
    const n = Math.min(a.length - k, GW - ((o + k) % GW));
    g.send((o + k) % GW, ((o + k) / GW) | 0, n, 1, gl.RED, gl.FLOAT, a.subarray(k, k + n));
    k += n;
  }
}
// Which fields look different in another month? Pasture never does, corn half the time. The others keep the paint they
// have, to the last bit: how they are coloured goes by the look too.
export const changed = (maps, from, to) =>
  maps.fields.filter(f => lookOf(f.crop, from, f.seed) !== lookOf(f.crop, to, f.seed));
// Where a field's corners lie, from the numbers its ground was packed with (F of packGround).
export const corners = (maps, F) => {
  if (maps.fields)
    maps.corners = F.slice(
      maps.GI[41],
      maps.fields.reduce((n, f) => Math.max(n, maps.GI[41] + f.c + f.m * 2), 0),
    );
  return maps;
};
// Does a field reach into a rectangle? Its box says yes much too often: most fields lie aslant.
export function reaches(maps, { c, m }, x0, y0, x1, y1) {
  const P = maps.corners;
  let odd = false;
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const ax = P[c + j * 2],
      ay = P[c + j * 2 + 1],
      bx = P[c + i * 2],
      by = P[c + i * 2 + 1];
    let t0 = 0,
      t1 = 1;
    const dx = bx - ax,
      dy = by - ay;
    // is the rectangle's corner inside?
    if (ay > y0 !== by > y0 && x0 < ((bx - ax) * (y0 - ay)) / (by - ay) + ax) odd = !odd;
    let out = false;
    for (const [p, q] of [
      [-dx, ax - x0],
      [dx, x1 - ax],
      [-dy, ay - y0],
      [dy, y1 - ay],
    ])
      if (p === 0) {
        if (q < 0) {
          out = true;
          break;
        }
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) {
            out = true;
            break;
          }
          if (r > t0) t0 = r;
        } else {
          if (r < t0) {
            out = true;
            break;
          }
          if (r < t1) t1 = r;
        }
      }
    if (!out) return true;
  }
  return odd;
}
