// Plain pictures of the region and its places, drawn without a browser.   node look.mjs region [out.png] [metres a
// pixel]   |   node look.mjs place <id> [out.png] [pixels a metre] [seed]
import fs from 'node:fs';
import path from 'node:path';
import { png } from '../../buildings/image.mjs';
import * as G from './region.mjs';
const OUT = path.join(import.meta.dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
export const canvas = (w, h) => {
  const data = new Uint8Array(w * h * 4).fill(255),
    set = (x, y, c, a = 1) => {
      x |= 0;
      y |= 0;
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const k = (y * w + x) * 4;
      for (let i = 0; i < 3; i++) data[k + i] = data[k + i] * (1 - a) + c[i] * a;
    };
  const poly = (P, c, a = 1) => {
    const Y = P.map(p => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(h - 1, Math.max(...Y)); y++) {
      const X = [];
      P.forEach((p, i) => {
        const q = P[(i + 1) % P.length];
        if (p[1] > y + 0.5 !== q[1] > y + 0.5) X.push(p[0] + ((q[0] - p[0]) * (y + 0.5 - p[1])) / (q[1] - p[1]));
      });
      X.sort((a, b) => a - b);
      for (let i = 1; i < X.length; i += 2)
        for (let x = Math.max(0, Math.round(X[i - 1])); x < Math.min(w, Math.round(X[i])); x++) set(x, y, c, a);
    }
  };
  const line = (P, r, c, a = 1) => {
    for (let i = 1; i < P.length; i++) {
      const [x0, y0] = P[i - 1],
        [x1, y1] = P[i],
        L = Math.hypot(x1 - x0, y1 - y0) || 1,
        nx = (-(y1 - y0) / L) * r,
        ny = ((x1 - x0) / L) * r;
      if (r < 0.8) {
        for (let t = 0; t <= L; t += 0.7) set(x0 + ((x1 - x0) * t) / L, y0 + ((y1 - y0) * t) / L, c, a);
        continue;
      }
      poly(
        [
          [x0 + nx, y0 + ny],
          [x1 + nx, y1 + ny],
          [x1 - nx, y1 - ny],
          [x0 - nx, y0 - ny],
        ],
        c,
        a,
      );
      if (a === 1)
        poly(
          Array.from({ length: 10 }, (_, q) => [x1 + r * Math.cos(q * 0.628), y1 + r * Math.sin(q * 0.628)]),
          c,
          a,
        );
    }
  };
  return { w, h, data, set, poly, line, save: f => png(f, { w, h, data }) };
};
const CROPS = {
  grain: [186, 176, 110],
  plough: [148, 122, 90],
  pasture: [130, 156, 88],
  roots: [116, 140, 80],
  hay: [168, 172, 102],
};
// Ground colours for any window. ppm: pixels a metre.
export function ground(c, x0, y1, ppm) {
  for (let j = 0; j < c.h; j++)
    for (let i = 0; i < c.w; i++) {
      const x = x0 + i / ppm,
        y = y1 - j / ppm,
        z = G.height(x, y),
        e = Math.max(4, 1 / ppm),
        sx = (G.height(x + e, y) - z) / e,
        sy = (G.height(x, y + e) - z) / e,
        lit = Math.max(0.55, Math.min(1.3, 1 + sx * 1.4 - sy * 1.4));
      let k = [134, 150, 94];
      const f = G.fieldAt(x, y),
        m = G.marsh(x, y),
        w = G.woods(x, y);
      if (z > 100) k = [146, 138, 100];
      if (f) k = CROPS[f.crop];
      if (m > 0.15) k = [118, 134, 104];
      if (w > 0.3) k = [84, 108, 66];
      if (G.wet(x, y)) k = [92, 124, 138];
      c.set(
        i,
        j,
        k.map(v => Math.min(255, v * (G.wet(x, y) ? 1 : lit))),
      );
    }
}
if (process.argv[2] === 'region') {
  const [, , , out = path.join(OUT, 'region.png'), mpp = 7] = process.argv,
    k = 1 / +mpp,
    c = canvas(Math.round(11000 * k), Math.round(8250 * k)),
    at = ([x, y]) => [x * k, (8250 - y) * k];
  ground(c, 0, 8250, k);
  for (const f of G.fields()) c.line([...f.poly, f.poly[0]].map(at), 0.5, [84, 98, 56], 0.8);
  for (const p of Object.values(G.ROADS)) c.line(p.map(at), Math.max(1.1, 6 * k), [214, 190, 140]);
  for (const p of Object.values(G.DRAWN)) c.line(p.map(at), 0.5, [190, 60, 50], 0.5);
  c.line(G.RAIL.map(at), 1.1, [40, 36, 34]);
  for (const p of Object.values(G.CENTRES)) {
    const [x, y] = at(p);
    c.poly(
      [
        [x - 6, y - 6],
        [x + 6, y - 6],
        [x + 6, y + 6],
        [x - 6, y + 6],
      ],
      [150, 50, 40],
    );
  }
  c.save(out);
  console.log(out, G.fields().length, 'fields', JSON.stringify(G.BRIDGES));
}
const KIT = {
    cottage: [176, 112, 84],
    terrace: [150, 78, 60],
    villa: [196, 150, 110],
    shop: [214, 160, 70],
    inn: [206, 120, 50],
    church: [104, 108, 124],
    school: [120, 90, 130],
    station: [90, 90, 90],
    market: [226, 210, 170],
    mill: [96, 70, 70],
    pit: [60, 56, 54],
    kiln: [170, 80, 50],
    foundry: [84, 74, 78],
    brewery: [140, 90, 60],
    farmyard: [128, 100, 60],
  },
  PAVE = {
    setts: [150, 146, 144],
    gravel: [206, 192, 160],
    cinder: [128, 118, 110],
    dirt: [168, 142, 104],
    brick: [170, 110, 90],
  };
if (process.argv[2] === 'place') {
  const [, , , id, out = path.join(OUT, `plan-${id}.png`), ppm = 2, seed = 1] = process.argv,
    { load } = await import('./make.mjs'),
    { fits } = await import('../core/room.mjs'),
    w = await load(+seed),
    P = w.places[id],
    k = +ppm,
    c = canvas(P.W * k, P.D * k),
    at = p => [(p[0] - P.at[0]) * k, (P.at[1] + P.D - p[1]) * k];
  ground(c, P.at[0], P.at[1] + P.D, k);
  for (const f of Object.values(w.fields))
    if (f.gone == null) c.line([...f.poly, f.poly[0]].map(at), 1, [84, 98, 56], 0.8);
  for (const s of Object.values(w.streets))
    if (s.place === id && s.gone == null) {
      c.line(s.pts.map(at), (s.w / 2 + s.walk) * k, [190, 180, 164]);
    }
  for (const s of Object.values(w.streets))
    if (s.place === id && s.gone == null)
      c.line(s.pts.map(at), (s.w / 2) * k, s.bridge ? [240, 236, 220] : PAVE[s.surface]);
  for (const p of Object.values(w.plots)) {
    if (p.place !== id || p.gone != null) continue;
    const Q = p.poly.map(at),
      b = w.buildings[p.building];
    c.poly(Q, b ? [150, 168, 104] : [238, 230, 196], 0.85);
    if (b) {
      const f = fits(b.kit, p.poly, p.street);
      if (f) {
        c.poly(f.Q.map(at), KIT[b.kit], 0.35);
        const [a, e, g, h] = f.Q,
          m = b.kit === 'market' ? 0.02 : 0.62,
          low = b.kit === 'terrace' ? 0 : 0.06;
        c.poly(
          [
            [a, e, low],
            [e, a, low],
            [g, h, 0],
            [h, g, 0],
          ].map(([p, q], i) => {
            const s = i < 2 ? p : [0, 1].map(z => (i === 2 ? e : a)[z] + (p[z] - (i === 2 ? e : a)[z]) * m);
            const o = i < 2 ? q : [0, 1].map(z => (i === 2 ? a : e)[z] + (q[z] - (i === 2 ? a : e)[z]) * m);
            return at([0, 1].map(z => s[z] + (o[z] - s[z]) * 0.06));
          }),
          KIT[b.kit],
        );
      }
    }
    c.line([...Q, Q[0]], 0.5, [92, 72, 52]);
  }
  for (const q of Object.values(w.things || {}))
    if (q.place === id) {
      const n = [-Math.sin(q.a), Math.cos(q.a)];
      c.line([at([q.x + n[0] * 22, q.y + n[1] * 22]), at([q.x - n[0] * 22, q.y - n[1] * 22])], 2 * k, [240, 246, 246]);
    }
  c.save(out);
  console.log(out);
}
