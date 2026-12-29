// node render-scale.mjs [1000 10000 100000]
// A fixed viewport in a growing synthetic city. Time the CPU work independent
// of GL, generation and disk. Pair with gpu-run.mjs land for actual GPU times.
import { Town } from './town-gl.mjs';
import { camera, sunDir } from './camera.mjs';

const gpu = { copies: (m, at) => ({ ...m, at }), uncopy() {} };
function measure(count) {
  const B = [], at = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // Grow outwards from the same block. Everything after the first
    // thousand lots is well away from both the view and the light.
    const x = i < 1000 ? (i % 40 - 20) * 20 : (i % 400) * 20 + 1000;
    const y = i < 1000 ? (Math.floor(i / 40) - 12) * 24 : Math.floor(i / 400) * 24;
    B.push({ at: [x, y], lo: [x - 6, y - 8, 0], hi: [x + 6, y + 8, 20], m: {}, p: {} });
    at.set([x + 8, y - 9, 0, 1], i * 4);
  }
  const start = performance.now();
  const t = new Town(gpu, { zoom: 5, cam: camera(), sun: sunDir(), org: { u: 0, v: 0 },
    buildings: B, height: () => 0, plants: [{ at, low: {} }] });
  const setup = performance.now() - start, view = [-960, -540, 960, 540];
  const sample = () => {
    const visible = t.missing(view);
    const prep = t.house(B[500])[0].prep();
    let r;
    while (!(r = prep.next()).done) {}
    const p = r.value;
    p.done();
    return visible.length;
  };
  for (let i = 0; i < 12; i++) sample();
  const times = [];
  let visible;
  for (let i = 0; i < 51; i++) {
    const now = performance.now();
    visible = sample();
    times.push(performance.now() - now);
  }
  times.sort((a, b) => a - b);
  return { buildings: count, plants: count, visible, setupMs: +setup.toFixed(2),
    medianMs: +times[25].toFixed(3), p95Ms: +times[48].toFixed(3) };
}
const sizes = process.argv.slice(2).map(Number);
console.table((sizes.length ? sizes : [1000, 10000, 100000]).map(measure));
