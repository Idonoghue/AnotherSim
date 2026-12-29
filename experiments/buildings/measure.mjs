// node measure.mjs <path to sharp package> <reference images...> -- compares out/variants with reference screenshots.
// References are not stored here: they are the official SimCity 4 screenshots from its Steam store page.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const [lib, ...refs] = process.argv.slice(2), sharp = createRequire(import.meta.url)(path.resolve(lib));
const lin = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, F = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
const lab = (r, g, b) => { r = lin(r); g = lin(g); b = lin(b); const x = F((.4124 * r + .3576 * g + .1805 * b) / .9505), y = F(.2126 * r + .7152 * g + .0722 * b), z = F((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
export async function stats(f) {
  const { data, info: { width: w, height: h } } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }), n = w * h, L = new Float32Array(n), s = { a: 0, b: 0, chroma: 0 }; let dk = [0, 0], nd = 0, br = 0, nb = 0;
  for (let i = 0; i < n; i++) { const [l, a, b] = lab(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]); L[i] = l; s.a += a / n; s.b += b / n; s.chroma += Math.hypot(a, b) / n; if (l < 28) { dk[1] += b; nd++; } if (l > 50) { br += b; nb++; } }
  const S = L.slice().sort(), q = p => S[Math.floor(p * (n - 1))]; let e = 0; for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x; e += Math.hypot(L[i + 1] - L[i], L[i + w] - L[i]); }
  return { dark: q(.05), mid: q(.5), light: q(.95), chroma: s.chroma, a: s.a, b: s.b, shadowB: dk[1] / Math.max(1, nd), lightB: br / Math.max(1, nb), detail: e / n };
}
const R = await Promise.all(refs.map(stats)), K = Object.keys(R[0]), mean = k => R.reduce((s, r) => s + r[k], 0) / R.length, sd = k => Math.sqrt(R.reduce((s, r) => s + (r[k] - mean(k)) ** 2, 0) / (R.length - 1));
const row = (n, o, z) => console.log(n.padEnd(14), ...K.map(k => o[k].toFixed(1).padStart(8)), z === undefined ? '' : z.toFixed(2).padStart(8)), Z = o => K.reduce((s, k) => s + Math.abs(o[k] - mean(k)) / sd(k), 0) / K.length;
console.log(''.padEnd(14), ...K.map(k => k.padStart(8)), '   avg z'); row('SC4 mean', Object.fromEntries(K.map(k => [k, mean(k)]))); row('SC4 spread', Object.fromEntries(K.map(k => [k, sd(k)])));
// Leave-one-out: how far a real screenshot sits from the others.
for (let i = 0; i < R.length; i++) { const o = R.filter((_, j) => j !== i), m = k => o.reduce((s, r) => s + r[k], 0) / o.length, d = k => Math.sqrt(o.reduce((s, r) => s + (r[k] - m(k)) ** 2, 0) / (o.length - 1)); row('  ' + path.basename(refs[i]), R[i], K.reduce((s, k) => s + Math.abs(R[i][k] - m(k)) / d(k), 0) / K.length); }
const G = {}; for (const f of fs.readdirSync('out/variants')) (G[f.replace(/^\d+-/, '').replace('.png', '')] ||= []).push(await stats('out/variants/' + f)); for (const [n, v] of Object.entries(G)) { const o = Object.fromEntries(K.map(k => [k, v.reduce((s, r) => s + r[k], 0) / v.length])); row(n, o, Z(o)); }
