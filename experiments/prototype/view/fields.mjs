// The fields' numbers on the card, written again for another month.
import { fieldData } from '../kits/land-ground.mjs'; import { FIELD } from '../../buildings/shade.mjs'; import { GW } from '../../buildings/ground-gl.mjs';
export function sowRows(g, maps, month) {
  const gl = g.gl, a = new Float32Array(maps.fields.length * FIELD); maps.fields.forEach((f, i) => a.set(fieldData({ ...f, poly: { length: f.m } }, month, f.c), i * FIELD));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, maps.GF.tex); for (let k = 0, o = maps.GI[41]; k < a.length;) { const n = Math.min(a.length - k, GW - (o + k) % GW); gl.texSubImage2D(gl.TEXTURE_2D, 0, (o + k) % GW, (o + k) / GW | 0, n, 1, gl.RED, gl.FLOAT, a.subarray(k, k + n)); k += n; }
}
export const boxesOf = maps => maps.fields.map(f => f.box);
