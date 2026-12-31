// One worker for everything Life has to raise: half-built houses and works without their moving parts. One job at a
// time; ask() answers with a promise.
export class Bench {
  constructor() {
    this.wait = new Map();
    this.n = 0;
  }
  get busy() {
    return this.wait.size > 0;
  }
  ask(q) {
    if (this.dead) return Promise.reject(Error('the building worker has stopped'));
    this.worker ||= (() => {
      const k = new Worker(new URL('./site-work.mjs', import.meta.url), { type: 'module' });
      k.onmessage = ({ data: d }) => {
        const w = this.wait.get(d.n);
        if (!w) return;
        this.wait.delete(d.n);
        d.error ? w.no(Error(d.error)) : w.yes(d);
      };
      k.onerror = e => {
        this.dead = true;
        for (const w of this.wait.values()) w.no(Error(e.message || 'the building worker stopped'));
        this.wait.clear();
      };
      return k;
    })();
    return new Promise((yes, no) => {
      const n = ++this.n;
      this.wait.set(n, { yes, no });
      this.worker.postMessage({ ...q, n });
    });
  }
  close() {
    this.worker?.terminate();
    this.worker = null;
    this.wait.clear();
  }
}
// What the worker needs of the record and of the land for one building, real or not yet real.
export function slice(w, s, b) {
  const P = w.plots[b.plot],
    loc = P.poly.map(([x, y]) => [x - s.at[0], y - s.at[1]]),
    X = loc.map(p => p[0]),
    Y = loc.map(p => p[1]),
    pad = 6,
    x0 = Math.floor(Math.min(...X)) - pad,
    y0 = Math.floor(Math.min(...Y)) - pad,
    nx = Math.ceil(Math.max(...X)) + pad - x0 + 1,
    ny = Math.ceil(Math.max(...Y)) + pad - y0 + 1,
    a = new Float32Array(nx * ny);
  for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++) a[v * nx + u] = s.town.height(x0 + u, y0 + v);
  return {
    id: b.id,
    floor: P.floor ?? s.town.height((Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2),
    ground: { x0, y0, nx, ny, a },
    world: { t: w.t, places: { [s.id]: { at: s.at } }, plots: { [P.id]: { ...P } }, buildings: { [b.id]: { ...b } } },
  };
}
export const mark = b => JSON.stringify([b.kit, b.style, b.seed, b.built, b.state]); // as in view/index.mjs
