// The flat map: the whole region, north up, drawn from the record each time it changes. Roads, fields, plots and
// buildings are the same ones the 3D picture shows.
import * as G from '../world/region.mjs';
import { buildingsIn, plotsIn } from '../record.mjs';
import { num, middle } from './words.mjs';
const INK = '#2f281e',
  FONT = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const FILL = {
  home: '#a8614a',
  shop: '#8c4a30',
  inn: '#8c4a30',
  works: '#4e4640',
  farm: '#7d6547',
  civic: '#5a5a6b',
  open: '#d8caa4',
};
const line = (P, close) => {
  const p = new Path2D();
  P.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (close) p.closePath();
  return p;
};

export class RegionMap {
  constructor(canvas, cam, stir, own) {
    // own: a map that draws its own ground (paper/survey.mjs)
    Object.assign(this, {
      canvas,
      cam,
      c: canvas.getContext('2d'),
      paper: null,
      seen: -1,
      world: null,
      hot: null,
      sel: null,
      stir,
    });
    if (!own) this.survey();
    this.river = line(G.river);
    this.brook = line(G.brook);
    this.rail = line(G.RAIL);
    this.bridges = G.BRIDGES.filter(b => b.kind === 'bridge').map(b => line([b.a, b.b]));
  }
  survey() {
    const { stir } = this,
      w = new Worker(new URL('./map-work.mjs', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      this.paper = data;
      stir();
      if (data.width > 600) w.terminate();
    };
  }
  // Shapes, made again only when the record says something was laid out, built or pulled down.
  read(w) {
    if (this.world === w && this.seen === w.log.length) return;
    const from = this.world === w ? this.seen : 0;
    const news = w.log.slice(from).some(e => e.type !== 'altered' && e.type !== 'owner');
    this.world = w;
    this.seen = w.log.length;
    if (!news && this.places) return;
    this.fields = new Path2D();
    for (const f of Object.values(w.fields)) if (f.gone == null) this.fields.addPath(line(f.poly, true));
    this.places = Object.values(w.places).map(p => {
      const o = {
        id: p.id,
        name: p.name,
        at: p.centre || G.CENTRES[p.id] || [p.at[0] + p.W / 2, p.at[1] + p.D / 2],
        box: [p.at[0], p.at[1], p.at[0] + p.W, p.at[1] + p.D],
        free: new Path2D(),
        built: {},
        street: [],
      };
      for (const q of plotsIn(w, p.id)) if (!q.building) o.free.addPath(line(q.poly, true));
      for (const b of buildingsIn(w, p.id)) {
        const q = w.plots[b.plot],
          [mx, my] = middle(q);
        (o.built[b.use] ||= new Path2D()).addPath(
          line(
            q.poly.map(([x, y]) => [mx + (x - mx) * 0.74, my + (y - my) * 0.74]),
            true,
          ),
        );
      }
      for (const s of Object.values(w.streets || {}))
        if (s.place === p.id && s.gone == null) o.street.push([line(s.pts), s.w + 2 * (s.walk || 0)]);
      return o;
    });
    this.roads = Object.values(w.roads).map(r => ({ id: r.id, path: line(r.pts), r }));
  }
  draw(w) {
    this.read(w);
    const { c, cam } = this,
      [W, H] = cam.size(),
      d = Math.min(2, devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(W * d) || this.canvas.height !== Math.round(H * d)) {
      this.canvas.width = Math.round(W * d);
      this.canvas.height = Math.round(H * d);
    }
    const k = cam.ppm,
      b = G.BOUNDS,
      world = () => c.setTransform(...cam.sheet(d)),
      px = n => n / k,
      stroke = (p, col, wide, dash = []) => {
        c.strokeStyle = col;
        c.lineWidth = wide;
        c.setLineDash(dash);
        c.stroke(p);
      };
    c.setTransform(d, 0, 0, d, 0, 0);
    c.fillStyle = '#cfc3a4';
    c.fillRect(0, 0, W, H);
    c.lineJoin = c.lineCap = 'round';
    world();
    c.fillStyle = '#efe6cf';
    c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    c.save();
    c.beginPath();
    c.rect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    c.clip();
    if (this.paper) {
      c.save();
      c.transform(1, 0, 0, -1, 0, b[3]);
      c.imageSmoothingQuality = 'high';
      c.drawImage(this.paper, b[0], 0, b[2] - b[0], b[3] - b[1]);
      c.restore();
    }
    c.fillStyle = 'rgba(214, 205, 160, .38)';
    c.fill(this.fields);
    stroke(this.fields, 'rgba(122, 108, 70, .55)', px(k > 0.3 ? 1 : 0.7));
    stroke(this.river, '#6d929a', G.RIVER_W + px(1.6));
    stroke(this.river, '#a5c3c6', G.RIVER_W);
    stroke(this.brook, '#7fa3a8', Math.max(3, px(1.3)));
    // Roads: solid if made up, broken if not. A worn road is drawn a little thinner in colour.
    const wide = Math.max(8, px(3.4));
    for (const { path, r } of this.roads) {
      const soft = r.mode === 'track' || r.mode === 'marsh';
      if (r.mode === 'rail') {
        stroke(path, INK, px(2));
        continue;
      }
      if (soft) stroke(path, '#7d6a48', px(1.6), [px(6), px(4)]);
      else {
        stroke(path, '#6b5a3c', wide + px(2));
        stroke(path, r.mode === 'metalled' ? '#f3d9a0' : '#fbf5e4', wide);
      }
    }
    stroke(this.rail, INK, px(2.6));
    stroke(this.rail, '#efe6cf', px(1.2), [px(6), px(6)]);
    for (const p of this.bridges) stroke(p, INK, wide + px(3));
    for (const p of this.places) {
      if (k > 0.13) {
        for (const [s, n] of p.street) stroke(s, '#8d7b58', n + px(1.4));
        for (const [s, n] of p.street) stroke(s, '#fbf5e4', n);
      }
      if (k > 0.22) {
        c.fillStyle = 'rgba(251, 245, 228, .55)';
        c.fill(p.free);
        stroke(p.free, 'rgba(110, 92, 60, .8)', px(0.7));
      }
      for (const u in p.built) {
        c.fillStyle = FILL[u] || FILL.home;
        c.fill(p.built[u]);
        if (u === 'open') stroke(p.built[u], '#8d7b58', px(0.8));
      }
    }
    {
      const r = this.roads.find(r => r.id === this.road);
      if (r) stroke(r.path, '#8a2f22', px(3));
    }
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = px(1.2);
    c.setLineDash([]);
    c.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    this.layer?.(c, { k, d, box: cam.sight() });
    if (this.sel) {
      stroke(this.sel, '#fbf5e4', px(5));
      stroke(this.sel, '#8a2f22', px(2.4));
    }
    // Names, always upright and the same size
    c.setTransform(d, 0, 0, d, 0, 0);
    c.setLineDash([]);
    c.textAlign = 'center';
    this.boxes = [];
    const text = (s, x, y, size, o = {}) => {
      c.font = `${o.weight || 400} ${size}px ${FONT}`;
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(243, 236, 218, .92)';
      c.strokeText(s, x, y);
      c.fillStyle = o.col || INK;
      c.fillText(s, x, y);
      return c.measureText(s).width;
    };
    if (k > 0.05) {
      const f = Object.values(w.fields).find(f => f.name && f.gone == null);
      if (f && k > 0.16) {
        const [x, y] = cam.toScreen(...middle(f));
        text(f.name, x, y, 13, { col: '#6b5a3c' });
      }
      const at = G.RIVER.at(G.RIVER.L * 0.3),
        [x, y] = cam.toScreen(at[0], at[1]);
      if (k > 0.09) {
        c.save();
        c.translate(x, y);
        c.rotate(-at[2] + cam.heading);
        c.font = `italic 14px ${FONT}`;
        c.fillStyle = '#3f666e';
        c.fillText('River', 0, 5);
        c.restore();
      }
    }
    for (const p of this.places) {
      const top = cam.toScreen(p.at[0], Math.min(p.box[3], p.at[1] + (p.id === 'marrable' ? 430 : 190))),
        x = top[0],
        y = Math.min(top[1], cam.toScreen(...p.at)[1] - 18) - 10,
        hot = this.hot === p.id,
        big = p.id === 'marrable';
      const n = buildingsIn(w, p.id).reduce((a, b) => a + (b.people || 0), 0),
        wide = text(p.name, x, y - 15, big ? 27 : 20, { weight: 600, col: hot ? '#8a2f22' : INK });
      text(this.says?.[p.id] || `${num(n)} people`, x, y + 2, 13.5, { col: hot ? '#8a2f22' : '#5d5140' });
      this.boxes.push([p.id, x - wide / 2 - 10, y - (big ? 42 : 36), wide + 20, big ? 52 : 46]);
    }
    {
      const [n, says] =
          k > 0.5
            ? [201.17, 'One furlong']
            : k > 0.2
              ? [402.34, 'A quarter of a mile']
              : k > 0.1
                ? [804.67, 'Half a mile']
                : [1609.3, 'One mile'],
        l = n * k,
        x = W - 24 - l,
        y = H - 26;
      c.strokeStyle = INK;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x, y - 5);
      c.lineTo(x, y);
      c.lineTo(x + l, y);
      c.lineTo(x + l, y - 5);
      c.stroke();
      text(says, x + l / 2, y - 7, 12.5);
    }
  }
  // What is under the cursor: a place by its name or its ground.
  placeAt(px, py) {
    const b = this.boxes?.find(([, x, y, w, h]) => px > x && py > y && px < x + w && py < y + h);
    if (b) return b[0];
    const [x, y] = this.cam.toFlat(px, py),
      p = this.places?.find(
        p => Math.hypot(x - p.at[0], y - p.at[1]) < Math.max(p.id === 'marrable' ? 380 : 200, 26 / this.cam.ppm),
      );
    return p?.id || null;
  }
  roadAt(px, py) {
    if (this.cam.ppm > 0.5) return null;
    const [x, y] = this.cam.toFlat(px, py),
      near = 7 / this.cam.ppm;
    let best = null,
      bd = near;
    for (const { r } of this.roads || [])
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, ay] = r.pts[i - 1],
          [bx, by] = r.pts[i],
          dx = bx - ax,
          dy = by - ay,
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
          d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
        if (d < bd) {
          bd = d;
          best = r.id;
        }
      }
    return best;
  }
  mark(poly) {
    this.sel = poly ? line(poly, true) : null;
    this.stir();
  }
}
