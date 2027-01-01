// A layer on the engraved sheet: fresh paper scraped into each plot, a wash that pools a little at its edge, hatching
// ruled over it, the boundary in ink, and what stands there as a grey block.
import { css, hatching, INK } from './washes.mjs';
const SQUARE = 1500,
  ring = (P, p) => {
    P.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
  },
  small = ([x, y], m) => [m[0] + (x - m[0]) * 0.7, m[1] + (y - m[1]) * 0.7];
// Shapes of one tone in one square of the region go into one path: the map is drawn afresh in every frame it moves
export function sort(L) {
  const by = new Map();
  for (const s of L) {
    const at = s.pts ? 'r' : Math.floor(s.mid[0] / SQUARE) + ',' + Math.floor(s.mid[1] / SQUARE),
      k = `${s.kind}|${s.tone}|${s.wide || 0}|${at}`;
    let g = by.get(k);
    if (!g) by.set(k, (g = { ...s, all: new Path2D(), blocks: new Path2D(), box: [1e9, 1e9, -1e9, -1e9] }));
    if (s.pts) {
      const p = new Path2D();
      s.pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
      g.all.addPath(p);
    } else {
      ring(s.poly, g.all);
      if (s.built)
        ring(
          s.poly.map(v => small(v, s.mid)),
          g.blocks,
        );
    }
    for (const [x, y] of s.pts || s.poly) {
      const b = g.box;
      if (x < b[0]) b[0] = x;
      if (y < b[1]) b[1] = y;
      if (x > b[2]) b[2] = x;
      if (y > b[3]) b[3] = y;
    }
  }
  const order = { field: 0, road: 1, plot: 2 };
  return [...by.values()].sort((a, b) => order[a.kind] - order[b.kind] || !!b.wash.colour - !!a.wash.colour);
}
// c stands in region metres, y north. k: pixels a metre; d: canvas points a pixel; box: what of the region is in sight.
// lit: only a part of the layer is shown, for a moment, and has to be seen at once
export function lay(c, groups, { k, d, box, lit }) {
  const px = n => n / k,
    near = Math.max(0, Math.min(1, (k - 0.16) / 0.3)),
    rule = (w, strong) => {
      const p = c.createPattern(hatching(w, d, strong), 'repeat');
      p.setTransform(new DOMMatrix().scaleSelf(1 / k / d, -1 / k / d));
      return p;
    };
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.setLineDash([]);
  const seen = groups.filter(g => g.box[2] > box[0] && g.box[0] < box[2] && g.box[3] > box[1] && g.box[1] < box[3]);
  for (const g of seen) {
    const { colour, hatch } = g.wash;
    if (g.kind === 'road') {
      const wide = Math.max(g.wide, px(4.2));
      if (colour) {
        c.strokeStyle = css(INK, 0.8);
        c.lineWidth = wide + px(1.6);
        c.stroke(g.all);
        c.strokeStyle = '#efe4c9';
        c.lineWidth = wide;
        c.stroke(g.all);
        c.strokeStyle = css(colour, 0.74);
        c.stroke(g.all);
      }
      if (hatch) {
        c.strokeStyle = rule(g.wash, 1.25);
        c.lineWidth = wide + (colour ? 0 : px(2));
        c.stroke(g.all);
      }
      continue;
    }
    const plot = g.kind === 'plot';
    if (colour) {
      if (plot) {
        c.fillStyle = `rgba(242,232,206,${0.5 + 0.4 * near})`;
        c.fill(g.all);
      }
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = css(colour, plot ? 0.62 : lit ? 0.5 : 0.3);
      c.fill(g.all);
      if (k > 0.3) {
        c.strokeStyle = css(colour, plot ? 0.26 : 0.16);
        c.lineWidth = px(plot ? 3 : 5);
        c.stroke(g.all);
      }
      c.globalCompositeOperation = 'source-over';
    }
    if (hatch && (plot || k > 0.07)) {
      c.fillStyle = rule(g.wash, plot ? 1 : 0.6);
      c.fill(g.all);
    }
    if (g.find && k < 0.45) {
      c.strokeStyle = colour ? css(colour, 0.9) : css(INK, 0.9);
      c.lineWidth = px(2.4 * (1 - near));
      c.stroke(g.all);
    } // small as it is from here, what one looks for grows a little
  }
  for (const g of seen)
    if (g.kind !== 'road' && g.wash.colour) {
      const plot = g.kind === 'plot';
      if (plot && k > 0.2) {
        c.fillStyle = `rgba(58,48,40,${0.42 * near})`;
        c.fill(g.blocks);
        c.strokeStyle = `rgba(38,28,18,${0.55 * near})`;
        c.lineWidth = px(0.6);
        c.stroke(g.blocks);
      }
      if (plot ? k > 0.1 : k > 0.14) {
        c.strokeStyle = css(INK, plot ? 0.45 + 0.45 * near : 0.5);
        c.lineWidth = px(plot ? 0.5 + 0.6 * near : 0.8);
        c.stroke(g.all);
      }
    }
  c.restore();
}
// The same on a small swatch, for the legend
export function swatch(cv, wash, road) {
  const d = Math.min(2, devicePixelRatio || 1),
    w = 30,
    h = 17;
  cv.width = w * d;
  cv.height = h * d;
  cv.style.width = w + 'px';
  cv.style.height = h + 'px';
  const c = cv.getContext('2d');
  c.scale(d, d);
  c.beginPath();
  road ? c.rect(1, 5, w - 2, h - 10) : c.rect(1, 1, w - 2, h - 2);
  c.fillStyle = '#f2e8ce';
  c.fill();
  if (wash.colour) {
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = css(wash.colour, 0.66);
    c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  if (wash.hatch) {
    const p = c.createPattern(hatching(wash, d), 'repeat');
    p.setTransform(new DOMMatrix().scaleSelf(1 / d));
    c.fillStyle = p;
    c.fill();
  }
  c.strokeStyle = css(INK, 0.85);
  c.lineWidth = 0.9;
  c.stroke();
  return cv;
}
