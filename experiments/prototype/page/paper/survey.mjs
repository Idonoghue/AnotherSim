// The flat map as a surveyor's engraved sheet lying on the desk, which can be turned there as any sheet can: what is
// engraved turns with it, the lettering stays upright (cam.sheet and cam.lie in camera.mjs), coloured by hand as the
// Ordnance did it: carmine for brick, blue for water, sienna for made roads. Everything on it is live from the record,
// as on the plain map.
// further out than FAR the engraved picture lies under a tile; nearer, the strokes are cut afresh for it. SIDE: pixels
// of the page to a tile
export const FAR = 0.12,
  SIDE = 512;
export const MPP = 9,
  SHEET = [-330, -760, 11330, 8580]; // metres to a unit of paper; the sheet with its margins, in the region's metres
import * as G from '../../world/region.mjs';
import { buildingsIn, plotsIn } from '../../record.mjs';
import { num, middle, when } from '../words.mjs';
import { M } from './stock.mjs';
const INK = '#33291d',
  FACE = '"Old Standard", Georgia, serif',
  ROOT = Math.SQRT2; // tiles stand at sizes a half-step apart

export const survey = Base =>
  class extends Base {
    constructor(canvas, cam, stir) {
      super(canvas, cam, stir, true);
      this.art = {};
      this.drawn = new Map();
      this.asked = new Map();
      this.uses = this.edition = 0;
      const w = new Worker(new URL('./survey-work.mjs', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }) => {
        if (data.tile) {
          const q = this.asked.get(data.tile);
          this.asked.delete(data.tile);
          if (q) this.drawn.set(data.tile, { ...q, cv: data.cv, edition: data.edition });
        } else this.art.under = data.under;
        stir();
      };
      this.staff = w;
      w.onerror = e => {
        e.preventDefault?.();
        console.warn('Survey: ' + e.message);
        if (this.failed) return;
        this.failed = true;
        w.terminate();
        this.survey();
        stir();
      }; // then the plain map serves
    }
    // What the draughtsman in the worker has to know, again whenever something was laid out, built, pulled down or
    // mended
    tell(w) {
      const modes = this.roads.map(q => q.r.mode).join();
      if (this.toldOf === this.fields && this.modes === modes) return;
      this.toldOf = this.fields;
      this.modes = modes;
      const small = ([x, y], m) => [m[0] + (x - m[0]) * 0.74, m[1] + (y - m[1]) * 0.74];
      this.staff.postMessage({
        edition: ++this.edition,
        land: {
          fields: Object.values(w.fields)
            .filter(f => f.gone == null)
            .map(f => f.poly),
          roads: Object.values(w.roads).map(r => ({ pts: r.pts, mode: r.mode })),
          places: Object.values(w.places).map(p => {
            const built = {};
            for (const b of buildingsIn(w, p.id)) {
              const q = w.plots[b.plot],
                m = middle(q);
              (built[b.use] ||= []).push(q.poly.map(v => small(v, m)));
            }
            return {
              built,
              free: plotsIn(w, p.id)
                .filter(q => !q.building)
                .map(q => q.poly),
              street: Object.values(w.streets || {})
                .filter(s => s.place === p.id && s.gone == null)
                .map(s => [s.pts, s.w + 2 * (s.walk || 0)]),
            };
          }),
        },
      });
    }
    // Tiles in view, at the half-step just above the size wanted. Those missing are asked for, the middle ones first,
    // never more than three at once; until they come, what is nearest in size does
    tiled(k, d, W, H) {
      const c = this.c,
        n = Math.ceil(Math.log(k / FAR) / Math.log(ROOT) - 1e-6),
        K = FAR * ROOT ** n,
        L = SIDE / K,
        [x0, y0, x1, y1] = this.cam.sight(),
        reached = (x, y, r) => {
          const s = this.cam.toScreen(x, y);
          return s[0] > -r && s[0] < W + r && s[1] > -r && s[1] < H + r;
        },
        want = [];
      for (let j = Math.floor(-y1 / L); j <= Math.floor(-y0 / L); j++)
        for (let i = Math.floor(x0 / L); i <= Math.floor(x1 / L); i++)
          if (
            (i + 1) * L > SHEET[0] - 300 &&
            i * L < SHEET[2] + 300 &&
            -j * L > SHEET[1] - 300 &&
            -(j + 1) * L < SHEET[3] + 300 &&
            reached((i + 0.5) * L, -(j + 0.5) * L, L * 0.71 * k)
          )
            want.push([i, j]);
      const name = (i, j) => `${n}:${i},${j}@${d}`,
        mid = [(x0 + x1) / 2 / L - 0.5, -(y0 + y1) / 2 / L - 0.5],
        far = q => Math.hypot(q[0] - mid[0], q[1] - mid[1]),
        lack = want.filter(q => this.drawn.get(name(...q))?.edition !== this.edition),
        put = t => {
          const z = SIDE / t.K,
            a = this.cam.toScreen(t.i * z, -t.j * z),
            r = (k / t.K) * (SIDE + 2);
          c.setTransform(d * cos, d * sin, -d * sin, d * cos, d * a[0], d * a[1]);
          c.drawImage(t.cv, 0, 0, r, r);
          t.used = ++this.uses;
        },
        cos = Math.cos(this.cam.heading),
        sin = Math.sin(this.cam.heading);
      c.imageSmoothingQuality = 'medium';
      if (want.some(q => !this.drawn.has(name(...q))))
        for (const t of [...this.drawn.values()]
          .filter(t => t.n !== n)
          .sort((a, b) => Math.abs(b.n - n) - Math.abs(a.n - n))) {
          const z = SIDE / t.K;
          if ((t.i + 1) * z > x0 && t.i * z < x1 && -t.j * z > y0 && -(t.j + 1) * z < y1) put(t);
        }
      for (const q of want) {
        const t = this.drawn.get(name(...q));
        if (t) put(t);
      }
      for (const q of lack.sort((a, b) => far(a) - far(b))) {
        if (this.asked.size >= (d > 1 ? 1 : 3)) break;
        const id = name(...q);
        if (this.asked.has(id)) continue;
        this.asked.set(id, { n, i: q[0], j: q[1], K });
        this.staff.postMessage({ tile: id, k: K, x0: q[0] * L, y1: -q[1] * L, d });
      }
      this.lacks = lack.length;
      const most = d > 1 ? 40 : 110;
      if (this.drawn.size > most)
        for (const [key, t] of [...this.drawn].sort((a, b) => a[1].used - b[1].used).slice(0, this.drawn.size - most)) {
          t.cv.close();
          this.drawn.delete(key);
        }
    }
    draw(w) {
      if (this.failed) return super.draw(w);
      this.read(w);
      this.tell(w);
      const { c, cam } = this,
        [W, H] = cam.size(),
        d = Math.min(2, devicePixelRatio || 1);
      if (this.canvas.width !== Math.round(W * d) || this.canvas.height !== Math.round(H * d)) {
        this.canvas.width = Math.round(W * d);
        this.canvas.height = Math.round(H * d);
      }
      const k = cam.ppm,
        b = G.BOUNDS,
        px = n => n / k,
        world = () => c.setTransform(...cam.sheet(d)),
        stroke = (p, col, wide, dash = []) => {
          c.strokeStyle = col;
          c.lineWidth = wide;
          c.setLineDash(dash);
          c.stroke(p);
        },
        wash = (p, col) => {
          c.fillStyle = col;
          c.fill(p);
        };
      // The table, then the sheet on it
      c.setTransform(d, 0, 0, d, 0, 0);
      {
        const g = c.createRadialGradient(W * 0.3, -H * 0.1, H * 0.2, W * 0.45, H * 0.5, W * 0.85);
        g.addColorStop(0, '#5a4030');
        g.addColorStop(0.6, '#3a271c');
        g.addColorStop(1, '#1c120c');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
      }
      c.lineJoin = c.lineCap = 'round';
      world();
      const m = M * MPP;
      if (this.art.under) {
        c.save();
        c.transform(1, 0, 0, -1, 0, SHEET[3]);
        c.drawImage(this.art.under, SHEET[0] - m, -m, SHEET[2] - SHEET[0] + 2 * m, SHEET[3] - SHEET[1] + 2 * m);
        c.restore();
      } else {
        c.fillStyle = '#efe4c9';
        c.fillRect(SHEET[0], SHEET[1], SHEET[2] - SHEET[0], SHEET[3] - SHEET[1]);
      }
      c.setTransform(d, 0, 0, d, 0, 0);
      this.tiled(k, d, W, H);
      world();
      c.save();
      c.beginPath();
      c.rect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
      c.clip();
      this.layer?.(c, { k, d, box: cam.sight() }); // page/layers/: washes over what is engraved, under the lettering
      {
        const r = this.roads.find(r => r.id === this.road);
        if (r) stroke(r.path, 'rgba(47,90,156,.85)', px(3));
      }
      c.restore();
      if (this.sel) {
        stroke(this.sel, 'rgba(47,90,156,.9)', px(2.4));
      }
      // Lettering, upright and always of one size; the title grows with the sheet, as print does
      c.setTransform(d, 0, 0, d, 0, 0);
      c.setLineDash([]);
      this.boxes = [];
      const text = (s, x, y, size, o = {}) => {
        c.save();
        c.font = `${o.style || ''} ${o.weight || 400} ${size}px ${FACE}`;
        c.letterSpacing = (o.ls || 0) + 'px';
        c.textAlign = o.align || 'center';
        if (o.halo !== 0) {
          c.lineWidth = 3.4;
          c.strokeStyle = 'rgba(243,234,210,.86)';
          c.strokeText(s, x, y);
        }
        c.fillStyle = o.col || INK;
        c.fillText(s, x, y);
        const n = c.measureText(s).width;
        c.restore();
        return n;
      };
      {
        const [x, y] = cam.toScreen((b[0] + b[2]) / 2, (b[1] + SHEET[1]) / 2 - 20),
          z = k * 330;
        if (y < H + 60) {
          text('THE MARRABLE COUNTRY', x, y + z * 0.12, z, { ls: z * 0.16, halo: 0, weight: 700 });
          text(`Surveyed for the Administration. Corrected to ${when(w.t)}`, x, y + z * 0.8, z * 0.52, {
            style: 'italic',
            halo: 0,
          });
        }
      }
      {
        const f = Object.values(w.fields).find(f => f.name && f.gone == null);
        if (f && k > 0.16) {
          const [x, y] = cam.toScreen(...middle(f));
          text(f.name, x, y, 14, { style: 'italic' });
        }
        if (k > 0.055) {
          const at = G.RIVER.at(G.RIVER.L * 0.3),
            [x, y] = cam.toScreen(at[0], at[1]);
          c.save();
          c.translate(x, y);
          c.rotate(-at[2] + cam.heading);
          text('R i v e r', 0, k > 0.2 ? 5 : -8, 14, { style: 'italic', col: '#24505e', ls: 3 });
          c.restore();
        }
        if (k < 0.3) {
          const [x, y] = cam.toScreen(7750, G.BOUNDS[3] - 5650);
          text('Marsh', x, y, 14, { style: 'italic', ls: 3 });
        }
      }
      for (const p of this.places) {
        const top = cam.toScreen(p.at[0], Math.min(p.box[3], p.at[1] + (p.id === 'marrable' ? 430 : 190))),
          x = top[0],
          own = cam.toScreen(...p.at)[1],
          y0 = Math.min(top[1], own - 18) - 10,
          y = y0 - 34 < cam.toScreen(0, b[3])[1] + 8 && cam.toScreen(0, b[3])[1] > -30 ? own + 36 + k * 60 : y0,
          hot = this.hot === p.id,
          big = p.id === 'marrable',
          col = hot ? '#2f5a9c' : INK,
          n = buildingsIn(w, p.id).reduce((a, q) => a + (q.people || 0), 0),
          l = text(big ? p.name.toUpperCase() : p.name, x, y - 15, big ? 22 : 19, {
            weight: 700,
            col,
            ls: big ? 3 : 0.4,
          });
        text(this.says?.[p.id] || `${num(n)} people`, x, y + 1, 13.5, { style: 'italic', col });
        this.boxes.push([p.id, x - l / 2 - 10, y - 40, l + 20, 50]);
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
          x = Math.min(W - 24, cam.toScreen(b[2], 0)[0] - 14) - l,
          y = Math.min(H - 58, cam.toScreen(0, b[1])[1] - 16);
        c.lineWidth = 1;
        c.strokeStyle = c.fillStyle = INK;
        c.fillStyle = '#f5ecd4';
        c.fillRect(x, y, l, 4.5);
        c.fillStyle = INK;
        for (const i of [0, 2]) c.fillRect(x + (l * i) / 4, y, l / 4, 4.5);
        c.strokeRect(x, y, l, 4.5);
        text(says, x + l / 2, y - 6, 13, { style: 'italic' });
      }
    }
  };
